import { motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useResumenHoy, useSedes } from '../../../api/hooks';
import type { ResumenSede } from '../../../api/tipos';
import { aParams } from '../../../utilidades/busqueda';
import { ahoraEnMadrid, franjaPorDefecto } from '../../../utilidades/fechas';
import css from './Sedes.module.css';

/** Escena 4, "las sedes": una tarjeta por ciudad con los espacios que quedan libres hoy. */
export function Sedes() {
  const sedes = useSedes();
  const resumen = useResumenHoy();

  return (
    <section id="sedes" className={css.sedes} aria-labelledby="titulo-sedes">
      <div className={css.cabecera}>
        <h2 id="titulo-sedes" className={css.titulo}>
          Tres ciudades, la misma casa.
        </h2>
        <p className={css.intro}>
          Madera, buena luz y café recién hecho en cada sede. Con el plan Flex entras en las tres.
        </p>
      </div>

      <ul className={css.lista}>
        {(sedes.data ?? []).map((sede, i) => (
          <motion.li
            key={sede.id}
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={{ duration: 0.7, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link
              className={css.tarjeta}
              to={`/buscar?${aParams({ sedeId: sede.id, ...franjaPorDefecto() })}`}
            >
              <img src={sede.imagen ?? ''} alt="" loading="lazy" />
              <div className={css.texto}>
                <h3>{sede.ciudad}</h3>
                <p className={css.barrio}>{sede.nombre.split('·')[1]?.trim() ?? sede.nombre}</p>
                <p className={css.descripcion}>{sede.descripcion}</p>
                <p className={css.direccion}>
                  <MapPin size={14} aria-hidden /> {sede.direccion}
                </p>
              </div>
              <Libres resumen={resumen.data?.find((r) => r.sedeId === sede.id)} />
            </Link>
          </motion.li>
        ))}
        {sedes.isPending &&
          Array.from({ length: 3 }, (_, i) => <li key={i} className={css.esqueleto} aria-hidden />)}
      </ul>
    </section>
  );
}

function Libres({ resumen }: { resumen?: ResumenSede }) {
  if (!resumen) return null;
  const cuando = resumen.fecha === ahoraEnMadrid().fecha ? 'hoy' : 'mañana';
  return (
    <span className={css.libres}>
      <strong>{resumen.libres}</strong> de {resumen.total} espacios con hueco {cuando}
    </span>
  );
}
