import { Injectable, NotFoundException } from '@nestjs/common';
import { Espacio } from './dominio/espacio.js';
import { Sede } from './dominio/sede.js';
import {
  type Bloqueo,
  FiltroEspacios,
  Intervalo,
  type NuevoBloqueo,
  SedeRepository,
} from './sede.repository.js';

/** Servicio del módulo de sedes. Es lo único que este módulo exporta a los demás. */
@Injectable()
export class SedesService {
  constructor(private readonly repo: SedeRepository) {}

  listarSedes(ciudad?: string): Promise<Sede[]> {
    return this.repo.listarSedes(ciudad);
  }

  async obtenerSede(id: number): Promise<Sede> {
    const sede = await this.repo.buscarSede(id);
    if (!sede) throw new NotFoundException('Sede no encontrada');
    return sede;
  }

  listarEspacios(filtro: FiltroEspacios): Promise<Espacio[]> {
    return this.repo.listarEspacios(filtro);
  }

  async obtenerEspacio(id: number): Promise<Espacio> {
    const espacio = await this.repo.buscarEspacio(id);
    if (!espacio) throw new NotFoundException('Espacio no encontrado');
    return espacio;
  }

  crearBloqueo(datos: NuevoBloqueo): Promise<Bloqueo> {
    return this.repo.crearBloqueo(datos);
  }

  async obtenerBloqueo(id: number): Promise<Bloqueo> {
    const b = await this.repo.buscarBloqueo(id);
    if (!b) throw new NotFoundException('Bloqueo no encontrado');
    return b;
  }

  eliminarBloqueo(id: number) {
    return this.repo.eliminarBloqueo(id);
  }

  bloqueosDesde(espacioIds: number[], desde: Date): Promise<Bloqueo[]> {
    return this.repo.bloqueosDesde(espacioIds, desde);
  }

  /** Bloqueos por mantenimiento que se cruzan con [desde, hasta). */
  bloqueosEntre(espacioIds: number[], desde: Date, hasta: Date): Promise<Intervalo[]> {
    return this.repo.bloqueosEntre(espacioIds, desde, hasta);
  }
}
