import { Check, Download, FileImage, LoaderCircle, RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Conversion, ConversionOptions, SourceInfo } from '../conversion/types';
import { png } from '../conversion/image-formats';
import { ShareButton } from './file-download';
import { outputName } from '../conversion/registry';
import { desktop, saveOutput } from '../platform';
import type { Language } from '../toolkit/shell/content';

type JobState =
  | { status: 'inspecting' | 'ready' | 'running' }
  | { status: 'unsupported' | 'failed'; message: string }
  | { status: 'complete'; output: Blob };

export interface QueueItem {
  id: string;
  file: File;
  source?: SourceInfo;
  targets: readonly Conversion[];
  target?: Conversion;
  removeBackground: boolean;
  options: ConversionOptions;
  state: JobState;
}

interface Props {
  item: QueueItem;
  busy: boolean;
  lang?: Language;
  onChange: (patch: Partial<Pick<QueueItem, 'target' | 'options' | 'removeBackground'>>) => void;
  onConvert: () => void;
  onRemove: () => void;
}

export function formatSize(bytes: number, lang: Language = 'tr'): string {
  if (bytes < 1024) return `${bytes} B`;
  const unit = bytes < 1024 ** 2 ? 'KiB' : 'MiB';
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(bytes / (unit === 'KiB' ? 1024 : 1024 ** 2))} ${unit}`;
}

export function QueueRow({ item, busy, onChange, onConvert, onRemove, lang = 'tr' }: Props) {
  const l = (tr: string, en: string) => lang === 'tr' ? tr : en;
  const [exportState, setExportState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [saveError, setSaveError] = useState('');
  const { id, file, source, targets, target, options, state, removeBackground } = item;
  const settingsDisabled = busy || exportState === 'saving';
  const preview = removeBackground && state.status === 'complete' ? state.output : undefined;
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    if (!preview) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(preview);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);

  async function exportFile() {
    if (state.status !== 'complete' || !target) return;
    setExportState('saving');
    setSaveError('');
    try {
      const format = removeBackground ? png : target.target;
      setExportState(await saveOutput(state.output, outputName(file.name, format, removeBackground), format) && desktop ? 'saved' : 'idle');
    } catch (error) {
      setExportState('idle');
      setSaveError(error instanceof Error ? error.message : 'Farklı bir konum seçerek yeniden deneyin.');
    }
  }

  return (
    <li className="queue-row">
      <div className="file-header">
        <span className="file-icon"><FileImage size={20} aria-hidden="true" /></span>
        <div className="file-title">
          <strong>{file.name}</strong>
          <span>{source ? `${source.format.label} · ${source.dimensions.width} × ${source.dimensions.height} px · ` : ''}{formatSize(file.size, lang)}</span>
        </div>
        <button type="button" className="icon-button" disabled={settingsDisabled} aria-label={l(`${file.name} dosyasını kaldır`, `Remove ${file.name}`)} onClick={onRemove}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {target && (
        <fieldset className="settings" disabled={settingsDisabled} aria-label={l(`${file.name} dönüşüm ayarları`, `Conversion settings for ${file.name}`)}>
          <label htmlFor={`format-${id}`}>{l('Hedef biçim', 'Output format')}
            {removeBackground ? (
              <select id={`format-${id}`} disabled value="png"><option value="png">{l('Saydam PNG', 'Transparent PNG')}</option></select>
            ) : <select id={`format-${id}`} value={target.target.id} onChange={(event) => {
              setExportState('idle');
              onChange({ target: targets.find((candidate) => candidate.target.id === event.target.value) });
            }}>
              {targets.map((candidate) => <option key={candidate.target.id} value={candidate.target.id}>{candidate.target.label}</option>)}
            </select>}
          </label>
          <label htmlFor={`size-${id}`}>{l('Boyut', 'Scale')}
            <select id={`size-${id}`} value={options.scale} onChange={(event) => {
              setExportState('idle');
              onChange({ options: { ...options, scale: Number(event.target.value) } });
            }}>
              {target.settings.scales.map((scale) => <option key={scale} value={scale}>{scale === 100 ? l('Orijinal (%100)', 'Original (100%)') : l(`%${scale}`, `${scale}%`)}</option>)}
            </select>
          </label>
          {!removeBackground && target.settings.quality && (
            <label htmlFor={`quality-${id}`}>{l(`Kalite · %${options.quality}`, `Quality · ${options.quality}%`)}
              <input id={`quality-${id}`} type="range" min="10" max="100" step="5" value={options.quality} onChange={(event) => {
                setExportState('idle');
                onChange({ options: { ...options, quality: Number(event.target.value) } });
              }} />
            </label>
          )}
          {!removeBackground && target.note && <p className="small settings-note">{l(target.note, 'Transparent areas are filled with white when exporting JPEG.')}</p>}
          <label className="background-option">
            <input type="checkbox" checked={removeBackground} onChange={(event) => {
              setExportState('idle');
              onChange({ removeBackground: event.currentTarget.checked });
            }} />
            {l('Arka planı kaldır', 'Remove background')}
          </label>
        </fieldset>
      )}
      {preview && previewUrl && (
        <figure className="cutout-preview">
          <img src={previewUrl} alt={l(`${file.name} arka planı kaldırılmış önizleme`, `Background removal preview for ${file.name}`)} />
        </figure>
      )}
      <div className="row-footer">
        <p className={`job-status ${state.status}`} role="status">
          {state.status === 'inspecting' && l('Dosya inceleniyor…', 'Checking file…')}
          {state.status === 'ready' && l('Dönüştürmeye hazır', 'Ready to convert')}
          {state.status === 'running' && <><LoaderCircle className="spin" size={16} aria-hidden="true" /> {removeBackground ? l('Arka plan kaldırılıyor…', 'Removing background…') : l('Dönüştürülüyor…', 'Converting…')}</>}
          {state.status === 'complete' && <><Check size={16} aria-hidden="true" /> {l('Tamamlandı', 'Complete')} · {formatSize(state.output.size, lang)} · {state.output.size >= file.size ? '+' : '−'}{formatSize(Math.abs(state.output.size - file.size), lang)}</>}
          {state.status === 'unsupported' && state.message}
          {state.status === 'failed' && `${l('Dönüşüm başarısız.', 'Conversion failed.')} ${state.message}`}
        </p>
        {state.status === 'complete' && (
          <button className="button secondary compact" type="button" disabled={exportState === 'saving'}
            onClick={() => void exportFile()} aria-label={l(`${file.name} çıktısını ${desktop ? 'kaydet' : 'indir'}`, `${desktop ? 'Save' : 'Download'} output for ${file.name}`)}>
            <Download size={16} aria-hidden="true" /> {exportState === 'saving' ? l('Kaydediliyor…', 'Saving…') : desktop ? l('Kaydet', 'Save') : l('İndir', 'Download')}
          </button>
        )}
        {state.status === 'complete' && target && <ShareButton blob={state.output} name={outputName(file.name, removeBackground ? png : target.target, removeBackground)} lang={lang} />}
        {(state.status === 'ready' || state.status === 'failed') && (
          <button className="button quiet compact" type="button" disabled={busy}
            onClick={onConvert} aria-label={l(`${file.name} dosyasını ${state.status === 'failed' ? 'yeniden dene' : 'dönüştür'}`, `${state.status === 'failed' ? 'Retry' : 'Convert'} ${file.name}`)}>
            <RefreshCw size={15} aria-hidden="true" /> {state.status === 'failed' ? l('Yeniden dene', 'Retry') : l('Dönüştür', 'Convert')}
          </button>
        )}
      </div>
      {state.status === 'complete' && exportState === 'saved' && <p className="job-status complete" role="status">{l('Dosya kaydedildi.', 'File saved.')}</p>}
      {state.status === 'complete' && saveError && <p className="job-status failed" role="alert">{l('Dosya kaydedilemedi.', 'The file could not be saved.')} {saveError}</p>}
    </li>
  );
}
