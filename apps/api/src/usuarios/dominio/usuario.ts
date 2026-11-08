/**
 * Jerarquía de usuarios del diagrama de clases (herencia en tabla única con la columna `rol`):
 *
 *              Usuario (abstracta)
 *        ┌──────────┼──────────────┐
 *     Cliente    GestorSede    Administrador
 */

export type Rol = 'CLIENTE' | 'GESTOR' | 'ADMIN';

export interface FilaUsuario {
  id: number;
  nombre: string;
  email: string;
  passwordHash: string;
  telefono: string | null;
  activo: boolean;
  rol: Rol;
  nif: string | null;
  direccionFacturacion: string | null;
  empresaId: number | null;
  sedeId: number | null;
  empresa?: { razonSocial: string } | null;
}

export abstract class Usuario {
  abstract readonly rol: Rol;

  constructor(protected readonly fila: FilaUsuario) {}

  get id() {
    return this.fila.id;
  }
  get nombre() {
    return this.fila.nombre;
  }
  get email() {
    return this.fila.email;
  }
  get passwordHash() {
    return this.fila.passwordHash;
  }
  get activo() {
    return this.fila.activo;
  }

  /** Qué ve el propio usuario de sí mismo (nunca el hash de la contraseña). */
  perfil() {
    return {
      id: this.id,
      nombre: this.nombre,
      email: this.email,
      telefono: this.fila.telefono,
      rol: this.rol,
      ...this.datosPropios(),
    };
  }

  protected abstract datosPropios(): Record<string, unknown>;

  /** Crea la subclase adecuada según el rol (Factory Method, como EspacioFactory). */
  static desdeFila(fila: FilaUsuario): Usuario {
    switch (fila.rol) {
      case 'CLIENTE':
        return new Cliente(fila);
      case 'GESTOR':
        return new GestorSede(fila);
      case 'ADMIN':
        return new Administrador(fila);
    }
  }
}

/** Cliente: reserva espacios y puede pertenecer a una empresa (tarifa corporativa). */
export class Cliente extends Usuario {
  readonly rol = 'CLIENTE';

  get empresa(): string | null {
    return this.fila.empresa?.razonSocial ?? null;
  }

  protected datosPropios() {
    return {
      nif: this.fila.nif,
      direccionFacturacion: this.fila.direccionFacturacion,
      empresa: this.empresa,
    };
  }
}

/** Gestor de una sede concreta: ve sus reservas, valida accesos y bloquea espacios. */
export class GestorSede extends Usuario {
  readonly rol = 'GESTOR';

  get sedeId(): number | null {
    return this.fila.sedeId;
  }

  protected datosPropios() {
    return { sedeId: this.sedeId };
  }
}

/** Administrador de la red: sedes, planes y reportes. */
export class Administrador extends Usuario {
  readonly rol = 'ADMIN';

  protected datosPropios() {
    return {};
  }
}
