/**
 * Patrón State: ciclo de vida de una reserva.
 *
 *   PENDIENTE ──pago aceptado──▶ CONFIRMADA ──empieza──▶ EN_CURSO ──termina──▶ COMPLETADA
 *       │  ╲                        │
 *       │   ╲─caduca (10 min)─╮     │ cancela (antes de empezar)
 *       ▼                     ▼     ▼
 *   CANCELADA ◀───────────────┴─────┘
 *
 * Cada estado decide qué transiciones admite. Una transición no permitida (p. ej. cancelar
 * una reserva COMPLETADA) lanza TransicionNoPermitida en lugar de dejar datos incoherentes.
 */

export type NombreEstado = 'PENDIENTE' | 'CONFIRMADA' | 'EN_CURSO' | 'COMPLETADA' | 'CANCELADA';

export class TransicionNoPermitida extends Error {
  constructor(desde: NombreEstado, accion: string) {
    super(`Una reserva ${desde.toLowerCase().replace('_', ' ')} no se puede ${accion}`);
  }
}

export abstract class EstadoReserva {
  abstract readonly nombre: NombreEstado;

  /** ¿Ocupa el espacio? (los mismos estados que vigila la restricción de exclusión) */
  get ocupaEspacio(): boolean {
    return false;
  }

  confirmar(): EstadoReserva {
    throw new TransicionNoPermitida(this.nombre, 'confirmar');
  }
  /** `haEmpezado`: la franja ya ha comenzado (una reserva en curso no se cancela). */
  cancelar(_haEmpezado: boolean): EstadoReserva {
    throw new TransicionNoPermitida(this.nombre, 'cancelar');
  }
  caducar(): EstadoReserva {
    throw new TransicionNoPermitida(this.nombre, 'caducar');
  }
  iniciar(): EstadoReserva {
    throw new TransicionNoPermitida(this.nombre, 'iniciar');
  }
  completar(): EstadoReserva {
    throw new TransicionNoPermitida(this.nombre, 'completar');
  }
  /** Solo las reservas pendientes o confirmadas que aún no han empezado cambian de franja. */
  puedeModificarse(): boolean {
    return false;
  }

  static desde(nombre: NombreEstado): EstadoReserva {
    switch (nombre) {
      case 'PENDIENTE':
        return new Pendiente();
      case 'CONFIRMADA':
        return new Confirmada();
      case 'EN_CURSO':
        return new EnCurso();
      case 'COMPLETADA':
        return new Completada();
      case 'CANCELADA':
        return new Cancelada();
    }
  }
}

/** Creada y esperando el pago (bloquea el espacio durante 10 minutos). */
export class Pendiente extends EstadoReserva {
  readonly nombre = 'PENDIENTE';
  override get ocupaEspacio() {
    return true;
  }
  override confirmar() {
    return new Confirmada();
  }
  override cancelar() {
    return new Cancelada();
  }
  override caducar() {
    return new Cancelada();
  }
  override puedeModificarse() {
    return true;
  }
}

/** Pagada (o cubierta por el plan). Tiene código de acceso. */
export class Confirmada extends EstadoReserva {
  readonly nombre = 'CONFIRMADA';
  override get ocupaEspacio() {
    return true;
  }
  override cancelar(haEmpezado: boolean) {
    if (haEmpezado) throw new TransicionNoPermitida(this.nombre, 'cancelar una vez empezada');
    return new Cancelada();
  }
  override iniciar() {
    return new EnCurso();
  }
  override completar() {
    return new Completada();
  }
  override puedeModificarse() {
    return true;
  }
}

/** La franja está en marcha. */
export class EnCurso extends EstadoReserva {
  readonly nombre = 'EN_CURSO';
  override get ocupaEspacio() {
    return true;
  }
  override completar() {
    return new Completada();
  }
}

/** Terminada: estado final. */
export class Completada extends EstadoReserva {
  readonly nombre = 'COMPLETADA';
}

/** Cancelada por el cliente, por pago rechazado o por caducar: estado final, libera el espacio. */
export class Cancelada extends EstadoReserva {
  readonly nombre = 'CANCELADA';
}
