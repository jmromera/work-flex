import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

// Cada pantalla se carga bajo demanda (React.lazy) para que la portada pese poco.
const Inicio = lazy(() => import('./paginas/inicio/Inicio'));

export function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="*" element={<Inicio />} />
      </Routes>
    </Suspense>
  );
}
