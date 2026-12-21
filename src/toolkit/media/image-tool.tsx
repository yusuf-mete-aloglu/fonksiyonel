import { useEffect, useState } from 'react';
import { canEncode, encodeCanvas } from '../../conversion/canvas-image';
import { imageTypes } from '../../platform';
import FileTool from './file-tool';
import { canvasFromFile, makeCanvas, svgMaxBytes, toDataURL, wrapIco } from './image-codecs';
import { language, nameWithSuffix, numberField, numberValue, qualityField, runBatch } from './shared';
import type { Field, Job, Language, Operation } from './shared';

const rasterFormats = [
  ['png', 'PNG', 'PNG'], ['jpeg', 'JPEG', 'JPEG'], ['webp', 'WebP', 'WebP'],
] as const;

const format: Field = { id: 'format', tr: 'Çıktı biçimi', en: 'Output format', value: 'png', choices: rasterFormats };
const width = numberField('width', 'Genişlik (px)', 'Width (px)', 1280, 1, 8192);
const height = numberField('height', 'Yükseklik (px)', 'Height (px)', 720, 1, 8192);
const scale = numberField('scale', 'Çözünürlük (%)', 'Resolution (%)', 100, 1, 300);
const cropX = numberField('x', 'Soldan (px)', 'From left (px)', 0, 0, 8191);
const cropY = numberField('y', 'Yukarıdan (px)', 'From top (px)', 0, 0, 8191);
const angle: Field = { id: 'angle', tr: 'Saat yönünde döndür', en: 'Rotate clockwise', value: '90',
  choices: [['90', '90°', '90°'], ['180', '180°', '180°'], ['270', '270°', '270°']] };
const flip: Field = { id: 'flip', tr: 'Ayna yönü', en: 'Flip direction', value: 'horizontal',
  choices: [['horizontal', 'Yatay', 'Horizontal'], ['vertical', 'Dikey', 'Vertical'], ['both', 'İkisi', 'Both']] };
const iconSize: Field = { id: 'size', tr: 'Favicon boyutu', en: 'Favicon size', value: '32',
  choices: [16, 32, 48, 64, 128, 256].map((size) => [String(size), `${size} × ${size}`, `${size} × ${size}`]) };
const iconFormat: Field = { ...format, value: 'ico', choices: [['ico', 'ICO', 'ICO'], rasterFormats[0]] };

const formats: Record<string, Field[]> = {
  'image-compress': [{ ...format, value: 'jpeg' }, qualityField, scale],
  'image-resize': [width, height, format, qualityField],
  'image-crop': [cropX, cropY, { ...width, value: '256' }, { ...height, value: '256' }, format, qualityField],
  'image-rotate': [angle, format, qualityField],
  'image-flip': [flip, format, qualityField],
  'image-strip': [format, qualityField],
  'image-svg': [{ ...format, choices: [...rasterFormats, ['svg', 'SVG içinde raster', 'Raster embedded in SVG']] }, scale, qualityField],
  'image-favicon': [iconSize, iconFormat],
  'image-batch': [scale, format, qualityField],
};

const imageHelp = ['PNG, JPEG, WebP, HEIC ve SVG. JPEG ve WebP için kalite ayarı kullanılabilir.', 'PNG, JPEG, WebP, HEIC and SVG. The quality setting applies to JPEG and WebP.'] as const;

function samplePalette(context: CanvasRenderingContext2D, width: number, height: number) {
  const pixels = context.getImageData(0, 0, width, height).data;
  const colors = new Map<number, { count: number; red: number; green: number; blue: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 64) continue;
    const [r, g, b] = pixels.subarray(i, i + 3);
    const key = (r >>> 5) << 6 | (g >>> 5) << 3 | b >>> 5;
    const color = colors.get(key) ?? { count: 0, red: 0, green: 0, blue: 0 };
    color.count++;
    color.red += r;
    color.green += g;
    color.blue += b;
    colors.set(key, color);
  }
  const hex = (channel: number, count: number) => Math.round(channel / count).toString(16).padStart(2, '0');
  return [...colors.values()].sort((a, b) => b.count - a.count).slice(0, 8)
    .map((color) => `#${hex(color.red, color.count)}${hex(color.green, color.count)}${hex(color.blue, color.count)}`);
}

async function transform(id: string, job: Job, file: File) {
  const { values, lang } = job;
  let original: Blob = file;
  let palette: string[] | undefined;
  const type = values.format || 'png';
  const thumbnail = id === 'image-favicon' || id === 'image-palette';
  const blob = await canvasFromFile(file, async (image, dimensions, input) => {
    job.signal.throwIfAborted();
    original = input;
    const turns = Number(values.angle ?? 0) / 90;
    const srcWidth = dimensions.width;
    const srcHeight = dimensions.height;
    const cropped = id === 'image-crop';
    const x = cropped ? numberValue(values, cropX) : 0;
    const y = cropped ? numberValue(values, cropY) : 0;
    const inputWidth = cropped ? numberValue(values, width) : srcWidth;
    const inputHeight = cropped ? numberValue(values, height) : srcHeight;
    if (x + inputWidth > srcWidth || y + inputHeight > srcHeight) {
      throw new Error(language(lang, `Kırpma alanı görsel dışında (${srcWidth} × ${srcHeight}).`, `The crop exceeds the image bounds (${srcWidth} × ${srcHeight}).`));
    }
    const ratio = values.scale ? numberValue(values, scale) / 100 : 1;
    const drawWidth = values.width ? numberValue(values, width) : Math.max(1, Math.round(inputWidth * ratio));
    const drawHeight = values.height ? numberValue(values, height) : Math.max(1, Math.round(inputHeight * ratio));
    const size = Number(values.size ?? 80);
    const canvasWidth = thumbnail ? size : turns % 2 ? drawHeight : drawWidth;
    const canvasHeight = thumbnail ? size : turns % 2 ? drawWidth : drawHeight;
    const { canvas, context } = makeCanvas(canvasWidth, canvasHeight);
    try {
      if (type === 'jpeg') {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (thumbnail) {
        const scale = Math.min(size / srcWidth, size / srcHeight);
        context.drawImage(image, (size - srcWidth * scale) / 2, (size - srcHeight * scale) / 2, srcWidth * scale, srcHeight * scale);
      } else {
        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate(turns * Math.PI / 2);
        if (values.flip) context.scale(values.flip === 'vertical' ? 1 : -1, values.flip === 'horizontal' ? 1 : -1);
        context.drawImage(image, x, y, inputWidth, inputHeight, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      }
      if (id === 'image-palette') palette = samplePalette(context, size, size);
      const quality = values.quality ? numberValue(values, qualityField) / 100 : undefined;
      if (type === 'ico' || type === 'svg') {
        const png = await encodeCanvas(canvas, 'image/png');
        if (type === 'ico') return await wrapIco(png, size);
        if (Math.ceil(png.size / 3) * 4 + 256 > svgMaxBytes) {
          throw new Error(language(lang, 'SVG çıktısı 8 MiB sınırını aşıyor. Çözünürlüğü düşürün.', 'SVG output exceeds 8 MiB. Lower the resolution.'));
        }
        const data = await toDataURL(png);
        return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><image width="100%" height="100%" href="${data}"/></svg>`], { type: 'image/svg+xml' });
      }
      return await encodeCanvas(canvas, `image/${type}`, type === 'png' ? undefined : quality);
    } finally {
      canvas.width = canvas.height = 0;
    }
  });
  if (palette) {
    const text = palette.join('\n');
    return { name: nameWithSuffix(file, 'palette', 'txt'), palette, text, blob: new Blob([text], { type: 'text/plain' }) };
  }
  return { name: nameWithSuffix(file, id.slice(6), type === 'jpeg' ? 'jpg' : type), blob, input: original, preview: type !== 'ico' && type !== 'svg' };
}

async function metadata(job: Job, file: File) {
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    throw new Error(language(job.lang, 'EXIF için JPEG, PNG, WebP veya HEIC seçin.', 'Select a JPEG, PNG, WebP or HEIC image for EXIF.'));
  }
  const { analyzeFile } = await import('../../conversion/registry');
  const { format, dimensions } = await analyzeFile(file);
  const { default: exifr } = await import('exifr');
  const options = { tiff: true, exif: true, gps: true, xmp: true, iptc: true, icc: true, jfif: true, ihdr: true };
  const tags = format.id === 'webp' ? await webpMetadata(file, (bytes) => exifr.parse(bytes, options)) : await exifr.parse(file, options);
  const text = JSON.stringify({
    format: format.label, width: dimensions.width, height: dimensions.height, bytes: file.size, tags: tags ?? {},
  }, (_key, value) => ArrayBuffer.isView(value) ? Array.from(new Uint8Array(value.buffer, value.byteOffset, Math.min(value.byteLength, 256))) : value, 2);
  return { name: nameWithSuffix(file, 'metadata', 'json'), text, blob: new Blob([text], { type: 'application/json' }) };
}

async function webpMetadata(file: File, readExif: (bytes: Uint8Array) => Promise<unknown>) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder();
  const tags: Record<string, unknown> = {};
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const tag = decoder.decode(bytes.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const segment = bytes.subarray(start, start + size);
    offset = start + size + size % 2;
    if (tag === 'EXIF') {
      const header = decoder.decode(segment.subarray(0, 6));
      tags.EXIF = await readExif(header === 'Exif\0\0' ? segment.subarray(6) : segment);
    } else if (tag === 'XMP ') {
      tags.XMP = decoder.decode(segment.subarray(0, 64 * 1024));
    } else if (tag === 'ICCP') {
      tags.ICC_bytes = segment.length;
    }
  }
  return tags;
}

export default function ImageTool({ id, lang }: { id: string; lang: Language }) {
  const [webpAvailable, setWebpAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    void canEncode('image/webp').then((available) => {
      if (active) setWebpAvailable(available);
    });
    return () => { active = false; };
  }, []);
  const fields = (formats[id] ?? []).map((field) => webpAvailable || field.id !== 'format' ? field
    : { ...field, choices: field.choices?.filter(([value]) => value !== 'webp') });
  const operation: Operation = {
    accept: imageTypes + ',.svg,image/svg+xml',
    maxFileMiB: 32,
    multiple: true,
    fields,
    help: id === 'image-svg'
      ? ['SVG filtreleri, CSS blokları ve dış kaynaklar çıkarılır. Raster görüntü SVG içine gömülebilir.', 'SVG filters, CSS blocks and external resources are removed. Raster images can be embedded in SVG.']
      : id === 'image-strip'
        ? ['Görsel yeniden kodlanır ve kaynağın EXIF/GPS verileri aktarılmaz.', 'The image is re-encoded without copying source EXIF or GPS metadata.']
        : imageHelp,
    run: (job) => runBatch(job, (file) => id === 'image-metadata' ? metadata(job, file) : transform(id, job, file)),
  };
  return <FileTool toolId={id} operation={operation} lang={lang} />;
}
