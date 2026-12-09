import { useState } from 'react'
import { inspectImage } from '../../conversion/image-formats'
import { checksum, limitFiles, MIB, ToolError, wording } from './shared'
import type { Language } from './shared'
import { convertUnit, unitGroups } from './units'
import { inWorker } from './worker'
import { ZIP_COUNT_LIMIT, ZIP_CREATE_LIMIT, ZIP_ENTRY_LIMIT, ZIP_INPUT_LIMIT } from './zip-limits'
import { Choice, Field, FilePicker, useJob, Workbench } from './ui'
import type { Result } from './ui'

const QR_LIMIT = 16 * MIB
const CHECKSUM_LIMIT = 48 * MIB

async function readQr(file: File, signal: AbortSignal) {
  let source: Awaited<ReturnType<typeof inspectImage>>
  try {
    source = await inspectImage(file)
  } catch {
    throw new ToolError('Desteklenen boyutlarda ve tek kareli bir PNG, JPEG veya WebP dosyası seçin.',
      'Choose a supported single-frame PNG, JPEG, or WebP file within the image size limits.')
  }
  signal.throwIfAborted()
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file.slice(0, file.size, source.format.mime))
  } catch {
    throw new ToolError('Görüntü açılamadı. Dosyanın sağlam olduğundan emin olun.',
      'The image could not be opened. Check that the file is intact.')
  }
  const canvas = document.createElement('canvas')
  try {
    signal.throwIfAborted()
    const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new ToolError('Tarayıcı görüntüyü işleyemiyor.', 'The browser cannot process the image.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
    const { text } = await inWorker({ action: 'qr-read', data, width, height }, signal)
    return { text }
  } finally {
    bitmap.close()
    canvas.width = canvas.height = 0
  }
}

export function FileTool({ id, lang }: { id: string; lang: Language }) {
  const job = useJob(lang)
  const t = (tr: string, en: string) => wording(lang, tr, en)
  const [files, setFiles] = useState<File[]>([])
  const [algorithm, setAlgorithm] = useState('SHA-256')
  const qr = id === 'qr-read'
  const zipCreate = id === 'zip-create'
  const zipOpen = id === 'zip-open'
  const max = qr ? QR_LIMIT : zipCreate ? ZIP_CREATE_LIMIT : zipOpen ? ZIP_INPUT_LIMIT : CHECKSUM_LIMIT

  async function execute(signal: AbortSignal): Promise<Result> {
    limitFiles(files, zipCreate ? ZIP_COUNT_LIMIT : 1, max)
    if (qr) return readQr(files[0], signal)
    if (zipCreate || zipOpen) {
      if (zipCreate && files.some((file) => file.size > ZIP_ENTRY_LIMIT)) {
        throw new ToolError('Her dosya en fazla 25 MiB olabilir.', 'Each file may be at most 25 MiB.')
      }
      const product = await inWorker(zipCreate ? { action: 'zip-create', files } : { action: 'zip-open', file: files[0] }, signal)
      return { files: product.files?.map(({ name, bytes }) => ({
        blob: new Blob([bytes], { type: zipCreate ? 'application/zip' : 'application/octet-stream' }),
        name,
      })) ?? [] }
    }
    const bytes = await files[0].arrayBuffer()
    signal.throwIfAborted()
    return { text: await checksum(bytes, algorithm) }
  }

  const note = qr ? t('PNG, JPEG, WebP · 16 MiB · 24 megapiksel', 'PNG, JPEG, WebP · 16 MiB · 24 megapixels')
    : zipCreate ? t('128 dosya · toplam 30 MiB · dosya başına 25 MiB', '128 files · 30 MiB total · 25 MiB per file')
      : zipOpen ? t('ZIP · 32 MiB giriş · 64 MiB açılmış veri', 'ZIP · 32 MiB input · 64 MiB extracted')
        : t('Herhangi bir dosya biçimi · 48 MiB', 'Any file format · 48 MiB')
  return <Workbench job={job} lang={lang} execute={execute} label={qr ? t('QR kodunu oku', 'Read QR code')
    : zipCreate ? t('ZIP oluştur', 'Create ZIP') : zipOpen ? t('ZIP arşivini aç', 'Extract ZIP') : t('Checksum hesapla', 'Calculate checksum')}>
    <FilePicker lang={lang} files={files} multiple={zipCreate} note={note}
      accept={qr ? 'image/png,image/jpeg,image/webp' : zipOpen ? '.zip,application/zip' : undefined}
      onChange={(selected) => { job.reset(); setFiles(selected) }} />
    {id === 'checksum' && <Choice label={t('Algoritma', 'Algorithm')} value={algorithm}
      options={['SHA-256', 'SHA-512'].map((hash) => [hash, hash])}
      onChange={(value) => { job.reset(); setAlgorithm(value) }} />}
  </Workbench>
}

export function UnitTool({ lang }: { lang: Language }) {
  const job = useJob(lang)
  const t = (tr: string, en: string) => wording(lang, tr, en)
  const [group, setGroup] = useState('0')
  const [from, setFrom] = useState('2')
  const [to, setTo] = useState('3')
  const [amount, setAmount] = useState('1')
  const { units } = unitGroups[Number(group)]
  const unitOptions = units.map(({ label }, index): [string, string] => [String(index), label])

  function execute(): Result {
    const value = Number(amount.trim().replace(',', '.'))
    if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/iu.test(amount.trim()) || !Number.isFinite(value)) {
      throw new ToolError('Geçerli bir sayısal değer girin.', 'Enter a valid numeric value.')
    }
    const output = convertUnit(value, units[Number(from)], units[Number(to)])
    if (!Number.isFinite(output)) throw new ToolError('Sonuç sayısal aralığı aşıyor.', 'The result exceeds the numeric range.')
    const formatted = new Intl.NumberFormat(lang, {
      maximumSignificantDigits: 12,
      notation: Math.abs(output) >= 1e12 || (output !== 0 && Math.abs(output) < 1e-6) ? 'scientific' : 'standard',
      useGrouping: false,
    }).format(output)
    return { text: `${formatted} ${units[Number(to)].label}` }
  }

  return <Workbench job={job} lang={lang} execute={execute} label={t('Dönüştür', 'Convert')}>
    <Choice label={t('Ölçü türü', 'Measurement type')} options={unitGroups.map(({ names }, index) => [String(index), t(...names)])}
      value={group} onChange={(value) => { job.reset(); setGroup(value); setFrom('0'); setTo('1') }} />
    <Field label={t('Değer', 'Value')} inputMode="decimal" value={amount} maxLength={40}
      onChange={(event) => { job.reset(); setAmount(event.target.value) }} />
    <div className="util-columns">
      <Choice label={t('Kaynak birim', 'From unit')} value={from} options={unitOptions}
        onChange={(value) => { job.reset(); setFrom(value) }} />
      <Choice label={t('Hedef birim', 'To unit')} value={to} options={unitOptions}
        onChange={(value) => { job.reset(); setTo(value) }} />
    </div>
  </Workbench>
}
