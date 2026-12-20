import { createServer } from 'node:http';
import { expect, test } from '@playwright/test';

test('supports Turkish search, persistent favorites, recents, command navigation and theme selection', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('searchbox').fill('arka plan');
  const results = page.getByRole('region', { name: 'Tüm araçlar' });
  await expect(results.getByRole('link', { name: 'Arka plan kaldırma', exact: true })).toBeVisible();
  await results.getByRole('button', { name: 'Arka plan kaldırma aracını favorilere ekle veya kaldır' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('button', { name: 'Choose theme' }).click();
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await expect(page.locator('.toolkit')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Favorites' }).getByRole('link', { name: 'Background remover' })).toBeVisible();

  await page.keyboard.press('Control+k');
  const command = page.getByRole('combobox', { name: 'Find a tool' });
  await expect(command).toBeFocused();
  await command.fill('pdf merge');
  await command.press('Enter');
  await expect(page).toHaveURL(/#\/tool\/pdf-merge$/);
  await expect(page.getByRole('heading', { name: 'PDF merge', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'All tools', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recently used' })).toBeVisible();
  await page.reload();
  await expect(page.locator('.toolkit')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Türkçeye geç' })).toBeVisible();
});

test('serves tools and canonical metadata directly under the repository path', async ({ page, request }) => {
  const address = 'tools/json-format/';
  const response = await request.get(address);
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  expect(html).toContain('<title>JSON formatlama ve doğrulama · Functional</title>');
  expect(html).toContain(`<link rel="canonical" href="${response.url()}"`);
  const sitemap = await request.get('sitemap.xml');
  expect(await sitemap.text()).toContain(`<loc>${response.url()}</loc>`);

  await page.goto(address);
  await expect(page.getByRole('heading', { name: 'JSON formatlama ve doğrulama', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'JSON formatlama ve doğrulama', level: 1 })).toBeVisible();
});

test('opens the shell and a previously loaded tool offline and clears its static cache', async ({ browserName, context, page }) => {
  test.skip(browserName !== 'chromium', 'Offline Service Worker assertions use Chromium.');
  await page.goto('./');
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const toolPage = await page.goto('tools/json-format/');
  expect(await toolPage?.text()).toContain('<title>JSON formatlama ve doğrulama · Functional</title>');
  await page.goto('./');
  await page.evaluate(() => { window.location.hash = '#/tool/json-format'; });
  await expect(page.getByRole('heading', { name: 'JSON formatlama ve doğrulama', level: 1 })).toBeVisible();
  await expect(page.locator('.kit-workspace textarea').first()).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.kit-workspace textarea').first()).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^Çevrim dışı$/ })).toBeVisible();

  await page.getByRole('link', { name: 'Gizlilik ve depolama', exact: true }).click();
  await expect(page.getByText(/^Kullanılan alan: /)).not.toHaveText('Kullanılan alan: —');
  await page.getByRole('button', { name: 'Önbelleği temizle' }).click();
  await expect(page.getByText('Önbellek temizlendi.')).toBeVisible();
  const cacheKeys = await page.evaluate(() => caches.keys());
  expect(cacheKeys.filter((key) => key.startsWith('fonksiyonel:'))).toHaveLength(0);
});


test('validate the PWA manifest and activate a waiting update', async ({ baseURL, browserName, context, page }) => {
  test.skip(browserName !== 'chromium', 'Manifest installability errors are exposed by Chromium.');
  const origin = new URL(baseURL!);
  const workerPath = new URL('service-worker.js', origin).pathname;
  let publishUpdate = false;
  const server = createServer((request, response) => {
    const address = new URL(request.url ?? '/', origin);
    void (async () => {
      if (address.origin !== origin.origin || !address.pathname.startsWith(origin.pathname)) {
        response.writeHead(404).end();
        return;
      }
      const upstream = await fetch(address, { redirect: 'manual' });
      response.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
      if (publishUpdate && address.pathname === workerPath) {
        response.end((await upstream.text()).replace(/"version":"([a-f0-9]+)"/, (_, version: string) => `"version":"${version}updated"`));
      } else {
        response.end(Buffer.from(await upstream.arrayBuffer()));
      }
    })().catch(() => { if (response.headersSent) response.end(); else response.writeHead(502).end(); });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing local test server address.');
    const app = new URL(origin.pathname, `http://127.0.0.1:${address.port}`);
    await page.goto(app.href);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    const cdp = await context.newCDPSession(page);
    const manifest = await cdp.send('Page.getAppManifest');
    expect(manifest.errors).toEqual([]);
    expect(manifest.url).toBe(new URL('manifest.webmanifest', app).href);
    const data = JSON.parse(manifest.data!);
    expect(data.name).toBe('Functional');
    expect(data.display).toBe('standalone');
    expect(new URL(data.start_url, manifest.url).href).toBe(app.href);
    expect(new URL(data.scope, manifest.url).href).toBe(app.href);
    expect(data.icons.map((icon: { sizes: string }) => icon.sizes)).toContain('512x512');
    await expect.poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);

    publishUpdate = true;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    const update = page.getByRole('button', { name: 'Yeni sürümü yükle' });
    await expect(update).toBeVisible();
    expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting))).toBe(true);
    await Promise.all([page.waitForEvent('load'), update.click()]);
    await expect(page.getByRole('searchbox')).toBeVisible();
    await expect(update).toHaveCount(0);
    await expect.poll(async () => page.evaluate(() => caches.keys())).toEqual([expect.stringMatching(/updated$/)]);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('keeps the static catalog hidden while the home app is loading', async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.goto('./');
  await expect(page.locator('#root')).toBeEmpty();
  await expect(page.locator('.static-catalog')).toHaveCount(0);
});

test('offers desktop installers with the current and previous release names', async ({ page }) => {
  const releaseUrl = 'https://github.com/yusuf-mete-aloglu/fonksiyonel/releases/download/v0.4.0/';
  const windows = releaseUrl + 'Functional-Windows-x64.exe';
  const macos = releaseUrl + 'Fonksiyonel-macOS-universal.dmg';
  await page.route('**/release.json?minute=*', (route) => route.fulfill({
    json: { version: '0.4.0', windows, macos },
  }));
  await page.goto('./#indir');
  await expect(page.getByRole('link', { name: 'Windows için indir (EXE)' })).toHaveAttribute('href', windows);
  await expect(page.getByRole('link', { name: 'macOS için indir (DMG)' })).toHaveAttribute('href', macos);
});
