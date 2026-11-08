import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import { Publico } from '../comun/seguridad/seguridad.js';

/** Planes de membresía (PlanMembresia). La contratación (Membresia) llega en la Fase 3. */
@Injectable()
export class MembresiasService {
  constructor(private readonly prisma: PrismaService) {}

  async listarPlanes() {
    const planes = await this.prisma.planMembresia.findMany({ orderBy: { precioMensual: 'asc' } });
    return planes.map((p) => ({
      ...p,
      precioMensual: Number(p.precioMensual),
      descuentoReservas: Number(p.descuentoReservas),
    }));
  }
}

@ApiTags('membresias')
@Publico()
@Controller('planes')
export class PlanesController {
  constructor(private readonly membresias: MembresiasService) {}

  @Get()
  @ApiOperation({ summary: 'Planes de membresía disponibles' })
  listar() {
    return this.membresias.listarPlanes();
  }
}

@Module({
  controllers: [PlanesController],
  providers: [MembresiasService],
  exports: [MembresiasService],
})
export class MembresiasModule {}
