import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Publico, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { MembresiasService } from '../membresias/membresias.service.js';
import { SedesService } from '../sedes/sedes.service.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import { DisponibilidadQuery, OcupacionQuery } from './dto/disponibilidad.dto.js';
import { PresupuestoQuery } from './dto/reserva.dto.js';

/**
 * Búsqueda de espacios (paso 1 del caso de uso CU-03 "Reservar un espacio").
 * Es pública; si el cliente ha iniciado sesión, los precios ya llevan el descuento de su plan.
 */
@ApiTags('espacios')
@Publico()
@Controller('espacios')
export class EspaciosController {
  constructor(
    private readonly disponibilidad: DisponibilidadService,
    private readonly sedes: SedesService,
    private readonly membresias: MembresiasService,
  ) {}

  @Get('disponibilidad')
  @ApiOperation({ summary: 'Espacios libres en una sede y franja, con su precio final' })
  async buscar(@Query() q: DisponibilidadQuery, @UsuarioActual() u?: UsuarioToken) {
    return this.disponibilidad.buscarLibres(q, await this.perfil(u));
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
  @ApiOperation({
    summary:
      'Precio y disponibilidad de una franja (desglose en vivo) y si la cubren las horas del plan',
  })
  async presupuesto(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: PresupuestoQuery,
    @UsuarioActual() u?: UsuarioToken,
  ) {
    const resultado = await this.disponibilidad.presupuesto(
      id,
      q.fecha,
      q.desde,
      q.hasta,
      await this.perfil(u),
    );
    const horas = (aMinutos(q.hasta) - aMinutos(q.desde)) / 60;
    const disponibles = u?.rol === 'CLIENTE' ? await this.membresias.horasDisponibles(u.id) : 0;
    return { ...resultado, plan: { horasDisponibles: disponibles, cubre: disponibles >= horas } };
  }

  // Va el último: así "disponibilidad", "ocupacion" y "resumen-hoy" no se confunden con un id.
  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un espacio' })
  async detalle(@Param('id', ParseIntPipe) id: number) {
    const espacio = await this.sedes.obtenerEspacio(id);
    const sede = await this.sedes.obtenerSede(espacio.sedeId);
    return { ...espacio.aJson(), sede: sede.aJson() };
  }

  /** Perfil de tarifa del cliente con sesión (descuento del plan, empresa); vacío si no hay sesión. */
  private perfil(u?: UsuarioToken) {
    return u?.rol === 'CLIENTE' ? this.membresias.perfilTarifa(u.id) : Promise.resolve({});
  }
}

const aMinutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
