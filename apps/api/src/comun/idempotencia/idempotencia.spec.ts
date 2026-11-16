import { huellaCuerpo } from './idempotencia.js';

describe('huellaCuerpo (Idempotency-Key)', () => {
  it('el mismo JSON con las claves en otro orden da la misma huella', () => {
    const a = { espacioId: 1024, inicio: '2026-11-16T10:00', fin: '2026-11-16T12:00' };
    const b = { fin: '2026-11-16T12:00', espacioId: 1024, inicio: '2026-11-16T10:00' };
    expect(huellaCuerpo(a)).toBe(huellaCuerpo(b));
  });

  it('otro cuerpo da otra huella', () => {
    expect(huellaCuerpo({ reservaId: 1 })).not.toBe(huellaCuerpo({ reservaId: 2 }));
  });

  it('sin cuerpo equivale a un objeto vacío', () => {
    expect(huellaCuerpo(undefined)).toBe(huellaCuerpo({}));
  });
});
