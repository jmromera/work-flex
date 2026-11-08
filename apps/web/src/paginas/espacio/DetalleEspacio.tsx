import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, MapPin, Monitor, PenLine, Projector, Users, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorApi, pedir } from '../../api/cliente';
import { useEspaciosDeSede, useOcupacion } from '../../api/hooks';
import { type Conflicto409, useAccionesReserva, usePresupuesto } from '../../api/reservas';
import { useSesion } from '../../api/sesion';
import type { Espacio, Sede } from '../../api/tipos';
import { useAvisos } from '../../componentes/avisos/Avisos';
import {
  ahoraEnMadrid,
  aMinutos,
  APERTURA,
  fechaLarga,
  franjaPorDefecto,
} from '../../utilidades/fechas';
import { formatoEuros, IMAGEN_TIPO, NOMBRE_TIPO, personas } from '../../utilidades/formato';
import css from './DetalleEspacio.module.css';
import { type Franja, SelectorFranjas } from './SelectorFranjas';

const ICONO_EQUIPO: Record<string, typeof Monitor> = {
  Proyector: Projector,
  Pizarra: PenLine,
  Pantalla: Monitor,
  Videoconferencia: Video,
};

/**
 * Detalle del espacio y elección de franja (pantalla 4 de los wireframes): rejilla de horas con
 * la ocupación real, desglose de precio que se recalcula al momento y botón para reservar.
 */
export default function DetalleEspacio() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const defecto = franjaPorDefecto();
  const fecha = params.get('fecha') ?? defecto.fecha;
  const seleccion: Franja | null =
    params.get('desde') && params.get('hasta')
      ? { desde: params.get('desde')!, hasta: params.get('hasta')! }
      : null;

  const espacio = useQuery({
    queryKey: ['espacio', id],
    queryFn: () => pedir<Espacio & { sede: Sede }>(`/api/v1/espacios/${id}`),
  });
  const sedeId = espacio.data?.sedeId ?? 0;
  const ocupacion = useOcupacion(sedeId, fecha);
  const presupuesto = usePresupuesto(id, fecha, seleccion?.desde, seleccion?.hasta);

  const ocupado = useMemo(
    () => ocupacion.data?.espacios.find((e) => e.id === id)?.ocupado ?? [],
    [ocupacion.data, id],
  );
  const hoy = ahoraEnMadrid();
  const desdeMinuto =
    fecha === hoy.fecha ? hoy.minutos : fecha < hoy.fecha ? 24 * 60 : APERTURA * 60;

  // Si la franja elegida choca con la ocupación (p. ej. al cambiar de día), se descarta.
  const seleccionValida =
    seleccion &&
    !ocupado.some(
      (o) =>
        aMinutos(o.desde) < aMinutos(seleccion.hasta) &&
        aMinutos(seleccion.desde) < aMinutos(o.hasta),
    ) &&
    aMinutos(seleccion.desde) >= desdeMinuto
      ? seleccion
      : null;

  const cambiar = (cambios: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(cambios)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    setParams(p, { replace: true });
  };

  if (espacio.isError) {
    return (
      <div className={css.pagina}>
        <p>Este espacio no existe.</p>
        <Link to="/buscar">Volver a la búsqueda</Link>
      </div>
    );
  }
  const e = espacio.data;

  return (
    <div className={css.pagina}>
      <Link
        to={`/buscar?sedeId=${sedeId || 1}&fecha=${fecha}${seleccion ? `&desde=${seleccion.desde}&hasta=${seleccion.hasta}` : ''}`}
        className={css.volver}
      >
        <ArrowLeft size={16} aria-hidden /> Volver a los resultados
      </Link>

      <div className={css.columnas}>
        <div className={css.principal}>
          <div className={css.foto}>
            {e && <img src={e.imagen ?? IMAGEN_TIPO[e.tipo]} alt="" />}
          </div>
          <header className={css.cabecera}>
            <p className={css.tipo}>{e ? NOMBRE_TIPO[e.tipo] : ' '}</p>
            <h1>{e?.nombre ?? 'Cargando…'}</h1>
            {e && (
              <p className={css.sede}>
                <MapPin size={15} aria-hidden /> {e.sede.nombre.replace(' · ', ', ')}.{' '}
                {e.sede.direccion}
              </p>
            )}
          </header>

          {e && (
            <ul className={css.datos}>
              <li>
                <Users size={16} aria-hidden /> {personas(e.capacidad)}
              </li>
              <li>{formatoEuros(e.precioHora, true)}/hora con IVA</li>
              {e.equipamiento.map((x) => {
                const Icono = ICONO_EQUIPO[x];
                return (
                  <li key={x}>
                    {Icono && <Icono size={16} aria-hidden />} {x}
                  </li>
                );
              })}
            </ul>
          )}

          <section className={css.franjas} aria-labelledby="titulo-franja">
            <div className={css.franjasCabecera}>
              <h2 id="titulo-franja">Elige tu franja</h2>
              <label className={css.dia}>
                <span>Día</span>
                <input
                  type="date"
                  value={fecha}
                  min={hoy.fecha}
                  onChange={(ev) => ev.target.value && cambiar({ fecha: ev.target.value })}
                />
              </label>
            </div>
            <p className={css.fechaLarga}>{fechaLarga(fecha)}</p>
            {ocupacion.isPending ? (
              <div className={css.rejillaCargando} aria-hidden />
            ) : (
              <SelectorFranjas
                ocupado={ocupado}
                desdeMinuto={desdeMinuto}
                seleccion={seleccionValida}
                onCambiar={(f) => cambiar({ desde: f.desde, hasta: f.hasta })}
              />
            )}
          </section>
        </div>

        <Resumen
          espacioId={id}
          fecha={fecha}
          seleccion={seleccionValida}
          descartada={seleccion && !seleccionValida && !ocupacion.isPending ? seleccion : null}
          precio={presupuesto.data?.precio}
          plan={presupuesto.data?.plan}
          disponible={presupuesto.data?.disponible}
          calculando={presupuesto.isFetching}
          espacio={e}
          onElegirFranja={(f) => cambiar({ desde: f.desde, hasta: f.hasta })}
        />
      </div>
    </div>
  );
}

interface PropsResumen {
  espacioId: number;
  fecha: string;
  seleccion: Franja | null;
  /** Franja que venía en la URL pero ya no está libre (o ya ha pasado). */
  descartada: Franja | null;
  precio?: {
    base: number;
    descuento: number;
    baseImponible: number;
    iva: number;
    total: number;
    lineas: { concepto: string; importe: number }[];
  };
  disponible?: boolean;
  plan?: { horasDisponibles: number; cubre: boolean };
  calculando: boolean;
  espacio?: Espacio & { sede: Sede };
  onElegirFranja: (f: Franja) => void;
}

/** Desglose de precio en vivo y botón de reservar (columna derecha; barra fija abajo en móvil). */
function Resumen({
  espacioId,
  fecha,
  seleccion,
  descartada,
  precio,
  disponible,
  plan,
  calculando,
  espacio,
  onElegirFranja,
}: PropsResumen) {
  const { usuario } = useSesion();
  const navegar = useNavigate();
  const { pathname, search } = useLocation();
  const avisar = useAvisos();
  const { crear, pagar } = useAccionesReserva();
  const otros = useEspaciosDeSede(espacio?.sedeId ?? 0);
  const ocupado = crear.isPending || pagar.isPending;
  // Flujo 5b: si la franja cabe en las horas del plan, por defecto se usan (sin pagar).
  const [usarHoras, setUsarHoras] = useState(true);
  const conHoras = !!plan?.cubre && usarHoras;

  const reservar = async () => {
    if (!seleccion) return;
    if (!usuario) {
      navegar(`/entrar?volver=${encodeURIComponent(pathname + search)}`);
      return;
    }
    try {
      const reserva = await crear.mutateAsync({
        espacioId,
        inicio: `${fecha}T${seleccion.desde}`,
        fin: `${fecha}T${seleccion.hasta}`,
        usarHorasPlan: conHoras,
      });
      // Cubierta por el plan: ya está confirmada, sin pasar por la pasarela.
      if (reserva.estado === 'CONFIRMADA') {
        navegar(`/reservas/${reserva.id}?recien=1`);
        return;
      }
      const pago = await pagar.mutateAsync(reserva.id);
      navegar(`${pago.urlPago}?reserva=${reserva.id}`);
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 409 && 'alternativas' in error.cuerpo) {
        // Alguien se ha adelantado: proponer alternativas en un clic (409 con alternativas).
        const c = error.cuerpo as unknown as Conflicto409;
        const nombres = new Map(otros.data?.map((x) => [x.id, x.nombre]));
        avisar({
          tipo: 'error',
          titulo: 'Alguien se te ha adelantado',
          texto: 'Esa franja acaba de ocuparse. Prueba con una de estas:',
          acciones: [
            ...c.franjasCercanas.map((f) => ({
              texto: `De ${f.desde} a ${f.hasta}`,
              alPulsar: () => onElegirFranja(f),
            })),
            ...c.alternativas.slice(0, 2).map((idAlt) => ({
              texto: nombres.get(idAlt) ?? `Espacio ${idAlt}`,
              alPulsar: () =>
                navegar(
                  `/espacios/${idAlt}?fecha=${fecha}&desde=${seleccion.desde}&hasta=${seleccion.hasta}`,
                ),
            })),
          ],
        });
      } else if (error instanceof ErrorApi && error.estado === 401) {
        navegar(`/entrar?volver=${encodeURIComponent(pathname + search)}`);
      } else {
        avisar({
          tipo: 'error',
          titulo: 'No se ha podido reservar',
          texto: error instanceof Error ? error.message : undefined,
        });
      }
    }
  };

  const horas = seleccion ? (aMinutos(seleccion.hasta) - aMinutos(seleccion.desde)) / 60 : 0;

  return (
    <aside className={css.resumen} aria-label="Resumen de la reserva">
      <h2 className={css.resumenTitulo}>Tu reserva</h2>
      {!seleccion ? (
        <p className={css.pista}>
          {descartada
            ? `De ${descartada.desde} a ${descartada.hasta} ya no está libre. Toca otra hora en la rejilla.`
            : 'Toca una hora libre en la rejilla para elegir tu franja.'}
        </p>
      ) : (
        <>
          <p className={css.franjaElegida}>
            De <strong>{seleccion.desde}</strong> a <strong>{seleccion.hasta}</strong>
            <span>{horas === 1 ? '1 hora' : `${String(horas).replace('.', ',')} horas`}</span>
          </p>
          <dl className={css.desglose} aria-busy={calculando}>
            <div>
              <dt>Precio base</dt>
              <dd>{precio ? formatoEuros(precio.base) : '…'}</dd>
            </div>
            <AnimatePresence initial={false} mode="popLayout">
              {conHoras ? (
                // Flujo 5b: la franja la pagan las horas del plan; no hay importe ni IVA.
                <motion.div
                  key="plan"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <dt>Con tus horas del plan</dt>
                  <dd className={css.descuento}>−{precio ? formatoEuros(precio.base) : '…'}</dd>
                </motion.div>
              ) : (
                <motion.div
                  key="pago"
                  className={css.grupo}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  {precio && precio.descuento > 0 && (
                    <div>
                      <dt>Descuentos</dt>
                      <dd className={css.descuento}>−{formatoEuros(precio.descuento)}</dd>
                    </div>
                  )}
                  <div className={css.suave}>
                    <dt>Base imponible</dt>
                    <dd>{precio ? formatoEuros(precio.baseImponible) : '…'}</dd>
                  </div>
                  <div className={css.suave}>
                    <dt>IVA (21 %)</dt>
                    <dd>{precio ? formatoEuros(precio.iva) : '…'}</dd>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div className={css.total}>
              <dt>Total</dt>
              <dd>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={conHoras ? 'plan' : (precio?.total ?? 'nada')}
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -12, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    {conHoras ? formatoEuros(0) : precio ? formatoEuros(precio.total) : '…'}
                  </motion.span>
                </AnimatePresence>
              </dd>
            </div>
          </dl>
          {plan?.cubre && (
            <label className={css.usarHoras}>
              <input
                type="checkbox"
                checked={usarHoras}
                onChange={(e) => setUsarHoras(e.target.checked)}
              />
              <span>
                Usar {horas === 1 ? '1 hora' : `${String(horas).replace('.', ',')} horas`} de mi
                plan
                <small>
                  Te quedan {String(plan.horasDisponibles).replace('.', ',')} h este mes
                </small>
              </span>
            </label>
          )}
          {disponible === false && (
            <p className={css.aviso}>Esta franja ya no está libre. Elige otra.</p>
          )}
        </>
      )}

      <button
        type="button"
        className={css.reservar}
        disabled={!seleccion || !precio || disponible === false || ocupado}
        onClick={() => void reservar()}
      >
        {ocupado
          ? 'Reservando…'
          : !usuario && seleccion
            ? 'Entra para reservar'
            : conHoras && seleccion
              ? 'Reservar con mis horas'
              : precio && seleccion
                ? `Reservar por ${formatoEuros(precio.total)}`
                : 'Reservar'}
      </button>
      <p className={css.letraPequena}>
        {conHoras
          ? 'Sin pago: se descuenta de las horas de tu plan. Si cancelas con más de 24 h, te las devolvemos.'
          : 'Te guardamos la franja 10 minutos mientras pagas. Cancelación gratis hasta 24 h antes.'}
      </p>
    </aside>
  );
}
