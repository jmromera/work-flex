import { type ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { pedir } from '../../api/cliente';
import Proximamente from '../../paginas/lanzamiento/Lanzamiento';

/**
 * «Próximamente»: mientras VITE_PROXIMAMENTE=true (variable de Render, se fija al compilar), la web
 * enseña solo una portada de lanzamiento y las páginas legales. Quien tenga el enlace privado
 * https://work-flex.es/?acceso=<clave> ve la demo completa en ese navegador (la clave la comprueba la
 * API contra CLAVE_ACCESO_DEMO). Es una cortina, no seguridad: la API está protegida por su cuenta.
 */
const ACTIVA = import.meta.env.VITE_PROXIMAMENTE === 'true';
const CLAVE_LOCAL = 'workflex.acceso';
const SIEMPRE_VISIBLES = ['/aviso-legal', '/privacidad', '/cookies', '/terminos'];

const tieneAcceso = () => {
  try {
    return localStorage.getItem(CLAVE_LOCAL) === '1';
  } catch {
    return false;
  }
};

type Estado = 'cerrada' | 'comprobando' | 'abierta' | 'clave-incorrecta';

export function Cortina({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const navegar = useNavigate();
  const clave = new URLSearchParams(search).get('acceso');
  const [estado, setEstado] = useState<Estado>(() =>
    !ACTIVA || tieneAcceso() ? 'abierta' : clave ? 'comprobando' : 'cerrada',
  );

  useEffect(() => {
    if (!ACTIVA || !clave) return;
    let vigente = true;
    pedir<{ ok: boolean }>('/api/v1/demo/acceso', {
      method: 'POST',
      body: JSON.stringify({ clave }),
    })
      .then(({ ok }) => {
        if (!vigente) return;
        if (ok) {
          try {
            localStorage.setItem(CLAVE_LOCAL, '1');
          } catch {
            /* sin almacenamiento: sigue abierta en esta visita */
          }
          setEstado('abierta');
          // Se quita la clave de la barra de direcciones para que no se comparta sin querer.
          const resto = new URLSearchParams(search);
          resto.delete('acceso');
          navegar({ pathname, search: resto.toString() }, { replace: true });
        } else if (!tieneAcceso()) {
          setEstado('clave-incorrecta');
        }
      })
      .catch(() => vigente && !tieneAcceso() && setEstado('clave-incorrecta'));
    return () => {
      vigente = false;
    };
    // Solo al llegar con ?acceso=: el resto de navegación no vuelve a comprobar nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (estado === 'abierta' || SIEMPRE_VISIBLES.includes(pathname)) return <>{children}</>;
  return (
    <Proximamente
      aviso={
        estado === 'comprobando'
          ? 'Abriendo la demo… (si el servidor estaba dormido, puede tardar casi un minuto)'
          : estado === 'clave-incorrecta'
            ? 'Ese enlace de acceso no es válido.'
            : undefined
      }
    />
  );
}
