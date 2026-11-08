/**
 * Regla de acceso (RF-09): un código QR solo abre la puerta durante su franja.
 * Función pura, sin base de datos: así se prueba fácil y se explica en un vistazo.
 */

/** Se puede entrar un poco antes de que empiece la franja. */
export const MINUTOS_ANTES = 15;

export interface DatosAcceso {
  estado: 'PENDIENTE' | 'CONFIRMADA' | 'EN_CURSO' | 'COMPLETADA' | 'CANCELADA';
  inicio: Date;
  fin: Date;
  sedeId: number;
}

export type MotivoRechazo =
  'NO_EXISTE' | 'NO_PAGADA' | 'CANCELADA' | 'TERMINADA' | 'DEMASIADO_PRONTO' | 'OTRA_SEDE';

export type ResultadoAcceso =
  { valido: true } | { valido: false; motivo: MotivoRechazo; mensaje: string };

const MENSAJES: Record<MotivoRechazo, string> = {
  NO_EXISTE: 'Este código no corresponde a ninguna reserva',
  NO_PAGADA: 'La reserva aún no está pagada',
  CANCELADA: 'La reserva está cancelada',
  TERMINADA: 'La franja de esta reserva ya ha terminado',
  DEMASIADO_PRONTO: `Aún es pronto: se puede entrar ${MINUTOS_ANTES} minutos antes del inicio`,
  OTRA_SEDE: 'Esta reserva es de otra sede',
};

const rechazo = (motivo: MotivoRechazo): ResultadoAcceso => ({
  valido: false,
  motivo,
  mensaje: MENSAJES[motivo],
});

/**
 * @param sedeDelGestor sede del gestor que valida (null = administrador, cualquier sede)
 */
export function evaluarAcceso(
  r: DatosAcceso | null,
  sedeDelGestor: number | null,
  ahora = new Date(),
): ResultadoAcceso {
  if (!r) return rechazo('NO_EXISTE');
  if (sedeDelGestor !== null && r.sedeId !== sedeDelGestor) return rechazo('OTRA_SEDE');
  if (r.estado === 'CANCELADA') return rechazo('CANCELADA');
  if (r.estado === 'PENDIENTE') return rechazo('NO_PAGADA');
  if (r.estado === 'COMPLETADA' || r.fin <= ahora) return rechazo('TERMINADA');
  if (ahora.getTime() < r.inicio.getTime() - MINUTOS_ANTES * 60_000)
    return rechazo('DEMASIADO_PRONTO');
  return { valido: true };
}
