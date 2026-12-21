import { isTauri } from '@tauri-apps/api/core';
import type { Format } from './conversion/types';

export const desktop = isTauri();
export const packaged = desktop || import.meta.env.MODE === 'ios';

export async function saveOutput(blob: Blob, name: string, format?: Format): Promise<boolean> {
  if (desktop) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const path = await save({
      defaultPath: name,
      filters: format ? [{ name: format.label, extensions: [...format.extensions] }] : undefined,
    });
    if (path === null) return false;
    if (format) {
      const extension = /\.([^./\\]+)$/.exec(path)?.[1].toLowerCase();
      if (!extension || !format.extensions.includes(extension)) {
        throw new Error(`Dosya adına .${format.extensions[0]} uzantısını ekleyin.`);
      }
    }
    await writeFile(path, new Uint8Array(await blob.arrayBuffer()));
    return true;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Leave the URL available until the browser has started the download.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return true;
}

export const imageTypes = 'image/png,image/jpeg,image/webp,image/heic,image/heif,.png,.jpg,.jpeg,.jpe,.webp,.heic,.heif';

export function selectedFiles(input: HTMLInputElement): File[] {
  const selection = Array.from(input.files ?? []);
  input.value = '';
  return selection;
}

export function shareableFile(blob: Blob, name: string) {
  if (desktop || !navigator.share || !navigator.canShare) return;
  try {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare({ files: [file] })) return file;
  } catch { /* Unsupported file type or permissions policy. */ }
}

export async function shareFile(file: File) {
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}
