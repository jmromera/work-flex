import type { TipoEspacio } from '../api/tipos';

const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const eurosSinDecimales = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

/** 42,5 → "42,50 €"; con `redondo`, los enteros sin decimales ("6 €"). */
export const formatoEuros = (n: number, redondo = false) =>
  redondo && Number.isInteger(n) ? eurosSinDecimales.format(n) : euros.format(n);

export const NOMBRE_TIPO: Record<TipoEspacio, string> = {
  PUESTO: 'Puesto flexible',
  DESPACHO: 'Despacho privado',
  SALA: 'Sala de reuniones',
};

export const IMAGEN_TIPO: Record<TipoEspacio, string> = {
  PUESTO: '/media/espacios/puesto.webp',
  DESPACHO: '/media/espacios/despacho.webp',
  SALA: '/media/espacios/sala.webp',
};

export const personas = (n: number) => (n === 1 ? '1 persona' : `${n} personas`);
