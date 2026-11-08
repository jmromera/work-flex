import { fechaEnZona, fechaLocal } from '../../comun/fechas.js';

export interface DatosSede {
  id: number;
  nombre: string;
  ciudad: string;
  direccion: string;
  descripcion: string | null;
  imagen: string | null;
  horarioApertura: string; // "08:00"
  horarioCierre: string; // "20:00"
  zonaHoraria: string;
}

/** Sede de la red. Compone sus espacios (si se borra la sede, se borran sus espacios). */
export class Sede {
  constructor(readonly datos: DatosSede) {}

  get id() {
    return this.datos.id;
  }
  get zonaHoraria() {
    return this.datos.zonaHoraria;
  }

  /** Apertura y cierre de la sede en una fecha local (YYYY-MM-DD), como instantes reales. */
  horarioDel(fecha: string): { apertura: Date; cierre: Date } {
    return {
      apertura: fechaEnZona(fecha, this.datos.horarioApertura, this.zonaHoraria),
      cierre: fechaEnZona(fecha, this.datos.horarioCierre, this.zonaHoraria),
    };
  }

  /** Una franja es válida si cae entera dentro del horario de la sede, en un mismo día. */
  abiertaDurante(inicio: Date, fin: Date): boolean {
    const { apertura, cierre } = this.horarioDel(fechaLocal(inicio, this.zonaHoraria));
    return inicio >= apertura && fin <= cierre && fin > inicio;
  }

  aJson() {
    return { ...this.datos };
  }
}
