import { Body, Controller, Get, HttpCode, Module, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Publico, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { AuthService } from './auth.service.js';
import { ActualizarPerfilDto, LoginDto, RegistroDto } from './dto/auth.dto.js';
import { PrismaUsuarioRepository, UsuarioRepository } from './usuario.repository.js';
import { UsuariosService } from './usuarios.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly usuarios: UsuariosService,
  ) {}

  // 30 intentos por minuto y dirección: frena a quien pruebe contraseñas sin bloquear a una clase entera.
  @Throttle({ general: { limit: 30, ttl: 60_000 } })
  @Post('login')
  @Publico()
  @HttpCode(200)
  @ApiOperation({ summary: 'Inicia sesión y devuelve un token JWT' })
  login(@Body() datos: LoginDto) {
    return this.auth.login(datos);
  }

  // 20 altas por hora y dirección: frena la creación masiva de cuentas.
  @Throttle({ general: { limit: 20, ttl: 3_600_000 } })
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
    return this.usuarios.perfil(usuario.id);
  }

  @Patch('yo')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Actualiza los datos personales y de facturación (RF-02)' })
  actualizar(@UsuarioActual() usuario: UsuarioToken, @Body() datos: ActualizarPerfilDto) {
    return this.usuarios.actualizarPerfil(usuario.id, datos);
  }
}

/** Módulo de usuarios: Usuario, Cliente, GestorSede, Administrador y la autenticación. */
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    UsuariosService,
    { provide: UsuarioRepository, useClass: PrismaUsuarioRepository },
  ],
  exports: [AuthService, UsuariosService],
})
export class UsuariosModule {}
