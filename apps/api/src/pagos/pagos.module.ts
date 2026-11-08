import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Module,
  Param,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsInt } from 'class-validator';
import type { Request } from 'express';
import { Publico, Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { ReservasModule } from '../reservas/reservas.module.js';
import { PagoRepository, PrismaPagoRepository } from './pago.repository.js';
import { PagosService } from './pagos.service.js';
import { CABECERA_FIRMA, PasarelaPago } from './pasarela/pasarela-pago.js';
import { PasarelaSimuladaAdapter } from './pasarela/pasarela-simulada.adapter.js';

class IniciarPagoDto {
  @IsInt()
  reservaId!: number;
}

@ApiTags('pagos')
@Controller('pagos')
export class PagosController {
  constructor(private readonly pagos: PagosService) {}

  @Post()
  @Roles('CLIENTE')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Inicia el pago de una reserva pendiente en la pasarela' })
  iniciar(@UsuarioActual() usuario: UsuarioToken, @Body() datos: IniciarPagoDto) {
    return this.pagos.iniciarPago(usuario.id, datos.reservaId);
  }

  @Post('webhook')
  @Publico()
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirmación de la pasarela (cuerpo firmado con HMAC-SHA256)' })
  webhook(@Req() req: RawBodyRequest<Request>, @Headers(CABECERA_FIRMA) firma?: string) {
    return this.pagos.procesarWebhook(req.rawBody?.toString('utf8') ?? '', firma);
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
  imports: [ReservasModule],
  controllers: [PagosController, PasarelaSimuladaController],
  providers: [
    PagosService,
    PasarelaSimuladaAdapter,
    // La interfaz PasarelaPago se resuelve con el adaptador simulado (cambiarlo por Stripe = esta línea).
    { provide: PasarelaPago, useExisting: PasarelaSimuladaAdapter },
    { provide: PagoRepository, useClass: PrismaPagoRepository },
  ],
})
export class PagosModule {}
