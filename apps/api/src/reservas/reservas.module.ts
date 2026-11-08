import { Module } from '@nestjs/common';
import { SedesModule } from '../sedes/sedes.module.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import { EspaciosController } from './espacios.controller.js';
import { CalculadoraPrecio } from './precios/calculadora-precio.js';
import { PrismaReservaRepository, ReservaRepository } from './reserva.repository.js';

/** Módulo de reservas y disponibilidad. Usa el módulo de sedes solo a través de SedesService. */
@Module({
  imports: [SedesModule],
  controllers: [EspaciosController],
  providers: [
    DisponibilidadService,
    CalculadoraPrecio,
    { provide: ReservaRepository, useClass: PrismaReservaRepository },
  ],
  exports: [DisponibilidadService, CalculadoraPrecio],
})
export class ReservasModule {}
