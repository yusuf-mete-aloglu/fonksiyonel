import { ArrowLeft, ArrowUpRight, Boxes, Braces, Check, ChevronRight, FileImage, FileText, History, Image, LayoutGrid, Monitor, Moon, Search, ShieldCheck, Star, Sun, Type, Video, Wifi, WifiOff, X } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Downloads } from '../../components/downloads';
import { desktop } from '../../platform';
import Controls from '../pwa/Controls';
import { categoryNames, findTools, t, toolHref } from './content';
import { tools } from './registry';
import type { Category, Language, Tool } from './content';
import './styles.css';

const Legacy = lazy(() => import('../../app').then(({ App }) => ({ default: App })));
const Media = lazy(() => import('../media'));
const Util = lazy(() => import('../util'));
const toolsById = new Map(tools.map((tool) => [tool.id, tool]));
const featured = ['image-convert', 'remove-bg', 'pdf-merge'];
const categories = ['image', 'pdf', 'text', 'dev', 'utility', 'media'] as const satisfies readonly Category[];
const icons = { image: Image, pdf: FileText, text: Type, dev: Braces, utility: Boxes, media: Video };
const themeIcons = { system: Monitor, light: Sun, dark: Moon };
const themeNames = { system: ['Sistem', 'System'], light: ['Açık', 'Light'], dark: ['Koyu', 'Dark'] } as const;
type Theme = keyof typeof themeIcons;
const mainTitle = 'Functional';
const mainDescription = ['Görsel, PDF, metin, kod ve medya dosyaları için cihazda çalışan araçlar.', 'On-device tools for images, PDFs, text, code, and media.'] as const;
function BrandGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="4 4 24 24" aria-hidden="true" fill="currentColor">
      <path d="M11 7h15l-3 5H8zm-3 7h14l-3 5H8zm0 7h5v3l-5 3z" />
    </svg>
  );
}

const keyPrefix = 'fonksiyonel:';

function readPreference(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(keyPrefix + key) ?? 'null'); }
  catch { return null; }
}

function storedIds(key: string): string[] {
  const value = readPreference(key);
  return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === 'string' && toolsById.has(id)))] : [];
}

function store(key: string, value: string | string[], defaultValue?: string) {
  try {
    if (value === defaultValue || (Array.isArray(value) && !value.length)) localStorage.removeItem(keyPrefix + key);
    else localStorage.setItem(keyPrefix + key, JSON.stringify(value));
  }
  catch { /* Preferences also work in memory when persistence is blocked. */ }
}

function currentRoute() {
  const hash = window.location.hash;
  if (hash === '#/') return 'home';
  if (!hash || hash === '#') {
    const pathname = window.location.pathname.slice(new URL(import.meta.env.BASE_URL, window.location.href).pathname.length);
    return /^tools\/([a-z0-9-]+)\/(?:index\.html)?$/.exec(pathname)?.[1] ?? 'home';
  }
  if (hash === '#/privacy') return 'privacy';
  if (hash === '#donustur') return 'image-convert';
  if (hash === '#indir') return desktop ? 'home' : 'downloads';
  return hash.startsWith('#/tool/') ? hash.slice('#/tool/'.length) : 'missing';
}

function cacheNote(tool: Tool, lang: Language): string {
  if (desktop) return t(lang, ['Çevrim dışı çalışır', 'Works offline']);
  if (tool.id === 'remove-bg') return t(lang, ['Model ve işlem kaynakları önbelleğe alındıktan sonra çevrim dışı', 'Offline after caching the model and runtime']);
  return t(lang, ['Gerekli kaynaklar önbelleğe alındıktan sonra çevrim dışı', 'Offline after caching the required assets']);
}

export function Toolkit() {
  const [lang, setLang] = useState<Language>(() => readPreference('language') === 'en' ? 'en' : 'tr');
  const [theme, setTheme] = useState<Theme>(() => {
    const value = readPreference('theme');
    return value === 'light' || value === 'dark' ? value : 'system';
  });
  const [favorites, setFavorites] = useState(() => storedIds('favorites'));
  const [recents, setRecents] = useState(() => storedIds('recents').slice(0, 6));
  const [online, setOnline] = useState(() => navigator.onLine);
  const [route, setRoute] = useState(currentRoute);
  const [palette, setPalette] = useState(false);
  const [themeMenu, setThemeMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const main = useRef<HTMLElement>(null);
  const themeControl = useRef<HTMLDivElement>(null);
  const tool = toolsById.get(route);
  const ThemeIcon = themeIcons[theme];
  const shortcutIsMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const l = (tr: string, en: string) => t(lang, [tr, en]);

  useEffect(() => {
    function onRoute() {
      setRoute(currentRoute());
      setPalette(false);
      setNotice('');
      window.scrollTo(0, 0);
      requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
    }
    function onOnline() { setOnline(navigator.onLine); }
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPalette((open) => !open);
      }
    }
    function closeTheme(event: PointerEvent) {
      if (event.target instanceof Node && !themeControl.current?.contains(event.target)) setThemeMenu(false);
    }
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOnline);
    window.addEventListener('keydown', onShortcut);
    window.addEventListener('pointerdown', closeTheme);
    return () => {
      window.removeEventListener('hashchange', onRoute);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOnline);
      window.removeEventListener('keydown', onShortcut);
      window.removeEventListener('pointerdown', closeTheme);
    };
  }, []);

  useEffect(() => {
    if (tool) setRecents((last) => [tool.id, ...last.filter((id) => id !== tool.id)].slice(0, 6));
  }, [tool]);
  useEffect(() => { store('recents', recents); }, [recents]);
  useEffect(() => { store('favorites', favorites); }, [favorites]);
  useEffect(() => { store('theme', theme, 'system'); }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    store('language', lang, 'tr');
    const title = tool ? t(lang, tool.name) : {
      home: t(lang, ['Cihazda çalışan araçlar', 'Tools that run on your device']),
      privacy: t(lang, ['Gizlilik ve depolama', 'Privacy and storage']),
      downloads: t(lang, ['Masaüstü uygulaması', 'Desktop app']),
    }[route] ?? t(lang, ['Araç bulunamadı', 'Tool not found']);
    document.title = `${title} · ${mainTitle}`;
    const description = t(lang, tool?.description ?? mainDescription);
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    const base = new URL(import.meta.env.BASE_URL, window.location.href);
    const canonical = tool ? new URL(`tools/${tool.id}/`, base) : base;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical.href);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical.href);
  }, [lang, route, tool]);

  function toggleFavorite(id: string) {
    setFavorites((list) => list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  function clearPreferences() {
    setFavorites([]);
    setRecents([]);
    setTheme('system');
    setLang('tr');
    setNotice('Yerel tercihler, favoriler ve geçmiş temizlendi.');
  }

  return (
    <div className="toolkit" data-theme={theme}>
      <a className="kit-skip" href="#kit-main" onClick={(event) => { event.preventDefault(); main.current?.focus(); }}>{l('İçeriğe geç', 'Skip to content')}</a>
      <header className="kit-header">
        <div className="kit-width kit-header-inner">
          <a href="#/" className="kit-brand" aria-label={`${mainTitle} · ${l('Ana sayfa', 'Home')}`}>
            <span className="kit-brand-mark"><BrandGlyph size={24} /></span>{mainTitle}<span className="kit-brand-dot" aria-hidden="true">.</span>
          </a>
          <nav className="kit-header-actions" aria-label={l('Uygulama ayarları', 'App settings')}>
            <button type="button" className="kit-command-trigger" onClick={() => setPalette(true)} aria-keyshortcuts="Control+K Meta+K" aria-haspopup="dialog" aria-label={l('Komut paletini aç', 'Open command palette')}>
              <Search size={17} aria-hidden="true" /><span>{l('Ara', 'Search')}</span><kbd>{shortcutIsMac ? '⌘' : 'Ctrl'} K</kbd>
            </button>
            <button type="button" className="kit-icon-button kit-lang" onClick={() => { setLang(lang === 'tr' ? 'en' : 'tr'); setNotice(''); }} aria-label={lang === 'tr' ? 'Switch to English' : 'Türkçeye geç'}>
              {lang === 'tr' ? 'EN' : 'TR'}
            </button>
            <div className="kit-theme-control" ref={themeControl} onKeyDown={(event) => {
              if (event.key === 'Escape' && themeMenu) {
                setThemeMenu(false);
                themeControl.current?.querySelector('button')?.focus();
              }
            }}>
              <button type="button" className="kit-icon-button" aria-expanded={themeMenu} aria-label={l('Tema seç', 'Choose theme')} onClick={() => setThemeMenu(!themeMenu)}><ThemeIcon size={17} aria-hidden="true" /></button>
              {themeMenu && <div className="kit-theme-options" role="group" aria-label={l('Tema seçenekleri', 'Theme options')}>
                {(Object.keys(themeIcons) as Theme[]).map((mode) => {
                  const Icon = themeIcons[mode];
                  return <button type="button" key={mode} aria-pressed={mode === theme} onClick={() => { setTheme(mode); setThemeMenu(false); themeControl.current?.querySelector('button')?.focus(); }}>
                    <Icon size={16} aria-hidden="true" />{t(lang, themeNames[mode])}{mode === theme && <Check className="kit-theme-check" size={15} aria-hidden="true" />}
                  </button>;
                })}
              </div>}
            </div>
          </nav>
        </div>
      </header>
      {route !== 'privacy' && <Controls lang={lang} compact />}
      <main className={`kit-width kit-main ${tool?.group === 'legacy' || route === 'downloads' ? 'kit-main-legacy' : ''}`} id="kit-main" tabIndex={-1} ref={main}>
        {route === 'home' ? <Directory lang={lang} favorites={favorites} toggleFavorite={toggleFavorite} recents={recents} /> : (
          <>
            <div className="kit-breadcrumb"><a href="#/"><ArrowLeft size={15} aria-hidden="true" />{l('Tüm araçlar', 'All tools')}</a>{tool && <><ChevronRight size={12} aria-hidden="true" /><span>{t(lang, categoryNames[tool.category])}</span></>}</div>
            {route === 'privacy' ? (
              <section className="kit-prose">
                <h1>{l('Gizlilik ve depolama', 'Privacy and storage')}</h1>
                <p>{l('Araçlar girdiğiniz metni ve seçtiğiniz dosyaları cihazınızda işler. Functional dosyalarınızı veya işlem sonuçlarınızı bir sunucuya göndermez ve kalıcı olarak saklamaz. Hesap, analiz veya reklam takibi kullanılmaz.', 'Tools process the text you enter and files you select on your device. Functional does not send files or results to a server or store them persistently. The app uses no accounts, analytics, or ad tracking.')}</p>
                <p>{desktop
                  ? l('Uygulama dilinizi, temanızı, favorilerinizi ve son açtığınız araçların adlarını cihazınızda saklar. İşlem kütüphaneleri ve arka plan kaldırma modeli uygulamayla birlikte gelir.', 'The app stores your language, theme, favorites, and recently opened tool names on your device. Processing libraries and the background removal model come with the app.')
                  : l('Tarayıcı dilinizi, temanızı, favorilerinizi ve son açtığınız araçların adlarını saklar. Çevrim dışı kullanım için uygulama kaynakları, işlem kütüphaneleri ve arka plan kaldırma modeli önbelleğe alınabilir. Uygulama kaynakları ile masaüstü indirme bağlantıları barındırma hizmetinden alınır.', 'Your browser stores your language, theme, favorites, and recently opened tool names. The app can cache resources, processing libraries, and the background removal model for offline use. App resources and desktop download links come from the hosting service.')}</p>
                <div className="kit-setting"><div><h2>{l('Yerel tercihler', 'Local preferences')}</h2><p>{l('Dil, tema, favoriler ve geçmiş.', 'Language, theme, favorites, and history.')}</p></div><button type="button" className="kit-button" onClick={clearPreferences}>{l('Tercihleri temizle', 'Clear preferences')}</button></div>
                {notice && <p role="status">{notice}</p>}
                <Controls lang={lang} />
                {import.meta.env.PROD && <p><a className="kit-source-link" href={`${import.meta.env.BASE_URL}licenses/THIRD_PARTY_NOTICES.md`}>{l('Üçüncü taraf lisans ve kaynak bilgileri', 'Third-party licenses and source information')}</a></p>}
              </section>
            ) : (tool || route === 'downloads') ? (
              <>
                {tool && <div className="kit-tool-heading">
                  <div><h1>{t(lang, tool.name)}</h1><p>{t(lang, tool.description)}</p></div>
                  <FavoriteButton lang={lang} tool={tool} selected={favorites.includes(tool.id)} toggleFavorite={toggleFavorite} />
                </div>}
                {tool && <p className="kit-tool-offline"><ShieldCheck size={16} aria-hidden="true" />{cacheNote(tool, lang)}</p>}
                <ToolBoundary key={route} message={l('Araç yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.', 'The tool could not load. Check your connection and try again.')} reload={l('Sayfayı yenile', 'Reload page')}>
                  <Suspense fallback={<p className="kit-loading" role="status">{l('Araç yükleniyor…', 'Loading tool…')}</p>}>
                    {tool?.group === 'util' ? <div className="kit-workspace"><Util key={tool.id} id={tool.id} lang={lang} /></div> : tool?.group === 'media' ? <div className="kit-workspace"><Media key={tool.id} id={tool.id} lang={lang} /></div> : <Legacy lang={lang} embedded removeBackgroundDefault={tool?.id === 'remove-bg'} />}
                  </Suspense>
                </ToolBoundary>
              </>
            ) : <div className="kit-prose"><h1>{l('Araç bulunamadı', 'Tool not found')}</h1><p>{l('Bu adres için bir araç yok.', 'There is no tool at this address.')}</p><a className="kit-button" href="#/">{l('Araç listesine dön', 'Back to all tools')}</a></div>}
          </>
        )}
      </main>
      <footer className="kit-footer"><div className="kit-width kit-footer-inner">
        <span className="kit-footer-status" role="status">{online ? <Wifi size={15} aria-hidden="true" /> : <WifiOff size={15} aria-hidden="true" />}{online ? l('Çevrim içi', 'Online') : l('Çevrim dışı', 'Offline')}</span>
        <nav aria-label={l('Yardım bağlantıları', 'Help links')}><a href="#/privacy"><ShieldCheck size={16} aria-hidden="true" />{l('Gizlilik ve depolama', 'Privacy and storage')}</a>{!desktop && <a href="#indir">{l('Masaüstü uygulaması', 'Desktop app')}<ArrowUpRight size={14} aria-hidden="true" /></a>}</nav>
      </div></footer>
      {palette && <Palette lang={lang} close={() => setPalette(false)} />}
    </div>
  );
}

function Directory({ lang, favorites, toggleFavorite, recents }: { lang: Language; favorites: string[]; toggleFavorite: (id: string) => void; recents: string[] }) {
  const [category, setCategory] = useState<Category | 'all' | 'favorites'>('all');
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const l = (tr: string, en: string) => t(lang, [tr, en]);
  const matched = useMemo(() => findTools(tools, query), [query]);
  const filtered = matched.filter((tool) => category === 'all' || tool.category === category || (category === 'favorites' && favorites.includes(tool.id)));
  const searching = query.trim().length > 0;
  const showFeatured = !searching && category === 'all';
  const catalogTitle = category === 'favorites' ? l('Favoriler', 'Favorites') : category === 'all' ? l('Tüm araçlar', 'All tools') : t(lang, categoryNames[category]);

  return (
    <>
      <section className="kit-intro" aria-labelledby="kit-intro-title">
        <div className="kit-intro-content">
          <h1 id="kit-intro-title">{l('Tüm araçların', 'Everyday tools.')}<br /><em>{l('elinin altında.', 'Right here.')}</em></h1>
          <p>{desktop
            ? l('Görselleri, PDF’leri, metinleri ve daha fazlasını cihazında işle.', 'Work with images, PDFs, text, and more on your device.')
            : l('Görselleri, PDF’leri, metinleri ve daha fazlasını tarayıcında işle. Dosyaların cihazında kalır.', 'Work with images, PDFs, text, and more in your browser. Your files stay on your device.')}</p>
          <div className="kit-search" role="search">
            <Search size={21} aria-hidden="true" />
            <input ref={search} type="search" placeholder={l('Araç ara (ör. PDF, QR, PNG)', 'Find a tool (e.g. PDF, QR, PNG)')} aria-label={l('Katalogda araç ara', 'Search the tool catalog')} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
            {query && <button type="button" className="kit-icon-button" onClick={() => { setQuery(''); search.current?.focus(); }} aria-label={l('Aramayı temizle', 'Clear search')}><X size={17} aria-hidden="true" /></button>}
          </div>
        </div>
        <div className="kit-illustration" aria-hidden="true">
          <div className="kit-orbit" />
          <div className="kit-orbit kit-orbit-inner" />
          <div className="kit-illustration-center"><BrandGlyph size={59} /></div>
          <div className="kit-illustration-icon kit-illustration-image"><FileImage size={27} strokeWidth={1.5} /></div>
          <div className="kit-illustration-icon kit-illustration-code"><Braces size={27} strokeWidth={1.5} /></div>
          <div className="kit-illustration-icon kit-illustration-pdf"><FileText size={26} strokeWidth={1.5} /></div>
          <i className="kit-illustration-node kit-illustration-node-one" /><i className="kit-illustration-node kit-illustration-node-two" />
          <i className="kit-illustration-node kit-illustration-node-three" />
        </div>
      </section>
      {!desktop && <Downloads lang={lang} compact />}
      <div className="kit-filters" role="group" aria-label={l('Araç kategorileri', 'Tool categories')}>
        <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}><LayoutGrid size={16} aria-hidden="true" />{l('Tümü', 'All')}</button>
        {categories.map((name) => {
          const Icon = icons[name];
          return <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)}><Icon size={16} aria-hidden="true" />{t(lang, categoryNames[name])}</button>;
        })}
        <button type="button" aria-pressed={category === 'favorites'} onClick={() => setCategory('favorites')}><Star size={16} aria-hidden="true" />{l('Favoriler', 'Favorites')}</button>
      </div>
      {showFeatured && (
        <div className="kit-directory-section">
          <div className="kit-section-heading"><h2>{l('Öne çıkan araçlar', 'Featured tools')}</h2></div>
          <div className="kit-grid kit-featured">{featured.flatMap((id) => {
            const tool = toolsById.get(id);
            return tool ? <ToolCard key={id} lang={lang} tool={tool} selected={favorites.includes(id)} toggleFavorite={toggleFavorite} /> : [];
          })}</div>
          {recents.length > 0 && <section className="kit-recents"><h2><History size={17} aria-hidden="true" />{l('Son kullanılanlar', 'Recently used')}</h2>
            <div>{recents.map((id) => <a key={id} href={toolHref(id)}>{t(lang, toolsById.get(id)!.name)}<ArrowUpRight size={13} aria-hidden="true" /></a>)}</div>
          </section>}
        </div>
      )}
      <section className="kit-directory-section" aria-labelledby="kit-catalog-title">
        <div className="kit-section-heading"><h2 id="kit-catalog-title">{catalogTitle}</h2><span className="kit-tool-count" aria-live="polite">{filtered.length} {l('araç', filtered.length === 1 ? 'tool' : 'tools')}</span></div>
        {filtered.length ? <div className="kit-grid">{filtered.map((tool) => <ToolCard key={tool.id} lang={lang} tool={tool} selected={favorites.includes(tool.id)} toggleFavorite={toggleFavorite} />)}</div> : (
          <div className="kit-empty"><Search size={24} aria-hidden="true" /><p>{category === 'favorites' && !searching ? l('Henüz favori aracın yok. Bir aracın yıldızına basarak ekleyebilirsin.', 'No favorites yet. Select the star on a tool to save it.') : l('Bu aramaya uyan araç bulunamadı.', 'No tools match your search.')}</p></div>
        )}
      </section>
    </>
  );
}

type FavoriteProps = { lang: Language; tool: Tool; selected: boolean; toggleFavorite: (id: string) => void };

function FavoriteButton({ lang, tool, selected, toggleFavorite }: FavoriteProps) {
  const label = t(lang, [`${t(lang, tool.name)} aracını favorilere ekle veya kaldır`, `Toggle favorite for ${t(lang, tool.name)}`]);
  return <button type="button" className="kit-icon-button kit-favorite" aria-pressed={selected} aria-label={label} title={t(lang, selected ? ['Favorilerden çıkar', 'Remove from favorites'] : ['Favorilere ekle', 'Add to favorites'])} onClick={() => toggleFavorite(tool.id)}><Star size={18} aria-hidden="true" /></button>;
}

function ToolCard(props: FavoriteProps) {
  const { lang, tool } = props;
  const Icon = tool.id === 'remove-bg' ? FileImage : icons[tool.category];
  return (
    <article className="kit-card" data-category={tool.category}>
      <div className="kit-card-top"><span className="kit-card-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span><FavoriteButton {...props} /></div>
      <h3><a href={toolHref(tool.id)}>{t(lang, tool.name)}</a></h3>
      <p>{t(lang, tool.description)}</p>
      <ArrowUpRight className="kit-card-arrow" size={17} aria-hidden="true" />
    </article>
  );
}

function Palette({ lang, close }: { lang: Language; close: () => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const matches = useMemo(() => findTools(tools, query).slice(0, 9), [query]);
  const l = (tr: string, en: string) => t(lang, [tr, en]);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    input.current?.focus();
    return () => { element?.close(); };
  }, []);
  useEffect(() => {
    document.getElementById(`kit-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <dialog className="kit-palette" ref={dialog} aria-label={l('Komut paleti', 'Command palette')} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === dialog.current) close(); }}>
      <div className="kit-palette-panel">
        <div className="kit-palette-input"><Search size={21} aria-hidden="true" /><input ref={input} role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="kit-palette-list" aria-activedescendant={matches.length ? `kit-option-${active}` : undefined} aria-label={l('Araç ara', 'Find a tool')} placeholder={l('Araç adını yaz…', 'Type a tool name…')} value={query} onChange={(event) => { setQuery(event.currentTarget.value); setActive(0); }} onKeyDown={(event) => {
          if (!matches.length) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => (index + matches.length + (event.key === 'ArrowDown' ? 1 : -1)) % matches.length);
          }
          if (event.key === 'Enter') { event.preventDefault(); window.location.hash = toolHref(matches[active].id); close(); }
        }} />
          <button className="kit-icon-button" type="button" onClick={close} aria-label={l('Kapat', 'Close')}><X size={19} aria-hidden="true" /></button></div>
        <ul id="kit-palette-list" role="listbox" aria-label={l('Araç sonuçları', 'Tool results')}>
          {matches.map((tool, index) => {
            const Icon = icons[tool.category];
            return <li key={tool.id} id={`kit-option-${index}`} role="option" aria-selected={index === active}><a tabIndex={-1} href={toolHref(tool.id)} onClick={close} onPointerMove={() => setActive(index)}><Icon size={17} aria-hidden="true" /><span>{t(lang, tool.name)}</span><small>{t(lang, categoryNames[tool.category])}</small></a></li>;
          })}
        </ul>
        {!matches.length && <p className="kit-palette-empty" role="status">{l('Araç bulunamadı.', 'No tools found.')}</p>}
        <div className="kit-palette-help"><span><kbd>↑</kbd> <kbd>↓</kbd> {l('Seç', 'Select')}</span><span><kbd>Enter</kbd> {l('Aç', 'Open')}</span><span><kbd>Esc</kbd> {l('Kapat', 'Close')}</span></div>
      </div>
    </dialog>
  );
}

class ToolBoundary extends Component<{ children: ReactNode; message: string; reload: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="kit-empty" role="alert"><p>{this.props.message}</p><button type="button" className="kit-button" onClick={() => window.location.reload()}>{this.props.reload}</button></div>;
  }
}
