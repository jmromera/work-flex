/**
 * Límites de uso de la demo. Las cuentas de prueba son públicas (la contraseña sale en la web), así que
 * estos cupos evitan que alguien, a mano o con un script, deje la demo inservible para los demás:
 * llenar todas las franjas, bloquear todos los espacios o saturar el servidor.
 */
export const LIMITES = {
  /** Reservas activas (pendientes, confirmadas o en curso) que puede tener a la vez un usuario. */
  reservasActivasPorUsuario: 10,
  /** Hasta cuántos días vista se puede reservar o bloquear. */
  diasAntelacionMax: 90,
  /** Duración máxima de un bloqueo por mantenimiento. */
  horasBloqueoMax: 72,
  /** Bloqueos futuros que puede tener a la vez un mismo espacio. */
  bloqueosFuturosPorEspacio: 3,
} as const;

/** true si la fecha está más allá del máximo de días vista permitido. */
export const demasiadoLejos = (fecha: Date, ahora = new Date()) =>
  fecha.getTime() - ahora.getTime() > LIMITES.diasAntelacionMax * 86_400_000;
