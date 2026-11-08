import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ReservasService } from './reservas.service.js';

/** Tarea programada: cada minuto pone al día los estados de las reservas (flujo 7 del enunciado). */
@Injectable()
export class ReservasTareas {
  private readonly logger = new Logger(ReservasTareas.name);

  constructor(private readonly reservas: ReservasService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async actualizar() {
    const cambios = await this.reservas.actualizarEstados();
    if (cambios.caducadas + cambios.iniciadas + cambios.completadas > 0) {
      this.logger.log(
        `Reservas: ${cambios.caducadas} caducadas, ${cambios.iniciadas} empiezan, ${cambios.completadas} terminan`,
      );
    }
  }
}
