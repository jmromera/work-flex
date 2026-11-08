import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SedesService } from '../sedes/sedes.service.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import { Publico } from '../comun/seguridad/seguridad.js';
import { DisponibilidadQuery, OcupacionQuery } from './dto/disponibilidad.dto.js';
import { PresupuestoQuery } from './dto/reserva.dto.js';

/** Búsqueda de espacios (paso 1 del caso de uso CU-03 "Reservar un espacio"). */
@ApiTags('espacios')
@Publico()
@Controller('espacios')
export class EspaciosController {
  constructor(
    private readonly disponibilidad: DisponibilidadService,
    private readonly sedes: SedesService,
  ) {}

  @Get('disponibilidad')
  @ApiOperation({ summary: 'Espacios libres en una sede y franja, con su precio final' })
  buscar(@Query() q: DisponibilidadQuery) {
    return this.disponibilidad.buscarLibres(q);
  }

  @Get('ocupacion')
  @ApiOperation({ summary: 'Franjas ocupadas de cada espacio de una sede en un día' })
  ocupacion(@Query() q: OcupacionQuery) {
    return this.disponibilidad.ocupacionDelDia(q.sedeId, q.fecha);
  }

  @Get('resumen-hoy')
  @ApiOperation({ summary: 'Espacios con hueco libre hoy en cada sede (portada)' })
  resumenHoy() {
    return this.disponibilidad.resumenHoy();
  }

  @Get(':id/presupuesto')
  @ApiOperation({ summary: 'Precio y disponibilidad de una franja concreta (desglose en vivo)' })
  presupuesto(@Param('id', ParseIntPipe) id: number, @Query() q: PresupuestoQuery) {
    return this.disponibilidad.presupuesto(id, q.fecha, q.desde, q.hasta);
  }

  // Va el último: así "disponibilidad", "ocupacion" y "resumen-hoy" no se confunden con un id.
  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un espacio' })
  async detalle(@Param('id', ParseIntPipe) id: number) {
    const espacio = await this.sedes.obtenerEspacio(id);
    const sede = await this.sedes.obtenerSede(espacio.sedeId);
    return { ...espacio.aJson(), sede: sede.aJson() };
  }
}
