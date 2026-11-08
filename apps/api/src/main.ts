import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { FiltroErrores } from './comun/errores/filtro-errores.js';

async function arrancar() {
  // rawBody: el webhook de pagos verifica la firma HMAC sobre el cuerpo exacto recibido.
  const app = await NestFactory.create(AppModule, { rawBody: true });

  // Todas las rutas de negocio cuelgan de /api/v1; la salud queda en /api/health.
  app.setGlobalPrefix('api/v1', { exclude: ['api/health'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new FiltroErrores());
  app.enableShutdownHooks();

  // RNF-10: API documentada con OpenAPI en /api/docs.
  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('WorkFlex API')
      .setDescription('Reservas de espacios en una red de coworkings')
      .setVersion('1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('api/docs', app, documento);

  // Render indica el puerto en PORT y exige escuchar en 0.0.0.0.
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
await arrancar();
