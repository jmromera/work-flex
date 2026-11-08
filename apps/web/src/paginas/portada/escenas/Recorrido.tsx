import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '../movimiento';
import css from './Recorrido.module.css';

/** Número de fotogramas de cada versión (sale de `scripts/fotogramas-recorrido.sh`). */
export const FOTOGRAMAS = 120;

const ruta = (carpeta: string, i: number) =>
  `/media/recorrido/${carpeta}/${String(i + 1).padStart(3, '0')}.webp`;

/** Frases que aparecen sobre el recorrido, en tramos del scroll (0 = entrar, 1 = salir). */
const TEXTOS = [
  {
    desde: 0.04,
    hasta: 0.3,
    titulo: 'Entra.',
    texto: 'Café recién hecho, luz de ventanal y madera de verdad.',
  },
  {
    desde: 0.38,
    hasta: 0.64,
    titulo: 'Elige tu sitio.',
    texto: 'Un puesto junto a la ventana, una sala para el equipo o un despacho con puerta.',
  },
  {
    desde: 0.72,
    hasta: 0.97,
    titulo: 'Quédate lo que necesites.',
    texto: 'Desde media hora. Pagas solo tu franja.',
  },
];

/**
 * Recorrido por el coworking controlado por el scroll: una secuencia de fotogramas (sacada de un
 * vídeo de Higgsfield) que se dibuja en un canvas fijo. Bajar avanza la cámara; subir la hace
 * retroceder. Se usan imágenes y no `video.currentTime` porque así va fluido en todos los navegadores.
 * Con "reducir movimiento" se ve una imagen fija con las tres frases.
 */
export function Recorrido({ movimiento }: { movimiento: boolean }) {
  const raiz = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const imagenes = useRef<(HTMLImageElement | undefined)[]>([]);
  const actual = useRef(0);
  // Fotogramas de 720 px en pantallas estrechas y de 1280 px en el resto.
  const carpeta = useRef(window.matchMedia('(max-width: 767px)').matches ? 'movil' : 'grande');

  /** Dibuja el fotograma i (o el más cercano ya cargado) cubriendo todo el canvas. */
  const dibujar = (i: number) => {
    const canvas = lienzo.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let img: HTMLImageElement | undefined;
    for (let d = 0; d < FOTOGRAMAS && !img; d++) {
      img = imagenes.current[i - d] ?? imagenes.current[i + d];
    }
    if (!img) return;
    const escala = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
    const w = img.naturalWidth * escala;
    const h = img.naturalHeight * escala;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  };

  // Tamaño del canvas = tamaño en pantalla × densidad (máx. 2), y redibujar al cambiar.
  useEffect(() => {
    if (!movimiento) return;
    const ajustar = () => {
      const canvas = lienzo.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      dibujar(actual.current);
    };
    ajustar();
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movimiento]);

  useGSAP(
    () => {
      if (!movimiento) return;

      // Carga progresiva al acercarse: primero 1 de cada 8 fotogramas (ya se ve el recorrido),
      // luego se rellenan los huecos.
      const cargar = () => {
        const orden: number[] = [];
        for (const paso of [8, 4, 2, 1]) {
          for (let i = 0; i < FOTOGRAMAS; i += paso) if (!orden.includes(i)) orden.push(i);
        }
        let siguiente = 0;
        const lanzar = () => {
          const i = orden[siguiente++];
          if (i === undefined) return;
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            imagenes.current[i] = img;
            if (Math.abs(i - actual.current) < 8) dibujar(actual.current);
            lanzar();
          };
          img.onerror = lanzar;
          img.src = ruta(carpeta.current, i);
        };
        for (let n = 0; n < 6; n++) lanzar(); // 6 descargas a la vez
      };
      ScrollTrigger.create({
        trigger: raiz.current,
        start: 'top bottom+=150%',
        once: true,
        // Sin competir con el vídeo de la cabecera: se espera a que la página termine de cargar.
        onEnter: () =>
          document.readyState === 'complete'
            ? cargar()
            : window.addEventListener('load', cargar, { once: true }),
      });

      const reloj = { f: 0 };
      const linea = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: raiz.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.4,
        },
      });
      linea.to(
        reloj,
        {
          f: FOTOGRAMAS - 1,
          duration: 1,
          onUpdate: () => {
            const i = Math.round(reloj.f);
            if (i !== actual.current) {
              actual.current = i;
              dibujar(i);
            }
          },
        },
        0,
      );
      linea.fromTo('[data-barra]', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);
      gsap.utils.toArray<HTMLElement>('[data-texto]').forEach((el, n) => {
        const { desde, hasta } = TEXTOS[n];
        const tramo = (hasta - desde) * 0.25;
        linea
          .fromTo(el, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: tramo }, desde)
          .to(el, { autoAlpha: 0, y: -40, duration: tramo }, hasta - tramo);
      });
    },
    { scope: raiz, dependencies: [movimiento] },
  );

  if (!movimiento) {
    return (
      <section className={css.estatico} aria-label="Un paseo por WorkFlex">
        <img src="/media/recorrido/poster.webp" alt="" />
        <ul>
          {TEXTOS.map((t) => (
            <li key={t.titulo}>
              <strong>{t.titulo}</strong> {t.texto}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section ref={raiz} className={css.recorrido} aria-label="Un paseo por WorkFlex">
      <div className={css.fijo}>
        <canvas ref={lienzo} className={css.lienzo} aria-hidden />
        <div className={css.velo} aria-hidden />
        {TEXTOS.map((t) => (
          <div key={t.titulo} className={css.texto} data-texto>
            <p className={css.frase}>{t.titulo}</p>
            <p className={css.detalle}>{t.texto}</p>
          </div>
        ))}
        <div className={css.progreso} aria-hidden>
          <span data-barra />
        </div>
      </div>
    </section>
  );
}
