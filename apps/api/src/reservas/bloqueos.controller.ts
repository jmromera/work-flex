import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { interpretarFechaHora } from '../comun/fechas.js';
import { Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { SedesService } from '../sedes/sedes.service.js';
import { ReservaRepository } from './reserva.repository.js';

const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

class CrearBloqueoDto {
  @Matches(FECHA_HORA, { message: 'inicio debe tener el formato AAAA-MM-DDTHH:mm' })
  inicio!: string;

  @Matches(FECHA_HORA, { message: 'fin debe tener el formato AAAA-MM-DDTHH:mm' })
  fin!: string;

  @IsString()
  @MinLength(3, { message: 'Indica el motivo del bloqueo' })
  @MaxLength(120)
  motivo!: string;
}

/**
 * Bloqueos por mantenimiento (HU-05). El gestor solo bloquea espacios de su sede y nunca encima
 * de reservas activas: primero hay que moverlas o cancelarlas.
 */
@ApiTags('gestión de sede')
@ApiBearerAuth()
@Roles('GESTOR', 'ADMIN')
@Controller()
export class BloqueosController {
  constructor(
    private readonly sedes: SedesService,
    private readonly reservas: ReservaRepository,
  ) {}

  @Post('espacios/:id/bloqueos')
  @ApiOperation({ summary: 'Bloquea un espacio por mantenimiento' })
  async crear(
    @UsuarioActual() u: UsuarioToken,
    @Param('id', ParseIntPipe) id: number,
    @Body() datos: CrearBloqueoDto,
  ) {
    const espacio = await this.sedes.obtenerEspacio(id);
    this.comprobarSede(u, espacio.sedeId);
    const sede = await this.sedes.obtenerSede(espacio.sedeId);
    const inicio = interpretarFechaHora(datos.inicio, sede.zonaHoraria);
    const fin = interpretarFechaHora(datos.fin, sede.zonaHoraria);
    if (!(fin > inicio)) throw new ConflictException('El fin tiene que ser posterior al inicio');

    const afectadas = await this.reservas.buscarSolapadas([id], inicio, fin);
    if (afectadas.length > 0) {
      throw new ConflictException({
        error: 'Hay reservas en esa franja',
        detalle: `${afectadas.length} reserva(s) activa(s) se cruzan con el bloqueo`,
      });
    }
    return this.sedes.crearBloqueo({
      espacioId: id,
      inicio,
      fin,
      motivo: datos.motivo,
      creadoPor: u.id,
    });
  }

  @Delete('bloqueos/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Quita un bloqueo' })
  async eliminar(@UsuarioActual() u: UsuarioToken, @Param('id', ParseIntPipe) id: number) {
    const bloqueo = await this.sedes.obtenerBloqueo(id);
    const espacio = await this.sedes.obtenerEspacio(bloqueo.espacioId);
    this.comprobarSede(u, espacio.sedeId);
    await this.sedes.eliminarBloqueo(id);
  }

  private comprobarSede(u: UsuarioToken, sedeId: number) {
    if (u.rol === 'GESTOR' && u.sedeId !== sedeId) {
      throw new ForbiddenException('Solo puedes gestionar los espacios de tu sede');
    }
  }
}
