import { createHmac, timingSafeEqual } from 'node:crypto';

/** Firma HMAC-SHA256 del cuerpo del webhook con el secreto compartido (WEBHOOK_SECRET). */
export function firmar(cuerpo: string, secreto: string): string {
  return createHmac('sha256', secreto).update(cuerpo).digest('hex');
}

/** Comprueba la firma en tiempo constante (sin dar pistas por el tiempo de respuesta). */
export function firmaValida(cuerpo: string, firma: string | undefined, secreto: string): boolean {
  if (!firma) return false;
  const esperada = Buffer.from(firmar(cuerpo, secreto), 'hex');
  const recibida = Buffer.from(firma, 'hex');
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}
