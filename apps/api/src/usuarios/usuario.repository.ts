import { Injectable } from '@nestjs/common';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import { Usuario } from './dominio/usuario.js';

export interface NuevoCliente {
  nombre: string;
  email: string;
  passwordHash: string;
  telefono?: string;
}

/** Patrón Repository del agregado Usuario. */
export abstract class UsuarioRepository {
  abstract buscarPorEmail(email: string): Promise<Usuario | null>;
  abstract buscarPorId(id: number): Promise<Usuario | null>;
  abstract crearCliente(datos: NuevoCliente): Promise<Usuario>;
}

@Injectable()
export class PrismaUsuarioRepository extends UsuarioRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async buscarPorEmail(email: string) {
    const fila = await this.prisma.usuario.findUnique({
      where: { email: email.toLowerCase() },
      include: { empresa: true },
    });
    return fila ? Usuario.desdeFila(fila) : null;
  }

  async buscarPorId(id: number) {
    const fila = await this.prisma.usuario.findUnique({
      where: { id },
      include: { empresa: true },
    });
    return fila ? Usuario.desdeFila(fila) : null;
  }

  async crearCliente(datos: NuevoCliente) {
    const fila = await this.prisma.usuario.create({
      data: { ...datos, email: datos.email.toLowerCase(), rol: 'CLIENTE' },
      include: { empresa: true },
    });
    return Usuario.desdeFila(fila);
  }
}
