import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

/** Global: los repositorios de cualquier módulo pueden inyectar PrismaService. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
