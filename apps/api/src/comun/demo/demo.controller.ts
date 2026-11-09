import { timingSafeEqual } from 'node:crypto';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, MaxLength } from 'class-validator';
import { Publico } from '../seguridad/seguridad.js';

class AccesoDto {
  @IsString()
  @MaxLength(200)
  clave!: string;
}

/**
 * Acceso anticipado a la demo mientras la web muestra «Próximamente» (VITE_PROXIMAMENTE en la web).
 * El enlace privado https://work-flex.es/?acceso=<clave> llama aquí: si la clave coincide con
 * CLAVE_ACCESO_DEMO (la genera Render, nunca está en el repositorio), la web se abre en ese navegador.
 * Es una cortina para no enseñar la demo antes de tiempo, no un control de seguridad: la API sigue
 * protegida como siempre (sesión, roles y límites).
 */
@ApiTags('demo')
@Publico()
@Controller('demo')
export class DemoController {
  @Post('acceso')
  @HttpCode(200)
  // Pocos intentos por minuto: adivinar la clave a fuerza de probar no es viable.
  @Throttle({ general: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Comprueba la clave del enlace de acceso anticipado' })
  comprobar(@Body() { clave }: AccesoDto) {
    const esperada = process.env.CLAVE_ACCESO_DEMO ?? '';
    const a = Buffer.from(clave);
    const b = Buffer.from(esperada);
    return { ok: esperada.length > 0 && a.length === b.length && timingSafeEqual(a, b) };
  }
}
