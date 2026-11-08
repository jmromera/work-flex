import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ComunModule } from './comun/comun.module.js';
import { MembresiasModule } from './membresias/membresias.module.js';
import { ReservasModule } from './reservas/reservas.module.js';
import { SedesModule } from './sedes/sedes.module.js';

// En producción, la misma app de Nest sirve el build de React (un solo servicio en Render).
const webDist = join(import.meta.dirname, '..', '..', 'web', 'dist');

/**
 * Módulo raíz del monolito modular. Cada módulo de dominio (usuarios, sedes, reservas, pagos...)
 * se registra aquí y solo se comunica con los demás a través de sus servicios exportados o de eventos.
 */
@Module({
  imports: [
    // Lee apps/api/.env en local (se arranque desde donde se arranque); en Render, las variables del entorno.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: join(import.meta.dirname, '..', '.env') }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    ...(existsSync(webDist)
      ? [ServeStaticModule.forRoot({ rootPath: webDist, exclude: ['/api/{*ruta}'] })]
      : []),
    ComunModule,
    SedesModule,
    MembresiasModule,
    ReservasModule,
  ],
})
export class AppModule {}
