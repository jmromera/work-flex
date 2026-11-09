import { motion } from 'framer-motion';
import {
  CalendarDays,
  ChartColumn,
  Coffee,
  House,
  LayoutDashboard,
  ScanLine,
  Ticket,
  UserRound,
} from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { useSesion } from '../../api/sesion';
import { EMAIL_CONTACTO, RUTAS_LEGALES } from '../../paginas/legal/enlaces';
import css from './Marco.module.css';

/**
 * Marco común de la aplicación: cabecera, contenido con transición entre páginas,
 * pie y, en móvil, la barra inferior con las cuatro secciones (Inicio, Reservas, Plan, Perfil).
 */
export function Marco() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const enPortada = pathname === '/';

  // Cada página nueva empieza arriba (si no, se hereda el scroll de la portada).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className={css.marco}>
      <Cabecera sobreImagen={enPortada} />
      {/*
        Transición de entrada (fundido) al cambiar de página. Sin animación de salida a propósito:
        una página "saliente" seguiría montada viendo ya la URL nueva y podría redirigir por su cuenta.
        Solo opacidad: un transform aquí rompería las escenas fijadas con GSAP en la portada.
      */}
      <motion.main
        key={pathname}
        id="contenido"
        className={css.contenido}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Suspense fallback={null}>{outlet}</Suspense>
      </motion.main>
      {!enPortada && <Pie />}
      <BarraInferior />
    </div>
  );
}

function Cabecera({ sobreImagen }: { sobreImagen: boolean }) {
  // En la portada la cabecera va transparente sobre el vídeo y se vuelve sólida al bajar.
  const [bajado, setBajado] = useState(false);
  const { usuario } = useSesion();
  const esPersonal = usuario?.rol === 'GESTOR' || usuario?.rol === 'ADMIN';
  useEffect(() => {
    if (!sobreImagen) return;
    const comprobar = () => setBajado(window.scrollY > window.innerHeight * 0.85);
    comprobar();
    window.addEventListener('scroll', comprobar, { passive: true });
    return () => window.removeEventListener('scroll', comprobar);
  }, [sobreImagen]);

  return (
    <header
      className={`${css.cabecera} ${sobreImagen ? css.fija : ''} ${sobreImagen && !bajado ? css.sobreImagen : ''}`}
    >
      <a href="#contenido" className={css.saltar}>
        Saltar al contenido
      </a>
      <Link to="/" className={css.marca} aria-label="WorkFlex, inicio">
        <Coffee size={22} strokeWidth={1.75} aria-hidden />
        WorkFlex
      </Link>
      <nav className={css.nav} aria-label="Principal">
        {!esPersonal && (
          <>
            <NavLink to="/buscar">Buscar espacio</NavLink>
            <a href="/#sedes">Sedes</a>
            <a href="/#planes">Planes</a>
          </>
        )}
        <Cuenta />
      </nav>
    </header>
  );
}

/** Entrar, o el nombre del usuario con sus reservas y "Salir". */
function Cuenta() {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();
  if (!usuario) {
    return (
      <NavLink to="/entrar" className={css.entrar}>
        Entrar
      </NavLink>
    );
  }
  return (
    <>
      {usuario.rol === 'CLIENTE' && (
        <>
          <NavLink to="/reservas">Mis reservas</NavLink>
          <NavLink to="/plan">Tu plan</NavLink>
        </>
      )}
      {usuario.rol === 'ADMIN' && <NavLink to="/reportes">Reportes</NavLink>}
      {usuario.rol !== 'CLIENTE' && (
        <>
          <NavLink to="/panel" end>
            Panel de sede
          </NavLink>
          <NavLink to="/panel/validar">Validar acceso</NavLink>
        </>
      )}
      <NavLink to="/perfil" className={css.usuario}>
        {usuario.nombre.split(' ')[0]}
      </NavLink>
      <button
        type="button"
        className={css.entrar}
        onClick={() => {
          salir();
          navegar('/');
        }}
      >
        Salir
      </button>
    </>
  );
}

export function Pie() {
  return (
    <footer className={css.pie}>
      <div className={css.pieMarca}>
        <span className={css.marca}>
          <Coffee size={20} strokeWidth={1.75} aria-hidden /> WorkFlex
        </span>
        <p>Espacios de trabajo por horas en Madrid, Barcelona y Valencia.</p>
      </div>
      <div>
        <p>
          Contacto: <a href={`mailto:${EMAIL_CONTACTO}`}>{EMAIL_CONTACTO}</a>
        </p>
      </div>
      <nav className={css.legal} aria-label="Información legal">
        {RUTAS_LEGALES.map((r) => (
          <Link key={r.a} to={r.a}>
            {r.texto}
          </Link>
        ))}
      </nav>
      <p className={css.creditos}>
        Demo académica de Programación II e Ingeniería del Software: WorkFlex no es una empresa real
        y no se cobra nada. Imágenes generadas con IA para esta demo.
      </p>
    </footer>
  );
}

function BarraInferior() {
  const { usuario } = useSesion();
  // El cliente ve sus cuatro secciones; el personal de la sede, sus herramientas.
  const enlaces =
    usuario?.rol === 'GESTOR' || usuario?.rol === 'ADMIN'
      ? [
          { a: '/', texto: 'Inicio', Icono: House },
          usuario.rol === 'ADMIN'
            ? { a: '/reportes', texto: 'Reportes', Icono: ChartColumn }
            : { a: '/panel', texto: 'Panel', Icono: LayoutDashboard },
          { a: '/panel/validar', texto: 'Validar', Icono: ScanLine },
          { a: '/perfil', texto: 'Perfil', Icono: UserRound },
        ]
      : [
          { a: '/', texto: 'Inicio', Icono: House },
          { a: '/reservas', texto: 'Reservas', Icono: CalendarDays },
          { a: '/plan', texto: 'Plan', Icono: Ticket },
          { a: '/perfil', texto: 'Perfil', Icono: UserRound },
        ];
  return (
    <nav className={css.barraInferior} aria-label="Secciones">
      {enlaces.map(({ a, texto, Icono }) => (
        <NavLink key={a} to={a} end className={({ isActive }) => (isActive ? css.activo : '')}>
          <Icono size={22} strokeWidth={1.75} aria-hidden />
          {texto}
        </NavLink>
      ))}
    </nav>
  );
}
