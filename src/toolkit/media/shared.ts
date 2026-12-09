export type Language = 'tr' | 'en';
export type Category = 'image' | 'pdf' | 'media';
export type Entry = [id: string, tr: string, en: string, category: Category];
export type Field = {
  id: string;
  tr: string;
  en: string;
  value: string;
  type?: 'number';
  min?: number;
  max?: number;
  step?: number;
  choices?: ReadonlyArray<readonly [value: string, tr: string, en: string]>;
};
export type Operation = {
  accept: string;
  maxFileMiB: number;
  multiple?: boolean;
  fields: Field[];
  help?: readonly [tr: string, en: string];
  run: (job: Job) => Promise<Result[]>;
};
export type Result = {
  name: string;
  blob?: Blob;
  text?: string;
  palette?: string[];
  preview?: boolean;
  input?: Blob;
};
export type Job = {
  files: File[];
  values: Record<string, string>;
  signal: AbortSignal;
  lang: Language;
  progress: (done: number, total: number) => void;
};

const MiB = 1024 * 1024;
export const maxBatchBytes = 128 * MiB;

export function language(lang: Language, tr: string, en: string) {
  return lang === 'tr' ? tr : en;
}

export function numberField(id: string, tr: string, en: string, value: number, min: number, max: number, step = 1): Field {
  return { id, tr, en, type: 'number', min, max, step, value: String(value) };
}

export function numberValue(values: Job['values'], field: Field): number {
  const value = Number(values[field.id]);
  if (!values[field.id]?.trim() || !Number.isFinite(value) || value < (field.min ?? 0) ||
    value > (field.max ?? Infinity) || (field.step === 1 && !Number.isInteger(value))) {
    throw new Error(`${field.en} (${field.tr}): ${field.min}–${field.max}`);
  }
  return value;
}

export const qualityField = numberField('quality', 'Kalite (%)', 'Quality (%)', 80, 1, 100);

export function nameWithSuffix(file: File, suffix: string, extension: string) {
  const dot = file.name.lastIndexOf('.');
  const stem = (dot > 0 ? file.name.slice(0, dot) : file.name).slice(0, 80) || 'output';
  return `${stem}-${suffix}.${extension}`;
}

export function checkedFiles(files: File[], maxFileMiB: number, lang: Language) {
  if (!files.length) throw new Error(language(lang, 'Bir dosya seçin.', 'Select a file.'));
  if (files.length > 40 || files.reduce((size, file) => size + file.size, 0) > maxBatchBytes) {
    throw new Error(language(lang, 'En fazla 40 dosya ve toplam 128 MiB seçin.', 'Select up to 40 files totaling no more than 128 MiB.'));
  }
  for (const file of files) {
    if (!file.size || file.size > maxFileMiB * MiB) {
      throw new Error(`${file.name} · ${language(lang, 'Dosya boş veya üst sınırı aşıyor', 'File is empty or exceeds the limit')} (${maxFileMiB} MiB).`);
    }
  }
  return files;
}

export async function runBatch(job: Job, run: (file: File) => Promise<Result>): Promise<Result[]> {
  const results = [];
  let outputBytes = 0;
  for (const file of job.files) {
    job.signal.throwIfAborted();
    const result = await run(file);
    job.signal.throwIfAborted();
    outputBytes += result.blob?.size ?? 0;
    if (outputBytes > maxBatchBytes) throw new Error(language(job.lang, 'Toplu çıktı 128 MiB sınırını aşıyor.', 'Batch output exceeds 128 MiB.'));
    results.push(result);
    job.progress(results.length, job.files.length);
    if (results.length < job.files.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return results;
}

export function blobOf(bytes: Uint8Array, type: string) {
  const copy = new Uint8Array(bytes);
  return new Blob([copy], { type });
}
