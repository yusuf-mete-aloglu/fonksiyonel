import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const runtime: ReadonlyArray<readonly [string, string]> = [
  ['csso', 'LICENSE'], ['diff', 'LICENSE'], ['dompurify', 'LICENSE'], ['dompurify', 'LICENSE-MPL'],
  ['exifr', 'LICENSE'], ['fflate', 'LICENSE'], ['html-minifier-terser', 'LICENSE'],
  ['jsbarcode', 'MIT-LICENSE.txt'], ['jsqr', 'LICENSE'], ['marked', 'LICENSE'],
  ['pdf-lib', 'LICENSE.md'], ['pdfjs-dist', 'LICENSE'], ['pdfjs-dist', 'cmaps/LICENSE'],
  ['pdfjs-dist', 'standard_fonts/LICENSE_FOXIT'], ['pdfjs-dist', 'standard_fonts/LICENSE_LIBERATION'],
  ['pdfjs-dist', 'wasm/LICENSE_JBIG2'], ['pdfjs-dist', 'wasm/LICENSE_OPENJPEG'],
  ['pdfjs-dist', 'wasm/LICENSE_PDFJS_JBIG2'], ['pdfjs-dist', 'wasm/LICENSE_PDFJS_OPENJPEG'],
  ['qrcode', 'license'], ['terser', 'LICENSE'], ['yaml', 'LICENSE'],
];

export async function copyWebLicenses(outDir: string) {
  const directory = join(outDir, 'licenses');
  await mkdir(directory, { recursive: true });
  await Promise.all([
    copyFile('THIRD_PARTY_NOTICES.md', join(directory, 'THIRD_PARTY_NOTICES.md')),
    ...runtime.map(([dependency, file]) => copyFile(
      join('node_modules', dependency, file),
      join(directory, `${dependency}-${file.replaceAll('/', '-')}.txt`),
    )),
  ]);
}
