import {
  DatosEspacio,
  DespachoPrivado,
  Espacio,
  PuestoFlexible,
  SalaReuniones,
  TipoEspacio,
} from './espacio.js';

/** Fila de la tabla única `espacio` (herencia con discriminador `tipo`). */
export interface FilaEspacio extends DatosEspacio {
  tipo: TipoEspacio;
  zona: string | null;
  numPuestos: number | null;
  precioMensual: number | null;
  tieneVideoconferencia: boolean | null;
}

/**
 * Patrón Factory Method: decide qué subclase de Espacio crear a partir del discriminador `tipo`.
 * Así el repositorio (y nadie más) sabe traducir una fila de la base de datos a un objeto del dominio,
 * y añadir un tipo nuevo de espacio solo toca este fichero y la nueva subclase.
 */
export class EspacioFactory {
  static crear(fila: FilaEspacio): Espacio {
    switch (fila.tipo) {
      case 'PUESTO':
        return new PuestoFlexible(fila, fila.zona);
      case 'DESPACHO':
        return new DespachoPrivado(fila, fila.numPuestos ?? 1, fila.precioMensual);
      case 'SALA':
        return new SalaReuniones(fila, fila.tieneVideoconferencia ?? false);
    }
  }
}
