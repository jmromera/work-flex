/**
 * Interfaz MetodoPago del diagrama de clases (apartados 4.1 y 5.2 del trabajo) y patrón Adapter:
 * el resto de WorkFlex solo conoce esta interfaz. Hoy la implementa una pasarela simulada
 * (PasarelaSimuladaAdapter); mañana un StripeAdapter o un RedsysAdapter, sin tocar PagosService
 * ni las reservas (principio abierto/cerrado).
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

/** Clase abstracta para que Nest la use como token de inyección (una interface no existe en ejecución). */
export abstract class MetodoPago {
  abstract crearIntencion(datos: DatosCobro): Promise<IntencionPago>;
  abstract reembolsar(referencia: string, importe: number): Promise<boolean>;
}
