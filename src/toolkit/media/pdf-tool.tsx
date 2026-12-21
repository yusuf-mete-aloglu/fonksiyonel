import { imageTypes } from '../../platform';
import FileTool from './file-tool';
import { pdfPages } from './pdf-pages';
import { blobOf, language, maxBatchBytes, nameWithSuffix, numberField, numberValue, qualityField } from './shared';
import type { Field, Job, Language, Operation, Result } from './shared';
import type { PDFDocument } from 'pdf-lib';

const pages: Field = { id: 'pages', tr: 'Sayfalar (örn. 1, 3-5)', en: 'Pages (e.g. 1, 3-5)', value: '' };
const renderSize = numberField('size', 'En uzun kenar (px)', 'Longest side (px)', 1500, 120, 3200);
const rotate: Field = { id: 'angle', tr: 'Saat yönünde döndür', en: 'Rotate clockwise', value: '90',
  choices: [['90', '90°', '90°'], ['180', '180°', '180°'], ['270', '270°', '270°']] };
const compression: Field = { id: 'mode', tr: 'Sıkıştırma yöntemi', en: 'Compression method', value: 'structural',
  choices: [['structural', 'Yapısal (kayıpsız)', 'Structural (lossless)'], ['raster', 'Sayfaları görüntüye dönüştür', 'Rasterize pages']] };
const rasterFormat: Field = { id: 'format', tr: 'Görüntü biçimi', en: 'Image format', value: 'png',
  choices: [['png', 'PNG', 'PNG'], ['jpeg', 'JPEG', 'JPEG']] };

const operations: Record<string, { fields: Field[]; help: readonly [string, string] }> = {
  'pdf-merge': { fields: [], help: ['PDF belgeleri listedeki sıraya göre birleştirilir.', 'PDFs are merged in the displayed order.'] },
  'pdf-split': { fields: [pages], help: ['Seçilen her sayfa ayrı PDF olarak çıkarılır. Boş bırakılırsa tüm sayfalar ayrılır.', 'Export each selected page as a separate PDF. Leave blank to split all pages.'] },
  'pdf-compress': { fields: [compression, renderSize, qualityField], help: [
    'Yapısal sıkıştırma görsel kaliteyi korur. Görüntüye dönüştürmede kenar ve kalite ayarı etkin olur, seçilebilir metin ve bağlantılar kaybolur. Sonuç boyutu kaynağa göre büyüyebilir.',
    'Structural compression preserves visual quality. Rasterizing applies size and quality and removes selectable text and links. Output can be larger than the source.',
  ] },
  'pdf-rotate': { fields: [pages, rotate], help: ['Boş bırakılırsa tüm sayfalar döndürülür.', 'Leave pages blank to rotate every page.'] },
  'pdf-delete': { fields: [pages], help: ['Silinecek sayfaları belirtin. Belgede en az bir sayfa kalmalıdır.', 'Specify pages to delete. At least one page must remain.'] },
  'pdf-reorder': { fields: [{ ...pages, tr: 'Yeni sıra (örn. 3, 1-2)', en: 'New order (e.g. 3, 1-2)' }],
    help: ['Tüm sayfa numaralarını yeni sırayla birer kez girin.', 'List every page once in the new order.'] },
  'pdf-images': { fields: [pages, rasterFormat, renderSize, qualityField],
    help: ['Sayfaları PNG veya JPEG olarak çıkarın. Kalite ayarı JPEG için geçerli.', 'Export pages as PNG or JPEG. The quality setting applies to JPEG.'] },
  'pdf-from-images': { fields: [], help: ['PNG, JPEG, WebP, HEIC ve SVG. Listedeki her görsel ayrı bir sayfa olur.', 'PNG, JPEG, WebP, HEIC and SVG. Each listed image becomes one page.'] },
  'pdf-text': { fields: [pages], help: ['Belgedeki metin katmanını çıkarır. Taranmış belgeler için OCR gerekebilir.', 'Extracts the document’s text layer. Scans may require OCR.'] },
  'pdf-preview': { fields: [pages, { ...renderSize, value: '950' }],
    help: ['Önizlemek istediğiniz sayfaları seçin. Boşsa ilk 12 sayfa gösterilir.', 'Choose pages to preview. If blank, the first 12 pages appear.'] },
};

const pdfMime = 'application/pdf';

function pageLimit(limit: number, job: Job) {
  return language(job.lang, `Bir işlemde en fazla ${limit} sayfa işlenebilir.`, `Process up to ${limit} pages at a time.`);
}

function assertLimit(count: number, limit: number, job: Job) {
  if (count > limit) throw new Error(pageLimit(limit, job));
}

async function readPdf(file: File, job: Job) {
  const header = await file.slice(0, 1024).text();
  if (!header.includes('%PDF-')) throw new Error(language(job.lang, 'Geçersiz PDF dosyası.', 'Invalid PDF file.'));
  job.signal.throwIfAborted();
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
  if (doc.getPageCount() < 1) throw new Error(language(job.lang, 'PDF sayfa içermiyor.', 'PDF contains no pages.'));
  assertLimit(doc.getPageCount(), 800, job);
  return doc;
}

async function pdfResult(document: PDFDocument, name: string, job: Job, input?: File): Promise<Result> {
  const bytes = await document.save({ useObjectStreams: true, addDefaultPage: false, objectsPerTick: 30 });
  job.signal.throwIfAborted();
  if (bytes.length > maxBatchBytes) throw new Error(language(job.lang, 'PDF çıktısı 128 MiB sınırını aşıyor.', 'PDF output exceeds 128 MiB.'));
  return { name, input, blob: blobOf(bytes, pdfMime) };
}

async function changePages(id: string, job: Job): Promise<Result[]> {
  const { PDFDocument, degrees } = await import('pdf-lib');
  const file = job.files[0];
  if (id === 'pdf-merge') {
    if (job.files.length < 2) throw new Error(language(job.lang, 'En az iki PDF seçin.', 'Select at least two PDFs.'));
    const merged = await PDFDocument.create();
    for (const [index, input] of job.files.entries()) {
      const source = await readPdf(input, job);
      const total = merged.getPageCount() + source.getPageCount();
      assertLimit(total, 800, job);
      for (const page of await merged.copyPages(source, source.getPageIndices())) merged.addPage(page);
      job.signal.throwIfAborted();
      job.progress(index + 1, job.files.length);
    }
    return [await pdfResult(merged, 'merged.pdf', job)];
  }
  const source = await readPdf(file, job);
  const selected = pdfPages(job.values.pages ?? '', source.getPageCount());
  const outputName = nameWithSuffix(file, id.slice(4), 'pdf');
  if (id === 'pdf-split' || id === 'pdf-reorder') {
    if (id === 'pdf-reorder') {
      if (!job.values.pages.trim() || selected.length !== source.getPageCount()) {
        throw new Error(language(job.lang, 'Tüm sayfaları yeni sırayla birer kez girin.', 'List every page once in the new order.'));
      }
      const map = source.getPages();
      for (let index = map.length - 1; index >= 0; index--) source.removePage(index);
      for (const index of selected) source.addPage(map[index]);
      return [await pdfResult(source, outputName, job, file)];
    }
    assertLimit(selected.length, 80, job);
    const results: Result[] = [];
    let outputBytes = 0;
    for (const index of selected) {
      job.signal.throwIfAborted();
      const output = await PDFDocument.create();
      const [page] = await output.copyPages(source, [index]);
      output.addPage(page);
      const result = await pdfResult(output, nameWithSuffix(file, `page-${index + 1}`, 'pdf'), job);
      outputBytes += result.blob?.size ?? 0;
      if (outputBytes > maxBatchBytes) throw new Error(language(job.lang, 'Bölünmüş PDF çıktısı 128 MiB sınırını aşıyor.', 'Split PDF output exceeds 128 MiB.'));
      results.push(result);
      job.progress(results.length, selected.length);
    }
    return results;
  }
  if (id === 'pdf-delete') {
    if (!job.values.pages.trim() || selected.length === source.getPageCount()) {
      throw new Error(language(job.lang, 'Silinecek sayfaları seçin ve en az bir sayfa bırakın.', 'Select pages to delete and leave at least one page.'));
    }
    for (const index of selected.sort((a, b) => b - a)) source.removePage(index);
  } else if (id === 'pdf-rotate') {
    for (const index of selected) {
      const page = source.getPage(index);
      page.setRotation(degrees((page.getRotation().angle + Number(job.values.angle)) % 360));
    }
  }
  return [await pdfResult(source, outputName, job, file)];
}

async function imagesToPdf(job: Job) {
  const { PDFDocument } = await import('pdf-lib');
  const { drawRaster } = await import('./image-codecs');
  const doc = await PDFDocument.create();
  let intermediateBytes = 0;
  for (const [index, file] of job.files.entries()) {
    job.signal.throwIfAborted();
    const original = await drawRaster(file);
    intermediateBytes += original.size;
    if (intermediateBytes > maxBatchBytes) throw new Error(language(job.lang, 'PDF için daha küçük görüntüler seçin.', 'Select smaller images for the PDF.'));
    const image = await doc.embedPng(await original.arrayBuffer());
    const ratio = Math.min(1, 1440 / Math.max(image.width, image.height));
    const width = image.width * ratio;
    const height = image.height * ratio;
    doc.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    job.progress(index + 1, job.files.length);
  }
  return [await pdfResult(doc, 'images.pdf', job)];
}

async function readPages(id: string, job: Job): Promise<Result[]> {
  const file = job.files[0];
  const { openPdf, renderPage } = await import('./pdf-render');
  const { document, close } = await openPdf(file, job);
  try {
    const textOnly = id === 'pdf-text';
    const rasterize = id === 'pdf-compress';
    const preview = id === 'pdf-preview';
    const selection = job.values.pages || (preview ? `1-${Math.min(12, document.numPages)}` : '');
    const selected = pdfPages(selection, document.numPages);
    assertLimit(selected.length, textOnly ? 250 : preview ? 24 : 60, job);
    const side = textOnly ? 0 : numberValue(job.values, renderSize);
    const quality = job.values.quality ? numberValue(job.values, qualityField) / 100 : .8;
    const mime = rasterize || job.values.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const outputDoc = rasterize ? await (await import('pdf-lib')).PDFDocument.create() : undefined;
    const results: Result[] = [];
    const sections: string[] = [];
    let outputBytes = 0;
    let textLength = 0;
    for (const [index, pageIndex] of selected.entries()) {
      job.signal.throwIfAborted();
      const page = await document.getPage(pageIndex + 1);
      try {
        if (textOnly) {
          const { items } = await page.getTextContent();
          const text = items.map((item) => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('');
          textLength += text.length;
          if (textLength > 2_000_000) throw new Error(language(job.lang, 'Metin sınırı 2 milyon karakter.', 'The text limit is 2 million characters.'));
          sections.push(text);
        } else {
          const blob = await renderPage(page, side, mime, quality, job);
          outputBytes += blob.size;
          if (outputBytes > maxBatchBytes) throw new Error(language(job.lang, 'Görüntü çıktısı 128 MiB sınırını aşıyor.', 'Image output exceeds 128 MiB.'));
          if (outputDoc) {
            const image = await outputDoc.embedJpg(await blob.arrayBuffer());
            const original = page.getViewport({ scale: 1 });
            const outputPage = outputDoc.addPage([original.width, original.height]);
            outputPage.drawImage(image, { x: 0, y: 0, width: original.width, height: original.height });
          } else {
            results.push({ name: nameWithSuffix(file, `page-${pageIndex + 1}`, mime === 'image/jpeg' ? 'jpg' : 'png'), blob, preview: true });
          }
        }
      } finally {
        page.cleanup();
      }
      job.progress(index + 1, selected.length);
    }
    if (outputDoc) return [await pdfResult(outputDoc, nameWithSuffix(file, 'compress', 'pdf'), job, file)];
    if (textOnly) {
      const text = sections.join('\n\n');
      if (!text.trim()) throw new Error(language(job.lang, 'Seçilen sayfalarda okunabilir metin katmanı yok.', 'The selected pages contain no readable text layer.'));
      return [{ name: nameWithSuffix(file, 'text', 'txt'), text, blob: new Blob([text], { type: 'text/plain' }) }];
    }
    return results;
  } finally {
    await close();
  }
}

export default function PdfTool({ id, lang }: { id: string; lang: Language }) {
  const fromImages = id === 'pdf-from-images';
  const operation: Operation = {
    ...operations[id],
    accept: fromImages ? imageTypes + ',.svg,image/svg+xml' : '.pdf,application/pdf',
    maxFileMiB: 32,
    multiple: fromImages || id === 'pdf-merge',
    run: (job) => {
      if (fromImages) return imagesToPdf(job);
      if (['pdf-images', 'pdf-text', 'pdf-preview'].includes(id) ||
        (id === 'pdf-compress' && job.values.mode === 'raster')) return readPages(id, job);
      return changePages(id, job);
    },
  };
  return <FileTool toolId={id} operation={operation} lang={lang} />;
}
