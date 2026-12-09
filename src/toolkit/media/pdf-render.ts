import { AnnotationMode, GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerURL from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { encodeCanvas } from '../../conversion/canvas-image';
import { makeCanvas } from './image-codecs';
import { language } from './shared';
import type { Job } from './shared';

GlobalWorkerOptions.workerSrc = new URL(workerURL, window.location.href).href;


const bundledAssets = import.meta.glob<string>([
  '/node_modules/pdfjs-dist/cmaps/*.bcmap',
  '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}',
  '/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg}.wasm',
], { eager: true, import: 'default', query: '?url&no-inline' });

class PdfAssetFactory {
  async fetch({ kind, filename }: { kind: string; filename: string }) {
    const folder = kind === 'cMapUrl' ? 'cmaps' : kind === 'standardFontDataUrl' ? 'standard_fonts' : kind === 'wasmUrl' ? 'wasm' : '';
    const url = bundledAssets[`/node_modules/pdfjs-dist/${folder}/${filename}`];
    if (!url) throw new Error('Unsupported PDF resource.');
    const response = await fetch(url);
    if (!response.ok) throw new Error(`PDF resource unavailable: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

export async function openPdf(file: File, job: Job) {
  const data = await file.arrayBuffer();
  job.signal.throwIfAborted();
  const task = getDocument({
    data,
    useWasm: true,
    useWorkerFetch: false,
    enableXfa: false,
    BinaryDataFactory: PdfAssetFactory,
    stopAtErrors: true,
    maxImageSize: 24_000_000,
    canvasMaxAreaInBytes: 96_000_000,
  });
  const cancel = () => { void task.destroy().catch(() => {}); };
  job.signal.addEventListener('abort', cancel, { once: true });
  const close = async () => {
    job.signal.removeEventListener('abort', cancel);
    await task.destroy();
  };
  try {
    const document = await task.promise;
    return { document, close };
  } catch (error) {
    await close();
    job.signal.throwIfAborted();
    if (error instanceof Error && error.name === 'PasswordException') {
      throw new Error(language(job.lang, 'Parola korumalı PDF desteklenmiyor.', 'Password-protected PDFs are unsupported.'));
    }
    throw error;
  }
}

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof openPdf>>['document']['getPage']>>;

export async function renderPage(page: Page, side: number, mime: 'image/png' | 'image/jpeg', quality: number, job: Job) {
  const original = page.getViewport({ scale: 1 });
  const scale = Math.min(3, side / Math.max(original.width, original.height));
  const viewport = page.getViewport({ scale });
  const { canvas } = makeCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
  const task = page.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE });
  const cancel = () => task.cancel();
  job.signal.addEventListener('abort', cancel, { once: true });
  try {
    await task.promise;
    job.signal.throwIfAborted();
    return await encodeCanvas(canvas, mime, quality);
  } finally {
    job.signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 0;
  }
}
