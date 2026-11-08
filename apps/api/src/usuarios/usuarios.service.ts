import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import { Cliente, Usuario } from './dominio/usuario.js';

export interface DatosPerfil {
  nombre?: string;
  telefono?: string | null;
  nif?: string | null;
  direccionFacturacion?: string | null;
}

/** Perfil del usuario (RF-02). Es lo que el módulo de usuarios ofrece a los demás módulos. */
@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  async perfil(id: number) {
    return (await this.obtener(id)).perfil();
  }

  async actualizarPerfil(id: number, datos: DatosPerfil) {
    await this.prisma.usuario.update({ where: { id }, data: datos });
    return this.perfil(id);
  }

  /** Empresa del cliente (para la tarifa corporativa), o null. */
  async empresaDe(id: number): Promise<string | null> {
    const usuario = await this.obtener(id);
    return usuario instanceof Cliente ? usuario.empresa : null;
  }

  private async obtener(id: number): Promise<Usuario> {
    const fila = await this.prisma.usuario.findUnique({
      where: { id },
      include: { empresa: true },
    });
    if (!fila) throw new NotFoundException('Usuario no encontrado');
    return Usuario.desdeFila(fila);
  }
}
