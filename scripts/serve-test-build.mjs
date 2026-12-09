import { build, preview } from 'vite';

const base = '/toolkit-test/';
const host = '127.0.0.1';
const port = Number(process.env.FONK_TEST_PORT ?? 4178);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('FONK_TEST_PORT must be between 1024 and 65535.');
}

process.env.PAGES_BASE_PATH = base;
process.env.PAGES_SITE_URL = `http://${host}:${port}${base}`;

const buildOptions = { outDir: `node_modules/.cache/fonksiyonel-test-site-${port}`, emptyOutDir: true };
await build({ build: buildOptions });
const server = await preview({ build: buildOptions, preview: { host, port, strictPort: true } });
server.printUrls();
