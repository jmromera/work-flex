import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EVENTOS, type EventoReserva } from '../comun/eventos.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { sumarMes } from './dominio/membresia.js';
import { MembresiaRepository } from './membresia.repository.js';

/** Lo que el módulo de reservas necesita saber para calcular el precio (ver CalculadoraPrecio). */
export interface PerfilTarifa {
  plan?: { nombre: string; descuento: number };
  empresa?: string;
}

/** Gestión de planes y membresías (RF-03, RF-04). */
@Injectable()
export class MembresiasService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MembresiasService.name);

  constructor(
    private readonly repo: MembresiaRepository,
    private readonly usuarios: UsuariosService,
  ) {}

  /** Al arrancar (Render duerme el servidor) se ponen al día las renovaciones pendientes. */
  async onApplicationBootstrap() {
    await this.renovarCaducadas();
  }

  listarPlanes() {
    return this.repo.planes();
  }

  /** GET /membresias/mia: la membresía activa con sus horas, o null si paga por horas. */
  async mia(usuarioId: number) {
    const m = await this.repo.activa(usuarioId);
    return m ? m.aJson() : null;
  }

  /** Descuento del plan vigente y empresa del cliente: lo que cambia el precio de una reserva. */
  async perfilTarifa(usuarioId: number): Promise<PerfilTarifa> {
    const [m, empresa] = await Promise.all([
      this.repo.activa(usuarioId),
      this.usuarios.empresaDe(usuarioId),
    ]);
    return {
      plan:
        m?.estaVigente() && m.plan.descuentoReservas > 0
          ? { nombre: m.plan.nombre, descuento: m.plan.descuentoReservas }
          : undefined,
      empresa: empresa ?? undefined,
    };
  }

  /** Horas que le quedan al cliente en su plan vigente (0 si no tiene). */
  async horasDisponibles(usuarioId: number): Promise<number> {
    const m = await this.repo.activa(usuarioId);
    return m?.estaVigente() ? m.horasDisponibles() : 0;
  }

  /**
   * Flujo 5b: si la reserva cabe en las horas incluidas, se descuentan del plan y no se paga.
   * Devuelve el id de la membresía usada, o null si no las cubre.
   */
  async consumirHorasSiCubre(usuarioId: number, horas: number): Promise<number | null> {
    const m = await this.repo.activa(usuarioId);
    if (!m?.cubre(horas)) return null;
    return (await this.repo.consumirHoras(m.id, horas)) ? m.id : null;
  }

  async devolverHoras(usuarioId: number, horas: number) {
    const m = await this.repo.activa(usuarioId);
    if (m && horas > 0) await this.repo.devolverHoras(m.id, horas);
  }

  /**
   * POST /membresias: contratar o cambiar de plan.
   * Plan sin cuota → se aplica al momento. Plan de pago → queda PENDIENTE hasta que la pasarela confirme.
   */
  async contratar(usuarioId: number, planId: number) {
    const plan = await this.repo.plan(planId);
    if (!plan) throw new NotFoundException('Ese plan no existe');
    const actual = await this.repo.activa(usuarioId);
    if (actual?.plan.id === planId) throw new ConflictException(`Ya tienes el plan ${plan.nombre}`);

    const ahora = new Date();
    if (plan.precioMensual === 0) {
      const m = await this.repo.crear({
        usuarioId,
        planId,
        fechaInicio: ahora,
        fechaFin: sumarMes(ahora),
        estado: 'ACTIVA',
      });
      await this.repo.cancelarOtras(usuarioId, m.id);
      return { membresia: m.aJson(), requierePago: false };
    }
    const m = await this.repo.crear({
      usuarioId,
      planId,
      fechaInicio: ahora,
      fechaFin: sumarMes(ahora),
      estado: 'PENDIENTE',
    });
    return { membresia: m.aJson(), requierePago: true };
  }

  /** Para el módulo de pagos: membresía del usuario que espera el pago de su primera cuota. */
  async pendienteDePago(usuarioId: number, membresiaId: number) {
    const m = await this.repo.buscar(membresiaId);
    if (!m) throw new NotFoundException('Membresía no encontrada');
    if (m.aDatos().usuarioId !== usuarioId)
      throw new ForbiddenException('Esta membresía no es tuya');
    if (m.estado !== 'PENDIENTE')
      throw new ConflictException('Esta membresía ya no está pendiente de pago');
    return m;
  }

  /** Pago aceptado: la membresía empieza hoy y sustituye a la anterior. */
  async activar(membresiaId: number) {
    const m = await this.repo.buscar(membresiaId);
    if (!m || m.estado !== 'PENDIENTE') return null; // webhook repetido
    m.activar();
    await this.repo.guardar(m);
    await this.repo.cancelarOtras(m.aDatos().usuarioId, m.id);
    return { usuarioId: m.aDatos().usuarioId, plan: m.plan };
  }

  async rechazarPago(membresiaId: number) {
    const m = await this.repo.buscar(membresiaId);
    if (m?.estado === 'PENDIENTE') await this.repo.cambiarEstado(membresiaId, 'CANCELADA');
  }

  /** Observer: si se cancela una reserva pagada con horas del plan, se devuelven según la política. */
  @OnEvent(EVENTOS.reservaCancelada, { async: true })
  async alCancelarReserva(e: EventoReserva) {
    const horas = (e.horasPlan ?? 0) * (e.fraccionReembolso ?? 0);
    if (horas > 0) await this.devolverHoras(e.clienteId, horas);
  }

  /**
   * Tarea programada diaria: renueva las membresías cuyo mes ha terminado (Membresia.renovar()).
   * En la demo la cuota se da por cobrada; en producción se cobraría con la pasarela.
   */
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { timeZone: 'Europe/Madrid' })
  async renovarCaducadas(ahora = new Date()) {
    const pendientes = await this.repo.paraRenovar(ahora);
    for (const m of pendientes) {
      while (m.fechaFin <= ahora) m.renovar();
      await this.repo.guardar(m);
    }
    if (pendientes.length) this.logger.log(`${pendientes.length} membresías renovadas`);
    return pendientes.length;
  }
}
