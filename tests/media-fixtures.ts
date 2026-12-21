import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';

export const photo = { name: 'mug.png', mimeType: 'image/png' };
export const pdf = { name: 'sample.pdf', mimeType: 'application/pdf' };

export async function open(page: Page, tool: string) {
  await page.goto(`tools/${tool}/`);
}

export async function sampleImage(page: Page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 96;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 128, 96);
    context.fillStyle = '#cf3526';
    context.fillRect(35, 27, 45, 45);
    context.lineWidth = 7;
    context.strokeStyle = '#cf3526';
    context.beginPath();
    context.ellipse(85, 46, 12, 13, 0, 0, Math.PI * 2);
    context.stroke();
    return canvas.toDataURL().split(',')[1];
  });
  return { ...photo, buffer: Buffer.from(data, 'base64') };
}

export async function samplePdf(label: string) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  document.addPage([200, 120]).drawText(label, { x: 20, y: 50, font, size: 18 });
  return { ...pdf, name: `${label}.pdf`, buffer: Buffer.from(await document.save()) };
}

export async function submit(page: Page, files: Array<{ name: string; mimeType: string; buffer: Buffer }>) {
  await page.locator('.file-workbench .file-drop input[type=file]').setInputFiles(files);
  await page.locator('.file-workbench button[type=submit]').click();
}

export async function output(page: Page, index = 0) {
  const element = page.locator('.file-download').nth(index);
  await expect(element.or(page.locator('.file-error')).first()).toBeVisible({ timeout: 45_000 });
  expect(await page.locator('.file-error').allTextContents()).toEqual([]);
  const data = await element.evaluate(async (link) => {
    const response = await fetch((link as HTMLAnchorElement).href);
    return Array.from(new Uint8Array(await response.arrayBuffer()));
  });
  return Buffer.from(data);
}

export function wavFixture() {
  const rate = 8000;
  const data = Buffer.alloc(44 + rate * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(rate * 2, 40);
  for (let frame = 0; frame < rate; frame++) data.writeInt16LE(Math.round(16000 * Math.sin(440 * 2 * Math.PI * frame / rate)), 44 + frame * 2);
  return { name: 'sine.wav', mimeType: 'audio/wav', buffer: data };
}
