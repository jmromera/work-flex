/**
 * Eventos de dominio (patrón Observer con @nestjs/event-emitter).
 * Quien emite no sabe quién escucha: el módulo de reservas avisa de que una reserva se ha
 * confirmado, y facturación, notificaciones y auditoría reaccionan cada uno por su cuenta.
 * Se emiten siempre DESPUÉS de confirmar la transacción en la base de datos.
 */
export const EVENTOS = {
  reservaCreada: 'reserva.creada',
  reservaConfirmada: 'reserva.confirmada',
  reservaCancelada: 'reserva.cancelada',
  reservaModificada: 'reserva.modificada',
  pagoCompletado: 'pago.completado',
  pagoFallido: 'pago.fallido',
} as const;

export interface EventoReserva {
  reservaId: number;
  clienteId: number;
  espacioId: number;
  inicio: Date;
  fin: Date;
  importe: number;
  codigoAcceso?: string | null;
  /** Solo en reserva.cancelada */
  motivo?: 'CLIENTE' | 'PAGO_RECHAZADO' | 'CADUCADA';
  /** Solo en reserva.cancelada: importe a devolver según la política de cancelación */
  reembolso?: number;
  /** Solo en reserva.cancelada: fracción que se devuelve (1 = todo, 0 = nada) */
  fraccionReembolso?: number;
  /** Horas pagadas con el plan de membresía (flujo 5b) */
  horasPlan?: number;
}

export interface EventoPago {
  pagoId: number;
  reservaId: number | null;
  clienteId: number;
  importe: number;
  referencia: string;
}
