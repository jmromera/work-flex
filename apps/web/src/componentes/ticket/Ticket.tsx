import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { pedirTexto } from '../../api/cliente';
import type { VistaReserva } from '../../api/reservas';
import { diaRelativo, horaDe } from '../../utilidades/fechas';
import { formatoEuros } from '../../utilidades/formato';
import css from './Ticket.module.css';

/** QR generado por la API al vuelo (SVG), convertido en una imagen `data:` lista para <img>. */
export function useQr(reservaId: number, activo: boolean): string | undefined {
  const { data } = useQuery({
    queryKey: ['mias', 'qr', reservaId],
    queryFn: () => pedirTexto(`/api/v1/reservas/${reservaId}/qr`),
    enabled: activo,
    staleTime: Infinity,
  });
  return data ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data)}` : undefined;
}

/**
 * Ticket de acceso: sale "impreso" y con un ligero giro 3D. Se enseña en recepción para entrar.
 * `animar`: solo en la pantalla de confirmación (en "Mis reservas" aparece sin más).
 */
export function Ticket({ reserva, animar = false }: { reserva: VistaReserva; animar?: boolean }) {
  const qr = useQr(reserva.id, !!reserva.codigoAcceso);
  const barrio = reserva.sede.nombre.split('·')[1]?.trim() ?? reserva.sede.ciudad;

  return (
    <div className={css.escena}>
      <div className={css.ranura} aria-hidden />
      <div className={css.recorte}>
        <motion.article
          className={css.ticket}
          initial={animar ? { y: '-104%', rotateX: 0, rotateY: -18 } : false}
          animate={{ y: '0%', rotateY: 0 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: animar ? 0.35 : 0 }}
          aria-label={`Ticket de acceso a ${reserva.espacio.nombre}`}
        >
          <header className={css.cabecera}>
            <span className={css.marca}>WorkFlex</span>
            <span>
              {reserva.sede.ciudad}, {barrio}
            </span>
          </header>
          <p className={css.espacio}>{reserva.espacio.nombre}</p>
          <p className={css.cuando}>
            <span className={css.dia}>{diaRelativo(reserva.inicio)}</span>, de{' '}
            {horaDe(reserva.inicio)} a {horaDe(reserva.fin)}
          </p>
          <div className={css.qr}>
            {qr ? (
              <img src={qr} alt={`Código QR de acceso ${reserva.codigoAcceso}`} />
            ) : (
              <span className={css.qrVacio} />
            )}
          </div>
          <p className={css.codigo}>{reserva.codigoAcceso}</p>
          <p className={css.direccion}>
            <MapPin size={13} aria-hidden /> {reserva.sede.direccion}
          </p>
          <footer className={css.pie}>
            <span>Válido solo durante tu franja</span>
            <span>
              {reserva.horasPlan > 0 ? 'Incluido en tu plan' : formatoEuros(reserva.importe)}
            </span>
          </footer>
        </motion.article>
      </div>
    </div>
  );
}
