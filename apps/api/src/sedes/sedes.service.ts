import { Injectable, NotFoundException } from '@nestjs/common';
import { Espacio } from './dominio/espacio.js';
import { Sede } from './dominio/sede.js';
import { FiltroEspacios, Intervalo, SedeRepository } from './sede.repository.js';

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

  /** Bloqueos por mantenimiento que se cruzan con [desde, hasta). */
  bloqueosEntre(espacioIds: number[], desde: Date, hasta: Date): Promise<Intervalo[]> {
    return this.repo.bloqueosEntre(espacioIds, desde, hasta);
  }
}
