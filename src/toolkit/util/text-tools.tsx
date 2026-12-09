import { useState } from 'react'
import { boundedInteger, checksum, ToolError, wording } from './shared'
import type { Language } from './shared'
import { changeCase, cleanWhitespace, loremIpsum, sortLines, textStats, uniqueLines } from './text'
import { convertColor, convertTimestamp, decodeBase64, decodeJwt, encodeBase64 } from './developer'
import { inWorker } from './worker'
import { Choice, Editor, Field, useJob, Workbench } from './ui'
import type { Result } from './ui'

type Option = [value: string, turkish: string, english?: string]

const modes: Record<string, Option[]> = {
  'text-case': [['upper', 'BÜYÜK HARF', 'UPPERCASE'], ['lower', 'küçük harf', 'lowercase'], ['title', 'Başlık Düzeni', 'Title Case']],
  'sort-lines': [['asc', 'Artan', 'Ascending'], ['desc', 'Azalan', 'Descending']],
  'trim-text': [['lines', 'Satırları koru', 'Keep line breaks'], ['all', 'Tek satıra indir', 'Collapse to one line']],
  'json-format': [['pretty', 'Girintili', 'Indented'], ['min', 'Tek satır', 'Compact']],
  'json-yaml': [['json', 'JSON → YAML'], ['yaml', 'YAML → JSON']],
  'base64': [['encode', 'Kodla', 'Encode'], ['decode', 'Çöz', 'Decode']],
  'url-encoding': [['encode', 'Kodla', 'Encode'], ['decode', 'Çöz', 'Decode']],
  'timestamp': [['seconds', 'Unix saniye → ISO 8601', 'Unix seconds → ISO 8601'], ['milliseconds', 'Unix milisaniye → ISO 8601', 'Unix milliseconds → ISO 8601'],
    ['date', 'ISO 8601 → Unix']],
  'hash': [['SHA-256', 'SHA-256'], ['SHA-512', 'SHA-512']],
}

const examples: Record<string, string> = {
  'timestamp': '2026-12-07T13:00:00+03:00',
  'color-convert': 'hsl(170 67% 66%)',
  'markdown-preview': '# Markdown\n\n**Bold** · *italic*',
  'json-format': '{"key":"value"}',
  'url-encoding': 'https://example.com/?search=Türkçe',
}

function presentStats(value: string, lang: Language) {
  const stats = textStats(value, lang)
  const labels = [
    ['Kelime', 'Words', stats.words], ['Karakter (Unicode kod noktası)', 'Characters (Unicode code points)', stats.characters],
    ['Boşluksuz karakter', 'Characters without whitespace', stats.withoutSpaces], ['Satır', 'Lines', stats.lines],
    ['UTF-8 bayt', 'UTF-8 bytes', stats.bytes],
  ] as const
  const number = new Intl.NumberFormat(lang)
  return labels.map(([tr, en, count]) => `${wording(lang, tr, en)} — ${number.format(count)}`).join('\n')
}

export default function TextTools({ id, lang }: { id: string; lang: Language }) {
  const options = modes[id]
  const [mode, setMode] = useState(options?.[0][0] ?? '')
  const [source, setSource] = useState('')
  const [target, setTarget] = useState('')
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState('g')
  const [amount, setAmount] = useState(id === 'uuid' ? '1' : '3')
  const job = useJob(lang)
  const t = (tr: string, en: string) => wording(lang, tr, en)
  const generated = id === 'uuid' || id === 'lorem-ipsum'

  async function execute(signal: AbortSignal): Promise<Result> {
    switch (id) {
      case 'word-counter':
        return { text: presentStats(source, lang) }
      case 'text-diff': {
        const { diff } = await inWorker({ action: 'diff', source, target }, signal)
        return { diff }
      }
      case 'text-case':
        return { text: changeCase(source, mode, lang) }
      case 'unique-lines':
        return { text: uniqueLines(source) }
      case 'sort-lines':
        return { text: sortLines(source, lang, mode === 'desc') }
      case 'trim-text':
        return { text: cleanWhitespace(source, mode) }
      case 'markdown-preview': {
        const [{ text }, { default: purifier }] = await Promise.all([
          inWorker({ action: 'markdown', source }, signal),
          import('dompurify'),
        ])
        if (!purifier.isSupported) throw new ToolError('Bu tarayıcı güvenli Markdown önizlemesi sunamıyor.',
          'This browser cannot provide a safe Markdown preview.')
        const html = purifier.sanitize(text ?? '', {
          ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'del', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'code',
            'ol', 'ul', 'li', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a'],
          ALLOWED_ATTR: ['href', 'start'],
          ALLOW_DATA_ATTR: false,
          ALLOW_ARIA_ATTR: false,
        })
        return { html }
      }
      case 'lorem-ipsum':
        return { text: loremIpsum(amount) }
      case 'json-format': case 'json-yaml': {
        const { text } = await inWorker({ action: id, mode, source }, signal)
        return { text }
      }
      case 'base64':
        return { text: mode === 'encode' ? encodeBase64(source) : decodeBase64(source) }
      case 'url-encoding':
        return { text: mode === 'encode' ? encodeURIComponent(source) : decodeURIComponent(source) }
      case 'html-minify': case 'css-minify': case 'js-minify': {
        const { text } = await inWorker({ action: id, source }, signal)
        return { text }
      }
      case 'regex-test': {
        if (!pattern) throw new ToolError('Bir düzenli ifade girin.', 'Enter a regular expression.')
        const { text } = await inWorker({ action: 'regex', pattern, flags, source }, signal)
        return { text }
      }
      case 'uuid':
        return { text: Array.from({ length: boundedInteger(amount, 1, 100) }, () => crypto.randomUUID()).join('\n') }
      case 'timestamp':
        return { text: convertTimestamp(source, mode) }
      case 'hash':
        return { text: await checksum(new TextEncoder().encode(source), mode) }
      case 'color-convert': {
        const { hex, output } = convertColor(source)
        return { text: output, color: hex }
      }
      case 'jwt-view':
        return { text: decodeJwt(source) }
      default:
        throw new ToolError('Araç bulunamadı.', 'Tool unavailable.')
    }
  }

  const editorLabel = id === 'text-diff' ? t('İlk metin', 'Original text')
    : id === 'jwt-view' ? 'JWT'
      : id === 'regex-test' ? t('Test metni', 'Test text')
        : id === 'color-convert' ? t('Renk', 'Color')
          : id === 'timestamp' ? t('Zaman damgası veya tarih', 'Timestamp or date') : t('Girdi', 'Input')

  return <Workbench job={job} lang={lang} execute={execute}
    label={generated ? t('Oluştur', 'Generate') : id === 'markdown-preview' ? t('Önizle', 'Preview') : undefined}>
    {options && <Choice label={id === 'hash' ? t('Algoritma', 'Algorithm') : t('İşlem', 'Operation')}
      value={mode} options={options.map(([value, tr, en]) => [value, t(tr, en ?? tr)])}
      onChange={(value) => { job.reset(); setMode(value) }} />}
    {id === 'jwt-view' && <p className="util-help" role="note">{t(
      'Bu araç yalnızca JWT başlığını ve içeriğini yerel olarak çözümler. İmza doğrulanmaz.',
      'This tool decodes the JWT header and payload locally. It does not verify the signature.')}</p>}
    {id === 'regex-test' && <div className="util-columns">
      <Field label={t('Düzenli ifade', 'Pattern')} maxLength={1_000} value={pattern} spellCheck={false} placeholder="\\b(\\w+)\\b"
        onChange={(event) => { job.reset(); setPattern(event.target.value) }} />
      <Field label={t('Bayraklar', 'Flags')} maxLength={8} value={flags} spellCheck={false} placeholder="gim"
        onChange={(event) => { job.reset(); setFlags(event.target.value) }} />
    </div>}
    {generated
      ? <Field label={id === 'uuid' ? t('UUID adedi', 'Number of UUIDs') : t('Paragraf sayısı', 'Number of paragraphs')}
        type="number" min="1" max={id === 'uuid' ? 100 : 20} value={amount}
        onChange={(event) => { job.reset(); setAmount(event.target.value) }} />
      : <div className={id === 'text-diff' ? 'util-columns' : undefined}>
        <Editor label={editorLabel} value={source} placeholder={id === 'timestamp' && mode !== 'date'
          ? (mode === 'seconds' ? '1796637600' : '1796637600000') : examples[id]}
          maxLength={id === 'regex-test' ? 50_000 : id === 'color-convert' || id === 'timestamp' ? 80 : undefined}
          rows={id === 'color-convert' || id === 'timestamp' ? 2 : 7}
          onChange={(value) => { job.reset(); setSource(value) }} />
        {id === 'text-diff' && <Editor label={t('İkinci metin', 'Revised text')} value={target}
          onChange={(value) => { job.reset(); setTarget(value) }} />}
      </div>}
  </Workbench>
}
