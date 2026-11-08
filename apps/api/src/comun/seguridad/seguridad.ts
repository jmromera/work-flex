import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

/** Lo que viaja dentro del JWT y queda disponible en cada petición. */
export interface UsuarioToken {
  id: number;
  nombre: string;
  rol: 'CLIENTE' | 'GESTOR' | 'ADMIN';
  sedeId: number | null;
}

const PUBLICO = 'publico';
const ROLES = 'roles';

/** La ruta no exige sesión (si llega un token válido, igualmente se lee: p. ej. para aplicar descuentos). */
export const Publico = () => SetMetadata(PUBLICO, true);

/** La ruta exige uno de estos roles. */
export const Roles = (...roles: UsuarioToken['rol'][]) => SetMetadata(ROLES, roles);

/** Inyecta en el controlador el usuario que hace la petición (o undefined en rutas públicas sin sesión). */
export const UsuarioActual = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UsuarioToken | undefined =>
    ctx.switchToHttp().getRequest<Request & { usuario?: UsuarioToken }>().usuario,
);

/**
 * Guard global de autenticación y autorización (registrado en AppModule):
 * 1. Lee el JWT de la cabecera Authorization, si lo hay.
 * 2. Si la ruta no es @Publico() y no hay sesión válida → 401.
 * 3. Si la ruta pide @Roles(...) y el usuario no los tiene → 403.
 */
@Injectable()
export class GuardSeguridad implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { usuario?: UsuarioToken }>();
    const objetivos = [ctx.getHandler(), ctx.getClass()];
    const publico = this.reflector.getAllAndOverride<boolean>(PUBLICO, objetivos);
    const roles = this.reflector.getAllAndOverride<UsuarioToken['rol'][]>(ROLES, objetivos);

    const [tipo, token] = req.headers.authorization?.split(' ') ?? [];
    if (tipo === 'Bearer' && token) {
      try {
        req.usuario = await this.jwt.verifyAsync<UsuarioToken>(token);
      } catch {
        if (!publico) throw new UnauthorizedException('La sesión ha caducado: vuelve a entrar');
      }
    }

    if (publico) return true;
    if (!req.usuario) throw new UnauthorizedException('Tienes que iniciar sesión');
    if (roles?.length && !roles.includes(req.usuario.rol)) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    return true;
  }
}
