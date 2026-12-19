import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { PORT = '3002' } = loadEnv(mode, process.cwd(), '');
  return { esbuild: { jsx: 'automatic' }, server: { proxy: { '/api': `http://127.0.0.1:${PORT}` } } };
});
