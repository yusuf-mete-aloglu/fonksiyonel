import { Inflate, zipSync } from 'fflate'
import { ToolError } from './shared'
import { ZIP_COUNT_LIMIT, ZIP_CREATE_LIMIT, ZIP_ENTRY_LIMIT, ZIP_INPUT_LIMIT, ZIP_TOTAL_LIMIT } from './zip-limits'

const utf8 = new TextDecoder('utf-8', { fatal: true })
const cp437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ '

type ArchiveEntry = { name: string; bytes: Uint8Array<ArrayBuffer> }

function invalidZip(): never {
  throw new ToolError('ZIP hasarlı veya desteklenmeyen bir biçimde. Şifreli, çok parçalı ve ZIP64 arşivleri desteklenmiyor.',
    'The ZIP is damaged or uses an unsupported format. Encrypted, split, and ZIP64 archives are unsupported.')
}

function resourceLimit(): never {
  throw new ToolError('ZIP sınırları aşıldı. En fazla 128 öğe, her dosya için 25 MiB ve toplam 64 MiB açılabilir.',
    'ZIP limits exceeded. Extraction supports up to 128 entries, 25 MiB per file, and 64 MiB in total.')
}

function safeName(name: string) {
  const base = name.replace(/\/$/u, '')
  return base.length > 0 && base.length <= 512 && !/[:\\\u0000-\u001F\u007F]/u.test(base)
    && base.split('/').every((part) => part.trim() && !/^\.{1,2}$/u.test(part.trim()))
}

function legacyName(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte < 128 ? String.fromCharCode(byte) : cp437[byte - 128]).join('')
}

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function inflateBounded(compressed: Uint8Array<ArrayBuffer>, size: number) {
  const bytes = new Uint8Array(size)
  let written = 0
  const inflate = new Inflate((chunk) => {
    if (chunk.length + written > bytes.length) resourceLimit()
    bytes.set(chunk, written)
    written += chunk.length
  })
  const stride = 4096
  for (let offset = 0; offset < compressed.length; offset += stride) {
    inflate.push(compressed.subarray(offset, offset + stride), offset + stride >= compressed.length)
  }
  if (size !== written || compressed.length === 0) invalidZip()
  return bytes
}

export function extractZip(input: ArrayBuffer): ArchiveEntry[] {
  if (input.byteLength > ZIP_INPUT_LIMIT) resourceLimit()
  const view = new DataView(input)
  const u16 = (offset: number) => view.getUint16(offset, true)
  const u32 = (offset: number) => view.getUint32(offset, true)
  const bytes = new Uint8Array(input)
  let endOffset = bytes.length - 22
  while (endOffset >= Math.max(0, bytes.length - 22 - 65_535)) {
    if (u32(endOffset) === 0x06054b50 && endOffset + 22 + u16(endOffset + 20) === bytes.length) break
    endOffset--
  }
  if (endOffset < Math.max(0, bytes.length - 22 - 65_535)) invalidZip()
  const count = u16(endOffset + 10)
  const centralSize = u32(endOffset + 12)
  const centralStart = u32(endOffset + 16)
  if (u16(endOffset + 4) || u16(endOffset + 6) || count !== u16(endOffset + 8) || centralStart + centralSize !== endOffset) invalidZip()
  if (count > ZIP_COUNT_LIMIT) resourceLimit()

  const entries: ArchiveEntry[] = []
  const names = new Set<string>()
  let total = 0
  let offset = centralStart
  for (let index = 0; index < count; index++) {
    if (offset + 46 > endOffset || u32(offset) !== 0x02014b50 || u16(offset + 34)) invalidZip()
    const flags = u16(offset + 8)
    const method = u16(offset + 10)
    const crc = u32(offset + 16)
    const compressedLength = u32(offset + 20)
    const size = u32(offset + 24)
    const nameLength = u16(offset + 28)
    const nameStart = offset + 46
    const local = u32(offset + 42)
    offset = nameStart + nameLength + u16(offset + 30) + u16(offset + 32)
    if (offset > endOffset || local + 30 > centralStart || u32(local) !== 0x04034b50
      || (flags & 0x2061) || (method !== 0 && method !== 8) || u16(local + 6) !== flags || u16(local + 8) !== method
      || u16(local + 26) !== nameLength || (method === 0 && compressedLength !== size)) invalidZip()
    const start = local + 30 + nameLength + u16(local + 28)
    if (start + compressedLength > centralStart || nameLength === 0 || nameLength > 2048) invalidZip()
    const archiveName = bytes.subarray(nameStart, nameStart + nameLength)
    if (!archiveName.every((byte, byteIndex) => byte === bytes[local + 30 + byteIndex])) invalidZip()
    const name = flags & 0x800 ? utf8.decode(archiveName) : legacyName(archiveName)
    if (!safeName(name) || names.has(name)) {
      throw new ToolError('ZIP güvensiz veya yinelenen dosya yolları içeriyor.', 'The ZIP contains unsafe or duplicate file paths.')
    }
    names.add(name)
    total += size
    if (size > ZIP_ENTRY_LIMIT || total > ZIP_TOTAL_LIMIT) resourceLimit()
    if (name.endsWith('/')) {
      if (size) invalidZip()
      continue
    }
    const compressed = bytes.subarray(start, start + compressedLength)
    const data = method === 0 ? compressed.slice() : inflateBounded(compressed, size)
    if (crc32(data) !== crc) invalidZip()
    entries.push({ name, bytes: data })
  }
  if (offset !== endOffset) invalidZip()
  return entries
}

export async function createZip(files: File[]) {
  const entries: Record<string, Uint8Array<ArrayBuffer>> = Object.create(null)
  if (!files.length || files.length > ZIP_COUNT_LIMIT || files.reduce((total, file) => total + file.size, 0) > ZIP_CREATE_LIMIT) {
    resourceLimit()
  }
  for (const [index, file] of files.entries()) {
    if (file.size > ZIP_ENTRY_LIMIT) resourceLimit()
    const sanitized = file.name.replace(/[/\\:\u0000-\u001F\u007F]/gu, '_').trim().slice(0, 250)
    const base = safeName(sanitized) ? sanitized : `file-${index + 1}`
    const extensionStart = base.lastIndexOf('.')
    const name = extensionStart > 0 ? base.slice(0, extensionStart) : base
    const extension = extensionStart > 0 ? base.slice(extensionStart) : ''
    let candidate = base
    for (let copy = 2; candidate in entries; copy++) candidate = `${name} (${copy})${extension}`
    entries[candidate] = new Uint8Array(await file.arrayBuffer())
  }
  return zipSync(entries)
}
