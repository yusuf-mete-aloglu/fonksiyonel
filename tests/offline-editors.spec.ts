import { expect, test } from '@playwright/test';
import { open, output, sampleImage, submit, wavFixture } from './media-fixtures';

test('prepares unused engines, then converts audio without a connection', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium service worker integration');
  test.setTimeout(90000);
  await page.goto('./#/privacy');
  await page.getByRole('button', { name: 'Prepare for offline use' }).click();
  await expect(page.getByText('This version is ready for offline use.')).toBeVisible({ timeout: 45000 });
  await context.setOffline(true);
  await open(page, 'audio-convert');
  await submit(page, [wavFixture()]);
  expect((await output(page)).subarray(0, 3).toString()).toBe('ID3');
  await open(page, 'json-format');
  await page.getByText('Use example').click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.locator('.util-result-text')).toHaveValue(/"key"/);
});

test('consolidates favorites and keeps editor inputs between modes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fonksiyonel:favorites', JSON.stringify(['image-crop', 'image-flip', 'uuid'])));
  await page.goto('./');
  await expect(page.locator('#kit-catalog-title + span')).toHaveText('40 tools');
  await page.locator('.kit-filters').getByText('Favorites').click();
  await expect(page.locator('.kit-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'Image editor' }).click();
  await page.locator('.file-drop input').setInputFiles(await sampleImage(page));
  await page.locator('.kit-modes a[href$="image-flip"]').click();
  await expect(page.locator('.file-selection')).toContainText('mug.png');
  await open(page, 'sort-lines');
  await page.getByLabel('Input').fill('sample');
  await page.locator('.kit-modes a[href$="unique-lines"]').click();
  await expect(page.getByLabel('Input')).toHaveValue('sample');
});
