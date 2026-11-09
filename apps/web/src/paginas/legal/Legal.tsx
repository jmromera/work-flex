import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import d from './datos-legales.json';
import { RUTAS_LEGALES } from './enlaces';
import css from './Legal.module.css';

/**
 * Páginas legales de la demo (aviso legal, privacidad, cookies y términos). Es un proyecto académico sin
 * actividad comercial: los textos lo dicen claramente. Los datos del titular salen de datos-legales.json.
 * No sustituyen el consejo de un profesional: si la web pasara a ser un servicio real, habría que revisarlos.
 */

const Correo = ({ a = d.titular.email }: { a?: string }) => <a href={`mailto:${a}`}>{a}</a>;
const render = d.proveedores[0];

function Pagina({
  titulo,
  entradilla,
  children,
}: {
  titulo: string;
  entradilla: string;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${titulo} · WorkFlex`;
    return () => {
      document.title = 'WorkFlex: tu espacio, tu hora';
    };
  }, [titulo]);
  return (
    <article className={css.pagina}>
      <header className={css.cabecera}>
        <h1>{titulo}</h1>
        <p className={css.entradilla}>{entradilla}</p>
        <p className={css.fecha}>
          Última actualización: {d.fechaActualizacion} · versión {d.version}
        </p>
      </header>
      <aside className={css.demo} role="note">
        <strong>Esto es una demo académica.</strong> WorkFlex no es una empresa real: los espacios,
        los precios y los pagos son ficticios. Usa las cuentas de prueba o datos inventados.
      </aside>
      {children}
      <nav className={css.otras} aria-label="Otras páginas legales">
        {RUTAS_LEGALES.map((r) => (
          <Link key={r.a} to={r.a}>
            {r.texto}
          </Link>
        ))}
      </nav>
    </article>
  );
}

export function AvisoLegal() {
  return (
    <Pagina
      titulo="Aviso legal"
      entradilla={`Quién está detrás de ${d.sitio.dominio} y con qué reglas se usa.`}
    >
      <h2>Titular del sitio web</h2>
      <p>
        Datos del responsable de {d.sitio.dominio}, en la línea de lo que pide el artículo 10 de la
        Ley 34/2002 de servicios de la sociedad de la información (LSSI-CE):
      </p>
      <dl className={css.datos}>
        <dt>Responsable</dt>
        <dd>{d.titular.nombre}</dd>
        <dt>Condición</dt>
        <dd>{d.titular.condicion}</dd>
        <dt>Naturaleza</dt>
        <dd>{d.titular.proyecto}</dd>
        <dt>Correo electrónico</dt>
        <dd>
          <Correo />
        </dd>
      </dl>

      <h2>Qué es WorkFlex</h2>
      <p>
        WorkFlex es la maqueta funcional de una plataforma de reservas para una red de coworkings,
        hecha para presentar un trabajo de clase. La empresa «WorkFlex», sus sedes de Madrid,
        Barcelona y Valencia, sus espacios, tarifas y planes son <strong>inventados</strong>. Nada
        de lo que se reserve en la web da derecho a usar un espacio real, y no se cobra nada: la
        pasarela de pago es una simulación con una tarjeta de prueba fija.
      </p>
      <p>
        La demo estará disponible, como mínimo, hasta el {d.sitio.finDemo}. Después puede retirarse
        sin aviso.
      </p>

      <h2>Propiedad intelectual</h2>
      <p>
        El diseño, los textos y el código de la web son obra de su autor. Las imágenes y los vídeos
        de los espacios se han generado con inteligencia artificial para esta demo y no muestran
        lugares reales. Las marcas de terceros que puedan aparecer pertenecen a sus titulares.
      </p>

      <h2>Responsabilidad</h2>
      <p>
        Al ser una demo, no se garantiza que esté siempre disponible ni libre de errores, y los
        datos vuelven cada día a su estado inicial. Las condiciones de uso están en los{' '}
        <Link to="/terminos">términos de uso</Link>.
      </p>

      <h2>Ley aplicable</h2>
      <p>Este sitio se rige por la legislación española.</p>
    </Pagina>
  );
}

export function Privacidad() {
  return (
    <Pagina
      titulo="Política de privacidad"
      entradilla="Qué datos personales trata la demo, para qué, dónde están y cómo ejercer tus derechos."
    >
      <section className={css.resumen} aria-labelledby="resumen-privacidad">
        <h2 id="resumen-privacidad">En 5 puntos</h2>
        <ol>
          <li>
            Solo se tratan datos si <strong>creas una cuenta</strong>: nombre, email, contraseña
            (cifrada) y, si quieres, teléfono y NIF. Mejor usa datos inventados o las cuentas de
            prueba.
          </li>
          <li>Se usan solo para que la demo funcione: entrar, reservar y ver tus reservas.</li>
          <li>
            No hay publicidad, analítica ni cookies de seguimiento, y no se venden ni se ceden
            datos.
          </li>
          <li>Los datos están en servidores de la Unión Europea (Fráncfort).</li>
          <li>
            Se borran solos <strong>cada día</strong>: la demo vuelve cada madrugada a su estado
            inicial. Puedes pedir que se borren antes escribiendo a <Correo />.
          </li>
        </ol>
      </section>

      <h2>1. Quién es el responsable</h2>
      <p>
        {d.titular.nombre}, {d.titular.condicion.toLowerCase()}, autor del proyecto. Contacto:{' '}
        <Correo />. No hay delegado de protección de datos: para cualquier asunto, escribe a ese
        correo.
      </p>

      <h2>2. Qué datos tratamos</h2>
      <ul>
        <li>
          <strong>Cuenta</strong>: nombre, email y contraseña (guardada con bcrypt, nunca en claro).
          Si lo añades en tu perfil: teléfono y NIF (este solo aparece en las facturas de prueba).
        </li>
        <li>
          <strong>Uso de la demo</strong>: tus reservas (espacio, día y hora), los pagos simulados
          (importe y resultado; nunca datos de tarjeta), las facturas de prueba, las entradas
          registradas con el código QR y un registro interno de actividad (auditoría) con la fecha
          de cada operación.
        </li>
        <li>
          <strong>Registros técnicos del servidor</strong>: dirección IP, navegador y página
          solicitada, que guarda el proveedor de alojamiento para que el servicio funcione y sea
          seguro.
        </li>
      </ul>
      <p>
        Si solo visitas la web sin entrar, no se guarda ningún dato tuyo más allá de esos registros
        técnicos.
      </p>

      <h2>3. Para qué y con qué base legal</h2>
      <ul>
        <li>
          <strong>Que la demo funcione</strong> (crear tu cuenta, iniciar sesión, reservar, mostrar
          tus reservas y facturas): ejecución de las condiciones de uso que aceptas al registrarte
          (art. 6.1.b del RGPD).
        </li>
        <li>
          <strong>Seguridad y registros técnicos</strong>: interés legítimo en mantener el servicio
          protegido frente a abusos (art. 6.1.f del RGPD).
        </li>
      </ul>
      <p>
        No se toman decisiones automatizadas sobre ti, no se crean perfiles y no se envían correos:
        las notificaciones de la demo solo se registran en la base de datos.
      </p>

      <h2>4. Con quién se comparten</h2>
      <p>Con nadie, salvo el proveedor que aloja la web:</p>
      <div className={css.tabla}>
        <table>
          <thead>
            <tr>
              <th scope="col">Proveedor</th>
              <th scope="col">Para qué</th>
              <th scope="col">Dónde</th>
              <th scope="col">Garantías</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{render.nombre}</td>
              <td>{render.finalidad}</td>
              <td>{render.region}</td>
              <td>
                {render.garantia}{' '}
                <a href={render.dpa} rel="noopener noreferrer" target="_blank">
                  Ver su DPA
                </a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Las fuentes tipográficas se sirven desde el propio dominio, sin pedir nada a Google ni a
        otros servicios externos.
      </p>

      <h2>5. Cuánto tiempo se conservan</h2>
      <p>
        Como mucho, hasta el día siguiente: cada madrugada (a partir de las 4:00, hora de Madrid) la
        demo vuelve a su estado inicial y se borran todas las cuentas, reservas y demás datos
        creados por visitantes. Al terminar la demo (como mínimo el {d.sitio.finDemo}) se elimina
        por completo. Los registros técnicos los conserva el proveedor de alojamiento según su
        política.
      </p>

      <h2>6. Tus derechos</h2>
      <p>
        Puedes pedir el acceso, la rectificación, la supresión, la limitación, la portabilidad de
        tus datos u oponerte a su tratamiento escribiendo a <Correo /> desde el email de tu cuenta.
        Responderemos en un plazo máximo de {d.plazoRespuesta}. Si crees que no se han respetado tus
        derechos, puedes reclamar ante la{' '}
        <a href={d.autoridadControl.url} rel="noopener noreferrer" target="_blank">
          {d.autoridadControl.nombre}
        </a>
        .
      </p>

      <h2>7. Menores</h2>
      <p>La demo no está dirigida a menores de 14 años, que no deben crear una cuenta.</p>

      <h2>8. Seguridad</h2>
      <p>
        La web funciona siempre con HTTPS, las contraseñas se guardan cifradas con bcrypt, las
        sesiones caducan a las 8 horas y cada rol (cliente, gestor de sede, administración) solo ve
        lo que le corresponde.
      </p>
    </Pagina>
  );
}

export function Cookies() {
  return (
    <Pagina
      titulo="Política de cookies"
      entradilla="Qué guarda la web en tu navegador y por qué no hace falta pedirte permiso."
    >
      <h2>WorkFlex no usa cookies</h2>
      <p>
        Esta web no instala cookies propias ni de terceros: no hay analítica, publicidad, botones de
        redes sociales ni mapas o vídeos incrustados de otras webs. Por eso no verás ningún aviso
        para aceptar o rechazar cookies.
      </p>

      <h2>Lo único que se guarda: tu sesión</h2>
      <p>
        Cuando inicias sesión, la web guarda en el almacenamiento local de tu navegador (
        <code>localStorage</code>) lo imprescindible para que sigas dentro al cambiar de página:
      </p>
      <div className={css.tabla}>
        <table>
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Qué contiene</th>
              <th scope="col">Para qué</th>
              <th scope="col">Cuánto dura</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <code>workflex.token</code>
              </td>
              <td>Un token de sesión firmado</td>
              <td>Identificarte ante la API mientras estás dentro</td>
              <td>Hasta que sales o caduca (8 horas)</td>
            </tr>
            <tr>
              <td>
                <code>workflex.usuario</code>
              </td>
              <td>Tu nombre, email y rol (y teléfono, empresa o sede si los tienes)</td>
              <td>Mostrar tu nombre y tus menús sin volver a pedirlos</td>
              <td>Hasta que sales</td>
            </tr>
            <tr>
              <td>
                <code>workflex.acceso</code>
              </td>
              <td>Un «1» si has entrado con un enlace de acceso anticipado</td>
              <td>Enseñarte la demo mientras la web está en «Próximamente»</td>
              <td>Hasta que borres los datos del sitio</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Son estrictamente necesarios para el servicio que pides (entrar en tu cuenta o ver la demo
        con tu enlace de acceso), así que están exentos de consentimiento según el artículo 22.2 de
        la LSSI-CE. Los de la sesión se borran al pulsar «Salir». Todos se pueden borrar desde los
        ajustes de tu navegador (datos de sitios).
      </p>

      <h2>Si esto cambia</h2>
      <p>
        Si algún día se añadiera algo que necesite tu permiso (por ejemplo, analítica), se pedirá
        antes con un aviso que permita rechazarlo tan fácil como aceptarlo, y se actualizará esta
        página.
      </p>
    </Pagina>
  );
}

export function Terminos() {
  return (
    <Pagina
      titulo="Términos de uso"
      entradilla="Las reglas para usar la demo de WorkFlex. Al crear una cuenta, las aceptas."
    >
      <h2>1. Qué es y qué no es</h2>
      <p>
        WorkFlex es una demo académica gratuita. Las reservas, los planes de membresía, los pagos y
        las facturas son <strong>simulaciones</strong>: no dan derecho a usar ningún espacio, no
        generan ningún cobro y las facturas no tienen validez fiscal.
      </p>

      <h2>2. Tu cuenta</h2>
      <ul>
        <li>
          Puedes usar las cuentas de prueba que aparecen en la pantalla de entrar o crear la tuya.
          Si la creas, usa preferiblemente un nombre y un email inventados.
        </li>
        <li>No se permite crear cuentas a menores de 14 años.</li>
        <li>
          Las cuentas de prueba son compartidas: cualquiera puede ver y cambiar sus reservas. No
          guardes en ellas nada personal.
        </li>
      </ul>

      <h2>3. Uso correcto</h2>
      <p>No está permitido:</p>
      <ul>
        <li>usar la web para fines ilícitos o para suplantar a otras personas;</li>
        <li>
          intentar acceder a cuentas ajenas o a partes de la API para las que no tienes permiso;
        </li>
        <li>sobrecargar el servicio con peticiones automáticas o intentar dañarlo.</li>
      </ul>
      <p>El titular puede borrar cuentas o datos que incumplan estas reglas.</p>

      <h2>4. Disponibilidad y datos</h2>
      <p>
        La demo funciona en un servidor gratuito que se duerme tras un rato sin visitas (la primera
        carga puede tardar casi un minuto). Cada día vuelve a su estado inicial, así que lo que
        hagas en ella (reservas, cuentas nuevas, cambios) se borra a la mañana siguiente. Para que
        funcione para todos hay límites de uso: como mucho 10 reservas activas por cuenta, reservas
        hasta 90 días vista y un número máximo de peticiones por minuto. La demo puede cambiar o
        retirarse en cualquier momento, como pronto después del {d.sitio.finDemo}. No se garantiza
        que esté libre de errores.
      </p>

      <h2>5. Responsabilidad</h2>
      <p>
        Al tratarse de un ejercicio de clase gratuito y sin efectos reales, el titular no responde
        de los daños que pudieran derivarse de su uso, salvo en los casos en que la ley no permita
        excluir esa responsabilidad.
      </p>

      <h2>6. Privacidad</h2>
      <p>
        Cómo se tratan tus datos está en la <Link to="/privacidad">política de privacidad</Link>, y
        lo que se guarda en tu navegador, en la <Link to="/cookies">política de cookies</Link>.
      </p>

      <h2>7. Cambios, ley y contacto</h2>
      <p>
        Estos términos pueden actualizarse; la fecha de arriba indica la última versión. Se rigen
        por la legislación española. Para cualquier duda: <Correo />.
      </p>
    </Pagina>
  );
}
