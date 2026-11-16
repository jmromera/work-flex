/**
 * Pruebas de integración de la regla estrella (RNF-02): nunca dos reservas activas solapadas.
 * Se levanta un PostgreSQL 16 real con Testcontainers, se aplican las migraciones (incluida la
 * restricción de exclusión) y se lanzan peticiones HTTP reales contra la API.
 */
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import request from 'supertest';
import type { App } from 'supertest/types.js';

const RAIZ_API = join(import.meta.dirname, '..');

let contenedor: StartedPostgreSqlContainer;
let app: INestApplication<App>;
let token: string;
let tokenLucia: string;

/** Una fecha a 30 días vista: lejos de las reservas de demo que genera el seed (próximos 7 días). */
function dia(desplazamiento = 30) {
  const d = new Date(Date.now() + desplazamiento * 86_400_000);
  return d.toISOString().slice(0, 10);
}

beforeAll(async () => {
  contenedor = await new PostgreSqlContainer('postgres:16-alpine').start();
  process.env.DATABASE_URL = contenedor.getConnectionUri();
  execSync('npx prisma migrate deploy', { cwd: RAIZ_API, env: process.env, stdio: 'ignore' });

  // Se importa después de fijar DATABASE_URL para que Nest se conecte al contenedor.
  const { AppModule } = await import('../src/app.module.js');
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication({ rawBody: true });
  app.setGlobalPrefix('api/v1', { exclude: ['api/health'] });
  const { ValidationPipe } = await import('@nestjs/common');
  const { FiltroErrores } = await import('../src/comun/errores/filtro-errores.js');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new FiltroErrores());
  await app.init(); // carga los datos de demo (base vacía)

  // Cliente nuevo, sin plan: paga la tarifa sin descuentos (como el ejemplo del enunciado).
  const alta = await request(app.getHttpServer())
    .post('/api/v1/auth/registro')
    .send({ nombre: 'Cliente de prueba', email: 'prueba@e2e.demo', password: 'Prueba2026' });
  token = alta.body.token;
  const lucia = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email: 'cliente@workflex.demo', password: 'Demo1234!' });
  tokenLucia = lucia.body.token;
}, 180_000);

afterAll(async () => {
  await app?.close();
  await contenedor?.stop();
});

const reservar = (espacioId: number, fecha: string, desde: string, hasta: string) =>
  request(app.getHttpServer())
    .post('/api/v1/reservas')
    .set('Authorization', `Bearer ${token}`)
    .send({ espacioId, inicio: `${fecha}T${desde}`, fin: `${fecha}T${hasta}` });

describe('POST /api/v1/reservas', () => {
  it('ejemplo del enunciado: espacio 1024, 2 h → 201 PENDIENTE con importe 50', async () => {
    const res = await reservar(1024, dia(30), '10:00', '12:00');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'PENDIENTE', importe: 50 });
  });

  it('la misma franja otra vez → 409 "Franja ocupada" con alternativas', async () => {
    const res = await reservar(1024, dia(30), '11:00', '13:00');
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Franja ocupada');
    expect(Array.isArray(res.body.alternativas)).toBe(true);
    expect(res.body.alternativas).toContain(1023); // la otra sala de Valencia
  });

  it('franjas contiguas sí se pueden reservar (intervalos [inicio, fin))', async () => {
    const res = await reservar(1024, dia(30), '12:00', '13:00');
    expect(res.status).toBe(201);
  });

  it('dos peticiones simultáneas a la misma franja: solo una gana', async () => {
    const [a, b] = await Promise.all([
      reservar(1001, dia(31), '09:00', '11:00'),
      reservar(1001, dia(31), '09:00', '11:00'),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  }, 30_000);

  it('diez peticiones simultáneas que se pisan: exactamente una reserva creada', async () => {
    // Todas duran 2 h y empiezan entre las 09:00 y las 10:30, así que todas comparten 10:30–11:00:
    // se solapan entre sí dos a dos y solo una puede ganar. (09:00–11:00 y 11:00–13:00 NO se solapan.)
    const horas = [
      '09:00',
      '09:30',
      '10:00',
      '09:00',
      '10:30',
      '09:30',
      '10:00',
      '09:00',
      '10:30',
      '10:00',
    ];
    const respuestas = await Promise.all(
      horas.map((h) => {
        const [hh, mm] = h.split(':').map(Number);
        const fin = `${String(hh + 2).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        return reservar(1002, dia(32), h, fin);
      }),
    );
    const estados = respuestas.map((r) => r.status).sort();
    // Exactamente una gana (201) y el resto recibe 409 con alternativas; nunca un 500.
    expect(estados, JSON.stringify(respuestas.map((r) => r.body))).toEqual([
      201,
      ...Array(9).fill(409),
    ]);
  }, 30_000);

  it('flujo 5b: con plan Flex y horas disponibles, se confirma sin pago', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/reservas')
      .set('Authorization', `Bearer ${tokenLucia}`)
      .send({ espacioId: 1013, inicio: `${dia(34)}T10:00`, fin: `${dia(34)}T12:00` });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'CONFIRMADA', importe: 0, horasPlan: 2 });
  });

  it('con plan Flex pero pagando: 15 % de descuento (1024, 2 h → 42,50)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/reservas')
      .set('Authorization', `Bearer ${tokenLucia}`)
      .send({
        espacioId: 1024,
        inicio: `${dia(35)}T10:00`,
        fin: `${dia(35)}T12:00`,
        usarHorasPlan: false,
      });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'PENDIENTE', importe: 42.5 });
  });

  it('sin sesión → 401', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/reservas')
      .send({ espacioId: 1024, inicio: `${dia(33)}T10:00`, fin: `${dia(33)}T12:00` });
    expect(res.status).toBe(401);
  });
});

/**
 * Idempotencia (apartado 7.3 del trabajo): si el usuario pulsa dos veces o la red reenvía la
 * petición con la misma Idempotency-Key, no aparecen dos reservas ni dos pagos.
 */
describe('Idempotency-Key en POST /reservas y POST /pagos', () => {
  const conClave = (
    clave: string,
    espacioId: number,
    fecha: string,
    desde: string,
    hasta: string,
  ) => reservar(espacioId, fecha, desde, hasta).set('Idempotency-Key', clave);

  it('la misma clave dos veces → la misma reserva, sin crear otra', async () => {
    const primera = await conClave('reserva-dos-clics-1', 1003, dia(40), '10:00', '12:00');
    const segunda = await conClave('reserva-dos-clics-1', 1003, dia(40), '10:00', '12:00');
    expect(primera.status).toBe(201);
    expect(segunda.status).toBe(201);
    expect(segunda.body).toEqual(primera.body);
    expect(segunda.headers['idempotent-replayed']).toBe('true');
    expect(primera.headers['idempotent-replayed']).toBeUndefined();
  });

  it('la misma clave con otros datos → 422', async () => {
    const res = await conClave('reserva-dos-clics-1', 1003, dia(40), '14:00', '15:00');
    expect(res.status).toBe(422);
  });

  it('cinco reenvíos simultáneos con la misma clave → una sola reserva', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () =>
        conClave('reenvio-simultaneo-1', 1004, dia(41), '09:00', '10:00'),
      ),
    );
    // Solo la primera se ejecuta; las demás reciben la misma respuesta o un 409 «en curso»,
    // nunca un «Franja ocupada» (no han llegado a intentar reservar).
    const ids = new Set(respuestas.filter((r) => r.status === 201).map((r) => r.body.id));
    expect(ids.size).toBe(1);
    for (const r of respuestas.filter((r) => r.status !== 201)) {
      expect(r.status).toBe(409);
      expect(r.body.error).toMatch(/en curso/);
    }
  }, 30_000);

  it('si la petición falla, la clave se libera y se puede reintentar', async () => {
    // 1003 ya está reservado de 10:00 a 12:00 ese día: 409 «Franja ocupada».
    const ocupada = await conClave('reintento-tras-fallo', 1003, dia(40), '11:00', '12:00');
    expect(ocupada.status).toBe(409);
    expect(ocupada.body.error).toBe('Franja ocupada');
    const otraHora = await conClave('reintento-tras-fallo', 1003, dia(40), '16:00', '17:00');
    expect(otraHora.status).toBe(201);
  });

  it('una clave con formato no válido → 400', async () => {
    const res = await conClave('corta', 1004, dia(42), '09:00', '10:00');
    expect(res.status).toBe(400);
  });

  it('POST /pagos con la misma clave dos veces → un solo pago', async () => {
    const reserva = await reservar(1005, dia(43), '10:00', '11:00');
    expect(reserva.status).toBe(201);
    const pagar = (clave: string) =>
      request(app.getHttpServer())
        .post('/api/v1/pagos')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', clave)
        .send({ reservaId: reserva.body.id });
    const primero = await pagar('pago-dos-clics-1');
    const segundo = await pagar('pago-dos-clics-1');
    expect(primero.status).toBe(201);
    expect(segundo.status).toBe(201);
    expect(segundo.body.pagoId).toBe(primero.body.pagoId);
    expect(segundo.body.referencia).toBe(primero.body.referencia);
  });
});
