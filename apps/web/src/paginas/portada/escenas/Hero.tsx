import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Buscador } from '../../../componentes/buscador/Buscador';
import { ProximaReserva } from '../../../componentes/proxima/ProximaReserva';
import { franjaPorDefecto } from '../../../utilidades/fechas';
import { aParams } from '../../../utilidades/busqueda';
import { gsap, useGSAP } from '../movimiento';
import css from './Hero.module.css';

/**
 * Escena 1, 8:00. Vídeo en bucle (sin cortes: empieza y acaba en el mismo fotograma),
 * titular y buscador ya funcional. Se pinta sin esperar a la API: el póster es local.
 */
export function Hero({ movimiento }: { movimiento: boolean }) {
  const raiz = useRef<HTMLElement>(null);
  const navegar = useNavigate();

  // El único momento orquestado de la página: el titular sube línea a línea y aparece el buscador.
  useGSAP(
    () => {
      if (!movimiento) return;
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-linea]', { yPercent: 110, duration: 1.1, stagger: 0.14 })
        .from('[data-entrada]', { y: 18, opacity: 0, duration: 0.8, stagger: 0.1 }, '-=0.6');
    },
    { scope: raiz, dependencies: [movimiento] },
  );

  return (
    <section ref={raiz} className={css.hero} aria-labelledby="titulo-hero">
      {movimiento ? (
        <video
          className={css.fondo}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/media/portada/hora-08.webp"
          aria-hidden
        >
          <source src="/media/portada/hero.webm" type="video/webm" />
          <source src="/media/portada/hero.mp4" type="video/mp4" />
        </video>
      ) : (
        <img className={css.fondo} src="/media/portada/hora-08.webp" alt="" />
      )}

      <div className={css.contenido}>
        <h1 id="titulo-hero" className={css.titulo}>
          <span className={css.mascara}>
            <span data-linea>Tu espacio.</span>
          </span>
          <span className={css.mascara}>
            <span data-linea>Tu hora.</span>
          </span>
        </h1>
        <p className={css.lema} data-entrada>
          Reserva un puesto, un despacho o una sala en Madrid, Barcelona o Valencia. Solo el rato
          que lo necesitas, desde media hora.
        </p>
        <div data-entrada>
          <ProximaReserva />
          <Buscador
            variante="hero"
            inicial={{ sedeId: 1, ...franjaPorDefecto() }}
            onBuscar={(b) => navegar(`/buscar?${aParams(b)}`)}
          />
        </div>
      </div>

      <p className={css.pista} data-entrada aria-hidden>
        <span className={css.reloj}>08:00</span> Baja para recorrer el día
      </p>
    </section>
  );
}
