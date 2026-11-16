import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  type RawBodyRequest,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional } from 'class-validator';
import type { Request, Response } from 'express';
import { Idempotente } from '../comun/idempotencia/idempotencia.js';
import { Publico, Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { MembresiasModule } from '../membresias/membresias.module.js';
import { ReservasModule } from '../reservas/reservas.module.js';
import { facturaPdf } from './facturas/factura-pdf.js';
import { PagoRepository, PrismaPagoRepository } from './pago.repository.js';
import { PagosService } from './pagos.service.js';
import { CABECERA_FIRMA, MetodoPago } from './pasarela/metodo-pago.js';
import { PasarelaSimuladaAdapter } from './pasarela/pasarela-simulada.adapter.js';

/** Se paga una reserva pendiente o la primera cuota de un plan (una de las dos cosas). */
class IniciarPagoDto {
  @IsOptional()
  @IsInt()
  reservaId?: number;

  @IsOptional()
  @IsInt()
  membresiaId?: number;
}

@ApiTags('pagos')
@Controller('pagos')
export class PagosController {
  constructor(private readonly pagos: PagosService) {}

  // 20 pagos por minuto como mucho.
  @Throttle({ general: { limit: 20, ttl: 60_000 } })
  @Post()
  @Idempotente()
  @Roles('CLIENTE')
  @ApiBearerAuth()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description:
      'Clave única por intento (p. ej. un UUID). Si se repite, se devuelve el mismo pago sin crear otro',
  })
  @ApiOperation({
    summary: 'Inicia en la pasarela el pago de una reserva o de la cuota de un plan',
  })
  iniciar(@UsuarioActual() usuario: UsuarioToken, @Body() datos: IniciarPagoDto) {
    if (datos.reservaId) return this.pagos.iniciarPago(usuario.id, datos.reservaId);
    if (datos.membresiaId) return this.pagos.iniciarPagoMembresia(usuario.id, datos.membresiaId);
    throw new BadRequestException('Indica la reserva o la membresía que quieres pagar');
  }

  @Post('webhook')
  @Publico()
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirmación de la pasarela (cuerpo firmado con HMAC-SHA256)' })
  webhook(@Req() req: RawBodyRequest<Request>, @Headers(CABECERA_FIRMA) firma?: string) {
    return this.pagos.procesarWebhook(req.rawBody?.toString('utf8') ?? '', firma);
  }
}

@ApiTags('facturas')
@ApiBearerAuth()
@Roles('CLIENTE')
@Controller('facturas')
export class FacturasController {
  constructor(private readonly repo: PagoRepository) {}

  @Get()
  @ApiOperation({ summary: 'Facturas del cliente' })
  listar(@UsuarioActual() u: UsuarioToken) {
    return this.repo.facturasDe(u.id);
  }

  @Get(':id/pdf')
  @ApiOperation({ summary: 'Descarga la factura en PDF (generada al vuelo)' })
  async pdf(
    @UsuarioActual() u: UsuarioToken,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const factura = await this.repo.factura(id);
    if (!factura) throw new NotFoundException('Factura no encontrada');
    if (factura.cliente.id !== u.id) throw new ForbiddenException('Esta factura no es tuya');
    const pdf = await facturaPdf(factura);
    res
      .type('application/pdf')
      .setHeader('Content-Disposition', `attachment; filename="${factura.numero}.pdf"`)
      .send(pdf);
  }
}

/**
 * La "web" de la pasarela simulada. En la realidad sería otro dominio (stripe.com...);
 * aquí vive en el mismo servidor para que la demo funcione sin servicios externos.
 */
@ApiTags('pasarela simulada')
@Publico()
@Controller('pasarela-simulada')
export class PasarelaSimuladaController {
  constructor(private readonly pasarela: PasarelaSimuladaAdapter) {}

  @Get(':referencia')
  @ApiOperation({ summary: 'Datos del pago que muestra la pasarela' })
  consultar(@Param('referencia') referencia: string) {
    return this.pasarela.consultar(referencia);
  }

  @Post(':referencia/pagar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Simula que el cliente paga con éxito (dispara el webhook)' })
  pagar(@Param('referencia') referencia: string) {
    return this.pasarela.resolver(referencia, true);
  }

  @Post(':referencia/rechazar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Simula un pago rechazado por el banco (dispara el webhook)' })
  rechazar(@Param('referencia') referencia: string) {
    return this.pasarela.resolver(referencia, false);
  }
}

/** Módulo de pagos y facturación. Depende de reservas solo a través de ReservasService. */
@Module({
  imports: [ReservasModule, MembresiasModule],
  controllers: [PagosController, FacturasController, PasarelaSimuladaController],
  providers: [
    PagosService,
    PasarelaSimuladaAdapter,
    // La interfaz MetodoPago se resuelve con el adaptador simulado (cambiarlo por Stripe = esta línea).
    { provide: MetodoPago, useExisting: PasarelaSimuladaAdapter },
    { provide: PagoRepository, useClass: PrismaPagoRepository },
  ],
})
export class PagosModule {}
