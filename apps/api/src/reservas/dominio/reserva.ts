import { randomInt } from 'node:crypto';
import { EstadoReserva, type NombreEstado } from '../estados/estado-reserva.js';

export interface DatosReserva {
  id: number;
  clienteId: number;
  espacioId: number;
  inicio: Date;
  fin: Date;
  estado: NombreEstado;
  importe: number;
  horasPlan: number;
  codigoAcceso: string | null;
  expiraEn: Date | null;
  creadaEn: Date;
}

/** Minutos que una reserva PENDIENTE bloquea el espacio mientras se paga. */
export const MINUTOS_PARA_PAGAR = 10;

/**
 * Reserva del diagrama de clases. Delega las transiciones en su estado (patrón State):
 * la clase no tiene ifs sobre el estado, cada estado sabe qué puede hacer.
 */
export class Reserva {
  private estado: EstadoReserva;

  constructor(private readonly datos: DatosReserva) {
    this.estado = EstadoReserva.desde(datos.estado);
  }

  get id() {
    return this.datos.id;
  }
  get clienteId() {
    return this.datos.clienteId;
  }
  get espacioId() {
    return this.datos.espacioId;
  }
  get inicio() {
    return this.datos.inicio;
  }
  get fin() {
    return this.datos.fin;
  }
  get importe() {
    return this.datos.importe;
  }
  get codigoAcceso() {
    return this.datos.codigoAcceso;
  }
  get nombreEstado(): NombreEstado {
    return this.estado.nombre;
  }
  get ocupaEspacio() {
    return this.estado.ocupaEspacio;
  }

  /** [a, b) y [c, d) se solapan si a < d y c < b (la misma regla que la restricción de la BD). */
  seSolapaCon(inicio: Date, fin: Date): boolean {
    return this.inicio < fin && inicio < this.fin;
  }

  haEmpezado(ahora = new Date()) {
    return this.inicio <= ahora;
  }

  horasAntesDeEmpezar(ahora = new Date()) {
    return (this.inicio.getTime() - ahora.getTime()) / 3_600_000;
  }

  estaCaducada(ahora = new Date()) {
    return (
      this.nombreEstado === 'PENDIENTE' && !!this.datos.expiraEn && this.datos.expiraEn <= ahora
    );
  }

  /** Pago aceptado (o cubierto por el plan): pasa a CONFIRMADA y obtiene su código de acceso. */
  confirmar() {
    this.estado = this.estado.confirmar();
    this.datos.codigoAcceso = Reserva.nuevoCodigo();
    this.datos.expiraEn = null;
  }

  cancelar(ahora = new Date()) {
    this.estado = this.estado.cancelar(this.haEmpezado(ahora));
  }

  caducar() {
    this.estado = this.estado.caducar();
  }

  iniciar() {
    this.estado = this.estado.iniciar();
  }

  completar() {
    this.estado = this.estado.completar();
  }

  cambiarFranja(inicio: Date, fin: Date, ahora = new Date()) {
    if (!this.estado.puedeModificarse() || this.haEmpezado(ahora)) {
      throw new Error('Solo se puede cambiar la franja de una reserva que aún no ha empezado');
    }
    this.datos.inicio = inicio;
    this.datos.fin = fin;
  }

  /** Código del QR de acceso: legible, sin caracteres ambiguos (0/O, 1/I). */
  static nuevoCodigo(): string {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let codigo = 'WF-';
    for (let i = 0; i < 8; i++) codigo += letras[randomInt(letras.length)];
    return codigo;
  }

  aDatos(): DatosReserva {
    return { ...this.datos, estado: this.nombreEstado };
  }
}
