import { fechaEnZona, fechaLocal, horaLocal, interpretarFechaHora } from './fechas.js';

// Las horas de la API son "de pared" en la zona de la sede: esto tiene que ser exacto.
describe('fechas con zona horaria', () => {
  it('interpreta una hora de Madrid en invierno (UTC+1)', () => {
    expect(fechaEnZona('2027-01-10', '10:00', 'Europe/Madrid').toISOString()).toBe(
      '2027-01-10T09:00:00.000Z',
    );
  });

  it('interpreta una hora de Madrid en verano (UTC+2)', () => {
    expect(interpretarFechaHora('2026-10-13T10:00', 'Europe/Madrid').toISOString()).toBe(
      '2026-10-13T08:00:00.000Z',
    );
  });

  it('respeta las fechas que ya traen zona', () => {
    expect(interpretarFechaHora('2026-10-13T10:00Z', 'Europe/Madrid').toISOString()).toBe(
      '2026-10-13T10:00:00.000Z',
    );
  });

  it('acierta el día del cambio de hora (25/10/2026)', () => {
    expect(fechaEnZona('2026-10-25', '12:00', 'Europe/Madrid').toISOString()).toBe(
      '2026-10-25T11:00:00.000Z',
    );
  });

  it('formatea fecha y hora locales', () => {
    const instante = new Date('2026-12-31T23:30:00Z');
    expect(fechaLocal(instante, 'Europe/Madrid')).toBe('2027-01-01');
    expect(horaLocal(instante, 'Europe/Madrid')).toBe('00:30');
  });
});
