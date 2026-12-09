import { useState } from 'react'
import { boundedInteger, ToolError, wording } from './shared'
import type { Language } from './shared'
import { randomPassword } from './developer'
import { Choice, Editor, Field, useJob, Workbench } from './ui'
import type { Result } from './ui'

type Props = { id: string; lang: Language }

export function CssGenerator({ id, lang }: Props) {
  const t = (tr: string, en: string) => wording(lang, tr, en)
  const gradient = id === 'css-gradient'
  const job = useJob(lang)
  const [color, setColor] = useState(gradient ? '#6de2ce' : '#14282c')
  const [other, setOther] = useState('#3c67d9')
  const [choice, setChoice] = useState('linear')
  const [inset, setInset] = useState(false)
  const [values, setValues] = useState(gradient ? ['135'] : ['0', '8', '24', '0', '30'])
  const ranges = gradient
    ? [[t('Açı (°)', 'Angle (°)'), 0, 360] as const]
    : [
      [t('Yatay kayma (px)', 'Horizontal offset (px)'), -100, 100], [t('Dikey kayma (px)', 'Vertical offset (px)'), -100, 100],
      [t('Bulanıklık (px)', 'Blur (px)'), 0, 100], [t('Yayılma (px)', 'Spread (px)'), -100, 100],
      [t('Opaklık (%)', 'Opacity (%)'), 0, 100],
    ] as const
  const changeValue = (index: number, value: string) => {
    job.reset()
    setValues((previous) => previous.map((item, position) => position === index ? value : item))
  }

  function execute(): Result {
    if (gradient) {
      const direction = choice === 'linear' ? `${boundedInteger(values[0], 0, 360)}deg` : 'circle'
      const output = `${choice}-gradient(${direction}, ${color}, ${other})`
      return { text: `background: ${output};`, color: output }
    }
    const [x, y, blur, spread, opacity] = ranges.map(([, min, max], index) => boundedInteger(values[index], min, max))
    const alpha = Math.round(opacity * 255 / 100).toString(16).padStart(2, '0')
    const output = `${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px ${color}${alpha}`
    return { text: `box-shadow: ${output};` }
  }

  const validNumericValues = values.every((value, index) => value !== '' && Number(value) >= ranges[index][1]
    && Number(value) <= ranges[index][2])
  const sampleShadow = !gradient && validNumericValues
    ? `${inset ? 'inset ' : ''}${values.slice(0, 4).map((value) => `${Number(value)}px`).join(' ')} ${color}${Math.round(Number(values[4]) * 255 / 100).toString(16).padStart(2, '0')}`
    : undefined

  return <Workbench lang={lang} job={job} execute={execute} label={t('CSS oluştur', 'Generate CSS')}>
    {gradient && <Choice label={t('Geçiş türü', 'Gradient type')} options={[[ 'linear', t('Doğrusal', 'Linear') ], [ 'radial', t('Dairesel', 'Radial') ]]}
      value={choice} onChange={(value) => { job.reset(); setChoice(value) }} />}
    <div className="util-columns">
      <Field type="color" label={gradient ? t('Başlangıç rengi', 'Start color') : t('Gölge rengi', 'Shadow color')}
        value={color} onChange={(event) => { job.reset(); setColor(event.target.value) }} />
      {gradient && <Field type="color" label={t('Bitiş rengi', 'End color')} value={other}
        onChange={(event) => { job.reset(); setOther(event.target.value) }} />}
    </div>
    <div className="util-columns">
      {ranges.map(([label, min, max], index) => (choice !== 'radial' || !gradient) && <Field key={label} label={label}
        type="number" min={min} max={max} step="1" value={values[index]} onChange={(event) => changeValue(index, event.target.value)} />)}
    </div>
    {!gradient && <>
      <label className="util-check"><input type="checkbox" checked={inset} onChange={(event) => { job.reset(); setInset(event.target.checked) }} />
        {t('İçe doğru', 'Inset')}</label>
      <div className="util-shadow-preview" aria-label={t('Gölge önizlemesi', 'Shadow preview')}>
        <div style={{ boxShadow: sampleShadow }} />
      </div>
    </>}
  </Workbench>
}

const passwordGroups = [
  ['lower', 'Küçük harf', 'Lowercase letters'], ['upper', 'Büyük harf', 'Uppercase letters'],
  ['numbers', 'Rakamlar', 'Numbers'], ['symbols', 'Semboller', 'Symbols'],
] as const

export function PasswordGenerator({ lang }: { lang: Language }) {
  const t = (tr: string, en: string) => wording(lang, tr, en)
  const [length, setLength] = useState('20')
  const [groups, setGroups] = useState([true, true, true, true])
  const job = useJob(lang)
  return <Workbench lang={lang} job={job} label={t('Şifre oluştur', 'Generate password')}
    execute={() => ({ text: randomPassword(boundedInteger(length, 8, 128),
      passwordGroups.flatMap(([group], index) => groups[index] ? [group] : [])) })}>
    <Field type="number" min="8" max="128" label={t('Uzunluk', 'Length')} value={length}
      onChange={(event) => { job.reset(); setLength(event.target.value) }} />
    <div className="util-columns">
      {passwordGroups.map(([group, tr, en], index) => <label className="util-check" key={group}>
        <input type="checkbox" checked={groups[index]} onChange={(event) => {
          job.reset()
          setGroups((previous) => previous.map((checked, position) => position === index ? event.target.checked : checked))
        }} />{t(tr, en)}
      </label>)}
    </div>
  </Workbench>
}

export function CodeGenerator({ id, lang }: Props) {
  const t = (tr: string, en: string) => wording(lang, tr, en)
  const qr = id === 'qr-create'
  const [input, setInput] = useState('')
  const [format, setFormat] = useState(qr ? 'M' : 'CODE128')
  const job = useJob(lang)

  async function execute(signal: AbortSignal): Promise<Result> {
    if (!input.trim()) throw new ToolError('Kodlanacak içeriği girin.', 'Enter content to encode.')
    if (qr) {
      const { toCanvas } = await import('qrcode')
      signal.throwIfAborted()
      const canvas = document.createElement('canvas')
      try {
        await toCanvas(canvas, input, { errorCorrectionLevel: format as 'L' | 'M' | 'Q' | 'H', width: 512, margin: 4 })
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (!blob) throw new ToolError('QR kodu görüntü olarak kaydedilemedi.', 'The QR code could not be saved as an image.')
        return { image: { blob, name: 'qr-code.png' } }
      } finally {
        canvas.width = canvas.height = 0
      }
    }

    if (!/^[ -~]+$/u.test(input)) {
      throw new ToolError('Barkod için temel ASCII karakterlerini kullanın.', 'Use basic ASCII characters for barcodes.')
    }
    const { default: JsBarcode } = await import('jsbarcode')
    signal.throwIfAborted()
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    try {
      JsBarcode(svg, input, { format, width: 2, height: 78, margin: 12 })
    } catch {
      throw new ToolError('Değer seçilen barkod biçimine uymuyor. EAN-13 için 12 veya 13, UPC-A için 11 veya 12 rakam girin.',
        'This value does not fit the barcode format. Enter 12 or 13 digits for EAN-13, or 11 or 12 for UPC-A.')
    }
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
    return { image: { blob, name: 'barcode.svg' } }
  }

  return <Workbench lang={lang} job={job} execute={execute} label={t('Oluştur', 'Generate')}>
    <Choice label={qr ? t('Hata düzeltme düzeyi', 'Error correction level') : t('Barkod biçimi', 'Barcode format')}
      value={format} options={qr
        ? [['L', t('L · %7', 'L · 7%')], ['M', t('M · %15', 'M · 15%')], ['Q', t('Q · %25', 'Q · 25%')], ['H', t('H · %30', 'H · 30%')]]
        : [['CODE128', 'Code 128'], ['EAN13', 'EAN-13'], ['UPC', 'UPC-A']]}
      onChange={(value) => { job.reset(); setFormat(value) }} />
    <Editor label={qr ? t('Metin veya URL', 'Text or URL') : t('Barkod değeri', 'Barcode value')}
      value={input} rows={3} maxLength={qr ? 1_500 : 80} onChange={(value) => { job.reset(); setInput(value) }} />
  </Workbench>
}
