import { Download } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { leerToken } from '../../api/cliente';
import { useReporte } from '../../api/gestion';
import { useSedes } from '../../api/hooks';
import { useSesion } from '../../api/sesion';
import { useAvisos } from '../../componentes/avisos/Avisos';
import { Grafico } from '../../componentes/datos/Grafico';
import { Indicador } from '../../componentes/datos/Indicador';
import { ahoraEnMadrid, sumarDias } from '../../utilidades/fechas';
import { formatoEuros, NOMBRE_TIPO } from '../../utilidades/formato';
import css from './Reportes.module.css';

const pct = (n: number) => `${Math.round(n)} %`;
const euros = (n: number) => formatoEuros(Math.round(n), true);
const diaCorto = (f: string) => {
  const [, m, d] = f.split('-');
  return `${Number(d)}/${Number(m)}`;
};
const RANGOS = [
  { dias: 7, texto: '7 días' },
  { dias: 30, texto: '30 días' },
  { dias: 90, texto: '90 días' },
];

/** Reportes del administrador (pantalla 11): ocupación e ingresos con gráficos y exportación CSV. */
export default function Reportes() {
  const { usuario } = useSesion();
  const hoy = ahoraEnMadrid().fecha;
  const [hasta, setHasta] = useState(hoy);
  const [desde, setDesde] = useState(sumarDias(hoy, -29));
  const [sedeId, setSedeId] = useState(0);
  const sedes = useSedes();
  const reporte = useReporte(desde, hasta, sedeId || undefined, usuario?.rol === 'ADMIN');
  const avisar = useAvisos();

  if (!usuario) return <Navigate to="/entrar?volver=/reportes" replace />;
  if (usuario.rol !== 'ADMIN') return <Navigate to="/" replace />;

  const r = reporte.data;
  const exportar = async () => {
    const q = new URLSearchParams({ desde, hasta, formato: 'csv' });
    if (sedeId) q.set('sedeId', String(sedeId));
    const res = await fetch(`/api/v1/reportes/ocupacion?${q}`, {
      headers: { Authorization: `Bearer ${leerToken()}` },
    });
    if (!res.ok) return avisar({ tipo: 'error', titulo: 'No se ha podido exportar' });
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = `ocupacion_${desde}_${hasta}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={css.pagina}>
      <header className={css.cabecera}>
        <h1>Reportes</h1>
        <p>Ocupación e ingresos de la red, por sede, tipo de espacio y franja horaria.</p>
      </header>

      {/* Filtros en una sola fila, encima de los gráficos */}
      <div className={css.filtros} role="group" aria-label="Filtros del reporte">
        <div className={css.rangos}>
          {RANGOS.map((x) => {
            const activo = desde === sumarDias(hoy, -(x.dias - 1)) && hasta === hoy;
            return (
              <button
                key={x.dias}
                type="button"
                aria-pressed={activo}
                className={activo ? css.activo : ''}
                onClick={() => {
                  setHasta(hoy);
                  setDesde(sumarDias(hoy, -(x.dias - 1)));
                }}
              >
                {x.texto}
              </button>
            );
          })}
        </div>
        <label>
          Desde
          <input
            type="date"
            value={desde}
            max={hasta}
            onChange={(e) => e.target.value && setDesde(e.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={hasta}
            min={desde}
            onChange={(e) => e.target.value && setHasta(e.target.value)}
          />
        </label>
        <label>
          Sede
          <select value={sedeId} onChange={(e) => setSedeId(Number(e.target.value))}>
            <option value={0}>Todas</option>
            {sedes.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.ciudad}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={css.exportar} onClick={() => void exportar()}>
          <Download size={16} aria-hidden /> Exportar CSV
        </button>
      </div>

      {reporte.isError && <p className={css.error}>{reporte.error.message}</p>}

      <section
        className={css.indicadores}
        aria-label="Totales del periodo"
        style={{ opacity: reporte.isPlaceholderData ? 0.6 : 1 }}
      >
        <Indicador etiqueta="Ocupación media" valor={r?.totales.ocupacion ?? 0} formato={pct} />
        <Indicador etiqueta="Horas reservadas" valor={r?.totales.horas ?? 0} />
        <Indicador etiqueta="Reservas" valor={r?.totales.reservas ?? 0} />
        <Indicador
          etiqueta="Ingresos"
          valor={r?.totales.ingresos ?? 0}
          formato={euros}
          detalle="IVA incluido"
        />
      </section>

      <div className={css.rejilla}>
        <div className={css.ancho}>
          <Grafico
            titulo="Ingresos por día"
            medida="Ingresos"
            tipo="area"
            datos={(r?.porDia ?? []).map((d) => ({
              etiqueta: diaCorto(d.fecha),
              valor: d.ingresos,
            }))}
            formato={euros}
          />
        </div>
        <div className={css.ancho}>
          <Grafico
            titulo="Ocupación por día"
            medida="Ocupación"
            tipo="area"
            datos={(r?.porDia ?? []).map((d) => ({
              etiqueta: diaCorto(d.fecha),
              valor: d.ocupacion,
            }))}
            formato={pct}
            alto={180}
          />
        </div>
        <Grafico
          titulo="Ocupación por sede"
          medida="Ocupación"
          horizontal
          datos={(r?.porSede ?? []).map((s) => ({ etiqueta: s.sede, valor: s.ocupacion }))}
          formato={pct}
          alto={170}
        />
        <Grafico
          titulo="Ocupación por tipo de espacio"
          medida="Ocupación"
          horizontal
          datos={(r?.porTipo ?? []).map((t) => ({
            etiqueta: NOMBRE_TIPO[t.tipo].split(' ')[0],
            valor: t.ocupacion,
          }))}
          formato={pct}
          alto={170}
        />
        <div className={css.ancho}>
          <Grafico
            titulo="Ocupación por franja horaria"
            medida="Ocupación"
            datos={(r?.porFranja ?? []).map((f) => ({ etiqueta: f.hora, valor: f.ocupacion }))}
            formato={pct}
          />
        </div>
      </div>
    </div>
  );
}
