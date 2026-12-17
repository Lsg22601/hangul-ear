import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Метка версии сборки: коммит на GitHub Actions, иначе время сборки.
// Открытая вкладка сверяет её с version.json на сервере и предлагает обновиться (src/lib/version.js).
const VERSION = (process.env.GITHUB_SHA || '').slice(0, 7) || Date.now().toString(36);

const versionFile = {
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) });
  },
};

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react(), versionFile],
  define: { __APP_VERSION__: JSON.stringify(VERSION) },
  // На GitHub Pages сайт живёт по адресу https://<логин>.github.io/hangul-ear/
  base: command === 'build' || isPreview ? '/hangul-ear/' : '/',
  // strictPort: если сайт уже запущен, второй экземпляр не стартует на другом порту
  server: { port: 5173, strictPort: true },
  // SDK Claude лежит в отдельном файле и грузится только при первом обращении к ИИ
  // Разделы сайта, словари и уроки — отдельные файлы (React.lazy в App.jsx).
  // React и Supabase — в своём файле: он почти не меняется между выпусками и остаётся в кэше телефона.
  build: {
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'vendor', test: /node_modules[\\/](react|react-dom|scheduler|@supabase)[\\/]/, priority: 10 }],
        },
      },
    },
  },
}));
