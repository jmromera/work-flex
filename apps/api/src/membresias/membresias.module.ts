import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsInt } from 'class-validator';
import { Publico, Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { MembresiaRepository, PrismaMembresiaRepository } from './membresia.repository.js';
import { MembresiasService } from './membresias.service.js';

class ContratarDto {
  @IsInt()
  planId!: number;
}

@ApiTags('membresias')
@Controller()
export class MembresiasController {
  constructor(private readonly membresias: MembresiasService) {}

  @Get('planes')
  @Publico()
  @ApiOperation({ summary: 'Planes de membresía disponibles' })
  planes() {
    return this.membresias.listarPlanes();
  }

  @Get('membresias/mia')
  @Roles('CLIENTE')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Membresía activa del cliente (plan y horas consumidas)' })
  mia(@UsuarioActual() u: UsuarioToken) {
    return this.membresias.mia(u.id);
  }

  // 10 cambios de plan por minuto como mucho.
  @Throttle({ general: { limit: 10, ttl: 60_000 } })
  @Post('membresias')
  @Roles('CLIENTE')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Contrata o cambia de plan (los de pago quedan pendientes hasta pagar)',
  })
  contratar(@UsuarioActual() u: UsuarioToken, @Body() datos: ContratarDto) {
    return this.membresias.contratar(u.id, datos.planId);
  }
}

/** Módulo de membresías: PlanMembresia y Membresia. */
@Module({
  imports: [UsuariosModule],
  controllers: [MembresiasController],
  providers: [
    MembresiasService,
    { provide: MembresiaRepository, useClass: PrismaMembresiaRepository },
  ],
  exports: [MembresiasService],
})
export class MembresiasModule {}
