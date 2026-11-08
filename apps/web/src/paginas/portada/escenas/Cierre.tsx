import { Link } from 'react-router-dom';
import { Pie } from '../../../componentes/marco/Marco';
import css from './Cierre.module.css';

/** Escena 7, 20:00: el mismo coworking de noche, con las lámparas encendidas, y el pie de página. */
export function Cierre() {
  return (
    <section className={css.cierre} aria-labelledby="titulo-cierre">
      <div className={css.escena}>
        <picture>
          <source media="(max-width: 767px)" srcSet="/media/portada/hora-20-movil.webp" />
          <img src="/media/portada/hora-20.webp" alt="" loading="lazy" />
        </picture>
        <div className={css.texto}>
          <p className={css.hora}>20:00</p>
          <h2 id="titulo-cierre" className={css.titulo}>
            Cae la noche y se encienden las lámparas. Mañana, tu hueco te espera.
          </h2>
          <Link to="/buscar" className={css.enlace}>
            Buscar un espacio para mañana
          </Link>
        </div>
      </div>
      <Pie />
    </section>
  );
}
