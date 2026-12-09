export type Operation =
  | { action: 'diff'; source: string; target: string }
  | { action: 'regex'; source: string; pattern: string; flags: string }
  | { action: 'markdown'; source: string }
  | { action: 'json-yaml' | 'json-format'; source: string; mode: string }
  | { action: 'html-minify' | 'css-minify' | 'js-minify'; source: string }
  | { action: 'zip-create'; files: File[] }
  | { action: 'zip-open'; file: File }
  | { action: 'qr-read'; width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }

export type DiffChunk = { value: string; added?: boolean; removed?: boolean }
export type Product = {
  text?: string
  diff?: DiffChunk[]
  files?: { name: string; bytes: Uint8Array<ArrayBuffer> }[]
}
export type WorkerMessage = { product: Product } | { error: string; turkish?: string }
