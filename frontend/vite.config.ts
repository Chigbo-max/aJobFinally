import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const frontendRoot = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = fileURLToPath(new URL('../', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, '');

  return {
    root: frontendRoot,
    envDir: projectRoot,
    plugins: [react()],
    server: {
      port: 5173,
      proxy: { '/api': env.VITE_API_PROXY_TARGET || 'http://localhost:4000' },
      host: '127.0.0.1',
    },
    build: {
      outDir: fileURLToPath(new URL('../dist/', import.meta.url)),
      emptyOutDir: true,
    },
  };
});
