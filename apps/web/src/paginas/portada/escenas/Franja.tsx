import { Armchair, DoorClosed, Presentation } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useOcupacion } from '../../../api/hooks';
import type { OcupacionDia, TipoEspacio } from '../../../api/tipos';
import {
  ahoraEnMadrid,
  aHora,
  aMinutos,
  APERTURA,
  CIERRE,
  franjaPorDefecto,
} from '../../../utilidades/fechas';
import { ScrollTrigger, useGSAP, usePrefiereMovimiento } from '../movimiento';
import css from './Franja.module.css';

const SEDE_DEMO = 1; // Madrid · Chamberí
const INICIO = APERTURA * 60;
const FIN = CIERRE * 60;

/** El mismo plano a cuatro horas del día; la luz se funde según la hora. */
const LUCES = [
  { minuto: 8 * 60, imagen: 'hora-08' },
  { minuto: 13 * 60, imagen: 'hora-13' },
  { minuto: 18 * 60, imagen: 'hora-18' },
  { minuto: 20 * 60, imagen: 'hora-20' },
];

const ICONO: Record<TipoEspacio, typeof Armchair> = {
  PUESTO: Armchair,
  DESPACHO: DoorClosed,
  SALA: Presentation,
};

/**
 * Escena 2, "la franja horaria". El scroll hace avanzar el reloj de 8:00 a 20:00: cambia la luz
 * y el plano de la sede de Madrid muestra qué espacios están libres u ocupados a esa hora,
 * con las reservas reales de hoy. Se entiende sin leer: se reserva por franjas y nunca hay
 * dos personas en el mismo sitio a la vez.
 */
export function Franja() {
  const raiz = useRef<HTMLElement>(null);
  const movimiento = usePrefiereMovimiento();
  const [minutos, setMinutos] = useState(10 * 60);
  const fecha = useMemo(() => franjaPorDefecto().fecha, []);
  const hoy = ahoraEnMadrid();
  const esHoy = fecha === hoy.fecha;
  const ocupacion = useOcupacion(SEDE_DEMO, fecha);

  // Con movimiento: el progreso del scroll por la sección mueve el reloj (en pasos de 15 min).
  useGSAP(
    () => {
      if (!movimiento) return;
      ScrollTrigger.create({
        trigger: raiz.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          const m = INICIO + Math.round((progress * (FIN - INICIO)) / 15) * 15;
          setMinutos((anterior) => (anterior === m ? anterior : m));
        },
      });
    },
    { scope: raiz, dependencies: [movimiento] },
  );

  const espacios = ocupacion.data ? estadoA(ocupacion.data, minutos) : null;
  const libres = espacios?.filter((e) => e.estado === 'libre').length ?? 0;
  const posicion = (m: number) => ((m - INICIO) / (FIN - INICIO)) * 100;

  return (
    <section
      ref={raiz}
      className={`${css.franja} ${movimiento ? css.conScroll : ''}`}
      aria-labelledby="titulo-franja"
    >
      <div className={css.escenario}>
        {LUCES.map((luz, i) => (
          <picture
            key={luz.imagen}
            className={css.luz}
            style={{ opacity: opacidad(i, minutos), zIndex: i }}
          >
            <source media="(max-width: 767px)" srcSet={`/media/portada/${luz.imagen}-movil.webp`} />
            <img src={`/media/portada/${luz.imagen}.webp`} alt="" loading="lazy" />
          </picture>
        ))}

        <div className={css.panel}>
          <div className={css.texto}>
            <h2 id="titulo-franja" className={css.titulo}>
              Reservas la hora, no el día.
            </h2>
            <p className={css.explicacion}>
              Cada espacio se reserva por franjas de media hora. En cuanto confirmas, ese hueco es
              tuyo y nadie más puede reservarlo.
            </p>
          </div>

          <div className={css.reloj}>
            <span className={css.hora} aria-hidden>
              {aHora(minutos)}
            </span>
            <p className={css.estado}>
              {espacios
                ? `${esHoy ? 'Hoy' : 'Mañana'} a esa hora, en Chamberí: ${libres} de ${espacios.length} espacios libres`
                : 'Cargando la ocupación de Madrid…'}
            </p>
          </div>

          <ul className={css.plano} aria-label={`Espacios de Madrid a las ${aHora(minutos)}`}>
            {(espacios ?? Array.from({ length: 8 }, () => null)).map((e, i) =>
              e ? (
                <li key={e.id} className={css[e.estado]}>
                  <EspacioIcono tipo={e.tipo} />
                  <span className={css.nombre}>{e.nombre}</span>
                  <span className={css.detalle}>{e.texto}</span>
                </li>
              ) : (
                <li key={i} className={css.cargando} aria-hidden />
              ),
            )}
          </ul>

          <div className={css.regla}>
            {movimiento ? (
              <div className={css.pista} aria-hidden>
                <span className={css.marcador} style={{ left: `${posicion(minutos)}%` }} />
              </div>
            ) : (
              <label className={css.deslizador}>
                <span>Hora del día</span>
                <input
                  type="range"
                  min={INICIO}
                  max={FIN}
                  step={30}
                  value={minutos}
                  onChange={(e) => setMinutos(Number(e.target.value))}
                  aria-valuetext={aHora(minutos)}
                />
              </label>
            )}
            {esHoy && hoy.minutos > INICIO && hoy.minutos < FIN && (
              <span className={css.ahora} style={{ left: `${posicion(hoy.minutos)}%` }}>
                ahora
              </span>
            )}
            {movimiento && (
              <ol className={css.horas} aria-hidden>
                {Array.from({ length: CIERRE - APERTURA + 1 }, (_, i) => APERTURA + i).map((h) => (
                  <li key={h} style={{ left: `${posicion(h * 60)}%` }}>
                    {h % 2 === 0 ? h : ''}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function EspacioIcono({ tipo }: { tipo: TipoEspacio }) {
  const Icono = ICONO[tipo];
  return <Icono size={18} strokeWidth={1.6} aria-hidden />;
}

/** Fundido entre dos luces vecinas: la de abajo opaca y la siguiente encima con la opacidad del avance. */
function opacidad(indice: number, minutos: number): number {
  const i = Math.max(
    0,
    LUCES.findLastIndex((l) => l.minuto <= minutos),
  );
  if (indice < i) return 0;
  if (indice === i) return 1;
  if (indice === i + 1) {
    const t = (minutos - LUCES[i].minuto) / (LUCES[i + 1].minuto - LUCES[i].minuto);
    return Math.min(1, Math.max(0, t));
  }
  return 0;
}

type EstadoEspacio = {
  id: number;
  nombre: string;
  tipo: TipoEspacio;
  estado: 'libre' | 'ocupado' | 'cerrado';
  texto: string;
};

/** Estado de cada espacio a una hora concreta, a partir de las franjas ocupadas del día. */
function estadoA(dia: OcupacionDia, minutos: number): EstadoEspacio[] {
  return dia.espacios.map((e) => {
    if (e.estado !== 'OPERATIVO') {
      return {
        id: e.id,
        nombre: e.nombre,
        tipo: e.tipo,
        estado: 'cerrado',
        texto: 'En mantenimiento',
      };
    }
    const ahora = e.ocupado.find(
      (o) => aMinutos(o.desde) <= minutos && minutos < aMinutos(o.hasta),
    );
    if (ahora) {
      return {
        id: e.id,
        nombre: e.nombre,
        tipo: e.tipo,
        estado: 'ocupado',
        texto: `Ocupado hasta las ${ahora.hasta}`,
      };
    }
    const siguiente = e.ocupado.find((o) => aMinutos(o.desde) > minutos);
    return {
      id: e.id,
      nombre: e.nombre,
      tipo: e.tipo,
      estado: 'libre',
      texto: siguiente ? `Libre hasta las ${siguiente.desde}` : 'Libre hasta el cierre',
    };
  });
}
