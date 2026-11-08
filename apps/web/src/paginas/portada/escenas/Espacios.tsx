import { Monitor, PenLine, Projector, Users, Video } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useEspaciosDeSede } from '../../../api/hooks';
import type { Espacio, TipoEspacio } from '../../../api/tipos';
import { formatoEuros, NOMBRE_TIPO, personas } from '../../../utilidades/formato';
import { CONDICIONES, gsap, ScrollTrigger, useGSAP } from '../movimiento';
import css from './Espacios.module.css';

const ESCENAS: { tipo: TipoEspacio; clave: string; frase: string; enlace: string }[] = [
  {
    tipo: 'PUESTO',
    clave: 'puesto',
    frase: 'Un escritorio junto a la ventana para una mañana de concentración.',
    enlace: 'Ver puestos libres',
  },
  {
    tipo: 'SALA',
    clave: 'sala',
    frase: 'Una mesa larga para la reunión que no cabe en una videollamada.',
    enlace: 'Ver salas libres',
  },
  {
    tipo: 'DESPACHO',
    clave: 'despacho',
    frase: 'Una puerta que se cierra cuando el equipo necesita silencio.',
    enlace: 'Ver despachos libres',
  },
];

const ICONO_EQUIPO: Record<string, typeof Monitor> = {
  Proyector: Projector,
  Pizarra: PenLine,
  Pantalla: Monitor,
  Videoconferencia: Video,
};

/**
 * Escena 3, "tres espacios". En escritorio, cada espacio tiene su recorrido de cámara controlado
 * por el scroll (vídeo codificado con todos los fotogramas clave para que avance sin tirones).
 * Los datos de la tarjeta (capacidad, equipamiento, precio) son los de la sede de Madrid.
 */
export function Espacios() {
  const espacios = useEspaciosDeSede(1);
  return (
    <section aria-labelledby="titulo-espacios" className={css.espacios}>
      <h2 id="titulo-espacios" className={css.titulo}>
        Tres maneras de trabajar
      </h2>
      {ESCENAS.map((escena, i) => (
        <EscenaEspacio
          key={escena.tipo}
          {...escena}
          lado={i % 2 === 0 ? 'izquierda' : 'derecha'}
          resumen={resumir(espacios.data?.filter((e) => e.tipo === escena.tipo))}
        />
      ))}
    </section>
  );
}

interface PropsEscena {
  tipo: TipoEspacio;
  clave: string;
  frase: string;
  enlace: string;
  lado: 'izquierda' | 'derecha';
  resumen?: ResumenTipo;
}

interface ResumenTipo {
  precioMinimo: number;
  capacidadMaxima: number;
  equipamiento: string[];
}

/** Resume los espacios de un tipo en la sede: precio más bajo, capacidad máxima y todo su equipamiento. */
function resumir(espacios?: Espacio[]): ResumenTipo | undefined {
  if (!espacios?.length) return undefined;
  return {
    precioMinimo: Math.min(...espacios.map((e) => e.precioHora)),
    capacidadMaxima: Math.max(...espacios.map((e) => e.capacidad)),
    equipamiento: [...new Set(espacios.flatMap((e) => e.equipamiento))],
  };
}

function EscenaEspacio({ tipo, clave, frase, enlace, lado, resumen }: PropsEscena) {
  const raiz = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [conVideo, setConVideo] = useState(false);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(CONDICIONES, (contexto) => {
        const { movimiento, escritorio } = contexto.conditions as Record<string, boolean>;
        if (!movimiento) return;

        // La cámara "se acerca": el marco se abre al entrar en la escena.
        gsap.fromTo(
          '[data-marco]',
          { clipPath: 'inset(12% 8% 12% 8% round 22px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            ease: 'none',
            scrollTrigger: {
              trigger: raiz.current,
              start: 'top bottom',
              end: 'top top',
              scrub: true,
            },
          },
        );
        gsap.from('[data-tarjeta]', {
          y: 40,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: { trigger: raiz.current, start: 'top 35%' },
        });

        if (!escritorio) return;
        const recorrido = ScrollTrigger.create({
          trigger: raiz.current,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: ({ progress }) => {
            const v = video.current;
            if (v && v.duration) v.currentTime = progress * (v.duration - 0.05);
          },
        });
        // Vídeo controlado por scroll: se descarga entero (blob) antes de engancharlo, para no saltar.
        let url: string | null = null;
        let cancelado = false;
        const cargar = ScrollTrigger.create({
          trigger: raiz.current,
          start: 'top 250%',
          once: true,
          onEnter: async () => {
            const res = await fetch(`/media/espacios/${clave}-recorrido.mp4`);
            const blob = await res.blob();
            if (cancelado || !video.current) return;
            url = URL.createObjectURL(blob);
            video.current.src = url;
            // Si el usuario ya ha avanzado por la escena, el vídeo arranca en el punto correcto.
            video.current.addEventListener(
              'loadedmetadata',
              () => {
                const v = video.current;
                if (v) v.currentTime = recorrido.progress * (v.duration - 0.05);
              },
              { once: true },
            );
            setConVideo(true);
          },
        });
        return () => {
          cancelado = true;
          cargar.kill();
          recorrido.kill();
          if (url) URL.revokeObjectURL(url);
        };
      });
    },
    { scope: raiz },
  );

  return (
    <div ref={raiz} className={`${css.escena} ${css[lado]}`}>
      <div className={css.fijo}>
        <div className={css.marco} data-marco>
          <img
            className={css.poster}
            src={`/media/espacios/${clave}-poster.webp`}
            alt=""
            loading="lazy"
            style={{ opacity: conVideo ? 0 : 1 }}
          />
          <video ref={video} className={css.video} muted playsInline preload="auto" aria-hidden />
        </div>

        <article className={css.tarjeta} data-tarjeta>
          <h3>{NOMBRE_TIPO[tipo]}</h3>
          <p className={css.frase}>{frase}</p>
          {resumen ? (
            <>
              <dl className={css.datos}>
                <div>
                  <dt>Capacidad</dt>
                  <dd>
                    <Users size={16} aria-hidden />
                    {resumen.capacidadMaxima === 1
                      ? '1 persona'
                      : `Hasta ${personas(resumen.capacidadMaxima)}`}
                  </dd>
                </div>
                <div>
                  <dt>Desde</dt>
                  <dd className={css.precio}>{formatoEuros(resumen.precioMinimo, true)}/hora</dd>
                </div>
              </dl>
              {resumen.equipamiento.length > 0 && (
                <ul className={css.equipo} aria-label="Equipamiento">
                  {resumen.equipamiento.map((e) => {
                    const Icono = ICONO_EQUIPO[e];
                    return (
                      <li key={e}>
                        {Icono && <Icono size={14} aria-hidden />} {e}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <p className={css.cargando}>Cargando datos de la sede…</p>
          )}
          <Link to={`/buscar?sedeId=1&tipo=${tipo}`} className={css.enlace}>
            {enlace}
          </Link>
        </article>
      </div>
    </div>
  );
}
