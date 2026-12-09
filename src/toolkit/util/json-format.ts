import { MIB, ToolError } from './shared'

export function formatJson(source: string, pretty: boolean) {
  JSON.parse(source)
  // Preserve source number literals and key order after validating the grammar.
  const tokens = source.matchAll(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\]:,]|[^\s{}\[\]:,"]+/gu)
  const parts: string[] = []
  let depth = 0
  let previous = ''
  let size = 0
  for (const [token] of tokens) {
    const closing = token === '}' || token === ']'
    if (closing) depth--
    const empty = (previous === '{' && token === '}') || (previous === '[' && token === ']')
    const lineBreak = pretty && !empty && (closing || previous === '{' || previous === '[' || previous === ',')
    const prefix = lineBreak ? '\n' + '  '.repeat(depth) : pretty && previous === ':' ? ' ' : ''
    size += prefix.length + token.length
    if (size > 2 * MIB) {
      throw new ToolError('JSON çıktısı 2 MiB sınırını aştı.', 'The JSON output exceeds the 2 MiB limit.')
    }
    parts.push(prefix + token)
    if (token === '{' || token === '[') depth++
    previous = token
  }
  return parts.join('')
}
