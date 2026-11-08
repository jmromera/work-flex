// Configuración de la CLI de Prisma 7: dónde está el esquema, las migraciones y el seed.
// La conexión sale solo de DATABASE_URL (cambiar de base de datos = cambiar la variable).
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
