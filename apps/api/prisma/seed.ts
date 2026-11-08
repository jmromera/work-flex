// `npx prisma db seed`: carga los datos de demo a mano (la API también lo hace sola al arrancar).
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { asegurarActividadDemo, sembrarDatosDemo } from '../src/comun/seed/datos-demo.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

if ((await prisma.sede.count()) === 0) {
  await sembrarDatosDemo(prisma);
  console.log('Datos de demo cargados.');
} else {
  console.log('La base ya tiene datos: solo se refresca la actividad de demo.');
}
console.log(`Reservas de demo generadas: ${await asegurarActividadDemo(prisma)}`);
await prisma.$disconnect();
