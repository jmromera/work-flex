import { BadRequestException, Injectable } from '@nestjs/common';
import { fechaEnZona, fechaLocal, horaLocal, sumarDias } from '../comun/fechas.js';
import { PrismaService } from '../comun/prisma/prisma.service.js';
import { SedesService } from '../sedes/sedes.service.js';

const ZONA = 'Europe/Madrid';
const APERTURA = 8;
const CIERRE = 20;
const HORAS_DIA = CIERRE - APERTURA;
/** Reservas que cuentan como ocupación (las canceladas no). */
const OCUPAN = ['PENDIENTE', 'CONFIRMADA', 'EN_CURSO', 'COMPLETADA'] as const;
const MS_HORA = 3_600_000;

const redondear = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const pct = (parte: number, total: number) => (total > 0 ? redondear((parte / total) * 100) : 0);

interface FilaReserva {
  id: number;
  inicio: Date;
  fin: Date;
  estado: string;
  importe: number;
  espacioId: number;
  tipo: string;
  sedeId: number;
}

/**
 * Módulo de reportes (RF-16): solo lee. Como en el diagrama de arquitectura, consulta la base de
 * datos directamente con sus propias consultas de lectura y no modifica nada.
 */
@Injectable()
export class ReportesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sedes: SedesService,
  ) {}

  /** Panel de sede del gestor (pantalla 9): indicadores de un día, ocupación por hora y agenda. */
  async panelSede(sedeId: number, fecha: string) {
    const sede = await this.sedes.obtenerSede(sedeId);
    const { apertura, cierre } = sede.horarioDel(fecha);
    const espacios = await this.sedes.listarEspacios({ sedeId });
    const operativos = espacios.filter((e) => e.estaOperativo());
    const [reservas, entradas, bloqueos] = await Promise.all([
      this.prisma.reserva.findMany({
        where: {
          espacio: { sedeId },
          estado: { in: [...OCUPAN] },
          inicio: { lt: cierre },
          fin: { gt: apertura },
        },
        include: {
          cliente: { select: { nombre: true } },
          espacio: { select: { nombre: true, tipo: true } },
          accesos: { select: { entrada: true }, take: 1 },
        },
        orderBy: { inicio: 'asc' },
      }),
      this.prisma.registroAcceso.count({
        where: { sedeId, entrada: { gte: apertura, lt: cierre } },
      }),
      this.sedes.bloqueosDesde(
        espacios.map((e) => e.id),
        apertura,
      ),
    ]);

    const horasReservadas = reservas.reduce(
      (s, r) => s + recorte(r.inicio, r.fin, apertura, cierre),
      0,
    );
    const capacidad = operativos.length * HORAS_DIA;
    const ahora = new Date();

    // Ocupación por franja horaria: espacios ocupados (reserva o bloqueo) en cada hora del día.
    const porHora = Array.from({ length: HORAS_DIA }, (_, i) => {
      const desde = new Date(apertura.getTime() + i * MS_HORA);
      const hasta = new Date(desde.getTime() + MS_HORA);
      const ocupados = new Set(
        [...reservas, ...bloqueos]
          .filter((x) => x.inicio < hasta && x.fin > desde)
          .map((x) => x.espacioId),
      );
      return {
        hora: horaLocal(desde, ZONA),
        ocupados: ocupados.size,
        total: operativos.length,
        ocupacion: pct(ocupados.size, operativos.length),
      };
    });

    return {
      sede: sede.aJson(),
      fecha,
      indicadores: {
        ocupacion: pct(horasReservadas, capacidad),
        reservas: reservas.length,
        entradas,
        ingresos: redondear(
          reservas.reduce((s, r) => s + Number(r.importe), 0),
          2,
        ),
      },
      porHora,
      agenda: reservas
        .filter((r) => r.fin > ahora)
        .map((r) => ({
          id: r.id,
          cliente: r.cliente.nombre,
          espacio: r.espacio.nombre,
          tipo: r.espacio.tipo,
          desde: horaLocal(r.inicio, ZONA),
          hasta: horaLocal(r.fin, ZONA),
          estado: r.estado,
          codigoAcceso: r.codigoAcceso,
          haEntrado: r.accesos.length > 0,
        })),
      espacios: espacios.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        tipo: e.tipo,
        estado: e.estado,
        ocupadoAhora: reservas.some(
          (r) => r.espacioId === e.id && r.inicio <= ahora && r.fin > ahora,
        ),
        bloqueos: bloqueos
          .filter((b) => b.espacioId === e.id)
          .map((b) => ({ id: b.id, motivo: b.motivo, desde: b.inicio, hasta: b.fin })),
      })),
    };
  }

  /**
   * Reporte de ocupación e ingresos (pantalla 11) entre dos fechas, opcionalmente de una sede:
   * por sede, por tipo de espacio, por franja horaria y por día.
   */
  async ocupacion(desde: string, hasta: string, sedeId?: number) {
    const dias = diasEntre(desde, hasta);
    if (dias.length === 0)
      throw new BadRequestException('La fecha final tiene que ser igual o posterior a la inicial');
    if (dias.length > 92) throw new BadRequestException('El rango máximo es de tres meses');

    const sedes = (await this.sedes.listarSedes()).filter((s) => !sedeId || s.id === sedeId);
    const espacios = (await this.sedes.listarEspacios({ sedeId })).filter((e) => e.estaOperativo());
    const inicio = fechaEnZona(desde, '00:00', ZONA);
    const fin = fechaEnZona(sumarDias(hasta, 1), '00:00', ZONA);

    const filas: FilaReserva[] = (
      await this.prisma.reserva.findMany({
        where: {
          estado: { in: [...OCUPAN] },
          inicio: { lt: fin },
          fin: { gt: inicio },
          espacio: sedeId ? { sedeId } : undefined,
        },
        select: {
          id: true,
          inicio: true,
          fin: true,
          estado: true,
          importe: true,
          espacioId: true,
          espacio: { select: { tipo: true, sedeId: true } },
        },
      })
    ).map((r) => ({
      ...r,
      importe: Number(r.importe),
      tipo: r.espacio.tipo,
      sedeId: r.espacio.sedeId,
    }));

    const horasDe = (lista: FilaReserva[]) =>
      lista.reduce((s, r) => s + (r.fin.getTime() - r.inicio.getTime()) / MS_HORA, 0);
    const ingresosDe = (lista: FilaReserva[]) =>
      redondear(
        lista.reduce((s, r) => s + r.importe, 0),
        2,
      );
    const resumen = (lista: FilaReserva[], numEspacios: number) => {
      const horas = horasDe(lista);
      return {
        reservas: lista.length,
        horas: redondear(horas),
        ocupacion: pct(horas, numEspacios * HORAS_DIA * dias.length),
        ingresos: ingresosDe(lista),
      };
    };

    const porSede = sedes.map((s) => ({
      sedeId: s.id,
      sede: s.datos.ciudad,
      ...resumen(
        filas.filter((r) => r.sedeId === s.id),
        espacios.filter((e) => e.sedeId === s.id).length,
      ),
    }));

    const porTipo = (['PUESTO', 'DESPACHO', 'SALA'] as const).map((tipo) => ({
      tipo,
      ...resumen(
        filas.filter((r) => r.tipo === tipo),
        espacios.filter((e) => e.tipo === tipo).length,
      ),
    }));

    // Por franja: en cada hora del día, qué fracción de "espacio-hora" estuvo ocupada en el periodo.
    const porFranja = Array.from({ length: HORAS_DIA }, (_, i) => {
      const h = APERTURA + i;
      let ocupado = 0;
      for (const dia of dias) {
        const a = fechaEnZona(dia, `${String(h).padStart(2, '0')}:00`, ZONA);
        const b = new Date(a.getTime() + MS_HORA);
        for (const r of filas) ocupado += recorte(r.inicio, r.fin, a, b);
      }
      return {
        hora: `${String(h).padStart(2, '0')}:00`,
        ocupacion: pct(ocupado, espacios.length * dias.length),
      };
    });

    const porDia = dias.map((dia) => {
      const lista = filas.filter((r) => fechaLocal(r.inicio, ZONA) === dia);
      const horas = horasDe(lista);
      return {
        fecha: dia,
        ocupacion: pct(horas, espacios.length * HORAS_DIA),
        ingresos: ingresosDe(lista),
        reservas: lista.length,
      };
    });

    return {
      desde,
      hasta,
      sedeId: sedeId ?? null,
      totales: resumen(filas, espacios.length),
      porSede,
      porTipo,
      porFranja,
      porDia,
    };
  }

  /** El mismo reporte en CSV (se abre en Excel: separador ";" y BOM para los acentos). */
  async ocupacionCsv(desde: string, hasta: string, sedeId?: number) {
    const r = await this.ocupacion(desde, hasta, sedeId);
    const euros = (n: number) => n.toFixed(2).replace('.', ',');
    const lineas = [
      'dimension;clave;reservas;horas;ocupacion_pct;ingresos_eur',
      ...r.porSede.map(
        (x) => `sede;${x.sede};${x.reservas};${x.horas};${x.ocupacion};${euros(x.ingresos)}`,
      ),
      ...r.porTipo.map(
        (x) => `tipo;${x.tipo};${x.reservas};${x.horas};${x.ocupacion};${euros(x.ingresos)}`,
      ),
      ...r.porFranja.map((x) => `franja;${x.hora};;;${x.ocupacion};`),
      ...r.porDia.map((x) => `dia;${x.fecha};${x.reservas};;${x.ocupacion};${euros(x.ingresos)}`),
    ];
    return '﻿' + lineas.join('\r\n') + '\r\n';
  }
}

/** Horas de [inicio, fin) que caen dentro de [a, b). */
function recorte(inicio: Date, fin: Date, a: Date, b: Date): number {
  const ms = Math.min(fin.getTime(), b.getTime()) - Math.max(inicio.getTime(), a.getTime());
  return ms > 0 ? ms / MS_HORA : 0;
}

function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let d = desde; d <= hasta && dias.length <= 93; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}
