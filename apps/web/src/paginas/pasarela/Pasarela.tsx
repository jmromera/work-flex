import { useMutation, useQuery } from '@tanstack/react-query';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { pedir } from '../../api/cliente';
import { formatoEuros } from '../../utilidades/formato';
import css from './Pasarela.module.css';

interface DatosPago {
  referencia: string;
  importe: number;
  concepto: string;
  estado: 'PENDIENTE' | 'COMPLETADO' | 'FALLIDO' | 'REEMBOLSADO';
  comercio: string;
}

/**
 * Página de la pasarela de pago simulada. En la realidad sería otra web (Stripe, Redsys):
 * por eso no lleva la cabecera de WorkFlex y tiene su propio estilo. WorkFlex nunca ve la tarjeta;
 * la pasarela solo nos avisa del resultado por webhook (firmado con HMAC).
 */
export default function Pasarela() {
  const { referencia = '' } = useParams();
  const [params] = useSearchParams();
  const reservaId = params.get('reserva');
  const membresiaId = params.get('membresia');
  const navegar = useNavigate();

  const pago = useQuery({
    queryKey: ['pasarela', referencia],
    queryFn: () => pedir<DatosPago>(`/api/v1/pasarela-simulada/${referencia}`),
    retry: 1,
  });
  const resolver = useMutation({
    mutationFn: (accion: 'pagar' | 'rechazar') =>
      pedir<{ estado: string }>(`/api/v1/pasarela-simulada/${referencia}/${accion}`, {
        method: 'POST',
      }),
    onSuccess: () =>
      navegar(
        reservaId
          ? `/reservas/${reservaId}?recien=1`
          : membresiaId
            ? '/plan?recien=1'
            : '/reservas',
        { replace: true },
      ),
  });

  return (
    <div className={css.fondo}>
      <main className={css.caja}>
        <header className={css.cabecera}>
          <span className={css.logo}>
            <ShieldCheck size={20} aria-hidden /> PasarelaPay
          </span>
          <span className={css.entorno}>Entorno de pruebas</span>
        </header>

        {pago.isPending && <p className={css.cargando}>Cargando el pago…</p>}
        {pago.isError && (
          <div className={css.cuerpo}>
            <h1>Este pago ya no está disponible</h1>
            <p>Ha caducado o ya se completó. Vuelve a WorkFlex para revisar tu reserva.</p>
            <button type="button" className={css.secundario} onClick={() => navegar('/reservas')}>
              Volver a WorkFlex
            </button>
          </div>
        )}

        {pago.data && (
          <div className={css.cuerpo}>
            <p className={css.comercio}>Pago a {pago.data.comercio}</p>
            <h1 className={css.importe}>{formatoEuros(pago.data.importe)}</h1>
            <p className={css.concepto}>{pago.data.concepto}</p>

            <fieldset className={css.tarjeta} disabled>
              <legend>
                <CreditCard size={16} aria-hidden /> Tarjeta de prueba
              </legend>
              <input value="4242 4242 4242 4242" readOnly aria-label="Número de tarjeta" />
              <div className={css.fila}>
                <input value="12/29" readOnly aria-label="Caducidad" />
                <input value="123" readOnly aria-label="CVC" />
              </div>
            </fieldset>

            <button
              type="button"
              className={css.pagar}
              disabled={resolver.isPending || pago.data.estado !== 'PENDIENTE'}
              onClick={() => resolver.mutate('pagar')}
            >
              <Lock size={16} aria-hidden />
              {resolver.isPending ? 'Procesando…' : `Pagar ${formatoEuros(pago.data.importe)}`}
            </button>
            <button
              type="button"
              className={css.secundario}
              disabled={resolver.isPending || pago.data.estado !== 'PENDIENTE'}
              onClick={() => resolver.mutate('rechazar')}
            >
              Simular rechazo del banco
            </button>

            <p className={css.nota}>
              Demo: no se cobra nada. La tarjeta la gestiona la pasarela; WorkFlex solo recibe el
              resultado, firmado, en su webhook.
            </p>
          </div>
        )}
        <footer className={css.pie}>Referencia {referencia}</footer>
      </main>
    </div>
  );
}
