import { lazy, Suspense } from 'react';
import type { Category, Language } from './shared';
import { entries } from './entries';

export { entries } from './entries';

const components = {
  image: lazy(() => import('./image-tool')),
  pdf: lazy(() => import('./pdf-tool')),
  media: lazy(() => import('./av-tool')),
} satisfies Record<Category, unknown>;

export default function MediaTool({ id, lang }: { id: string; lang: Language }) {
  const category = entries.find(([name]) => name === id)?.[3];
  if (!category) return null;
  const Component = components[category];
  return (
    <Suspense fallback={<p role="status">{lang === 'tr' ? 'Araç yükleniyor…' : 'Loading tool…'}</p>}>
      <Component key={id} id={id} lang={lang} />
    </Suspense>
  );
}
