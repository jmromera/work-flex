import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Da a todos los errores de la API el mismo formato: { "error": "...", "detalle": ... }.
 * Si la excepción ya trae un cuerpo propio con "error" (p. ej. el 409 con alternativas), se respeta tal cual.
 */
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly logger = new Logger(FiltroErrores.name);

  catch(excepcion: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (excepcion instanceof HttpException) {
      const estado = excepcion.getStatus();
      const cuerpo = excepcion.getResponse();
      if (
        typeof cuerpo === 'object' &&
        cuerpo !== null &&
        'error' in cuerpo &&
        !('statusCode' in cuerpo)
      ) {
        return res.status(estado).json(cuerpo);
      }
      const mensaje =
        typeof cuerpo === 'string' ? cuerpo : (cuerpo as { message?: unknown }).message;
      // Los errores de validación de class-validator llegan como lista de mensajes.
      const esLista = Array.isArray(mensaje);
      return res.status(estado).json({
        error: esLista
          ? 'Datos no válidos'
          : typeof mensaje === 'string'
            ? mensaje
            : excepcion.message,
        detalle: esLista ? mensaje : undefined,
      });
    }

    this.logger.error(excepcion);
    return res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ error: 'Error interno del servidor' });
  }
}
