import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { firmar } from './firma.js';
import {
  CABECERA_FIRMA,
  type DatosCobro,
  type IntencionPago,
  type NotificacionPasarela,
  PasarelaPago,
} from './pasarela-pago.js';

interface IntencionSimulada extends DatosCobro {
  referencia: string;
  estado: 'PENDIENTE' | 'COMPLETADO' | 'FALLIDO' | 'REEMBOLSADO';
  creada: Date;
}

/**
 * Adapter de una pasarela de pago simulada. Se comporta como una externa:
 * - crea una "intención de pago" y devuelve la URL de su página de pago;
 * - cuando el cliente pulsa "Pagar" o "Simular rechazo", avisa a WorkFlex por webhook,
 *   con el cuerpo firmado con HMAC, igual que harían Stripe o Redsys.
 * Guarda sus intenciones en memoria: es "otro sistema", no comparte nuestra base de datos.
 */
@Injectable()
export class PasarelaSimuladaAdapter extends PasarelaPago {
  private readonly logger = new Logger('PasarelaSimulada');
  private readonly intenciones = new Map<string, IntencionSimulada>();

  constructor(private readonly config: ConfigService) {
    super();
  }

  async crearIntencion(datos: DatosCobro): Promise<IntencionPago> {
    const referencia = `SIM-${randomBytes(6).toString('hex').toUpperCase()}`;
    this.intenciones.set(referencia, {
      ...datos,
      referencia,
      estado: 'PENDIENTE',
      creada: new Date(),
    });
    return { referencia, urlPago: `/pasarela/${referencia}` };
  }

  async reembolsar(referencia: string, importe: number): Promise<boolean> {
    const intencion = this.intenciones.get(referencia);
    if (intencion) intencion.estado = 'REEMBOLSADO';
    this.logger.log(`Reembolso de ${importe.toFixed(2)} € (${referencia})`);
    return true; // en la simulación el reembolso siempre se acepta
  }

  /** Lo que enseña la página de la pasarela (sin datos de tarjeta, claro). */
  consultar(referencia: string) {
    const i = this.intenciones.get(referencia);
    if (!i) throw new NotFoundException('Este pago ya no existe o ha caducado');
    return {
      referencia,
      importe: i.importe,
      concepto: i.concepto,
      estado: i.estado,
      comercio: 'WorkFlex',
    };
  }

  /** El cliente ha pulsado "Pagar" o "Simular rechazo": la pasarela llama al webhook de WorkFlex. */
  async resolver(referencia: string, aceptar: boolean) {
    const intencion = this.intenciones.get(referencia);
    if (!intencion) throw new NotFoundException('Este pago ya no existe o ha caducado');
    if (intencion.estado !== 'PENDIENTE') return { estado: intencion.estado };

    intencion.estado = aceptar ? 'COMPLETADO' : 'FALLIDO';
    const notificacion: NotificacionPasarela = {
      referencia,
      resultado: intencion.estado,
      importe: intencion.importe,
      fecha: new Date().toISOString(),
    };
    const cuerpo = JSON.stringify(notificacion);
    const secreto = this.config.getOrThrow<string>('WEBHOOK_SECRET');
    const puerto = this.config.get<string>('PORT') ?? '3000';

    // Llamada HTTP real al webhook (a nosotros mismos, como lo haría la pasarela externa).
    const respuesta = await fetch(`http://127.0.0.1:${puerto}/api/v1/pagos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CABECERA_FIRMA]: firmar(cuerpo, secreto) },
      body: cuerpo,
    });
    if (!respuesta.ok) this.logger.warn(`El webhook respondió ${respuesta.status}`);
    return { estado: intencion.estado };
  }
}
