// Se ejecuta antes de `npm run dev`: deja el entorno local listo sin pasos manuales.
// 1) Crea apps/api/.env a partir de .env.example si no existe.
// 2) Aplica las migraciones pendientes (el seed lo hace la API al arrancar).
import { copyFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const env = 'apps/api/.env';
if (!existsSync(env)) {
  copyFileSync('.env.example', env);
  console.log(`Creado ${env} a partir de .env.example`);
}

try {
  execSync('npm run db:deploy -w apps/api', { stdio: 'inherit' });
} catch {
  console.error('\nNo se pudieron aplicar las migraciones. ¿Está PostgreSQL arrancado? (docker compose up -d)\n');
  process.exit(1);
}
