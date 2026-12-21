import type { Language } from './shared'

export function textStats(input: string, lang: Language) {
  const segments = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(lang, { granularity: 'word' }).segment(input)
    : null
  let words = 0
  if (segments) {
    for (const segment of segments) if (segment.isWordLike) words++
  } else {
    words = input.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0
  }
  return {
    words,
    characters: Array.from(input).length,
    withoutSpaces: Array.from(input.replace(/\s/gu, '')).length,
    lines: input ? input.split(/\r\n|\r|\n/u).length : 0,
    bytes: new TextEncoder().encode(input).length,
  }
}

export function changeCase(input: string, format: string, lang: Language) {
  if (format === 'upper') return input.toLocaleUpperCase(lang)
  if (format === 'lower') return input.toLocaleLowerCase(lang)
  return input.toLocaleLowerCase(lang).replace(/(^|[^\p{L}\p{N}\p{M}])([\p{L}\p{N}])/gu,
    (_, separator: string, letter: string) => separator + letter.toLocaleUpperCase(lang))
}

export function sortLines(input: string, lang: Language, descending: boolean) {
  const collator = new Intl.Collator(lang, { numeric: true })
  const direction = descending ? -1 : 1
  return input.split(/\r\n|\r|\n/u).sort((a, b) => direction * collator.compare(a, b)).join('\n')
}

export function uniqueLines(input: string) {
  return [...new Set(input.split(/\r\n|\r|\n/u))].join('\n')
}

export function cleanWhitespace(input: string, mode: string) {
  if (mode === 'all') return input.replace(/\s+/gu, ' ').trim()
  return input.split(/\r\n|\r|\n/u).map((line) => line.replace(/[^\S\r\n]+/gu, ' ').trim())
    .join('\n').trim().replace(/\n{3,}/gu, '\n\n')
}
