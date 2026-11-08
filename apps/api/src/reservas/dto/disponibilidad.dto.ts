import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches, Min } from 'class-validator';

const HORA = /^([01]\d|2[0-3]):(00|30)$/;

export class DisponibilidadQuery {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  sedeId!: number;

  @ApiProperty({ example: '2026-11-10', description: 'Fecha local de la sede' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'fecha debe tener el formato AAAA-MM-DD' })
  fecha!: string;

  @ApiProperty({ example: '10:00', description: 'Hora de inicio (en punto o y media)' })
  @Matches(HORA, { message: 'desde debe ser una hora en punto o y media (HH:mm)' })
  desde!: string;

  @ApiProperty({ example: '12:00' })
  @Matches(HORA, { message: 'hasta debe ser una hora en punto o y media (HH:mm)' })
  hasta!: string;

  @ApiPropertyOptional({ enum: ['PUESTO', 'DESPACHO', 'SALA'] })
  @IsOptional()
  @IsIn(['PUESTO', 'DESPACHO', 'SALA'])
  tipo?: 'PUESTO' | 'DESPACHO' | 'SALA';

  @ApiPropertyOptional({ example: 4, description: 'Capacidad mínima' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  capacidad?: number;
}

export class OcupacionQuery {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  sedeId!: number;

  @ApiProperty({ example: '2026-11-10' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'fecha debe tener el formato AAAA-MM-DD' })
  fecha!: string;
}
