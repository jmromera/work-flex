import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect, useState } from 'react';

// GSAP y Lenis solo se importan desde la portada, así que viajan en su propio trozo del bundle.
gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };

/** Condiciones de gsap.matchMedia: cada escena decide qué hace en cada caso. */
export const CONDICIONES = {
  movimiento: '(prefers-reduced-motion: no-preference)',
  escritorio: '(min-width: 768px)',
};

/** true si el sistema no pide reducir el movimiento (se actualiza si cambia). */
export function usePrefiereMovimiento(): boolean {
  const consulta = '(prefers-reduced-motion: no-preference)';
  const [valor, setValor] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const mq = window.matchMedia(consulta);
    const cambiar = () => setValor(mq.matches);
    mq.addEventListener('change', cambiar);
    return () => mq.removeEventListener('change', cambiar);
  }, []);
  return valor;
}

/**
 * Scroll suave con Lenis, movido por el reloj de GSAP para que ScrollTrigger y Lenis vayan
 * sincronizados. Sin Lenis si el usuario prefiere menos movimiento.
 */
export function useScrollSuave(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    const lenis = new Lenis({ lerp: 0.12, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    const avanzar = (tiempo: number) => lenis.raf(tiempo * 1000);
    gsap.ticker.add(avanzar);
    gsap.ticker.lagSmoothing(0);
    (window as unknown as { lenis?: Lenis }).lenis = lenis;
    return () => {
      gsap.ticker.remove(avanzar);
      lenis.destroy();
      delete (window as unknown as { lenis?: Lenis }).lenis;
    };
  }, [activo]);
}

/** Desplaza hasta un ancla de la portada (con Lenis si está activo). */
export function irA(selector: string) {
  const lenis = (window as unknown as { lenis?: Lenis }).lenis;
  const destino = document.querySelector<HTMLElement>(selector);
  if (!destino) return;
  if (lenis) lenis.scrollTo(destino, { offset: -60 });
  else destino.scrollIntoView();
}
