import { Module } from '@nestjs/common';
import { DemoController } from './demo/demo.controller.js';
import { IdempotenciaService } from './idempotencia/idempotencia.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludController } from './salud/salud.controller.js';
import { SeedService } from './seed/seed.service.js';

/** Infraestructura compartida: base de datos, salud del servicio, datos de demo e idempotencia. */
@Module({
  imports: [PrismaModule],
  controllers: [SaludController, DemoController],
  providers: [SeedService, IdempotenciaService],
  exports: [IdempotenciaService],
})
export class ComunModule {}
