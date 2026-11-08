import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leerToken, pedir } from './cliente';
import type { Plan } from './tipos';

export interface MiMembresia {
  id: number;
  estado: 'PENDIENTE' | 'ACTIVA' | 'SUSPENDIDA' | 'CANCELADA' | 'CADUCADA';
  vigente: boolean;
  fechaInicio: string;
  fechaFin: string;
  horasConsumidas: number;
  horasDisponibles: number;
  plan: Plan;
}

export interface Factura {
  id: number;
  numero: string;
  fechaEmision: string;
  total: number;
  lineas: { concepto: string }[];
}

export const useMiMembresia = (activo: boolean) =>
  useQuery({
    queryKey: ['mias', 'membresia'],
    queryFn: () => pedir<MiMembresia | null>('/api/v1/membresias/mia'),
    enabled: activo,
  });

export const useFacturas = (activo: boolean) =>
  useQuery({
    queryKey: ['mias', 'facturas'],
    queryFn: () => pedir<Factura[]>('/api/v1/facturas'),
    enabled: activo,
  });

/** Contratar o cambiar de plan. Si el plan tiene cuota, devuelve la URL de la pasarela. */
export function useContratarPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (planId: number) => {
      const r = await pedir<{ membresia: MiMembresia; requierePago: boolean }>(
        '/api/v1/membresias',
        {
          method: 'POST',
          body: JSON.stringify({ planId }),
        },
      );
      if (!r.requierePago) return { urlPago: null as string | null };
      const pago = await pedir<{ urlPago: string }>('/api/v1/pagos', {
        method: 'POST',
        body: JSON.stringify({ membresiaId: r.membresia.id }),
      });
      return { urlPago: `${pago.urlPago}?membresia=${r.membresia.id}` };
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['mias'] }),
  });
}

/** Descarga el PDF de una factura (ruta protegida: se pide con el token y se guarda como fichero). */
export async function descargarFactura(f: Factura) {
  const token = leerToken();
  const res = await fetch(`/api/v1/facturas/${f.id}/pdf`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('No se ha podido descargar la factura');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `${f.numero}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
