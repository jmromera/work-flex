import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Lock,
  ScanLine,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ErrorApi } from '../../api/cliente';
import { type PanelSede, useAccionesGestion, usePanel } from '../../api/gestion';
import { useSedes } from '../../api/hooks';
import { useSesion } from '../../api/sesion';
import { useAvisos } from '../../componentes/avisos/Avisos';
import { Grafico } from '../../componentes/datos/Grafico';
import { Indicador } from '../../componentes/datos/Indicador';
import {
  ahoraEnMadrid,
  diaRelativo,
  fechaDe,
  fechaLarga,
  franjaPorDefecto,
  horaDe,
  HORAS,
  sumarDias,
} from '../../utilidades/fechas';
import { formatoEuros, NOMBRE_TIPO } from '../../utilidades/formato';
import css from './Panel.module.css';

const pct = (n: number) => `${Math.round(n)} %`;
const ESTADO: Record<string, string> = {
  PENDIENTE: 'Pendiente de pago',
  CONFIRMADA: 'Confirmada',
  EN_CURSO: 'En curso',
  COMPLETADA: 'Completada',
};

/** Panel de sede del gestor (pantalla 9). El administrador puede elegir la sede. */
export default function Panel() {
  const { usuario } = useSesion();
  const [fecha, setFecha] = useState(() => franjaPorDefecto().fecha);
  const [sedeId, setSedeId] = useState(1);
  const sedes = useSedes();
  const esAdmin = usuario?.rol === 'ADMIN';
  const esPersonal = usuario?.rol === 'GESTOR' || esAdmin;
  const panel = usePanel(fecha, esAdmin ? sedeId : undefined, esPersonal);

  if (!usuario) return <Navigate to="/entrar?volver=/panel" replace />;
  if (usuario.rol === 'CLIENTE') return <Navigate to="/" replace />;

  const p = panel.data;
  const hoy = ahoraEnMadrid().fecha;

  return (
    <div className={css.pagina}>
      <header className={css.cabecera}>
        <div>
          <h1>{p ? `Panel de ${p.sede.ciudad}` : 'Panel de sede'}</h1>
          <p className={css.subtitulo}>{p?.sede.nombre.replace(' · ', ', ')}</p>
        </div>
        <div className={css.controles}>
          {esAdmin && (
            <label className={css.sede}>
              <span>Sede</span>
              <select value={sedeId} onChange={(e) => setSedeId(Number(e.target.value))}>
                {sedes.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ciudad}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className={css.dia} role="group" aria-label="Día del panel">
            <button
              type="button"
              onClick={() => setFecha(sumarDias(fecha, -1))}
              aria-label="Día anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <span className={css.fecha}>
              {fecha === hoy ? 'Hoy' : fecha === sumarDias(hoy, 1) ? 'Mañana' : fechaLarga(fecha)}
            </span>
            <button
              type="button"
              onClick={() => setFecha(sumarDias(fecha, 1))}
              aria-label="Día siguiente"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <Link to="/panel/validar" className={css.validar}>
            <ScanLine size={18} aria-hidden /> Validar acceso
          </Link>
        </div>
      </header>

      <section
        className={css.indicadores}
        aria-label="Indicadores del día"
        style={{ opacity: panel.isPlaceholderData ? 0.6 : 1 }}
      >
        <Indicador
          etiqueta="Ocupación"
          valor={p?.indicadores.ocupacion ?? 0}
          formato={pct}
          detalle="de las horas disponibles"
        />
        <Indicador
          etiqueta="Reservas"
          valor={p?.indicadores.reservas ?? 0}
          detalle={fecha === hoy ? 'hoy' : fechaLarga(fecha)}
        />
        <Indicador
          etiqueta="Entradas"
          valor={p?.indicadores.entradas ?? 0}
          detalle="registradas con QR o en recepción"
        />
        <Indicador
          etiqueta="Ingresos"
          valor={p?.indicadores.ingresos ?? 0}
          formato={(n) => formatoEuros(Math.round(n), true)}
          detalle="IVA incluido"
        />
      </section>

      <div className={css.columnas}>
        <Grafico
          titulo="Ocupación por hora"
          medida="Ocupación"
          datos={(p?.porHora ?? []).map((h) => ({ etiqueta: h.hora, valor: h.ocupacion }))}
          formato={pct}
          alto={240}
        />
        <Agenda agenda={p?.agenda ?? []} cargando={panel.isPending} />
      </div>

      <Espacios espacios={p?.espacios ?? []} fecha={fecha} />
    </div>
  );
}

function Agenda({ agenda, cargando }: { agenda: PanelSede['agenda']; cargando: boolean }) {
  const { validar } = useAccionesGestion();
  const avisar = useAvisos();
  return (
    <section className={css.tarjeta} aria-labelledby="titulo-agenda">
      <h2 id="titulo-agenda">Próximas reservas</h2>
      {cargando && <p className={css.vacio}>Cargando…</p>}
      {!cargando && agenda.length === 0 && (
        <p className={css.vacio}>No quedan reservas este día.</p>
      )}
      <ul className={css.agenda}>
        {agenda.slice(0, 8).map((r) => (
          <li key={r.id}>
            <span className={css.hora}>
              {r.desde}
              <small>{r.hasta}</small>
            </span>
            <span className={css.quien}>
              <strong>{r.cliente}</strong>
              <span>
                {r.espacio}, {ESTADO[r.estado]?.toLowerCase() ?? r.estado}
              </span>
            </span>
            {r.haEntrado ? (
              <span className={css.entro}>
                <DoorOpen size={15} aria-hidden /> Dentro
              </span>
            ) : (
              r.codigoAcceso && (
                <button
                  type="button"
                  className={css.accion}
                  disabled={validar.isPending}
                  onClick={async () => {
                    try {
                      const res = await validar.mutateAsync({
                        codigo: r.codigoAcceso!,
                        metodo: 'RECEPCION',
                      });
                      avisar(
                        res.valido
                          ? { tipo: 'exito', titulo: `Entrada registrada: ${r.cliente}` }
                          : {
                              tipo: 'error',
                              titulo: 'No puede entrar todavía',
                              texto: res.mensaje,
                            },
                      );
                    } catch (e) {
                      avisar({
                        tipo: 'error',
                        titulo: 'No se ha podido registrar',
                        texto: e instanceof ErrorApi ? e.message : undefined,
                      });
                    }
                  }}
                >
                  Registrar entrada
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Espacios({ espacios, fecha }: { espacios: PanelSede['espacios']; fecha: string }) {
  const [bloquear, setBloquear] = useState<PanelSede['espacios'][number] | null>(null);
  const { quitarBloqueo } = useAccionesGestion();
  const avisar = useAvisos();
  return (
    <section aria-labelledby="titulo-espacios" className={css.seccion}>
      <h2 id="titulo-espacios">Espacios</h2>
      <ul className={css.espacios}>
        {espacios.map((e) => {
          const estado =
            e.estado !== 'OPERATIVO' ? 'mantenimiento' : e.ocupadoAhora ? 'ocupado' : 'libre';
          return (
            <li key={e.id} className={css.espacio}>
              <div className={css.espacioCabecera}>
                <div>
                  <strong>{e.nombre}</strong>
                  <span>{NOMBRE_TIPO[e.tipo]}</span>
                </div>
                <span className={`${css.estado} ${css[estado]}`}>
                  {estado === 'mantenimiento'
                    ? 'En mantenimiento'
                    : estado === 'ocupado'
                      ? 'Ocupado ahora'
                      : 'Libre ahora'}
                </span>
              </div>
              {e.bloqueos.length > 0 && (
                <ul className={css.bloqueos}>
                  {e.bloqueos.map((b) => (
                    <li key={b.id}>
                      <Wrench size={14} aria-hidden />
                      <span>
                        {b.motivo}: {diaRelativo(b.desde)} de {horaDe(b.desde)} a {horaDe(b.hasta)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Quitar el bloqueo "${b.motivo}"`}
                        onClick={() =>
                          quitarBloqueo.mutate(b.id, {
                            onSuccess: () => avisar({ tipo: 'exito', titulo: 'Bloqueo quitado' }),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className={css.bloquear} onClick={() => setBloquear(e)}>
                <Lock size={14} aria-hidden /> Bloquear por mantenimiento
              </button>
            </li>
          );
        })}
      </ul>
      <AnimatePresence>
        {bloquear && (
          <DialogoBloqueo espacio={bloquear} fecha={fecha} onCerrar={() => setBloquear(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}

function DialogoBloqueo({
  espacio,
  fecha: fechaInicial,
  onCerrar,
}: {
  espacio: PanelSede['espacios'][number];
  fecha: string;
  onCerrar: () => void;
}) {
  const { bloquear } = useAccionesGestion();
  const avisar = useAvisos();
  const [fecha, setFecha] = useState(fechaInicial);
  const [desde, setDesde] = useState('09:00');
  const [hasta, setHasta] = useState('13:00');
  const [motivo, setMotivo] = useState('');

  const guardar = async () => {
    try {
      await bloquear.mutateAsync({
        espacioId: espacio.id,
        inicio: `${fecha}T${desde}`,
        fin: `${fecha}T${hasta}`,
        motivo,
      });
      avisar({
        tipo: 'exito',
        titulo: `${espacio.nombre} bloqueado`,
        texto: `${fechaLarga(fecha)}, de ${desde} a ${hasta}`,
      });
      onCerrar();
    } catch (e) {
      const c = e instanceof ErrorApi ? e.cuerpo : null;
      avisar({
        tipo: 'error',
        titulo: c?.error ?? 'No se ha podido bloquear',
        texto: typeof c?.detalle === 'string' ? c.detalle : undefined,
      });
    }
  };

  return (
    <motion.div
      className={css.velo}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCerrar}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Bloquear ${espacio.nombre}`}
        className={css.dialogo}
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onCerrar()}
      >
        <header>
          <h2>Bloquear {espacio.nombre}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" autoFocus>
            <X size={18} />
          </button>
        </header>
        <p className={css.vacio}>
          Nadie podrá reservarlo en esa franja. Si ya hay reservas, primero hay que moverlas.
        </p>
        <div className={css.campos}>
          <label>
            Día
            <input
              type="date"
              value={fecha}
              min={fechaDe(new Date().toISOString())}
              onChange={(e) => e.target.value && setFecha(e.target.value)}
            />
          </label>
          <label>
            Desde
            <select value={desde} onChange={(e) => setDesde(e.target.value)}>
              {HORAS.slice(0, -1).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </label>
          <label>
            Hasta
            <select value={hasta} onChange={(e) => setHasta(e.target.value)}>
              {HORAS.slice(1).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </label>
          <label className={css.ancho}>
            Motivo
            <input
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Cambio de moqueta, revisión del proyector…"
            />
          </label>
        </div>
        <div className={css.dialogoAcciones}>
          <button type="button" className={css.secundario} onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="button"
            className={css.principal}
            disabled={motivo.trim().length < 3 || desde >= hasta || bloquear.isPending}
            onClick={() => void guardar()}
          >
            Bloquear
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
