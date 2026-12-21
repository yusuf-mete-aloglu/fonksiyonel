import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { copyWebLicenses } from './scripts/web-licenses.ts';
import { webOutput } from './scripts/web-output.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'PAGES_');
  const path = (env.PAGES_BASE_PATH ?? '/').replace(/^\/+|\/+$/g, '');
  const packaged = mode === 'desktop' || mode === 'ios';
  const base = packaged ? './' : path ? `/${path}/` : '/';
  return {
    plugins: [react(), packaged ? {
      name: 'functional-desktop-licenses',
      writeBundle(output) { return copyWebLicenses(output.dir ?? 'dist'); },
    } : webOutput(base, env.PAGES_SITE_URL)],
    base,
    clearScreen: false,
    server: { host: '127.0.0.1', port: 1420, strictPort: true },
    worker: { format: 'es' },
    build: { target: ['chrome109', 'safari16.4', 'firefox115'] },
  };
});
