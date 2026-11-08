# Prompt inicial para Claude Code: demo de WorkFlex

> Cómo usarlo: abre este repositorio en VS Code, inicia Claude Code y pega todo lo que hay debajo de la línea. El diseño completo del trabajo (diagramas PlantUML, imágenes y el texto de la V3) está en `docs/diseno/`.

---

Quiero que construyas una **demo funcional de WorkFlex**, una plataforma de reservas para una red de espacios de coworking. Es la implementación de un trabajo académico de Programación II e Ingeniería del Software, así que el código tiene que reflejar fielmente el diseño del trabajo (clases, patrones, arquitectura y endpoints que te describo abajo) y estar limpio, comentado en español donde aporte y fácil de explicar en una presentación.

Trabaja por fases (ver "Plan de trabajo"). Antes de escribir código, crea un `PLAN.md` con las fases y las decisiones técnicas, y espera mi visto bueno. Al terminar cada fase, haz commit con un mensaje claro en español y para a enseñarme lo hecho.

## 1. Contexto del problema

WorkFlex gestiona coworkings en varias ciudades con hojas de cálculo y correo, lo que provoca dobles reservas, carga administrativa y falta de trazabilidad. La plataforma debe permitir:

- O1. Reservar espacios en cualquier sede, con disponibilidad en tiempo real y **sin solapamientos**.
- O2. Gestionar membresías y el acceso a las sedes según el tipo de usuario y su plan.
- O3. Facturar y cobrar en línea.
- O4. Dar reportes de ocupación para la dirección.

## 1 bis. Qué es esta demo y qué importa

El entregable de la asignatura es un **documento PDF** de análisis y diseño. Esta web es un **extra visual** para enseñarlo en la presentación y ganar puntos: tiene que **verse espectacular y funcionar de verdad en el flujo principal**, no ser un producto completo. Prioridades, en este orden:

1. **Aspecto e impacto visual** (sección 8 bis): portada, búsqueda, detalle con selector de franjas y confirmación con QR.
2. **El flujo de reserva funcionando de punta a punta** con la regla de no solapamiento (la estrella del trabajo, RNF-02), membresía con descuento y pago simulado.
3. **Que se reconozca el diseño del PDF** en el código: módulos, clases del diagrama y patrones, para poder enseñarlo en 2 minutos.
4. Panel del gestor y reportes del administrador con gráficos (muy vistosos en una demo).

Lo demás, solo si sobra tiempo. No sobredimensiones: código claro y suficiente, sin capas ni configuraciones que no se vayan a enseñar.

## 2. Stack técnico

Todo en **TypeScript**, con dos carpetas: `apps/api` (backend) y `apps/web` (frontend), y un `package.json` raíz con scripts para levantar ambas.

- **Backend: Node 22 LTS + NestJS** (última estable).
  - Módulos, controladores, servicios e inyección de dependencias de Nest: reflejan la arquitectura por módulos y capas del trabajo.
  - **Prisma** como ORM con **PostgreSQL**. Migraciones con `prisma migrate` (nada de `db push` en producción). Lo que Prisma no modela (la restricción de exclusión, la extensión `btree_gist`) va en SQL dentro de la propia migración.
  - Validación de entrada con `class-validator`.
  - **@nestjs/swagger** para documentar la API en `/api/docs` (RNF-10).
  - Autenticación con **JWT** (caducidad de unas horas) y contraseñas con bcrypt.
  - `@nestjs/event-emitter` para eventos (Observer) y `@nestjs/schedule` para tareas programadas.
  - **qrcode** para el QR de acceso y **pdfkit** (o pdfmake) para la factura en PDF.
- **PostgreSQL 16** como base de datos (lo exige el diseño por las transacciones y la restricción de exclusión).
- **Frontend: React 18 + Vite + React Router**.
  - **TanStack Query** para datos del servidor (caché, estados de carga, refresco).
  - **Framer Motion** para animaciones y transiciones (ver sección 8 bis).
  - **React Hook Form + Zod** para formularios.
  - CSS propio con variables (CSS Modules o Tailwind configurado con la paleta del proyecto; sin librerías de componentes con estilo genérico tipo Material o Bootstrap, para que el estilo sea único).
  - **Recharts** para los gráficos de reportes.
  - **Mobile-first** y accesible (contraste, etiquetas, foco visible, navegación por teclado).
- **Un único servicio en producción**: NestJS sirve la API en `/api/v1` y el build estático de React (con fallback a `index.html` para las rutas del SPA), para que quepa en un solo web service de Render.
- **Pruebas**: **Vitest** (o Jest) en ambos lados, **Supertest** para la API y **Testcontainers** (PostgreSQL real) para reservas y solapamientos.
- **Local**: `docker-compose.yml` con PostgreSQL; `npm run dev` levanta API y web a la vez (Vite con proxy a la API).
- **Calidad**: ESLint + Prettier, `tsconfig` en modo `strict`.
- **Despliegue**: runtime Node nativo de Render (sin Docker) y `render.yaml` (Blueprint). Detalles en la sección 9.

## 3. Arquitectura: monolito modular

Sigue el apartado 7 del trabajo: un **monolito modular** con capas (controlador, servicio, repositorio) dentro de cada módulo de Nest. Los módulos solo se comunican a través de los servicios que exportan o de eventos, nunca accediendo al repositorio de otro módulo.

```
apps/api/src
├── usuarios        (Usuario, Cliente, GestorSede, Administrador, Empresa)
├── membresias      (PlanMembresia, Membresia)
├── sedes           (Sede, Espacio y subclases, Equipamiento, Bloqueo)
├── reservas        (Reserva, estados, política de cancelación)
├── accesos         (RegistroAcceso, QR)
├── pagos           (Pago, MetodoPago, pasarela simulada, Factura, LineaFactura)
├── reportes        (ocupación, ingresos, exportación CSV)
├── notificaciones  (listener de eventos; en la demo solo registra en log y en una tabla)
├── auditoria       (registro de acciones sensibles)
└── comun           (configuración, seguridad, manejo de errores, Prisma)
apps/web/src
├── paginas         (una carpeta por pantalla de la sección 8)
├── componentes     (tarjetas, selector de franjas, ticket QR, toasts...)
├── api             (cliente de la API y hooks de TanStack Query)
└── estilos         (tokens de la paleta, tipografía, animaciones)
```

Las entidades de dominio son **clases TypeScript** propias (no solo los tipos generados por Prisma), para que la herencia, las clases abstractas y el polimorfismo del diagrama de clases se vean en el código. Los repositorios traducen entre Prisma y esas clases.

## 4. Modelo de datos

Implementa este modelo en `schema.prisma` con migraciones de Prisma, y un script de seed (`prisma db seed`) para los datos de demo. IDs autoincrementales o UUID, a tu elección pero consistente. Fechas con `timestamptz` (`@db.Timestamptz`).

| Tabla | Campos principales | Notas |
|---|---|---|
| `empresa` | id, cif (único), razon_social | |
| `usuario` | id, nombre, email (único), password_hash, telefono, activo, rol (`CLIENTE`, `GESTOR`, `ADMIN`), nif, direccion_facturacion, empresa_id (FK opcional), sede_id (FK opcional, solo gestores) | Herencia Usuario → Cliente / GestorSede / Administrador en **tabla única** con columna `rol` |
| `plan_membresia` | id, nombre, precio_mensual, horas_incluidas, descuento_reservas, acceso_todas_sedes | |
| `membresia` | id, usuario_id, plan_id, fecha_inicio, fecha_fin, estado (`ACTIVA`, `SUSPENDIDA`, `CANCELADA`, `CADUCADA`), horas_consumidas | Membresía = contratación concreta de un plan (composición, no herencia) |
| `sede` | id, nombre, ciudad, direccion, horario_apertura, horario_cierre, zona_horaria | |
| `espacio` | id, sede_id, codigo, tipo (`PUESTO`, `DESPACHO`, `SALA`), capacidad, precio_hora, estado (`OPERATIVO`, `MANTENIMIENTO`, `FUERA_DE_SERVICIO`), zona, num_puestos, precio_mensual, tiene_videoconferencia | Herencia Espacio → PuestoFlexible / DespachoPrivado / SalaReuniones en **tabla única** con discriminador `tipo`; el repositorio usa `EspacioFactory` para instanciar la subclase. Composición con la sede |
| `equipamiento` + `espacio_equipamiento` | id, nombre, descripcion | N:M (agregación) |
| `bloqueo` | id, espacio_id, inicio, fin, motivo, creado_por | Bloqueo por mantenimiento (HU-05) |
| `reserva` | id, cliente_id, espacio_id, inicio, fin, estado (`PENDIENTE`, `CONFIRMADA`, `EN_CURSO`, `COMPLETADA`, `CANCELADA`), importe, codigo_acceso, expira_en | Ver restricción de no solapamiento |
| `pago` | id, reserva_id (opc.), membresia_id (opc.), factura_id (opc.), importe, estado (`PENDIENTE`, `COMPLETADO`, `FALLIDO`, `REEMBOLSADO`), referencia_pasarela, fecha | |
| `factura` + `linea_factura` | numero, fecha_emision, base_imponible, iva, total / concepto, cantidad, precio_unitario | Factura compuesta de líneas. IVA 21 % |
| `registro_acceso` | id, cliente_id, sede_id, reserva_id (opc.), entrada, salida, metodo (`QR`, `NFC`, `RECEPCION`) | |
| `auditoria` | id, usuario_id, accion, entidad, entidad_id, detalle (jsonb), fecha | RF-17 |

**Regla clave (RNF-02): nunca dos reservas confirmadas o pendientes solapadas sobre el mismo espacio.** Garantízalo en la propia base de datos, con SQL dentro de una migración de Prisma:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE reserva ADD CONSTRAINT reserva_sin_solape
  EXCLUDE USING gist (espacio_id WITH =, tstzrange(inicio, fin, '[)') WITH &&)
  WHERE (estado IN ('PENDIENTE','CONFIRMADA','EN_CURSO'));
```

Además, el servicio vuelve a comprobar la disponibilidad dentro de la transacción antes de guardar (doble comprobación del diagrama de secuencia) y traduce la violación de la restricción a **409 Conflict** con alternativas.

**Datos de demo** (seed de Prisma, que se ejecuta automáticamente si la base está vacía, también en `prod`): 3 sedes (Madrid, Barcelona, Valencia), unos 8 espacios por sede de los tres tipos, equipamiento (proyector, pizarra, pantalla, videoconferencia), 3 planes (Por horas, Flex con 20 h y 15 % de descuento en todas las sedes, Corporativo), una empresa, y usuarios de prueba: `admin@workflex.demo`, `gestor.madrid@workflex.demo`, `cliente@workflex.demo` y `empleado@empresa.demo`, todos con contraseña `Demo1234!` (documentada en el README; es una demo).

## 5. Patrones de diseño (deben verse en el código)

Cada patrón con una clase o carpeta reconocible y un comentario breve que diga qué problema resuelve, para poder enseñarlo en la defensa:

- **MVC / capas**: controladores → servicios → repositorios en cada módulo de Nest.
- **Repository**: una clase repositorio por agregado (`ReservaRepository`...) que envuelve Prisma; los servicios dependen de una interfaz, no de Prisma.
- **Factory Method**: `EspacioFactory` crea el subtipo de Espacio según `tipo`; `NotificacionFactory` crea la notificación según el evento.
- **Strategy**: `EstrategiaPrecio` (tarifa base, descuento del plan, tarifa corporativa) combinables por composición; `PoliticaCancelacion` (reembolso completo con más de 24 h, sin reembolso con menos).
- **State**: ciclo de vida de `Reserva` con una clase por estado y transiciones válidas (no se cancela una reserva COMPLETADA; PENDIENTE caduca a los 10 minutos si no se paga).
- **Observer**: evento `reserva.confirmada` (`@nestjs/event-emitter`) que dispara factura, QR, notificación y auditoría, emitido solo después de que la transacción se confirme.
- **Adapter**: interfaz `PasarelaPago` con un `PasarelaSimuladaAdapter`; preparado para añadir Stripe sin tocar el resto.
- **Singleton**: `PrismaService` y la configuración como providers de Nest (singleton por defecto en el contenedor de inyección de dependencias; explicarlo en un comentario).
- **Polimorfismo**: clase abstracta `Espacio` con `calcularPrecio(inicio, fin)` abstracto, implementado por cada subclase.

## 6. API REST (`/api/v1`, JSON, documentada con OpenAPI)

Autenticación con **JWT** (caducidad de unas horas). El frontend React usa la misma API. Códigos HTTP estándar, paginación en listados, validación de entrada y errores en formato `{ "error": "...", "detalle": ... }`.

| Método | Endpoint | Descripción | Rol |
|---|---|---|---|
| POST | `/api/v1/auth/login` | Inicia sesión y devuelve un token | Público |
| POST | `/api/v1/auth/registro` | Alta de cliente | Público |
| GET | `/api/v1/sedes?ciudad={ciudad}` | Lista sedes | Público |
| GET | `/api/v1/sedes/{id}/espacios` | Espacios de una sede | Público |
| GET | `/api/v1/espacios/disponibilidad?sedeId&fecha&desde&hasta&tipo&capacidad` | Espacios libres con su precio final | Cliente |
| POST | `/api/v1/reservas` | Crea reserva PENDIENTE (201, o 409 con alternativas) | Cliente |
| GET | `/api/v1/reservas?estado={estado}` | Reservas del usuario | Cliente |
| PATCH | `/api/v1/reservas/{id}` | Modifica franja (revalida disponibilidad) | Cliente |
| DELETE | `/api/v1/reservas/{id}` | Cancela aplicando la política de cancelación | Cliente |
| GET | `/api/v1/planes` | Planes disponibles | Público |
| POST | `/api/v1/membresias` | Contrata o cambia de plan | Cliente |
| POST | `/api/v1/pagos` | Inicia el pago en la pasarela simulada | Cliente |
| POST | `/api/v1/pagos/webhook` | Confirmación de la pasarela (firma HMAC con secreto de entorno) | Pasarela |
| GET | `/api/v1/facturas/{id}/pdf` | Descarga la factura | Cliente |
| POST | `/api/v1/accesos/validar` | Valida un código QR y registra la entrada | Gestor / dispositivo |
| POST | `/api/v1/espacios/{id}/bloqueos` | Bloquea un espacio por mantenimiento | Gestor |
| GET | `/api/v1/reportes/ocupacion?desde&hasta&sedeId` | Ocupación por sede, tipo y franja (+ `?formato=csv`) | Admin |

Ejemplo que debe cumplirse literalmente:

```
POST /api/v1/reservas
{ "espacioId": 1024, "inicio": "2026-10-13T10:00", "fin": "2026-10-13T12:00" }
201 Created  → { "id": 88231, "estado": "PENDIENTE", "importe": 50.00 }
409 Conflict → { "error": "Franja ocupada", "alternativas": [1031, 1040] }
```

## 7. Flujo principal: reservar un espacio (CU-03)

Implementa exactamente el diagrama de secuencia del trabajo:

1. El cliente busca por sede, fecha, franja y tipo; ve solo espacios libres (sin reservas activas ni bloqueos, y dentro del horario de la sede) con su precio final.
2. Elige espacio y confirma.
3. El servicio, en una transacción, vuelve a comprobar la disponibilidad y crea la reserva **PENDIENTE** con `expira_en = ahora + 10 min`. Si está ocupado: 409 y alternativas (otros espacios del mismo tipo en la sede, o la misma sala en franjas cercanas).
4. Si el cliente tiene membresía vigente: se aplica el descuento del plan, y si la reserva cabe en sus horas incluidas no se pide pago (flujo 5b) y pasa directamente a CONFIRMADA.
5. Si hay que pagar: pantalla de **pasarela simulada** (botones "Pagar" y "Simular rechazo"). La pasarela llama al webhook. WorkFlex nunca ve datos de tarjeta.
6. Pago aceptado → reserva CONFIRMADA, factura generada, código QR activo y notificación (evento asíncrono). Pago rechazado o caducado → CANCELADA y el espacio queda libre.
7. Una tarea programada (`@Scheduled`) cancela las PENDIENTE caducadas y pasa a COMPLETADA las reservas terminadas.

## 8. Pantallas (SPA React responsive, mobile-first)

Basadas en los wireframes del trabajo. Barra inferior en móvil con cuatro secciones: **Inicio, Reservas, Plan, Perfil**.

Cliente:
1. **Login / registro**.
2. **Inicio**: buscador (sede, fecha, franja, tipo) y, arriba, la próxima reserva con su **QR** visible sin tener que ir al correo.
3. **Resultados**: tarjetas de espacios libres con capacidad, equipamiento y precio final (con descuento del plan si aplica).
4. **Detalle y franja**: datos del espacio, selector de franja, desglose de precio (base, descuento, IVA, total) antes de confirmar.
5. **Pago y confirmación**: pasarela simulada y pantalla de éxito con QR. Una reserva se completa en **3 pasos o menos** desde Inicio (RNF-08).
6. **Reservas**: próximas e historial, modificar y cancelar (indicando si habrá reembolso).
7. **Plan**: membresía actual, horas consumidas, cambiar de plan, facturas descargables.
8. **Perfil**: datos personales y de facturación, empresa.

Gestor de sede (panel de escritorio):
9. **Panel de sede**: indicadores del día (ocupación %, reservas de hoy, entradas), ocupación por franja horaria, lista de próximas reservas con acciones rápidas, estado de cada espacio y creación de bloqueos.
10. **Validar acceso**: introducir o escanear un código QR y registrar la entrada.

Administrador:
11. **Reportes**: ocupación por sede, tipo de espacio y franja, e ingresos, en un rango de fechas, con gráfico (Recharts) y **exportación CSV**.
12. **Gestión**: alta y edición de sedes, espacios, tarifas y planes.

Mensajes de error que proponen alternativas (si la franja se ocupa, sugerir espacios u horas cercanas).

## 8 bis. Identidad visual: elegante, madera y café, muy dinámica

La web tiene que dar la sensación de un coworking cálido y de calidad, no de un panel de administración genérico. Es lo primero que verá el tribunal, así que dedícale cuidado.

**Paleta** (defínela como variables CSS en `:root` y úsala en todo; comprueba contraste WCAG AA del texto):

| Token | Uso | Color orientativo |
|---|---|---|
| `--espresso` | Texto principal, cabecera, pie | `#2B1D14` |
| `--cafe` | Botones primarios, enlaces | `#6F4E37` |
| `--nogal` | Hover, bordes destacados | `#8B5E3C` |
| `--roble` | Acentos, iconos, gráficos | `#B08354` |
| `--caramelo` | Llamadas a la acción secundarias, badges | `#C8915A` |
| `--crema` | Fondo general | `#F6EFE6` |
| `--lino` | Tarjetas y superficies | `#FFFBF5` |
| `--salvia` | Estado "libre" / éxito (verde apagado que combine con la madera) | `#7A8B6F` |
| `--terracota` | Errores, "ocupado" | `#B5543C` |

Modo oscuro opcional ("espresso"): fondo `#1E1510`, superficies `#2B1D14`, texto crema.

**Tipografía**: una serif elegante para títulos (Fraunces o Playfair Display, de Google Fonts) y una sans limpia para el texto (Inter o DM Sans). Títulos grandes y con aire, buen interlineado.

**Materiales y detalles**: texturas sutiles de madera o papel en fondos de secciones destacadas (CSS o imagen muy ligera), esquinas redondeadas suaves, sombras cálidas y difusas (con tono marrón, no gris), iconos de línea fina (Lucide o Phosphor). Fotografías de coworkings con madera y luz natural (Unsplash, con crédito en el pie) para la portada y las sedes.

**Portada pública** (`/`, en https://work-flex.es): hero a pantalla completa con foto, titular en serif y el buscador de reservas encima; sección de sedes con tarjetas de cada ciudad; tipos de espacio (puesto, despacho, sala) con iconos; planes de membresía en tarjetas con el plan Flex destacado; "cómo funciona" en 3 pasos; pie con contacto. Es la entrada a la demo y debe impresionar.

**Dinamismo** (que se note vivo, pero con gusto):
- Animaciones de entrada al hacer scroll (fade + desplazamiento corto) en secciones y tarjetas.
- Hover con elevación y ligero zoom de la foto en las tarjetas de espacios y sedes.
- Búsqueda y filtros con TanStack Query: los resultados se actualizan al cambiar un filtro, con transición suave (Framer Motion `AnimatePresence` / `layout`) y esqueletos de carga.
- Transiciones entre páginas con Framer Motion.
- Selector de franjas horarias visual (rejilla de horas con estados libre/ocupado/seleccionado) en el detalle del espacio.
- Desglose de precio que se recalcula al momento al cambiar la franja.
- Contadores animados en el panel del gestor y en reportes; gráficos de Recharts con la paleta madera.
- Confirmación de reserva con una animación breve y el QR apareciendo en una tarjeta tipo "ticket".
- Toasts para avisos y errores (por ejemplo, franja recién ocupada con alternativas en un clic).
- Respeta `prefers-reduced-motion`: sin animaciones para quien las tenga desactivadas.
- Sin más librerías de las necesarias: Framer Motion, CSS transitions e `IntersectionObserver` bastan. Divide el bundle por rutas (`React.lazy`) para que la portada cargue rápido.

Antes de construir todas las pantallas, haz primero la portada y la pantalla de resultados con este estilo y párate para que dé el visto bueno al aspecto.

## 8 ter. Portada cinematográfica: "Tu día en WorkFlex"

La portada pública (https://work-flex.es) no es una landing tradicional: es un **anuncio interactivo corto** que se recorre con el scroll. El "producto" es el espacio de trabajo y la idea que lo hace único es **la franja horaria**: en WorkFlex reservas exactamente el hueco que necesitas. Todas las interacciones tienen que contar eso. Nada de elementos flotando al azar ni efectos genéricos de IA.

### Concepto visual

Un día completo en un coworking WorkFlex, del primer café a la última luz. Madera de nogal y roble, cuero, latón, plantas, tazas de café, luz natural cálida que cambia con la hora (amanecer dorado → mediodía claro → atardecer ámbar → noche con lámparas). Siempre la misma dirección de arte: paleta de la sección 8 bis, óptica de 35 mm, poca profundidad de campo, movimientos de cámara lentos (dolly o travelling), sin personas mirando a cámara, sin texto ni logos dentro de las imágenes.

### Guion de scroll (escenas)

1. **Hero, 8:00 h.** Vídeo a pantalla completa en bucle sin cortes: una puerta de madera se abre a un coworking bañado de luz de mañana y vapor de café. Titular en serif ("Tu espacio. Tu hora.") y el **buscador de reservas** (ciudad, fecha, franja) encima del vídeo, ya funcional.
2. **La franja horaria (momento interactivo clave).** Al hacer scroll, una línea de tiempo de 8:00 a 20:00 se fija en pantalla (sticky) y el scroll avanza la hora: la luz de la escena cambia (vídeo controlado por scroll o fundido entre 3-4 fotogramas del mismo plano a distintas horas) y unos indicadores muestran espacios libres y ocupados reales de una sede de demo según la hora. El usuario entiende sin leer que reserva por franjas y que nunca habrá dos personas en el mismo sitio.
3. **Tres espacios, tres escenas.** Puesto flexible, sala de reuniones y despacho privado. Cada uno entra con una transición continua desde la escena anterior (la cámara "camina" hacia él). Movimiento tipo 3D: el espacio gira ligeramente con el scroll (vídeo de órbita lenta controlado por scroll, o capas con parallax), y aparecen sus datos reales de la API (capacidad, equipamiento, precio/hora) en una tarjeta de madera y lino.
4. **Las sedes.** Madrid, Barcelona y Valencia: un plano de cada sede con la luz de su ciudad; al pasar el ratón o tocar, se ve cuántos espacios hay libres hoy. Clic → resultados de esa sede.
5. **Tu plan.** Las tarjetas de membresía se colocan como tarjetas sobre una mesa de madera; el plan Flex destacado. Al elegir uno, la tarjeta se gira en 3D y muestra horas incluidas y descuento.
6. **Tu acceso.** El ticket con QR se "imprime" y gira en 3D: así accederás a la sede. Llamada a la acción final: "Reserva tu primera hora".
7. **Cierre, 20:00 h.** El mismo coworking de noche con lámparas encendidas, pie de página con contacto.

### Assets con Higgsfield

Usa el plugin/conector de **Higgsfield** para generar los assets antes de maquetar. Define primero una **ficha de dirección de arte** (`docs/arte/direccion-de-arte.md`) con el estilo común de todos los prompts (los de arriba) y úsala como prefijo en cada generación para mantener la coherencia; reutiliza la misma imagen de referencia o semilla cuando la herramienta lo permita. Lista mínima:

- Imagen clave del coworking (referencia de estilo para todo lo demás).
- Vídeo hero: puerta que se abre a la sala, luz de mañana, bucle limpio de 6-8 s.
- El mismo plano a 4 horas del día (mañana, mediodía, atardecer, noche) para la escena de la franja horaria.
- Tres vídeos de órbita lenta o travelling: puesto flexible, sala de reuniones, despacho privado.
- Una imagen por sede (Madrid, Barcelona, Valencia) con la misma estética.
- Textura de madera de nogal y de papel/lino para fondos.

Guarda los originales en `docs/arte/` (no se despliegan) y versiones optimizadas en `apps/web/public/media/`.

### Implementación

- **GSAP + ScrollTrigger** para la narrativa por scroll (escenas fijadas, vídeo controlado por scroll, transiciones) y **Lenis** para el scroll suave. Framer Motion sigue para la UI de la aplicación (resultados, reservas, paneles).
- Vídeo controlado por scroll: codifica esos clips con todos los fotogramas clave (`ffmpeg -g 1`) o usa secuencias de imágenes WebP en un canvas; precarga la escena siguiente para que **no haya saltos ni tirones**.
- Transiciones sin cortes: encadena el último fotograma de una escena con el primero de la siguiente, o funde con la luz.
- **Rendimiento y peso**: MP4 H.264 + WebM, 1080p como máximo (720p en móvil), sin audio, `poster` en cada vídeo, carga diferida de las escenas que no se ven. Objetivo: menos de 12 MB en total para la portada. El plan gratuito de Render solo incluye 5 GB de tráfico al mes.
- **Móvil**: versión simplificada (imágenes y fundidos en lugar de vídeo controlado por scroll si va lento), tipografía fluida con `clamp()`.
- **Accesibilidad**: con `prefers-reduced-motion`, sin scroll animado ni vídeos en movimiento (se muestran los pósters y el contenido igual); el buscador y los enlaces siempre accesibles con teclado.
- Los datos que aparecen en la portada (sedes, espacios libres, precios, planes) vienen de la API real, no son decorado.

## 9. Despliegue en Render

Objetivo: **un web service Node + una base de datos Render Postgres**, definidos en `render.yaml`:

- Web service con `runtime: node`, región **Frankfurt**, nombre `work-flex`, `healthCheckPath: /api/health`.
- `buildCommand`: `npm ci && npx prisma generate && npm run build` (compila la API y la web). `startCommand`: `npx prisma migrate deploy && node apps/api/dist/main.js`, y el seed se ejecuta solo si la base está vacía.
- Fija la versión de Node con `engines` en `package.json` (o `.node-version`).
- Base de datos Render Postgres en la misma región; `DATABASE_URL` con `fromDatabase` (`connectionString`). Pool pequeño (`connection_limit=5` en la URL).
- Secretos por variables de entorno (`JWT_SECRET`, `WEBHOOK_SECRET` con `generateValue: true`), nunca en el repositorio.
- La app escucha en el puerto de la variable `PORT` y en `0.0.0.0`.
- Nada de ficheros en disco local: PDF y QR se generan al vuelo (el disco de Render se pierde al reiniciar).
- Sin SMTP: las notificaciones solo se registran (Render gratuito bloquea los puertos de correo). Deja la interfaz preparada para un proveedor de correo por API.
- Plan: **`plan: free` en ambos** (decidido). La demo tiene que estar viva hasta el **30 de enero de 2027**, y la base de datos gratuita de Render caduca a los 30 días, así que habrá que recrearla un par de veces. Prepáralo para que sea trivial:
  - Al arrancar con una base de datos vacía, las migraciones crean el esquema y el seed carga los datos de demo automáticamente, sin pasos manuales.
  - La conexión se toma solo de `DATABASE_URL`, para que cambiar de base de datos sea solo actualizar la variable y redesplegar.
  - Añade al README una sección "Renovar la base de datos gratuita" con los pasos en el panel de Render (crear la nueva, cambiar la variable de entorno, redesplegar, borrar la antigua).
  - `/api/health` comprueba también la base de datos, para detectar en seguida si ha caducado.
- La demo se publicará en el dominio propio **work-flex.es** (y `www.work-flex.es`), que se añadirá como custom domain en Render. Nada de URLs absolutas codificadas: usa `APP_BASE_URL` (por defecto `https://work-flex.es`) para enlaces del QR, facturas y webhook.
- El servidor gratuito se duerme tras 15 minutos sin visitas: que la portada muestre algo útil rápido y que el frontend gestione bien la primera petición lenta (estado de carga, reintento).

## 10. Calidad y entregables del repositorio

- `README.md` en español: qué es, captura de pantalla, enlace a https://work-flex.es, usuarios de prueba, cómo arrancar en local (`docker compose up -d` + `npm install` + `npm run dev`), cómo desplegar en Render y una tabla corta que relacione los requisitos y patrones del trabajo con dónde están en el código.
- `.gitignore` de Node, `.editorconfig` y `.vscode/extensions.json` (ESLint, Prettier, Prisma, Docker, PlantUML).
- Pruebas justas y útiles: no solapamiento (incluidas dos peticiones simultáneas a la misma franja: solo una gana), cálculo de precio con descuento y transiciones de estado de la reserva. Nada más salvo que sobre tiempo.
- GitHub Actions sencillo (typecheck, tests y build) solo al final, si sobra tiempo.

## 11. Fuera de alcance de la demo (decirlo en el README)

Login con Google/Microsoft y doble factor (RNF-05 queda en contraseña con hash + roles), refresh tokens (basta un JWT con caducidad de unas horas), pasarela de pago real, correo y notificaciones push reales, reservas recurrentes y lista de espera (RF-08), NFC y tornos, auditoría detallada (basta registrar las reservas y pagos en una tabla), facturación mensual corporativa, internacionalización (solo español).

Opcionales si sobra tiempo: factura en PDF, exportación CSV, gestión completa de sedes y planes desde el panel del administrador.

## 12. Plan de trabajo por fases

1. **Fase 0**: `PLAN.md`, estructura del proyecto (NestJS + React), docker-compose, Prisma con el esquema, la restricción de exclusión y el seed. Arranca en local.
2. **Fase 1 (visual)**: ficha de dirección de arte y assets con Higgsfield, portada cinematográfica (sección 8 ter), buscador y resultados con datos reales de la API. **Para aquí para que valide el aspecto.**
3. **Fase 2 (flujo estrella)**: login, detalle con selector de franjas y precio en vivo, reserva con no solapamiento y 409 con alternativas, pago simulado, confirmación con QR, "Mis reservas" con cancelación. Pruebas de no solapamiento.
4. **Fase 3 (membresía)**: planes, contratar plan, descuento y horas incluidas aplicados en la reserva.
5. **Fase 4 (paneles)**: panel del gestor (ocupación del día, próximas reservas, bloqueos, validar QR) y reportes del administrador con gráficos.
6. **Fase 5 (publicar)**: `render.yaml`, despliegue en Render, dominio work-flex.es y README final.

Empieza por la Fase 0 y el `PLAN.md`.
