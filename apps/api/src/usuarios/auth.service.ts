import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type { UsuarioToken } from '../comun/seguridad/seguridad.js';
import { GestorSede, Usuario } from './dominio/usuario.js';
import type { LoginDto, RegistroDto } from './dto/auth.dto.js';
import { UsuarioRepository } from './usuario.repository.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly jwt: JwtService,
  ) {}

  /** Inicia sesión: comprueba la contraseña con bcrypt y devuelve un JWT (caduca en 8 h). */
  async login({ email, password }: LoginDto) {
    const usuario = await this.usuarios.buscarPorEmail(email);
    const valida = usuario?.activo && (await bcrypt.compare(password, usuario.passwordHash));
    // Mismo mensaje si no existe el email o falla la contraseña: no damos pistas a un atacante.
    if (!usuario || !valida) throw new UnauthorizedException('Email o contraseña incorrectos');
    return this.sesion(usuario);
  }

  /** Alta de cliente (RF-01). */
  async registro(datos: RegistroDto) {
    if (await this.usuarios.buscarPorEmail(datos.email)) {
      throw new ConflictException('Ya hay una cuenta con ese email');
    }
    const usuario = await this.usuarios.crearCliente({
      nombre: datos.nombre,
      email: datos.email,
      telefono: datos.telefono,
      passwordHash: await bcrypt.hash(datos.password, 10),
    });
    return this.sesion(usuario);
  }

  async perfil(id: number) {
    const usuario = await this.usuarios.buscarPorId(id);
    if (!usuario) throw new UnauthorizedException('La cuenta ya no existe');
    return usuario.perfil();
  }

  private async sesion(usuario: Usuario) {
    const carga: UsuarioToken = {
      id: usuario.id,
      nombre: usuario.nombre,
      rol: usuario.rol,
      sedeId: usuario instanceof GestorSede ? usuario.sedeId : null,
    };
    return { token: await this.jwt.signAsync(carga), usuario: usuario.perfil() };
  }
}
