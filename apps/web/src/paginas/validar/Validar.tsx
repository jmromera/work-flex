import { Camera, CameraOff, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ErrorApi } from '../../api/cliente';
import { type ResultadoAcceso, useAccionesGestion } from '../../api/gestion';
import { useSesion } from '../../api/sesion';
import { TarjetaAcceso } from '../../componentes/acceso/TarjetaAcceso';
import { useAvisos } from '../../componentes/avisos/Avisos';
import css from './Validar.module.css';

/** API del navegador para leer códigos de barras/QR (Chrome y Edge; en otros, código a mano). */
interface DetectorQr {
  detect(fuente: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type ConstructorDetector = new (o: { formats: string[] }) => DetectorQr;
const Detector = (globalThis as unknown as { BarcodeDetector?: ConstructorDetector })
  .BarcodeDetector;

/** Validar acceso (pantalla 10): escanear el QR del cliente o escribir su código. */
export default function Validar() {
  const { usuario } = useSesion();
  const { validar } = useAccionesGestion();
  const avisar = useAvisos();
  const [codigo, setCodigo] = useState('');
  const [resultado, setResultado] = useState<ResultadoAcceso | null>(null);
  const [camara, setCamara] = useState(false);

  if (!usuario) return <Navigate to="/entrar?volver=/panel/validar" replace />;
  if (usuario.rol === 'CLIENTE') return <Navigate to="/" replace />;

  const comprobar = async (texto: string, metodo: 'QR' | 'RECEPCION') => {
    try {
      setResultado(await validar.mutateAsync({ codigo: texto, metodo }));
    } catch (e) {
      avisar({
        tipo: 'error',
        titulo: 'No se ha podido validar',
        texto: e instanceof ErrorApi ? e.message : undefined,
      });
    }
  };

  return (
    <div className={css.pagina}>
      <Link to="/panel" className={css.volver}>
        Volver al panel
      </Link>
      <h1>Validar acceso</h1>
      <p className={css.intro}>Escanea el QR del cliente o escribe el código que aparece debajo.</p>

      {Detector && (
        <div className={css.camara}>
          {camara ? (
            <Escaner
              onCodigo={(t) => {
                setCamara(false);
                void comprobar(t, 'QR');
              }}
              onError={(m) => {
                setCamara(false);
                avisar({ tipo: 'error', titulo: 'No se puede usar la cámara', texto: m });
              }}
            />
          ) : (
            <button type="button" className={css.botonCamara} onClick={() => setCamara(true)}>
              <Camera size={20} aria-hidden /> Escanear con la cámara
            </button>
          )}
          {camara && (
            <button type="button" className={css.secundario} onClick={() => setCamara(false)}>
              <CameraOff size={16} aria-hidden /> Cerrar la cámara
            </button>
          )}
        </div>
      )}

      <form
        className={css.formulario}
        onSubmit={(e) => {
          e.preventDefault();
          if (codigo.trim()) void comprobar(codigo, 'RECEPCION');
        }}
      >
        <label htmlFor="codigo">Código de acceso</label>
        <div className={css.fila}>
          <input
            id="codigo"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            placeholder="WF-XXXXXXXX"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" disabled={validar.isPending}>
            <ScanLine size={18} aria-hidden /> Validar
          </button>
        </div>
      </form>

      {resultado && (
        <TarjetaAcceso key={resultado.codigo + String(resultado.entrada)} resultado={resultado} />
      )}
    </div>
  );
}

/** Vídeo de la cámara trasera y lectura del QR cada 300 ms con BarcodeDetector. */
function Escaner({
  onCodigo,
  onError,
}: {
  onCodigo: (t: string) => void;
  onError: (m: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  // Las funciones van por ref: así la cámara se abre una vez y no se reinicia en cada render.
  const avisos = useRef({ onCodigo, onError });
  useEffect(() => {
    avisos.current = { onCodigo, onError };
  });

  useEffect(() => {
    let flujo: MediaStream | undefined;
    let temporizador: number | undefined;
    let terminado = false;
    const detector = new Detector!({ formats: ['qr_code'] });

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (f) => {
        flujo = f;
        if (!video.current || terminado) return;
        video.current.srcObject = f;
        await video.current.play();
        temporizador = window.setInterval(async () => {
          if (!video.current) return;
          const encontrados = await detector.detect(video.current).catch(() => []);
          const texto = encontrados[0]?.rawValue;
          if (texto && /WF-[A-Z2-9]{8}/i.test(texto)) avisos.current.onCodigo(texto);
        }, 300);
      })
      .catch(() =>
        avisos.current.onError('Comprueba que el navegador tiene permiso para usar la cámara.'),
      );

    return () => {
      terminado = true;
      window.clearInterval(temporizador);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className={css.visor}>
      <video ref={video} muted playsInline aria-label="Vista de la cámara para leer el QR" />
      <span className={css.marco} aria-hidden />
    </div>
  );
}
