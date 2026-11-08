/**
 * Cliente HTTP de la API de WorkFlex. Los reintentos ante el servidor "despertando"
 * (Render gratuito se duerme tras 15 min sin visitas) los gestiona TanStack Query en main.tsx.
 */
export class ErrorApi extends Error {
  readonly estado: number;
  readonly cuerpo: { error?: string; detalle?: unknown; [clave: string]: unknown };

  constructor(estado: number, cuerpo: ErrorApi['cuerpo']) {
    super(cuerpo.error ?? `Error ${estado}`);
    this.estado = estado;
    this.cuerpo = cuerpo;
  }
}

export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const token = leerToken();
  const res = await fetch(ruta, {
    ...opciones,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opciones.headers,
    },
  });
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => ({ error: res.statusText }));
    throw new ErrorApi(res.status, cuerpo);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

function leerToken(): string | null {
  try {
    return localStorage.getItem('workflex.token');
  } catch {
    return null;
  }
}
