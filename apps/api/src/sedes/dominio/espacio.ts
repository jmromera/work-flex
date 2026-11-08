/**
 * Jerarquía de espacios del diagrama de clases:
 *
 *            Espacio (abstracta)
 *         ┌──────────┼───────────┐
 *  PuestoFlexible  DespachoPrivado  SalaReuniones
 *
 * Polimorfismo: cada subclase implementa a su manera `calcularPrecio(inicio, fin)`.
 * El resto del sistema trabaja con `Espacio` sin saber de qué tipo es.
 */

export type TipoEspacio = 'PUESTO' | 'DESPACHO' | 'SALA';
export type EstadoEspacio = 'OPERATIVO' | 'MANTENIMIENTO' | 'FUERA_DE_SERVICIO';

export interface DatosEspacio {
  id: number;
  sedeId: number;
  codigo: string;
  nombre: string;
  capacidad: number;
  precioHora: number;
  estado: EstadoEspacio;
  imagen: string | null;
  equipamiento: string[];
}

const MS_HORA = 3_600_000;
const redondear = (n: number) => Math.round(n * 100) / 100;

export abstract class Espacio {
  abstract readonly tipo: TipoEspacio;

  constructor(protected readonly datos: DatosEspacio) {}

  get id() {
    return this.datos.id;
  }
  get sedeId() {
    return this.datos.sedeId;
  }
  get codigo() {
    return this.datos.codigo;
  }
  get nombre() {
    return this.datos.nombre;
  }
  get capacidad() {
    return this.datos.capacidad;
  }
  get precioHora() {
    return this.datos.precioHora;
  }
  get estado() {
    return this.datos.estado;
  }
  get equipamiento() {
    return this.datos.equipamiento;
  }

  /** Solo se puede reservar un espacio operativo (no en mantenimiento ni fuera de servicio). */
  estaOperativo(): boolean {
    return this.datos.estado === 'OPERATIVO';
  }

  /** Precio de la franja con IVA incluido. Cada tipo de espacio lo calcula a su manera. */
  abstract calcularPrecio(inicio: Date, fin: Date): number;

  protected horas(inicio: Date, fin: Date): number {
    return (fin.getTime() - inicio.getTime()) / MS_HORA;
  }

  /** Atributos propios de cada subtipo, para mostrarlos en la API. */
  protected abstract extras(): Record<string, unknown>;

  aJson() {
    return {
      id: this.id,
      sedeId: this.sedeId,
      codigo: this.codigo,
      nombre: this.nombre,
      tipo: this.tipo,
      capacidad: this.capacidad,
      precioHora: this.precioHora,
      estado: this.estado,
      imagen: this.datos.imagen,
      equipamiento: this.equipamiento,
      ...this.extras(),
    };
  }
}

/** Puesto en zona compartida: se paga cada hora. */
export class PuestoFlexible extends Espacio {
  readonly tipo = 'PUESTO';

  constructor(
    datos: DatosEspacio,
    readonly zona: string | null,
  ) {
    super(datos);
  }

  calcularPrecio(inicio: Date, fin: Date): number {
    return redondear(this.horas(inicio, fin) * this.precioHora);
  }

  protected extras() {
    return { zona: this.zona };
  }
}

/** Despacho privado: por horas, pero a partir de 6 h se cobra la jornada completa (tope). */
export class DespachoPrivado extends Espacio {
  readonly tipo = 'DESPACHO';
  static readonly HORAS_JORNADA = 6;

  constructor(
    datos: DatosEspacio,
    readonly numPuestos: number,
    readonly precioMensual: number | null,
  ) {
    super(datos);
  }

  calcularPrecio(inicio: Date, fin: Date): number {
    const horas = Math.min(this.horas(inicio, fin), DespachoPrivado.HORAS_JORNADA);
    return redondear(horas * this.precioHora);
  }

  protected extras() {
    return { numPuestos: this.numPuestos, precioMensual: this.precioMensual };
  }
}

/** Sala de reuniones: por horas, con un mínimo de 1 hora. */
export class SalaReuniones extends Espacio {
  readonly tipo = 'SALA';

  constructor(
    datos: DatosEspacio,
    readonly tieneVideoconferencia: boolean,
  ) {
    super(datos);
  }

  calcularPrecio(inicio: Date, fin: Date): number {
    return redondear(Math.max(this.horas(inicio, fin), 1) * this.precioHora);
  }

  protected extras() {
    return { tieneVideoconferencia: this.tieneVideoconferencia };
  }
}
