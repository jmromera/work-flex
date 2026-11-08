import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pedir } from './cliente';
import type { DesglosePrecio, TipoEspacio } from './tipos';

export type EstadoReserva = 'PENDIENTE' | 'CONFIRMADA' | 'EN_CURSO' | 'COMPLETADA' | 'CANCELADA';

export interface VistaReserva {
  id: number;
  estado: EstadoReserva;
  inicio: string;
  fin: string;
  importe: number;
  horasPlan: number;
  codigoAcceso: string | null;
  expiraEn: string | null;
  espacio: { id: number; nombre: string; tipo: TipoEspacio; imagen: string | null };
  sede: { id: number; nombre: string; ciudad: string; direccion: string; zonaHoraria: string };
  facturaId: number | null;
  cancelacion?: string;
}

export interface ReservaCreada {
  id: number;
  estado: EstadoReserva;
  importe: number;
  horasPlan: number;
  precio: DesglosePrecio;
  expiraEn: string;
}

export interface Conflicto409 {
  error: 'Franja ocupada';
  alternativas: number[];
  franjasCercanas: { desde: string; hasta: string }[];
}

export interface Presupuesto {
  disponible: boolean;
  precio: DesglosePrecio;
  /** Horas que le quedan al cliente en su plan y si cubren esta franja (flujo 5b). */
  plan: { horasDisponibles: number; cubre: boolean };
}

export const useMisReservas = (activo: boolean) =>
  useQuery({
    queryKey: ['mias', 'reservas'],
    queryFn: () => pedir<VistaReserva[]>('/api/v1/reservas'),
    enabled: activo,
  });

export const useReserva = (id: number, refrescar = false) =>
  useQuery({
    queryKey: ['mias', 'reservas', id],
    queryFn: () => pedir<VistaReserva>(`/api/v1/reservas/${id}`),
    // Tras pagar, se consulta hasta que el webhook la confirme.
    refetchInterval: (q) => (refrescar && q.state.data?.estado === 'PENDIENTE' ? 1500 : false),
  });

export const usePresupuesto = (espacioId: number, fecha: string, desde?: string, hasta?: string) =>
  useQuery({
    queryKey: ['presupuesto', espacioId, fecha, desde, hasta],
    enabled: !!desde && !!hasta,
    queryFn: () =>
      pedir<Presupuesto>(
        `/api/v1/espacios/${espacioId}/presupuesto?fecha=${fecha}&desde=${desde}&hasta=${hasta}`,
      ),
  });

/** Acciones sobre reservas; al terminar, refrescan las listas y la ocupación. */
export function useAccionesReserva() {
  const qc = useQueryClient();
  const refrescar = () => {
    void qc.invalidateQueries({ queryKey: ['mias'] });
    void qc.invalidateQueries({ queryKey: ['ocupacion'] });
    void qc.invalidateQueries({ queryKey: ['disponibilidad'] });
  };
  return {
    crear: useMutation({
      mutationFn: (d: {
        espacioId: number;
        inicio: string;
        fin: string;
        usarHorasPlan?: boolean;
      }) => pedir<ReservaCreada>('/api/v1/reservas', { method: 'POST', body: JSON.stringify(d) }),
      onSettled: refrescar,
    }),
    pagar: useMutation({
      mutationFn: (reservaId: number) =>
        pedir<{ referencia: string; urlPago: string; importe: number }>('/api/v1/pagos', {
          method: 'POST',
          body: JSON.stringify({ reservaId }),
        }),
    }),
    cancelar: useMutation({
      mutationFn: (id: number) =>
        pedir<{ reembolso: number; horasDevueltas: number; politica: string }>(
          `/api/v1/reservas/${id}`,
          {
            method: 'DELETE',
          },
        ),
      onSettled: refrescar,
    }),
    modificar: useMutation({
      mutationFn: ({ id, inicio, fin }: { id: number; inicio: string; fin: string }) =>
        pedir<VistaReserva>(`/api/v1/reservas/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ inicio, fin }),
        }),
      onSettled: refrescar,
    }),
  };
}
