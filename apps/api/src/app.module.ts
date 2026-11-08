import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { AccesosModule } from './accesos/accesos.module.js';
import { AuditoriaModule } from './auditoria/auditoria.module.js';
import { ComunModule } from './comun/comun.module.js';
import { GuardSeguridad } from './comun/seguridad/seguridad.js';
import { NotificacionesModule } from './notificaciones/notificaciones.module.js';
import { PagosModule } from './pagos/pagos.module.js';
import { ReportesModule } from './reportes/reportes.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { MembresiasModule } from './membresias/membresias.module.js';
import { ReservasModule } from './reservas/reservas.module.js';
import { SedesModule } from './sedes/sedes.module.js';

// En producción, la misma app de Nest sirve el build de React (un solo servicio en Render).
const webDist = join(import.meta.dirname, '..', '..', 'web', 'dist');

/**
 * Caché del navegador para la web: los ficheros de /assets llevan hash en el nombre (para siempre),
 * las imágenes y vídeos cambian poco (una semana) e index.html se revalida siempre.
 * Ahorra tráfico, que en el plan gratuito de Render está limitado.
 */
function cabecerasCache(res: { setHeader(n: string, v: string): void }, ruta: string) {
  if (/[\\/]assets[\\/]/.test(ruta))
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else if (/[\\/]media[\\/]/.test(ruta)) res.setHeader('Cache-Control', 'public, max-age=604800');
  else res.setHeader('Cache-Control', 'no-cache');
}

/**
 * Módulo raíz del monolito modular. Cada módulo de dominio (usuarios, sedes, reservas, pagos...)
 * se registra aquí y solo se comunica con los demás a través de sus servicios exportados o de eventos.
 */
@Module({
  imports: [
    // Lee apps/api/.env en local (se arranque desde donde se arranque); en Render, las variables del entorno.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: join(import.meta.dirname, '..', '.env') }),
    EventEmitterModule.forRoot(),
    // JWT con caducidad de unas horas (sin refresh tokens: fuera del alcance de la demo).
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '8h' },
      }),
    }),
    ScheduleModule.forRoot(),
    ...(existsSync(webDist)
      ? [
          ServeStaticModule.forRoot({
            rootPath: webDist,
            exclude: ['/api/{*ruta}'],
            serveStaticOptions: { setHeaders: cabecerasCache },
          }),
        ]
      : []),
    ComunModule,
    UsuariosModule,
    SedesModule,
    MembresiasModule,
    ReservasModule,
    PagosModule,
    AccesosModule,
    ReportesModule,
    NotificacionesModule,
    AuditoriaModule,
  ],
  // Guard global: toda ruta exige sesión salvo las marcadas con @Publico().
  providers: [{ provide: APP_GUARD, useClass: GuardSeguridad }],
})
export class AppModule {}
