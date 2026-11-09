import { describe, expect, it } from 'vitest';
import { ultimoCorte } from './seed.service.js';

describe('ultimoCorte: cuándo toca restaurar la demo (4:00, hora de Madrid)', () => {
  it('después de las 4:00, el corte es hoy a las 4:00', () => {
    // 10:30 en Madrid (invierno, UTC+1) → corte hoy a las 3:00 UTC
    expect(ultimoCorte(new Date('2026-12-10T09:30:00Z')).toISOString()).toBe(
      '2026-12-10T03:00:00.000Z',
    );
  });

  it('antes de las 4:00, el corte es ayer a las 4:00', () => {
    // 2:00 en Madrid → todavía vale la restauración de ayer
    expect(ultimoCorte(new Date('2026-12-10T01:00:00Z')).toISOString()).toBe(
      '2026-12-09T03:00:00.000Z',
    );
  });

  it('respeta el cambio de año', () => {
    expect(ultimoCorte(new Date('2027-01-01T00:30:00Z')).toISOString()).toBe(
      '2026-12-31T03:00:00.000Z',
    );
  });
});
