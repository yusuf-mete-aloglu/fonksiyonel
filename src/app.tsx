import { ArrowDownToLine, ArrowLeftRight, FileImage, FolderOpen, Image, LockKeyhole, MonitorDown, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Downloads } from './components/downloads';
import { QueueRow } from './components/queue-row';
import type { QueueItem } from './components/queue-row';
import { MAX_QUEUE_BYTES } from './conversion/image-formats';
import { analyzeFile, formatGroups, getTargets } from './conversion/registry';
import { desktop } from './platform';
import { t } from './toolkit/shell/content';
import type { Language } from './toolkit/shell/content';

const MAX_QUEUE_COUNT = 40;
const MAX_RETAINED_OUTPUT_BYTES = 128 * 1024 * 1024;

function isReady(item: QueueItem): boolean {
  return item.state.status === 'ready' || item.state.status === 'failed';
}

function errorMessage(error: unknown, lang: Language): string {
  if (lang === 'en') return 'The operation could not be completed. Check the image and try again.';
  return error instanceof Error ? error.message : 'İşlem tamamlanamadı. Dosyayı yeniden seçin.';
}

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes('Files');
}

export function App({ lang = 'tr', embedded = false, removeBackgroundDefault = false }: {
  lang?: Language;
  embedded?: boolean;
  removeBackgroundDefault?: boolean;
} = {}) {
  const l = (tr: string, en: string) => t(lang, [tr, en]);
  const Main = embedded ? 'div' : 'main';
  const [showDownloads, setShowDownloads] = useState(!desktop && window.location.hash === '#indir');
  const [items, setItems] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState<'inspecting' | 'converting' | null>(null);
  const [message, setMessage] = useState('');
  const [isDragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const dragDepth = useRef(0);
  const nextId = useRef(0);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    function handleRoute() {
      setShowDownloads(window.location.hash === '#indir');
      main.current?.focus();
      window.scrollTo(0, 0);
    }
    function preventFileNavigation(event: globalThis.DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    }
    if (!desktop && !embedded) window.addEventListener('hashchange', handleRoute);
    window.addEventListener('dragover', preventFileNavigation);
    window.addEventListener('drop', preventFileNavigation);
    return () => {
      window.removeEventListener('hashchange', handleRoute);
      window.removeEventListener('dragover', preventFileNavigation);
      window.removeEventListener('drop', preventFileNavigation);
    };
  }, [embedded]);

  function patchItem(id: string, patch: Partial<QueueItem>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  async function addFiles(files: File[]) {
    if (locked.current || !files.length) return;
    locked.current = true;
    setBusy('inspecting');
    const added: QueueItem[] = [];
    let bytes = items.reduce((total, item) => total + (item.state.status === 'unsupported' ? 0 : item.file.size), 0);
    for (const file of files) {
      if (items.length + added.length >= MAX_QUEUE_COUNT) break;
      if (bytes + file.size > MAX_QUEUE_BYTES) continue;
      bytes += file.size;
      added.push({
        id: String(++nextId.current), file, targets: [], removeBackground: removeBackgroundDefault,
        options: { scale: 100, quality: 85 }, state: { status: 'inspecting' },
      });
    }
    setMessage(added.length < files.length ? l('Bazı dosyalar eklenemedi. Liste sınırı 40 dosya ve 256 MiB.', 'Some files could not be added. The queue is limited to 40 files and 256 MiB.') : '');
    setItems((current) => [...current, ...added]);
    try {
      for (const item of added) {
        try {
          const source = await analyzeFile(item.file);
          const targets = await getTargets(source.format);
          const [target] = targets;
          patchItem(item.id, {
            source, targets, target,
            state: target ? { status: 'ready' } : { status: 'unsupported', message: l('Bu ortam bu görsel için desteklenen bir hedef sunmuyor.', 'This environment offers no supported output format for this image.') },
          });
        } catch (error) {
          patchItem(item.id, { state: { status: 'unsupported', message: errorMessage(error, lang) } });
        }
      }
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function convertItems(requested: QueueItem[]) {
    if (locked.current || !requested.some(isReady)) return;
    locked.current = true;
    setBusy('converting');
    setMessage('');
    let retained = items.reduce((total, item) => total + (item.state.status === 'complete' ? item.state.output.size : 0), 0);
    try {
      for (const item of requested.filter(isReady)) {
        const { source, target } = item;
        if (!source || !target) continue;
        patchItem(item.id, { state: { status: 'running' } });
        try {
          const output = item.removeBackground
            ? await (await import('./conversion/background')).removeBackground(item.file, source.format, item.options)
            : await target.run(item.file, source.dimensions, item.options);
          if (retained + output.size > MAX_RETAINED_OUTPUT_BYTES) {
            throw new Error('Çıktılar için ayrılan bellek dolu. Tamamlanan dosyaları kaydedip listeden kaldırın.');
          }
          retained += output.size;
          patchItem(item.id, { state: { status: 'complete', output } });
        } catch (error) {
          patchItem(item.id, { state: { status: 'failed', message: errorMessage(error, lang) } });
        }
      }
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  function handleDrop(event: DragEvent) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  }

  const readyCount = items.filter(isReady).length;

  return (
    <div className="app-shell">
      {!embedded && <a className="skip-link" href="#icerik" onClick={(event) => { event.preventDefault(); main.current?.focus(); }}>İçeriğe geç</a>}
      {!embedded && <header className="site-header">
        <div className="header-inner">
          {desktop ? <span className="brand"><Brand /></span> : <a className="brand" href="#donustur"><Brand /></a>}
          {!desktop && <nav aria-label="Ana menü">
            <a href="#indir" className="button secondary nav-download" aria-current={showDownloads ? 'page' : undefined}>
              <MonitorDown size={17} aria-hidden="true" /> <span>Masaüstü uygulaması</span>
            </a>
          </nav>}
        </div>
      </header>}
      <Main id="icerik" tabIndex={-1} ref={(element: HTMLElement | null) => { main.current = element; }} className="content">
        {showDownloads ? <Downloads lang={lang} /> : (
          <>
            {!embedded && <section className="hero" aria-labelledby="title">
              <h1 id="title">Görsellerinizi dönüştürün</h1>
              <p>PNG, JPEG, WebP ve HEIC görsellerini dönüştürün veya arka planı kaldırıp saydam PNG olarak kaydedin.</p>
            </section>}
            <section aria-label={l('Dosya ekleme', 'Add files')} className="upload-card">
              <div className={`drop-zone ${isDragging ? 'dragging' : ''}`}
                onDragEnter={(event) => {
                  if (hasFiles(event)) { event.preventDefault(); dragDepth.current++; setDragging(true); }
                }}
                onDragOver={(event) => {
                  if (hasFiles(event)) { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy'; }
                }}
                onDragLeave={() => {
                  dragDepth.current = Math.max(0, dragDepth.current - 1);
                  if (!dragDepth.current) setDragging(false);
                }}
                onDrop={handleDrop}>
                <div className="upload-icon"><Upload size={27} strokeWidth={1.8} aria-hidden="true" /></div>
                <h2>{l('Dosyaları buraya bırakın', 'Drop files here')}</h2>
                <p>{l('Birden fazla görseli aynı anda ekleyebilirsiniz.', 'You can add multiple images at once.')}</p>
                <input ref={fileInput} type="file" multiple hidden onChange={(event) => {
                  const selected = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = '';
                  void addFiles(selected);
                }} />
                <button className="button primary pick" type="button" disabled={busy !== null}
                  onClick={() => fileInput.current?.click()} aria-describedby="upload-limit">
                  <FolderOpen size={18} aria-hidden="true" /> {l('Dosya seç', 'Choose files')}
                </button>
                <p id="upload-limit" className="small">{l('Dosya başına en fazla 32 MiB', 'Up to 32 MiB per file')}</p>
              </div>
              <div className="formats">
                <div className="format-label"><Image size={17} aria-hidden="true" /> {lang === 'tr' ? formatGroups[0].label : 'Image sources'}</div>
                <div className="format-list" aria-label={l('Desteklenen kaynak biçimleri', 'Supported input formats')}>
                  {formatGroups[0].formats.map((format) => <span className="format-pill" key={format.id}>{format.label}</span>)}
                </div>
              </div>
            </section>
            {message && <p className="queue-message" role="status">{message}</p>}
            <section className="queue" aria-labelledby="queue-title">
              <div className="queue-heading">
                <div><h2 id="queue-title">{l('Dosyalar', 'Files')}</h2><span className="count" aria-label={l(`${items.length} dosya`, `${items.length} files`)}>{items.length}</span></div>
                {items.length > 0 && (
                  <div className="queue-actions">
                    <button className="button quiet compact" type="button" disabled={busy !== null} onClick={() => { setItems([]); setMessage(''); }}>
                      <Trash2 size={16} aria-hidden="true" /> {l('Tümünü temizle', 'Clear all')}
                    </button>
                    <button className="button primary compact" type="button" disabled={busy !== null || !readyCount} onClick={() => void convertItems(items)}>
                      <RefreshCw size={16} aria-hidden="true" /> {l('Tümünü dönüştür', 'Convert all')}
                    </button>
                  </div>
                )}
              </div>
              <div className="sr-only" role="status">{busy === 'inspecting' ? l('Dosyalar inceleniyor.', 'Checking files.') : busy === 'converting' ? l('Dönüştürme başladı.', 'Conversion started.') : ''}</div>
              {items.length ? (
                <ul className="queue-list">
                  {items.map((item) => <QueueRow key={item.id} lang={lang} item={item} busy={busy !== null}
                    onChange={(patch) => patchItem(item.id, { ...patch, state: { status: 'ready' } })}
                    onConvert={() => void convertItems([item])}
                    onRemove={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} />)}
                </ul>
              ) : (
                <div className="empty">
                  <FileImage size={28} strokeWidth={1.5} aria-hidden="true" />
                  <p>{l('Henüz dosya eklenmedi', 'No files added')}</p>
                  <span>{l('Başlamak için bir görsel seçin veya sürükleyip bırakın.', 'Pick an image or drag it here to get started.')}</span>
                </div>
              )}
            </section>
            <aside className="privacy" aria-label={l('Dosya gizliliği', 'File privacy')}>
              <span className="tile"><ShieldCheck size={20} aria-hidden="true" /></span>
              <div><strong>{l('Dosyalarınız cihazınızda kalır', 'Your files stay on your device')}</strong><p>{l('Dönüştürme cihazınızda yapılır. Dosyalarınız ve işlem geçmişiniz gönderilmez.', 'The conversion runs on your device. Files and conversion history stay on your device.')}</p></div>
            </aside>
          </>
        )}
      </Main>
      {!embedded && <footer className="site-footer">
        <div><LockKeyhole size={15} aria-hidden="true" /> Cihazda işleme</div>
        {!desktop && <a href="#indir"><ArrowDownToLine size={15} aria-hidden="true" /> Masaüstü sürümleri</a>}
      </footer>}
    </div>
  );
}

function Brand() {
  return <><span className="brand-icon"><ArrowLeftRight size={19} strokeWidth={2.4} aria-hidden="true" /></span> Yerel Dönüştürücü</>;
}
