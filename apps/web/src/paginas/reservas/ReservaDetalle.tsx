import { motion } from 'framer-motion';
import { Check, CircleAlert, LoaderCircle } from 'lucide-react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useReserva } from '../../api/reservas';
import { useSesion } from '../../api/sesion';
import { Ticket } from '../../componentes/ticket/Ticket';
import { fechaDe, horaDe } from '../../utilidades/fechas';
import css from './ReservaDetalle.module.css';

/**
 * Confirmación de la reserva (y su ticket de acceso). Tras la pasarela se llega aquí con ?recien=1:
 * se espera a que el webhook confirme y el ticket sale "impreso" con su QR.
 */
export default function ReservaDetalle() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const recien = params.get('recien') === '1';
  const { usuario } = useSesion();
  const reserva = useReserva(id, true);

  if (!usuario) return <Navigate to={`/entrar?volver=/reservas/${id}`} replace />;
  const r = reserva.data;

  return (
    <div className={css.pagina}>
      {reserva.isPending && <p className={css.estado}>Cargando tu reserva…</p>}
      {reserva.isError && (
        <p className={css.estado}>
          No encontramos esta reserva. <Link to="/reservas">Ver mis reservas</Link>
        </p>
      )}

      {r?.estado === 'PENDIENTE' && (
        <section className={css.cabecera}>
          <LoaderCircle className={css.girando} size={40} aria-hidden />
          <h1>Esperando la confirmación del pago</h1>
          <p>La franja está reservada a tu nombre mientras se completa el pago.</p>
        </section>
      )}

      {r && ['CONFIRMADA', 'EN_CURSO', 'COMPLETADA'].includes(r.estado) && (
        <>
          <section className={css.cabecera}>
            {recien && (
              <motion.div
                className={css.check}
                initial={{ scale: 0, rotate: -40 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                aria-hidden
              >
                <Check size={30} strokeWidth={3} />
              </motion.div>
            )}
            <h1>{recien ? '¡Reservado!' : 'Tu acceso'}</h1>
            <p>
              {recien
                ? 'Este es tu código de acceso. También lo tienes siempre en Mis reservas.'
                : 'Enséñalo en recepción al llegar.'}
            </p>
          </section>
          <Ticket reserva={r} animar={recien} />
          <div className={css.acciones}>
            <Link to="/reservas" className={css.principal}>
              Ver mis reservas
            </Link>
            <Link to="/buscar" className={css.secundario}>
              Reservar otra franja
            </Link>
          </div>
        </>
      )}

      {r?.estado === 'CANCELADA' && (
        <section className={css.cabecera}>
          <CircleAlert size={40} className={css.alerta} aria-hidden />
          <h1>{recien ? 'El pago no se ha completado' : 'Reserva cancelada'}</h1>
          <p>
            {recien
              ? 'El banco ha rechazado el pago, así que no te hemos cobrado nada y el espacio vuelve a estar libre.'
              : 'Esta reserva está cancelada.'}
          </p>
          <div className={css.acciones}>
            <Link
              to={`/espacios/${r.espacio.id}?fecha=${fechaDe(r.inicio)}&desde=${horaDe(r.inicio)}&hasta=${horaDe(r.fin)}`}
              className={css.principal}
            >
              Volver a intentarlo
            </Link>
            <Link to="/reservas" className={css.secundario}>
              Mis reservas
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
