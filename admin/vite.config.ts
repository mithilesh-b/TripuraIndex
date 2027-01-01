import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // The admin SPA is publicly mounted under /admin on Vercel. Keep local dev at /.
  base: process.env.VITE_BASE_PATH || (command === 'build' ? '/admin/' : '/'),
  // Keep built files physically under dist/admin so /admin/assets/* resolves without rewrites.
  build: { outDir: 'dist/admin' },
  plugins: [react()],
  server: { port: 3020, strictPort: true, host: 'localhost' },
  preview: { port: 3020, strictPort: true, host: 'localhost' },
}));
