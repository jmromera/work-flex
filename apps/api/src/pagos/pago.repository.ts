import { Injectable } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { IVA } from '../reservas/precios/calculadora-precio.js';

export type EstadoPago = 'PENDIENTE' | 'COMPLETADO' | 'FALLIDO' | 'REEMBOLSADO';

export interface Pago {
  id: number;
  reservaId: number | null;
  membresiaId: number | null;
  facturaId: number | null;
  importe: number;
  estado: EstadoPago;
  referenciaPasarela: string;
}

export interface Factura {
  id: number;
  numero: string;
  fechaEmision: Date;
  baseImponible: number;
  iva: number;
  total: number;
  lineas: { concepto: string; cantidad: number; precioUnitario: number }[];
  cliente: {
    id: number;
    nombre: string;
    email: string;
    nif: string | null;
    direccionFacturacion: string | null;
    empresa: string | null;
  };
}

export interface LineaNueva {
  concepto: string;
  cantidad: number;
  precioUnitario: number; // IVA incluido
}

/** Patrón Repository de los agregados Pago y Factura. */
export abstract class PagoRepository {
  abstract crear(datos: {
    reservaId?: number;
    membresiaId?: number;
    importe: number;
    referencia: string;
  }): Promise<Pago>;
  abstract cambiarReferencia(id: number, referencia: string): Promise<void>;
  abstract buscarPorReferencia(referencia: string): Promise<Pago | null>;
  abstract deReserva(reservaId: number): Promise<Pago[]>;
  abstract cambiarEstado(id: number, estado: EstadoPago): Promise<void>;
  abstract facturasDe(clienteId: number): Promise<Factura[]>;
  abstract factura(id: number): Promise<Factura | null>;
  /** Crea la factura (con sus líneas) y la vincula a los pagos indicados. */
  abstract crearFactura(
    clienteId: number,
    lineas: LineaNueva[],
    pagoIds: number[],
  ): Promise<number>;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class PrismaPagoRepository extends PagoRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async crear(datos: {
    reservaId?: number;
    membresiaId?: number;
    importe: number;
    referencia: string;
  }) {
    const fila = await this.prisma.pago.create({
      data: {
        reservaId: datos.reservaId,
        membresiaId: datos.membresiaId,
        importe: datos.importe,
        referenciaPasarela: datos.referencia,
      },
    });
    return this.aPago(fila);
  }

  async cambiarReferencia(id: number, referencia: string) {
    await this.prisma.pago.update({ where: { id }, data: { referenciaPasarela: referencia } });
  }

  async buscarPorReferencia(referencia: string) {
    const fila = await this.prisma.pago.findUnique({ where: { referenciaPasarela: referencia } });
    return fila ? this.aPago(fila) : null;
  }

  async deReserva(reservaId: number) {
    const filas = await this.prisma.pago.findMany({
      where: { reservaId },
      orderBy: { id: 'desc' },
    });
    return filas.map((f) => this.aPago(f));
  }

  async cambiarEstado(id: number, estado: EstadoPago) {
    await this.prisma.pago.update({ where: { id }, data: { estado } });
  }

  async crearFactura(clienteId: number, lineas: LineaNueva[], pagoIds: number[]) {
    // Composición: la factura se compone de líneas; los importes ya incluyen IVA (21 %).
    const total = redondear(lineas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0));
    const baseImponible = redondear(total / (1 + IVA));
    return this.prisma.$transaction(async (tx) => {
      const factura = await tx.factura.create({
        data: {
          numero: `PROV-${Date.now()}`,
          clienteId,
          baseImponible,
          iva: redondear(total - baseImponible),
          total,
          lineas: { create: lineas },
        },
      });
      // Numeración correlativa a partir del id: WF-2026-000001
      const numero = `WF-${factura.fechaEmision.getFullYear()}-${String(factura.id).padStart(6, '0')}`;
      await tx.factura.update({ where: { id: factura.id }, data: { numero } });
      await tx.pago.updateMany({ where: { id: { in: pagoIds } }, data: { facturaId: factura.id } });
      return factura.id;
    });
  }

  async facturasDe(clienteId: number) {
    const filas = await this.prisma.factura.findMany({
      where: { clienteId },
      include: incluirFactura,
      orderBy: { fechaEmision: 'desc' },
    });
    return filas.map(aFactura);
  }

  async factura(id: number) {
    const fila = await this.prisma.factura.findUnique({ where: { id }, include: incluirFactura });
    return fila ? aFactura(fila) : null;
  }

  private aPago(f: {
    id: number;
    reservaId: number | null;
    membresiaId: number | null;
    facturaId: number | null;
    importe: unknown;
    estado: EstadoPago;
    referenciaPasarela: string;
  }): Pago {
    return { ...f, importe: Number(f.importe) };
  }
}

const incluirFactura = {
  lineas: true,
  cliente: { include: { empresa: true } },
} satisfies Prisma.FacturaInclude;

function aFactura(f: Prisma.FacturaGetPayload<{ include: typeof incluirFactura }>): Factura {
  return {
    id: f.id,
    numero: f.numero,
    fechaEmision: f.fechaEmision,
    baseImponible: Number(f.baseImponible),
    iva: Number(f.iva),
    total: Number(f.total),
    lineas: f.lineas.map((l) => ({
      concepto: l.concepto,
      cantidad: Number(l.cantidad),
      precioUnitario: Number(l.precioUnitario),
    })),
    cliente: {
      id: f.cliente.id,
      nombre: f.cliente.nombre,
      email: f.cliente.email,
      nif: f.cliente.nif,
      direccionFacturacion: f.cliente.direccionFacturacion,
      empresa: f.cliente.empresa?.razonSocial ?? null,
    },
  };
}
