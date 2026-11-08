import { motion } from 'framer-motion';
import { Monitor, PenLine, Projector, Users, Video } from 'lucide-react';
import type { ComponentType } from 'react';
import { Link } from 'react-router-dom';
import type { EspacioLibre } from '../../api/tipos';
import { formatoEuros, IMAGEN_TIPO, NOMBRE_TIPO, personas } from '../../utilidades/formato';
import css from './TarjetaEspacio.module.css';

const ICONO_EQUIPO: Record<string, ComponentType<{ size?: number }>> = {
  Proyector: Projector,
  Pizarra: PenLine,
  Pantalla: Monitor,
  Videoconferencia: Video,
};

interface Props {
  espacio: EspacioLibre;
  /** Query string de la búsqueda, para llevar la franja elegida al detalle. */
  busqueda: string;
}

/** Tarjeta de un espacio libre en los resultados: foto, datos clave y precio final de la franja. */
export function TarjetaEspacio({ espacio, busqueda }: Props) {
  const { precio } = espacio;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={css.tarjeta}
    >
      <Link to={`/espacios/${espacio.id}?${busqueda}`} className={css.enlace}>
        <div className={css.foto}>
          <img src={espacio.imagen ?? IMAGEN_TIPO[espacio.tipo]} alt="" loading="lazy" />
          <span className={css.tipo}>{NOMBRE_TIPO[espacio.tipo]}</span>
        </div>
        <div className={css.cuerpo}>
          <h3 className={css.nombre}>{espacio.nombre}</h3>
          <p className={css.datos}>
            <Users size={16} aria-hidden /> {personas(espacio.capacidad)}
            {espacio.zona && <span>Zona {espacio.zona.toLowerCase()}</span>}
          </p>
          {espacio.equipamiento.length > 0 && (
            <ul className={css.equipo} aria-label="Equipamiento">
              {espacio.equipamiento.map((e) => {
                const Icono = ICONO_EQUIPO[e];
                return (
                  <li key={e}>
                    {Icono && <Icono size={14} />}
                    {e}
                  </li>
                );
              })}
            </ul>
          )}
          <div className={css.precio}>
            <span className={css.total}>{formatoEuros(precio.total)}</span>
            <span className={css.detalle}>
              {precio.descuento > 0 && <s>{formatoEuros(precio.base)}</s>}
              {formatoEuros(espacio.precioHora, true)}/h, IVA incluido
            </span>
          </div>
        </div>
      </Link>
    </motion.li>
  );
}

export function TarjetaEsqueleto() {
  return (
    <li className={`${css.tarjeta} ${css.esqueleto}`} aria-hidden>
      <div className={css.foto} />
      <div className={css.cuerpo}>
        <span className={css.linea} style={{ width: '60%' }} />
        <span className={css.linea} style={{ width: '40%' }} />
        <span className={css.linea} style={{ width: '30%', height: '1.6rem' }} />
      </div>
    </li>
  );
}
