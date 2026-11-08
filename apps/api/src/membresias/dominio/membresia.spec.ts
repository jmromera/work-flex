import { Membresia, type DatosMembresia, sumarMes } from './membresia.js';

const flex = {
  id: 2,
  nombre: 'Flex',
  descripcion: null,
  precioMensual: 119,
  horasIncluidas: 20,
  descuentoReservas: 0.15,
  accesoTodasSedes: true,
};
const ahora = new Date('2026-11-10T10:00:00Z');

function membresia(cambios: Partial<DatosMembresia> = {}) {
  return new Membresia({
    id: 1,
    usuarioId: 3,
    plan: flex,
    fechaInicio: new Date('2026-11-01T00:00:00Z'),
    fechaFin: new Date('2026-12-01T00:00:00Z'),
    estado: 'ACTIVA',
    horasConsumidas: 6,
    ...cambios,
  });
}

describe('Membresia', () => {
  it('vigente si está activa y dentro de su periodo', () => {
    expect(membresia().estaVigente(ahora)).toBe(true);
    expect(membresia({ estado: 'PENDIENTE' }).estaVigente(ahora)).toBe(false);
    expect(membresia().estaVigente(new Date('2026-12-02T00:00:00Z'))).toBe(false);
  });

  it('horas disponibles = incluidas − consumidas', () => {
    expect(membresia().horasDisponibles()).toBe(14);
  });

  it('flujo 5b: cubre la reserva solo si caben todas sus horas', () => {
    expect(membresia().cubre(2, ahora)).toBe(true);
    expect(membresia({ horasConsumidas: 19 }).cubre(2, ahora)).toBe(false);
  });

  it('renovar: nuevo mes y horas a cero', () => {
    const m = membresia({ horasConsumidas: 20 });
    m.renovar();
    expect(m.horasDisponibles()).toBe(20);
    expect(m.fechaFin.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('activar una pendiente: empieza ahora y dura un mes', () => {
    const m = membresia({ estado: 'PENDIENTE' });
    m.activar(ahora);
    expect(m.estado).toBe('ACTIVA');
    expect(m.fechaFin.toISOString()).toBe('2026-12-10T10:00:00.000Z');
  });

  it('sumarMes respeta los meses cortos', () => {
    expect(sumarMes(new Date('2027-01-31T09:00:00Z')).toISOString()).toBe(
      '2027-02-28T09:00:00.000Z',
    );
  });
});
