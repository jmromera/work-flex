import { Link, useLocation } from 'react-router-dom';
import css from './Proximamente.module.css';

const TITULOS: Record<string, string> = {};

/** Página 404: cualquier ruta que no exista. */
export default function Proximamente() {
  const { pathname } = useLocation();
  const titulo = TITULOS[pathname] ?? 'Página no encontrada';
  return (
    <section className={css.pagina}>
      <h1>{titulo}</h1>
      <p>Esta dirección no existe en WorkFlex.</p>
      <Link to="/buscar" className={css.boton}>
        Buscar un espacio
      </Link>
    </section>
  );
}
