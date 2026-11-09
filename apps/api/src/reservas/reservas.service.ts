import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EVENTOS, type EventoReserva } from '../comun/eventos.js';
import { interpretarFechaHora } from '../comun/fechas.js';
import { demasiadoLejos, LIMITES } from '../comun/limites.js';
import type { Espacio } from '../sedes/dominio/espacio.js';
import { SedesService } from '../sedes/sedes.service.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import { politicaPara } from './dominio/politica-cancelacion.js';
import { MINUTOS_PARA_PAGAR, Reserva } from './dominio/reserva.js';
import type { NombreEstado } from './estados/estado-reserva.js';
import { TransicionNoPermitida } from './estados/estado-reserva.js';
import { MembresiasService } from '../membresias/membresias.service.js';
import { CalculadoraPrecio } from './precios/calculadora-precio.js';
import { ReservaRepository } from './reserva.repository.js';

export interface PeticionReserva {
  espacioId: number;
  inicio: string; // "2026-10-13T10:00" (hora local de la sede)
  fin: string;
  /** Si la reserva cabe en las horas del plan, usarlas (por defecto sí). */
  usarHorasPlan?: boolean;
}

/**
 * ¿El error de la base de datos se debe a otra reserva simultánea sobre la misma franja?
 * - 23P01: la restricción de exclusión `reserva_sin_solape` ha rechazado el INSERT.
 * - 40P01: interbloqueo entre inserciones que compiten por la misma franja (PostgreSQL aborta una).
 * - P2028: Prisma no consigue conexión para la transacción a tiempo (muchas reservas a la vez).
 * En ambos casos la respuesta correcta es 409 "Franja ocupada", nunca un 500.
 */
function esSolapeEnBaseDeDatos(error: unknown): boolean {
  const texto = JSON.stringify(error, Object.getOwnPropertyNames(error ?? {})) + String(error);
  return ['reserva_sin_solape', '23P01', '40P01', 'deadlock', 'P2028'].some((t) =>
    texto.includes(t),
  );
}

/**
 * ReservaService del diagrama de secuencia "Reservar un espacio" (CU-03).
 * Orquesta: comprobar disponibilidad → calcular precio → guardar PENDIENTE en una transacción
 * (volviendo a comprobar) → y, cuando llega el pago, confirmar y avisar con eventos.
 */
@Injectable()
export class ReservasService {
  private readonly logger = new Logger(ReservasService.name);

  constructor(
    private readonly repo: ReservaRepository,
    private readonly sedes: SedesService,
    private readonly disponibilidad: DisponibilidadService,
    private readonly calculadora: CalculadoraPrecio,
    private readonly membresias: MembresiasService,
    private readonly eventos: EventEmitter2,
  ) {}

  /**
   * POST /reservas: crea la reserva (201) o devuelve 409 con alternativas.
   * - Con membresía vigente: descuento del plan (y tarifa corporativa si es de una empresa).
   * - Si cabe en las horas incluidas del plan (flujo 5b): se descuentan, no se paga y queda CONFIRMADA.
   * - Si no: queda PENDIENTE durante 10 minutos mientras se paga en la pasarela.
   */
  async crear(clienteId: number, peticion: PeticionReserva) {
    const espacio = await this.sedes.obtenerEspacio(peticion.espacioId);
    const { inicio, fin } = await this.franjaValida(espacio, peticion.inicio, peticion.fin);
    // Cupos de la demo (ver comun/limites.ts): que nadie pueda acaparar todas las franjas.
    if (demasiadoLejos(inicio)) {
      throw new BadRequestException(
        `Solo se puede reservar con ${LIMITES.diasAntelacionMax} días de antelación como máximo`,
      );
    }
    if (
      (await this.repo.contarActivas(clienteId, new Date())) >= LIMITES.reservasActivasPorUsuario
    ) {
      throw new ConflictException(
        `Ya tienes ${LIMITES.reservasActivasPorUsuario} reservas activas: cancela alguna o espera a que terminen`,
      );
    }
    if (!espacio.estaOperativo()) {
      throw new ConflictException('Ese espacio no está disponible ahora mismo (mantenimiento)');
    }

    // 1.ª comprobación: ¿está libre? (rápida, fuera de la transacción)
    if (!(await this.disponibilidad.estaDisponible(espacio, inicio, fin))) {
      throw await this.conflicto(espacio, inicio, fin);
    }

    // Precio con el perfil del cliente (Strategy) y, si alcanza, horas del plan (flujo 5b).
    const precio = this.calculadora.calcular(
      { espacio, inicio, fin },
      await this.membresias.perfilTarifa(clienteId),
    );
    const horas = (fin.getTime() - inicio.getTime()) / 3_600_000;
    const conPlan =
      peticion.usarHorasPlan !== false &&
      (await this.membresias.consumirHorasSiCubre(clienteId, horas)) !== null;

    let reserva: Reserva;
    try {
      reserva = await this.repo.enTransaccion(async (tx) => {
        // 2.ª comprobación, ya dentro de la transacción (doble comprobación del diagrama).
        if ((await tx.buscarSolapadas([espacio.id], inicio, fin)).length > 0) {
          throw new ConflictException('Franja ocupada');
        }
        const nueva = await tx.crear({
          clienteId,
          espacioId: espacio.id,
          inicio,
          fin,
          estado: 'PENDIENTE',
          importe: conPlan ? 0 : precio.total,
          horasPlan: conPlan ? horas : 0,
          expiraEn: new Date(Date.now() + MINUTOS_PARA_PAGAR * 60_000),
        });
        if (conPlan) {
          // Cubierta por el plan: no hay pago, se confirma ya (transición del patrón State).
          nueva.confirmar();
          await tx.guardar(nueva);
        }
        return nueva;
      });
    } catch (error) {
      if (conPlan) await this.membresias.devolverHoras(clienteId, horas);
      // Si dos personas reservan a la vez, la restricción de exclusión de PostgreSQL rechaza
      // a la segunda aunque ambas hayan pasado las comprobaciones: la BD tiene la última palabra.
      if (error instanceof ConflictException || esSolapeEnBaseDeDatos(error)) {
        throw await this.conflicto(espacio, inicio, fin);
      }
      throw error;
    }

    this.emitir(EVENTOS.reservaCreada, reserva);
    if (conPlan) this.emitir(EVENTOS.reservaConfirmada, reserva);
    return {
      id: reserva.id,
      estado: reserva.nombreEstado,
      importe: reserva.importe,
      horasPlan: conPlan ? horas : 0,
      precio,
      expiraEn: reserva.aDatos().expiraEn,
    };
  }

  /** Pago aceptado (lo llama el módulo de pagos al recibir el webhook): PENDIENTE → CONFIRMADA. */
  async confirmar(reservaId: number) {
    const reserva = await this.obtener(reservaId);
    if (reserva.nombreEstado === 'CONFIRMADA') return reserva; // webhook repetido: idempotente
    this.transicion(() => reserva.confirmar());
    await this.repo.guardar(reserva);
    this.emitir(EVENTOS.reservaConfirmada, reserva);
    return reserva;
  }

  /** Pago rechazado: la reserva se cancela y el espacio queda libre al momento. */
  async rechazarPago(reservaId: number) {
    const reserva = await this.obtener(reservaId);
    if (reserva.nombreEstado !== 'PENDIENTE') return reserva;
    reserva.cancelar();
    await this.repo.guardar(reserva);
    this.emitir(EVENTOS.reservaCancelada, reserva, { motivo: 'PAGO_RECHAZADO', reembolso: 0 });
    return reserva;
  }

  /** DELETE /reservas/:id: cancela aplicando la política de cancelación (Strategy). */
  async cancelarPorCliente(clienteId: number, reservaId: number) {
    const reserva = await this.obtenerDelCliente(clienteId, reservaId);
    const politica = politicaPara(reserva);
    const pagada = reserva.nombreEstado === 'CONFIRMADA';
    this.transicion(() => reserva.cancelar());
    await this.repo.guardar(reserva);
    const fraccion = pagada ? politica.fraccionReembolso() : 0;
    const reembolso = Math.round(reserva.importe * fraccion * 100) / 100;
    const horasDevueltas = reserva.aDatos().horasPlan * fraccion;
    // Las horas del plan se devuelven con la misma política (las escucha el módulo de membresías).
    this.emitir(EVENTOS.reservaCancelada, reserva, {
      motivo: 'CLIENTE',
      reembolso,
      fraccionReembolso: fraccion,
    });
    return {
      id: reserva.id,
      estado: reserva.nombreEstado,
      reembolso,
      horasDevueltas,
      politica: politica.descripcion,
    };
  }

  /** PATCH /reservas/:id: cambia la franja, revalidando la disponibilidad. Misma duración = mismo precio. */
  async modificar(
    clienteId: number,
    reservaId: number,
    peticion: Omit<PeticionReserva, 'espacioId'>,
  ) {
    const reserva = await this.obtenerDelCliente(clienteId, reservaId);
    const espacio = await this.sedes.obtenerEspacio(reserva.espacioId);
    const { inicio, fin } = await this.franjaValida(espacio, peticion.inicio, peticion.fin);
    if (fin.getTime() - inicio.getTime() !== reserva.fin.getTime() - reserva.inicio.getTime()) {
      throw new BadRequestException('La nueva franja tiene que durar lo mismo que la reservada');
    }
    if (demasiadoLejos(inicio)) {
      throw new BadRequestException(
        `Solo se puede reservar con ${LIMITES.diasAntelacionMax} días de antelación como máximo`,
      );
    }
    if (!(await this.disponibilidad.estaDisponible(espacio, inicio, fin, reserva.id))) {
      throw await this.conflicto(espacio, inicio, fin);
    }
    try {
      reserva.cambiarFranja(inicio, fin);
      await this.repo.guardar(reserva);
    } catch (error) {
      if (esSolapeEnBaseDeDatos(error)) throw await this.conflicto(espacio, inicio, fin);
      if (error instanceof Error && !(error instanceof ConflictException)) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    this.emitir(EVENTOS.reservaModificada, reserva);
    return this.detalle(clienteId, reserva.id);
  }

  listar(clienteId: number, estados?: NombreEstado[]) {
    return this.repo.listarDeCliente(clienteId, estados);
  }

  async detalle(clienteId: number, reservaId: number) {
    const vista = await this.repo.vista(reservaId);
    if (!vista) throw new NotFoundException('Reserva no encontrada');
    const reserva = await this.obtenerDelCliente(clienteId, reservaId);
    return { ...vista, cancelacion: politicaPara(reserva).descripcion };
  }

  /** Para el módulo de accesos: la reserva de un código QR (o null si no existe). */
  porCodigo(codigo: string) {
    return this.repo.vistaPorCodigo(codigo.trim().toUpperCase());
  }

  /** Entrada registrada en recepción: si la franja ya ha empezado, la reserva pasa a EN_CURSO. */
  async registrarEntrada(reservaId: number, ahora = new Date()) {
    const reserva = await this.obtener(reservaId);
    if (reserva.nombreEstado === 'CONFIRMADA' && reserva.haEmpezado(ahora)) {
      reserva.iniciar();
      await this.repo.guardar(reserva);
    }
  }

  /** Para el módulo de pagos: reserva del cliente que todavía está pendiente de pago. */
  async pendienteDePago(clienteId: number, reservaId: number) {
    const reserva = await this.obtenerDelCliente(clienteId, reservaId);
    if (reserva.nombreEstado !== 'PENDIENTE' || reserva.estaCaducada()) {
      throw new ConflictException('Esta reserva ya no está pendiente de pago');
    }
    const vista = (await this.repo.vista(reservaId))!;
    return { reserva, vista };
  }

  /**
   * Tarea programada (la invoca ReservasTareas cada minuto): caduca las PENDIENTE sin pagar,
   * pasa a EN_CURSO las que empiezan y a COMPLETADA las que terminan.
   */
  async actualizarEstados(ahora = new Date()) {
    const cambios = { caducadas: 0, iniciadas: 0, completadas: 0 };
    for (const reserva of await this.repo.paraActualizar(ahora)) {
      if (reserva.estaCaducada(ahora)) {
        reserva.caducar();
        cambios.caducadas++;
        await this.repo.guardar(reserva);
        this.emitir(EVENTOS.reservaCancelada, reserva, { motivo: 'CADUCADA', reembolso: 0 });
        continue;
      }
      if (reserva.nombreEstado === 'CONFIRMADA') {
        reserva.iniciar();
        cambios.iniciadas++;
      }
      if (reserva.fin <= ahora) {
        reserva.completar();
        cambios.completadas++;
      }
      await this.repo.guardar(reserva);
    }
    return cambios;
  }

  // ── auxiliares ──

  private async franjaValida(espacio: Espacio, desde: string, hasta: string) {
    const sede = await this.sedes.obtenerSede(espacio.sedeId);
    const inicio = interpretarFechaHora(desde, sede.zonaHoraria);
    const fin = interpretarFechaHora(hasta, sede.zonaHoraria);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
      throw new BadRequestException('Fecha u hora no válida');
    }
    if (inicio.getUTCMinutes() % 30 !== 0 || fin.getUTCMinutes() % 30 !== 0) {
      throw new BadRequestException('Las franjas empiezan y acaban en punto o y media');
    }
    this.disponibilidad.validarFranja(sede, inicio, fin);
    return { inicio, fin };
  }

  /** 409 con el formato del enunciado: { error: "Franja ocupada", alternativas: [ids] }. */
  private async conflicto(espacio: Espacio, inicio: Date, fin: Date) {
    const { alternativas, franjasCercanas } = await this.disponibilidad.alternativas(
      espacio,
      inicio,
      fin,
    );
    return new ConflictException({ error: 'Franja ocupada', alternativas, franjasCercanas });
  }

  private async obtener(id: number) {
    const reserva = await this.repo.buscarPorId(id);
    if (!reserva) throw new NotFoundException('Reserva no encontrada');
    return reserva;
  }

  private async obtenerDelCliente(clienteId: number, id: number) {
    const reserva = await this.obtener(id);
    if (reserva.clienteId !== clienteId) throw new ForbiddenException('Esta reserva no es tuya');
    return reserva;
  }

  private transicion(accion: () => void) {
    try {
      accion();
    } catch (error) {
      if (error instanceof TransicionNoPermitida) throw new ConflictException(error.message);
      throw error;
    }
  }

  /** Observer: avisa a quien escuche (facturación, notificaciones, auditoría) tras guardar. */
  private emitir(evento: string, reserva: Reserva, extra: Partial<EventoReserva> = {}) {
    const carga: EventoReserva = {
      reservaId: reserva.id,
      clienteId: reserva.clienteId,
      espacioId: reserva.espacioId,
      inicio: reserva.inicio,
      fin: reserva.fin,
      importe: reserva.importe,
      codigoAcceso: reserva.codigoAcceso,
      horasPlan: reserva.aDatos().horasPlan,
      ...extra,
    };
    this.eventos.emitAsync(evento, carga).catch((e) => this.logger.error(e));
  }
}
