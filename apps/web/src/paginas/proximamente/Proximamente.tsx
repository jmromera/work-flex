import { Link, useLocation } from 'react-router-dom';
import css from './Proximamente.module.css';

const TITULOS: Record<string, string> = {
  '/entrar': 'Entrar',
  '/reservas': 'Tus reservas',
  '/plan': 'Tu plan',
  '/perfil': 'Tu perfil',
};

/** Pantallas que llegan en las fases siguientes del plan (login, reservas, plan, perfil, detalle). */
export default function Proximamente() {
  const { pathname } = useLocation();
  const titulo = TITULOS[pathname] ?? 'Detalle del espacio';
  return (
    <section className={css.pagina}>
      <h1>{titulo}</h1>
      <p>Esta pantalla llega en la siguiente fase de la demo.</p>
      <Link to="/buscar" className={css.boton}>
        Buscar un espacio
      </Link>
    </section>
  );
}
