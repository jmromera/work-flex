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

/** Evento que avisa a toda la app de que la sesión ya no vale (token caducado o inválido). */
export const SESION_CADUCADA = 'workflex:sesion-caducada';

export function leerToken(): string | null {
  try {
    const valor = localStorage.getItem('workflex.token');
    return valor ? (JSON.parse(valor) as string) : null;
  } catch {
    return null;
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
    // Un 401 enviando token = la sesión ha caducado: se cierra en toda la app.
    if (res.status === 401 && token) window.dispatchEvent(new Event(SESION_CADUCADA));
    throw new ErrorApi(res.status, cuerpo);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

/** Descarga un recurso protegido (p. ej. el QR) y devuelve su texto. */
export async function pedirTexto(ruta: string): Promise<string> {
  const token = leerToken();
  const res = await fetch(ruta, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new ErrorApi(res.status, { error: res.statusText });
  return res.text();
}

/**
 * POST idempotente (apartado 7.3 del trabajo): crea una Idempotency-Key para esta acción y, si la
 * red falla o el servidor está despertando (5xx), reintenta con la MISMA clave. Así, aunque la
 * petición llegue dos veces, la API no crea dos reservas ni dos pagos: devuelve la respuesta original.
 */
export async function pedirIdempotente<T>(ruta: string, cuerpo: unknown, intentos = 3): Promise<T> {
  const clave = crypto.randomUUID();
  for (let intento = 1; ; intento++) {
    try {
      return await pedir<T>(ruta, {
        method: 'POST',
        body: JSON.stringify(cuerpo),
        headers: { 'Idempotency-Key': clave },
      });
    } catch (error) {
      const reintentable = !(error instanceof ErrorApi) || error.estado >= 500;
      if (!reintentable || intento >= intentos) throw error;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** (intento - 1)));
    }
  }
}
