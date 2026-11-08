import { animate, useInView, useReducedMotion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import css from './Indicador.module.css';

interface Props {
  etiqueta: string;
  valor: number;
  /** Cómo escribir el número (euros, %, entero...). */
  formato?: (n: number) => string;
  detalle?: string;
}

const entero = (n: number) => Math.round(n).toLocaleString('es-ES');

/**
 * Tarjeta de indicador con contador animado: el número sube de 0 a su valor al aparecer.
 * Con movimiento reducido, se muestra directamente el valor final.
 */
export function Indicador({ etiqueta, valor, formato = entero, detalle }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const quieto = useReducedMotion();
  const anterior = useRef(0);

  useEffect(() => {
    const nodo = ref.current;
    if (!nodo) return;
    if (quieto || !visible) {
      nodo.textContent = formato(valor);
      return;
    }
    const controles = animate(anterior.current, valor, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => (nodo.textContent = formato(v)),
    });
    anterior.current = valor;
    return () => controles.stop();
  }, [valor, visible, quieto, formato]);

  return (
    <div className={css.indicador}>
      <span className={css.etiqueta}>{etiqueta}</span>
      <span ref={ref} className={css.valor} aria-label={`${etiqueta}: ${formato(valor)}`}>
        {formato(valor)}
      </span>
      {detalle && <span className={css.detalle}>{detalle}</span>}
    </div>
  );
}
