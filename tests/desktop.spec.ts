import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { open, samplePdf, submit, wavFixture } from './media-fixtures';

const configuration = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));

type NativeCall =
  | { command: 'save'; options: { defaultPath: string; filters?: Array<{ extensions: string[] }> } }
  | { command: 'write'; path: string; bytes: number[] };

declare global {
  interface Window {
    nativeSave: { path: string | null; writeFails: boolean; calls: NativeCall[] };
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fonksiyonel:language', JSON.stringify('en'));
    window.nativeSave = { path: null, writeFails: false, calls: [] };
    Object.defineProperties(window, {
      isTauri: { value: true },
      __TAURI_INTERNALS__: { value: {
        invoke: async (
          command: string,
          args: { options: Extract<NativeCall, { command: 'save' }>['options'] } | Uint8Array,
          options?: { headers?: { path?: string } },
        ) => {
          const native = window.nativeSave;
          if (command === 'plugin:dialog|save' && 'options' in args) {
            native.calls.push({ command: 'save', options: args.options });
            return native.path;
          }
          if (command === 'plugin:fs|write_file' && args instanceof Uint8Array) {
            native.calls.push({ command: 'write', path: decodeURIComponent(options?.headers?.path ?? ''), bytes: [...args] });
            if (native.writeFails) throw new Error('Could not write to the selected path.');
            return;
          }
          throw new Error(`Unexpected Tauri command: ${command}`);
        },
      } },
    });
  });
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': configuration.app.security.csp } });
  });
});

test('native utility exports handle cancellation and write errors before saving the selected file', async ({ page }) => {
  await page.goto('./#indir');
  await expect(page.getByText('62 tools', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Desktop app' })).toHaveCount(0);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);

  await open(page, 'qr-create');
  await page.getByLabel('Text or URL').fill('Merhaba İstanbul');
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await save.click();
  await expect(save).toBeEnabled();
  expect(await page.evaluate(() => window.nativeSave.calls)).toEqual([
    { command: 'save', options: { defaultPath: 'qr-code.png' } },
  ]);
  await expect(page.getByText('Saved.', { exact: true })).toHaveCount(0);

  const selectedPath = 'C:\\Users\\Test\\Çıktı.png';
  await page.evaluate((path) => Object.assign(window.nativeSave, { path, writeFails: true, calls: [] }), selectedPath);
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('The file could not be saved.');

  await page.evaluate(() => Object.assign(window.nativeSave, { writeFails: false, calls: [] }));
  await save.click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const calls = await page.evaluate(() => window.nativeSave.calls);
  expect(calls).toHaveLength(2);
  expect(calls[1]).toMatchObject({ command: 'write', path: selectedPath });
  if (calls[1].command !== 'write') throw new Error('Expected output bytes.');
  expect(Buffer.from(calls[1].bytes).subarray(1, 4).toString()).toBe('PNG');
});

test('native image converter keeps the selected format when saving', async ({ page }) => {
  await open(page, 'image-convert');
  const buffer = await readFile(new URL('./fixtures/rgb-gradient.heic', import.meta.url));
  await page.locator('input[type=file]').setInputFiles([{ buffer, name: 'gradient.heic', mimeType: 'image/heic' }]);
  await page.getByRole('combobox', { name: 'Output format' }).selectOption('png');
  await page.getByRole('button', { name: 'Convert all' }).click();
  const save = page.getByRole('button', { name: 'Save output for gradient.heic' });
  await page.evaluate(() => { window.nativeSave.path = '/tmp/png'; });
  await save.click();
  await expect(page.getByText('Dosya adına .png uzantısını ekleyin.')).toBeVisible();
  expect(await page.evaluate(() => window.nativeSave.calls)).toMatchObject([
    { command: 'save', options: { filters: [{ extensions: ['png'] }] } },
  ]);
  await page.evaluate(() => { window.nativeSave.path = '/tmp/çıktı.PNG'; });
  await save.click();
  await expect.poll(async () => page.evaluate(() => window.nativeSave.calls.at(-1)?.command)).toBe('write');
});

test('desktop policy allows the packaged PDF and audio processing workers', async ({ page }) => {
  test.setTimeout(85_000);
  await open(page, 'pdf-text');
  await submit(page, [await samplePdf('Local PDF')]);
  await expect(page.getByRole('textbox', { name: 'Local PDF-text.txt' })).toHaveValue('Local PDF');

  await open(page, 'audio-convert');
  await submit(page, [wavFixture()]);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible({ timeout: 45_000 });
});
