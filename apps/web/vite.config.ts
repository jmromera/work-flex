import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En local, Vite reenvía /api a NestJS (puerto 3000). En producción, Nest sirve el build de esta app.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
