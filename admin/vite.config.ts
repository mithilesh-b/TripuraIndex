import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // Production builds are mounted under /admin by the root Vercel Services config.
  // Local dev stays at / so http://localhost:3020 keeps working unchanged.
  base: process.env.VITE_BASE_PATH || (command === 'build' ? '/admin/' : '/'),
  // Keep built files physically under dist/admin so /admin/assets/* resolves.
  build: { outDir: 'dist/admin' },
  plugins: [react()],
  server: { port: 3020, strictPort: true, host: 'localhost' },
  preview: { port: 3020, strictPort: true, host: 'localhost' },
}));
