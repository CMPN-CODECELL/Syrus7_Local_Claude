import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/me': 'http://localhost:3003',
      '/accounts': 'http://localhost:3003',
      '/trades': 'http://localhost:3003',
      '/refusals': 'http://localhost:3003',
      '/rules': 'http://localhost:3003',
      '/reserve': 'http://localhost:3003',
      '/supply': 'http://localhost:3003',
      '/regulator': 'http://localhost:3001',
    },
  },
  build: {
    outDir: 'dist',
  },
});
