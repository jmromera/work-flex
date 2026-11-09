import { Injectable } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { Intervalo } from '../sedes/sede.repository.js';
import type { NombreEstado } from './estados/estado-reserva.js';
import { Reserva, type DatosReserva } from './dominio/reserva.js';

/** Estados que ocupan el espacio (los mismos que vigila la restricción de exclusión). */
export const ESTADOS_ACTIVOS = ['PENDIENTE', 'CONFIRMADA', 'EN_CURSO'] as const;

export type NuevaReserva = Omit<DatosReserva, 'id' | 'creadaEn' | 'codigoAcceso'>;

/** Reserva con los datos del espacio y la sede, para enseñarla al cliente. */
export interface VistaReserva {
  id: number;
  estado: NombreEstado;
  inicio: Date;
  fin: Date;
  importe: number;
  horasPlan: number;
  codigoAcceso: string | null;
  expiraEn: Date | null;
  espacio: { id: number; nombre: string; tipo: string; imagen: string | null };
  sede: { id: number; nombre: string; ciudad: string; direccion: string; zonaHoraria: string };
  facturaId: number | null;
  cliente: { id: number; nombre: string };
}

/** Patrón Repository del agregado Reserva. El servicio depende de esta abstracción, no de Prisma. */
export abstract class ReservaRepository {
  /** Reservas que se solapan con [desde, hasta) en esos espacios ("findSolapadas" del diagrama). */
  abstract buscarSolapadas(
    espacioIds: number[],
    desde: Date,
    hasta: Date,
    opciones?: { incluirCompletadas?: boolean; excluirId?: number },
  ): Promise<Intervalo[]>;
  abstract crear(datos: NuevaReserva): Promise<Reserva>;
  abstract buscarPorId(id: number): Promise<Reserva | null>;
  abstract guardar(reserva: Reserva): Promise<void>;
  abstract vista(id: number): Promise<VistaReserva | null>;
  /** Reserva a partir del código de su QR de acceso. */
  abstract vistaPorCodigo(codigo: string): Promise<VistaReserva | null>;
  /** Reservas activas (pendientes, confirmadas o en curso) del cliente que aún no han terminado. */
  abstract contarActivas(clienteId: number, ahora: Date): Promise<number>;
  abstract listarDeCliente(clienteId: number, estados?: NombreEstado[]): Promise<VistaReserva[]>;
  /** Reservas a las que la tarea programada tiene que cambiar de estado. */
  abstract paraActualizar(ahora: Date): Promise<Reserva[]>;
  /** Ejecuta `trabajo` dentro de una transacción, con un repositorio ligado a ella. */
  abstract enTransaccion<T>(trabajo: (repo: ReservaRepository) => Promise<T>): Promise<T>;
}

const incluirVista = {
  espacio: { include: { sede: true } },
  cliente: { select: { id: true, nombre: true } },
  pagos: { select: { facturaId: true }, where: { facturaId: { not: null } }, take: 1 },
} satisfies Prisma.ReservaInclude;

type FilaVista = Prisma.ReservaGetPayload<{ include: typeof incluirVista }>;
type FilaReserva = Prisma.ReservaGetPayload<object>;

@Injectable()
export class PrismaReservaRepository extends ReservaRepository {
  /** `bd` es el cliente normal o, dentro de enTransaccion, el de la transacción abierta. */
  constructor(private readonly bd: PrismaService) {
    super();
  }

  enTransaccion<T>(trabajo: (repo: ReservaRepository) => Promise<T>): Promise<T> {
    return this.bd.$transaction((tx) =>
      trabajo(new PrismaReservaRepository(tx as unknown as PrismaService)),
    );
  }

  contarActivas(clienteId: number, ahora: Date): Promise<number> {
    return this.bd.reserva.count({
      where: {
        clienteId,
        estado: { in: ['PENDIENTE', 'CONFIRMADA', 'EN_CURSO'] },
        fin: { gt: ahora },
      },
    });
  }

  buscarSolapadas(
    espacioIds: number[],
    desde: Date,
    hasta: Date,
    {
      incluirCompletadas = false,
      excluirId,
    }: { incluirCompletadas?: boolean; excluirId?: number } = {},
  ): Promise<Intervalo[]> {
    // Para decidir si se puede reservar solo cuentan las activas; para mostrar la ocupación
    // de un día (que puede estar en el pasado) cuentan también las ya completadas.
    const estados: NombreEstado[] = incluirCompletadas
      ? [...ESTADOS_ACTIVOS, 'COMPLETADA']
      : [...ESTADOS_ACTIVOS];
    return this.bd.reserva.findMany({
      where: {
        espacioId: { in: espacioIds },
        estado: { in: estados },
        id: excluirId ? { not: excluirId } : undefined,
        // Dos intervalos [a, b) y [c, d) se solapan si a < d y c < b.
        inicio: { lt: hasta },
        fin: { gt: desde },
      },
      select: { espacioId: true, inicio: true, fin: true },
      orderBy: { inicio: 'asc' },
    });
  }

  async crear(datos: NuevaReserva): Promise<Reserva> {
    return this.aDominio(await this.bd.reserva.create({ data: datos }));
  }

  async buscarPorId(id: number): Promise<Reserva | null> {
    const fila = await this.bd.reserva.findUnique({ where: { id } });
    return fila ? this.aDominio(fila) : null;
  }

  async guardar(reserva: Reserva): Promise<void> {
    const { id, estado, inicio, fin, codigoAcceso, expiraEn, importe } = reserva.aDatos();
    await this.bd.reserva.update({
      where: { id },
      data: { estado, inicio, fin, codigoAcceso, expiraEn, importe },
    });
  }

  async vista(id: number): Promise<VistaReserva | null> {
    const fila = await this.bd.reserva.findUnique({ where: { id }, include: incluirVista });
    return fila ? this.aVista(fila) : null;
  }

  async vistaPorCodigo(codigo: string): Promise<VistaReserva | null> {
    const fila = await this.bd.reserva.findUnique({
      where: { codigoAcceso: codigo },
      include: incluirVista,
    });
    return fila ? this.aVista(fila) : null;
  }

  async listarDeCliente(clienteId: number, estados?: NombreEstado[]): Promise<VistaReserva[]> {
    const filas = await this.bd.reserva.findMany({
      where: { clienteId, estado: estados ? { in: estados } : undefined },
      include: incluirVista,
      orderBy: { inicio: 'asc' },
    });
    return filas.map((f) => this.aVista(f));
  }

  async paraActualizar(ahora: Date): Promise<Reserva[]> {
    const filas = await this.bd.reserva.findMany({
      where: {
        OR: [
          { estado: 'PENDIENTE', expiraEn: { lte: ahora } }, // caducadas sin pagar
          { estado: 'CONFIRMADA', inicio: { lte: ahora } }, // empiezan (o ya terminaron)
          { estado: 'EN_CURSO', fin: { lte: ahora } }, // terminan
        ],
      },
    });
    return filas.map((f) => this.aDominio(f));
  }

  private aDominio(f: FilaReserva): Reserva {
    return new Reserva({ ...f, importe: Number(f.importe), horasPlan: Number(f.horasPlan) });
  }

  private aVista(f: FilaVista): VistaReserva {
    const { espacio } = f;
    return {
      id: f.id,
      estado: f.estado,
      inicio: f.inicio,
      fin: f.fin,
      importe: Number(f.importe),
      horasPlan: Number(f.horasPlan),
      codigoAcceso: f.codigoAcceso,
      expiraEn: f.expiraEn,
      espacio: {
        id: espacio.id,
        nombre: espacio.nombre,
        tipo: espacio.tipo,
        imagen: espacio.imagen,
      },
      sede: {
        id: espacio.sede.id,
        nombre: espacio.sede.nombre,
        ciudad: espacio.sede.ciudad,
        direccion: espacio.sede.direccion,
        zonaHoraria: espacio.sede.zonaHoraria,
      },
      facturaId: f.pagos[0]?.facturaId ?? null,
      cliente: f.cliente,
    };
  }
}
