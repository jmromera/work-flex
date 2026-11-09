import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { ErrorApi } from './api/cliente';
import { ProveedorSesion } from './api/sesion';
import { ProveedorAvisos } from './componentes/avisos/Avisos';
// Fuentes servidas desde nuestro propio dominio (sin Google Fonts: no se envía la IP del visitante a terceros).
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/dm-sans/opsz.css';
import './estilos/base.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Reintenta errores de red y 5xx (servidor despertando), pero no los 4xx.
      retry: (intentos, error) =>
        intentos < 4 && !(error instanceof ErrorApi && error.estado < 500),
      retryDelay: (intento) => Math.min(1000 * 2 ** intento, 8000),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* "user": Framer Motion desactiva las animaciones si el sistema pide menos movimiento. */}
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <ProveedorSesion>
            <ProveedorAvisos>
              <Suspense fallback={null}>
                <App />
              </Suspense>
            </ProveedorAvisos>
          </ProveedorSesion>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
);
