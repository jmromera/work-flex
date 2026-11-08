import { NotFoundException } from '@nestjs/common';
import QRCode from 'qrcode';

/**
 * QR de acceso generado al vuelo (nunca se guarda en disco: el disco de Render se borra al reiniciar).
 * Codifica una URL con el código de la reserva; en recepción, el gestor la valida (Fase 4).
 */
export async function qrSvg(codigoAcceso: string | null): Promise<string> {
  if (!codigoAcceso) throw new NotFoundException('Esta reserva todavía no tiene código de acceso');
  const base = process.env.APP_BASE_URL ?? 'https://work-flex.es';
  return QRCode.toString(`${base}/acceso/${codigoAcceso}`, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#2B1D14', light: '#FFFBF5' },
  });
}
