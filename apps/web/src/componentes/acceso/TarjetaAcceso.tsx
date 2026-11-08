import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { ResultadoAcceso } from '../../api/gestion';
import { diaRelativo, horaDe } from '../../utilidades/fechas';
import css from './TarjetaAcceso.module.css';

/** Resultado de validar un QR: verde (puede pasar) o terracota (no), siempre con texto e icono. */
export function TarjetaAcceso({ resultado }: { resultado: ResultadoAcceso }) {
  const r = resultado.reserva;
  return (
    <motion.section
      className={`${css.tarjeta} ${resultado.valido ? css.valido : css.rechazo}`}
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      role="status"
      aria-live="assertive"
    >
      <motion.span
        className={css.icono}
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 15, delay: 0.1 }}
        aria-hidden
      >
        {resultado.valido ? <Check size={30} strokeWidth={3} /> : <X size={30} strokeWidth={3} />}
      </motion.span>
      <div>
        <h2>
          {resultado.valido
            ? resultado.yaHabiaEntrado
              ? 'Ya había entrado'
              : 'Puede pasar'
            : 'No puede pasar'}
        </h2>
        {!resultado.valido && <p className={css.motivo}>{resultado.mensaje}</p>}
        {r && (
          <dl className={css.datos}>
            <div>
              <dt>Cliente</dt>
              <dd>{r.cliente}</dd>
            </div>
            <div>
              <dt>Espacio</dt>
              <dd>{r.espacio}</dd>
            </div>
            <div>
              <dt>Franja</dt>
              <dd>
                <span className={css.dia}>{diaRelativo(r.inicio)}</span>, de {horaDe(r.inicio)} a{' '}
                {horaDe(r.fin)}
              </dd>
            </div>
            {resultado.entrada && (
              <div>
                <dt>Entrada registrada</dt>
                <dd>{horaDe(resultado.entrada)}</dd>
              </div>
            )}
          </dl>
        )}
        <p className={css.codigo}>{resultado.codigo}</p>
      </div>
    </motion.section>
  );
}
