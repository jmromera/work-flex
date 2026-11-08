import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useMisReservas } from '../../api/reservas';
import { useSesion } from '../../api/sesion';
import { diaRelativo, horaDe } from '../../utilidades/fechas';
import { useQr } from '../ticket/Ticket';
import css from './ProximaReserva.module.css';

/** Inicio: la próxima reserva con su QR a mano, sin tener que buscarla en el correo. */
export function ProximaReserva() {
  const { usuario } = useSesion();
  const reservas = useMisReservas(usuario?.rol === 'CLIENTE');
  const proxima = reservas.data?.find(
    (r) => ['CONFIRMADA', 'EN_CURSO'].includes(r.estado) && new Date(r.fin) > new Date(),
  );
  const qr = useQr(proxima?.id ?? 0, !!proxima?.codigoAcceso);
  if (!proxima) return null;

  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
      <Link to={`/reservas/${proxima.id}`} className={css.tarjeta}>
        <span className={css.qr}>{qr && <img src={qr} alt="" />}</span>
        <span className={css.texto}>
          <span className={css.etiqueta}>Tu próxima reserva</span>
          <strong>{proxima.espacio.nombre}</strong>
          <span>
            <span className={css.dia}>{diaRelativo(proxima.inicio)}</span>, de{' '}
            {horaDe(proxima.inicio)} a {horaDe(proxima.fin)}
          </span>
        </span>
        <span className={css.ver}>Ver QR</span>
      </Link>
    </motion.div>
  );
}
