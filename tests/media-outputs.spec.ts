import { expect, test } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { open, output, pdf, sampleImage, submit, wavFixture } from './media-fixtures';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fonksiyonel:language', JSON.stringify('en')));
});

test('checks image tool results', async ({ page }) => {
  const actions: Array<{ id: string; controls?: Record<string, string>; options?: Record<string, string>; check: (bytes: Buffer) => void }> = [
    { id: 'image-compress', check: (bytes) => expect(bytes.readUInt16BE(0)).toBe(0xffd8) },
    { id: 'image-crop', controls: { 'Width (px)': '20', 'Height (px)': '15' }, check: (bytes) => {
      expect(bytes.readUInt32BE(16)).toBe(20); expect(bytes.readUInt32BE(20)).toBe(15);
    }},
    { id: 'image-rotate', check: (bytes) => { expect(bytes.readUInt32BE(16)).toBe(96); expect(bytes.readUInt32BE(20)).toBe(128); }},
    { id: 'image-flip', check: (bytes) => expect(bytes.subarray(1, 4).toString()).toBe('PNG') },
    { id: 'image-metadata', check: (bytes) => expect(JSON.parse(bytes.toString())).toMatchObject({ format: 'PNG', width: 128, height: 96 }) },
    { id: 'image-strip', check: (bytes) => expect(bytes.subarray(1, 4).toString()).toBe('PNG') },
    { id: 'image-favicon', check: (bytes) => { expect(bytes.readUInt16LE(2)).toBe(1); expect(bytes[6]).toBe(32); }},
    { id: 'image-palette', check: (bytes) => expect(bytes.toString()).toMatch(/#ffffff/i) },
    { id: 'image-batch', controls: { 'Resolution (%)': '50' }, check: (bytes) => expect(bytes.readUInt32BE(16)).toBe(64) },
    { id: 'image-svg', options: { 'Output format': 'svg' }, check: (bytes) => expect(bytes.toString()).toContain('data:image/png;base64,') },
  ];
  await open(page, 'image-crop');
  const image = await sampleImage(page);
  for (const {id, controls, options, check} of actions) {
    await test.step(id, async () => {
      await open(page, id);
      for (const [label, value] of Object.entries(controls ?? {})) await page.getByLabel(label).fill(value);
      for (const [label, value] of Object.entries(options ?? {})) await page.getByLabel(label).selectOption(value);
      await submit(page, id === 'image-batch' ? [image, {...image, name: 'other.png'}] : [image]);
      check(await output(page));
      if (id === 'image-batch') check(await output(page, 1));
      if (id === 'image-svg') {
        const svg = await output(page);
        await open(page, id);
        await submit(page, [{ name: 'converted.svg', mimeType: 'image/svg+xml', buffer: svg }]);
        expect((await output(page)).readUInt32BE(16)).toBe(128);
      }
    });
  }
});

test('checks remaining PDF tool outputs', async ({ page }) => {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [index, width] of [100, 200, 300].entries()) document.addPage([width, 120]).drawText(`PDF ${index + 1}`, { x: 15, y: 15, font });
  const fixture = {...pdf, buffer: Buffer.from(await document.save()) };
  const actions: Array<{ id: string; configure?: () => Promise<void>; check: (out: PDFDocument) => void }> = [
    { id: 'pdf-rotate', configure: async () => { await page.getByLabel('Pages (e.g. 1, 3-5)').fill('2'); }, check: (out) => expect(out.getPages().map(page => page.getRotation().angle)).toEqual([0, 90, 0]) },
    { id: 'pdf-delete', configure: async () => { await page.getByLabel('Pages (e.g. 1, 3-5)').fill('2'); }, check: (out) => expect(out.getPages().map(page => page.getWidth())).toEqual([100, 300]) },
    { id: 'pdf-reorder', configure: async () => { await page.getByLabel('New order (e.g. 3, 1-2)').fill('3,1,2'); }, check: (out) => expect(out.getPages().map(page => page.getWidth())).toEqual([300, 100, 200]) },
    { id: 'pdf-compress', check: (out) => expect(out.getPageCount()).toBe(3) },
    { id: 'pdf-compress', configure: async () => { await page.getByLabel('Compression method').selectOption('raster'); await page.getByLabel('Longest side (px)').fill('250'); }, check: (out) => expect(out.getPages().map(page => page.getWidth())).toEqual([100, 200, 300]) },
  ];
  for (const { id, configure, check } of actions) {
    await test.step(id, async () => {
      await open(page, id);
      await configure?.();
      await submit(page, [fixture]);
      check(await PDFDocument.load(await output(page)));
    });
  }
  await open(page, 'pdf-preview');
  await submit(page, [fixture]);
  await expect(page.locator('.file-comparison img')).toHaveCount(3);
  await open(page, 'pdf-from-images');
  const image = await sampleImage(page);
  await submit(page, [image, {...image, name: 'second.png'}]);
  expect((await PDFDocument.load(await output(page))).getPageCount()).toBe(2);
});

test('checks remaining AV outputs', async ({ page }) => {
  await open(page, 'audio-convert');
  await page.getByLabel('Audio format').selectOption('ogg');
  await submit(page, [wavFixture()]);
  expect((await output(page)).subarray(0, 4).toString()).toBe('OggS');
  await open(page, 'audio-trim');
  await page.getByLabel('Start (s)').fill('.1');
  await page.getByLabel('End (s)').fill('.4');
  await page.getByLabel('Audio format').selectOption('wav');
  await submit(page, [wavFixture()]);
  const trimmedAudio = await output(page);
  expect(trimmedAudio.subarray(0, 4).toString()).toBe('RIFF');
  expect(trimmedAudio.length).toBeLessThan(6000);
  await open(page, 'video-trim');
  await page.getByLabel('End (s)').fill('1');
  const buffer = await readFile(new URL('./fixtures/animated-blocks.webm', import.meta.url));
  await submit(page, [{ name: 'combined.webm', mimeType: 'video/webm', buffer }]);
  const converted = { name: 'combined.mp4', mimeType: 'video/mp4', buffer: await output(page) };
  await open(page, 'video-audio');
  await submit(page, [converted]);
  expect((await output(page)).subarray(0, 3).toString()).toBe('ID3');
  await open(page, 'video-convert');
  await page.getByLabel('Video format').selectOption('webm');
  await submit(page, [converted]);
  expect((await output(page)).readUInt32BE(0)).toBe(0x1a45dfa3);
  await open(page, 'video-compress');
  await submit(page, [converted]);
  expect((await output(page)).subarray(4, 8).toString()).toBe('ftyp');
});

test('uses the initially opened media tool after warming caches and going offline', async ({ page, context }) => {
  await open(page, 'audio-convert');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await submit(page, [wavFixture()]);
  expect((await output(page)).subarray(0, 3).toString()).toBe('ID3');
  await page.waitForFunction(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      if ((await cache.keys()).some((request) => /ffmpeg.*\.wasm$/.test(request.url))) return true;
    }
    return false;
  });
  await context.setOffline(true);
  await page.reload();
  await submit(page, [wavFixture()]);
  expect((await output(page)).subarray(0, 3).toString()).toBe('ID3');
});
