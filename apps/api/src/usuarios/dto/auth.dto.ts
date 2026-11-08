import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'cliente@workflex.demo' })
  @IsEmail({}, { message: 'El email no es válido' })
  email!: string;

  @ApiProperty({ example: 'Demo1234!' })
  @IsString()
  @MinLength(1, { message: 'Escribe tu contraseña' })
  password!: string;
}

export class RegistroDto {
  @ApiProperty({ example: 'Lucía Pérez' })
  @IsString()
  @MinLength(2, { message: 'Escribe tu nombre' })
  @MaxLength(80)
  nombre!: string;

  @ApiProperty({ example: 'lucia@ejemplo.com' })
  @IsEmail({}, { message: 'El email no es válido' })
  email!: string;

  @ApiProperty({ example: 'MiClave2026!' })
  @IsString()
  @MinLength(8, { message: 'La contraseña necesita al menos 8 caracteres' })
  @Matches(/\d/, { message: 'La contraseña necesita al menos un número' })
  password!: string;

  @ApiPropertyOptional({ example: '+34 600 000 000' })
  @IsOptional()
  @IsString()
  telefono?: string;
}
