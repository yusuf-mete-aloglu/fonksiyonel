import { entries as mediaEntries } from '../media/entries.ts';
import { entries as utilEntries } from '../util/entries.ts';
import { createTool } from './content.ts';

export const tools = [
  createTool(['image-convert', 'Görsel dönüştürme', 'Image converter', 'image'], 'legacy'),
  createTool(['remove-bg', 'Arka plan kaldırma', 'Background remover', 'image'], 'legacy'),
  ...mediaEntries.map((entry) => createTool(entry, 'media')),
  ...utilEntries.map((entry) => createTool(entry, 'util')),
];
