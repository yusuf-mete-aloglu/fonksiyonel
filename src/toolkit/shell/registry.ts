import { entries as mediaEntries } from '../media/entries.ts';
import { entries as utilEntries } from '../util/entries.ts';
import { createTool } from './content.ts';

export const operations = [
  createTool(['image-convert', 'Görsel dönüştürme', 'Image converter', 'image'], 'legacy'),
  createTool(['remove-bg', 'Arka plan kaldırma', 'Background remover', 'image'], 'legacy'),
  ...mediaEntries.map((entry) => createTool(entry, 'media')),
  ...utilEntries.map((entry) => createTool(entry, 'util')),
];

const editors = [
  ['Görsel düzenleyici', 'Image editor', ['image-resize', 'image-crop', 'image-rotate', 'image-flip']],
  ['Metadata yöneticisi', 'Metadata manager', ['image-metadata', 'image-strip']],
  ['PDF düzenleyici', 'PDF editor', ['pdf-preview', 'pdf-rotate', 'pdf-delete', 'pdf-reorder']],
  ['Metin düzenleyici', 'Text editor', ['text-case', 'unique-lines', 'sort-lines', 'trim-text']],
  ['Kod sıkıştırıcı', 'Code minifier', ['html-minify', 'css-minify', 'js-minify']],
  ['Arşiv yöneticisi', 'Archive manager', ['zip-create', 'zip-open']],
  ['Ses düzenleyici', 'Audio editor', ['audio-convert', 'audio-trim']],
  ['Video düzenleyici', 'Video editor', ['video-convert', 'video-trim', 'video-compress']],
] as const;

const byId = new Map(operations.map(op => [op.id, op]));
export const editorFor = new Map<string, string>();
export const modes = new Map<string, typeof operations>();
const catalog = new Map(byId);
for (const [tr, en, ids] of editors) {
  const primary = ids[0];
  const items = ids.map(id => byId.get(id)!);
  modes.set(primary, items);
  for (const id of ids) {
    editorFor.set(id, primary);
    if (id !== primary) catalog.delete(id);
  }
  catalog.set(primary, {
    ...items[0], name: [tr, en],
    description: [items.map(op => op.name[0]).join(' · '), items.map(op => op.name[1]).join(' · ')],
    keywords: items.map(op => [op.id, ...op.description, op.keywords].join(' ')).join(' '),
  });
}
export const tools = [...catalog.values()];
