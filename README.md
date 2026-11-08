# WorkFlex

Demo de **WorkFlex**, la plataforma de reservas de espacios para una red de coworkings diseñada en el trabajo académico de Programación II e Ingeniería del Software.

**Dirección: https://work-flex.es** (desplegada en Render con [`render.yaml`](render.yaml); ver [Despliegue en Render](#despliegue-en-render)).

![Portada de WorkFlex](docs/captura-portada.jpg)

Se reserva un puesto, una sala o un despacho en Madrid, Barcelona o Valencia por franjas desde media hora, con pago simulado, ticket con QR, planes de membresía, panel para el gestor de cada sede y reportes para la administración. La regla que nunca se rompe: **no puede haber dos reservas activas solapadas sobre el mismo espacio**, comprobado en el servicio y garantizado por una restricción de exclusión en PostgreSQL.

> El servidor gratuito se duerme tras 15 minutos sin visitas: la primera carga puede tardar unos 30–50 segundos. La web muestra el estado de carga y reintenta sola.

## Usuarios de prueba

Todos con la contraseña `Demo1234!` (es una demo). En la pantalla de entrar hay botones para rellenarlos.

| Usuario | Rol | Qué enseñar |
|---|---|---|
| `cliente@workflex.demo` | Cliente con plan Flex | Reservar con horas del plan o con un 15 % de descuento, "Mis reservas", facturas |
| `empleado@empresa.demo` | Cliente de empresa (plan Corporativo) | Tarifa corporativa encadenada al descuento del plan |
| `gestor.madrid@workflex.demo` | Gestor de la sede de Madrid | Panel de sede, validar QR, bloqueos por mantenimiento |
| `admin@workflex.demo` | Administrador | Reportes con gráficos y exportación CSV |

## Recorrido de la demo

1. **Portada**: un anuncio que se recorre con el scroll. Primero un paseo de cámara por el coworking; después la escena "la franja horaria", con la ocupación real de la sede de Madrid según avanza el reloj, y los tres tipos de espacio, las sedes y los planes.
2. **Buscar y reservar** (3 pasos): elegir sede y franja en la portada, elegir espacio y elegir hora en la rejilla (verde: libre; rayado: ocupado). El precio se recalcula al momento.
3. **Pagar** en la pasarela simulada: "Pagar" confirma la reserva (por webhook firmado con HMAC) y muestra el ticket con el QR; "Simular rechazo" la cancela y libera el espacio.
4. **Mis reservas**: ver el QR, cambiar la hora o cancelar (reembolso completo con más de 24 h de antelación).
5. **Conflicto**: si otra persona reserva la misma franja antes, la API responde 409 y la web propone espacios alternativos libres.
6. **Gestor**: panel del día (ocupación, agenda, estado de los espacios), registrar entradas y validar el QR con la cámara o escribiendo el código.
7. **Administrador**: ocupación e ingresos por día, sede, tipo de espacio y franja horaria, con exportación CSV.

## Del trabajo al código

| Requisito o patrón del trabajo | Dónde está |
|---|---|
| RNF-02: sin reservas solapadas | Restricción `reserva_sin_solape` (btree_gist) en [la migración inicial](apps/api/prisma/migrations/20261108160741_inicial/migration.sql) + comprobación en [`reservas.service.ts`](apps/api/src/reservas/reservas.service.ts); prueba de concurrencia en [`reservas.e2e-spec.ts`](apps/api/test/reservas.e2e-spec.ts) |
| Diagrama de clases: herencia y polimorfismo | [`Usuario`](apps/api/src/usuarios/dominio/usuario.ts) → Cliente, GestorSede, Administrador; [`Espacio`](apps/api/src/sedes/dominio/espacio.ts) → PuestoFlexible, SalaReuniones, DespachoPrivado (`calcularPrecio`) |
| Secuencia "reservar espacio" | [`reservas.service.ts`](apps/api/src/reservas/reservas.service.ts) → [`pagos.service.ts`](apps/api/src/pagos/pagos.service.ts) → webhook → confirmación y QR |
| Repository | Clases abstractas como token de inyección + implementación con Prisma (p. ej. [`reserva.repository.ts`](apps/api/src/reservas/reserva.repository.ts)) |
| Factory Method | [`espacio.factory.ts`](apps/api/src/sedes/dominio/espacio.factory.ts), `Usuario.desdeFila`, `NotificacionFactory` en [`notificaciones.module.ts`](apps/api/src/notificaciones/notificaciones.module.ts) |
| Strategy | [`estrategia-precio.ts`](apps/api/src/reservas/precios/estrategia-precio.ts) (tarifa base, descuento del plan, tarifa corporativa) y [`politica-cancelacion.ts`](apps/api/src/reservas/dominio/politica-cancelacion.ts) |
| State | [`estado-reserva.ts`](apps/api/src/reservas/estados/estado-reserva.ts): PENDIENTE → CONFIRMADA → EN_CURSO → COMPLETADA, o CANCELADA |
| Observer | Eventos de dominio ([`eventos.ts`](apps/api/src/comun/eventos.ts)) escuchados por notificaciones y [auditoría](apps/api/src/auditoria/auditoria.module.ts) |
| Adapter | [`pasarela-pago.ts`](apps/api/src/pagos/pasarela/pasarela-pago.ts) + [`pasarela-simulada.adapter.ts`](apps/api/src/pagos/pasarela/pasarela-simulada.adapter.ts) |
| Singleton | [`prisma.service.ts`](apps/api/src/comun/prisma/prisma.service.ts): un solo cliente y un solo pool de conexiones |
| Control de acceso por QR | [`regla-acceso.ts`](apps/api/src/accesos/regla-acceso.ts) y [`accesos.module.ts`](apps/api/src/accesos/accesos.module.ts) |
| Membresías (flujo 5b, horas incluidas) | [`membresias.service.ts`](apps/api/src/membresias/membresias.service.ts) |
| Reportes | [`reportes.service.ts`](apps/api/src/reportes/reportes.service.ts) |
| RNF-05: seguridad | JWT + bcrypt + roles en [`seguridad.ts`](apps/api/src/comun/seguridad/seguridad.ts) |
| RNF-10: API documentada | Swagger en `/api/docs` |

Arquitectura: monolito modular. Cada módulo de `apps/api/src` usa solo los servicios exportados de otro o escucha sus eventos, nunca su repositorio. Las decisiones técnicas por fase están en [PLAN.md](PLAN.md) y el diseño de referencia en [`docs/diseno/`](docs/diseno/).

## Arrancar en local

Necesitas Node 24, npm 11 y Docker Desktop.

```bash
docker compose up -d   # PostgreSQL 16 en el puerto 5432
npm install            # instala las dos apps y genera el cliente de Prisma
npm run dev            # API en :3000 y web en http://localhost:5180
```

`npm run dev` crea `apps/api/.env` a partir de `.env.example` si no existe y aplica las migraciones pendientes. Después, la API carga sola los datos de demo si la base está vacía.

- Web: http://localhost:5180
- Documentación de la API (Swagger): http://localhost:3000/api/docs
- Salud del servicio: http://localhost:3000/api/health

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias de la API (Vitest): precios, estados de la reserva, política de cancelación, regla de acceso |
| `npm run test:e2e` | Pruebas de integración con PostgreSQL real (Testcontainers, necesita Docker): no solapamiento y peticiones simultáneas |
| `npm run lint` | oxlint en las dos apps |
| `npm run build` | Compila la web y la API (la API sirve la web en producción) |
| `npm run db:reset` | Borra la base, vuelve a migrar y carga los datos de demo |

## Despliegue en Render

Todo está en [`render.yaml`](render.yaml): un web service Node (la API sirve también la web) y una base de datos PostgreSQL, los dos en el plan gratuito y en Frankfurt.

1. En Render: **New → Blueprint**, elegir este repositorio y aceptar. Se crean `work-flex` y `workflex-db`; `JWT_SECRET` y `WEBHOOK_SECRET` se generan solos.
2. El primer despliegue compila, aplica las migraciones y, al arrancar, carga los datos de demo. Comprueba `https://work-flex.onrender.com/api/health` (debe decir `"baseDeDatos":"ok"`).
3. **Dominio**: en el servicio, **Settings → Custom Domains** ya aparecen `work-flex.es` y `www.work-flex.es`. En el proveedor del dominio, crea los registros DNS que indica Render (normalmente un registro `A` para `work-flex.es` y un `CNAME` de `www` a `work-flex.onrender.com`) y pulsa **Verify**. Render emite el certificado HTTPS solo.

Cada `git push` a `main` vuelve a desplegar.

### Renovar la base de datos gratuita

La base de datos gratuita de Render caduca a los 30 días (Render avisa por correo antes) y solo puede haber **una** base gratuita activa por cuenta, así que primero se borra la vieja y después se crea la nueva. Como la base está definida en `render.yaml`, el Blueprint la vuelve a crear con el mismo nombre y la conecta solo. Lleva unos 5 minutos:

1. En Render, abre la base `workflex-db` → **Settings → Delete Database** y confirma. Los datos de demo se regeneran solos, no se pierde nada importante.
2. Ve a **Blueprints → work-flex** y pulsa **Manual Sync**. Render detecta que falta `workflex-db`, la crea de nuevo (gratis, Frankfurt) y actualiza `DATABASE_URL` del servicio, que se redespliega.
3. Al arrancar, las migraciones crean el esquema y la API carga los datos de demo. Comprueba `https://work-flex.es/api/health` (debe decir `"baseDeDatos":"ok"`).

No edites `DATABASE_URL` a mano: el Blueprint la gestiona y una sincronización la sobrescribiría.

Si `/api/health` responde `"baseDeDatos":"error"`, lo más probable es que la base haya caducado: sigue estos pasos.

## Fuera del alcance de la demo

Login con Google/Microsoft y doble factor (RNF-05 queda en contraseña con hash y roles), refresh tokens (basta un JWT de 8 horas), pasarela de pago real, correo y notificaciones push reales (las notificaciones se registran en la base), reservas recurrentes y lista de espera (RF-08), NFC y tornos, auditoría detallada, facturación mensual corporativa, gestión completa de sedes y planes desde el panel del administrador e internacionalización (solo español). La caché Redis y la cola de eventos del diagrama de arquitectura se sustituyen por consultas directas y eventos en memoria.

## Estructura

- `apps/api`: NestJS 12 + Prisma 7 + PostgreSQL 16 (monolito modular, solo ESM).
- `apps/web`: React 19 + Vite + TanStack Query + Framer Motion; GSAP + Lenis en la portada; Recharts en los reportes.
- `docs/diseno/`: diagramas UML, modelo ER, arquitectura y wireframes del trabajo.
- `docs/arte/`: dirección de arte y originales de las imágenes y vídeos generados con Higgsfield.
- `scripts/fotogramas-recorrido.sh`: convierte los vídeos del recorrido en los fotogramas de la portada.
