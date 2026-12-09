import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { FileDownload } from '../../components/file-download';
import { desktop } from '../../platform';
import { checkedFiles, language } from './shared';
import type { Language, Operation, Result } from './shared';
import './file-tool.css';

type Download = Result & { url?: string; inputUrl?: string };

function bytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KiB`;
  return `${(size / 1024 / 1024).toFixed(2)} MiB`;
}

function release(results: Download[]) {
  for (const result of results) {
    if (result.url) URL.revokeObjectURL(result.url);
    if (result.inputUrl) URL.revokeObjectURL(result.inputUrl);
  }
}

function Preview({ url, mime, name }: { url: string; mime: string; name: string }) {
  if (/^image\/(png|jpeg|webp|gif)$/.test(mime)) return <img src={url} alt={name} loading="lazy" />;
  if (mime.startsWith('video/')) return <video src={url} controls preload="metadata" aria-label={name} />;
  if (mime.startsWith('audio/')) return <audio src={url} controls preload="metadata" aria-label={name} />;
  return null;
}

export default function FileTool({ operation, lang }: { operation: Operation; lang: Language }) {
  const id = useId();
  const current = useRef<AbortController | null>(null);
  const activeResults = useRef<Download[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [values, setValues] = useState(() => Object.fromEntries(operation.fields.map((field) => [field.id, field.value])));
  const [results, setResults] = useState<Download[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const t = (tr: string, en: string) => language(lang, tr, en);

  useEffect(() => () => {
    current.current?.abort();
    current.current = null;
    release(activeResults.current);
  }, []);

  function replaceResults(next: Download[]) {
    release(activeResults.current);
    activeResults.current = next;
    setResults(next);
  }

  function choose(selection: File[]) {
    if (busy) return;
    setError('');
    setNotice('');
    replaceResults([]);
    try {
      if (!operation.multiple && selection.length > 1) throw new Error(t('Tek dosya seçin.', 'Select one file.'));
      setFiles(checkedFiles(selection, operation.maxFileMiB, lang));
    } catch (failure) {
      setFiles([]);
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setError('');
    setNotice('');
    setProgress(undefined);
    replaceResults([]);
    try {
      const jobs = checkedFiles(files, operation.maxFileMiB, lang);
      const output = await operation.run({
        files: jobs,
        lang,
        values,
        signal: controller.signal,
        progress: (done, total) => setProgress({ done, total }),
      });
      controller.signal.throwIfAborted();
      replaceResults(output.map((result) => ({
        ...result,
        url: result.blob && (!desktop || result.preview) ? URL.createObjectURL(result.blob) : undefined,
        inputUrl: result.preview && result.input ? URL.createObjectURL(result.input) : undefined,
      })));
      setNotice(t('İşlem tamamlandı.', 'Processing complete.'));
    } catch (failure) {
      if (current.current === controller) {
        if (controller.signal.aborted) setNotice(t('İşlem iptal edildi.', 'Processing cancelled.'));
        else setError(failure instanceof Error ? failure.message : String(failure));
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        setBusy(false);
      }
    }
  }

  async function copy(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setNotice(t('Kopyalandı.', 'Copied.'));
    } catch {
      setError(t('Pano erişimi yok. Sonuç metnini seçip kopyalayın.', 'Clipboard unavailable. Select and copy the result text.'));
    }
  }

  return (
    <div className="file-workbench">
      <form onSubmit={submit}>
        {operation.help && <p className="file-help">{operation.help[lang === 'tr' ? 0 : 1]}</p>}
        <div
          className="file-drop"
          data-dragging={dragging}
          onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); choose(Array.from(event.dataTransfer.files)); }}
        >
          <label htmlFor={id}>{operation.multiple ? t('Dosyaları seç veya buraya bırak', 'Choose or drop files') : t('Dosyayı seç veya buraya bırak', 'Choose or drop a file')}</label>
          <input key={files.length ? 'chosen' : 'empty'} id={id} type="file" accept={operation.accept} multiple={operation.multiple} disabled={busy}
            onChange={(event) => {
              const selection = Array.from(event.target.files ?? []);
              event.target.value = '';
              if (selection.length) choose(selection);
            }} />
          <small>{operation.maxFileMiB} MiB / {t('dosya', 'file')}</small>
        </div>
        {!!files.length && (
          <ol className="file-selection">
            {files.map((file, index) => (
              <li key={`${index}-${file.name}`}><span>{file.name} · {bytes(file.size)}</span>
                {files.length > 1 && operation.multiple && (
                  <span className="file-actions">
                    <button type="button" disabled={busy || index === 0} aria-label={`${file.name} ${t('yukarı', 'up')}`}
                      onClick={() => { const next = [...files]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setFiles(next); replaceResults([]); }}>↑</button>
                    <button type="button" disabled={busy || index === files.length - 1} aria-label={`${file.name} ${t('aşağı', 'down')}`}
                      onClick={() => { const next = [...files]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; setFiles(next); replaceResults([]); }}>↓</button>
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        <div className="file-fields">
          {operation.fields.map((field) => (
            <label key={field.id}>
              {lang === 'tr' ? field.tr : field.en}
              {field.choices ? (
                <select disabled={busy} value={values[field.id]} onChange={(event) => setValues({ ...values, [field.id]: event.target.value })}>
                  {field.choices.map(([value, tr, en]) => <option key={value} value={value}>{t(tr, en)}</option>)}
                </select>
              ) : (
                <input disabled={busy} value={values[field.id]} type={field.type ?? 'text'} min={field.min} max={field.max} step={field.step}
                  onChange={(event) => setValues({ ...values, [field.id]: event.target.value })} />
              )}
            </label>
          ))}
        </div>
        <div className="file-actions">
          <button className="file-primary" type="submit" disabled={busy || !files.length}>{t('İşle', 'Process')}</button>
          {busy && <button type="button" onClick={() => current.current?.abort()}>{t('İptal et', 'Cancel')}</button>}
          {busy && <progress aria-label={t('İşlem ilerlemesi', 'Processing progress')} value={progress?.done} max={progress?.total} />}
        </div>
      </form>
      {error && <p className="file-error" role="alert">{error}</p>}
      <p role="status" className="file-notice">{notice}</p>
      {!!results.length && <div className="file-results">
        {results.map((result, index) => (
          <article className="file-result" key={`${index}-${result.name}`}>
            <div className="file-result-title">
              <strong>{result.name}</strong>
              {result.blob && <span>
                {result.input && <>{bytes(result.input.size)} → </>}{bytes(result.blob.size)}
                {result.input && ` (${new Intl.NumberFormat(lang, { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(100 * (result.blob.size / result.input.size - 1))}%)`}
              </span>}
            </div>
            {!!result.palette?.length && <div className="file-palette">
              {result.palette.map((color) => <button type="button" key={color} onClick={() => void copy(color)}><span style={{ backgroundColor: color }} />{color}</button>)}
            </div>}
            {result.preview && result.url && result.blob && <div className="file-comparison">
              {result.inputUrl && result.input && /^image\/(png|jpeg|webp|gif)$/.test(result.input.type) && <figure>
                <Preview url={result.inputUrl} mime={result.input.type} name={t('Önce', 'Before')} /><figcaption>{t('Önce', 'Before')}</figcaption>
              </figure>}
              <figure>
                <Preview url={result.url} mime={result.blob.type} name={result.name} />
                {result.inputUrl && <figcaption>{t('Sonra', 'After')}</figcaption>}
              </figure>
            </div>}
            {result.text !== undefined && <textarea readOnly value={result.text} rows={8} aria-label={result.name} />}
            <div className="file-actions">
              {result.blob && <FileDownload blob={result.blob} name={result.name} url={result.url}
                className="file-download" lang={lang} label={desktop ? t('Kaydet', 'Save') : t('İndir', 'Download')} />}
              {result.text !== undefined && <button type="button" onClick={() => void copy(result.text ?? '')}>{t('Kopyala', 'Copy')}</button>}
            </div>
          </article>
        ))}
      </div>}
    </div>
  );
}
