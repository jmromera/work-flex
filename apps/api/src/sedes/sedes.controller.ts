import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Publico } from '../comun/seguridad/seguridad.js';
import { SedesService } from './sedes.service.js';

@ApiTags('sedes')
@Publico()
@Controller('sedes')
export class SedesController {
  constructor(private readonly sedes: SedesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista las sedes (filtro opcional por ciudad)' })
  @ApiQuery({ name: 'ciudad', required: false, example: 'Madrid' })
  async listar(@Query('ciudad') ciudad?: string) {
    return (await this.sedes.listarSedes(ciudad)).map((s) => s.aJson());
  }

  @Get(':id/espacios')
  @ApiOperation({ summary: 'Espacios de una sede' })
  async espacios(@Param('id', ParseIntPipe) id: number) {
    await this.sedes.obtenerSede(id);
    return (await this.sedes.listarEspacios({ sedeId: id })).map((e) => e.aJson());
  }
}
