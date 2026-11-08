/**
 * Utilidades de fecha con zona horaria, sin librerías externas.
 * La API recibe horas "de pared" sin zona ("2026-10-13T10:00") y las interpreta en la zona de la sede.
 */

/** Diferencia (en minutos) entre la hora local de `zona` y UTC en el instante dado. */
function desfaseMinutos(instante: Date, zona: string): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instante);
  const v = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  const comoUtc = Date.UTC(
    v('year'),
    v('month') - 1,
    v('day'),
    v('hour'),
    v('minute'),
    v('second'),
  );
  return Math.round((comoUtc - instante.getTime()) / 60_000);
}

/** Convierte una fecha y hora locales de una zona (p. ej. Europe/Madrid) al instante UTC correspondiente. */
export function fechaEnZona(fecha: string, hora: string, zona: string): Date {
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  const supuesto = Date.UTC(a, m - 1, d, h, min);
  // Dos pasadas para acertar también en los días de cambio de hora.
  let resultado = supuesto - desfaseMinutos(new Date(supuesto), zona) * 60_000;
  resultado = supuesto - desfaseMinutos(new Date(resultado), zona) * 60_000;
  return new Date(resultado);
}

/** Interpreta "YYYY-MM-DDTHH:mm" en la zona dada. Si ya trae zona (Z o +01:00), se respeta. */
export function interpretarFechaHora(valor: string, zona: string): Date {
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(valor)) return new Date(valor);
  const [fecha, hora = '00:00'] = valor.split('T');
  return fechaEnZona(fecha, hora.slice(0, 5), zona);
}

/** Fecha local (YYYY-MM-DD) de un instante en una zona. */
export function fechaLocal(instante: Date, zona: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(instante);
}

/** Hora local (HH:mm) de un instante en una zona. */
export function horaLocal(instante: Date, zona: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: zona,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instante);
}

/** Suma días a una fecha YYYY-MM-DD. */
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}
