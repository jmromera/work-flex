import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Cortina } from './componentes/cortina/Cortina';
import { Marco } from './componentes/marco/Marco';

// Cada pantalla se carga bajo demanda (React.lazy): GSAP y Lenis solo viajan con la portada.
const Portada = lazy(() => import('./paginas/portada/Portada'));
const Resultados = lazy(() => import('./paginas/resultados/Resultados'));
const DetalleEspacio = lazy(() => import('./paginas/espacio/DetalleEspacio'));
const Entrar = lazy(() => import('./paginas/entrar/Entrar'));
const MisReservas = lazy(() => import('./paginas/reservas/MisReservas'));
const ReservaDetalle = lazy(() => import('./paginas/reservas/ReservaDetalle'));
const Pasarela = lazy(() => import('./paginas/pasarela/Pasarela'));
const Plan = lazy(() => import('./paginas/plan/Plan'));
const Perfil = lazy(() => import('./paginas/perfil/Perfil'));
const Panel = lazy(() => import('./paginas/panel/Panel'));
const Validar = lazy(() => import('./paginas/validar/Validar'));
const Reportes = lazy(() => import('./paginas/reportes/Reportes'));
const Acceso = lazy(() => import('./paginas/acceso/Acceso'));
const Proximamente = lazy(() => import('./paginas/proximamente/Proximamente'));
const legal = () => import('./paginas/legal/Legal');
const AvisoLegal = lazy(() => legal().then((m) => ({ default: m.AvisoLegal })));
const Privacidad = lazy(() => legal().then((m) => ({ default: m.Privacidad })));
const Cookies = lazy(() => legal().then((m) => ({ default: m.Cookies })));
const Terminos = lazy(() => legal().then((m) => ({ default: m.Terminos })));

export function App() {
  return (
    <Cortina>
      <Routes>
        <Route element={<Marco />}>
          <Route index element={<Portada />} />
          <Route path="buscar" element={<Resultados />} />
          <Route path="espacios/:id" element={<DetalleEspacio />} />
          <Route path="entrar" element={<Entrar />} />
          <Route path="reservas" element={<MisReservas />} />
          <Route path="reservas/:id" element={<ReservaDetalle />} />
          <Route path="plan" element={<Plan />} />
          <Route path="perfil" element={<Perfil />} />
          <Route path="panel" element={<Panel />} />
          <Route path="panel/validar" element={<Validar />} />
          <Route path="reportes" element={<Reportes />} />
          <Route path="acceso/:codigo" element={<Acceso />} />
          <Route path="aviso-legal" element={<AvisoLegal />} />
          <Route path="privacidad" element={<Privacidad />} />
          <Route path="cookies" element={<Cookies />} />
          <Route path="terminos" element={<Terminos />} />
          <Route path="*" element={<Proximamente />} />
        </Route>
        {/* La pasarela simula una web externa: sin la cabecera ni el pie de WorkFlex. */}
        <Route path="pasarela/:referencia" element={<Pasarela />} />
      </Routes>
    </Cortina>
  );
}
