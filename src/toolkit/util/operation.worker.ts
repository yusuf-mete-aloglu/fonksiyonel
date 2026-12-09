import { MIB, ToolError } from './shared'
import type { Operation, Product, WorkerMessage } from './protocol'

function checkInterchangeValue(_key: string, value: unknown) {
  if (typeof value === 'number' && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
    throw new ToolError('Bu sayı JSON ve YAML arasında kayıpsız dönüştürülemiyor.',
      'This number cannot be converted between JSON and YAML without loss.')
  }
  return value
}

async function run(operation: Operation): Promise<Product> {
  switch (operation.action) {
    case 'diff': {
      const { diffLines } = await import('diff')
      const diff = diffLines(operation.source, operation.target, { timeout: 750 })
      if (!diff) throw new ToolError('Metin karşılaştırma zaman sınırını aştı. Daha kısa bir metin deneyin.',
        'The comparison took too long. Try shorter text.')
      return { diff }
    }
    case 'regex': {
      const { pattern, flags, source } = operation
      const regex = new RegExp(pattern, flags)
      const records: { index: number; match: string; captures?: (string | undefined)[]; groups?: Record<string, string> }[] = []
      let truncated = false
      for (const match of source.matchAll(new RegExp(regex, regex.global ? flags : flags + 'g'))) {
        if (records.length >= 100) {
          truncated = true
          break
        }
        records.push({
          index: match.index,
          match: match[0],
          captures: match.length > 1 ? match.slice(1) : undefined,
          groups: match.groups,
        })
        if (!regex.global) break
      }
      return { text: JSON.stringify({ matches: records, truncated }, null, 2) }
    }
    case 'markdown': {
      const { Marked } = await import('marked')
      const markdown = new Marked({ renderer: {
        html: () => '',
        image: ({ text }) => text.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;'),
      } })
      return { text: await markdown.parse(operation.source) }
    }
    case 'json-format': {
      const { formatJson } = await import('./json-format')
      return { text: formatJson(operation.source, operation.mode === 'pretty') }
    }
    case 'json-yaml': {
      const yaml = await import('yaml')
      if (operation.mode === 'json') return { text: yaml.stringify(JSON.parse(operation.source, checkInterchangeValue)) }
      const converted: unknown = yaml.parse(operation.source, { maxAliasCount: 15 })
      if (converted === undefined) throw new ToolError('YAML belgesi boş.', 'The YAML document is empty.')
      return { text: JSON.stringify(converted, checkInterchangeValue, 2) }
    }
    case 'html-minify': {
      const { minify } = await import('html-minifier-terser/dist/htmlminifier.esm.bundle')
      return { text: await minify(operation.source, { collapseWhitespace: true, conservativeCollapse: true, removeComments: true }) }
    }
    case 'css-minify': {
      const { minify } = await import('csso')
      return { text: minify(operation.source).css }
    }
    case 'js-minify': {
      const { minify } = await import('terser')
      return { text: (await minify(operation.source)).code ?? '' }
    }
    case 'zip-create': {
      const { createZip } = await import('./zip')
      const bytes = Uint8Array.from(await createZip(operation.files))
      return { files: [{ bytes, name: 'archive.zip' }] }
    }
    case 'zip-open': {
      const { extractZip } = await import('./zip')
      return { files: extractZip(await operation.file.arrayBuffer()) }
    }
    case 'qr-read': {
      const { default: jsQR } = await import('jsqr')
      const match = jsQR(operation.data, operation.width, operation.height, { inversionAttempts: 'attemptBoth' })
      if (!match) throw new ToolError('Görüntüde QR kodu bulunamadı. Daha net bir görüntü deneyin.',
        'No QR code was found. Try a clearer image.')
      return { text: match.data }
    }
  }
}

self.addEventListener('message', async (event: MessageEvent<Operation>) => {
  try {
    const product = await run(event.data)
    if (product.text && (product.text.length > 2 * MIB || new Blob([product.text]).size > 2 * MIB)) {
      throw new ToolError('Metin çıktısı 2 MiB sınırını aştı.', 'Text output exceeded the 2 MiB limit.')
    }
    const message: WorkerMessage = { product }
    self.postMessage(message, { transfer: product.files?.map((item) => item.bytes.buffer) ?? [] })
  } catch (error) {
    const message: WorkerMessage = {
      error: error instanceof Error ? error.message : String(error),
      turkish: error instanceof ToolError ? error.turkish : undefined,
    }
    self.postMessage(message)
  }
})
