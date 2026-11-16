import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { type Observable, tap } from 'rxjs';

/**
 * Observabilidad en el prototipo (apartado 7.1 del trabajo): cada petición a la API deja una línea
 * de registro con el método, la ruta, el código de respuesta y el tiempo que ha tardado, p. ej.
 * «POST /api/v1/reservas 201 · 38 ms». Render guarda estos logs y permite buscarlos.
 * Las métricas agregadas y las alertas son la propuesta del trabajo, no parte del prototipo.
 */
@Injectable()
export class RegistroPeticionesInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http' || process.env.NODE_ENV === 'test') return next.handle();
    const req = ctx.switchToHttp().getRequest<Request>();
    // La comprobación de salud de Render llega cada pocos segundos: no aporta nada en el registro.
    if (req.originalUrl.startsWith('/api/health')) return next.handle();
    const res = ctx.switchToHttp().getResponse<Response>();
    const inicio = performance.now();
    // Sin la cadena de consulta: no hace falta guardar filtros ni datos de búsqueda.
    const ruta = req.originalUrl.split('?')[0];
    const registrar = (codigo: number) => {
      const ms = Math.round(performance.now() - inicio);
      const linea = `${req.method} ${ruta} ${codigo} · ${ms} ms`;
      if (codigo >= 500) this.logger.error(linea);
      else if (codigo >= 400) this.logger.warn(linea);
      else this.logger.log(linea);
    };
    return next.handle().pipe(
      tap({
        next: () => registrar(res.statusCode),
        error: (e: unknown) => registrar(e instanceof HttpException ? e.getStatus() : 500),
      }),
    );
  }
}
