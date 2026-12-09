import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { zipSync } from 'fflate'
import { entries } from '../src/toolkit/util/entries'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('fonksiyonel:language')) localStorage.setItem('fonksiyonel:language', JSON.stringify('en'))
  })
})

async function open(page: Page, id: string) {
  const entry = entries.find(([key]) => key === id)
  if (!entry) throw new Error(`Unknown tool: ${id}`)
  await page.goto(`#/tool/${id}`)
  await expect(page.getByRole('heading', { level: 1, name: entry[2], exact: true })).toBeVisible()
}

async function run(page: Page) {
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  return page.getByRole('textbox', { name: 'Output', exact: true })
}

test('text counting, sorting, case conversion, whitespace repair and sample generation', async ({ page }) => {
  await open(page, 'word-counter')
  await page.getByLabel('Input', { exact: true }).fill('Merhaba dünya 🛠')
  await expect(await run(page)).toHaveValue(/Words — 2[\s\S]*Characters \(Unicode code points\) — 15/)
  await open(page, 'text-case')
  await page.getByLabel('Operation').selectOption('title')
  await page.getByLabel('Input').fill('HELLO WORLD')
  await expect(await run(page)).toHaveValue('Hello World')
  await open(page, 'unique-lines')
  await page.getByLabel('Input').fill('a\nb\na')
  await expect(await run(page)).toHaveValue('a\nb')
  await open(page, 'sort-lines')
  await page.getByLabel('Input').fill('file10\nfile2\nfile1')
  await expect(await run(page)).toHaveValue('file1\nfile2\nfile10')
  await open(page, 'trim-text')
  await page.getByLabel('Input').fill('  a  b\n\n\n  c ')
  await expect(await run(page)).toHaveValue('a b\n\nc')
  await open(page, 'lorem-ipsum')
  await page.getByLabel('Number of paragraphs').fill('2')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue(/^Lorem ipsum[\s\S]*\n\nDonec/)
})

test('diff and Markdown render locally, with active document elements omitted', async ({ page }) => {
  await open(page, 'text-diff')
  await page.getByLabel('Original text').fill('same\nold')
  await page.getByLabel('Revised text').fill('same\nnew')
  await run(page)
  await expect(page.locator('.util-diff pre')).toContainText('− old')
  await expect(page.locator('.util-diff pre')).toContainText('+ new')
  await open(page, 'markdown-preview')
  const imageRequests: string[] = []
  page.on('request', (request) => { if (request.url().endsWith('/example.png')) imageRequests.push(request.url()) })
  await page.getByLabel('Input').fill('# Heading\n\n**Bold**\n\n![Remote image](/example.png)\n\n<img src="/example.png">\n<iframe title="embedded"></iframe>')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Heading' })).toBeVisible()
  await expect(page.locator('.util-markdown strong')).toHaveText('Bold')
  await expect(page.locator('.util-markdown :is(img, iframe)')).toHaveCount(0)
  expect(imageRequests).toHaveLength(0)
})

test('developer conversions, timestamp, hash, UUID, and local JWT inspection', async ({ page }) => {
  await open(page, 'json-format')
  await page.getByLabel('Input').fill('{"name":"Ada"}')
  await expect(await run(page)).toHaveValue('{\n  "name": "Ada"\n}')
  await page.getByLabel('Input').fill('{"id":9007199254740993,"values":[{},[]]}')
  await expect(await run(page)).toHaveValue(/9007199254740993[\s\S]*\{\}[\s\S]*\[\]/)
  await page.getByLabel('Input').fill('{')
  await run(page)
  await expect(page.getByText('The operation failed.', { exact: false })).toBeVisible()
  await open(page, 'json-yaml')
  await page.getByLabel('Input').fill('{"name":"Ada"}')
  await expect(await run(page)).toHaveValue('name: Ada\n')
  await page.getByLabel('Operation').selectOption('yaml')
  await page.getByLabel('Input').fill('name: Ada\nversion: 3')
  await expect(await run(page)).toHaveValue('{\n  "name": "Ada",\n  "version": 3\n}')
  await open(page, 'base64')
  await page.getByLabel('Input').fill('İstanbul')
  await expect(await run(page)).toHaveValue('xLBzdGFuYnVs')
  await page.getByLabel('Operation').selectOption('decode')
  await page.getByLabel('Input').fill('xLBzdGFuYnVs')
  await expect(await run(page)).toHaveValue('İstanbul')
  await open(page, 'url-encoding')
  await page.getByLabel('Input').fill('x y&z')
  await expect(await run(page)).toHaveValue('x%20y%26z')
  await open(page, 'timestamp')
  await page.getByLabel('Timestamp or date').fill('0')
  await expect(await run(page)).toHaveValue('1970-01-01T00:00:00.000Z')
  await open(page, 'hash')
  await page.getByLabel('Input').fill('abc')
  await expect(await run(page)).toHaveValue('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  await open(page, 'uuid')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
  await open(page, 'jwt-view')
  await expect(page.getByRole('note').filter({ hasText: 'It does not verify the signature.' })).toBeVisible()
  await page.getByLabel('JWT', { exact: true }).fill('eyJhbGciOiJub25lIn0.eyJuYW1lIjoiQWRhIn0.')
  await expect(await run(page)).toHaveValue(/"name": "Ada"/)
})

test('browser workers run HTML, CSS and JavaScript minifiers and regex matching', async ({ page }) => {
  for (const [id, input, output] of [
    ['html-minify', '<!-- remove --><p>  Ada  Lovelace  </p>', /^<p>\s*Ada Lovelace\s*<\/p>$/],
    ['css-minify', '.a { color: red; padding: 0px; }', '.a{color:red;padding:0}'],
    ['js-minify', 'function add (a, b) { return a + b; }', 'function add(n,d){return n+d}'],
  ] as const) {
    await open(page, id)
    await page.getByLabel('Input').fill(input)
    await expect(await run(page)).toHaveValue(output)
  }
  await open(page, 'regex-test')
  await page.getByLabel('Pattern').fill('(?<word>[a-z]+)')
  await page.getByLabel('Test text').fill('abc 123 def')
  await expect(await run(page)).toHaveValue(/"word": "abc"[\s\S]*"index": 8[\s\S]*"word": "def"/)
  await page.getByLabel('Pattern').fill('[')
  await run(page)
  await expect(page.getByText('The operation failed.', { exact: false })).toBeVisible()
})

test('color, gradient, shadow, password and unit tools yield actionable output', async ({ page }) => {
  await open(page, 'color-convert')
  await page.getByLabel('Color', { exact: true }).fill('hsl(120 100% 50%)')
  await expect(await run(page)).toHaveValue('#00ff00\nrgb(0, 255, 0)\nhsl(120 100% 50%)')
  await open(page, 'css-gradient')
  await page.getByRole('button', { name: 'Generate CSS', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue('background: linear-gradient(135deg, #6de2ce, #3c67d9);')
  await open(page, 'box-shadow')
  await page.getByRole('button', { name: 'Generate CSS', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue(/^box-shadow: 0px 8px 24px 0px #[a-f0-9]{8};$/)
  await open(page, 'password')
  await page.getByRole('button', { name: 'Generate password', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^a-zA-Z0-9]).{20}$/)
  await open(page, 'unit-converter')
  await page.getByRole('button', { name: 'Convert', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue('0.001 km')
})

test('QR PNG round-trips and barcode downloads as SVG', async ({ page }) => {
  await open(page, 'qr-create')
  await page.getByLabel('Text or URL').fill('Merhaba İstanbul')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByAltText('Generated code')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download', exact: true }).click()])
  expect(download.suggestedFilename()).toBe('qr-code.png')
  const file = await download.path()
  await open(page, 'qr-read')
  await page.locator('input[type="file"]').setInputFiles({ name: 'qr-code.png', mimeType: 'image/png', buffer: await readFile(file) })
  await page.getByRole('button', { name: 'Read QR code', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue('Merhaba İstanbul')
  await page.locator('input[type="file"]').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('broken file') })
  await page.getByRole('button', { name: 'Read QR code', exact: true }).click()
  await expect(page.getByText('Choose a supported single-frame', { exact: false })).toBeVisible()
  await open(page, 'barcode')
  await page.getByLabel('Barcode format').selectOption('EAN13')
  await page.getByLabel('Barcode value').fill('590123412345')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByAltText('Generated code')).toBeVisible()
  const [barcode] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download', exact: true }).click()])
  expect(barcode.suggestedFilename()).toBe('barcode.svg')
  const svg = await readFile(await barcode.path(), 'utf8')
  expect(svg).toContain('<svg ')
  expect(svg).toContain('>901234</text>')
  expect(svg).toContain('>123457</text>')
})

test('ZIP round-trips and applies extraction limits, and checksum verifies bytes', async ({ page }) => {
  await open(page, 'zip-create')
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'same.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') },
    { name: 'same.txt', mimeType: 'text/plain', buffer: Buffer.from('duplicate') },
  ])
  await page.getByRole('button', { name: 'Create ZIP', exact: true }).click()
  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'archive.zip' }).click()])
  await open(page, 'zip-open')
  await page.locator('input[type="file"]').setInputFiles({ name: 'archive.zip', mimeType: 'application/zip', buffer: await readFile(await zip.path()) })
  await page.getByRole('button', { name: 'Extract ZIP', exact: true }).click()
  await expect(page.getByRole('link', { name: 'same (2).txt', exact: true })).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'same.txt', exact: true }).click()])
  expect(await readFile(await file.path(), 'utf8')).toBe('abc')
  const contents = 'Compressed text. '.repeat(2000)
  const deflated = zipSync({ 'folder/readme.txt': new TextEncoder().encode(contents) })
  await page.locator('input[type="file"]').setInputFiles({ name: 'deflated.zip', mimeType: 'application/zip', buffer: Buffer.from(deflated) })
  await page.getByRole('button', { name: 'Extract ZIP', exact: true }).click()
  const [nested] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'folder/readme.txt', exact: true }).click()])
  expect(await readFile(await nested.path(), 'utf8')).toBe(contents)
  const oversizedData = new Uint8Array(26 * 1024 * 1024)
  const archive = zipSync({ 'large.bin': oversizedData })
  await page.locator('input[type="file"]').setInputFiles({ name: 'oversized.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) })
  await page.getByRole('button', { name: 'Extract ZIP', exact: true }).click()
  await expect(page.getByText('ZIP limits exceeded.', { exact: false })).toBeVisible()
  await open(page, 'checksum')
  await page.locator('input[type="file"]').setInputFiles({ name: 'same.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') })
  await page.getByRole('button', { name: 'Calculate checksum', exact: true }).click()
  await expect(page.getByLabel('Output')).toHaveValue('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

test('regex recovers when the worker stops responding', async ({ page }) => {
  await open(page, 'regex-test')
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message: { action?: string }, ...transfer: unknown[]) {
      if (message.action !== 'regex') Reflect.apply(send, this, [message, ...transfer])
    }
  })
  await page.getByLabel('Pattern').fill('[a-z]+')
  await page.getByLabel('Test text').fill('hello')
  await run(page)
  await expect(page.getByRole('progressbar', { name: 'Processing' })).toBeVisible()
  await expect(page.getByText('The operation timed out.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeEnabled()
})

test('localized text conversion opens on a direct mobile tool page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await page.goto('tools/text-case/')
  await page.evaluate(() => localStorage.setItem('fonksiyonel:language', JSON.stringify('tr')))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Büyük/küçük harf dönüştürme' })).toBeVisible()
  await page.getByLabel('Girdi', { exact: true }).fill('istanbul ışık')
  await page.getByRole('button', { name: 'Çalıştır', exact: true }).click()
  await expect(page.getByLabel('Çıktı', { exact: true })).toHaveValue('İSTANBUL IŞIK')
  const fitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fitsViewport).toBe(true)
})
