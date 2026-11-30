import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const port = process.env.PORT ?? loadEnv(mode, root, 'PORT').PORT ?? '3000';
  return { esbuild: { jsx: 'automatic' }, server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:' + port } } };
});
