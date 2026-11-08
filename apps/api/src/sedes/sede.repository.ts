import { Injectable } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { Espacio, TipoEspacio } from './dominio/espacio.js';
import { EspacioFactory } from './dominio/espacio.factory.js';
import { Sede } from './dominio/sede.js';

export interface FiltroEspacios {
  sedeId?: number;
  tipo?: TipoEspacio;
  capacidadMinima?: number;
  ids?: number[];
}

/** Intervalo en que un espacio no se puede usar (reserva activa o bloqueo por mantenimiento). */
export interface Intervalo {
  espacioId: number;
  inicio: Date;
  fin: Date;
}

export interface Bloqueo extends Intervalo {
  id: number;
  motivo: string;
}

export interface NuevoBloqueo extends Intervalo {
  motivo: string;
  creadoPor: number;
}

/**
 * Patrón Repository: el servicio depende de esta clase abstracta (hace de interfaz y de token
 * de inyección), no de Prisma. Si mañana cambiamos de ORM, solo cambia la implementación.
 */
export abstract class SedeRepository {
  abstract listarSedes(ciudad?: string): Promise<Sede[]>;
  abstract buscarSede(id: number): Promise<Sede | null>;
  abstract listarEspacios(filtro: FiltroEspacios): Promise<Espacio[]>;
  abstract buscarEspacio(id: number): Promise<Espacio | null>;
  abstract bloqueosEntre(espacioIds: number[], desde: Date, hasta: Date): Promise<Intervalo[]>;
  abstract crearBloqueo(datos: NuevoBloqueo): Promise<Bloqueo>;
  abstract buscarBloqueo(id: number): Promise<Bloqueo | null>;
  abstract eliminarBloqueo(id: number): Promise<void>;
  /** Bloqueos que terminan después de `desde` (vigentes o futuros) en los espacios dados. */
  abstract bloqueosDesde(espacioIds: number[], desde: Date): Promise<Bloqueo[]>;
}

const conEquipamiento = {
  equipamiento: { include: { equipamiento: true } },
} satisfies Prisma.EspacioInclude;

type FilaPrisma = Prisma.EspacioGetPayload<{ include: typeof conEquipamiento }>;

/** Implementación con Prisma: traduce las filas de la base de datos a objetos del dominio. */
@Injectable()
export class PrismaSedeRepository extends SedeRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listarSedes(ciudad?: string): Promise<Sede[]> {
    const filas = await this.prisma.sede.findMany({
      where: ciudad ? { ciudad: { equals: ciudad, mode: 'insensitive' } } : undefined,
      orderBy: { id: 'asc' },
    });
    return filas.map((f) => new Sede(f));
  }

  async buscarSede(id: number): Promise<Sede | null> {
    const fila = await this.prisma.sede.findUnique({ where: { id } });
    return fila ? new Sede(fila) : null;
  }

  async listarEspacios(filtro: FiltroEspacios): Promise<Espacio[]> {
    const filas = await this.prisma.espacio.findMany({
      where: {
        sedeId: filtro.sedeId,
        tipo: filtro.tipo,
        capacidad: filtro.capacidadMinima ? { gte: filtro.capacidadMinima } : undefined,
        id: filtro.ids ? { in: filtro.ids } : undefined,
      },
      include: conEquipamiento,
      orderBy: [{ sedeId: 'asc' }, { id: 'asc' }],
    });
    return filas.map((f) => this.aDominio(f));
  }

  async buscarEspacio(id: number): Promise<Espacio | null> {
    const fila = await this.prisma.espacio.findUnique({ where: { id }, include: conEquipamiento });
    return fila ? this.aDominio(fila) : null;
  }

  bloqueosEntre(espacioIds: number[], desde: Date, hasta: Date): Promise<Intervalo[]> {
    return this.prisma.bloqueo.findMany({
      where: { espacioId: { in: espacioIds }, inicio: { lt: hasta }, fin: { gt: desde } },
      select: { espacioId: true, inicio: true, fin: true },
    });
  }

  crearBloqueo(datos: NuevoBloqueo): Promise<Bloqueo> {
    return this.prisma.bloqueo.create({
      data: datos,
      select: { id: true, espacioId: true, inicio: true, fin: true, motivo: true },
    });
  }

  buscarBloqueo(id: number): Promise<Bloqueo | null> {
    return this.prisma.bloqueo.findUnique({
      where: { id },
      select: { id: true, espacioId: true, inicio: true, fin: true, motivo: true },
    });
  }

  async eliminarBloqueo(id: number) {
    await this.prisma.bloqueo.delete({ where: { id } });
  }

  bloqueosDesde(espacioIds: number[], desde: Date): Promise<Bloqueo[]> {
    return this.prisma.bloqueo.findMany({
      where: { espacioId: { in: espacioIds }, fin: { gt: desde } },
      select: { id: true, espacioId: true, inicio: true, fin: true, motivo: true },
      orderBy: { inicio: 'asc' },
    });
  }

  private aDominio(f: FilaPrisma): Espacio {
    return EspacioFactory.crear({
      ...f,
      precioHora: Number(f.precioHora),
      precioMensual: f.precioMensual === null ? null : Number(f.precioMensual),
      equipamiento: f.equipamiento.map((e) => e.equipamiento.nombre),
    });
  }
}
