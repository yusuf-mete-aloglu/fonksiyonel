import { useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent, InputHTMLAttributes, ReactNode } from 'react'
import { FileDownload } from '../../components/file-download'
import { desktop, selectedFiles } from '../../platform'
import { explainError, MAX_TEXT, wording } from './shared'
import type { Language } from './shared'
import type { DiffChunk } from './protocol'

export type Download = { blob: Blob; name: string }
export type Result = { text?: string; diff?: DiffChunk[]; html?: string; files?: Download[]; image?: Download; color?: string }

export function Editor({ label, value, onChange, maxLength = MAX_TEXT, placeholder, rows = 7 }: {
  label: string; value: string; onChange: (value: string) => void; maxLength?: number; placeholder?: string; rows?: number
}) {
  return <label className="util-field">{label}
    <textarea value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} rows={rows}
      placeholder={placeholder} spellCheck={false} />
  </label>
}

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="util-field">{label}<input {...props} /></label>
}

export function Choice({ label, options, value, onChange }: {
  label: string; options: [string, string][]; value: string; onChange: (value: string) => void
}) {
  return <label className="util-field">{label}
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>
}

export function FilePicker({ lang, files, onChange, accept, multiple, note }: {
  lang: Language; files: File[]; onChange: (files: File[]) => void; accept?: string; multiple?: boolean; note: string
}) {
  const [dragging, setDragging] = useState(false)
  const id = useId()
  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = selectedFiles(event.currentTarget)
    if (selected.length) onChange(selected)

  }
  return <div className={`util-drop ${dragging ? 'util-dragging' : ''}`}
    onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
    onDragLeave={(event) => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
    }}
    onDrop={(event) => { event.preventDefault(); setDragging(false); onChange(Array.from(event.dataTransfer.files)) }}>
    <label htmlFor={id}>{wording(lang, 'Dosya seçin veya buraya bırakın', 'Choose a file or drop it here')}</label>
    <input id={id} type="file" accept={accept} multiple={multiple} onChange={pick} />
    <span>{note}</span>
    {files.length > 0 && <ul className="util-files">{files.map((file, index) =>
      <li key={index}>{file.name} · {new Intl.NumberFormat(lang).format(file.size)} B
        <button type="button" aria-label={wording(lang, `Kaldır ${file.name}`, `Remove ${file.name}`)}
          onClick={() => onChange(files.filter((_, i) => i !== index))}>×</button>
      </li>)}</ul>}
    {files.length > 1 && <p role="status">{wording(lang, `${files.length} dosya seçildi`, `${files.length} files selected`)}</p>}
  </div>
}

export function useJob(lang: Language) {
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])

  function cancel() {
    active.current?.abort()
    active.current = null
    setRunning(false)
  }

  function reset() {
    cancel()
    setResult(undefined)
    setError('')
  }

  async function run(execute: (signal: AbortSignal) => Promise<Result> | Result) {
    reset()
    const job = new AbortController()
    active.current = job
    setRunning(true)
    try {
      const value = await execute(job.signal)
      if (active.current === job) setResult(value)
    } catch (err) {
      if (!job.signal.aborted && active.current === job) setError(explainError(lang, err))
    } finally {
      if (active.current === job) {
        active.current = null
        setRunning(false)
      }
    }
  }

  return { result, running, error, run, reset, cancel }
}

type Job = ReturnType<typeof useJob>

function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

function DownloadLink({ file, lang }: { file: Download; lang: Language }) {
  const url = useBlobUrl(desktop ? undefined : file.blob)
  return <FileDownload {...file} url={url || undefined} className="button secondary util-download" lang={lang} label={file.name} />
}

function ImageResult({ file, lang }: { file: Download; lang: Language }) {
  const url = useBlobUrl(file.blob)
  return <div className="util-generated">
    {url && <img src={url} width="320" alt={wording(lang, 'Oluşturulan kod', 'Generated code')} />}
    <FileDownload {...file} url={url || undefined} className="button secondary" lang={lang}
      label={desktop ? wording(lang, 'Kaydet', 'Save') : wording(lang, 'İndir', 'Download')} />
  </div>
}

function Copy({ text, lang }: { text: string; lang: Language }) {
  const [status, setStatus] = useState('')
  return <div className="util-actions">
    <button className="button secondary" type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text)
        setStatus(wording(lang, 'Kopyalandı.', 'Copied.'))
      } catch {
        setStatus(wording(lang, 'Panoya erişilemedi. Çıktıyı seçip kopyalayın.', 'Clipboard access failed. Select the output to copy it.'))
      }
    }}>{wording(lang, 'Kopyala', 'Copy')}</button>
    <span role="status">{status}</span>
  </div>
}

function formatDiff(chunk: DiffChunk) {
  const marker = chunk.added ? '+ ' : chunk.removed ? '− ' : '  '
  const lines = chunk.value.replace(/\r\n?/gu, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines.map((line) => marker + line + '\n').join('')
}

export function Output({ result, lang }: { result: Result; lang: Language }) {
  const diffText = result.diff?.map(formatDiff).join('')
  return <section className="util-output" aria-label={wording(lang, 'Sonuç', 'Result')}>
    {result.color && <div className="util-swatch" style={{ background: result.color }} aria-hidden="true" />}
    {result.html !== undefined && <div className="util-markdown" dangerouslySetInnerHTML={{ __html: result.html }} />}
    {result.diff && <div className="util-diff">
      <p className="util-help">{wording(lang, '+ Eklenen · − Silinen', '+ Added · − Removed')}</p>
      <pre>{result.diff.map((chunk, index) =>
        <span key={index} className={chunk.added ? 'util-added' : chunk.removed ? 'util-removed' : undefined}>{formatDiff(chunk)}</span>
      )}</pre>
    </div>}
    {result.text !== undefined && <textarea className="util-result-text" aria-label={wording(lang, 'Çıktı', 'Output')}
      value={result.text} readOnly rows={Math.min(Math.max(result.text.split('\n').length + 1, 3), 16)} />}
    {(result.text !== undefined || diffText !== undefined) && <Copy text={result.text ?? diffText ?? ''} lang={lang} />}
    {result.image && <ImageResult key={result.image.name} file={result.image} lang={lang} />}
    {result.files && (result.files.length ? <ul className="util-files">{result.files.map((file) =>
      <li key={file.name}><DownloadLink file={file} lang={lang} /> <span>{new Intl.NumberFormat(lang).format(file.blob.size)} B</span></li>)}</ul>
      : <p>{wording(lang, 'Arşivde indirilebilir dosya yok.', 'There are no downloadable files in the archive.')}</p>)}
  </section>
}

export function Workbench({ job, lang, execute, label, children }: {
  job: Job; lang: Language; execute: (signal: AbortSignal) => Promise<Result> | Result; label?: string; children: ReactNode
}) {
  return <div className="util-workbench">
    <form onSubmit={(event) => { event.preventDefault(); void job.run(execute) }}>
      {children}
      <div className="util-actions">
        <button className="button primary" type="submit" disabled={job.running}>{label ?? wording(lang, 'Çalıştır', 'Run')}</button>
        {job.running && <><progress aria-label={wording(lang, 'İşleniyor', 'Processing')} />
          <button type="button" className="button secondary" onClick={job.cancel}>{wording(lang, 'İptal', 'Cancel')}</button></>}
      </div>
    </form>
    <div className="sr-only" role="status">{job.result ? wording(lang, 'Sonuç hazır.', 'Result ready.') : ''}</div>
    {job.error && <p className="util-error" role="alert">{job.error}</p>}
    {job.result && <Output result={job.result} lang={lang} />}
  </div>
}
