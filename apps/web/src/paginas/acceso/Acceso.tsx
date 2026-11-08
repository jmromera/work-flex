import { QrCode } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { type ResultadoAcceso, useAccionesGestion } from '../../api/gestion';
import { useSesion } from '../../api/sesion';
import { TarjetaAcceso } from '../../componentes/acceso/TarjetaAcceso';
import css from './Acceso.module.css';

/**
 * Página a la que lleva el QR (https://work-flex.es/acceso/WF-XXXXXXXX).
 * - Si la abre un gestor (escaneando con el móvil del mostrador), se valida al momento.
 * - Si la abre cualquier otra persona, solo se explica qué es: no se enseñan datos de la reserva.
 */
export default function Acceso() {
  const { codigo = '' } = useParams();
  const { usuario } = useSesion();
  const esPersonal = usuario?.rol === 'GESTOR' || usuario?.rol === 'ADMIN';
  const { validar } = useAccionesGestion();
  const [resultado, setResultado] = useState<ResultadoAcceso | null>(null);
  const lanzado = useRef(false);

  useEffect(() => {
    if (!esPersonal || lanzado.current) return;
    lanzado.current = true; // una sola validación aunque React monte dos veces en desarrollo
    validar.mutate({ codigo, metodo: 'QR' }, { onSuccess: setResultado });
  }, [esPersonal, codigo, validar]);

  return (
    <div className={css.pagina}>
      {esPersonal ? (
        <>
          <h1>Acceso</h1>
          {validar.isPending && <p className={css.suave}>Validando {codigo}…</p>}
          {validar.isError && <p className={css.error}>{validar.error.message}</p>}
          {resultado && <TarjetaAcceso resultado={resultado} />}
          <Link to="/panel/validar" className={css.boton}>
            Validar otro código
          </Link>
        </>
      ) : (
        <section className={css.info}>
          <QrCode size={44} strokeWidth={1.5} aria-hidden />
          <h1>Código de acceso de WorkFlex</h1>
          <p className={css.codigo}>{codigo}</p>
          <p className={css.suave}>
            Enséñalo en la recepción de tu sede durante tu franja reservada. El equipo de la sede lo
            escaneará para registrar tu entrada.
          </p>
          <p className={css.suave}>
            ¿Trabajas en la sede?{' '}
            <Link to={`/entrar?volver=/acceso/${codigo}`}>Entra como gestor</Link> para validarlo.
          </p>
        </section>
      )}
    </div>
  );
}
