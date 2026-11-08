import { Injectable } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import type { Intervalo } from '../sedes/sede.repository.js';

/** Estados que ocupan el espacio (los mismos que vigila la restricción de exclusión). */
export const ESTADOS_ACTIVOS = ['PENDIENTE', 'CONFIRMADA', 'EN_CURSO'] as const;

/** Patrón Repository del agregado Reserva. El servicio depende de esta abstracción. */
export abstract class ReservaRepository {
  /** Reservas activas que se solapan con [desde, hasta) en los espacios dados ("findSolapadas" del diagrama). */
  abstract buscarSolapadas(
    espacioIds: number[],
    desde: Date,
    hasta: Date,
    incluirCompletadas?: boolean,
  ): Promise<Intervalo[]>;
}

@Injectable()
export class PrismaReservaRepository extends ReservaRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  buscarSolapadas(
    espacioIds: number[],
    desde: Date,
    hasta: Date,
    incluirCompletadas = false,
  ): Promise<Intervalo[]> {
    // Para decidir si se puede reservar solo cuentan las activas; para mostrar la ocupación
    // de un día (que puede estar en el pasado) cuentan también las ya completadas.
    const estados = incluirCompletadas
      ? [...ESTADOS_ACTIVOS, 'COMPLETADA' as const]
      : [...ESTADOS_ACTIVOS];
    return this.prisma.reserva.findMany({
      where: {
        espacioId: { in: espacioIds },
        estado: { in: estados },
        // Dos intervalos [a, b) y [c, d) se solapan si a < d y c < b.
        inicio: { lt: hasta },
        fin: { gt: desde },
      },
      select: { espacioId: true, inicio: true, fin: true },
      orderBy: { inicio: 'asc' },
    });
  }
}
