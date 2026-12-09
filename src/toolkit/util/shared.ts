export type Language = 'tr' | 'en'
export const MAX_TEXT = 200_000
export const MIB = 1024 * 1024

export function wording(lang: Language, tr: string, en: string) {
  return lang === 'tr' ? tr : en
}

export class ToolError extends Error {
  constructor(readonly turkish: string, english: string) {
    super(english)
  }
}

export function explainError(lang: Language, error: unknown) {
  if (error instanceof ToolError) return wording(lang, error.turkish, error.message)
  const context = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  const message = wording(lang, 'İşlem tamamlanamadı. Girdiyi kontrol edin.', 'The operation failed. Check your input.')
  return context ? `${message} ${context.slice(0, 250)}` : message
}

export function boundedInteger(value: string, min: number, max: number) {
  const parsed = Number(value)
  if (!value.trim() || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new ToolError(`${min} ile ${max} arasında bir tam sayı girin.`, `Enter a whole number between ${min} and ${max}.`)
  }
  return parsed
}

export function limitFiles(files: File[], maxFiles: number, maxBytes: number) {
  if (files.length === 0) throw new ToolError('En az bir dosya seçin.', 'Choose at least one file.')
  if (files.length > maxFiles || files.reduce((sum, file) => sum + file.size, 0) > maxBytes) {
    throw new ToolError(
      `En fazla ${maxFiles} dosya ve toplam ${maxBytes / MIB} MiB seçin.`,
      `Choose up to ${maxFiles} files totaling at most ${maxBytes / MIB} MiB.`,
    )
  }
}

export async function checksum(data: BufferSource, algorithm: string) {
  const digest = await crypto.subtle.digest(algorithm, data)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
