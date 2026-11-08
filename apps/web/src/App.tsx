import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Marco } from './componentes/marco/Marco';

// Cada pantalla se carga bajo demanda (React.lazy): GSAP y Lenis solo viajan con la portada.
const Portada = lazy(() => import('./paginas/portada/Portada'));
const Resultados = lazy(() => import('./paginas/resultados/Resultados'));
const Proximamente = lazy(() => import('./paginas/proximamente/Proximamente'));

export function App() {
  return (
    <Routes>
      <Route element={<Marco />}>
        <Route index element={<Portada />} />
        <Route path="buscar" element={<Resultados />} />
        <Route path="*" element={<Proximamente />} />
      </Route>
    </Routes>
  );
}
