import type { Busqueda, TipoEspacio } from '../api/tipos';
import { franjaPorDefecto } from './fechas';

/** Convierte la URL en una búsqueda (y al revés): los resultados se pueden compartir y recargar. */
export function leerBusqueda(params: URLSearchParams): Busqueda {
  const def = franjaPorDefecto();
  const tipo = params.get('tipo');
  return {
    sedeId: Number(params.get('sedeId')) || 1,
    fecha: params.get('fecha') ?? def.fecha,
    desde: params.get('desde') ?? def.desde,
    hasta: params.get('hasta') ?? def.hasta,
    tipo:
      tipo === 'PUESTO' || tipo === 'DESPACHO' || tipo === 'SALA'
        ? (tipo as TipoEspacio)
        : undefined,
    capacidad: Number(params.get('capacidad')) || undefined,
  };
}

export function aParams(b: Busqueda): URLSearchParams {
  const p = new URLSearchParams({
    sedeId: String(b.sedeId),
    fecha: b.fecha,
    desde: b.desde,
    hasta: b.hasta,
  });
  if (b.tipo) p.set('tipo', b.tipo);
  if (b.capacidad) p.set('capacidad', String(b.capacidad));
  return p;
}
