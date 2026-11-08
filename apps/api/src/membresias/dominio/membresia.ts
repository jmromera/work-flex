/**
 * Membresía del diagrama de clases: la contratación concreta de un PlanMembresia por un cliente.
 * Composición, no herencia: un cliente "tiene" una membresía que "se basa en" un plan.
 */

export type EstadoMembresia = 'PENDIENTE' | 'ACTIVA' | 'SUSPENDIDA' | 'CANCELADA' | 'CADUCADA';

export interface PlanMembresia {
  id: number;
  nombre: string;
  descripcion: string | null;
  precioMensual: number;
  horasIncluidas: number;
  descuentoReservas: number; // 0.15 = 15 %
  accesoTodasSedes: boolean;
}

export interface DatosMembresia {
  id: number;
  usuarioId: number;
  plan: PlanMembresia;
  fechaInicio: Date;
  fechaFin: Date;
  estado: EstadoMembresia;
  horasConsumidas: number;
}

/** Suma un mes natural a una fecha (31 de enero + 1 mes = 28/29 de febrero). */
export function sumarMes(fecha: Date): Date {
  const d = new Date(fecha);
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d;
}

export class Membresia {
  constructor(private readonly datos: DatosMembresia) {}

  get id() {
    return this.datos.id;
  }
  get plan() {
    return this.datos.plan;
  }
  get estado() {
    return this.datos.estado;
  }
  get horasConsumidas() {
    return this.datos.horasConsumidas;
  }
  get fechaFin() {
    return this.datos.fechaFin;
  }

  /** Activa y dentro de su periodo. */
  estaVigente(ahora = new Date()): boolean {
    return (
      this.datos.estado === 'ACTIVA' &&
      this.datos.fechaInicio <= ahora &&
      ahora < this.datos.fechaFin
    );
  }

  /** Horas del plan que aún quedan este periodo. */
  horasDisponibles(): number {
    return Math.max(0, this.plan.horasIncluidas - this.datos.horasConsumidas);
  }

  /** ¿Cubren las horas del plan una reserva de `horas`? (flujo 5b: entonces no se paga) */
  cubre(horas: number, ahora = new Date()): boolean {
    return this.estaVigente(ahora) && horas > 0 && this.horasDisponibles() >= horas;
  }

  /** Pago de la primera cuota recibido: empieza hoy un periodo de un mes. */
  activar(ahora = new Date()) {
    if (this.datos.estado !== 'PENDIENTE')
      throw new Error('Solo se activa una membresía pendiente');
    this.datos.fechaInicio = ahora;
    this.datos.fechaFin = sumarMes(ahora);
    this.datos.horasConsumidas = 0;
    this.datos.estado = 'ACTIVA';
  }

  /** Nuevo periodo de un mes: se reinician las horas incluidas. */
  renovar() {
    this.datos.fechaInicio = this.datos.fechaFin;
    this.datos.fechaFin = sumarMes(this.datos.fechaFin);
    this.datos.horasConsumidas = 0;
    this.datos.estado = 'ACTIVA';
  }

  aJson(ahora = new Date()) {
    return {
      id: this.id,
      estado: this.estado,
      vigente: this.estaVigente(ahora),
      fechaInicio: this.datos.fechaInicio,
      fechaFin: this.datos.fechaFin,
      horasConsumidas: this.horasConsumidas,
      horasDisponibles: this.horasDisponibles(),
      plan: this.plan,
    };
  }

  aDatos(): DatosMembresia {
    return { ...this.datos };
  }
}
