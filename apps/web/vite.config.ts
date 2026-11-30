import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
const local = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig(({ mode }) => {
  const port = process.env.PORT ?? loadEnv(mode, local('../../'), 'PORT').PORT ?? '3000';
  return {
    publicDir: false,
    esbuild: { jsx: 'automatic' },
    server: {
      host: '127.0.0.1', port: 5173, strictPort: true, cors: false,
      proxy: { '/api': 'http://127.0.0.1:' + port },
      fs: {
        strict: true,
        allow: [local('./'), local('../../node_modules/')],
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/references/**',
          '**/*.{db,sqlite,sqlite3}', '**/*.{db,sqlite,sqlite3}-{journal,wal,shm}',
          '**/vite.config.*', '**/tsconfig*.json', '**/package*.json', '**/*.test.*']
      }
    }
  };
});
