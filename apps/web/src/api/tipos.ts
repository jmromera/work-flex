// Tipos de las respuestas de la API (lo que devuelve NestJS en /api/v1).

export type TipoEspacio = 'PUESTO' | 'DESPACHO' | 'SALA';

export interface Sede {
  id: number;
  nombre: string;
  ciudad: string;
  direccion: string;
  descripcion: string | null;
  imagen: string | null;
  horarioApertura: string;
  horarioCierre: string;
  zonaHoraria: string;
}

export interface Espacio {
  id: number;
  sedeId: number;
  codigo: string;
  nombre: string;
  tipo: TipoEspacio;
  capacidad: number;
  precioHora: number;
  estado: 'OPERATIVO' | 'MANTENIMIENTO' | 'FUERA_DE_SERVICIO';
  imagen: string | null;
  equipamiento: string[];
  zona?: string | null;
  numPuestos?: number;
  precioMensual?: number | null;
  tieneVideoconferencia?: boolean;
}

export interface DesglosePrecio {
  lineas: { concepto: string; importe: number }[];
  base: number;
  descuento: number;
  total: number;
  baseImponible: number;
  iva: number;
}

export interface EspacioLibre extends Espacio {
  precio: DesglosePrecio;
}

export interface Disponibilidad {
  sede: Sede;
  inicio: string;
  fin: string;
  espacios: EspacioLibre[];
}

export interface OcupacionDia {
  sede: Sede;
  fecha: string;
  apertura: string;
  cierre: string;
  espacios: {
    id: number;
    codigo: string;
    nombre: string;
    tipo: TipoEspacio;
    estado: Espacio['estado'];
    ocupado: { desde: string; hasta: string; motivo?: 'reserva' | 'bloqueo' }[];
  }[];
}

export interface ResumenSede {
  sedeId: number;
  ciudad: string;
  fecha: string;
  total: number;
  libres: number;
}

export interface Plan {
  id: number;
  nombre: string;
  descripcion: string | null;
  precioMensual: number;
  horasIncluidas: number;
  descuentoReservas: number;
  accesoTodasSedes: boolean;
}

export interface Busqueda {
  sedeId: number;
  fecha: string;
  desde: string;
  hasta: string;
  tipo?: TipoEspacio;
  capacidad?: number;
}
