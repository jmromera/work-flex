<div align="center">

# ☕ WorkFlex

**Reserva un puesto, una sala o un despacho por horas. Solo el rato que lo necesitas.**

*Demo funcional del trabajo académico «Diseño de un Sistema de Gestión de Reservas para Espacios de Coworking» (Programación II e Ingeniería del Software, curso 2026-2027).*

![Node 24](https://img.shields.io/badge/Node-24-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![NestJS 12](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![Pruebas](https://img.shields.io/badge/pruebas-37%20unitarias%20%2B%2014%20integraci%C3%B3n-2a9d4b)
![Estado](https://img.shields.io/badge/estado-publicada-B8702F)
![CI](https://github.com/jmromera/work-flex/actions/workflows/pruebas.yml/badge.svg)

<img src="docs/capturas/01-portada.jpg" alt="Portada de WorkFlex: «Tu espacio. Tu hora.» con el buscador de reservas sobre una foto de la sala" width="860">

### [🌐 Abrir la demo: work-flex.es](https://work-flex.es) · [📘 Probar la API: work-flex.es/api/docs](https://work-flex.es/api/docs)

**[🧭 Plan y decisiones](PLAN.md)** · **[📐 Diseño del trabajo](docs/diseno/)** · **[🔌 La API en detalle](#-la-api)**

<sub>Ahora mismo work-flex.es muestra «Próximamente»: la demo completa se abre con el <a href="#próximamente-y-acceso-anticipado">enlace de acceso anticipado</a>. La documentación de la API es pública.</sub>

</div>

---

## Qué es

WorkFlex es la plataforma de reservas de una red ficticia de coworkings en **Madrid, Barcelona y Valencia**. El trabajo académico la diseña sobre el papel (requisitos, casos de uso, diagrama de clases, secuencias, modelo entidad-relación y arquitectura); esta web es la **demo que lo hace funcionar de verdad**, para enseñarlo en la presentación.

Tiene tres tipos de usuario, cada uno con su pantalla:

- **Cliente**: busca un espacio, elige una franja, paga en una pasarela simulada y recibe un ticket con código QR. Puede tener un plan de membresía con horas incluidas y descuento.
- **Gestor de sede**: ve la ocupación del día, registra entradas validando el QR y bloquea espacios por mantenimiento.
- **Administración**: consulta la ocupación y los ingresos de toda la red, con gráficos y exportación a CSV.

> **La regla que nunca se rompe:** no puede haber dos reservas activas solapadas sobre el mismo espacio. La comprueba el servicio **y** la garantiza PostgreSQL con una restricción de exclusión, así que ni dos peticiones simultáneas pueden saltársela.

## Lo más interesante, en 30 segundos

| | |
|---|---|
| 🔒 **Sin solapes, garantizado por la base de datos** | Restricción `EXCLUDE USING gist` sobre `tstzrange(inicio, fin)`. Una prueba lanza reservas simultáneas contra un PostgreSQL real: solo una gana y las demás reciben un 409 con espacios alternativos. |
| 🧩 **El diseño del trabajo se ve en el código** | **MVC**, el patrón principal del trabajo (controladores REST, servicios y dominio, y React como vista), y **Adapter** con la interfaz `MetodoPago` del diagrama de clases. Además, las clases abstractas del diagrama (`Usuario`, `Espacio`) y otros patrones de apoyo (Repository, Factory Method, Strategy, State, Observer y Singleton) en archivos que se pueden señalar en la presentación. |
| 🔁 **Sin reservas ni cobros duplicados** | `POST /reservas` y `POST /pagos` aceptan la cabecera **`Idempotency-Key`**: si el usuario pulsa dos veces o la red reenvía la petición, la API devuelve la respuesta original en lugar de repetir la operación. |
| 💳 **Pago como en la vida real, sin cobrar nada** | La reserva queda pendiente, la pasarela (simulada) avisa por **webhook firmado con HMAC** y solo entonces se confirma. Si no se paga en 10 minutos, caduca y libera el espacio. |
| 🎟️ **Del QR a la puerta** | El ticket lleva un QR que el gestor escanea con la cámara del móvil: la API comprueba sede, estado, pago y horario, y registra la entrada una sola vez. |
| 📊 **Paneles con datos de verdad** | Los datos de demo incluyen 30 días de historial (~1 200 reservas y ~800 entradas), así que los indicadores y gráficos nunca salen vacíos. |
| 📘 **API documentada y que se prueba en vivo** | [`/api/docs`](https://work-flex.es/api/docs) es un Swagger con todas las rutas, sus parámetros, ejemplos y respuestas. Con «Authorize» y un token de las cuentas de prueba se puede reservar desde ahí mismo (RNF-10). |
| 🎨 **Portada cuidada** | Fotografía generada con IA siguiendo una ficha de dirección de arte (madera, café y latón) y una escena interactiva que muestra la ocupación real de una sede a cada hora del día. |

---

## Índice

1. [Recorrido por la demo](#-recorrido-por-la-demo)
2. [Usuarios de prueba](#-usuarios-de-prueba)
3. [Arquitectura](#️-arquitectura)
4. [Qué pasa cuando reservas](#-qué-pasa-cuando-reservas)
5. [Del trabajo al código](#-del-trabajo-al-código)
6. [La regla de no solapamiento](#-la-regla-de-no-solapamiento)
7. [Precios, planes y cancelaciones](#-precios-planes-y-cancelaciones)
8. [Acceso con QR, paneles y reportes](#-acceso-con-qr-paneles-y-reportes)
9. [Datos y persistencia](#-datos-y-persistencia)
10. [La API](#-la-api)
11. [Diseño de la interfaz](#-diseño-de-la-interfaz)
12. [Calidad: pruebas y accesibilidad](#-calidad-pruebas-y-accesibilidad)
13. [Seguridad y privacidad](#-seguridad-y-privacidad)
14. [Despliegue en Render](#-despliegue-en-render)
15. [Arrancarlo en local](#️-arrancarlo-en-local)
16. [Estructura del repositorio](#️-estructura-del-repositorio)
17. [Estado y fuera de alcance](#-estado-y-fuera-de-alcance)

---

## 🧭 Recorrido por la demo

| | |
|---|---|
| <img src="docs/capturas/02-franja-horaria.jpg" alt="Escena de la franja horaria con el reloj y el plano de la sede" width="420"> | **1. Portada.** La escena «Reservas la hora, no el día» muestra la sede de Madrid a cada hora: un deslizador (o el botón «Ver el día») mueve el reloj, cambia la luz de la sala y el plano dice qué espacios están libres u ocupados **con las reservas reales de hoy**. |
| <img src="docs/capturas/04-resultados.jpg" alt="Resultados de la búsqueda con tarjetas de espacios y precio" width="420"> | **2. Buscar.** Sede, día, franja, tipo de espacio y personas. Solo salen los espacios **libres en toda la franja**, con el precio ya calculado (IVA incluido y descuento del plan si hay sesión). |
| <img src="docs/capturas/05-detalle-franjas.jpg" alt="Detalle de un espacio con la rejilla de franjas y el resumen del precio" width="420"> | **3. Elegir la hora.** Rejilla de franjas de media hora (verde libre, rayado ocupado) y desglose del precio en vivo. Reservar son **3 pasos desde la portada** (RNF-08). |
| <img src="docs/capturas/06-mis-reservas.jpg" alt="Mis reservas con estados, QR y botones de cambiar y cancelar" width="420"> | **4. Pagar y mis reservas.** La pasarela simulada confirma (o rechaza) el pago y aparece el ticket con el QR. En «Mis reservas» se ve el QR, se cambia la hora o se cancela con la política de reembolso. |
| <img src="docs/capturas/07-plan.jpg" alt="Pantalla del plan con horas incluidas, cambio de plan y facturas" width="420"> | **5. Plan de membresía.** Horas incluidas del mes, cambio de plan (pasando por la pasarela) y facturas en PDF generadas al momento. |
| <img src="docs/capturas/08-panel-gestor.jpg" alt="Panel del gestor con indicadores, ocupación por hora y agenda" width="420"> | **6. Gestor.** Indicadores del día con contadores animados, ocupación por hora, agenda con «Registrar entrada», estado de cada espacio y bloqueos por mantenimiento. |
| <img src="docs/capturas/09-validar.jpg" alt="Pantalla de validar acceso con el campo del código" width="420"> | **7. Validar el QR.** Con la cámara del móvil (`BarcodeDetector`) o escribiendo el código. Responde «Puede pasar», «Ya había entrado» o «No puede pasar» con el motivo. |
| <img src="docs/capturas/10-reportes.jpg" alt="Reportes con indicadores y gráfico de ingresos por día" width="420"> | **8. Administración.** Ocupación e ingresos por día, sede, tipo de espacio y franja horaria, con filtros y exportación a CSV que Excel abre bien. |

Para ver el **409 con alternativas**: deja una franja elegida, resérvala desde otra cuenta (u otra pestaña) y pulsa «Reservar» en la primera.

---

## 👥 Usuarios de prueba

Todos con la contraseña `Demo1234!` (es una demo). En la pantalla de entrar hay un botón para cada uno.

| Usuario | Rol | Qué enseñar |
|---|---|---|
| `cliente@workflex.demo` (Lucía) | Cliente con plan **Flex** | Reservar usando las horas del plan (sin pasarela) o pagando con un 15 % de descuento; «Mis reservas»; facturas |
| `empleado@empresa.demo` (Javier) | Cliente de empresa, plan **Corporativo** | La tarifa corporativa encadenada al descuento del plan |
| `gestor.madrid@workflex.demo` | Gestor de la sede de Madrid | Panel de sede, validar QR, bloqueos (solo de su sede) |
| `admin@workflex.demo` | Administración | Reportes de toda la red y exportación CSV; también puede ver el panel de cualquier sede |

---

## 🏗️ Arquitectura

Un **monolito modular** (apartado 7.1 del trabajo): un único servicio Node (NestJS) sirve la API en `/api/v1` y la web compilada de React, para que quepa en un solo servicio gratuito de Render. Los módulos son los del trabajo (usuarios y membresías, sedes, reservas, pagos y facturación, accesos, reportes, notificaciones y auditoría) y solo se hablan por sus servicios exportados o por eventos.

Dentro, la aplicación sigue **MVC**, el patrón principal del apartado 5.2:

| Parte del MVC | En el trabajo | En el código |
|---|---|---|
| **Modelo** | Los datos y las reglas de negocio | Clases de dominio (`Reserva`, `Espacio`, `Membresia`…) con reglas como el no solapamiento o la política de cancelación, en los servicios y en `*/dominio/` |
| **Vista** | Lo que ve el usuario | La web en React (`apps/web`): pantallas del cliente, panel del gestor y reportes |
| **Controlador** | Recibe la petición, llama al modelo y elige la respuesta | Controladores REST de NestJS, p. ej. [`reservas.controller.ts`](apps/api/src/reservas/reservas.controller.ts): recibe `POST /reservas` y responde 201 o 409 |

La caché de disponibilidad, la cola de eventos y el API Gateway del diagrama de arquitectura son la propuesta para producción: aquí se sustituyen por consultas directas, eventos en memoria y un límite de peticiones dentro de la propia API (ver [qué es propuesta y qué está hecho](#qué-es-propuesta-y-qué-está-hecho)).

```mermaid
flowchart LR
    subgraph Navegador["🌐 Navegador"]
        WEB["React 19 + Vite<br/>TanStack Query · Framer Motion<br/>GSAP + Lenis en la portada"]
    end

    subgraph Render["☁️ Render · Frankfurt · un solo servicio Node"]
        direction TB
        CTRL["Controladores REST<br/>/api/v1 · Swagger en /api/docs"]
        SEG["Guard global<br/>JWT + roles · límite de peticiones<br/>registro · Idempotency-Key"]
        SRV["Servicios de dominio<br/>reservas · pagos · membresías<br/>accesos · reportes"]
        DOM["Dominio<br/>clases, estados, estrategias"]
        REPO["Repositorios<br/>(Prisma 7)"]
        EV(("Eventos<br/>en memoria"))
        OBS["Observadores<br/>notificaciones · auditoría"]
        PAS["MetodoPago<br/>← PasarelaSimuladaAdapter"]
        STATIC["Web estática<br/>(build de Vite)"]
    end

    DB[("PostgreSQL 16<br/>restricción de exclusión")]

    WEB -- "HTTPS + JSON" --> CTRL
    WEB -- "HTML, JS, imágenes" --> STATIC
    CTRL --> SEG --> SRV
    SRV --> DOM
    SRV --> REPO --> DB
    SRV -- "emite" --> EV --> OBS
    SRV --> PAS
    PAS -- "webhook firmado (HMAC)" --> CTRL
```

**Decisiones que se notan:**

- **Monorepo con npm workspaces**: `apps/api` (NestJS 12, solo ESM) y `apps/web` (React + Vite). En producción la API sirve el build de la web, con caché larga para los archivos con hash.
- **Regla de módulos**: un módulo solo usa los **servicios exportados** de otro o escucha sus **eventos**; nunca toca el repositorio de otro módulo.
- **Las entidades son clases propias**, no los tipos que genera Prisma: los repositorios traducen entre la base de datos y el dominio, para que la herencia y el polimorfismo del diagrama de clases existan en el código.
- **Los eventos se emiten después de confirmar la transacción**: si la reserva falla, nadie recibe un aviso de algo que no ocurrió.
- **Zona horaria explícita**: las sedes abren de 08:00 a 20:00 en `Europe/Madrid` y las horas sin zona se interpretan en la de la sede, para no depender de la zona del servidor.

---

## 🎫 Qué pasa cuando reservas

Es la secuencia «Reservar espacio» del trabajo, con el pago por webhook del flujo principal:

```mermaid
sequenceDiagram
    autonumber
    participant C as 👤 Cliente (web)
    participant API as 🖥️ API
    participant DB as 🐘 PostgreSQL
    participant P as 💳 Pasarela simulada

    C->>API: POST /reservas (espacio, inicio, fin) + Idempotency-Key
    Note over C,API: Si la petición llega dos veces con la misma clave,<br/>se devuelve la primera respuesta sin crear otra reserva
    API->>API: Calcula el precio (Strategy) y comprueba horario y bloqueos
    API->>DB: Transacción: ¿solapa con otra activa?
    alt Franja libre
        DB-->>API: INSERT reserva PENDIENTE (la restricción lo garantiza)
        API-->>C: 201 · reserva pendiente, caduca en 10 min
        C->>API: POST /pagos (reservaId) + Idempotency-Key
        API->>P: crea la intención de pago
        P-->>C: página de la pasarela
        C->>P: «Pagar»
        P->>API: POST /pagos/webhook (firma HMAC del cuerpo)
        API->>DB: Pago COMPLETADO · reserva CONFIRMADA · factura
        API-->>API: emite reserva.confirmada → notificación + auditoría
        C->>API: GET /reservas/:id/qr
        API-->>C: ticket con código WF-XXXXXXXX y QR
    else Franja ocupada (o carrera perdida)
        DB-->>API: violación de exclusión (23P01)
        API-->>C: 409 «Franja ocupada» + espacios alternativos libres
    end
```

Con un plan que tiene **horas incluidas** (flujo 5b del trabajo), la reserva se confirma sin pasar por la pasarela: las horas se descuentan con una actualización atómica (`horas_consumidas + h <= horas_incluidas`), para que dos reservas simultáneas no gasten las mismas horas.

---

## 🧩 Del trabajo al código

| Requisito o patrón del trabajo | Dónde está |
|---|---|
| **MVC** (patrón principal, apartado 5.2) | Controladores REST ([`reservas.controller.ts`](apps/api/src/reservas/reservas.controller.ts), [`pagos.module.ts`](apps/api/src/pagos/pagos.module.ts)…) → servicios y clases de dominio (modelo) → web en React (vista). Ver [Arquitectura](#️-arquitectura) |
| **Monolito modular** (apartado 7.1) | Un módulo de Nest por área en [`app.module.ts`](apps/api/src/app.module.ts); ninguno toca el repositorio de otro |
| **RNF-02**: sin reservas solapadas | Restricción `reserva_sin_solape` en [la migración inicial](apps/api/prisma/migrations/20261108160741_inicial/migration.sql) + comprobación en [`reservas.service.ts`](apps/api/src/reservas/reservas.service.ts); prueba de concurrencia en [`reservas.e2e-spec.ts`](apps/api/test/reservas.e2e-spec.ts) |
| **Diagrama de clases**: herencia y polimorfismo | [`Usuario`](apps/api/src/usuarios/dominio/usuario.ts) (abstracta) → Cliente, GestorSede, Administrador · [`Espacio`](apps/api/src/sedes/dominio/espacio.ts) (abstracta) → PuestoFlexible, SalaReuniones, DespachoPrivado, cada uno con su `calcularPrecio` |
| **Secuencia «Reservar espacio»** | [`reservas.service.ts`](apps/api/src/reservas/reservas.service.ts) → [`pagos.service.ts`](apps/api/src/pagos/pagos.service.ts) → webhook → confirmación y QR |
| **Repository** | Clases abstractas como token de inyección + implementación con Prisma, p. ej. [`reserva.repository.ts`](apps/api/src/reservas/reserva.repository.ts) |
| **Factory Method** | [`espacio.factory.ts`](apps/api/src/sedes/dominio/espacio.factory.ts), `Usuario.desdeFila` y `NotificacionFactory` en [`notificaciones.module.ts`](apps/api/src/notificaciones/notificaciones.module.ts) |
| **Strategy** | [`estrategia-precio.ts`](apps/api/src/reservas/precios/estrategia-precio.ts) (tarifa base, descuento del plan, tarifa corporativa) y [`politica-cancelacion.ts`](apps/api/src/reservas/dominio/politica-cancelacion.ts) |
| **State** | [`estado-reserva.ts`](apps/api/src/reservas/estados/estado-reserva.ts): PENDIENTE → CONFIRMADA → EN_CURSO → COMPLETADA, o CANCELADA. Una transición no permitida lanza un error en vez de dejar datos incoherentes |
| **Observer** | Eventos de dominio ([`eventos.ts`](apps/api/src/comun/eventos.ts)) escuchados por notificaciones y por la [auditoría](apps/api/src/auditoria/auditoria.module.ts) |
| **Adapter** y **`MetodoPago`** (diagrama de clases, apartados 5.2 y 7.2) | [`metodo-pago.ts`](apps/api/src/pagos/pasarela/metodo-pago.ts) (la interfaz que usa WorkFlex) + [`pasarela-simulada.adapter.ts`](apps/api/src/pagos/pasarela/pasarela-simulada.adapter.ts). Añadir Stripe o Redsys es otro adaptador, sin tocar `PagosService` (abierto/cerrado) |
| **Idempotencia** (apartado 7.3) | [`idempotencia.ts`](apps/api/src/comun/idempotencia/idempotencia.ts) (interceptor + tabla `clave_idempotencia`) y `pedirIdempotente` en [`cliente.ts`](apps/web/src/api/cliente.ts); pruebas en [`reservas.e2e-spec.ts`](apps/api/test/reservas.e2e-spec.ts) |
| **Reserva PENDIENTE 10 minutos** (apartados 4.3 y 7.2) | `MINUTOS_PARA_PAGAR` en [`reserva.ts`](apps/api/src/reservas/dominio/reserva.ts) y la tarea que la caduca cada minuto en [`reservas.tareas.ts`](apps/api/src/reservas/reservas.tareas.ts) |
| **Observabilidad** (apartado 7.1) | [`registro-peticiones.ts`](apps/api/src/comun/observabilidad/registro-peticiones.ts): una línea de log por petición con método, ruta, código y tiempo |
| **Estrategia de pruebas** (apartado 7.4) | Unitarias con Vitest, integración y concurrencia contra PostgreSQL real, y CI en [`pruebas.yml`](.github/workflows/pruebas.yml). Ver [Calidad](#-calidad-pruebas-y-accesibilidad) |
| **Singleton** | [`prisma.service.ts`](apps/api/src/comun/prisma/prisma.service.ts): un solo cliente y un solo pool de conexiones para toda la aplicación |
| **Control de acceso** | [`regla-acceso.ts`](apps/api/src/accesos/regla-acceso.ts) (regla pura, con pruebas) y [`accesos.module.ts`](apps/api/src/accesos/accesos.module.ts) |
| **Membresías** (horas incluidas, flujo 5b) | [`membresias.service.ts`](apps/api/src/membresias/membresias.service.ts) y [`membresia.ts`](apps/api/src/membresias/dominio/membresia.ts) |
| **Reportes** | [`reportes.service.ts`](apps/api/src/reportes/reportes.service.ts) |
| **RNF-05**: seguridad | JWT + bcrypt + roles en [`seguridad.ts`](apps/api/src/comun/seguridad/seguridad.ts) |
| **RNF-08**: reservar en ≤ 3 pasos | Portada → espacio → franja y «Reservar» |
| **RNF-10**: API documentada | OpenAPI/Swagger en `/api/docs` |

Los diagramas originales del trabajo (clases, casos de uso, secuencia, modelo ER, arquitectura y wireframes) están en [`docs/diseno/`](docs/diseno/), en PlantUML y PNG.

### Qué es propuesta y qué está hecho

El trabajo diseña el sistema completo; la demo construye lo necesario para comprobar que ese diseño funciona. Esta tabla dice, punto por punto, qué parte del documento está en la demo y cuál es solo la propuesta para producción.

| Lo que dice el trabajo | En la demo | |
|---|---|---|
| Sin reservas solapadas: doble comprobación y restricción de exclusión (4.3, 5.1) | Igual que en el diseño | ✅ Hecho |
| Reserva PENDIENTE 10 minutos mientras se paga; si el webhook no llega, caduca (4.3, 7.2) | Igual que en el diseño | ✅ Hecho |
| `Idempotency-Key` en `POST /reservas` y `POST /pagos` (7.3) | Igual que en el diseño; la web reintenta con la misma clave | ✅ Hecho |
| MVC como patrón principal y Adapter con `MetodoPago` (5.2, 7.2) | Igual que en el diseño | ✅ Hecho |
| Monolito modular (7.1) | Igual que en el diseño | ✅ Hecho |
| API REST en `/api/v1` documentada con OpenAPI (7.3, RNF-10) | Swagger en [`/api/docs`](https://work-flex.es/api/docs) con los endpoints de la tabla 10 | ✅ Hecho |
| Pruebas unitarias, de integración y de concurrencia contra PostgreSQL real (7.4) | 37 unitarias y 14 de integración; la CI las pasa en cada cambio y Render no despliega si fallan | ✅ Hecho |
| Pruebas de extremo a extremo del flujo completo (7.4) | Se revisó cada fase en el navegador con Playwright, pero no hay una batería automática | 🟡 Parcial |
| Observabilidad: logs, métricas y alertas (7.1) | Una línea de log por petición, con su tiempo; Render guarda los logs | 🟡 Parcial (métricas y alertas, propuesta) |
| API Gateway que comprueba la identidad y limita las peticiones (7.1) | Lo hace la propia API: guard global con JWT y límite de peticiones por IP | 🟡 Simplificado |
| Caché de disponibilidad y cola de eventos (7.1) | Consultas directas y eventos en memoria | 🟡 Simplificado |
| Pasarela real (Stripe, Redsys o PayPal) (7.2) | Pasarela simulada con webhook firmado, detrás de la misma interfaz `MetodoPago` | 🟡 Simplificado |
| Inicio de sesión con OAuth 2.0 / OpenID Connect (RNF-05, 7.2) | Correo y contraseña (bcrypt), JWT de 8 horas y roles | 📄 Propuesta |
| Tiempos máximos de espera y reintentos con terceros (7.2) | No aplica: la pasarela es simulada | 📄 Propuesta |
| QR guardado en el móvil para enseñarlo sin conexión (6.3) | El QR se ve en «Mis reservas» con conexión | 📄 Propuesta |
| Correo y notificaciones push, reservas recurrentes y lista de espera, tornos (RF-08, RF-14, 7.2) | Las notificaciones se guardan en la base; el resto no está | 📄 Propuesta |

---

## 🔒 La regla de no solapamiento

Dos capas, porque cada una cubre lo que la otra no puede:

1. **En el servicio** (`ReservasService`): antes de insertar se buscan reservas activas que se crucen con la franja. Sirve para responder con un mensaje claro y **proponer alternativas**: otros espacios libres en esa franja y franjas cercanas del mismo espacio.
2. **En PostgreSQL**: aunque dos peticiones pasen la comprobación a la vez, solo una puede escribir:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "reserva" ADD CONSTRAINT "reserva_sin_solape"
  EXCLUDE USING gist ("espacio_id" WITH =, tstzrange("inicio", "fin", '[)') WITH &&)
  WHERE ("estado" IN ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO'));
```

- El rango `[)` (cerrado al principio, abierto al final) permite reservas **pegadas**: una que acaba a las 12:00 y otra que empieza a las 12:00 no chocan.
- Solo cuentan las reservas activas: las canceladas o completadas no bloquean.
- Los errores de la base (`23P01` de exclusión, `40P01` de interbloqueo, `P2028` de transacción) se traducen a un **409**, nunca a un 500.

La prueba de integración arranca un PostgreSQL de verdad con **Testcontainers**, lanza varias reservas simultáneas sobre la misma franja y comprueba que exactamente una gana.

---

## 💶 Precios, planes y cancelaciones

**Precio base por tipo de espacio** (polimorfismo de `calcularPrecio`):

- **Puesto flexible**: horas × precio por hora.
- **Sala de reuniones**: horas × precio por hora (las que tienen videoconferencia, más caras).
- **Despacho privado**: horas × precio por hora, con **tope de jornada**: a partir de 6 horas se cobra la jornada completa.

Sobre ese precio se encadenan las **estrategias** (`EstrategiaPrecio`): descuento del plan y tarifa corporativa para empleados de una empresa. Los precios llevan **IVA incluido** (21 %) y el desglose muestra base imponible e IVA.

**Planes de membresía**:

| Plan | Cuota | Incluye |
|---|---|---|
| Por horas | Sin cuota | Pagas cada reserva |
| **Flex** | 119 €/mes | 20 h al mes y 15 % de descuento en todas las sedes |
| Corporativo | 349 €/mes | Para equipos: 60 h al mes, 25 % de descuento y facturación a la empresa |

Un plan de pago queda **PENDIENTE** hasta que la pasarela confirma la primera cuota. Se renueva solo cada mes (en la demo la cuota se da por cobrada) y las facturas se generan en PDF al vuelo con pdfkit, sin guardarlas en disco.

**Cancelación** (Strategy `PoliticaCancelacion`): reembolso completo con más de 24 h de antelación. Cambiar de hora mantiene la duración y vuelve a pasar por la regla de no solapamiento.

---

## 🎟️ Acceso con QR, paneles y reportes

**Validar la entrada** (`POST /accesos/validar`, solo gestor o administración). Acepta el código o la URL completa del QR y aplica una regla pura con pruebas:

| Motivo de rechazo | Cuándo |
|---|---|
| `NO_EXISTE` | El código no corresponde a ninguna reserva |
| `OTRA_SEDE` | La reserva es de otra sede distinta a la del gestor |
| `CANCELADA` / `NO_PAGADA` | La reserva no está confirmada |
| `DEMASIADO_PRONTO` | Faltan más de 15 minutos para el inicio |
| `TERMINADA` | La franja ya ha acabado |

Si es válida, la reserva pasa a **EN_CURSO** y la entrada se registra **una sola vez**: escanear dos veces responde «Ya había entrado». El QR apunta a `/acceso/WF-XXXXXXXX`: si lo abre el personal se valida al momento; si lo abre otra persona, solo explica qué es, sin datos de la reserva.

**Panel de sede** (`GET /panel/sede`): ocupación, reservas, entradas e ingresos del día; ocupación por hora; agenda de las próximas reservas; estado de cada espacio y sus bloqueos. Un bloqueo que pisa reservas activas se rechaza con 409.

**Reportes** (`GET /reportes/ocupacion`, solo administración): totales, y ocupación e ingresos por sede, por tipo de espacio, por franja horaria y por día, para rangos de hasta 92 días. Con `formato=csv` se descarga un CSV con BOM, separador `;` y saltos CRLF, para que Excel en español lo abra sin tocar nada.

Los gráficos siguen una guía de visualización: **una serie por gráfico**, un solo color de datos (cobre `#B8702F`, con contraste comprobado sobre el fondo), sin doble eje, con tooltip y una tabla «Ver los datos» para lectores de pantalla.

---

## 💾 Datos y persistencia

- **PostgreSQL 16** con **Prisma 7** y el *driver adapter* de `pg`. Pool de conexiones limitado (`DB_POOL_MAX`, 5 por defecto), porque la base gratuita admite pocas.
- **16 tablas**: empresa, usuario, plan_membresia, membresia, sede, espacio, equipamiento, espacio_equipamiento, bloqueo, reserva, registro_acceso, pago, factura, linea_factura, notificacion y auditoria. Siguen el [modelo ER del trabajo](docs/diseno/modelo-er.png).
- **IDs numéricos** y nombres de dominio en español (Reserva, Espacio, Sede…), como en el diseño.
- **Datos de demo automáticos**: al arrancar con la base vacía, la API carga 3 sedes, unos 8 espacios por sede, 3 planes, una empresa, los usuarios de prueba y **30 días de historial** con reservas y entradas. Las fechas son relativas a hoy, así que la demo nunca se queda «en el pasado».
- **La demo se restaura sola cada día** (`DEMO_RESTAURAR_CADA_DIA=true` en Render): a partir de las 4:00 (hora de Madrid) se vacían todas las tablas y se vuelve a sembrar con fechas relativas a ese día. Como el servidor gratuito se duerme, no depende de una tarea nocturna: se comprueba al despertar y cada media hora, y la tabla `estado_demo` guarda cuándo fue la última. Tarda menos de un segundo. Así, la demo la abra quien la abra y el día que sea, tiene reservas recientes y próximas, y nada de lo que haya hecho otra persona se queda.
- **Tareas programadas**: cada minuto se caducan las reservas pendientes sin pagar y se pasan a EN_CURSO o COMPLETADA las que empiezan o terminan.
- **Nada en disco**: los PDF y los QR se generan al vuelo, porque el disco del servidor gratuito se pierde al reiniciar.

---

## 🔌 La API

> ### 📘 Documentación interactiva: **[work-flex.es/api/docs](https://work-flex.es/api/docs)**
>
> Toda la API está descrita con **OpenAPI 3** y se puede **probar en vivo** desde el navegador con Swagger UI: cada ruta con su descripción, los parámetros, un ejemplo del cuerpo y las respuestas posibles (incluido el 409 con alternativas). Es el requisito **RNF-10** del trabajo hecho realidad.
>
> En local está en http://localhost:3000/api/docs y el JSON de la especificación, en [`/api/docs-json`](https://work-flex.es/api/docs-json).

<table>
<tr>
<td width="50%"><img src="docs/capturas/11-swagger.jpg" alt="Swagger UI de la API de WorkFlex con las rutas agrupadas por área"></td>
<td width="50%"><img src="docs/capturas/12-swagger-reservas.jpg" alt="Detalle de POST /api/v1/reservas en Swagger con el ejemplo del cuerpo"></td>
</tr>
<tr>
<td align="center"><sub>Las rutas agrupadas por área (salud, auth, sedes, espacios, reservas…)</sub></td>
<td align="center"><sub><code>POST /reservas</code> abierto: cuerpo de ejemplo y botón «Try it out»</sub></td>
</tr>
</table>

**Probarla en 4 pasos desde Swagger:**

1. Abre [`/api/docs`](https://work-flex.es/api/docs) y despliega `POST /api/v1/auth/login` → **Try it out**.
2. Envía `{ "email": "cliente@workflex.demo", "password": "Demo1234!" }` y copia el `token` de la respuesta.
3. Pulsa **Authorize** (arriba a la derecha), pega el token y confirma.
4. Ya puedes llamar a las rutas protegidas: `GET /reservas`, `POST /reservas`, `GET /reservas/{id}/qr`…

Todas las rutas de negocio cuelgan de `/api/v1`; la salud está en **`/api/health`**, que también comprueba la base de datos.

| Área | Rutas |
|---|---|
| Autenticación | `POST /auth/login` · `POST /auth/registro` · `GET /auth/yo` · `PATCH /auth/yo` |
| Sedes y espacios | `GET /sedes` · `GET /sedes/:id/espacios` · `GET /espacios/disponibilidad` · `GET /espacios/ocupacion` · `GET /espacios/resumen-hoy` · `GET /espacios/:id` · `GET /espacios/:id/presupuesto` |
| Reservas | `POST /reservas` · `GET /reservas` · `GET /reservas/:id` · `GET /reservas/:id/qr` · `PATCH /reservas/:id` · `DELETE /reservas/:id` |
| Pagos y facturas | `POST /pagos` · `POST /pagos/webhook` · `GET /facturas` · `GET /facturas/:id/pdf` · pasarela simulada: `GET /pasarela-simulada/:referencia`, `POST …/pagar`, `POST …/rechazar` |
| Membresías | `GET /planes` · `GET /membresias/mia` · `POST /membresias` |
| Gestión | `POST /accesos/validar` · `POST /espacios/:id/bloqueos` · `DELETE /bloqueos/:id` · `GET /panel/sede` · `GET /reportes/ocupacion` |

Los errores siguen un formato único (`{ "error": "…", "detalle": … }`) gracias a un filtro global; un conflicto de reserva devuelve `{ "error": "Franja ocupada", "alternativas": [ … ] }`.

---

## 🎨 Diseño de la interfaz

- **Dirección de arte «Tu día en WorkFlex»**: madera de nogal y roble, cuero, latón y luz cálida. Paleta espresso, café, nogal, roble, caramelo, crema y salvia, con contraste AA comprobado. La ficha completa y los *prompts* están en [`docs/arte/direccion-de-arte.md`](docs/arte/direccion-de-arte.md).
- **Imágenes generadas con Higgsfield** a partir de una imagen clave usada como referencia, para que todas las escenas parezcan el mismo sitio. Se sirven en WebP con `srcset` (hasta 2560 px en pantallas grandes y versiones ligeras para móvil).
- **Portada en escenas**: cabecera con buscador, la franja horaria interactiva, los tres tipos de espacio con datos reales de la sede, las sedes, los planes y el acceso con QR. Hay animaciones suaves al aparecer, pero **ninguna retiene el scroll**: la página se baja con normalidad.
- **Tipografía**: Fraunces (titulares) y DM Sans (texto), **servidas desde el propio dominio**.
- **Pensada para el móvil**: barra inferior con las cuatro secciones de cada rol y ningún desbordamiento horizontal a 375 px.
- **Rendimiento**: cada pantalla se carga bajo demanda (`React.lazy`) y GSAP y Lenis solo viajan con la portada.
- **Primera visita lenta**: el servidor gratuito se duerme. La web muestra estados de carga y reintenta sola con espera creciente.

---

## ✅ Calidad: pruebas y accesibilidad

Es la estrategia de pruebas del apartado 7.4 del trabajo, con la concurrencia como prioridad:

```
Pruebas unitarias      7 archivos · 37 pruebas  (Vitest)
Pruebas de integración 1 archivo  · 14 pruebas  (Vitest + Testcontainers, PostgreSQL real)
```

- **Unitarias**: cálculo de precios y descuentos encadenados, transiciones de estado de la reserva, membresías y horas incluidas, fechas en la zona de la sede, la regla de acceso con QR, cuándo toca restaurar la demo y la huella de la idempotencia.
- **Integración** contra un PostgreSQL 16 de verdad: no solapamiento, **peticiones simultáneas a la misma franja** (de 2 y de 10 a la vez: solo una gana y el resto recibe un 409), flujo 5b con horas del plan y descuento, e **idempotencia** (la misma clave dos veces o cinco a la vez crea una sola reserva; un pago repetido no crea otro).
- **Integración continua** con GitHub Actions ([`pruebas.yml`](.github/workflows/pruebas.yml)): cada push y cada pull request pasan lint, formato, las pruebas unitarias, las de integración y la compilación. Render solo despliega `main` si pasan (`autoDeployTrigger: checksPass`): **ninguna versión se publica con las pruebas en rojo**.
- **oxlint** en las dos apps (en la API, con reglas que usan los tipos), **Prettier** y TypeScript en modo `strict`.
- **Accesibilidad**: HTML semántico, foco visible, etiquetas en todos los controles, textos alternativos, `prefers-reduced-motion` respetado, iconos siempre acompañados de texto y tablas de datos en los gráficos.
- Cada fase se revisó en el navegador (escritorio y móvil) con Playwright antes de cerrarla.

---

## 🔐 Seguridad y privacidad

- **Contraseñas** con bcrypt; **JWT** con caducidad de 8 horas; al caducar, la web cierra la sesión sola.
- **Guard global**: toda ruta exige sesión salvo las marcadas como públicas, y cada rol solo ve lo suyo (un gestor no puede tocar otra sede).
- **Idempotencia**: `POST /reservas` y `POST /pagos` aceptan `Idempotency-Key`; una petición repetida con la misma clave devuelve la respuesta original (cabecera `Idempotent-Replayed: true`) y nunca crea una segunda reserva ni un segundo pago. Las claves son por usuario y caducan a las 24 horas.
- **Registro de peticiones**: cada petición a la API deja una línea con método, ruta, código y tiempo (sin la cadena de consulta ni datos personales), visible en los logs de Render.
- **Webhook firmado con HMAC-SHA256** sobre el cuerpo exacto recibido (`rawBody`); una firma incorrecta se rechaza.
- **Validación** de todas las entradas con `class-validator` (`whitelist`: los campos de más se descartan).
- **La demo no se puede romper desde fuera**. Las cuentas de prueba son públicas, así que:
  - no hay ninguna ruta para borrar usuarios, sedes, espacios ni planes, y el perfil no permite cambiar el email ni la contraseña;
  - **límite de peticiones por IP** con `@nestjs/throttler`: 300 por minuto en general (una clase entera puede compartir IP) y más estricto en las rutas sensibles (login 30/min, registro 20/hora, reservas y pagos 20/min); el exceso recibe un 429;
  - **cupos** en [`limites.ts`](apps/api/src/comun/limites.ts): 10 reservas activas por usuario, reservas y bloqueos hasta 90 días vista, bloqueos de 72 h como máximo y 3 pendientes por espacio;
  - y, pase lo que pase, **la restauración diaria** deja todo como nuevo al día siguiente.
- **Cabeceras de seguridad** con `helmet`: política de contenido que solo permite recursos del propio dominio, sin poder incrustar la web en otra (`frame-ancestors 'none'`), HSTS y `nosniff`.
- **Ningún secreto en el repositorio**: todo por variables de entorno (`JWT_SECRET` y `WEBHOOK_SECRET` los genera Render).
- **Privacidad**: sin cookies, sin analítica y **sin ningún servicio de terceros en el navegador** (ni siquiera Google Fonts). Solo se guarda la sesión en `localStorage`, que es estrictamente necesaria, así que no hace falta banner de consentimiento.
- **Páginas legales** ([aviso legal](https://work-flex.es/aviso-legal), [privacidad](https://work-flex.es/privacidad), [cookies](https://work-flex.es/cookies), [términos](https://work-flex.es/terminos)) adaptadas a una demo académica sin actividad comercial. Se generan desde un único archivo de datos del titular, [`datos-legales.json`](apps/web/src/paginas/legal/datos-legales.json).

---

## 🚀 Despliegue en Render

Todo está en [`render.yaml`](render.yaml) (Blueprint): un servicio web Node y una base de datos PostgreSQL, ambos en el **plan gratuito** y en **Frankfurt**.

- `buildCommand`: `npm ci --include=dev && npm run build` (compila la web y la API).
- `startCommand`: aplica las migraciones (`prisma migrate deploy`) y arranca la API. Si la base está vacía, carga sola los datos de demo.
- `healthCheckPath: /api/health`, que da error si la base de datos no responde.
- Dominios **work-flex.es** y **www.work-flex.es** (este redirige al primero), con certificado HTTPS de Render. El dominio está en Arsys con un registro `A` a Render y un `CNAME` para `www`.
- **Cada `git push` a `main` vuelve a desplegar, pero solo si pasan las pruebas** de GitHub Actions (`autoDeployTrigger: checksPass`).

Para montarlo desde cero: en Render, **New → Blueprint**, elegir este repositorio y aceptar. Los secretos se generan solos.

### Próximamente y acceso anticipado

> **Estado actual: la demo está abierta al público** (`VITE_PROXIMAMENTE: 'false'` desde el 8 de diciembre de 2026). Lo que sigue explica cómo funcionaba la cortina, por si hiciera falta volver a cerrarla.

Mientras la variable **`VITE_PROXIMAMENTE`** valga `'true'` (en [`render.yaml`](render.yaml)), la web enseña solo una portada de lanzamiento («Tu espacio. Tu hora. Muy pronto.») y las páginas legales. La demo completa sigue ahí para quien tenga el **enlace privado**:

```
https://work-flex.es/?acceso=<clave>
```

- La clave es **`CLAVE_ACCESO_DEMO`**, que genera Render: en el panel, **work-flex → Environment**. Nunca está en el repositorio.
- La comprueba la API (`POST /api/v1/demo/acceso`, con un límite de 10 intentos por minuto). Si es buena, ese navegador ve la demo desde entonces y la clave desaparece de la barra de direcciones.
- **Para abrir la web al público**: en [`render.yaml`](render.yaml) cambia `VITE_PROXIMAMENTE` a `'false'` y haz push; Render sincroniza el Blueprint y recompila en un par de minutos. (Cambiarlo solo en el panel no basta: la siguiente sincronización del Blueprint lo devolvería al valor de `render.yaml`.)
- Es una cortina para no enseñar la demo antes de tiempo, no un control de seguridad: la API está protegida por su cuenta.

### Renovar la base de datos gratuita

La base de datos gratuita de Render caduca a los 30 días (Render avisa por correo antes) y solo puede haber **una** base gratuita activa por cuenta, así que primero se borra la vieja. Como la base está definida en `render.yaml`, el Blueprint la vuelve a crear con el mismo nombre y la conecta solo. Lleva unos 5 minutos:

> **Calendario hasta el 30 de enero de 2027**: la base actual se creó el 8 de diciembre de 2026, así que caduca hacia el **7 de enero de 2027**. Hay que renovarla una vez esa semana (por ejemplo el 5 o 6 de enero) y la nueva aguanta hasta primeros de febrero.

1. En Render, abre la base `workflex-db` → **Settings → Delete Database** y confirma. Los datos de demo se regeneran solos, no se pierde nada importante.
2. Ve a **Blueprints → work-flex** y pulsa **Manual Sync**. Render detecta que falta `workflex-db`, la crea de nuevo (gratis, Frankfurt) y actualiza `DATABASE_URL` del servicio, que se redespliega.
3. Al arrancar, las migraciones crean el esquema y la API carga los datos de demo. Comprueba `https://work-flex.es/api/health` (debe decir `"baseDeDatos":"ok"`).

No edites `DATABASE_URL` a mano: el Blueprint la gestiona y una sincronización la sobrescribiría. Si `/api/health` responde `"baseDeDatos":"error"`, lo más probable es que la base haya caducado: sigue estos pasos.

---

## 🖥️ Arrancarlo en local

Necesitas **Node 24**, **npm 11** y **Docker Desktop** abierto.

```bash
docker compose up -d   # PostgreSQL 16 en el puerto 5432
npm install            # instala las dos apps y genera el cliente de Prisma
npm run dev            # API en :3000 y web en http://localhost:5180
```

`npm run dev` crea `apps/api/.env` a partir de [`.env.example`](.env.example) si no existe y aplica las migraciones pendientes. Después, la API carga sola los datos de demo si la base está vacía.

- Web: http://localhost:5180
- **Documentación de la API (Swagger): http://localhost:3000/api/docs**
- Salud: http://localhost:3000/api/health

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias de la API |
| `npm run test:e2e` | Pruebas de integración con PostgreSQL real (necesita Docker) |
| `npm run lint` | oxlint en las dos apps |
| `npm run format` | Prettier sobre el código |
| `npm run build` | Compila la web y la API (la API sirve la web en producción) |
| `npm run db:migrate` | Crea y aplica una migración tras cambiar el esquema de Prisma |
| `npm run db:reset` | Borra la base, vuelve a migrar y carga los datos de demo |

> El puerto de la web es el **5180** (el 5173 lo usa otro proyecto).

---

## 🗂️ Estructura del repositorio

```
apps/
├── api/                         NestJS 12 + Prisma 7 (solo ESM)
│   ├── prisma/                  esquema, migraciones (con la restricción de exclusión) y seed
│   ├── src/
│   │   ├── comun/               Prisma (Singleton), seguridad (JWT, roles), idempotencia, registro de
│   │   │                        peticiones, errores, fechas, salud, seed
│   │   ├── usuarios/            login, registro, perfil · Usuario → Cliente, GestorSede, Administrador
│   │   ├── sedes/               Sede, Espacio → Puesto, Sala, Despacho · EspacioFactory · bloqueos
│   │   ├── reservas/            ReservasService, disponibilidad, estados (State), precios (Strategy), tareas
│   │   ├── membresias/          planes, membresías, horas incluidas, renovación
│   │   ├── pagos/               MetodoPago + pasarela simulada (Adapter), webhook HMAC, facturas en PDF
│   │   ├── accesos/             regla de acceso y validación del QR
│   │   ├── reportes/            panel de sede y reportes con CSV
│   │   ├── notificaciones/      observador de eventos + NotificacionFactory
│   │   └── auditoria/           observador de eventos → tabla de auditoría
│   └── test/                    integración con Testcontainers
└── web/                         React 19 + Vite
    ├── public/media/            imágenes de la portada, espacios y sedes (WebP)
    └── src/
        ├── api/                 cliente HTTP, sesión y hooks de TanStack Query
        ├── componentes/         marco (cabecera, pie, barra inferior), buscador, ticket, gráficos…
        ├── paginas/             portada (escenas), resultados, espacio, pasarela, reservas, plan,
        │                        perfil, panel, validar, reportes, acceso, legal
        ├── estilos/             tokens de diseño y base
        └── utilidades/          fechas, formato, búsqueda
docs/
├── diseno/                      diagramas UML, modelo ER, arquitectura, wireframes y texto del trabajo
├── arte/                        dirección de arte y originales generados con Higgsfield
├── capturas/                    capturas de este README
└── PROMPT-INICIAL.md            requisitos de la demo
.github/workflows/pruebas.yml    CI: lint, pruebas y compilación antes de desplegar
render.yaml                      Blueprint de Render
PLAN.md                          plan por fases y decisiones técnicas
```

---

## 📌 Estado y fuera de alcance

**Hecho (fases 0 a 5 de [PLAN.md](PLAN.md)):** cimientos y base de datos con la restricción de exclusión · portada y búsqueda · reserva con pago simulado, webhook y QR · «Mis reservas» con cambios y cancelaciones · planes, descuentos, horas incluidas y facturas · panel del gestor, validación de QR y bloqueos · reportes con gráficos y CSV · páginas legales · publicación en Render con dominio propio · idempotencia, registro de peticiones, `MetodoPago` y CI para cuadrar con la revisión v7 del trabajo.

**Fuera del alcance de la demo** (el trabajo lo presenta como propuesta; el detalle, en [qué es propuesta y qué está hecho](#qué-es-propuesta-y-qué-está-hecho)): login con Google o Microsoft y doble factor (RNF-05 queda en contraseña con hash y roles), refresh tokens (basta un JWT de 8 horas), pasarela de pago real, correo y notificaciones push reales (las notificaciones se registran en la base), reservas recurrentes y lista de espera (RF-08), NFC y tornos, QR sin conexión, métricas y alertas, auditoría detallada, facturación mensual corporativa, gestión completa de sedes y planes desde el panel de administración e internacionalización (solo español). La caché, la cola de eventos y el API Gateway del diagrama de arquitectura se sustituyen por consultas directas, eventos en memoria y el límite de peticiones de la propia API.

**Mantenimiento:** la demo debe seguir viva hasta el **30 de enero de 2027**; la base de datos gratuita se renueva cada mes siguiendo [estos pasos](#renovar-la-base-de-datos-gratuita).

---

<div align="center">

Trabajo académico de **José Miguel Romera Rodríguez** · Programación II e Ingeniería del Software · curso 2026-2027

<sub>WorkFlex es una empresa ficticia: los espacios, precios y pagos de la demo no son reales. Imágenes generadas con IA. Desarrollado con ayuda de <a href="https://claude.com/claude-code">Claude Code</a>.</sub>

</div>
