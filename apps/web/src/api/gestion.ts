import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pedir } from './cliente';
import type { TipoEspacio } from './tipos';

// Hooks del gestor de sede y del administrador (paneles, accesos, bloqueos y reportes).

export interface PanelSede {
  sede: { id: number; nombre: string; ciudad: string };
  fecha: string;
  indicadores: { ocupacion: number; reservas: number; entradas: number; ingresos: number };
  porHora: { hora: string; ocupados: number; total: number; ocupacion: number }[];
  agenda: {
    id: number;
    cliente: string;
    espacio: string;
    tipo: TipoEspacio;
    desde: string;
    hasta: string;
    estado: string;
    codigoAcceso: string | null;
    haEntrado: boolean;
  }[];
  espacios: {
    id: number;
    nombre: string;
    tipo: TipoEspacio;
    estado: string;
    ocupadoAhora: boolean;
    bloqueos: { id: number; motivo: string; desde: string; hasta: string }[];
  }[];
}

export interface ResultadoAcceso {
  valido: boolean;
  motivo?: string;
  mensaje?: string;
  codigo: string;
  yaHabiaEntrado?: boolean;
  entrada?: string;
  reserva: {
    reservaId: number;
    cliente: string;
    espacio: string;
    sede: string;
    inicio: string;
    fin: string;
  } | null;
}

export interface Reporte {
  desde: string;
  hasta: string;
  totales: { reservas: number; horas: number; ocupacion: number; ingresos: number };
  porSede: {
    sedeId: number;
    sede: string;
    reservas: number;
    horas: number;
    ocupacion: number;
    ingresos: number;
  }[];
  porTipo: {
    tipo: TipoEspacio;
    reservas: number;
    horas: number;
    ocupacion: number;
    ingresos: number;
  }[];
  porFranja: { hora: string; ocupacion: number }[];
  porDia: { fecha: string; ocupacion: number; ingresos: number; reservas: number }[];
}

export const usePanel = (fecha: string, sedeId: number | undefined, activo: boolean) =>
  useQuery({
    enabled: activo,
    queryKey: ['panel', fecha, sedeId],
    queryFn: () =>
      pedir<PanelSede>(`/api/v1/panel/sede?fecha=${fecha}${sedeId ? `&sedeId=${sedeId}` : ''}`),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

export const useReporte = (
  desde: string,
  hasta: string,
  sedeId: number | undefined,
  activo: boolean,
) =>
  useQuery({
    enabled: activo,
    queryKey: ['reporte', desde, hasta, sedeId],
    queryFn: () =>
      pedir<Reporte>(
        `/api/v1/reportes/ocupacion?desde=${desde}&hasta=${hasta}${sedeId ? `&sedeId=${sedeId}` : ''}`,
      ),
    placeholderData: keepPreviousData,
  });

export function useAccionesGestion() {
  const qc = useQueryClient();
  const refrescar = () => {
    void qc.invalidateQueries({ queryKey: ['panel'] });
    void qc.invalidateQueries({ queryKey: ['ocupacion'] });
  };
  return {
    validar: useMutation({
      mutationFn: (d: { codigo: string; metodo?: 'QR' | 'RECEPCION' }) =>
        pedir<ResultadoAcceso>('/api/v1/accesos/validar', {
          method: 'POST',
          body: JSON.stringify(d),
        }),
      onSuccess: refrescar,
    }),
    bloquear: useMutation({
      mutationFn: ({
        espacioId,
        ...d
      }: {
        espacioId: number;
        inicio: string;
        fin: string;
        motivo: string;
      }) =>
        pedir(`/api/v1/espacios/${espacioId}/bloqueos`, {
          method: 'POST',
          body: JSON.stringify(d),
        }),
      onSuccess: refrescar,
    }),
    quitarBloqueo: useMutation({
      mutationFn: (id: number) => pedir(`/api/v1/bloqueos/${id}`, { method: 'DELETE' }),
      onSuccess: refrescar,
    }),
  };
}
