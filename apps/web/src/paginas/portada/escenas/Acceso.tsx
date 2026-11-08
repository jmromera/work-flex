import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { CONDICIONES, gsap, useGSAP } from '../movimiento';
import css from './Acceso.module.css';

const PASOS = [
  {
    titulo: 'Busca tu franja',
    texto: 'Elige sede, día y horas. Solo ves lo que está libre, con el precio final.',
  },
  {
    titulo: 'Reserva y paga',
    texto: 'Si tu plan cubre las horas, no pagas nada más. Si no, pagas en línea.',
  },
  {
    titulo: 'Entra con tu QR',
    texto: 'Tu código aparece en la app al momento. Lo enseñas en recepción y pasas.',
  },
];

/**
 * Escena 6, "tu acceso": el ticket con el QR sale de la ranura y gira con el scroll.
 * Incluye el "cómo funciona" en tres pasos (aquí sí hay una secuencia real) y la llamada final.
 */
export function Acceso() {
  const raiz = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(CONDICIONES, (contexto) => {
        if (!contexto.conditions?.movimiento) return;
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: '[data-impresora]',
            start: 'top 85%',
            end: 'bottom 20%',
            scrub: 0.6,
          },
        });
        tl.fromTo(
          '[data-ticket]',
          { yPercent: -102 },
          { yPercent: 0, ease: 'power2.out', duration: 1 },
        ).fromTo(
          '[data-ticket]',
          { rotateY: -24, rotateX: 8 },
          { rotateY: 10, rotateX: 0, ease: 'none', duration: 1.4 },
          0.2,
        );
      });
    },
    { scope: raiz },
  );

  return (
    <section className={css.acceso} ref={raiz} aria-labelledby="titulo-acceso">
      <div className={css.texto}>
        <h2 id="titulo-acceso" className={css.titulo}>
          Tu llave es un código.
        </h2>
        <ol className={css.pasos}>
          {PASOS.map((p) => (
            <li key={p.titulo}>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>
        <Link to="/buscar" className={css.cta}>
          Reserva tu primera hora
        </Link>
      </div>

      <div className={css.impresora} data-impresora aria-hidden>
        <div className={css.ranura} />
        <div className={css.recorte}>
          <div className={css.ticket} data-ticket>
            <div className={css.ticketCabecera}>
              <span className={css.marca}>WorkFlex</span>
              <span>Madrid, Chamberí</span>
            </div>
            <p className={css.espacio}>Sala Roble</p>
            <p className={css.cuando}>Martes, de 10:00 a 12:00</p>
            <img className={css.qr} src="/media/portada/qr-demo.svg" alt="" />
            <p className={css.codigo}>WF-7K3MQ2XA</p>
            <p className={css.nota}>Válido solo durante tu franja</p>
          </div>
        </div>
      </div>
    </section>
  );
}
