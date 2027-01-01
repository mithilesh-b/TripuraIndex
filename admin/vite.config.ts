import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Admin is deployed as its own Vercel project rooted at /admin.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  server: { port: 3020, strictPort: true, host: 'localhost' },
  preview: { port: 3020, strictPort: true, host: 'localhost' },
});
