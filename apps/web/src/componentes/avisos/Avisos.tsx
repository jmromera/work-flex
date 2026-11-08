import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import css from './Avisos.module.css';

export interface Aviso {
  tipo: 'exito' | 'error';
  titulo: string;
  texto?: string;
  /** Acciones de un clic (p. ej. "Probar en la Sala Nogal"). */
  acciones?: { texto: string; alPulsar: () => void }[];
}

const Contexto = createContext<(aviso: Aviso) => void>(() => {});

/** Avisos flotantes (toasts). Se cierran solos salvo que tengan acciones. */
export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<(Aviso & { id: number })[]>([]);

  const cerrar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const mostrar = useCallback(
    (aviso: Aviso) => {
      const id = Date.now() + Math.random();
      setAvisos((a) => [...a.slice(-2), { ...aviso, id }]);
      if (!aviso.acciones?.length) setTimeout(() => cerrar(id), 5000);
    },
    [cerrar],
  );
  const valor = useMemo(() => mostrar, [mostrar]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className={css.pila} role="region" aria-label="Avisos" aria-live="polite">
        <AnimatePresence>
          {avisos.map((a) => (
            <motion.div
              key={a.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className={`${css.aviso} ${css[a.tipo]}`}
              role={a.tipo === 'error' ? 'alert' : 'status'}
            >
              {a.tipo === 'exito' ? (
                <CircleCheck size={20} aria-hidden />
              ) : (
                <CircleAlert size={20} aria-hidden />
              )}
              <div className={css.cuerpo}>
                <strong>{a.titulo}</strong>
                {a.texto && <p>{a.texto}</p>}
                {a.acciones && (
                  <div className={css.acciones}>
                    {a.acciones.map((acc) => (
                      <button
                        key={acc.texto}
                        type="button"
                        onClick={() => {
                          acc.alPulsar();
                          cerrar(a.id);
                        }}
                      >
                        {acc.texto}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={css.cerrar}
                onClick={() => cerrar(a.id)}
                aria-label="Cerrar aviso"
              >
                <X size={16} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Contexto.Provider>
  );
}

export const useAvisos = () => useContext(Contexto);
