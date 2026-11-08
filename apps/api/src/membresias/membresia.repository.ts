import { Injectable } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { type EstadoMembresia, Membresia, type PlanMembresia } from './dominio/membresia.js';

/** Patrón Repository de PlanMembresia y Membresia. */
export abstract class MembresiaRepository {
  abstract planes(): Promise<PlanMembresia[]>;
  abstract plan(id: number): Promise<PlanMembresia | null>;
  /** La membresía activa del usuario (la más reciente), si la hay. */
  abstract activa(usuarioId: number): Promise<Membresia | null>;
  abstract buscar(id: number): Promise<Membresia | null>;
  abstract crear(datos: {
    usuarioId: number;
    planId: number;
    fechaInicio: Date;
    fechaFin: Date;
    estado: EstadoMembresia;
  }): Promise<Membresia>;
  abstract cambiarEstado(id: number, estado: EstadoMembresia): Promise<void>;
  /** Cancela cualquier otra membresía activa del usuario (al cambiar de plan). */
  abstract cancelarOtras(usuarioId: number, excepto: number): Promise<void>;
  /**
   * Suma horas consumidas solo si no se pasa de las incluidas (UPDATE condicional, atómico).
   * Devuelve false si no quedaban horas suficientes.
   */
  abstract consumirHoras(id: number, horas: number): Promise<boolean>;
  abstract devolverHoras(id: number, horas: number): Promise<void>;
  abstract guardar(m: Membresia): Promise<void>;
  /** Membresías activas cuyo periodo ya ha terminado (para renovarlas). */
  abstract paraRenovar(ahora: Date): Promise<Membresia[]>;
}

const conPlan = { plan: true } satisfies Prisma.MembresiaInclude;
type Fila = Prisma.MembresiaGetPayload<{ include: typeof conPlan }>;

@Injectable()
export class PrismaMembresiaRepository extends MembresiaRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async planes() {
    const filas = await this.prisma.planMembresia.findMany({ orderBy: { precioMensual: 'asc' } });
    return filas.map(aPlan);
  }

  async plan(id: number) {
    const fila = await this.prisma.planMembresia.findUnique({ where: { id } });
    return fila ? aPlan(fila) : null;
  }

  async activa(usuarioId: number) {
    const fila = await this.prisma.membresia.findFirst({
      where: { usuarioId, estado: 'ACTIVA' },
      include: conPlan,
      orderBy: { fechaInicio: 'desc' },
    });
    return fila ? aMembresia(fila) : null;
  }

  async buscar(id: number) {
    const fila = await this.prisma.membresia.findUnique({ where: { id }, include: conPlan });
    return fila ? aMembresia(fila) : null;
  }

  async crear(datos: {
    usuarioId: number;
    planId: number;
    fechaInicio: Date;
    fechaFin: Date;
    estado: EstadoMembresia;
  }) {
    return aMembresia(await this.prisma.membresia.create({ data: datos, include: conPlan }));
  }

  async cambiarEstado(id: number, estado: EstadoMembresia) {
    await this.prisma.membresia.update({ where: { id }, data: { estado } });
  }

  async cancelarOtras(usuarioId: number, excepto: number) {
    await this.prisma.membresia.updateMany({
      where: { usuarioId, estado: 'ACTIVA', id: { not: excepto } },
      data: { estado: 'CANCELADA' },
    });
  }

  async consumirHoras(id: number, horas: number) {
    // Atómico: dos reservas simultáneas no pueden gastar las mismas horas.
    const filas = await this.prisma.$executeRaw`
      UPDATE membresia m SET horas_consumidas = m.horas_consumidas + ${horas}
      FROM plan_membresia p
      WHERE m.id = ${id} AND p.id = m.plan_id AND m.estado = 'ACTIVA'
        AND m.horas_consumidas + ${horas} <= p.horas_incluidas`;
    return filas === 1;
  }

  async devolverHoras(id: number, horas: number) {
    await this.prisma.$executeRaw`
      UPDATE membresia SET horas_consumidas = GREATEST(0, horas_consumidas - ${horas}) WHERE id = ${id}`;
  }

  async guardar(m: Membresia) {
    const d = m.aDatos();
    await this.prisma.membresia.update({
      where: { id: d.id },
      data: {
        fechaInicio: d.fechaInicio,
        fechaFin: d.fechaFin,
        estado: d.estado,
        horasConsumidas: d.horasConsumidas,
      },
    });
  }

  async paraRenovar(ahora: Date) {
    const filas = await this.prisma.membresia.findMany({
      where: { estado: 'ACTIVA', fechaFin: { lte: ahora } },
      include: conPlan,
    });
    return filas.map(aMembresia);
  }
}

function aPlan(p: Prisma.PlanMembresiaGetPayload<object>): PlanMembresia {
  return {
    ...p,
    precioMensual: Number(p.precioMensual),
    descuentoReservas: Number(p.descuentoReservas),
  };
}

function aMembresia(f: Fila): Membresia {
  return new Membresia({
    id: f.id,
    usuarioId: f.usuarioId,
    plan: aPlan(f.plan),
    fechaInicio: f.fechaInicio,
    fechaFin: f.fechaFin,
    estado: f.estado,
    horasConsumidas: Number(f.horasConsumidas),
  });
}
