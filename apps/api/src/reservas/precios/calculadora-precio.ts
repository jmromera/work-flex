import { Injectable } from '@nestjs/common';
import {
  ContextoPrecio,
  DescuentoPlan,
  EstrategiaPrecio,
  LineaPrecio,
  TarifaBase,
  TarifaCorporativa,
} from './estrategia-precio.js';

export const IVA = 0.21;
const redondear = (n: number) => Math.round(n * 100) / 100;

/** Datos del cliente que influyen en el precio (vacío si no ha iniciado sesión). */
export interface PerfilTarifa {
  plan?: { nombre: string; descuento: number };
  empresa?: string;
}

/** Desglose que ve el cliente antes de confirmar: base, descuentos, IVA y total. */
export interface DesglosePrecio {
  lineas: LineaPrecio[];
  base: number; // precio de catálogo, IVA incluido
  descuento: number; // suma de descuentos (positiva)
  total: number; // lo que paga, IVA incluido
  baseImponible: number;
  iva: number;
}

@Injectable()
export class CalculadoraPrecio {
  /** Elige las estrategias que aplican a un cliente (composición de Strategy). */
  estrategiasPara(perfil: PerfilTarifa = {}): EstrategiaPrecio[] {
    const estrategias: EstrategiaPrecio[] = [new TarifaBase()];
    if (perfil.plan && perfil.plan.descuento > 0) {
      estrategias.push(new DescuentoPlan(perfil.plan.nombre, perfil.plan.descuento));
    }
    if (perfil.empresa) estrategias.push(new TarifaCorporativa(perfil.empresa));
    return estrategias;
  }

  calcular(contexto: ContextoPrecio, perfil: PerfilTarifa = {}): DesglosePrecio {
    const lineas: LineaPrecio[] = [];
    let importe = 0;
    for (const estrategia of this.estrategiasPara(perfil)) {
      const linea = estrategia.aplicar(importe, contexto);
      lineas.push(linea);
      importe = redondear(importe + linea.importe);
    }
    const base = lineas[0].importe;
    // Los precios ya incluyen IVA: se separa la base imponible para el desglose y la factura.
    const baseImponible = redondear(importe / (1 + IVA));
    return {
      lineas,
      base,
      descuento: redondear(base - importe),
      total: importe,
      baseImponible,
      iva: redondear(importe - baseImponible),
    };
  }
}
