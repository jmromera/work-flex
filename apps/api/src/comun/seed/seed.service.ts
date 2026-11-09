import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { fechaEnZona, fechaLocal, horaLocal, sumarDias } from '../fechas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { asegurarActividadDemo, sembrarDatosDemo } from './datos-demo.js';

const ZONA = 'Europe/Madrid';
/** Hora a partir de la cual toca restaurar la demo de cada día (hora de Madrid). */
const HORA_RESTAURACION = '04:00';

/**
 * Datos de la demo.
 * - Al arrancar con la base vacía, carga los datos de demo.
 * - Si DEMO_RESTAURAR_CADA_DIA=true (en Render), la demo vuelve **cada día** a su estado inicial:
 *   se borra todo y se vuelve a sembrar con fechas relativas a hoy. Así, la abra quien la abra y el
 *   día que sea, ve reservas recientes y próximas, las cuentas de prueba están intactas y nada de lo
 *   que haya hecho otra persona (bloqueos, cancelaciones, cuentas nuevas) se queda para siempre.
 *   Como el servidor gratuito se duerme, no basta con una tarea a las 4:00: se comprueba al
 *   arrancar (despertar) y cada media hora si la última restauración es anterior a las 4:00 de hoy.
 * - Sin esa variable (en local), solo se añaden cada noche reservas de ejemplo para los próximos días.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);
  private restaurando = false;

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    if (process.env.SEED_AL_ARRANCAR === 'false') return;
    if ((await this.prisma.sede.count()) === 0) {
      this.logger.log('Base de datos vacía: cargando datos de demo...');
      await sembrarDatosDemo(this.prisma);
      await this.marcarRestaurada();
    } else {
      await this.restaurarSiToca();
    }
    await this.refrescarActividad();
  }

  @Cron('0 */30 * * * *', { timeZone: ZONA })
  async restaurarSiToca() {
    if (process.env.DEMO_RESTAURAR_CADA_DIA !== 'true' || this.restaurando) return;
    const estado = await this.prisma.estadoDemo.findUnique({ where: { id: 1 } });
    if (estado && estado.restauradaEn >= ultimoCorte()) return;
    await this.restaurar();
  }

  /** Borra todos los datos (no el esquema ni el historial de migraciones) y vuelve a sembrar la demo. */
  async restaurar() {
    this.restaurando = true;
    const inicio = Date.now();
    try {
      const tablas = await this.prisma.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
      const lista = tablas.map((t) => `"${t.tablename}"`).join(', ');
      await this.prisma.$executeRawUnsafe(`TRUNCATE ${lista} RESTART IDENTITY CASCADE`);
      await sembrarDatosDemo(this.prisma);
      await this.marcarRestaurada();
      this.logger.log(`Demo restaurada a su estado inicial en ${Date.now() - inicio} ms`);
    } finally {
      this.restaurando = false;
    }
  }

  @Cron('0 5 0 * * *', { timeZone: ZONA })
  async refrescarActividad() {
    const creadas = await asegurarActividadDemo(this.prisma);
    if (creadas > 0) this.logger.log(`Actividad de demo: ${creadas} reservas generadas`);
  }

  private async marcarRestaurada() {
    const ahora = new Date();
    await this.prisma.estadoDemo.upsert({
      where: { id: 1 },
      create: { id: 1, restauradaEn: ahora },
      update: { restauradaEn: ahora },
    });
  }
}

/** Las 4:00 (Madrid) más recientes que ya han pasado: si la última restauración es anterior, toca otra. */
export function ultimoCorte(ahora = new Date()): Date {
  const hoy = fechaLocal(ahora, ZONA);
  const dia = horaLocal(ahora, ZONA) >= HORA_RESTAURACION ? hoy : sumarDias(hoy, -1);
  return fechaEnZona(dia, HORA_RESTAURACION, ZONA);
}
