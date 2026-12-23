import { expect, test } from '@playwright/test';
import { sampleImage } from './media-fixtures';

test('conversion direction, filters and back navigation on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  const search = page.getByRole('searchbox');
  const links = page.locator('.kit-card h3 a');
  for (const [query, id] of [['PDF → JPG', 'pdf-images'], ['JPEG to PDF', 'pdf-from-images']]) {
    await search.fill(query);
    await expect(links).toHaveCount(1);
    await expect(links).toHaveAttribute('href', new URL(`tools/${id}/`, page.url()).pathname);
  }
  await search.fill('pdf');
  await page.locator('.kit-filters').getByText('PDF', { exact: true }).click();
  const last = links.last();
  await last.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(100);
  await last.click();
  await expect(page.locator('.file-workbench')).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue('pdf');
  await expect(page.locator('.kit-filters [aria-pressed=true]')).toHaveText('PDF');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(y, -1);
  await expect(last).toBeFocused();
  await page.locator('.kit-dock').getByText('Favorites').click();
  await expect(page.getByRole('dialog')).toContainText('Star a tool');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 360);
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await page.locator('.kit-dock').getByText('Settings').click();
  await expect(page.getByRole('heading', { name: 'Privacy and storage' })).toBeVisible();
});

test('batch additions, removal, denied share and one-time file transfer', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      canShare: { value: () => true },
      share: { value: async () => { throw new DOMException('Denied', 'NotAllowedError'); } },
    });
  });
  await page.goto('./#/tool/image-compress');
  const image = await sampleImage(page);
  await page.locator('.file-drop input').setInputFiles(image);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add files' }).click();
  await (await chooser).setFiles({ ...image, name: 'extra.png' });
  await expect(page.locator('.file-selection li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove extra.png' }).click();
  await page.locator('.file-primary').click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Check permissions');
  await page.getByRole('button', { name: /Open in · Image resize/ }).click();
  await expect(page).toHaveURL(/image-resize$/);
  await expect(page.locator('.file-selection')).toContainText('mug');
  await page.reload();
  await expect(page.locator('.file-primary')).toBeDisabled();
});

test('example input and clear reset both JSON editors', async ({ page }) => {
  await page.goto('./#/tool/json-format');
  await page.getByRole('button', { name: 'Use example' }).click();
  await page.getByRole('button', { name: 'Run' }).click();
  await expect(page.locator('.util-result-text')).toHaveValue(/"key"/);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.locator('textarea')).toHaveCount(1);
  await expect(page.locator('textarea')).toHaveValue('');
});

test('mobile sheets browse tools without clearing an active editor', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#/tool/json-format');
  await page.getByText('Use example').click();
  const dock = page.locator('.kit-dock');
  const sheet = page.getByRole('dialog');
  await dock.getByText('Categories').click();
  await sheet.getByText('PDF', { exact: true }).click();
  await expect(sheet.getByText('PDF editor')).toBeVisible();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByLabel('Input')).toHaveValue('{"key":"value"}');
  await dock.getByText('Recent').click();
  await expect(sheet.getByText('JSON formatter and validator')).toBeVisible();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await dock.getByText('Categories').click();
  await sheet.getByText('PDF', { exact: true }).click();
  await sheet.getByText('PDF editor').click();
  await expect(page).toHaveURL(/pdf-preview$/);
  await dock.getByText('Home').click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 320);
});
