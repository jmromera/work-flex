import { createHash } from 'node:crypto';
import {
  BadRequestException,
  type CallHandler,
  ConflictException,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
  SetMetadata,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Request, Response } from 'express';
import { catchError, concatMap, from, map, type Observable, of, switchMap, throwError } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UsuarioToken } from '../seguridad/seguridad.js';

/**
 * Idempotencia (apartado 7.3 del trabajo). Crear una reserva o iniciar un pago no puede depender
 * de que el usuario pulse una sola vez: si pulsa dos veces o la red reenvía la petición, no deben
 * aparecer dos reservas ni dos cobros. El cliente manda una clave en la cabecera Idempotency-Key
 * y, si el servidor recibe una clave repetida, devuelve la respuesta original sin repetir nada.
 *
 * - La clave es por usuario y por ruta, y caduca a las 24 horas.
 * - La misma clave con otro cuerpo es un error del cliente (422).
 * - Si la primera petición aún no ha terminado, la repetida recibe un 409 («en curso»).
 * - Si la primera falla, la clave se libera para poder reintentar.
 * - La cabecera es opcional: sin ella, la ruta funciona como siempre (y la restricción de
 *   exclusión sigue impidiendo dos reservas solapadas).
 */
export const CABECERA_IDEMPOTENCIA = 'idempotency-key';
const IDEMPOTENTE = 'workflex:idempotente';
export const HORAS_VIGENCIA_CLAVE = 24;
const FORMATO_CLAVE = /^[\w.:-]{8,255}$/;

/** Marca una ruta POST como idempotente con la cabecera Idempotency-Key. */
export const Idempotente = () => SetMetadata(IDEMPOTENTE, true);

/** Huella del cuerpo: el mismo JSON (con las claves en otro orden) da la misma huella. */
export function huellaCuerpo(cuerpo: unknown): string {
  const ordenar = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(ordenar)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, ordenar((v as Record<string, unknown>)[k])]),
          )
        : v;
  return createHash('sha256')
    .update(JSON.stringify(ordenar(cuerpo ?? {})))
    .digest('hex');
}

interface Previa {
  codigoHttp: number;
  respuesta: unknown;
}

@Injectable()
export class IdempotenciaService {
  private readonly logger = new Logger(IdempotenciaService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Reserva la clave para esta petición. Devuelve null si es la primera vez (hay que ejecutarla)
   * o la respuesta guardada si la clave ya se usó con el mismo cuerpo.
   */
  async reclamar(
    usuarioId: number,
    ruta: string,
    clave: string,
    huella: string,
  ): Promise<Previa | null> {
    // INSERT ... ON CONFLICT DO NOTHING: si dos peticiones llegan a la vez, solo una inserta.
    const { count } = await this.prisma.claveIdempotencia.createMany({
      data: [{ usuarioId, ruta, clave, huella }],
      skipDuplicates: true,
    });
    if (count === 1) return null;

    const previa = await this.prisma.claveIdempotencia.findUnique({
      where: { usuarioId_ruta_clave: { usuarioId, ruta, clave } },
    });
    if (!previa) return this.reclamar(usuarioId, ruta, clave, huella); // se liberó justo ahora
    if (Date.now() - previa.creadaEn.getTime() > HORAS_VIGENCIA_CLAVE * 3_600_000) {
      await this.liberar(usuarioId, ruta, clave); // caducada: se trata como nueva
      return this.reclamar(usuarioId, ruta, clave, huella);
    }
    if (previa.huella !== huella) {
      throw new UnprocessableEntityException({
        error: 'Esta Idempotency-Key ya se usó con otros datos: genera una clave nueva',
      });
    }
    if (previa.codigoHttp === null) {
      throw new ConflictException({
        error: 'Ya hay una petición en curso con esta Idempotency-Key: espera su respuesta',
      });
    }
    return { codigoHttp: previa.codigoHttp, respuesta: previa.respuesta };
  }

  async guardar(
    usuarioId: number,
    ruta: string,
    clave: string,
    codigoHttp: number,
    respuesta: unknown,
  ) {
    await this.prisma.claveIdempotencia.update({
      where: { usuarioId_ruta_clave: { usuarioId, ruta, clave } },
      // Se guarda el JSON tal y como lo recibiría el cliente.
      data: { codigoHttp, respuesta: JSON.parse(JSON.stringify(respuesta ?? null)) },
    });
  }

  async liberar(usuarioId: number, ruta: string, clave: string) {
    await this.prisma.claveIdempotencia.deleteMany({ where: { usuarioId, ruta, clave } });
  }

  /** Cada hora se borran las claves caducadas. */
  @Cron(CronExpression.EVERY_HOUR)
  async limpiar() {
    const { count } = await this.prisma.claveIdempotencia.deleteMany({
      where: { creadaEn: { lt: new Date(Date.now() - HORAS_VIGENCIA_CLAVE * 3_600_000) } },
    });
    if (count > 0) this.logger.log(`Idempotencia: ${count} claves caducadas borradas`);
  }
}

/** Interceptor global: solo actúa en las rutas marcadas con @Idempotente() que traen la cabecera. */
@Injectable()
export class IdempotenciaInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly idempotencia: IdempotenciaService,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (!this.reflector.get<boolean>(IDEMPOTENTE, ctx.getHandler())) return next.handle();
    const http = ctx.switchToHttp();
    const req = http.getRequest<Request & { usuario?: UsuarioToken }>();
    const res = http.getResponse<Response>();

    const clave = req.headers[CABECERA_IDEMPOTENCIA];
    const usuarioId = req.usuario?.id;
    if (clave === undefined || !usuarioId) return next.handle();
    if (typeof clave !== 'string' || !FORMATO_CLAVE.test(clave)) {
      throw new BadRequestException(
        'Idempotency-Key no válida: de 8 a 255 caracteres (letras, números, guiones o puntos)',
      );
    }

    const ruta = `${req.method} ${(req.route as { path?: string } | undefined)?.path ?? req.path}`;
    const huella = huellaCuerpo(req.body);

    return from(this.idempotencia.reclamar(usuarioId, ruta, clave, huella)).pipe(
      switchMap((previa) => {
        if (previa) {
          // Repetida: misma respuesta y mismo código que la primera vez, sin volver a ejecutar.
          res.status(previa.codigoHttp);
          res.setHeader('Idempotent-Replayed', 'true');
          return of(previa.respuesta);
        }
        return next.handle().pipe(
          concatMap((cuerpo) =>
            from(this.idempotencia.guardar(usuarioId, ruta, clave, res.statusCode, cuerpo)).pipe(
              map(() => cuerpo),
            ),
          ),
          // Si falla, se libera la clave: el cliente puede reintentar con ella.
          catchError((error: unknown) =>
            from(this.idempotencia.liberar(usuarioId, ruta, clave)).pipe(
              switchMap(() => throwError(() => error)),
            ),
          ),
        );
      }),
    );
  }
}
