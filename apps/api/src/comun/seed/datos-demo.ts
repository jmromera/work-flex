import bcrypt from 'bcryptjs';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { EstadoReserva, Rol, TipoEspacio } from '../../generated/prisma/enums.js';
import { fechaEnZona, fechaLocal, sumarDias } from '../fechas.js';

/**
 * Datos de demo de WorkFlex. Se cargan solos al arrancar si la base está vacía
 * (también en producción), así que recrear la base gratuita de Render no requiere pasos manuales.
 */

export const PASSWORD_DEMO = 'Demo1234!';
/** Días hacia atrás con actividad de demo (para que los reportes tengan historia). */
const DIAS_HISTORIAL = 30;
const ZONA = 'Europe/Madrid';

type EspacioSemilla = {
  codigo: string;
  nombre: string;
  tipo: TipoEspacio;
  capacidad: number;
  precioHora: number;
  zona?: string;
  numPuestos?: number;
  precioMensual?: number;
  tieneVideoconferencia?: boolean;
  equipamiento: string[];
};

const EQUIPAMIENTO = [
  { nombre: 'Proyector', descripcion: 'Proyector Full HD con conexión HDMI y USB-C' },
  { nombre: 'Pizarra', descripcion: 'Pizarra blanca con rotuladores' },
  { nombre: 'Pantalla', descripcion: 'Pantalla externa de 27 pulgadas' },
  { nombre: 'Videoconferencia', descripcion: 'Cámara, micrófono de techo y pantalla de 65"' },
];

/** Plantilla de espacios de una sede: 4 puestos, 2 despachos y 2 salas. Precios con IVA incluido. */
function espaciosDeSede(prefijo: string): EspacioSemilla[] {
  return [
    {
      codigo: `${prefijo}-P01`,
      nombre: 'Puesto Ventanal 1',
      tipo: 'PUESTO',
      capacidad: 1,
      precioHora: 6,
      zona: 'Ventanal',
      equipamiento: ['Pantalla'],
    },
    {
      codigo: `${prefijo}-P02`,
      nombre: 'Puesto Ventanal 2',
      tipo: 'PUESTO',
      capacidad: 1,
      precioHora: 6,
      zona: 'Ventanal',
      equipamiento: ['Pantalla'],
    },
    {
      codigo: `${prefijo}-P03`,
      nombre: 'Puesto Biblioteca 1',
      tipo: 'PUESTO',
      capacidad: 1,
      precioHora: 5,
      zona: 'Biblioteca',
      equipamiento: [],
    },
    {
      codigo: `${prefijo}-P04`,
      nombre: 'Puesto Biblioteca 2',
      tipo: 'PUESTO',
      capacidad: 1,
      precioHora: 5,
      zona: 'Biblioteca',
      equipamiento: [],
    },
    {
      codigo: `${prefijo}-D01`,
      nombre: 'Despacho Latón',
      tipo: 'DESPACHO',
      capacidad: 2,
      precioHora: 16,
      numPuestos: 2,
      precioMensual: 690,
      equipamiento: ['Pantalla', 'Pizarra'],
    },
    {
      codigo: `${prefijo}-D02`,
      nombre: 'Despacho Cuero',
      tipo: 'DESPACHO',
      capacidad: 4,
      precioHora: 26,
      numPuestos: 4,
      precioMensual: 1190,
      equipamiento: ['Pantalla', 'Pizarra'],
    },
    {
      codigo: `${prefijo}-S01`,
      nombre: 'Sala Nogal',
      tipo: 'SALA',
      capacidad: 12,
      precioHora: 40,
      tieneVideoconferencia: true,
      equipamiento: ['Proyector', 'Pizarra', 'Videoconferencia'],
    },
    {
      codigo: `${prefijo}-S02`,
      nombre: 'Sala Roble',
      tipo: 'SALA',
      capacidad: 6,
      precioHora: 25,
      tieneVideoconferencia: false,
      equipamiento: ['Pantalla', 'Pizarra'],
    },
  ];
}

const SEDES = [
  {
    nombre: 'WorkFlex Madrid · Chamberí',
    ciudad: 'Madrid',
    direccion: 'Calle de Fernández de la Hoz 42, 28010 Madrid',
    descripcion: 'Antiguo taller de ebanistería con techos altos y vigas de madera vista.',
    imagen: '/media/sedes/madrid.webp',
    prefijo: 'MAD',
  },
  {
    nombre: 'WorkFlex Barcelona · Gràcia',
    ciudad: 'Barcelona',
    direccion: 'Carrer de Verdi 18, 08012 Barcelona',
    descripcion: 'Casa modernista con patio interior, suelos hidráulicos y mucha luz.',
    imagen: '/media/sedes/barcelona.webp',
    prefijo: 'BCN',
  },
  {
    nombre: 'WorkFlex Valencia · Ruzafa',
    ciudad: 'Valencia',
    direccion: 'Carrer de Cadis 7, 46006 Valencia',
    descripcion: 'Planta baja luminosa a dos calles del mercado, con terraza y plantas.',
    imagen: '/media/sedes/valencia.webp',
    prefijo: 'VLC',
  },
];

const PLANES = [
  {
    nombre: 'Por horas',
    descripcion: 'Pagas solo las horas que reservas, sin compromiso.',
    precioMensual: 0,
    horasIncluidas: 0,
    descuentoReservas: 0,
    accesoTodasSedes: false,
  },
  {
    nombre: 'Flex',
    descripcion: '20 horas al mes y 15 % de descuento en todas las sedes.',
    precioMensual: 119,
    horasIncluidas: 20,
    descuentoReservas: 0.15,
    accesoTodasSedes: true,
  },
  {
    nombre: 'Corporativo',
    descripcion: 'Para equipos: 60 horas al mes, 25 % de descuento y facturación a la empresa.',
    precioMensual: 349,
    horasIncluidas: 60,
    descuentoReservas: 0.25,
    accesoTodasSedes: true,
  },
];

/** Generador pseudoaleatorio con semilla: los mismos datos cada vez para el mismo día. */
function aleatorio(semilla: number) {
  let s = semilla % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function codigoAcceso(): string {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = 'WF-';
  for (let i = 0; i < 8; i++) c += letras[Math.floor(Math.random() * letras.length)];
  return c;
}

/** Carga el catálogo y los usuarios de demo. Supone la base vacía. */
export async function sembrarDatosDemo(prisma: PrismaClient): Promise<void> {
  const hash = await bcrypt.hash(PASSWORD_DEMO, 10);

  const equipos = new Map<string, number>();
  for (const e of EQUIPAMIENTO) {
    const creado = await prisma.equipamiento.create({ data: e });
    equipos.set(e.nombre, creado.id);
  }

  const sedes: { id: number; ciudad: string }[] = [];
  for (const { prefijo, ...datos } of SEDES) {
    const sede = await prisma.sede.create({
      data: { ...datos, horarioApertura: '08:00', horarioCierre: '20:00', zonaHoraria: ZONA },
    });
    sedes.push(sede);
    for (const { equipamiento, ...espacio } of espaciosDeSede(prefijo)) {
      await prisma.espacio.create({
        data: {
          ...espacio,
          sedeId: sede.id,
          imagen: `/media/espacios/${espacio.tipo.toLowerCase()}.webp`,
          equipamiento: {
            create: equipamiento.map((nombre) => ({ equipamientoId: equipos.get(nombre)! })),
          },
        },
      });
    }
  }

  const planes = new Map<string, number>();
  for (const p of PLANES) {
    planes.set(p.nombre, (await prisma.planMembresia.create({ data: p })).id);
  }

  const empresa = await prisma.empresa.create({
    data: { cif: 'B12345678', razonSocial: 'Nogal Estudio Creativo S.L.' },
  });
  const madrid = sedes.find((s) => s.ciudad === 'Madrid')!;

  await prisma.usuario.create({
    data: {
      nombre: 'Ana Directora',
      email: 'admin@workflex.demo',
      passwordHash: hash,
      rol: Rol.ADMIN,
    },
  });
  await prisma.usuario.create({
    data: {
      nombre: 'Marcos Gestor',
      email: 'gestor.madrid@workflex.demo',
      passwordHash: hash,
      rol: Rol.GESTOR,
      sedeId: madrid.id,
      telefono: '+34 600 111 222',
    },
  });

  const hoy = fechaLocal(new Date(), ZONA);
  const inicioMes = fechaEnZona(hoy.slice(0, 8) + '01', '00:00', ZONA);
  const finMes = fechaEnZona(
    sumarDias(hoy.slice(0, 8) + '01', 31).slice(0, 8) + '01',
    '00:00',
    ZONA,
  );

  await prisma.usuario.create({
    data: {
      nombre: 'Lucía Cliente',
      email: 'cliente@workflex.demo',
      passwordHash: hash,
      telefono: '+34 600 333 444',
      nif: '12345678Z',
      direccionFacturacion: 'Calle Mayor 1, 28013 Madrid',
      membresias: {
        create: {
          planId: planes.get('Flex')!,
          fechaInicio: inicioMes,
          fechaFin: finMes,
          horasConsumidas: 6,
        },
      },
    },
  });
  await prisma.usuario.create({
    data: {
      nombre: 'Javier Empleado',
      email: 'empleado@empresa.demo',
      passwordHash: hash,
      empresaId: empresa.id,
      nif: '87654321X',
      direccionFacturacion:
        'Nogal Estudio Creativo S.L. · Paseo de la Castellana 100, 28046 Madrid',
      membresias: {
        create: {
          planId: planes.get('Corporativo')!,
          fechaInicio: inicioMes,
          fechaFin: finMes,
          horasConsumidas: 14,
        },
      },
    },
  });

  // Clientes "de relleno" que generan la ocupación que se ve en la portada y los paneles.
  for (const [nombre, email] of [
    ['Carmen Ruiz', 'carmen.ruiz@ejemplo.demo'],
    ['Pablo Ortega', 'pablo.ortega@ejemplo.demo'],
    ['Irene Soler', 'irene.soler@ejemplo.demo'],
    ['Diego Navarro', 'diego.navarro@ejemplo.demo'],
  ]) {
    await prisma.usuario.create({ data: { nombre, email, passwordHash: hash } });
  }
}

/**
 * Asegura que hay reservas de demo de los últimos 30 días y los 6 próximos (los reportes
 * necesitan historial). Es idempotente:
 * solo rellena los días que aún no tienen actividad. Se llama al arrancar y cada noche,
 * para que la demo no se quede "vacía" con el paso de las semanas.
 */
export async function asegurarActividadDemo(prisma: PrismaClient): Promise<number> {
  const relleno = await prisma.usuario.findMany({
    where: { email: { endsWith: '@ejemplo.demo' } },
    select: { id: true },
  });
  if (relleno.length === 0) return 0;
  const lucia = await prisma.usuario.findUnique({ where: { email: 'cliente@workflex.demo' } });
  const espacios = await prisma.espacio.findMany({ orderBy: { id: 'asc' } });
  const ahora = new Date();
  const hoy = fechaLocal(ahora, ZONA);
  let creadas = 0;

  for (let d = -DIAS_HISTORIAL; d <= 6; d++) {
    const dia = sumarDias(hoy, d);
    const desde = fechaEnZona(dia, '00:00', ZONA);
    const hasta = fechaEnZona(sumarDias(dia, 1), '00:00', ZONA);
    const yaHay = await prisma.reserva.count({
      where: { inicio: { gte: desde, lt: hasta }, clienteId: { in: relleno.map((u) => u.id) } },
    });
    if (yaHay > 0) continue;

    const azar = aleatorio(Number(dia.replaceAll('-', '')));
    for (const espacio of espacios) {
      // Más ocupación en salas y por la mañana; un día con aire, nunca vacío.
      const probabilidad = espacio.tipo === 'SALA' ? 0.4 : espacio.tipo === 'DESPACHO' ? 0.35 : 0.3;
      let hora = 8 + Math.floor(azar() * 2);
      while (hora < 19) {
        const duracion =
          espacio.tipo === 'PUESTO' ? 2 + Math.floor(azar() * 4) : 1 + Math.floor(azar() * 3);
        const fin = Math.min(hora + duracion, 20);
        if (azar() < probabilidad) {
          const inicio = fechaEnZona(dia, `${String(hora).padStart(2, '0')}:00`, ZONA);
          const finFecha = fechaEnZona(dia, `${String(fin).padStart(2, '0')}:00`, ZONA);
          const estado =
            finFecha <= ahora
              ? EstadoReserva.COMPLETADA
              : inicio <= ahora
                ? EstadoReserva.EN_CURSO
                : EstadoReserva.CONFIRMADA;
          const clienteId = relleno[Math.floor(azar() * relleno.length)].id;
          const nueva = await prisma.reserva.create({
            data: {
              clienteId,
              espacioId: espacio.id,
              inicio,
              fin: finFecha,
              estado,
              importe: Number(espacio.precioHora) * (fin - hora),
              codigoAcceso: codigoAcceso(),
            },
          });
          // Casi todos los que reservan acaban viniendo: su entrada queda registrada (panel y reportes).
          if (inicio <= ahora && azar() < 0.88) {
            await prisma.registroAcceso.create({
              data: {
                clienteId,
                sedeId: espacio.sedeId,
                reservaId: nueva.id,
                metodo: azar() < 0.8 ? 'QR' : 'RECEPCION',
                entrada: new Date(inicio.getTime() + Math.floor(azar() * 12) * 60_000),
              },
            });
          }
          creadas++;
        }
        hora = fin + Math.floor(azar() * 2);
      }
    }
  }

  // La clienta de demo siempre tiene una próxima reserva con QR para enseñarla en Inicio.
  if (lucia) {
    const proxima = await prisma.reserva.findFirst({
      where: { clienteId: lucia.id, estado: EstadoReserva.CONFIRMADA, inicio: { gt: ahora } },
    });
    if (!proxima) {
      const manana = sumarDias(hoy, 1);
      const sala = espacios.find((e) => e.codigo === 'MAD-S02')!;
      // Busca la primera franja libre de 2 h mañana en la Sala Roble de Madrid.
      for (let h = 9; h <= 17; h++) {
        const i = fechaEnZona(manana, `${String(h).padStart(2, '0')}:00`, ZONA);
        const f = fechaEnZona(manana, `${String(h + 2).padStart(2, '0')}:00`, ZONA);
        try {
          await prisma.reserva.create({
            data: {
              clienteId: lucia.id,
              espacioId: sala.id,
              inicio: i,
              fin: f,
              estado: EstadoReserva.CONFIRMADA,
              importe: Number(sala.precioHora) * 2 * 0.85,
              codigoAcceso: codigoAcceso(),
            },
          });
          creadas++;
          break;
        } catch {
          // Franja ocupada (la restricción de exclusión lo impide): probamos la siguiente hora.
        }
      }
    }
  }
  return creadas;
}
