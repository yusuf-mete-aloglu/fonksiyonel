import { isTauri } from '@tauri-apps/api/core';
import type { Format } from './conversion/types';

export const desktop = isTauri();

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
