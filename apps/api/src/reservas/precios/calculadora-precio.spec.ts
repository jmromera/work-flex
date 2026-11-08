import {
  DatosEspacio,
  DespachoPrivado,
  PuestoFlexible,
  SalaReuniones,
} from '../../sedes/dominio/espacio.js';
import { CalculadoraPrecio } from './calculadora-precio.js';

const datos = (precioHora: number): DatosEspacio => ({
  id: 1024,
  sedeId: 3,
  codigo: 'VLC-S02',
  nombre: 'Sala Roble',
  capacidad: 6,
  precioHora,
  estado: 'OPERATIVO',
  imagen: null,
  equipamiento: [],
});
const franja = (horas: number) => {
  const inicio = new Date('2026-10-13T08:00:00Z');
  return { inicio, fin: new Date(inicio.getTime() + horas * 3_600_000) };
};

describe('polimorfismo de calcularPrecio', () => {
  it('puesto flexible: horas × precio/hora', () => {
    const { inicio, fin } = franja(3);
    expect(new PuestoFlexible(datos(6), 'Ventanal').calcularPrecio(inicio, fin)).toBe(18);
  });

  it('sala de reuniones: mínimo 1 hora', () => {
    const { inicio, fin } = franja(0.5);
    expect(new SalaReuniones(datos(25), false).calcularPrecio(inicio, fin)).toBe(25);
  });

  it('despacho privado: a partir de 6 h se cobra la jornada', () => {
    const { inicio, fin } = franja(9);
    expect(new DespachoPrivado(datos(16), 2, 690).calcularPrecio(inicio, fin)).toBe(96);
  });
});

describe('CalculadoraPrecio (Strategy)', () => {
  const calculadora = new CalculadoraPrecio();
  const sala = new SalaReuniones(datos(25), false);

  it('ejemplo del enunciado: espacio 1024, 2 h → 50,00 € con IVA desglosado', () => {
    const p = calculadora.calcular({ espacio: sala, ...franja(2) });
    expect(p.total).toBe(50);
    expect(p.baseImponible).toBe(41.32);
    expect(p.iva).toBe(8.68);
    expect(p.descuento).toBe(0);
  });

  it('aplica el descuento del plan Flex (15 %)', () => {
    const p = calculadora.calcular(
      { espacio: sala, ...franja(2) },
      { plan: { nombre: 'Flex', descuento: 0.15 } },
    );
    expect(p.total).toBe(42.5);
    expect(p.descuento).toBe(7.5);
    expect(p.lineas).toHaveLength(2);
  });

  it('encadena plan y tarifa corporativa (composición de estrategias)', () => {
    const p = calculadora.calcular(
      { espacio: sala, ...franja(2) },
      { plan: { nombre: 'Corporativo', descuento: 0.25 }, empresa: 'Nogal Estudio' },
    );
    // 50 − 25 % = 37,50; el 5 % corporativo son 1,875 € → 1,88 €; total 35,62 €
    expect(p.total).toBe(35.62);
    expect(p.lineas.map((l) => l.importe)).toEqual([50, -12.5, -1.88]);
  });
});
