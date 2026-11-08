import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Acceso } from './escenas/Acceso';
import { Cierre } from './escenas/Cierre';
import { Espacios } from './escenas/Espacios';
import { Franja } from './escenas/Franja';
import { Hero } from './escenas/Hero';
import { Planes } from './escenas/Planes';
import { Recorrido } from './escenas/Recorrido';
import { Sedes } from './escenas/Sedes';
import { irA, ScrollTrigger, usePrefiereMovimiento, useScrollSuave } from './movimiento';

/**
 * Portada "Tu día en WorkFlex": un anuncio corto que se recorre con el scroll, de las 8:00 a las 20:00.
 * Cada escena es un componente; los datos (sedes, ocupación, precios, planes) vienen de la API real.
 */
export default function Portada() {
  const movimiento = usePrefiereMovimiento();
  useScrollSuave(movimiento);
  const { hash } = useLocation();

  // Enlaces como /#sedes desde otras páginas: esperar a que las escenas midan su altura.
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => {
      ScrollTrigger.refresh();
      irA(hash);
    }, 400);
    return () => clearTimeout(t);
  }, [hash]);

  return (
    <>
      <Hero movimiento={movimiento} />
      <Recorrido movimiento={movimiento} />
      <Franja />
      <Espacios />
      <Sedes />
      <Planes />
      <Acceso />
      <Cierre />
    </>
  );
}
