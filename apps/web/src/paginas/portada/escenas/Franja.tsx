import { Armchair, DoorClosed, Minus, Pause, Play, Plus, Presentation } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
 * Escena 2, "la franja horaria". Un deslizador (o el botón "Ver el día") mueve el reloj de 8:00 a
 * 20:00: cambia la luz y el plano de la sede de Madrid muestra qué espacios están libres u ocupados a
 * esa hora, con las reservas reales de hoy. No secuestra el scroll: la página se baja con normalidad.
 */
export function Franja() {
  const [minutos, setMinutos] = useState(10 * 60);
  const [reproduciendo, setReproduciendo] = useState(false);
  const fecha = useMemo(() => franjaPorDefecto().fecha, []);
  const hoy = ahoraEnMadrid();
  const esHoy = fecha === hoy.fecha;
  const ocupacion = useOcupacion(SEDE_DEMO, fecha);

  // "Ver el día": avanza 15 min cada 250 ms (unos 12 s de 8:00 a 20:00) y se para al cierre.
  useEffect(() => {
    if (!reproduciendo) return;
    const id = setInterval(() => {
      setMinutos((m) => {
        if (m >= FIN) {
          setReproduciendo(false);
          return m;
        }
        return Math.min(FIN, m + 15);
      });
    }, 250);
    return () => clearInterval(id);
  }, [reproduciendo]);

  const mover = (delta: number) => {
    setReproduciendo(false);
    setMinutos((m) => Math.min(FIN, Math.max(INICIO, m + delta)));
  };
  const alternar = () => {
    if (!reproduciendo && minutos >= FIN) setMinutos(INICIO);
    setReproduciendo(!reproduciendo);
  };

  const espacios = ocupacion.data ? estadoA(ocupacion.data, minutos) : null;
  const libres = espacios?.filter((e) => e.estado === 'libre').length ?? 0;
  const posicion = (m: number) => ((m - INICIO) / (FIN - INICIO)) * 100;

  return (
    <section className={css.franja} aria-labelledby="titulo-franja">
      <div className={css.escenario}>
        {LUCES.map((luz, i) => (
          <picture
            key={luz.imagen}
            className={css.luz}
            style={{ opacity: opacidad(i, minutos), zIndex: i }}
          >
            <source media="(max-width: 767px)" srcSet={`/media/portada/${luz.imagen}-movil.webp`} />
            <img
              src={`/media/portada/${luz.imagen}.webp`}
              srcSet={`/media/portada/${luz.imagen}.webp 1920w, /media/portada/${luz.imagen}-2560.webp 2560w`}
              sizes="100vw"
              alt=""
              loading="lazy"
            />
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

          <div className={css.controles}>
            <button
              type="button"
              className={css.reproducir}
              onClick={alternar}
              aria-pressed={reproduciendo}
            >
              {reproduciendo ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              {reproduciendo ? 'Pausar' : 'Ver el día'}
            </button>
            <button
              type="button"
              className={css.paso}
              onClick={() => mover(-30)}
              disabled={minutos <= INICIO}
              aria-label="Media hora antes"
            >
              <Minus size={16} aria-hidden />
            </button>
            <div className={css.regla}>
              <input
                type="range"
                min={INICIO}
                max={FIN}
                step={15}
                value={minutos}
                onChange={(e) => {
                  setReproduciendo(false);
                  setMinutos(Number(e.target.value));
                }}
                aria-label="Hora del día"
                aria-valuetext={aHora(minutos)}
              />
              {esHoy && hoy.minutos > INICIO && hoy.minutos < FIN && (
                <span
                  className={css.ahora}
                  style={{ left: `calc(9px + (100% - 18px) * ${posicion(hoy.minutos) / 100})` }}
                >
                  ahora
                </span>
              )}
              <ol className={css.horas} aria-hidden>
                {Array.from({ length: CIERRE - APERTURA + 1 }, (_, i) => APERTURA + i).map((h) => (
                  <li key={h} style={{ left: `${posicion(h * 60)}%` }}>
                    {h % 2 === 0 ? h : ''}
                  </li>
                ))}
              </ol>
            </div>
            <button
              type="button"
              className={css.paso}
              onClick={() => mover(30)}
              disabled={minutos >= FIN}
              aria-label="Media hora después"
            >
              <Plus size={16} aria-hidden />
            </button>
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
