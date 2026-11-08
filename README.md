# work-flex

Demo de **WorkFlex**, la plataforma de reservas de espacios de coworking diseñada en el trabajo académico de Programación II e Ingeniería del Software. Se publicará en **https://work-flex.es**.

> En construcción (hechas las fases 0 a 4 de [PLAN.md](PLAN.md)): portada, búsqueda, reserva con pago simulado y QR, "Mis reservas", planes con descuento y horas incluidas, facturas en PDF, perfil, panel del gestor con validación de QR y bloqueos, y reportes del administrador con gráficos y CSV.

## Probar el flujo de reserva

1. Abre http://localhost:5180, busca un espacio y entra en uno de los resultados.
2. Elige una franja en la rejilla (verde: libre; rayado: ocupado). El precio se recalcula al momento.
3. Pulsa "Reservar": si no has entrado, usa una de las cuentas de demo (botones en la pantalla de entrar).
4. En la pasarela simulada, "Pagar" confirma la reserva y muestra el ticket con el QR; "Simular rechazo" la cancela y libera el espacio.
5. En "Mis reservas" puedes ver el QR, cambiar la hora (misma duración) o cancelar (reembolso completo con más de 24 h).

Con la cuenta de Lucía (plan Flex), la reserva puede pagarse con las horas del plan (sin pasarela) o pagando con un 15 % de descuento. Javier (plan Corporativo, empresa) suma además la tarifa corporativa. En "Tu plan" se cambia de plan (pasando por la pasarela) y se descargan las facturas en PDF.

Con la cuenta del gestor de Madrid se entra al **panel de sede** (indicadores del día, ocupación por hora, agenda con "Registrar entrada" y bloqueos por mantenimiento) y a **Validar acceso** (cámara o código). Con la administradora se entra a **Reportes** (ocupación e ingresos por día, sede, tipo y franja, con exportación CSV).

Para ver el 409 con alternativas: deja una franja elegida, resérvala desde otra cuenta (u otra pestaña) y pulsa "Reservar" en la primera.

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

### Usuarios de prueba

Todos con la contraseña `Demo1234!` (es una demo).

| Usuario | Rol |
|---|---|
| `cliente@workflex.demo` | Cliente con plan Flex |
| `empleado@empresa.demo` | Cliente de empresa con plan Corporativo |
| `gestor.madrid@workflex.demo` | Gestor de la sede de Madrid |
| `admin@workflex.demo` | Administrador |

### Otros comandos

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias de la API (Vitest): precios, estados de la reserva, política de cancelación |
| `npm run test:e2e` | Pruebas de integración con PostgreSQL real (Testcontainers, necesita Docker): no solapamiento y peticiones simultáneas |
| `npm run lint` | oxlint en las dos apps |
| `npm run build` | Compila la web y la API (la API sirve la web en producción) |
| `npm run db:reset` | Borra la base, vuelve a migrar y carga los datos de demo |

## Estructura

- `apps/api`: NestJS 12 + Prisma 7 + PostgreSQL (monolito modular).
- `apps/web`: React + Vite + TanStack Query + Framer Motion.
- `docs/diseno/`: diagramas UML, modelo ER, arquitectura y wireframes del trabajo.
- `docs/PROMPT-INICIAL.md`: requisitos de la demo.
