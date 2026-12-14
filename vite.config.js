import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // На GitHub Pages сайт живёт по адресу https://<логин>.github.io/hangul-ear/
  base: command === 'build' || isPreview ? '/hangul-ear/' : '/',
  // strictPort: если сайт уже запущен, второй экземпляр не стартует на другом порту
  server: { port: 5173, strictPort: true },
  // SDK Claude лежит в отдельном файле и грузится только при первом обращении к ИИ
  build: { chunkSizeWarningLimit: 600 },
}));
