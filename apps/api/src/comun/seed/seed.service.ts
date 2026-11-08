import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { asegurarActividadDemo, sembrarDatosDemo } from './datos-demo.js';

/**
 * Carga los datos de demo al arrancar si la base está vacía, y cada noche
 * genera reservas de ejemplo para los próximos días (la demo vive hasta enero de 2027).
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    if (process.env.SEED_AL_ARRANCAR === 'false') return;
    if ((await this.prisma.sede.count()) === 0) {
      this.logger.log('Base de datos vacía: cargando datos de demo...');
      await sembrarDatosDemo(this.prisma);
    }
    await this.refrescarActividad();
  }

  @Cron('0 5 0 * * *', { timeZone: 'Europe/Madrid' })
  async refrescarActividad() {
    const creadas = await asegurarActividadDemo(this.prisma);
    if (creadas > 0) this.logger.log(`Actividad de demo: ${creadas} reservas generadas`);
  }
}
