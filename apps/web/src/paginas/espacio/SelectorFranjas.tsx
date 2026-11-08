import { motion } from 'framer-motion';
import { aHora, aMinutos, APERTURA, CIERRE } from '../../utilidades/fechas';
import css from './SelectorFranjas.module.css';

export interface Franja {
  desde: string;
  hasta: string;
}

interface Props {
  ocupado: Franja[];
  /** Minutos del día a partir de los cuales se puede reservar (ahora, si es hoy). */
  desdeMinuto: number;
  seleccion: Franja | null;
  onCambiar: (f: Franja) => void;
}

const CELDAS = Array.from({ length: (CIERRE - APERTURA) * 2 }, (_, i) => APERTURA * 60 + i * 30);

/**
 * Selector visual de franjas: una rejilla de medias horas con su estado (libre, ocupada,
 * seleccionada, pasada). Primer toque: elige la hora de inicio (1 h por defecto si está libre).
 * Segundo toque en una celda posterior: alarga la franja hasta ahí si todo está libre.
 */
export function SelectorFranjas({ ocupado, desdeMinuto, seleccion, onCambiar }: Props) {
  const estaOcupada = (m: number) =>
    ocupado.some((o) => aMinutos(o.desde) <= m && m < aMinutos(o.hasta));
  const pasada = (m: number) => m < desdeMinuto;
  const libre = (m: number) => !estaOcupada(m) && !pasada(m);
  const ini = seleccion ? aMinutos(seleccion.desde) : -1;
  const fin = seleccion ? aMinutos(seleccion.hasta) : -1;

  const pulsar = (m: number) => {
    if (!libre(m)) return;
    // Alargar: celda posterior al inicio y todo lo de en medio libre.
    if (seleccion && m >= ini) {
      let todoLibre = true;
      for (let x = ini; x <= m; x += 30) if (!libre(x)) todoLibre = false;
      if (todoLibre && m + 30 !== fin)
        return onCambiar({ desde: aHora(ini), hasta: aHora(m + 30) });
    }
    // Empezar de nuevo: 1 h si cabe, si no media hora.
    const hasta = m + 60 <= CIERRE * 60 && libre(m + 30) ? m + 60 : m + 30;
    onCambiar({ desde: aHora(m), hasta: aHora(hasta) });
  };

  return (
    <div className={css.selector}>
      <div className={css.rejilla} role="group" aria-label="Franjas de media hora">
        {CELDAS.map((m) => {
          const seleccionada = m >= ini && m < fin;
          const estado = seleccionada
            ? 'seleccionada'
            : pasada(m)
              ? 'pasada'
              : estaOcupada(m)
                ? 'ocupada'
                : 'libre';
          return (
            <button
              key={m}
              type="button"
              className={`${css.celda} ${css[estado]} ${m % 60 === 0 ? css.enPunto : ''}`}
              onClick={() => pulsar(m)}
              disabled={estado === 'ocupada' || estado === 'pasada'}
              aria-pressed={seleccionada}
              aria-label={`${aHora(m)} a ${aHora(m + 30)}: ${estado}`}
            >
              {seleccionada && m === ini && (
                <motion.span
                  layoutId="marca-seleccion"
                  className={css.marca}
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              {m % 60 === 0 && <span className={css.etiqueta}>{aHora(m)}</span>}
            </button>
          );
        })}
      </div>
      <ul className={css.leyenda} aria-hidden>
        <li>
          <span className={css.libre} /> Libre
        </li>
        <li>
          <span className={css.ocupada} /> Ocupado
        </li>
        <li>
          <span className={css.seleccionada} /> Tu franja
        </li>
      </ul>
    </div>
  );
}
