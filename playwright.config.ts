import { mkdirSync } from 'node:fs';
import { release } from 'node:os';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.FONK_TEST_PORT ?? 4178);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('FONK_TEST_PORT must be between 1024 and 65535.');
}
const baseURL = `http://127.0.0.1:${port}/toolkit-test/`;

function firefoxOptions() {
  if (process.platform !== 'darwin' || Number(release().split('.')[0]) < 27) return {};
  // macOS app-data protections can deny bundled Firefox access to its default profile root.
  const data = resolve('node_modules', '.cache', 'playwright-firefox', String(port));
  mkdirSync(data, { recursive: true });
  return { env: { ...process.env, CFFIXED_USER_HOME: data } };
}

export default defineConfig({
  testDir: './tests',
  outputDir: `test-results/${port}`,
  fullyParallel: true,
  workers: 3,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], launchOptions: firefoxOptions() } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'node scripts/serve-test-build.mjs',
    url: baseURL,
    timeout: 90_000,
  },
});
