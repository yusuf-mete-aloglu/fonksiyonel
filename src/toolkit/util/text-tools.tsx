import { Draft } from '../shell/editor'
import { useContext, useEffect, useState } from 'react'
import { checksum, ToolError, wording } from './shared'
import type { Language } from './shared'
import { changeCase, cleanWhitespace, sortLines, textStats, uniqueLines } from './text'
import { convertColor, decodeBase64, encodeBase64 } from './developer'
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
  'hash': [['SHA-256', 'SHA-256'], ['SHA-512', 'SHA-512']],
}

const examples: Record<string, string> = {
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
  const draft = useContext(Draft)
  const [source, setSource] = useState(draft?.text ?? '')
  useEffect(() => { if (draft) draft.text = source }, [draft, source])
  const [target, setTarget] = useState('')
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState('g')
  const job = useJob(lang)
  const t = (tr: string, en: string) => wording(lang, tr, en)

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
      case 'hash':
        return { text: await checksum(new TextEncoder().encode(source), mode) }
      case 'color-convert': {
        const { hex, output } = convertColor(source)
        return { text: output, color: hex }
      }
      default:
        throw new ToolError('Araç bulunamadı.', 'Tool unavailable.')
    }
  }

  const editorLabel = id === 'text-diff' ? t('İlk metin', 'Original text')
      : id === 'regex-test' ? t('Test metni', 'Test text')
        : id === 'color-convert' ? t('Renk', 'Color')
          : t('Girdi', 'Input')

  const sample = examples[id]
  return <Workbench job={job} lang={lang} execute={execute}
    label={id === 'markdown-preview' ? t('Önizle', 'Preview') : undefined}>
    {options && <Choice label={id === 'hash' ? t('Algoritma', 'Algorithm') : t('İşlem', 'Operation')}
      value={mode} options={options.map(([value, tr, en]) => [value, t(tr, en ?? tr)])}
      onChange={(value) => { job.reset(); setMode(value) }} />}
    {id === 'regex-test' && <div className="util-columns">
      <Field label={t('Düzenli ifade', 'Pattern')} maxLength={1_000} value={pattern} spellCheck={false} placeholder="\\b(\\w+)\\b"
        onChange={(event) => { job.reset(); setPattern(event.target.value) }} />
      <Field label={t('Bayraklar', 'Flags')} maxLength={8} value={flags} spellCheck={false} placeholder="gim"
        onChange={(event) => { job.reset(); setFlags(event.target.value) }} />
    </div>}
    <div className={id === 'text-diff' ? 'util-columns' : undefined}>
        <Editor label={editorLabel} value={source} placeholder={sample}
          maxLength={id === 'regex-test' ? 50_000 : id === 'color-convert' ? 80 : undefined}
          rows={id === 'color-convert' ? 2 : 7}
          onChange={(value) => { job.reset(); setSource(value) }} />
        {id === 'text-diff' && <Editor label={t('İkinci metin', 'Revised text')} value={target}
          onChange={(value) => { job.reset(); setTarget(value) }} />}
    </div>
    <div className="util-actions">
      {sample && !source && <button type="button" onClick={() => { job.reset(); setSource(sample) }}>{t('Örnek kullan', 'Use example')}</button>}
      <button type="button" disabled={!source && !target && !pattern} onClick={() => {
        job.reset(); setSource(''); setTarget(''); setPattern('')
      }}>{t('Temizle', 'Clear')}</button>
      {id === 'word-counter' && source.length < 10000 && <output>{presentStats(source, lang).split('\n').slice(0, 2).join(' · ')}</output>}
    </div>
  </Workbench>
}
