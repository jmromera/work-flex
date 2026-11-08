import { motion } from 'framer-motion';
import { useState } from 'react';
import { usePlanes } from '../../../api/hooks';
import type { Plan } from '../../../api/tipos';
import { formatoEuros } from '../../../utilidades/formato';
import css from './Planes.module.css';

const GIRO_EN_MESA = [-3, 1.5, 3]; // grados: tarjetas dejadas sobre la mesa, no alineadas

/** Escena 5, "tu plan": las membresías como tarjetas sobre una mesa; al elegir una, se da la vuelta. */
export function Planes() {
  const planes = usePlanes();
  const [girada, setGirada] = useState<number | null>(null);

  return (
    <section id="planes" className={css.planes} aria-labelledby="titulo-planes">
      <div className={css.cabecera}>
        <h2 id="titulo-planes" className={css.titulo}>
          Paga por horas o hazte socio.
        </h2>
        <p className={css.intro}>
          Con un plan tienes horas incluidas cada mes y descuento en todo lo que reserves de más.
        </p>
      </div>

      <ul className={css.mesa}>
        {(planes.data ?? []).map((plan, i) => (
          <motion.li
            key={plan.id}
            className={plan.nombre === 'Flex' ? css.destacado : undefined}
            initial={{ opacity: 0, y: -50, rotate: 0 }}
            whileInView={{ opacity: 1, y: 0, rotate: GIRO_EN_MESA[i % 3] }}
            viewport={{ once: true, margin: '-15% 0px' }}
            transition={{ type: 'spring', stiffness: 120, damping: 16, delay: i * 0.1 }}
          >
            <TarjetaPlan
              plan={plan}
              girada={girada === plan.id}
              onGirar={() => setGirada(girada === plan.id ? null : plan.id)}
            />
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

function TarjetaPlan({
  plan,
  girada,
  onGirar,
}: {
  plan: Plan;
  girada: boolean;
  onGirar: () => void;
}) {
  const descuento = Math.round(plan.descuentoReservas * 100);
  return (
    <div className={`${css.tarjeta} ${girada ? css.girada : ''}`}>
      <div className={css.cara} inert={girada || undefined}>
        {plan.nombre === 'Flex' && <span className={css.sello}>Recomendado</span>}
        <h3>{plan.nombre}</h3>
        <p className={css.precio}>
          {plan.precioMensual === 0 ? (
            'Sin cuota'
          ) : (
            <>
              {formatoEuros(plan.precioMensual, true)}
              <small>/mes</small>
            </>
          )}
        </p>
        <p className={css.descripcion}>{plan.descripcion}</p>
        <button type="button" className={css.boton} onClick={onGirar} aria-expanded={girada}>
          Ver qué incluye
        </button>
      </div>

      <div className={`${css.cara} ${css.dorso}`} inert={!girada || undefined}>
        <h3>{plan.nombre}</h3>
        <dl className={css.detalles}>
          <div>
            <dt>Horas incluidas al mes</dt>
            <dd>{plan.horasIncluidas > 0 ? `${plan.horasIncluidas} h` : 'Ninguna'}</dd>
          </div>
          <div>
            <dt>Descuento en reservas</dt>
            <dd>{descuento > 0 ? `${descuento} %` : 'Sin descuento'}</dd>
          </div>
          <div>
            <dt>Sedes</dt>
            <dd>{plan.accesoTodasSedes ? 'Las tres' : 'Donde reserves'}</dd>
          </div>
        </dl>
        <button type="button" className={css.boton} onClick={onGirar}>
          Volver
        </button>
      </div>
    </div>
  );
}
