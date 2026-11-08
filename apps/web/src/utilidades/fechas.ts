// Fechas en la zona de las sedes (las tres están en Europe/Madrid).
const ZONA = 'Europe/Madrid';
export const APERTURA = 8;
export const CIERRE = 20;

/** Fecha y minutos del día actuales en Madrid. */
export function ahoraEnMadrid(): { fecha: string; minutos: number } {
  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(ahora);
  const [h, m] = new Intl.DateTimeFormat('es-ES', {
    timeZone: ZONA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(ahora)
    .split(':')
    .map(Number);
  return { fecha, minutos: h * 60 + m };
}

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export const aHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

export const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Franja que se propone por defecto: la próxima media hora de hoy y dos horas de duración.
 * Si la sede cierra en menos de una hora, mañana a las 10:00.
 */
export function franjaPorDefecto(): { fecha: string; desde: string; hasta: string } {
  const { fecha, minutos } = ahoraEnMadrid();
  const siguiente = Math.max(Math.ceil((minutos + 1) / 30) * 30, APERTURA * 60);
  if (siguiente > (CIERRE - 1) * 60) {
    return { fecha: sumarDias(fecha, 1), desde: '10:00', hasta: '12:00' };
  }
  return { fecha, desde: aHora(siguiente), hasta: aHora(Math.min(siguiente + 120, CIERRE * 60)) };
}

/** Horas seleccionables (cada media hora entre la apertura y el cierre). */
export const HORAS = Array.from({ length: (CIERRE - APERTURA) * 2 + 1 }, (_, i) =>
  aHora(APERTURA * 60 + i * 30),
);

export function fechaLarga(fecha: string): string {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(a, m - 1, d)));
}

// ── Instantes que devuelve la API (ISO en UTC) mostrados en la hora de Madrid ──

/** "10:00" */
export const horaDe = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', {
    timeZone: ZONA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));

/** "2026-11-10" (fecha local de Madrid) */
export const fechaDe = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(iso));

/** "hoy", "mañana" o "martes, 10 de noviembre" */
export function diaRelativo(iso: string): string {
  const fecha = fechaDe(iso);
  const hoy = ahoraEnMadrid().fecha;
  if (fecha === hoy) return 'hoy';
  if (fecha === sumarDias(hoy, 1)) return 'mañana';
  return fechaLarga(fecha);
}
