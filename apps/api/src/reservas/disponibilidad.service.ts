import { BadRequestException, Injectable } from '@nestjs/common';
import { fechaEnZona, fechaLocal, horaLocal, sumarDias } from '../comun/fechas.js';
import type { Espacio, TipoEspacio } from '../sedes/dominio/espacio.js';
import type { Sede } from '../sedes/dominio/sede.js';
import type { Intervalo } from '../sedes/sede.repository.js';
import { SedesService } from '../sedes/sedes.service.js';
import { CalculadoraPrecio, PerfilTarifa } from './precios/calculadora-precio.js';
import { ReservaRepository } from './reserva.repository.js';

export interface BusquedaDisponibilidad {
  sedeId: number;
  fecha: string; // YYYY-MM-DD (hora local de la sede)
  desde: string; // HH:mm
  hasta: string; // HH:mm
  tipo?: TipoEspacio;
  capacidad?: number;
}

/**
 * DisponibilidadService del diagrama de secuencia: decide qué espacios están libres en una franja.
 * Un espacio está libre si está operativo, no tiene reservas activas ni bloqueos que se crucen
 * con la franja, y la franja cae dentro del horario de la sede.
 */
@Injectable()
export class DisponibilidadService {
  constructor(
    private readonly sedes: SedesService,
    private readonly reservas: ReservaRepository,
    private readonly calculadora: CalculadoraPrecio,
  ) {}

  /** GET /espacios/disponibilidad: espacios libres con su precio final. */
  async buscarLibres(busqueda: BusquedaDisponibilidad, perfil: PerfilTarifa = {}) {
    const sede = await this.sedes.obtenerSede(busqueda.sedeId);
    const inicio = fechaEnZona(busqueda.fecha, busqueda.desde, sede.zonaHoraria);
    const fin = fechaEnZona(busqueda.fecha, busqueda.hasta, sede.zonaHoraria);
    this.validarFranja(sede, inicio, fin);

    const candidatos = await this.sedes.listarEspacios({
      sedeId: sede.id,
      tipo: busqueda.tipo,
      capacidadMinima: busqueda.capacidad,
    });
    const libres = await this.filtrarLibres(candidatos, inicio, fin);
    return {
      sede: sede.aJson(),
      inicio,
      fin,
      espacios: libres.map((e) => ({
        ...e.aJson(),
        precio: this.calculadora.calcular({ espacio: e, inicio, fin }, perfil),
      })),
    };
  }

  /** ¿Está libre este espacio en esta franja? (primera comprobación del diagrama de secuencia). */
  async estaDisponible(
    espacio: Espacio,
    inicio: Date,
    fin: Date,
    excluirReservaId?: number,
  ): Promise<boolean> {
    return (await this.filtrarLibres([espacio], inicio, fin, excluirReservaId)).length === 1;
  }

  async filtrarLibres(
    espacios: Espacio[],
    inicio: Date,
    fin: Date,
    excluirReservaId?: number,
  ): Promise<Espacio[]> {
    const operativos = espacios.filter((e) => e.estaOperativo());
    const ocupados = await this.ocupacionesEntre(
      operativos.map((e) => e.id),
      inicio,
      fin,
      {
        excluirReservaId,
      },
    );
    const idsOcupados = new Set(ocupados.map((o) => o.espacioId));
    return operativos.filter((e) => !idsOcupados.has(e.id));
  }

  /**
   * Ocupación de una sede en un día, por espacio y en hora local. La usan el selector de franjas
   * y la línea de tiempo de la portada. No expone datos de los clientes.
   */
  async ocupacionDelDia(sedeId: number, fecha: string) {
    const sede = await this.sedes.obtenerSede(sedeId);
    const { apertura, cierre } = sede.horarioDel(fecha);
    const espacios = await this.sedes.listarEspacios({ sedeId });
    const ocupaciones = await this.ocupacionesEntre(
      espacios.map((e) => e.id),
      apertura,
      cierre,
      { paraMostrar: true },
    );
    const zona = sede.zonaHoraria;
    return {
      sede: sede.aJson(),
      fecha,
      apertura: sede.datos.horarioApertura,
      cierre: sede.datos.horarioCierre,
      espacios: espacios.map((e) => ({
        id: e.id,
        codigo: e.codigo,
        nombre: e.nombre,
        tipo: e.tipo,
        estado: e.estado,
        ocupado: ocupaciones
          .filter((o) => o.espacioId === e.id)
          .map((o) => ({
            desde: horaLocal(o.inicio, zona),
            hasta: horaLocal(o.fin, zona),
            motivo: o.motivo,
          })),
      })),
    };
  }

  /**
   * Resumen por sede para la portada: cuántos espacios tienen al menos una hora libre en lo que
   * queda de día. Si la sede ya ha cerrado, se mira el día siguiente.
   */
  async resumenHoy() {
    const ahora = new Date();
    const sedes = await this.sedes.listarSedes();
    return Promise.all(
      sedes.map(async (sede) => {
        let fecha = fechaLocal(ahora, sede.zonaHoraria);
        let { apertura, cierre } = sede.horarioDel(fecha);
        if (ahora.getTime() > cierre.getTime() - 3_600_000) {
          fecha = sumarDias(fecha, 1);
          ({ apertura, cierre } = sede.horarioDel(fecha));
        }
        const desde = ahora > apertura ? ahora : apertura;
        const espacios = (await this.sedes.listarEspacios({ sedeId: sede.id })).filter((e) =>
          e.estaOperativo(),
        );
        const ocupaciones = await this.ocupacionesEntre(
          espacios.map((e) => e.id),
          desde,
          cierre,
        );
        const libres = espacios.filter((e) =>
          tieneHuecoDe(
            ocupaciones.filter((o) => o.espacioId === e.id),
            desde,
            cierre,
            3_600_000,
          ),
        );
        return {
          sedeId: sede.id,
          ciudad: sede.datos.ciudad,
          fecha,
          total: espacios.length,
          libres: libres.length,
        };
      }),
    );
  }

  /**
   * Alternativas cuando la franja está ocupada (409): otros espacios libres del mismo tipo en la
   * sede y, para el mismo espacio, las franjas de igual duración más cercanas que estén libres.
   */
  async alternativas(espacio: Espacio, inicio: Date, fin: Date) {
    const sede = await this.sedes.obtenerSede(espacio.sedeId);
    const mismoTipo = (
      await this.sedes.listarEspacios({ sedeId: sede.id, tipo: espacio.tipo })
    ).filter((e) => e.id !== espacio.id && e.capacidad >= Math.min(espacio.capacidad, 2));
    const espacios = (await this.filtrarLibres(mismoTipo, inicio, fin)).map((e) => e.id);

    const duracion = fin.getTime() - inicio.getTime();
    const franjas: { inicio: Date; fin: Date }[] = [];
    for (const desplazamiento of [1, -1, 2, -2, 3, -3]) {
      const i = new Date(inicio.getTime() + desplazamiento * 3_600_000);
      const f = new Date(i.getTime() + duracion);
      if (i.getTime() <= Date.now() || !sede.abiertaDurante(i, f)) continue;
      if (await this.estaDisponible(espacio, i, f)) franjas.push({ inicio: i, fin: f });
      if (franjas.length === 2) break;
    }
    const zona = sede.zonaHoraria;
    return {
      alternativas: espacios,
      franjasCercanas: franjas.map((x) => ({
        desde: horaLocal(x.inicio, zona),
        hasta: horaLocal(x.fin, zona),
      })),
    };
  }

  /** Precio y disponibilidad de una franja concreta (desglose en vivo del detalle del espacio). */
  async presupuesto(
    espacioId: number,
    fecha: string,
    desde: string,
    hasta: string,
    perfil: PerfilTarifa = {},
  ) {
    const espacio = await this.sedes.obtenerEspacio(espacioId);
    const sede = await this.sedes.obtenerSede(espacio.sedeId);
    const inicio = fechaEnZona(fecha, desde, sede.zonaHoraria);
    const fin = fechaEnZona(fecha, hasta, sede.zonaHoraria);
    this.validarFranja(sede, inicio, fin);
    return {
      disponible: await this.estaDisponible(espacio, inicio, fin),
      precio: this.calculadora.calcular({ espacio, inicio, fin }, perfil),
    };
  }

  private async ocupacionesEntre(
    espacioIds: number[],
    desde: Date,
    hasta: Date,
    {
      paraMostrar = false,
      excluirReservaId,
    }: { paraMostrar?: boolean; excluirReservaId?: number } = {},
  ) {
    if (espacioIds.length === 0) return [];
    const conMotivo = paraMostrar;
    const [reservas, bloqueos] = await Promise.all([
      this.reservas.buscarSolapadas(espacioIds, desde, hasta, {
        incluirCompletadas: paraMostrar,
        excluirId: excluirReservaId,
      }),
      this.sedes.bloqueosEntre(espacioIds, desde, hasta),
    ]);
    const marcar = (lista: Intervalo[], motivo: 'reserva' | 'bloqueo') =>
      lista.map((o) => ({ ...o, motivo: conMotivo ? motivo : undefined }));
    return [...marcar(reservas, 'reserva'), ...marcar(bloqueos, 'bloqueo')].sort(
      (a, b) => a.inicio.getTime() - b.inicio.getTime(),
    );
  }

  /** Reglas de una franja válida: fin posterior al inicio, en el futuro y dentro del horario. */
  validarFranja(sede: Sede, inicio: Date, fin: Date) {
    if (!(fin > inicio))
      throw new BadRequestException('La hora de fin debe ser posterior a la de inicio');
    if (inicio.getTime() < Date.now()) {
      throw new BadRequestException('Esa franja ya ha empezado: elige una hora posterior');
    }
    if (!sede.abiertaDurante(inicio, fin)) {
      throw new BadRequestException(
        `La sede abre de ${sede.datos.horarioApertura} a ${sede.datos.horarioCierre}`,
      );
    }
  }
}

/** ¿Queda algún hueco libre de al menos `minimo` ms entre las ocupaciones (ordenadas)? */
function tieneHuecoDe(ocupaciones: Intervalo[], desde: Date, hasta: Date, minimo: number): boolean {
  let cursor = desde.getTime();
  for (const o of ocupaciones) {
    if (o.inicio.getTime() - cursor >= minimo) return true;
    cursor = Math.max(cursor, o.fin.getTime());
  }
  return hasta.getTime() - cursor >= minimo;
}
