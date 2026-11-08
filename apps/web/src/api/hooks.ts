import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { pedir } from './cliente';
import type {
  Busqueda,
  Disponibilidad,
  Espacio,
  OcupacionDia,
  Plan,
  ResumenSede,
  Sede,
} from './tipos';

// Hooks de TanStack Query: caché, estados de carga y reintentos en un solo sitio.

export const useSedes = () =>
  useQuery({
    queryKey: ['sedes'],
    queryFn: () => pedir<Sede[]>('/api/v1/sedes'),
    staleTime: 10 * 60_000,
  });

export const usePlanes = () =>
  useQuery({
    queryKey: ['planes'],
    queryFn: () => pedir<Plan[]>('/api/v1/planes'),
    staleTime: 10 * 60_000,
  });

export const useEspaciosDeSede = (sedeId: number) =>
  useQuery({
    queryKey: ['sedes', sedeId, 'espacios'],
    enabled: sedeId > 0,
    queryFn: () => pedir<Espacio[]>(`/api/v1/sedes/${sedeId}/espacios`),
    staleTime: 10 * 60_000,
  });

export const useResumenHoy = () =>
  useQuery({
    queryKey: ['resumen-hoy'],
    queryFn: () => pedir<ResumenSede[]>('/api/v1/espacios/resumen-hoy'),
    refetchInterval: 60_000,
  });

export const useOcupacion = (sedeId: number, fecha: string) =>
  useQuery({
    queryKey: ['ocupacion', sedeId, fecha],
    enabled: sedeId > 0,
    queryFn: () =>
      pedir<OcupacionDia>(`/api/v1/espacios/ocupacion?sedeId=${sedeId}&fecha=${fecha}`),
  });

/** Búsqueda de disponibilidad. Mientras llega la nueva respuesta se mantiene la anterior (sin parpadeos). */
export const useDisponibilidad = (b: Busqueda | null) =>
  useQuery({
    queryKey: ['disponibilidad', b],
    enabled: b !== null,
    placeholderData: keepPreviousData,
    queryFn: () => {
      const q = new URLSearchParams({
        sedeId: String(b!.sedeId),
        fecha: b!.fecha,
        desde: b!.desde,
        hasta: b!.hasta,
      });
      if (b!.tipo) q.set('tipo', b!.tipo);
      if (b!.capacidad) q.set('capacidad', String(b!.capacidad));
      return pedir<Disponibilidad>(`/api/v1/espacios/disponibilidad?${q}`);
    },
  });
