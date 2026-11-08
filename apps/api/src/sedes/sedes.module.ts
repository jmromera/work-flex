import { Module } from '@nestjs/common';
import { PrismaSedeRepository, SedeRepository } from './sede.repository.js';
import { SedesController } from './sedes.controller.js';
import { SedesService } from './sedes.service.js';

/** Módulo de sedes y espacios. Otros módulos usan SedesService; el repositorio queda dentro. */
@Module({
  controllers: [SedesController],
  providers: [SedesService, { provide: SedeRepository, useClass: PrismaSedeRepository }],
  exports: [SedesService],
})
export class SedesModule {}
