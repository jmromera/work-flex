import { Body, Controller, HttpCode, Injectable, Module, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import { Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { ReservasModule } from '../reservas/reservas.module.js';
import { ReservasService } from '../reservas/reservas.service.js';
import { evaluarAcceso } from './regla-acceso.js';

class ValidarAccesoDto {
  /** Acepta el código suelto (WF-XXXXXXXX) o la URL completa que lleva el QR. */
  @IsString()
  @Matches(/WF-[A-Z2-9]{8}/i, { message: 'El código tiene la forma WF-XXXXXXXX' })
  codigo!: string;

  @IsOptional()
  @IsIn(['QR', 'RECEPCION'])
  metodo?: 'QR' | 'RECEPCION';
}

/** Validación de accesos (RF-09, RF-10): el gestor escanea el QR y se registra la entrada. */
@Injectable()
export class AccesosService {
  constructor(
    private readonly reservas: ReservasService,
    private readonly prisma: PrismaService,
    private readonly eventos: EventEmitter2,
  ) {}

  async validar(usuario: UsuarioToken, entrada: string, metodo: 'QR' | 'RECEPCION' = 'QR') {
    const codigo = entrada.toUpperCase().match(/WF-[A-Z2-9]{8}/)![0];
    const reserva = await this.reservas.porCodigo(codigo);
    const sedeDelGestor = usuario.rol === 'ADMIN' ? null : usuario.sedeId;
    const resultado = evaluarAcceso(
      reserva && {
        estado: reserva.estado,
        inicio: reserva.inicio,
        fin: reserva.fin,
        sedeId: reserva.sede.id,
      },
      sedeDelGestor,
    );
    const datos = reserva && {
      reservaId: reserva.id,
      cliente: reserva.cliente.nombre,
      espacio: reserva.espacio.nombre,
      sede: reserva.sede.nombre,
      inicio: reserva.inicio,
      fin: reserva.fin,
    };
    if (!resultado.valido) return { ...resultado, codigo, reserva: datos };

    // Registro de la entrada (una sola vez por reserva; si vuelve a pasar, se informa).
    const previa = await this.prisma.registroAcceso.findFirst({
      where: { reservaId: reserva!.id },
    });
    const registro =
      previa ??
      (await this.prisma.registroAcceso.create({
        data: {
          clienteId: reserva!.cliente.id,
          sedeId: reserva!.sede.id,
          reservaId: reserva!.id,
          metodo,
        },
      }));
    await this.reservas.registrarEntrada(reserva!.id);
    if (!previa) {
      this.eventos.emit('acceso.registrado', {
        registroId: registro.id,
        reservaId: reserva!.id,
        gestorId: usuario.id,
      });
    }
    return {
      valido: true as const,
      codigo,
      reserva: datos,
      entrada: registro.entrada,
      yaHabiaEntrado: !!previa,
    };
  }
}

@ApiTags('accesos')
@ApiBearerAuth()
@Roles('GESTOR', 'ADMIN')
@Controller('accesos')
export class AccesosController {
  constructor(private readonly accesos: AccesosService) {}

  // 60 validaciones por minuto (un mostrador con cola).
  @Throttle({ general: { limit: 60, ttl: 60_000 } })
  @Post('validar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Valida un código QR y registra la entrada (solo durante su franja)' })
  validar(@UsuarioActual() u: UsuarioToken, @Body() datos: ValidarAccesoDto) {
    return this.accesos.validar(u, datos.codigo, datos.metodo);
  }
}

/** Módulo de accesos: RegistroAcceso y QR. */
@Module({
  imports: [ReservasModule],
  controllers: [AccesosController],
  providers: [AccesosService],
})
export class AccesosModule {}
