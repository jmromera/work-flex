import { zodResolver } from '@hookform/resolvers/zod';
import { Search } from 'lucide-react';
import { useEffect, useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useSedes } from '../../api/hooks';
import type { Busqueda } from '../../api/tipos';
import { ahoraEnMadrid, aMinutos, HORAS } from '../../utilidades/fechas';
import css from './Buscador.module.css';

const esquema = z
  .object({
    sedeId: z.coerce.number().int().positive({ message: 'Elige una sede' }),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige una fecha'),
    desde: z.string(),
    hasta: z.string(),
    tipo: z.enum(['', 'PUESTO', 'DESPACHO', 'SALA']),
    capacidad: z.coerce.number().int().min(0),
  })
  .refine((v) => aMinutos(v.hasta) > aMinutos(v.desde), {
    path: ['hasta'],
    message: 'La hora de fin tiene que ser posterior a la de inicio',
  })
  .refine((v) => v.fecha >= ahoraEnMadrid().fecha, {
    path: ['fecha'],
    message: 'Esa fecha ya ha pasado',
  });

type Entrada = z.input<typeof esquema>;
type Valores = z.output<typeof esquema>;

const aBusqueda = (v: Valores): Busqueda => ({
  sedeId: v.sedeId,
  fecha: v.fecha,
  desde: v.desde,
  hasta: v.hasta,
  tipo: v.tipo || undefined,
  capacidad: v.capacidad || undefined,
});

interface Props {
  inicial: Busqueda;
  /** "hero": se envía con el botón. "barra": cada cambio válido se aplica al momento. */
  variante: 'hero' | 'barra';
  onBuscar: (b: Busqueda) => void;
}

/** Buscador de espacios: sede, fecha, franja y tipo (paso 1 de la reserva). */
export function Buscador({ inicial, variante, onBuscar }: Props) {
  const id = useId();
  const sedes = useSedes();
  const { register, handleSubmit, watch, formState } = useForm<Entrada, unknown, Valores>({
    resolver: zodResolver(esquema),
    mode: 'onChange',
    defaultValues: {
      sedeId: inicial.sedeId,
      fecha: inicial.fecha,
      desde: inicial.desde,
      hasta: inicial.hasta,
      tipo: inicial.tipo ?? '',
      capacidad: inicial.capacidad ?? 0,
    },
  });

  // En la barra de resultados, cada cambio válido actualiza la búsqueda sin pulsar nada.
  useEffect(() => {
    if (variante !== 'barra') return;
    const suscripcion = watch((valores) => {
      const v = esquema.safeParse(valores);
      if (v.success) onBuscar(aBusqueda(v.data));
    });
    return () => suscripcion.unsubscribe();
  }, [watch, variante, onBuscar]);

  const error = Object.values(formState.errors)[0]?.message;
  const campo = (nombre: string) => `${id}-${nombre}`;

  return (
    <form
      className={`${css.buscador} ${css[variante]}`}
      onSubmit={handleSubmit((v) => onBuscar(aBusqueda(v)))}
      aria-label="Buscar espacio"
      noValidate
    >
      <div className={`${css.campo} ${css.sede}`}>
        <label htmlFor={campo('sede')}>Sede</label>
        {/* La key vuelve a montar el select cuando llegan las sedes, para que conserve la elegida. */}
        <select
          key={sedes.data ? 'sedes' : 'cargando'}
          id={campo('sede')}
          {...register('sedeId')}
          disabled={!sedes.data}
        >
          {!sedes.data && <option value={inicial.sedeId}>Cargando sedes…</option>}
          {sedes.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.ciudad}
            </option>
          ))}
        </select>
      </div>

      <div className={css.campo}>
        <label htmlFor={campo('fecha')}>Día</label>
        <input id={campo('fecha')} type="date" min={ahoraEnMadrid().fecha} {...register('fecha')} />
      </div>

      <div className={css.campo}>
        <label htmlFor={campo('desde')}>Desde</label>
        <select id={campo('desde')} {...register('desde')}>
          {HORAS.slice(0, -1).map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </div>

      <div className={css.campo}>
        <label htmlFor={campo('hasta')}>Hasta</label>
        <select id={campo('hasta')} {...register('hasta')} aria-invalid={!!formState.errors.hasta}>
          {HORAS.slice(1).map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </div>

      <div className={css.campo}>
        <label htmlFor={campo('tipo')}>Espacio</label>
        <select id={campo('tipo')} {...register('tipo')}>
          <option value="">Cualquiera</option>
          <option value="PUESTO">Puesto flexible</option>
          <option value="DESPACHO">Despacho</option>
          <option value="SALA">Sala de reuniones</option>
        </select>
      </div>

      {variante === 'barra' && (
        <div className={css.campo}>
          <label htmlFor={campo('capacidad')}>Personas</label>
          <select id={campo('capacidad')} {...register('capacidad')}>
            <option value={0}>Cualquier nº</option>
            {[2, 4, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                {n} o más
              </option>
            ))}
          </select>
        </div>
      )}

      {variante === 'hero' && (
        <button type="submit" className={css.boton}>
          <Search size={18} aria-hidden />
          Ver espacios libres
        </button>
      )}

      {error && (
        <p className={css.error} role="alert">
          {String(error)}
        </p>
      )}
    </form>
  );
}
