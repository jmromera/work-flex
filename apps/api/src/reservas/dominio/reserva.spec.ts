import { Reserva, type DatosReserva } from './reserva.js';
import { politicaPara, ReembolsoCompleto, SinReembolso } from './politica-cancelacion.js';

const HORA = 3_600_000;
const ahora = new Date('2026-11-10T09:00:00Z');

function reserva(cambios: Partial<DatosReserva> = {}) {
  return new Reserva({
    id: 1,
    clienteId: 1,
    espacioId: 1024,
    inicio: new Date(ahora.getTime() + 48 * HORA),
    fin: new Date(ahora.getTime() + 50 * HORA),
    estado: 'PENDIENTE',
    importe: 50,
    horasPlan: 0,
    codigoAcceso: null,
    expiraEn: new Date(ahora.getTime() + 10 * 60_000),
    creadaEn: ahora,
    ...cambios,
  });
}

describe('Reserva: patrón State', () => {
  it('PENDIENTE → CONFIRMADA al pagar, y obtiene código de acceso', () => {
    const r = reserva();
    r.confirmar();
    expect(r.nombreEstado).toBe('CONFIRMADA');
    expect(r.codigoAcceso).toMatch(/^WF-[A-Z2-9]{8}$/);
  });

  it('CONFIRMADA → EN_CURSO → COMPLETADA', () => {
    const r = reserva({ estado: 'CONFIRMADA' });
    r.iniciar();
    expect(r.nombreEstado).toBe('EN_CURSO');
    r.completar();
    expect(r.nombreEstado).toBe('COMPLETADA');
  });

  it('no se cancela una reserva COMPLETADA', () => {
    expect(() => reserva({ estado: 'COMPLETADA' }).cancelar(ahora)).toThrow(
      'Una reserva completada no se puede cancelar',
    );
  });

  it('no se cancela una reserva CONFIRMADA que ya ha empezado', () => {
    const r = reserva({ estado: 'CONFIRMADA', inicio: new Date(ahora.getTime() - HORA) });
    expect(() => r.cancelar(ahora)).toThrow();
  });

  it('no se confirma dos veces', () => {
    expect(() => reserva({ estado: 'CONFIRMADA' }).confirmar()).toThrow();
  });

  it('una PENDIENTE caduca a los 10 minutos y libera el espacio', () => {
    const r = reserva();
    expect(r.estaCaducada(ahora)).toBe(false);
    const despues = new Date(ahora.getTime() + 11 * 60_000);
    expect(r.estaCaducada(despues)).toBe(true);
    r.caducar();
    expect(r.nombreEstado).toBe('CANCELADA');
    expect(r.ocupaEspacio).toBe(false);
  });

  it('seSolapaCon usa intervalos [inicio, fin): las franjas contiguas no se solapan', () => {
    const r = reserva();
    expect(r.seSolapaCon(r.fin, new Date(r.fin.getTime() + HORA))).toBe(false);
    expect(r.seSolapaCon(new Date(r.inicio.getTime() + HORA), r.fin)).toBe(true);
  });
});

describe('PoliticaCancelacion: patrón Strategy', () => {
  it('más de 24 h antes: reembolso completo', () => {
    const p = politicaPara(reserva(), ahora);
    expect(p).toBeInstanceOf(ReembolsoCompleto);
    expect(p.fraccionReembolso()).toBe(1);
  });

  it('menos de 24 h antes: sin reembolso', () => {
    const r = reserva({ inicio: new Date(ahora.getTime() + 5 * HORA) });
    const p = politicaPara(r, ahora);
    expect(p).toBeInstanceOf(SinReembolso);
    expect(p.fraccionReembolso()).toBe(0);
  });
});
