import { evaluarAcceso, type DatosAcceso } from './regla-acceso.js';

const ahora = new Date('2026-11-10T09:00:00Z');
const reserva = (cambios: Partial<DatosAcceso> = {}): DatosAcceso => ({
  estado: 'CONFIRMADA',
  inicio: new Date('2026-11-10T09:10:00Z'),
  fin: new Date('2026-11-10T11:00:00Z'),
  sedeId: 1,
  ...cambios,
});

describe('evaluarAcceso (QR válido solo durante su franja)', () => {
  it('vale desde 15 minutos antes del inicio', () => {
    expect(evaluarAcceso(reserva(), 1, ahora)).toEqual({ valido: true });
  });

  it('demasiado pronto', () => {
    const r = reserva({ inicio: new Date('2026-11-10T10:00:00Z') });
    expect(evaluarAcceso(r, 1, ahora)).toMatchObject({ valido: false, motivo: 'DEMASIADO_PRONTO' });
  });

  it('franja terminada', () => {
    const r = reserva({
      fin: new Date('2026-11-10T08:30:00Z'),
      inicio: new Date('2026-11-10T07:00:00Z'),
    });
    expect(evaluarAcceso(r, 1, ahora)).toMatchObject({ motivo: 'TERMINADA' });
  });

  it('no pagada, cancelada o de otra sede', () => {
    expect(evaluarAcceso(reserva({ estado: 'PENDIENTE' }), 1, ahora)).toMatchObject({
      motivo: 'NO_PAGADA',
    });
    expect(evaluarAcceso(reserva({ estado: 'CANCELADA' }), 1, ahora)).toMatchObject({
      motivo: 'CANCELADA',
    });
    expect(evaluarAcceso(reserva(), 2, ahora)).toMatchObject({ motivo: 'OTRA_SEDE' });
  });

  it('el administrador valida en cualquier sede; un código inexistente no vale', () => {
    expect(evaluarAcceso(reserva({ sedeId: 3 }), null, ahora)).toEqual({ valido: true });
    expect(evaluarAcceso(null, 1, ahora)).toMatchObject({ motivo: 'NO_EXISTE' });
  });
});
