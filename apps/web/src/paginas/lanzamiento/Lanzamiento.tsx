import { Coffee } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { EMAIL_CONTACTO, RUTAS_LEGALES } from '../legal/enlaces';
import css from './Lanzamiento.module.css';

/** Portada de «Próximamente» (ver componentes/cortina): la misma foto y tipografía que la portada real. */
export default function Lanzamiento({ aviso }: { aviso?: string }) {
  useEffect(() => {
    document.title = 'WorkFlex · Próximamente';
  }, []);

  return (
    <main className={css.lanzamiento}>
      <img
        className={css.fondo}
        src="/media/portada/hora-08.webp"
        srcSet="/media/portada/hora-08-movil.webp 960w, /media/portada/hora-08.webp 1920w, /media/portada/hora-08-2560.webp 2560w"
        sizes="100vw"
        alt=""
        fetchPriority="high"
      />

      <header className={css.cabecera}>
        <span className={css.marca}>
          <Coffee size={22} strokeWidth={1.75} aria-hidden /> WorkFlex
        </span>
      </header>

      <section className={css.contenido} aria-labelledby="titulo-lanzamiento">
        <p className={css.etiqueta}>Próximamente</p>
        <h1 id="titulo-lanzamiento" className={css.titulo}>
          Tu espacio.
          <br />
          Tu hora.
          <br />
          <span>Muy pronto.</span>
        </h1>
        <p className={css.lema}>
          Puestos, despachos y salas por horas en Madrid, Barcelona y Valencia. Reserva solo el rato
          que lo necesitas, desde media hora.
        </p>
        {aviso && (
          <p className={css.aviso} role="status">
            {aviso}
          </p>
        )}
      </section>

      <footer className={css.pie}>
        <p>
          Demo de un trabajo académico de Programación II e Ingeniería del Software. Contacto:{' '}
          <a href={`mailto:${EMAIL_CONTACTO}`}>{EMAIL_CONTACTO}</a>
        </p>
        <nav aria-label="Información legal">
          {RUTAS_LEGALES.map((r) => (
            <Link key={r.a} to={r.a}>
              {r.texto}
            </Link>
          ))}
        </nav>
      </footer>
    </main>
  );
}
