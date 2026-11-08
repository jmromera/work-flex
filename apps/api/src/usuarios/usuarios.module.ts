import { Body, Controller, Get, HttpCode, Module, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Publico, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { AuthService } from './auth.service.js';
import { LoginDto, RegistroDto } from './dto/auth.dto.js';
import { PrismaUsuarioRepository, UsuarioRepository } from './usuario.repository.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Publico()
  @HttpCode(200)
  @ApiOperation({ summary: 'Inicia sesión y devuelve un token JWT' })
  login(@Body() datos: LoginDto) {
    return this.auth.login(datos);
  }

  @Post('registro')
  @Publico()
  @ApiOperation({ summary: 'Alta de cliente' })
  registro(@Body() datos: RegistroDto) {
    return this.auth.registro(datos);
  }

  @Get('yo')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Perfil del usuario con sesión iniciada' })
  yo(@UsuarioActual() usuario: UsuarioToken) {
    return this.auth.perfil(usuario.id);
  }
}

/** Módulo de usuarios: Usuario, Cliente, GestorSede, Administrador y la autenticación. */
@Module({
  controllers: [AuthController],
  providers: [AuthService, { provide: UsuarioRepository, useClass: PrismaUsuarioRepository }],
  exports: [AuthService],
})
export class UsuariosModule {}
