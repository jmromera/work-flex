import { Injectable, Module } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EVENTOS, type EventoPago, type EventoReserva } from '../comun/eventos.js';
import { PrismaService } from '../comun/prisma/prisma.service.js';

/**
 * RF-17 / RNF-09: registro de quién hizo qué y cuándo sobre reservas y pagos.
 * Es otro observador de los mismos eventos: el módulo de reservas no sabe que existe.
 */
@Injectable()
export class AuditoriaListener {
  constructor(private readonly prisma: PrismaService) {}

  @OnEvent(EVENTOS.reservaCreada, { async: true })
  creada(d: EventoReserva) {
    return this.registrar(d.clienteId, 'RESERVA_CREADA', 'reserva', d.reservaId, d);
  }

  @OnEvent(EVENTOS.reservaConfirmada, { async: true })
  confirmada(d: EventoReserva) {
    return this.registrar(d.clienteId, 'RESERVA_CONFIRMADA', 'reserva', d.reservaId, d);
  }

  @OnEvent(EVENTOS.reservaModificada, { async: true })
  modificada(d: EventoReserva) {
    return this.registrar(d.clienteId, 'RESERVA_MODIFICADA', 'reserva', d.reservaId, d);
  }

  @OnEvent(EVENTOS.reservaCancelada, { async: true })
  cancelada(d: EventoReserva) {
    return this.registrar(d.clienteId, `RESERVA_CANCELADA_${d.motivo}`, 'reserva', d.reservaId, d);
  }

  @OnEvent('acceso.registrado', { async: true })
  acceso(d: { registroId: number; reservaId: number; gestorId: number }) {
    return this.registrar(d.gestorId, 'ACCESO_REGISTRADO', 'registro_acceso', d.registroId, d);
  }

  @OnEvent(EVENTOS.pagoCompletado, { async: true })
  pagoCompletado(d: Omit<EventoPago, 'clienteId'>) {
    return this.registrar(null, 'PAGO_COMPLETADO', 'pago', d.pagoId, d);
  }

  @OnEvent(EVENTOS.pagoFallido, { async: true })
  pagoFallido(d: Omit<EventoPago, 'clienteId'>) {
    return this.registrar(null, 'PAGO_FALLIDO', 'pago', d.pagoId, d);
  }

  private async registrar(
    usuarioId: number | null,
    accion: string,
    entidad: string,
    entidadId: number,
    detalle: object,
  ) {
    await this.prisma.auditoria.create({
      data: {
        usuarioId,
        accion,
        entidad,
        entidadId: String(entidadId),
        detalle: JSON.parse(JSON.stringify(detalle)),
      },
    });
  }
}

@Module({ providers: [AuditoriaListener] })
export class AuditoriaModule {}
