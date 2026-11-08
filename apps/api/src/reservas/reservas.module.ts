import { Module } from '@nestjs/common';
import { MembresiasModule } from '../membresias/membresias.module.js';
import { SedesModule } from '../sedes/sedes.module.js';
import { BloqueosController } from './bloqueos.controller.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import { EspaciosController } from './espacios.controller.js';
import { CalculadoraPrecio } from './precios/calculadora-precio.js';
import { PrismaReservaRepository, ReservaRepository } from './reserva.repository.js';
import { ReservasController } from './reservas.controller.js';
import { ReservasService } from './reservas.service.js';
import { ReservasTareas } from './reservas.tareas.js';

/**
 * Módulo de reservas y disponibilidad. Usa el módulo de sedes solo a través de SedesService
 * y avisa al resto (pagos, notificaciones, auditoría) con eventos, sin depender de ellos.
 */
@Module({
  imports: [SedesModule, MembresiasModule],
  controllers: [EspaciosController, ReservasController, BloqueosController],
  providers: [
    ReservasService,
    ReservasTareas,
    DisponibilidadService,
    CalculadoraPrecio,
    { provide: ReservaRepository, useClass: PrismaReservaRepository },
  ],
  exports: [ReservasService, DisponibilidadService, CalculadoraPrecio],
})
export class ReservasModule {}
