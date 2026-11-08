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
