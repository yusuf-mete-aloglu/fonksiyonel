import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { open, output, pdf, photo, sampleImage, samplePdf, submit, wavFixture } from './media-fixtures';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fonksiyonel:language', JSON.stringify('en')));
});

test('resizes an image and rejects malformed and oversized input', async ({ page }) => {
  await open(page, 'image-resize');
  await page.getByLabel('Width (px)').fill('40');
  await page.getByLabel('Height (px)').fill('27');
  await submit(page, [await sampleImage(page)]);
  const bytes = await output(page);
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  expect(bytes.readUInt32BE(16)).toBe(40);
  expect(bytes.readUInt32BE(20)).toBe(27);
  await expect(page.locator('.file-comparison img')).toHaveCount(2);
  await submit(page, [{ ...photo, buffer: Buffer.from('not a PNG') }]);
  await expect(page.locator('.file-error')).toBeVisible();
  await page.locator('.file-workbench .file-drop input[type=file]')
    .setInputFiles([{ ...photo, buffer: Buffer.alloc(32 * 1024 * 1024 + 1) }]);
  await expect(page.locator('.file-error')).toContainText('32 MiB');
  await expect(page.locator('.file-workbench button[type=submit]')).toBeDisabled();
});

test('rasterizes a stripped SVG without sending remote requests', async ({ page }) => {
  await open(page, 'image-svg');
  const outgoing: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('invalid.example')) outgoing.push(request.url());
  });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30" onload="throw Error()"><script>throw Error()</script><image href="https://invalid.example/asset.png" width="100" height="100"/><rect width="40" height="30" fill="red"/></svg>';
  await submit(page, [{ name: 'source.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) }]);
  const bytes = await output(page);
  expect(bytes.readUInt32BE(16)).toBe(40);
  expect(bytes.readUInt32BE(20)).toBe(30);
  expect(outgoing).toEqual([]);
});

test('merges, renders, and extracts text from real PDFs', async ({ page }) => {
  await open(page, 'pdf-merge');
  await submit(page, [await samplePdf('Alpha'), await samplePdf('Beta')]);
  const merged = await output(page);
  expect((await PDFDocument.load(merged)).getPageCount()).toBe(2);
  await open(page, 'pdf-text');
  await submit(page, [{ ...pdf, buffer: merged }]);
  await expect(page.getByRole('textbox', { name: 'sample-text.txt' })).toHaveValue(/Alpha\s+Beta/, { timeout: 20_000 });
  await open(page, 'pdf-images');
  await page.getByLabel('Pages (e.g. 1, 3-5)').fill('2');
  await submit(page, [{ ...pdf, buffer: merged }]);
  const raster = await output(page);
  expect(raster.subarray(1, 4).toString()).toBe('PNG');
  expect(raster.readUInt32BE(16)).toBeGreaterThan(200);
  await open(page, 'pdf-split');
  await submit(page, [{ ...pdf, buffer: merged }]);
  await expect(page.locator('.file-download')).toHaveCount(2);
  expect((await PDFDocument.load(await output(page))).getPageCount()).toBe(1);
});

test('encodes real audio in a worker without cross-origin isolation', async ({ page }) => {
  test.setTimeout(70_000);
  await open(page, 'audio-convert');
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(false);
  await submit(page, [wavFixture()]);
  const bytes = await output(page);
  expect(bytes.subarray(0, 3).toString()).toBe('ID3');
  expect(bytes.length).toBeGreaterThan(1000);
});

test('removes a background with the existing model', async ({ page }) => {
  test.setTimeout(70_000);
  await open(page, 'remove-bg');
  await page.locator('input[type=file]').setInputFiles([await sampleImage(page)]);
  await page.getByRole('button', { name: /Convert ready|Convert|Dönüştür/i }).last().click();
  const preview = page.getByRole('img', { name: 'Background removal preview for mug.png' });
  await expect(preview).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('button', { name: 'Download output for mug.png' })).toBeEnabled();
  const alpha = await preview.evaluate(async (element) => {
    const result = await fetch((element as HTMLImageElement).src);
    const image = await createImageBitmap(await result.blob());
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    image.close();
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let transparent = 0;
    let opaque = 0;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] < 64) transparent++;
      if (data[index] > 190) opaque++;
    }
    return { transparent, opaque, size: canvas.width * canvas.height };
  });
  expect(alpha.transparent).toBeGreaterThan(alpha.size / 10);
  expect(alpha.opaque).toBeGreaterThan(alpha.size / 10);
});

test('trims a video, extracts a frame and creates an animated GIF', async ({ page }) => {
  test.setTimeout(90_000);
  const buffer = await readFile(new URL('./fixtures/animated-blocks.webm', import.meta.url));
  const source = { name: 'clip.webm', mimeType: 'video/webm', buffer };
  // Live-recorded WebM may omit duration. A bounded trim creates a seekable input.
  await open(page, 'video-trim');
  await page.getByLabel('End (s)').fill('1');
  await submit(page, [source]);
  const mp4 = await output(page);
  expect(mp4.subarray(4, 8).toString()).toBe('ftyp');
  const converted = { name: 'clip.mp4', mimeType: 'video/mp4', buffer: mp4 };
  await open(page, 'video-frame');
  await submit(page, [converted]);
  expect((await output(page)).subarray(1, 4).toString()).toBe('PNG');
  await open(page, 'video-gif');
  await page.getByLabel('Duration (s)').fill('1');
  await submit(page, [converted]);
  expect((await output(page)).subarray(0, 3).toString()).toBe('GIF');
});

test('decodes HEIC through the existing image converter', async ({ page }) => {
  await open(page, 'image-convert');
  const buffer = await readFile(new URL('./fixtures/rgb-gradient.heic', import.meta.url));
  await page.locator('input[type=file]').setInputFiles([{ buffer, name: 'gradient.heic', mimeType: 'image/heic' }]);
  await page.getByRole('combobox', { name: 'Output format' }).selectOption('png');
  await page.getByRole('button', { name: 'Convert all' }).click();
  const download = page.getByRole('button', { name: 'Download output for gradient.heic' });
  await expect(download).toBeVisible({ timeout: 30_000 });
  const [event] = await Promise.all([page.waitForEvent('download'), download.click()]);
  const filename = await event.path();
  const png = await readFile(filename);
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(64);
  expect(png.readUInt32BE(20)).toBe(48);
});
