import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Matches } from 'class-validator';

const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):(00|30)$/;

export class CrearReservaDto {
  @ApiProperty({ example: 1024 })
  @IsInt()
  espacioId!: number;

  @ApiProperty({ example: '2026-10-13T10:00', description: 'Hora local de la sede' })
  @Matches(FECHA_HORA, { message: 'inicio debe tener el formato AAAA-MM-DDTHH:mm' })
  inicio!: string;

  @ApiProperty({ example: '2026-10-13T12:00' })
  @Matches(FECHA_HORA, { message: 'fin debe tener el formato AAAA-MM-DDTHH:mm' })
  fin!: string;

  @ApiPropertyOptional({
    example: true,
    description:
      'Si la reserva cabe en las horas del plan, usarlas en lugar de pagar (por defecto, sí)',
  })
  @IsOptional()
  @IsBoolean()
  usarHorasPlan?: boolean;
}

export class ModificarReservaDto {
  @ApiProperty({ example: '2026-10-13T12:00' })
  @Matches(FECHA_HORA, { message: 'inicio debe tener el formato AAAA-MM-DDTHH:mm' })
  inicio!: string;

  @ApiProperty({ example: '2026-10-13T14:00' })
  @Matches(FECHA_HORA, { message: 'fin debe tener el formato AAAA-MM-DDTHH:mm' })
  fin!: string;
}

export class ListarReservasQuery {
  @ApiPropertyOptional({ enum: ['PENDIENTE', 'CONFIRMADA', 'EN_CURSO', 'COMPLETADA', 'CANCELADA'] })
  @IsOptional()
  @IsIn(['PENDIENTE', 'CONFIRMADA', 'EN_CURSO', 'COMPLETADA', 'CANCELADA'])
  estado?: 'PENDIENTE' | 'CONFIRMADA' | 'EN_CURSO' | 'COMPLETADA' | 'CANCELADA';
}

export class PresupuestoQuery {
  @ApiProperty({ example: '2026-11-10' })
  @Matches(FECHA, { message: 'fecha debe tener el formato AAAA-MM-DD' })
  fecha!: string;

  @ApiProperty({ example: '10:00' })
  @Matches(HORA, { message: 'desde debe ser una hora en punto o y media' })
  desde!: string;

  @ApiProperty({ example: '12:00' })
  @Matches(HORA, { message: 'hasta debe ser una hora en punto o y media' })
  hasta!: string;
}

export class IdParam {
  @Type(() => Number)
  @IsInt()
  id!: number;
}
