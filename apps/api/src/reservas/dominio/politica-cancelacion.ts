import type { Reserva } from './reserva.js';

/**
 * Patrón Strategy: política de cancelación. Decide cuánto se devuelve al cancelar.
 * Cambiar la regla de negocio (p. ej. 50 % entre 12 y 24 h) es añadir otra estrategia.
 */
export interface PoliticaCancelacion {
  readonly descripcion: string;
  /** Fracción del importe que se reembolsa (1 = todo, 0 = nada). */
  fraccionReembolso(): number;
}

/** Con más de 24 h de antelación: reembolso completo. */
export class ReembolsoCompleto implements PoliticaCancelacion {
  readonly descripcion = 'Cancelación con más de 24 h de antelación: reembolso completo';
  fraccionReembolso() {
    return 1;
  }
}

/** Con menos de 24 h: sin reembolso (la franja ya no se puede volver a vender con margen). */
export class SinReembolso implements PoliticaCancelacion {
  readonly descripcion = 'Cancelación con menos de 24 h de antelación: sin reembolso';
  fraccionReembolso() {
    return 0;
  }
}

export const HORAS_REEMBOLSO = 24;

/** Elige la estrategia según la antelación. */
export function politicaPara(reserva: Reserva, ahora = new Date()): PoliticaCancelacion {
  return reserva.horasAntesDeEmpezar(ahora) > HORAS_REEMBOLSO
    ? new ReembolsoCompleto()
    : new SinReembolso();
}
