import { ToolError } from './shared'

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

export function encodeBase64(input: string) {
  const bytes = new TextEncoder().encode(input)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  }
  return btoa(binary)
}

export function decodeBase64(input: string) {
  try {
    return decoder.decode(Uint8Array.from(atob(input), (character) => character.charCodeAt(0)))
  } catch {
    throw new ToolError('Geçerli bir Base64 kodlu UTF-8 metni girin.', 'Enter valid Base64-encoded UTF-8 text.')
  }
}

type RGB = [number, number, number]

function hslToRgb(hue: number, saturation: number, lightness: number): RGB {
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation
  const h = ((hue % 360) + 360) % 360 / 60
  const x = c * (1 - Math.abs(h % 2 - 1))
  const channels: RGB[] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]]
  return channels[Math.floor(h)].map((channel) => Math.round(255 * (channel + lightness - c / 2))) as RGB
}

function parseColor(input: string): RGB {
  const color = input.trim().toLowerCase()
  if (/^#?(?:[a-f\d]{3}|[a-f\d]{6})$/u.test(color)) {
    let hex = color.replace(/^#/u, '')
    if (hex.length === 3) hex = [...hex].map((channel) => channel.repeat(2)).join('')
    return [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16)) as RGB
  }
  const parsed = /^(rgb|hsl)\(\s*([^,\s]+)(?:\s*,\s*|\s+)([^,\s]+)(?:\s*,\s*|\s+)([^,\s]+)\s*\)$/u.exec(color)
  if (parsed) {
    const [, format, ...parts] = parsed
    const numbers = parts.map((part) => Number.parseFloat(part))
    if (format === 'rgb' && parts.every((part, index) =>
      /^\d+(?:\.\d+)?%?$/u.test(part) && numbers[index] <= (part.endsWith('%') ? 100 : 255))) {
      return numbers.map((number, index) => Math.round(number * (parts[index].endsWith('%') ? 255 / 100 : 1))) as RGB
    }
    if (format === 'hsl' && /^-?\d+(?:\.\d+)?(?:deg)?$/u.test(parts[0]) && Number.isFinite(numbers[0])
      && parts.slice(1).every((part, index) => /^\d+(?:\.\d+)?%$/u.test(part) && numbers[index + 1] <= 100)) {
      return hslToRgb(numbers[0], numbers[1] / 100, numbers[2] / 100)
    }
  }
  throw new ToolError('Örnek renkler: #6de2ce, rgb(109, 226, 206), hsl(170 67% 66%).',
    'Example colors: #6de2ce, rgb(109, 226, 206), hsl(170 67% 66%).')
}

export function convertColor(input: string) {
  const rgb = parseColor(input)
  const [r, g, b] = rgb.map((channel) => channel / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  const lightness = (max + min) / 2
  const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0
  let hue = 0
  if (delta > 0) {
    if (max === r) hue = (g - b) / delta
    else if (max === g) hue = (b - r) / delta + 2
    else hue = (r - g) / delta + 4
    hue = (hue * 60 + 360) % 360
  }
  const round = (number: number) => Number(number.toFixed(1))
  const hex = '#' + rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')
  const output = `${hex}\nrgb(${rgb.join(', ')})\nhsl(${round(hue)} ${round(saturation * 100)}% ${round(lightness * 100)}%)`
  return { hex, output }
}

const alphabets = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}?',
}

export function randomPassword(length: number, groups: (keyof typeof alphabets)[]) {
  if (!groups.length || length < groups.length || length > 128) {
    throw new ToolError('En az bir karakter grubu seçin ve uzunluğu kontrol edin.', 'Choose at least one character group and check the length.')
  }
  const pool = groups.map((group) => alphabets[group]).join('')
  const limit = Math.floor(256 / pool.length) * pool.length
  const bytes = new Uint8Array(128)
  while (true) {
    let password = ''
    while (password.length < length) {
      crypto.getRandomValues(bytes)
      for (const byte of bytes) {
        if (byte < limit) password += pool[byte % pool.length]
        if (password.length === length) break
      }
    }
    if (groups.every((group) => [...password].some((character) => alphabets[group].includes(character)))) return password
  }
}
