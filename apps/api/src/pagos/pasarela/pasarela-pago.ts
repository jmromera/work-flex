/**
 * Patrón Adapter: el resto de WorkFlex solo conoce esta interfaz. Hoy la implementa una pasarela
 * simulada; mañana un StripeAdapter o un RedsysAdapter, sin tocar PagoService ni las reservas.
 * WorkFlex nunca ve datos de tarjeta: los introduce el cliente en la página de la pasarela (RNF-06).
 */
export interface IntencionPago {
  referencia: string;
  /** Página de la pasarela a la que se lleva al cliente para pagar. */
  urlPago: string;
}

export interface DatosCobro {
  importe: number;
  concepto: string;
  /** Referencia nuestra (id del pago) para cuadrar después el webhook. */
  pagoId: number;
}

/** Resultado que la pasarela nos comunica por webhook. */
export interface NotificacionPasarela {
  referencia: string;
  resultado: 'COMPLETADO' | 'FALLIDO';
  importe: number;
  fecha: string;
}

export const CABECERA_FIRMA = 'x-pasarela-firma';

export abstract class PasarelaPago {
  abstract crearIntencion(datos: DatosCobro): Promise<IntencionPago>;
  abstract reembolsar(referencia: string, importe: number): Promise<boolean>;
}
