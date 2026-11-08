import { motion } from 'framer-motion';
import { Check, Download } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { usePlanes } from '../../api/hooks';
import {
  descargarFactura,
  useContratarPlan,
  useFacturas,
  useMiMembresia,
  type MiMembresia,
} from '../../api/membresias';
import { useSesion } from '../../api/sesion';
import type { Plan as TipoPlan } from '../../api/tipos';
import { useAvisos } from '../../componentes/avisos/Avisos';
import { diaRelativo } from '../../utilidades/fechas';
import { formatoEuros } from '../../utilidades/formato';
import css from './Plan.module.css';

/** Pantalla "Plan" (7): membresía actual con sus horas, cambio de plan y facturas descargables. */
export default function Plan() {
  const { usuario } = useSesion();
  const esCliente = usuario?.rol === 'CLIENTE';
  const membresia = useMiMembresia(esCliente);
  const planes = usePlanes();
  const facturas = useFacturas(esCliente);
  const [params, setParams] = useSearchParams();
  const avisar = useAvisos();

  // Vuelta de la pasarela tras pagar la cuota: se recargan los datos (la caché aún tiene el plan
  // anterior) y se avisa una sola vez.
  const qc = useQueryClient();
  const avisado = useRef(false);
  useEffect(() => {
    if (params.get('recien') !== '1' || avisado.current) return;
    avisado.current = true;
    void qc.invalidateQueries({ queryKey: ['mias'] }).then(() => {
      const nueva = qc.getQueryData<MiMembresia | null>(['mias', 'membresia']);
      if (nueva) {
        avisar({
          tipo: 'exito',
          titulo: `Ya tienes el plan ${nueva.plan.nombre}`,
          texto: 'Tus horas incluidas están disponibles desde hoy.',
        });
      }
      setParams({}, { replace: true });
    });
  }, [params, qc, avisar, setParams]);

  if (!usuario) return <Navigate to="/entrar?volver=/plan" replace />;
  if (!esCliente) return <Navigate to="/" replace />;

  const m = membresia.data;
  return (
    <div className={css.pagina}>
      <h1>Tu plan</h1>

      {membresia.isPending ? (
        <div className={css.tarjetaActual} aria-busy />
      ) : m && m.plan.horasIncluidas > 0 ? (
        <Actual m={m} />
      ) : (
        <section className={css.tarjetaActual}>
          <div>
            <p className={css.etiqueta}>Plan actual</p>
            <h2>Por horas</h2>
            <p className={css.suave}>
              Pagas cada reserva a precio de tarifa. Con un plan tendrías horas incluidas y
              descuento.
            </p>
          </div>
        </section>
      )}

      <section aria-labelledby="titulo-cambiar" className={css.seccion}>
        <h2 id="titulo-cambiar">Cambiar de plan</h2>
        <ul className={css.planes}>
          {planes.data?.map((p) => (
            <TarjetaPlan
              key={p.id}
              plan={p}
              actual={m?.plan.id === p.id || (!m && p.precioMensual === 0)}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-facturas" className={css.seccion}>
        <h2 id="titulo-facturas">Facturas</h2>
        {facturas.data?.length === 0 && <p className={css.suave}>Todavía no tienes facturas.</p>}
        <ul className={css.facturas}>
          {facturas.data?.map((f) => (
            <li key={f.id}>
              <div>
                <strong>{f.numero}</strong>
                <span>{f.lineas[0]?.concepto}</span>
              </div>
              <span className={css.fecha}>{diaRelativo(f.fechaEmision)}</span>
              <span className={css.importe}>{formatoEuros(f.total)}</span>
              <button
                type="button"
                onClick={() =>
                  descargarFactura(f).catch((e: Error) =>
                    avisar({ tipo: 'error', titulo: e.message }),
                  )
                }
                aria-label={`Descargar la factura ${f.numero} en PDF`}
              >
                <Download size={16} aria-hidden /> PDF
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Membresía activa: anillo con las horas que quedan este mes. */
function Actual({ m }: { m: MiMembresia }) {
  const total = m.plan.horasIncluidas;
  const fraccion = total ? m.horasDisponibles / total : 0;
  const R = 52;
  const C = 2 * Math.PI * R;
  return (
    <section className={css.tarjetaActual} aria-labelledby="titulo-actual">
      <div
        className={css.anillo}
        role="img"
        aria-label={`Te quedan ${m.horasDisponibles} de ${total} horas este mes`}
      >
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={R} className={css.pista} />
          <motion.circle
            cx="60"
            cy="60"
            r={R}
            className={css.progreso}
            strokeDasharray={C}
            initial={{ strokeDashoffset: C }}
            animate={{ strokeDashoffset: C * (1 - fraccion) }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <span className={css.horas}>
          <strong>{m.horasDisponibles}</strong> h<small>de {total}</small>
        </span>
      </div>
      <div>
        <p className={css.etiqueta}>Plan actual</p>
        <h2 id="titulo-actual">{m.plan.nombre}</h2>
        <ul className={css.ventajas}>
          <li>
            <Check size={16} aria-hidden /> {m.horasConsumidas} h usadas este mes
          </li>
          {m.plan.descuentoReservas > 0 && (
            <li>
              <Check size={16} aria-hidden /> {Math.round(m.plan.descuentoReservas * 100)} % de
              descuento en lo que reserves de más
            </li>
          )}
          <li>
            <Check size={16} aria-hidden /> Se renueva {diaRelativo(m.fechaFin)} (
            {formatoEuros(m.plan.precioMensual, true)}/mes)
          </li>
        </ul>
      </div>
    </section>
  );
}

function TarjetaPlan({ plan, actual }: { plan: TipoPlan; actual: boolean }) {
  const contratar = useContratarPlan();
  const navegar = useNavigate();
  const avisar = useAvisos();
  return (
    <li className={`${css.plan} ${actual ? css.esActual : ''}`}>
      <h3>{plan.nombre}</h3>
      <p className={css.precio}>
        {plan.precioMensual === 0 ? (
          'Sin cuota'
        ) : (
          <>
            {formatoEuros(plan.precioMensual, true)}
            <small>/mes</small>
          </>
        )}
      </p>
      <p className={css.suave}>{plan.descripcion}</p>
      {actual ? (
        <span className={css.marcaActual}>
          <Check size={16} aria-hidden /> Tu plan
        </span>
      ) : (
        <button
          type="button"
          disabled={contratar.isPending}
          onClick={async () => {
            try {
              const { urlPago } = await contratar.mutateAsync(plan.id);
              if (urlPago) navegar(urlPago);
              else
                avisar({
                  tipo: 'exito',
                  titulo: `Ahora pagas por horas`,
                  texto: 'Sin cuota mensual.',
                });
            } catch (e) {
              avisar({
                tipo: 'error',
                titulo: 'No se ha podido cambiar de plan',
                texto: e instanceof Error ? e.message : undefined,
              });
            }
          }}
        >
          {plan.precioMensual === 0 ? 'Pasar a pagar por horas' : `Cambiar a ${plan.nombre}`}
        </button>
      )}
    </li>
  );
}
