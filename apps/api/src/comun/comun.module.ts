import { Module } from '@nestjs/common';
import { DemoController } from './demo/demo.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludController } from './salud/salud.controller.js';
import { SeedService } from './seed/seed.service.js';

/** Infraestructura compartida: base de datos, salud del servicio y datos de demo. */
@Module({
  imports: [PrismaModule],
  controllers: [SaludController, DemoController],
  providers: [SeedService],
})
export class ComunModule {}
