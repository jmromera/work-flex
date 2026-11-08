import { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import css from './Grafico.module.css';

/**
 * Color de los datos: cobre validado con la guía de visualización (luminosidad, saturación
 * suficiente para no leerse gris y contraste 3:1 sobre el fondo lino). Una sola serie por
 * gráfico: un solo color, sin leyenda (el título dice qué es).
 */
const DATO = '#B8702F';
const TINTA_SUAVE = '#6B5647';
const REJILLA = '#EADFD1';

export interface Punto {
  etiqueta: string;
  valor: number;
}

interface Props {
  titulo: string;
  datos: Punto[];
  tipo?: 'barras' | 'area';
  /** Formato del valor (eje y tooltip). */
  formato: (n: number) => string;
  /** Nombre de la columna del valor en la tabla. */
  medida: string;
  /** Barras horizontales (para pocas categorías con nombre largo). */
  horizontal?: boolean;
  alto?: number;
}

/** Gráfico de una serie, con tooltip y tabla de datos accesible. */
export function Grafico({
  titulo,
  datos,
  tipo = 'barras',
  formato,
  medida,
  horizontal,
  alto = 220,
}: Props) {
  const id = useId();
  const ejeValor = {
    tickFormatter: formato,
    tick: { fill: TINTA_SUAVE, fontSize: 12 },
    axisLine: false,
    tickLine: false,
    width: 52,
  };
  const ejeCategoria = {
    dataKey: 'etiqueta',
    tick: { fill: TINTA_SUAVE, fontSize: 12 },
    axisLine: { stroke: REJILLA },
    tickLine: false,
  };
  const tooltip = (
    <Tooltip
      cursor={{ fill: 'rgb(184 112 47 / 0.08)', stroke: tipo === 'area' ? DATO : undefined }}
      content={({ active, payload, label }) =>
        active && payload?.length ? (
          <div className={css.tooltip}>
            <span>{label}</span>
            <strong>{formato(Number(payload[0].value))}</strong>
          </div>
        ) : null
      }
    />
  );

  return (
    <figure className={css.grafico} aria-labelledby={id}>
      <figcaption id={id} className={css.titulo}>
        {titulo}
      </figcaption>
      <div style={{ height: alto }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          {tipo === 'area' ? (
            <AreaChart data={datos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`${id}-relleno`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={DATO} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={DATO} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={REJILLA} />
              <XAxis {...ejeCategoria} minTickGap={24} />
              <YAxis {...ejeValor} />
              {tooltip}
              <Area
                type="monotone"
                dataKey="valor"
                stroke={DATO}
                strokeWidth={2}
                fill={`url(#${id}-relleno)`}
                activeDot={{ r: 5, stroke: '#FFFBF5', strokeWidth: 2 }}
              />
            </AreaChart>
          ) : (
            <BarChart
              data={datos}
              layout={horizontal ? 'vertical' : 'horizontal'}
              margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              barCategoryGap={horizontal ? '28%' : '18%'}
            >
              <CartesianGrid vertical={!!horizontal} horizontal={!horizontal} stroke={REJILLA} />
              {horizontal ? (
                <>
                  <XAxis type="number" {...ejeValor} />
                  <YAxis type="category" {...ejeCategoria} width={84} />
                </>
              ) : (
                <>
                  <XAxis {...ejeCategoria} />
                  <YAxis {...ejeValor} />
                </>
              )}
              {tooltip}
              <Bar
                dataKey="valor"
                fill={DATO}
                radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                maxBarSize={horizontal ? 26 : 34}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className={css.tabla}>
        <summary>Ver los datos</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{horizontal ? 'Categoría' : 'Periodo'}</th>
              <th scope="col">{medida}</th>
            </tr>
          </thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.etiqueta}>
                <td>{d.etiqueta}</td>
                <td>{formato(d.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
