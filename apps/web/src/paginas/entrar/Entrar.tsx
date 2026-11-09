import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { ErrorApi } from '../../api/cliente';
import { useSesion } from '../../api/sesion';
import css from './Entrar.module.css';

/** Al entrar basta con email y contraseña; al registrarse, nombre y una contraseña robusta. */
const esquema = (modo: 'entrar' | 'registro') =>
  z.object({
    nombre: modo === 'registro' ? z.string().min(2, 'Escribe tu nombre') : z.string(),
    email: z.string().email('El email no es válido'),
    password:
      modo === 'registro'
        ? z.string().min(8, 'Al menos 8 caracteres').regex(/\d/, 'Incluye al menos un número')
        : z.string().min(1, 'Escribe tu contraseña'),
  });

type Datos = z.infer<ReturnType<typeof esquema>>;

/** Adónde ir tras entrar: a donde estaba, o a la pantalla principal de su rol. */
const destino = (rol: string, volver: string | null) =>
  volver || { CLIENTE: '/reservas', GESTOR: '/panel', ADMIN: '/reportes' }[rol] || '/';

const CUENTAS_DEMO = [
  { email: 'cliente@workflex.demo', quien: 'Lucía, clienta con plan Flex' },
  { email: 'empleado@empresa.demo', quien: 'Javier, empleado con plan Corporativo' },
  { email: 'gestor.madrid@workflex.demo', quien: 'Marcos, gestor de Madrid' },
  { email: 'admin@workflex.demo', quien: 'Ana, administradora' },
];

/** Login y alta de cliente (RF-01). Tras entrar, vuelve a donde estaba el usuario. */
export default function Entrar() {
  const [modo, setModo] = useState<'entrar' | 'registro'>('entrar');
  const [error, setError] = useState<string | null>(null);
  const { usuario, entrar, registrarse } = useSesion();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const volver = params.get('volver');

  const form = useForm<Datos>({
    resolver: zodResolver(esquema(modo)),
    defaultValues: { nombre: '', email: '', password: '' },
  });

  if (usuario) return <Navigate to={destino(usuario.rol, volver)} replace />;

  const enviar = form.handleSubmit(async (datos) => {
    setError(null);
    try {
      const u =
        modo === 'entrar' ? await entrar(datos.email, datos.password) : await registrarse(datos);
      navegar(destino(u.rol, volver), { replace: true });
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No hemos podido conectar. Inténtalo de nuevo.');
    }
  });

  const errores = form.formState.errors;
  return (
    <div className={css.pagina}>
      <section className={css.tarjeta} aria-labelledby="titulo-entrar">
        <h1 id="titulo-entrar">{modo === 'entrar' ? 'Entra en WorkFlex' : 'Crea tu cuenta'}</h1>
        <p className={css.intro}>
          {modo === 'entrar'
            ? 'Para reservar y ver tus códigos de acceso.'
            : 'Solo necesitas un email. Reservas en un minuto.'}
        </p>

        <form onSubmit={enviar} noValidate className={css.formulario}>
          {modo === 'registro' && (
            <label>
              Nombre
              <input
                autoComplete="name"
                {...form.register('nombre')}
                aria-invalid={!!errores.nombre}
              />
              {errores.nombre && <span className={css.error}>{errores.nombre.message}</span>}
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              {...form.register('email')}
              aria-invalid={!!errores.email}
            />
            {errores.email && <span className={css.error}>{errores.email.message}</span>}
          </label>
          <label>
            Contraseña
            <input
              type="password"
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              {...form.register('password')}
              aria-invalid={!!errores.password}
            />
            {errores.password && <span className={css.error}>{errores.password.message}</span>}
          </label>

          {error && (
            <p className={css.errorGeneral} role="alert">
              {error}
            </p>
          )}

          {modo === 'registro' && (
            <p className={css.legal}>
              Es una demo académica: usa un nombre y un email inventados. Al crear la cuenta aceptas
              los <Link to="/terminos">términos de uso</Link> y la{' '}
              <Link to="/privacidad">política de privacidad</Link>.
            </p>
          )}

          <button type="submit" className={css.boton} disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? 'Un momento…'
              : modo === 'entrar'
                ? 'Entrar'
                : 'Crear cuenta'}
          </button>
        </form>

        <p className={css.cambio}>
          {modo === 'entrar' ? '¿Primera vez?' : '¿Ya tienes cuenta?'}{' '}
          <button
            type="button"
            onClick={() => {
              setModo(modo === 'entrar' ? 'registro' : 'entrar');
              setError(null);
              form.clearErrors();
            }}
          >
            {modo === 'entrar' ? 'Crea una cuenta' : 'Entra'}
          </button>
        </p>
      </section>

      {modo === 'entrar' && (
        <aside className={css.demo} aria-labelledby="titulo-demo">
          <h2 id="titulo-demo">Cuentas de la demo</h2>
          <p>Contraseña de todas: Demo1234!</p>
          <ul>
            {CUENTAS_DEMO.map((c) => (
              <li key={c.email}>
                <button
                  type="button"
                  onClick={() => {
                    form.setValue('email', c.email);
                    form.setValue('password', 'Demo1234!');
                    void enviar();
                  }}
                >
                  <strong>{c.quien}</strong>
                  <span>{c.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
