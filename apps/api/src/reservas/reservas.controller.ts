import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Idempotente } from '../comun/idempotencia/idempotencia.js';
import { Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { qrSvg } from '../accesos/qr.js';
import { CrearReservaDto, ListarReservasQuery, ModificarReservaDto } from './dto/reserva.dto.js';
import { ReservasService } from './reservas.service.js';

@ApiTags('reservas')
@ApiBearerAuth()
@Roles('CLIENTE')
@Controller('reservas')
export class ReservasController {
  constructor(private readonly reservas: ReservasService) {}

  // 20 reservas por minuto como mucho.
  @Throttle({ general: { limit: 20, ttl: 60_000 } })
  @Post()
  @Idempotente()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description:
      'Clave única por intento (p. ej. un UUID). Si se repite, se devuelve la respuesta original sin crear otra reserva',
  })
  @ApiOperation({
    summary: 'Crea una reserva PENDIENTE (bloquea el espacio 10 min mientras se paga)',
  })
  @ApiCreatedResponse({ description: '{ "id": 88231, "estado": "PENDIENTE", "importe": 50.00 }' })
  @ApiConflictResponse({
    description: '{ "error": "Franja ocupada", "alternativas": [1031, 1040] }',
  })
  crear(@UsuarioActual() usuario: UsuarioToken, @Body() datos: CrearReservaDto) {
    return this.reservas.crear(usuario.id, datos);
  }

  @Get()
  @ApiOperation({ summary: 'Reservas del usuario (filtro opcional por estado)' })
  listar(@UsuarioActual() usuario: UsuarioToken, @Query() q: ListarReservasQuery) {
    return this.reservas.listar(usuario.id, q.estado ? [q.estado] : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una reserva' })
  detalle(@UsuarioActual() usuario: UsuarioToken, @Param('id', ParseIntPipe) id: number) {
    return this.reservas.detalle(usuario.id, id);
  }

  @Get(':id/qr')
  @Header('Content-Type', 'image/svg+xml')
  @Header('Cache-Control', 'private, max-age=300')
  @ApiOperation({ summary: 'QR de acceso de una reserva confirmada (SVG generado al vuelo)' })
  async qr(@UsuarioActual() usuario: UsuarioToken, @Param('id', ParseIntPipe) id: number) {
    const reserva = await this.reservas.detalle(usuario.id, id);
    return qrSvg(reserva.codigoAcceso);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cambia la franja (misma duración), revalidando la disponibilidad' })
  modificar(
    @UsuarioActual() usuario: UsuarioToken,
    @Param('id', ParseIntPipe) id: number,
    @Body() datos: ModificarReservaDto,
  ) {
    return this.reservas.modificar(usuario.id, id, datos);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Cancela aplicando la política de cancelación (reembolso si faltan más de 24 h)',
  })
  cancelar(@UsuarioActual() usuario: UsuarioToken, @Param('id', ParseIntPipe) id: number) {
    return this.reservas.cancelarPorCliente(usuario.id, id);
  }
}
