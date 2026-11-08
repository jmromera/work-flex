import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, QrCode, X } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ErrorApi } from '../../api/cliente';
import {
  type Conflicto409,
  type EstadoReserva,
  useAccionesReserva,
  useMisReservas,
  type VistaReserva,
} from '../../api/reservas';
import { useSesion } from '../../api/sesion';
import { useAvisos } from '../../componentes/avisos/Avisos';
import {
  aHora,
  aMinutos,
  CIERRE,
  diaRelativo,
  fechaDe,
  horaDe,
  HORAS,
} from '../../utilidades/fechas';
import { formatoEuros, IMAGEN_TIPO } from '../../utilidades/formato';
import css from './MisReservas.module.css';

const PROXIMAS: EstadoReserva[] = ['PENDIENTE', 'CONFIRMADA', 'EN_CURSO'];
const ETIQUETA: Record<EstadoReserva, string> = {
  PENDIENTE: 'Pendiente de pago',
  CONFIRMADA: 'Confirmada',
  EN_CURSO: 'En curso',
  COMPLETADA: 'Completada',
  CANCELADA: 'Cancelada',
};

/** "Mis reservas" (pantalla 6): próximas e historial, con cambiar hora y cancelar. */
export default function MisReservas() {
  const { usuario } = useSesion();
  const [pestana, setPestana] = useState<'proximas' | 'historial'>('proximas');
  const [dialogo, setDialogo] = useState<{
    tipo: 'cancelar' | 'cambiar';
    reserva: VistaReserva;
  } | null>(null);
  const reservas = useMisReservas(!!usuario);

  if (!usuario) return <Navigate to="/entrar?volver=/reservas" replace />;

  const todas = reservas.data ?? [];
  const proximas = todas.filter((r) => PROXIMAS.includes(r.estado));
  const historial = todas.filter((r) => !PROXIMAS.includes(r.estado)).reverse();
  const lista = pestana === 'proximas' ? proximas : historial;

  return (
    <div className={css.pagina}>
      <header className={css.cabecera}>
        <h1>Tus reservas</h1>
        <div className={css.pestanas} role="tablist" aria-label="Reservas">
          {(['proximas', 'historial'] as const).map((p) => (
            <button
              key={p}
              role="tab"
              aria-selected={pestana === p}
              className={pestana === p ? css.activa : ''}
              onClick={() => setPestana(p)}
            >
              {p === 'proximas' ? `Próximas (${proximas.length})` : 'Historial'}
              {pestana === p && <motion.span layoutId="pestana" className={css.subrayado} />}
            </button>
          ))}
        </div>
      </header>

      {reservas.isPending && <p className={css.vacio}>Cargando…</p>}
      {reservas.isError && (
        <div className={css.vacio} role="alert">
          <p>No hemos podido cargar tus reservas. Comprueba la conexión y vuelve a intentarlo.</p>
          <button
            type="button"
            className={css.botonPrincipal}
            onClick={() => void reservas.refetch()}
          >
            Reintentar
          </button>
        </div>
      )}
      {reservas.isSuccess && lista.length === 0 && (
        <div className={css.vacio}>
          <p>
            {pestana === 'proximas'
              ? 'No tienes reservas próximas.'
              : 'Aún no hay nada en tu historial.'}
          </p>
          <Link to="/buscar" className={css.botonPrincipal}>
            Buscar un espacio
          </Link>
        </div>
      )}

      <ul className={css.lista}>
        <AnimatePresence initial={false}>
          {lista.map((r) => (
            <motion.li
              key={r.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className={css.tarjeta}
            >
              <img
                src={r.espacio.imagen ?? IMAGEN_TIPO[r.espacio.tipo]}
                alt=""
                className={css.foto}
              />
              <div className={css.datos}>
                <span className={`${css.estado} ${css[r.estado]}`}>{ETIQUETA[r.estado]}</span>
                <h2>{r.espacio.nombre}</h2>
                <p className={css.cuando}>
                  <span className={css.dia}>{diaRelativo(r.inicio)}</span>, de {horaDe(r.inicio)} a{' '}
                  {horaDe(r.fin)}
                </p>
                <p className={css.donde}>{r.sede.nombre.replace(' · ', ', ')}</p>
              </div>
              <div className={css.lateral}>
                <span className={css.importe}>
                  {r.horasPlan > 0 ? `${r.horasPlan} h de tu plan` : formatoEuros(r.importe)}
                </span>
                <Acciones reserva={r} onDialogo={(tipo) => setDialogo({ tipo, reserva: r })} />
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {dialogo && (
          <Dialogo
            onCerrar={() => setDialogo(null)}
            titulo={dialogo.tipo === 'cancelar' ? 'Cancelar la reserva' : 'Cambiar la hora'}
          >
            {dialogo.tipo === 'cancelar' ? (
              <Cancelar reserva={dialogo.reserva} onHecho={() => setDialogo(null)} />
            ) : (
              <Cambiar reserva={dialogo.reserva} onHecho={() => setDialogo(null)} />
            )}
          </Dialogo>
        )}
      </AnimatePresence>
    </div>
  );
}

function Acciones({
  reserva: r,
  onDialogo,
}: {
  reserva: VistaReserva;
  onDialogo: (t: 'cancelar' | 'cambiar') => void;
}) {
  const { pagar } = useAccionesReserva();
  const navegar = useNavigate();
  const avisar = useAvisos();
  const empezada = new Date(r.inicio) <= new Date();

  return (
    <div className={css.acciones}>
      {r.codigoAcceso && ['CONFIRMADA', 'EN_CURSO'].includes(r.estado) && (
        <Link to={`/reservas/${r.id}`} className={css.botonPrincipal}>
          <QrCode size={16} aria-hidden /> Ver QR
        </Link>
      )}
      {r.estado === 'PENDIENTE' && (
        <button
          type="button"
          className={css.botonPrincipal}
          disabled={pagar.isPending}
          onClick={async () => {
            try {
              const p = await pagar.mutateAsync(r.id);
              navegar(`${p.urlPago}?reserva=${r.id}`);
            } catch (e) {
              avisar({
                tipo: 'error',
                titulo: 'No se ha podido iniciar el pago',
                texto: e instanceof Error ? e.message : undefined,
              });
            }
          }}
        >
          Pagar
        </button>
      )}
      {['PENDIENTE', 'CONFIRMADA'].includes(r.estado) && !empezada && (
        <>
          <button
            type="button"
            className={css.botonSecundario}
            onClick={() => onDialogo('cambiar')}
          >
            <CalendarClock size={16} aria-hidden /> Cambiar hora
          </button>
          <button type="button" className={css.botonTexto} onClick={() => onDialogo('cancelar')}>
            Cancelar
          </button>
        </>
      )}
    </div>
  );
}

/** Confirmación de cancelación, indicando antes si habrá reembolso (política de 24 h). */
function Cancelar({ reserva: r, onHecho }: { reserva: VistaReserva; onHecho: () => void }) {
  const { cancelar } = useAccionesReserva();
  const avisar = useAvisos();
  const horasAntes = (new Date(r.inicio).getTime() - Date.now()) / 3_600_000;
  const conPlan = r.estado === 'CONFIRMADA' && r.horasPlan > 0;
  const pagada = r.estado === 'CONFIRMADA' && (r.importe > 0 || conPlan);
  const reembolso = pagada && horasAntes > 24;
  const queSeDevuelve = conPlan ? `${r.horasPlan} h a tu plan` : formatoEuros(r.importe);

  return (
    <>
      <p>
        {r.espacio.nombre}, {diaRelativo(r.inicio)} de {horaDe(r.inicio)} a {horaDe(r.fin)}.
      </p>
      <p className={reembolso || !pagada ? css.bien : css.mal}>
        {!pagada
          ? 'Aún no la has pagado: no se te cobrará nada.'
          : reembolso
            ? `Faltan más de 24 h: te devolvemos ${queSeDevuelve}.`
            : 'Faltan menos de 24 h: según la política de cancelación, no hay reembolso.'}
      </p>
      <div className={css.dialogoAcciones}>
        <button type="button" className={css.botonSecundario} onClick={onHecho}>
          Mantener la reserva
        </button>
        <button
          type="button"
          className={css.botonPeligro}
          disabled={cancelar.isPending}
          onClick={async () => {
            try {
              const res = await cancelar.mutateAsync(r.id);
              avisar({
                tipo: 'exito',
                titulo: 'Reserva cancelada',
                texto:
                  res.reembolso > 0
                    ? `Te devolvemos ${formatoEuros(res.reembolso)}.`
                    : res.horasDevueltas > 0
                      ? `Te devolvemos ${res.horasDevueltas} h a tu plan.`
                      : undefined,
              });
              onHecho();
            } catch (e) {
              avisar({
                tipo: 'error',
                titulo: 'No se ha podido cancelar',
                texto: e instanceof Error ? e.message : undefined,
              });
            }
          }}
        >
          Cancelar reserva
        </button>
      </div>
    </>
  );
}

/** Cambiar de hora el mismo día, con la misma duración (mismo precio). Revalida la disponibilidad. */
function Cambiar({ reserva: r, onHecho }: { reserva: VistaReserva; onHecho: () => void }) {
  const { modificar } = useAccionesReserva();
  const avisar = useAvisos();
  const duracion = aMinutos(horaDe(r.fin)) - aMinutos(horaDe(r.inicio));
  const [fecha, setFecha] = useState(fechaDe(r.inicio));
  const [desde, setDesde] = useState(horaDe(r.inicio));
  const opciones = HORAS.filter((h) => aMinutos(h) + duracion <= CIERRE * 60);
  const hasta = aHora(aMinutos(desde) + duracion);

  const guardar = async (nuevoDesde = desde) => {
    try {
      await modificar.mutateAsync({
        id: r.id,
        inicio: `${fecha}T${nuevoDesde}`,
        fin: `${fecha}T${aHora(aMinutos(nuevoDesde) + duracion)}`,
      });
      avisar({
        tipo: 'exito',
        titulo: 'Hora cambiada',
        texto: `Ahora de ${nuevoDesde} a ${aHora(aMinutos(nuevoDesde) + duracion)}.`,
      });
      onHecho();
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409 && 'franjasCercanas' in e.cuerpo) {
        const c = e.cuerpo as unknown as Conflicto409;
        avisar({
          tipo: 'error',
          titulo: 'Esa hora está ocupada',
          texto: c.franjasCercanas.length ? 'Estas están libres:' : 'Prueba otro día.',
          acciones: c.franjasCercanas.map((f) => ({
            texto: `De ${f.desde} a ${f.hasta}`,
            alPulsar: () => void guardar(f.desde),
          })),
        });
      } else {
        avisar({
          tipo: 'error',
          titulo: 'No se ha podido cambiar',
          texto: e instanceof Error ? e.message : undefined,
        });
      }
    }
  };

  return (
    <>
      <p>
        {r.espacio.nombre}. Mantienes la duración ({duracion / 60} h) y el precio.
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
            {opciones.map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </label>
        <p className={css.hasta}>hasta las {hasta}</p>
      </div>
      <div className={css.dialogoAcciones}>
        <button type="button" className={css.botonSecundario} onClick={onHecho}>
          Volver
        </button>
        <button
          type="button"
          className={css.botonPrincipal}
          disabled={modificar.isPending}
          onClick={() => void guardar()}
        >
          Guardar cambio
        </button>
      </div>
    </>
  );
}

function Dialogo({
  titulo,
  onCerrar,
  children,
}: {
  titulo: string;
  onCerrar: () => void;
  children: React.ReactNode;
}) {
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
        aria-label={titulo}
        className={css.dialogo}
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onCerrar()}
      >
        <header>
          <h2>{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" autoFocus>
            <X size={18} />
          </button>
        </header>
        {children}
      </motion.div>
    </motion.div>
  );
}
