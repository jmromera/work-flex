import { Injectable, Logger, Module } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import { EVENTOS, type EventoReserva } from '../comun/eventos.js';
import { fechaLocal, horaLocal } from '../comun/fechas.js';

const ZONA = 'Europe/Madrid';
const cuando = (e: EventoReserva) =>
  `el ${fechaLocal(e.inicio, ZONA)} de ${horaLocal(e.inicio, ZONA)} a ${horaLocal(e.fin, ZONA)}`;

/** Una notificación concreta. Cada subclase sabe redactar su mensaje. */
abstract class Notificacion {
  abstract readonly tipo: string;
  constructor(protected readonly evento: EventoReserva) {}
  abstract asunto(): string;
  abstract cuerpo(): string;
}

class ConfirmacionReserva extends Notificacion {
  readonly tipo = 'RESERVA_CONFIRMADA';
  asunto() {
    return 'Tu reserva está confirmada';
  }
  cuerpo() {
    return `Te esperamos ${cuando(this.evento)}. Tu código de acceso es ${this.evento.codigoAcceso}; también lo tienes como QR en la app.`;
  }
}

class CancelacionReserva extends Notificacion {
  readonly tipo = 'RESERVA_CANCELADA';
  asunto() {
    return this.evento.motivo === 'CADUCADA' ? 'Tu reserva ha caducado' : 'Reserva cancelada';
  }
  cuerpo() {
    const motivo = {
      CLIENTE: 'Has cancelado la reserva',
      PAGO_RECHAZADO: 'El pago no se completó, así que la reserva se ha cancelado',
      CADUCADA: 'No se completó el pago en 10 minutos y el espacio ha quedado libre',
    }[this.evento.motivo ?? 'CLIENTE'];
    const reembolso = this.evento.reembolso
      ? ` Te devolvemos ${this.evento.reembolso.toFixed(2)} €.`
      : '';
    return `${motivo} (${cuando(this.evento)}).${reembolso}`;
  }
}

class CambioReserva extends Notificacion {
  readonly tipo = 'RESERVA_MODIFICADA';
  asunto() {
    return 'Has cambiado la hora de tu reserva';
  }
  cuerpo() {
    return `Tu reserva queda ${cuando(this.evento)}. El código de acceso no cambia.`;
  }
}

/**
 * Patrón Factory Method: elige qué notificación crear según el evento. Quien envía no necesita
 * conocer las clases concretas; añadir un aviso nuevo es añadir una subclase y un caso aquí.
 */
export class NotificacionFactory {
  static crear(evento: string, datos: EventoReserva): Notificacion | null {
    switch (evento) {
      case EVENTOS.reservaConfirmada:
        return new ConfirmacionReserva(datos);
      case EVENTOS.reservaCancelada:
        return new CancelacionReserva(datos);
      case EVENTOS.reservaModificada:
        return new CambioReserva(datos);
      default:
        return null;
    }
  }
}

/**
 * Canal de envío. En la demo solo registra (log + tabla `notificacion`): Render gratuito bloquea
 * el SMTP. Para enviar correos de verdad bastaría otro canal (p. ej. un proveedor por API).
 */
export abstract class CanalNotificacion {
  abstract enviar(usuarioId: number, n: Notificacion): Promise<void>;
}

@Injectable()
export class CanalRegistro extends CanalNotificacion {
  private readonly logger = new Logger('Notificaciones');
  constructor(private readonly prisma: PrismaService) {
    super();
  }
  async enviar(usuarioId: number, n: Notificacion) {
    this.logger.log(`[para usuario ${usuarioId}] ${n.asunto()}: ${n.cuerpo()}`);
    await this.prisma.notificacion.create({
      data: { usuarioId, tipo: n.tipo, asunto: n.asunto(), cuerpo: n.cuerpo() },
    });
  }
}

/** Observer: escucha los eventos de reservas y envía el aviso correspondiente. */
@Injectable()
export class NotificacionesListener {
  constructor(private readonly canal: CanalNotificacion) {}

  @OnEvent(EVENTOS.reservaConfirmada, { async: true })
  confirmada(datos: EventoReserva) {
    return this.avisar(EVENTOS.reservaConfirmada, datos);
  }

  @OnEvent(EVENTOS.reservaCancelada, { async: true })
  cancelada(datos: EventoReserva) {
    return this.avisar(EVENTOS.reservaCancelada, datos);
  }

  @OnEvent(EVENTOS.reservaModificada, { async: true })
  modificada(datos: EventoReserva) {
    return this.avisar(EVENTOS.reservaModificada, datos);
  }

  private async avisar(evento: string, datos: EventoReserva) {
    const notificacion = NotificacionFactory.crear(evento, datos);
    if (notificacion) await this.canal.enviar(datos.clienteId, notificacion);
  }
}

@Module({
  providers: [NotificacionesListener, { provide: CanalNotificacion, useClass: CanalRegistro }],
})
export class NotificacionesModule {}
