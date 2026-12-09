import { boundedInteger } from './shared'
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

const paragraphs = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed posuere tempor est, ac consequat mauris euismod sit amet. Pellentesque habitant morbi tristique senectus et netus et malesuada fames ac turpis egestas.',
  'Donec at justo a lacus dignissim ultrices. Integer eu nibh et est feugiat elementum. Vivamus vitae mi ac leo venenatis semper. Aliquam erat volutpat. Morbi viverra neque quis vestibulum tincidunt.',
  'Curabitur cursus rutrum mi, non congue orci efficitur sed. Etiam fermentum, nibh et bibendum malesuada, nibh lacus suscipit ipsum, quis porta enim nulla vitae neque. Nam in augue sit amet ante finibus volutpat.',
  'Suspendisse eget urna nec elit faucibus pharetra. Cras cursus posuere arcu, sed accumsan velit condimentum ac. Nulla facilisi. Praesent quis mi nulla. Phasellus auctor ipsum quis sapien pulvinar imperdiet.',
  'Maecenas nec odio ac lectus sodales accumsan. Proin id dolor et urna gravida malesuada nec eget mauris. Ut feugiat metus libero, eu luctus sem placerat sed. Donec eleifend lorem quam, vel rutrum dolor porta eget.',
]

export function loremIpsum(count: string) {
  return Array.from({ length: boundedInteger(count, 1, 20) }, (_, index) => paragraphs[index % paragraphs.length]).join('\n\n')
}
