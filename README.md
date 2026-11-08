# work-flex

Demo de **WorkFlex**, la plataforma de reservas de espacios de coworking diseñada en el trabajo académico de Programación II e Ingeniería del Software. Se publicará en **https://work-flex.es**.

> En construcción. El plan por fases y las decisiones técnicas están en [PLAN.md](PLAN.md).

## Arrancar en local

Necesitas Node 24, npm 11 y Docker Desktop.

```bash
docker compose up -d            # PostgreSQL 16 en el puerto 5432
cp .env.example apps/api/.env   # variables de entorno de la API
npm install                     # instala las dos apps y genera el cliente de Prisma
npm run db:migrate              # crea las tablas (incluida la restricción de no solapamiento)
npm run dev                     # API en :3000 y web en http://localhost:5180
```

Al arrancar, la API carga sola los datos de demo si la base está vacía.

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
| `npm test` | Pruebas de la API (Vitest) |
| `npm run lint` | oxlint en las dos apps |
| `npm run build` | Compila la web y la API (la API sirve la web en producción) |
| `npm run db:reset` | Borra la base, vuelve a migrar y carga los datos de demo |

## Estructura

- `apps/api`: NestJS 12 + Prisma 7 + PostgreSQL (monolito modular).
- `apps/web`: React + Vite + TanStack Query + Framer Motion.
- `docs/diseno/`: diagramas UML, modelo ER, arquitectura y wireframes del trabajo.
- `docs/PROMPT-INICIAL.md`: requisitos de la demo.
