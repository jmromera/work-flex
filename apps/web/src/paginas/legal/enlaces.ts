import d from './datos-legales.json';

/** Enlaces del pie a las páginas legales (aparte de Legal.tsx para no cargar los textos en todas las páginas). */
export const RUTAS_LEGALES = [
  { a: '/aviso-legal', texto: 'Aviso legal' },
  { a: '/privacidad', texto: 'Privacidad' },
  { a: '/cookies', texto: 'Cookies' },
  { a: '/terminos', texto: 'Términos de uso' },
] as const;

export const EMAIL_CONTACTO = d.titular.email;
