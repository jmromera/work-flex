import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

/**
 * Patrón Singleton: Nest registra cada provider como una única instancia en su contenedor
 * de inyección de dependencias. Toda la aplicación comparte este PrismaService y, con él,
 * un solo pool de conexiones a PostgreSQL (importante en Render, con conexiones limitadas).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService) {
    // Prisma 7 se conecta a través de un "driver adapter" (aquí, el driver pg de Node).
    super({
      // Pool pequeño: la base gratuita de Render admite pocas conexiones.
      adapter: new PrismaPg({
        connectionString: config.getOrThrow<string>('DATABASE_URL'),
        max: Number(config.get<string>('DB_POOL_MAX') ?? 5),
      }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
