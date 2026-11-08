import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorApi } from '../../api/cliente';
import { useDisponibilidad } from '../../api/hooks';
import type { Busqueda } from '../../api/tipos';
import { Buscador } from '../../componentes/buscador/Buscador';
import { TarjetaEspacio, TarjetaEsqueleto } from '../../componentes/tarjeta-espacio/TarjetaEspacio';
import { aHora, aMinutos, CIERRE, fechaLarga, franjaPorDefecto } from '../../utilidades/fechas';
import { aParams, leerBusqueda } from '../../utilidades/busqueda';
import css from './Resultados.module.css';

export default function Resultados() {
  const [params, setParams] = useSearchParams();
  const busqueda = useMemo(() => leerBusqueda(params), [params]);
  const consulta = useDisponibilidad(busqueda);
  const despertando = useTardando(consulta.isPending);
  const cambiar = (b: Busqueda) => {
    const nuevos = aParams(b);
    if (nuevos.toString() !== params.toString()) setParams(nuevos, { replace: true });
  };

  const datos = consulta.data;
  const espacios = datos?.espacios ?? [];
  const error = consulta.error instanceof ErrorApi ? consulta.error.cuerpo.error : null;

  return (
    <div className={css.pagina}>
      <section className={css.filtros} aria-label="Filtros">
        <h1 className={css.titulo}>Encuentra tu hueco</h1>
        <Buscador variante="barra" inicial={busqueda} onBuscar={cambiar} />
      </section>

      <section className={css.resultados} aria-live="polite" aria-busy={consulta.isFetching}>
        <p className={css.resumen}>
          {datos && !error && (
            <>
              <strong>
                {espacios.length === 0
                  ? 'Ningún espacio libre'
                  : espacios.length === 1
                    ? '1 espacio libre'
                    : `${espacios.length} espacios libres`}
              </strong>{' '}
              en {datos.sede.ciudad}, el {fechaLarga(busqueda.fecha)} de {busqueda.desde} a{' '}
              {busqueda.hasta}
            </>
          )}
          {consulta.isPending &&
            (despertando ? 'Despertando el servidor de la demo, unos segundos…' : 'Buscando…')}
        </p>

        {error && (
          <div className={css.aviso} role="alert">
            <p>{error}.</p>
            <button type="button" onClick={() => cambiar({ ...busqueda, ...franjaPorDefecto() })}>
              Buscar la próxima franja libre
            </button>
          </div>
        )}

        {datos && !error && espacios.length === 0 && (
          <div className={css.aviso}>
            <p>No queda nada libre con esos filtros. Prueba con:</p>
            <div className={css.sugerencias}>
              {sugerencias(busqueda).map((s) => (
                <button key={s.texto} type="button" onClick={() => cambiar(s.busqueda)}>
                  {s.texto}
                </button>
              ))}
            </div>
          </div>
        )}

        <motion.ul
          className={css.rejilla}
          layout
          style={{ opacity: consulta.isPlaceholderData ? 0.6 : 1 }}
        >
          <AnimatePresence mode="popLayout">
            {consulta.isPending
              ? Array.from({ length: 6 }, (_, i) => <TarjetaEsqueleto key={`esqueleto-${i}`} />)
              : !error &&
                espacios.map((e) => (
                  <TarjetaEspacio key={e.id} espacio={e} busqueda={aParams(busqueda).toString()} />
                ))}
          </AnimatePresence>
        </motion.ul>
      </section>
    </div>
  );
}

/** Alternativas cuando no hay nada libre: otra franja, otro tipo u otro tamaño. */
function sugerencias(b: Busqueda) {
  const duracion = aMinutos(b.hasta) - aMinutos(b.desde);
  const desde = aMinutos(b.hasta);
  const lista: { texto: string; busqueda: Busqueda }[] = [];
  if (desde + duracion <= CIERRE * 60) {
    const franja = { desde: aHora(desde), hasta: aHora(desde + duracion) };
    lista.push({ texto: `De ${franja.desde} a ${franja.hasta}`, busqueda: { ...b, ...franja } });
  }
  if (b.tipo)
    lista.push({ texto: 'Cualquier tipo de espacio', busqueda: { ...b, tipo: undefined } });
  if (b.capacidad)
    lista.push({ texto: 'Cualquier capacidad', busqueda: { ...b, capacidad: undefined } });
  return lista;
}

/** true si la primera carga tarda más de 3 s (el servidor gratuito de Render se está despertando). */
function useTardando(cargando: boolean) {
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    if (!cargando) return;
    const t = setTimeout(() => setTarda(true), 3000);
    return () => {
      clearTimeout(t);
      setTarda(false);
    };
  }, [cargando]);
  return cargando && tarda;
}
