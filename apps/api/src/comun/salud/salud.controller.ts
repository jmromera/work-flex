import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';
import { Publico } from '../seguridad/seguridad.js';

/** GET /api/health: Render lo usa para saber si el servicio está vivo. Comprueba también la base de datos. */
@ApiTags('salud')
@Publico()
@Controller('api/health')
export class SaludController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Estado del servicio y de la base de datos' })
  async comprobar() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { estado: 'ok', baseDeDatos: 'ok', hora: new Date().toISOString() };
    } catch {
      // Si la base gratuita de Render ha caducado, se ve aquí en seguida.
      throw new ServiceUnavailableException('La base de datos no responde');
    }
  }
}
