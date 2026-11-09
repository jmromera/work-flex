import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { FiltroErrores } from './comun/errores/filtro-errores.js';

async function arrancar() {
  // rawBody: el webhook de pagos verifica la firma HMAC sobre el cuerpo exacto recibido.
  const app = await NestFactory.create(AppModule, { rawBody: true });

  // Cabeceras de seguridad (helmet). La web no carga nada de fuera: todo sale de nuestro dominio,
  // así que la política de contenido solo permite 'self' (más data:/blob: para el QR y los PDF).
  // 'unsafe-inline' solo en estilos: React y Framer Motion usan atributos style.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          mediaSrc: ["'self'", 'blob:'],
          frameSrc: ["'self'", 'blob:'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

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
