import type { Espacio } from '../../sedes/dominio/espacio.js';

/**
 * Patrón Strategy para el precio de una reserva.
 *
 * Cada estrategia es una regla de tarificación independiente (tarifa base, descuento del plan,
 * tarifa corporativa...). La CalculadoraPrecio las aplica en cadena (composición), de modo que
 * añadir una promoción nueva es crear otra clase, sin tocar las demás ni el servicio de reservas.
 */
export interface ContextoPrecio {
  espacio: Espacio;
  inicio: Date;
  fin: Date;
}

export interface LineaPrecio {
  concepto: string;
  importe: number; // negativo si es un descuento
}

export interface EstrategiaPrecio {
  aplicar(importeActual: number, contexto: ContextoPrecio): LineaPrecio;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Precio de catálogo: lo calcula cada tipo de espacio (polimorfismo de calcularPrecio). */
export class TarifaBase implements EstrategiaPrecio {
  aplicar(_importe: number, { espacio, inicio, fin }: ContextoPrecio): LineaPrecio {
    return { concepto: `Tarifa ${espacio.nombre}`, importe: espacio.calcularPrecio(inicio, fin) };
  }
}

/** Descuento del plan de membresía del cliente (p. ej. Flex: 15 %). */
export class DescuentoPlan implements EstrategiaPrecio {
  constructor(
    private readonly nombrePlan: string,
    private readonly porcentaje: number, // 0.15 = 15 %
  ) {}

  aplicar(importe: number): LineaPrecio {
    return {
      concepto: `Descuento plan ${this.nombrePlan} (${Math.round(this.porcentaje * 100)} %)`,
      importe: -redondear(importe * this.porcentaje),
    };
  }
}

/** Tarifa corporativa: un 5 % adicional para empleados de empresas con acuerdo. */
export class TarifaCorporativa implements EstrategiaPrecio {
  static readonly PORCENTAJE = 0.05;

  constructor(private readonly empresa: string) {}

  aplicar(importe: number): LineaPrecio {
    return {
      concepto: `Tarifa corporativa ${this.empresa} (5 %)`,
      importe: -redondear(importe * TarifaCorporativa.PORCENTAJE),
    };
  }
}
