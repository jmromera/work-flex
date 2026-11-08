import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { pedir } from './cliente';

export interface UsuarioSesion {
  id: number;
  nombre: string;
  email: string;
  rol: 'CLIENTE' | 'GESTOR' | 'ADMIN';
  telefono?: string | null;
  empresa?: string | null;
  sedeId?: number | null;
}

interface RespuestaSesion {
  token: string;
  usuario: UsuarioSesion;
}

interface Sesion {
  usuario: UsuarioSesion | null;
  entrar: (email: string, password: string) => Promise<UsuarioSesion>;
  registrarse: (datos: {
    nombre: string;
    email: string;
    password: string;
  }) => Promise<UsuarioSesion>;
  salir: () => void;
}

const CLAVE_TOKEN = 'workflex.token';
const CLAVE_USUARIO = 'workflex.usuario';

const Contexto = createContext<Sesion | null>(null);

function leer<T>(clave: string): T | null {
  try {
    const valor = localStorage.getItem(clave);
    return valor ? (JSON.parse(valor) as T) : null;
  } catch {
    return null;
  }
}

/** Sesión del usuario: el JWT y sus datos se guardan en el navegador (caducan a las 8 h). */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(() =>
    leer<string>(CLAVE_TOKEN) ? leer<UsuarioSesion>(CLAVE_USUARIO) : null,
  );
  const queryClient = useQueryClient();

  const guardar = useCallback((r: RespuestaSesion) => {
    try {
      localStorage.setItem(CLAVE_TOKEN, JSON.stringify(r.token));
      localStorage.setItem(CLAVE_USUARIO, JSON.stringify(r.usuario));
    } catch {
      // Sin almacenamiento (modo privado estricto): la sesión dura lo que la pestaña.
    }
    setUsuario(r.usuario);
    return r.usuario;
  }, []);

  const salir = useCallback(() => {
    try {
      localStorage.removeItem(CLAVE_TOKEN);
      localStorage.removeItem(CLAVE_USUARIO);
    } catch {
      /* nada que borrar */
    }
    setUsuario(null);
    queryClient.removeQueries({ queryKey: ['mias'] });
  }, [queryClient]);

  const valor = useMemo<Sesion>(
    () => ({
      usuario,
      salir,
      entrar: async (email, password) =>
        guardar(
          await pedir<RespuestaSesion>('/api/v1/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          }),
        ),
      registrarse: async (datos) =>
        guardar(
          await pedir<RespuestaSesion>('/api/v1/auth/registro', {
            method: 'POST',
            body: JSON.stringify(datos),
          }),
        ),
    }),
    [usuario, salir, guardar],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): Sesion {
  const sesion = useContext(Contexto);
  if (!sesion) throw new Error('useSesion fuera de ProveedorSesion');
  return sesion;
}
