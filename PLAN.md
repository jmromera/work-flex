# PLAN.md — Demo de WorkFlex

Plan de trabajo y decisiones técnicas de la demo. Requisitos completos en `docs/PROMPT-INICIAL.md`; diseño de referencia en `docs/diseno/`.

Prioridades (de mayor a menor): impacto visual → flujo de reserva de punta a punta → diseño del PDF reconocible en el código → paneles de gestor y admin. Lo demás, solo si sobra tiempo.

---

## 1. Fases

Al terminar cada fase: commit en español y parada para enseñar el resultado.

| Fase | Contenido | Se considera terminada cuando... |
|---|---|---|
| **0. Cimientos** | Monorepo (npm workspaces), NestJS y React vacíos pero arrancando, `docker-compose.yml` con PostgreSQL 16, Prisma con el esquema completo, migración con la restricción de exclusión, seed de demo, `/api/health`, Swagger en `/api/docs`, oxlint + Prettier + `strict`. | `docker compose up -d && npm install && npm run dev` levanta API y web; la base tiene los datos de demo; insertar a mano dos reservas solapadas falla en PostgreSQL. |
| **1. Visual** ⏸ | Ficha de dirección de arte, assets con Higgsfield, portada cinematográfica (8 ter) con datos reales, buscador y pantalla de resultados. Endpoints públicos de sedes, espacios, planes y disponibilidad. | La portada y los resultados se ven terminados en escritorio y móvil. **Parada para validar el aspecto.** |
| **2. Flujo estrella** | Login/registro (JWT), detalle con selector de franjas y precio en vivo, `POST /reservas` con doble comprobación y 409 con alternativas, pasarela simulada + webhook HMAC, confirmación con ticket QR, "Mis reservas" (modificar y cancelar con política de reembolso), tarea programada de caducidad. Pruebas de no solapamiento. | Una reserva se hace en ≤ 3 pasos desde Inicio; dos peticiones simultáneas a la misma franja: solo una gana (test con Testcontainers). |
| **3. Membresía** | Pantalla Plan, contratar/cambiar plan, descuento y horas incluidas aplicadas al reservar (flujo 5b sin pago), facturas descargables. | Reservar con el usuario con plan Flex aplica el 15 % o descuenta horas sin pasar por la pasarela. |
| **4. Paneles** | Panel del gestor (KPIs del día con contadores animados, ocupación por franja, próximas reservas, estado de espacios, bloqueos), validar QR, reportes del admin con Recharts y exportación CSV. | Los tres roles de demo tienen su pantalla útil. |
| **5. Publicar** | `render.yaml`, despliegue en Render (Frankfurt, plan free), dominio work-flex.es, README final con la tabla requisitos/patrones → código y la sección "Renovar la base de datos gratuita". | https://work-flex.es responde y `/api/health` da OK con la base. |

Si sobra tiempo: factura en PDF con pdfkit (si no entra en la Fase 3), gestión completa del admin (pantalla 12), GitHub Actions, modo oscuro "espresso".

---

## 2. Estructura del repositorio

```
work-flex/
├── package.json            scripts raíz: dev, build, test, lint (npm workspaces)
├── docker-compose.yml      PostgreSQL 16 para local
├── render.yaml             (Fase 5)
├── .node-version           24
├── apps/
│   ├── api/                NestJS
│   │   ├── prisma/         schema.prisma, migrations/, seed.ts
│   │   └── src/            un módulo por carpeta (ver §4)
│   └── web/                React + Vite
│       └── src/            paginas/, componentes/, api/, estilos/
└── docs/
    ├── diseno/             diagramas del trabajo (fuente de verdad)
    └── arte/               dirección de arte y originales de Higgsfield (no se despliegan)
```

En producción, NestJS sirve la API en `/api/v1` y el build de React (`apps/web/dist`) con fallback a `index.html` (`@nestjs/serve-static`). Un solo servicio.

---

## 3. Decisiones técnicas

| Tema | Decisión | Por qué |
|---|---|---|
| Node | **Node 24 LTS** en local y en Render (`.node-version` y `engines: ">=24"`). | Es la versión instalada en el equipo y es LTS; decidido con el autor (el enunciado decía 22). |
| Monorepo | **npm workspaces** (sin Turborepo ni Nx). | Suficiente para dos apps; nada que explicar. |
| Versiones | NestJS 12 (solo ESM), Prisma 7.10 (última estable; la 8 está en RC), TypeScript 6.0 en la API, React 19 (el enunciado decía 18; la API es la misma y todas las librerías la soportan), Vite 8. | Últimas estables a fecha de inicio. TypeScript 7 aún no lo soportan el CLI de Nest ni las herramientas de pruebas. |
| Calidad | **oxlint** + Prettier, `strict` en los dos `tsconfig`. | Es lo que generan hoy Nest y Vite (en lugar de ESLint), mucho más rápido y sin configuración extra. |
| Prisma 7 | Cliente generado en `src/generated/prisma`, conexión con el driver adapter `@prisma/adapter-pg`, configuración en `prisma7.config.ts`. El seed vive en `src/comun/seed/` y lo ejecuta la propia API al arrancar si la base está vacía. | `prisma migrate` ya no lanza el seed, y en Render tiene que ser automático. |
| Puertos locales | API en 3000, web en **5180** (el 5173 lo usa otro proyecto). | |
| IDs | **Enteros autoincrementales**. Las secuencias de `espacio` y `reserva` empiezan en 1001 y 88000. | El ejemplo del enunciado usa `espacioId: 1024` e `id: 88231`; así el ejemplo sale casi literal en la demo. El diagrama de clases dice UUID: lo explico como decisión de implementación. |
| Precios e IVA | `precio_hora` y `importe` son **precios finales con IVA incluido** (como se muestran al público en España). La factura y el desglose calculan base = total / 1,21 e IVA = total − base. | Así `25 €/h × 2 h = 50,00 €` coincide con el ejemplo `"importe": 50.00`. |
| Fechas y zona horaria | Todo en `timestamptz`. Las horas sin zona que llegan a la API (`"2026-10-13T10:00"`) se interpretan en la `zona_horaria` de la sede del espacio (las tres sedes: `Europe/Madrid`). Franjas en múltiplos de 30 min. | Cumple el formato literal del ejemplo y la parte de RNF-11 sobre zona horaria. |
| No solapamiento (RNF-02) | 1) Restricción `EXCLUDE USING gist` en una migración SQL de Prisma. 2) Transacción en `ReservaService` que vuelve a comprobar disponibilidad (y bloqueos) antes de insertar. 3) El error `23P01` de PostgreSQL se traduce a **409** con alternativas. | Es la doble comprobación del diagrama de secuencia; la base de datos tiene la última palabra ante peticiones simultáneas. |
| Entidades de dominio | Clases TS propias en `dominio/` de cada módulo (`Espacio` abstracta, `SalaReuniones`...). Los repositorios traducen Prisma ⇄ dominio. | Para que herencia, polimorfismo y State se vean en el código (lo pide la defensa). |
| Herencia en BD | Tabla única con discriminador (`usuario.rol`, `espacio.tipo`). | Lo pide el modelo de datos. |
| Pago simulado | La pantalla `/pasarela/:referencia` del SPA hace de pasarela externa. Al pulsar "Pagar" o "Simular rechazo", `PasarelaSimuladaAdapter` firma el resultado con **HMAC-SHA256** (`WEBHOOK_SECRET`) y llama de verdad a `POST /api/v1/pagos/webhook`, que valida la firma. | Se ve el webhook real con firma, como en el diagrama, y WorkFlex nunca toca datos de tarjeta (RNF-06). |
| Eventos (Observer) | `@nestjs/event-emitter`; `reserva.confirmada` se emite **después** del commit de la transacción. Listeners: factura, notificación (log + tabla), auditoría. | Patrón Observer del trabajo; evita efectos si la transacción falla. |
| Tareas programadas | `@nestjs/schedule`, cada minuto: PENDIENTE caducadas → CANCELADA; terminadas → COMPLETADA. | Flujo 7 del enunciado. |
| Auth | JWT de 8 h, bcrypt, `RolesGuard` con decorador `@Roles()`. Sin refresh tokens. | Fuera de alcance según §11. |
| Disponibilidad pública | `GET /espacios/disponibilidad` es público (el enunciado lo marca como de Cliente) para que la portada y la búsqueda funcionen sin iniciar sesión. Con sesión iniciada aplicará el descuento del plan (token opcional, Fase 3). | La búsqueda es el primer paso del flujo y lo primero que se enseña. |
| Errores | Filtro global → `{ "error": "...", "detalle": ... }`; el 409 de reservas devuelve `{ "error": "Franja ocupada", "alternativas": [...] }`. | Formato pedido. |
| Pruebas API | **Vitest** + Supertest + **Testcontainers** con PostgreSQL real. | Nest 12 ya genera los proyectos con Vitest (antes era Jest), y el enunciado lo prefería. |
| Pruebas web | Vitest, solo si hay algo que lo merezca (cálculo del desglose). | "Pruebas justas y útiles". |
| Estilos | **CSS Modules + variables CSS** (tokens de la paleta en `estilos/tokens.css`). Sin Tailwind ni librerías de componentes. | Estilo propio y tokens visibles para explicar la paleta. |
| Animación | Framer Motion para la app; **GSAP + ScrollTrigger + Lenis** solo en la portada (cargados con `React.lazy` para no pesar en el resto). Todo respeta `prefers-reduced-motion`. | Lo pide 8 bis / 8 ter. |
| Iconos y fuentes | Lucide; Fraunces (títulos) + Inter (texto) desde Google Fonts. | |
| Datos de servidor | TanStack Query con reintento y estado de "despertando el servidor" para el arranque en frío de Render. | §9. |

---

### Decisiones de la Fase 2

- **Cambiar de hora** (PATCH) solo permite una franja de la misma duración: así el precio no cambia y no hay que cobrar ni devolver diferencias.
- **Pasarela simulada**: guarda sus intenciones de pago en memoria, como un sistema externo. Si el servidor se reinicia a mitad de un pago, la reserva caduca a los 10 minutos y el espacio se libera.
- **Interbloqueos**: con muchas reservas simultáneas, PostgreSQL puede abortar una transacción por interbloqueo (40P01). Se trata igual que la restricción de exclusión: 409 "Franja ocupada".
- **Transiciones entre páginas**: solo fundido de entrada. Con animación de salida, la página saliente seguía montada viendo la URL nueva y redirigía por su cuenta (p. ej. al entrar o al salir de la sesión).
- La regla 3 pasos (RNF-08): 1) buscar en Inicio, 2) elegir espacio, 3) elegir franja y reservar; el pago ocurre en la pasarela externa.

### Decisiones de la Fase 3

- **Horas incluidas (flujo 5b)**: se usan solo si cubren la reserva entera; si no, se paga la reserva completa con el descuento del plan. En el detalle el cliente puede elegir no usarlas.
- **Consumo de horas atómico**: `UPDATE ... WHERE horas_consumidas + h <= horas_incluidas`, para que dos reservas simultáneas no gasten las mismas horas.
- **Nuevo estado PENDIENTE de la membresía** (migración): un plan de pago queda pendiente hasta que la pasarela confirma la primera cuota; entonces sustituye al anterior.
- **Renovación mensual automática** (`Membresia.renovar()`, tarea diaria y al arrancar): en la demo la cuota se da por cobrada; mantiene vivas las membresías de demo hasta enero de 2027.
- **Facturas en PDF** con pdfkit, generadas al vuelo (nunca en disco).

### Decisiones de la Fase 4

- **Regla de acceso como función pura** (`accesos/regla-acceso.ts`): se puede entrar desde 15 minutos antes del inicio hasta el fin, solo si la reserva está pagada y es de la sede del gestor. Validar dos veces el mismo QR no duplica la entrada ("Ya había entrado").
- **El QR lleva a `/acceso/WF-XXXXXXXX`**: si lo abre el personal se valida al momento; si lo abre otra persona solo se explica qué es, sin datos de la reserva. En el mostrador también se puede escanear con la cámara (`BarcodeDetector`) o escribir el código.
- **Bloqueos por mantenimiento**: se rechazan con 409 si pisan reservas activas; el presupuesto de disponibilidad ya los excluía.
- **Reportes** calculados en la API (máximo 92 días) y exportables a CSV con BOM y `;` para que Excel en español lo abra bien.
- **Gráficos**: una serie por gráfico con un solo color de datos validado (cobre `#B8702F` sobre lino), sin doble eje, con tooltip y tabla "Ver los datos" para accesibilidad.
- **Portada sin vídeos ni scroll retenido** (revisión tras publicar): se probó un recorrido de cámara controlado por el scroll y vídeos en las escenas, pero en monitores grandes se veían con poca calidad, pesaban y retener el scroll cansaba. Se volvió a fotografías fijas con `srcset` (hasta 2560 px) y la escena de la franja horaria se maneja con un deslizador, botones de ±30 min y «Ver el día».
- **Seed con 30 días de historial** y entradas registradas, para que paneles y reportes tengan datos desde el primer arranque.

### Decisiones de la Fase 5

- **Blueprint `render.yaml`**: web service `work-flex` y base `workflex-db`, gratis y en Frankfurt. `npm ci --include=dev` porque la compilación necesita Vite, Nest CLI y Prisma aunque `NODE_ENV=production`.
- **Arranque**: `prisma migrate deploy` y después la API; el seed se ejecuta solo si la base está vacía. Probado contra una base nueva (esquema, datos de demo, reserva con pago y webhook).
- **Pool de conexiones** limitado con `DB_POOL_MAX` (5 por defecto).
- **Caché HTTP**: `/assets` (con hash) un año e inmutable, `/media` una semana, `index.html` siempre revalidado, para ahorrar tráfico del plan gratuito.

### Ajustes para cuadrar con el trabajo (revisión v7, 16/11/2026)

- **Idempotency-Key** en `POST /reservas` y `POST /pagos` (apartado 7.3): interceptor global que actúa en las rutas marcadas con `@Idempotente()`; la respuesta se guarda en la tabla `clave_idempotencia` (por usuario y ruta, 24 h). Clave repetida = misma respuesta; con otro cuerpo, 422; si la primera sigue en curso, 409; si falla, la clave se libera. La web genera una clave por acción y reintenta con la misma.
- **`MetodoPago`**: la interfaz de pago se llama como en el diagrama de clases (antes `PasarelaPago`); la implementa `PasarelaSimuladaAdapter`.
- **Observabilidad mínima**: una línea de log por petición (método, ruta, código y milisegundos). Métricas y alertas quedan como propuesta.
- **CI**: GitHub Actions pasa lint, formato, pruebas unitarias, integración con PostgreSQL real y compilación; Render despliega solo si pasan (`autoDeployTrigger: checksPass`).

## 4. Módulos de la API y dónde se ve cada patrón

```
apps/api/src
├── comun/          PrismaService (Singleton), config, filtro de errores, guards JWT/roles
├── usuarios/       AuthController, UsuarioRepository; dominio: Usuario (abstracta) → Cliente, GestorSede, Administrador
├── membresias/     PlanMembresia, Membresia
├── sedes/          Sede, Espacio (abstracta) → PuestoFlexible, DespachoPrivado, SalaReuniones; EspacioFactory; Bloqueo
├── reservas/       ReservaService, DisponibilidadService, ReservaRepository; estados/ (State); PoliticaCancelacion (Strategy); precios/ EstrategiaPrecio (Strategy)
├── accesos/        RegistroAcceso, generación y validación de QR
├── pagos/          PagoService, MetodoPago (interfaz) + PasarelaSimuladaAdapter (Adapter), Factura + LineaFactura
├── reportes/       ocupación e ingresos, CSV
├── notificaciones/ listener de eventos + NotificacionFactory (Factory Method)
└── auditoria/      listener de eventos → tabla auditoria
```

Regla de arquitectura: un módulo solo usa los **servicios exportados** de otro o escucha sus **eventos**; nunca su repositorio.

Precio de cada subtipo de espacio (polimorfismo de `calcularPrecio`):
- `PuestoFlexible`: horas × precio/hora.
- `SalaReuniones`: horas × precio/hora (las de videoconferencia tienen una tarifa más alta en el seed).
- `DespachoPrivado`: horas × precio/hora con tope de jornada (a partir de 6 h se cobra la jornada completa).

Sobre ese precio base se encadenan las `EstrategiaPrecio`: descuento del plan y tarifa corporativa (empleados de una empresa).

---

## 5. Datos de demo (seed)

Se ejecuta solo si la base está vacía (también en producción, al arrancar).

- 3 sedes: Madrid, Barcelona, Valencia, abiertas de 08:00 a 20:00 (coincide con la línea de tiempo de la portada).
- ~8 espacios por sede de los tres tipos, con equipamiento (proyector, pizarra, pantalla, videoconferencia).
- 3 planes: Por horas, **Flex** (20 h, 15 % de descuento, todas las sedes) y Corporativo.
- 1 empresa y 4 usuarios (`admin@workflex.demo`, `gestor.madrid@workflex.demo`, `cliente@workflex.demo`, `empleado@empresa.demo`), contraseña `Demo1234!`.
- Unas cuantas reservas de hoy y de los próximos días para que la portada, el selector de franjas y los paneles no salgan vacíos. Como la fecha avanza, el seed las genera **relativas a hoy**, y la tarea programada (o un endpoint de "refrescar demo" para el admin) puede regenerarlas.

---

## 6. Assets con Higgsfield (Fase 1)

Primero escribo `docs/arte/direccion-de-arte.md` con el prefijo de estilo común y te enseño 1–2 imágenes clave antes de generar el resto (los vídeos consumen créditos). Si algo no sale bien con Higgsfield, el plan B es fotografía de Unsplash con crédito en el pie, para no bloquear la fase.

Presupuesto de peso de la portada: < 12 MB (MP4 H.264 + WebM, ≤ 1080p, sin audio, con póster). Necesito `ffmpeg` en local para recodificar; si no lo tienes, lo instalo con `winget`.

---

## 7. Fuera de alcance (irá también en el README)

Login con Google/Microsoft y 2FA, refresh tokens, pasarela de pago real, correo y push reales, reservas recurrentes y lista de espera (RF-08), NFC y tornos, auditoría detallada, facturación mensual corporativa, internacionalización. Caché Redis y cola de eventos del diagrama de arquitectura: en la demo se sustituyen por consultas directas y eventos en memoria (se explica en el README).

---

## 8. Decisiones confirmadas

IDs enteros, precios con IVA incluido y Node 24 (confirmado el 8/11/2026). Pruebas con Vitest en vez de Jest, porque Nest 12 ya lo trae por defecto. Créditos de Higgsfield: uso moderado, empezando por 1–2 imágenes clave.
