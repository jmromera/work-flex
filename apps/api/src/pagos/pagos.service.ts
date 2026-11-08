import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { randomBytes } from 'node:crypto';
import { EVENTOS, type EventoPago, type EventoReserva } from '../comun/eventos.js';
import { horaLocal } from '../comun/fechas.js';
import { MembresiasService } from '../membresias/membresias.service.js';
import { ReservasService } from '../reservas/reservas.service.js';
import { firmaValida } from './pasarela/firma.js';
import { type NotificacionPasarela, PasarelaPago } from './pasarela/pasarela-pago.js';
import { PagoRepository } from './pago.repository.js';

/** PagoService del diagrama de secuencia: inicia el cobro y procesa el resultado de la pasarela. */
@Injectable()
export class PagosService {
  private readonly logger = new Logger(PagosService.name);

  constructor(
    private readonly repo: PagoRepository,
    private readonly pasarela: PasarelaPago,
    private readonly reservas: ReservasService,
    private readonly membresias: MembresiasService,
    private readonly config: ConfigService,
    private readonly eventos: EventEmitter2,
  ) {}

  /** POST /pagos con reservaId: cobro de una reserva PENDIENTE. */
  async iniciarPago(clienteId: number, reservaId: number) {
    const { reserva, vista } = await this.reservas.pendienteDePago(clienteId, reservaId);
    const zona = vista.sede.zonaHoraria;
    const concepto = `${vista.espacio.nombre}, ${vista.sede.ciudad} (${horaLocal(reserva.inicio, zona)}–${horaLocal(reserva.fin, zona)})`;
    return this.cobrar({ reservaId }, reserva.importe, concepto);
  }

  /** POST /pagos con membresiaId: primera cuota de un plan contratado. */
  async iniciarPagoMembresia(clienteId: number, membresiaId: number) {
    const m = await this.membresias.pendienteDePago(clienteId, membresiaId);
    return this.cobrar({ membresiaId }, m.plan.precioMensual, `Plan ${m.plan.nombre} (1 mes)`);
  }

  /** Crea el pago y la intención en la pasarela (Adapter): la misma vía para reservas y cuotas. */
  private async cobrar(
    destino: { reservaId?: number; membresiaId?: number },
    importe: number,
    concepto: string,
  ) {
    // Primero el pago (para tener su id), luego la intención en la pasarela con esa referencia.
    const pago = await this.repo.crear({
      ...destino,
      importe,
      referencia: `TMP-${randomBytes(8).toString('hex')}`,
    });
    const intencion = await this.pasarela.crearIntencion({ importe, concepto, pagoId: pago.id });
    await this.repo.cambiarReferencia(pago.id, intencion.referencia);
    return {
      pagoId: pago.id,
      referencia: intencion.referencia,
      urlPago: intencion.urlPago,
      importe,
    };
  }

  /**
   * POST /pagos/webhook: la pasarela nos dice si el pago se aceptó. Se verifica la firma HMAC
   * sobre el cuerpo exacto recibido; sin firma válida, no se toca nada.
   */
  async procesarWebhook(cuerpoCrudo: string, firma: string | undefined) {
    if (!firmaValida(cuerpoCrudo, firma, this.config.getOrThrow<string>('WEBHOOK_SECRET'))) {
      throw new UnauthorizedException('Firma del webhook no válida');
    }
    const aviso = JSON.parse(cuerpoCrudo) as NotificacionPasarela;
    const pago = await this.repo.buscarPorReferencia(aviso.referencia);
    if (!pago || pago.estado !== 'PENDIENTE') return { recibido: true }; // repetido o desconocido

    if (aviso.resultado === 'COMPLETADO') {
      await this.repo.cambiarEstado(pago.id, 'COMPLETADO');
      if (pago.reservaId) {
        try {
          await this.reservas.confirmar(pago.reservaId);
        } catch (error) {
          // La reserva caducó mientras se pagaba: se devuelve el dinero.
          this.logger.warn(`Pago ${pago.id} aceptado pero la reserva ya no se puede confirmar`);
          await this.pasarela.reembolsar(pago.referenciaPasarela, pago.importe);
          await this.repo.cambiarEstado(pago.id, 'REEMBOLSADO');
          throw error;
        }
      }
      if (pago.membresiaId) {
        // Cuota pagada: la membresía se activa y se emite su factura.
        const m = await this.membresias.activar(pago.membresiaId);
        if (m) {
          await this.repo.crearFactura(
            m.usuarioId,
            [
              {
                concepto: `Cuota mensual plan ${m.plan.nombre}`,
                cantidad: 1,
                precioUnitario: pago.importe,
              },
            ],
            [pago.id],
          );
        }
      }
      this.emitir(EVENTOS.pagoCompletado, pago);
    } else {
      await this.repo.cambiarEstado(pago.id, 'FALLIDO');
      if (pago.reservaId) await this.reservas.rechazarPago(pago.reservaId);
      if (pago.membresiaId) await this.membresias.rechazarPago(pago.membresiaId);
      this.emitir(EVENTOS.pagoFallido, pago);
    }
    return { recibido: true };
  }

  /** Observer: reserva confirmada → se emite la factura del pago (RF-13). */
  @OnEvent(EVENTOS.reservaConfirmada, { async: true })
  async facturar(evento: EventoReserva) {
    const pagos = (await this.repo.deReserva(evento.reservaId)).filter(
      (p) => p.estado === 'COMPLETADO' && !p.facturaId,
    );
    if (pagos.length === 0) return; // reserva cubierta por las horas del plan: sin cobro
    const vista = await this.reservas.detalle(evento.clienteId, evento.reservaId);
    const horas = (evento.fin.getTime() - evento.inicio.getTime()) / 3_600_000;
    const id = await this.repo.crearFactura(
      evento.clienteId,
      [
        {
          concepto: `Reserva ${vista.espacio.nombre} (${vista.sede.ciudad}), ${horas} h`,
          cantidad: 1,
          precioUnitario: pagos.reduce((s, p) => s + p.importe, 0),
        },
      ],
      pagos.map((p) => p.id),
    );
    this.logger.log(`Factura ${id} emitida para la reserva ${evento.reservaId}`);
  }

  /** Observer: reserva cancelada → reembolso según la política, o pago pendiente anulado. */
  @OnEvent(EVENTOS.reservaCancelada, { async: true })
  async alCancelar(evento: EventoReserva) {
    for (const pago of await this.repo.deReserva(evento.reservaId)) {
      if (pago.estado === 'PENDIENTE') await this.repo.cambiarEstado(pago.id, 'FALLIDO');
      if (pago.estado === 'COMPLETADO' && (evento.reembolso ?? 0) > 0) {
        await this.pasarela.reembolsar(pago.referenciaPasarela, evento.reembolso!);
        await this.repo.cambiarEstado(pago.id, 'REEMBOLSADO');
      }
    }
  }

  private emitir(
    evento: string,
    pago: { id: number; reservaId: number | null; importe: number; referenciaPasarela: string },
  ) {
    const carga: Omit<EventoPago, 'clienteId'> = {
      pagoId: pago.id,
      reservaId: pago.reservaId,
      importe: pago.importe,
      referencia: pago.referenciaPasarela,
    };
    this.eventos.emitAsync(evento, carga).catch((e) => this.logger.error(e));
  }
}
