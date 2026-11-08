# work-flex

Demo visual del trabajo académico **WorkFlex** (Programación II e Ingeniería del Software): plataforma de reservas para una red de coworkings. Se publicará en **https://work-flex.es** desde Render (plan gratuito).

- El entregable principal de la asignatura es un PDF; esta web es un extra para la presentación. Prioridad: impacto visual + flujo de reserva funcionando + diseño del PDF reconocible en el código. No sobredimensionar.
- Requisitos completos y plan por fases: `docs/PROMPT-INICIAL.md`.
- Diseño de referencia (fuente de verdad): `docs/diseno/` (clases, casos de uso, secuencia de reserva, modelo ER, arquitectura, wireframes y el texto del trabajo en `trabajo-v3.txt`).
- Stack: TypeScript. `apps/api` con NestJS + Prisma + PostgreSQL; `apps/web` con React + Vite + TanStack Query + Framer Motion, y GSAP + Lenis para la portada cinematográfica. Un solo web service Node en Render.
- Estilo: elegante, madera y café (paleta y portada en las secciones 8 bis y 8 ter del prompt). Assets visuales generados con Higgsfield.
- Nombres de dominio en español (Reserva, Espacio, Sede...); comentarios y commits en español.
- Regla que nunca se rompe: no puede haber dos reservas activas solapadas sobre el mismo espacio (restricción de exclusión en PostgreSQL + doble comprobación en el servicio).
- Ningún secreto en el repositorio: todo por variables de entorno.
- Plan de fases y decisiones técnicas: `PLAN.md`. Al acabar cada fase: commit y parar para enseñarla.
- La API es **solo ESM** (NestJS 12): los imports relativos terminan en `.js`, se usa `import.meta.dirname` y las pruebas son con Vitest (`vi.fn()`).
- Prisma 7: cliente generado en `apps/api/src/generated/prisma` (no se versiona), configuración en `apps/api/prisma7.config.ts`. Tras cambiar el esquema: `npm run db:migrate`.
- Puertos locales: API 3000, web 5180 (el 5173 lo usa otro proyecto del usuario). Para parar servidores, matar solo los PID de work-flex, nunca todos los `node.exe`.
