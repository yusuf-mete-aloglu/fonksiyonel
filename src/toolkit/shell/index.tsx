import { ArrowLeft, ArrowUpRight, Boxes, Braces, Check, ChevronRight, Home, Settings, FileText, History, Image, LayoutGrid, Monitor, Moon, Search, ShieldCheck, Star, Sun, Type, Video, WifiOff, X } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Downloads } from '../../components/downloads';
import { packaged } from '../../platform';
import { FileTransfer, type Transfer } from '../media/transfer';
import Controls from '../pwa/Controls';
import { pwaSupported } from '../pwa/runtime';
import { categoryNames, findTools, t, toolHref } from './content';
import { EditorSession } from './editor';
import { editorFor, modes, tools } from './registry';
import type { Category, Language, Tool } from './content';
import { toolIcons } from './icons';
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
const mainDescription = ['Functional, görsel, PDF, ses, video, metin ve kod için tarayıcıda çalışan bir dosya dönüştürücü ve araç koleksiyonudur. Dosyalarını cihazında dönüştür ve düzenle.', 'Functional is an online file converter with on-device tools for images, PDFs, audio, video, text, and code. Convert and edit files in your browser.'] as const;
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
  return Array.isArray(value) ? [...new Set(value.map(id => editorFor.get(id) ?? id).filter((id) => typeof id === 'string' && toolsById.has(id)))] : [];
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
  if (hash === '#indir') return packaged ? 'home' : 'downloads';
  return hash.startsWith('#/tool/') ? hash.slice('#/tool/'.length) : 'missing';
}

function cacheNote(tool: Tool, lang: Language): string {
  if (import.meta.env.MODE === 'ios') return t(lang, ['Kaynaklar uygulamaya dahil. İşlem bitene kadar uygulamayı açık tut.', 'Resources are bundled. Keep the app open while processing.']);
  if (packaged) return t(lang, ['Çevrim dışı çalışır', 'Works offline']);
  if (tool.category === 'media') return t(lang, ['Önbellekte yoksa FFmpeg indirilir. İşlem bitene kadar uygulamayı açık tut.', 'FFmpeg downloads if not cached. Keep the app open until processing finishes.']);
  if (tool.id === 'remove-bg') return t(lang, ['Önbellekte yoksa model indirilir. Çevrim dışı kullanım için model ve çalışma zamanı önbellekte olmalı.', 'The model downloads if not cached. Offline use requires the cached model and runtime.']);
  return t(lang, ['Gerekli kaynaklar önbelleğe alındıktan sonra çevrim dışı', 'Offline after caching the required assets']);
}

type Filter = Category | 'all' | 'favorites';
type Catalog = { query: string; category: Filter };

export function Toolkit() {
  const [pending, send] = useState<Transfer>();
  const [catalog, setCatalog] = useState<Catalog>({ query: '', category: 'all' });
  const catalogScroll = useRef(0);
  const lastLink = useRef<string | null>(null);
  const [lang, setLang] = useState<Language>(() => readPreference('language') === 'tr' ? 'tr' : 'en');
  const [theme, setTheme] = useState<Theme>(() => {
    const value = readPreference('theme');
    return value === 'system' || value === 'dark' ? value : 'light';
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
  const tool = toolsById.get(editorFor.get(route) ?? route);
  const choices = tool && modes.get(tool.id);
  const operation = choices?.find(item => item.id === route) ?? tool;
  const ThemeIcon = themeIcons[theme];
  const shortcutIsMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const l = (tr: string, en: string) => t(lang, [tr, en]);

  useLayoutEffect(() => {
    if (route !== 'home') {
      window.scrollTo(0, 0);
      return;
    }
    window.scrollTo(0, catalogScroll.current);
    const remember = () => { catalogScroll.current = window.scrollY; };
    window.addEventListener('scroll', remember);
    return () => window.removeEventListener('scroll', remember);
  }, [route]);
  useEffect(() => {
    const restoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    function onRoute() {
      const next = currentRoute();
      send(value => value?.target === next ? value : undefined);
      setRoute(next);
      setPalette(false);
      setNotice('');
      setThemeMenu(false);
      requestAnimationFrame(() => {
        const link = next === 'home' && lastLink.current
          ? main.current?.querySelector<HTMLAnchorElement>(lastLink.current) : null;
        (link ?? main.current)?.focus({ preventScroll: true });
      });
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
    if (!packaged) {
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOnline);
    }
    window.addEventListener('keydown', onShortcut);
    window.addEventListener('pointerdown', closeTheme);
    return () => {
      history.scrollRestoration = restoration;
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
  useEffect(() => { store('theme', theme, 'light'); }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    store('language', lang, 'en');
    const title = tool ? t(lang, tool.name) : {
      home: t(lang, ['Functional · Çevrimiçi Dosya Dönüştürücü ve Araçlar', 'Functional · Online File Converter & Tools']),
      privacy: t(lang, ['Gizlilik ve depolama', 'Privacy and storage']),
      downloads: t(lang, ['Masaüstü uygulaması', 'Desktop app']),
    }[route] ?? t(lang, ['Araç bulunamadı', 'Tool not found']);
    document.title = route === 'home' ? title : `${title} · ${mainTitle}`;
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
    setTheme('light');
    setLang('en');
    setNotice('Local preferences, favorites, and history cleared.');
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
            <a className="kit-icon-button kit-settings-link" href="#/privacy" aria-label={l('Gizlilik ve depolama', 'Privacy and storage')} title={l('Ayarlar', 'Settings')}>
              <Settings size={18} aria-hidden="true" />
            </a>
          </nav>
        </div>
        {!packaged && !online && <p className="kit-width kit-offline" role="status">
          <WifiOff size={16} aria-hidden="true" />{l('Çevrim dışı', 'Offline')}
        </p>}
      </header>
      {route !== 'privacy' && <Controls lang={lang} compact />}
      <main className={`kit-width kit-main ${tool?.group === 'legacy' || route === 'downloads' ? 'kit-main-legacy' : ''}`} id="kit-main" tabIndex={-1} ref={main} onClickCapture={event => {
        if (route !== 'home' || !(event.target instanceof Element)) return;
        const link = event.target.closest('a');
        const href = link?.getAttribute('href');
        const catalogSection = link?.closest('.kit-featured') ? '.kit-featured' : 'section[aria-labelledby="kit-catalog-title"]';
        lastLink.current = href && link?.closest('.kit-card') ? `${catalogSection} a[href="${CSS.escape(href)}"]` : null;
      }}>
        {route === 'home' ? <Directory catalog={catalog} setCatalog={setCatalog} lang={lang} favorites={favorites} toggleFavorite={toggleFavorite} recents={recents} /> : (
          <>
            <div className="kit-breadcrumb"><a href="#/"><ArrowLeft size={15} aria-hidden="true" />{l('Tüm araçlar', 'All tools')}</a>{tool && <><ChevronRight size={12} aria-hidden="true" /><span>{t(lang, categoryNames[tool.category])}</span></>}</div>
            {route === 'privacy' ? (
              <section className="kit-prose">
                <h1>{l('Gizlilik ve depolama', 'Privacy and storage')}</h1>
                <p>{l('Araçlar girdiğiniz metni ve seçtiğiniz dosyaları cihazınızda işler. Functional dosyalarınızı veya işlem sonuçlarınızı bir sunucuya göndermez ve kalıcı olarak saklamaz. Hesap, analiz veya reklam takibi kullanılmaz.', 'Tools process the text you enter and files you select on your device. Functional does not send files or results to a server or store them persistently. The app uses no accounts, analytics, or ad tracking.')}</p>
                <p>{packaged
                  ? l('Uygulama dilinizi, temanızı, favorilerinizi ve son açtığınız araçların adlarını cihazınızda saklar. İşlem kütüphaneleri ve arka plan kaldırma modeli uygulamayla birlikte gelir.', 'The app stores your language, theme, favorites, and recently opened tool names on your device. Processing libraries and the background removal model come with the app.')
                  : l('Tarayıcı dilinizi, temanızı, favorilerinizi ve son açtığınız araçların adlarını saklar. Çevrim dışı kullanım için uygulama kaynakları, işlem kütüphaneleri ve arka plan kaldırma modeli önbelleğe alınabilir. Uygulama kaynakları ile masaüstü indirme bağlantıları barındırma hizmetinden alınır.', 'Your browser stores your language, theme, favorites, and recently opened tool names. The app can cache resources, processing libraries, and the background removal model for offline use. App resources and desktop download links come from the hosting service.')}</p>
                <Controls lang={lang} />
                <div className="kit-setting">
                  <label>{l('Dil', 'Language')} <select className="kit-button" value={lang} onChange={event => setLang(event.target.value as Language)}>
                    <option value="tr">Türkçe</option><option value="en">English</option>
                  </select></label>
                  <label>{l('Tema', 'Theme')} <select className="kit-button" value={theme} onChange={event => setTheme(event.target.value as Theme)}>
                    {(Object.keys(themeNames) as Theme[]).map(key => <option key={key} value={key}>{t(lang, themeNames[key])}</option>)}
                  </select></label>
                </div>
                <div className="kit-setting"><div><h2>{l('Yerel tercihler', 'Local preferences')}</h2><p>{l('Dil, tema, favoriler ve geçmiş.', 'Language, theme, favorites, and history.')}</p></div><button type="button" className="kit-button" onClick={clearPreferences}>{l('Tercihleri temizle', 'Clear preferences')}</button></div>
                {notice && <p role="status">{notice}</p>}
                {import.meta.env.PROD && <p><a className="kit-source-link" href={`${import.meta.env.BASE_URL}licenses/THIRD_PARTY_NOTICES.md`}>{l('Üçüncü taraf lisans ve kaynak bilgileri', 'Third-party licenses and source information')}</a></p>}
              </section>
            ) : (tool || route === 'downloads') ? (
              <>
                {tool && <div className="kit-tool-heading">
                  <div>{choices && <strong className="kit-editor-name">{t(lang, tool.name)}</strong>}
                    <h1>{t(lang, operation!.name)}</h1><p>{t(lang, operation!.description)}</p></div>
                  <FavoriteButton lang={lang} tool={tool} selected={favorites.includes(tool.id)} toggleFavorite={toggleFavorite} />
                </div>}
                {tool && <p className="kit-tool-offline"><ShieldCheck size={16} aria-hidden="true" />{cacheNote(tool, lang)}</p>}
                {choices && <nav className="kit-modes" aria-label={t(lang, tool!.name)}>
                  {choices.map(item => <a key={item.id} className="kit-button" href={toolHref(item.id)}
                    aria-current={item.id === route ? 'page' : undefined}>{t(lang, item.name)}</a>)}
                </nav>}
                <EditorSession key={tool?.id ?? route}>
                <ToolBoundary key={route} message={l('Araç yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.', 'The tool could not load. Check your connection and try again.')} reload={l('Sayfayı yenile', 'Reload page')}>
                  <Suspense fallback={<p className="kit-loading" role="status">{l('Araç yükleniyor…', 'Loading tool…')}</p>}>
                    {tool?.group === 'util' ? <div className="kit-workspace"><Util key={route} id={route} lang={lang} /></div> : tool?.group === 'media' ? <div className="kit-workspace"><FileTransfer.Provider value={{ pending, send }}><Media key={route} id={route} lang={lang} /></FileTransfer.Provider></div> : <Legacy lang={lang} embedded removeBackgroundDefault={tool?.id === 'remove-bg'} />}
                  </Suspense>
                </ToolBoundary>
                </EditorSession>
                {tool && <section className="kit-recents">
                  <h2>{l('İlgili araçlar', 'Related tools')}</h2>
                  <div>{tools.filter(item => item.category === tool.category && item !== tool)
                    .sort((a, b) => Number(b.id.split('-')[0] === tool.id.split('-')[0]) - Number(a.id.split('-')[0] === tool.id.split('-')[0]))
                    .slice(0, 3).map(item => <a key={item.id} href={toolHref(item.id)}>{t(lang, item.name)}<ArrowUpRight size={14} aria-hidden="true" /></a>)}</div>
                </section>}
              </>
            ) : <div className="kit-prose"><h1>{l('Araç bulunamadı', 'Tool not found')}</h1><p>{l('Bu adres için bir araç yok.', 'There is no tool at this address.')}</p><a className="kit-button" href="#/">{l('Araç listesine dön', 'Back to all tools')}</a></div>}
          </>
        )}
      </main>
      <MobileDock key={route} route={route} lang={lang} favorites={favorites} recents={recents} home={() => {
        lastLink.current = null;
        catalogScroll.current = 0;
        setCatalog({ category: 'all', query: '' });
        if (route !== 'home') window.location.hash = '#/';
        else window.scrollTo(0, 0);
      }} />
      {palette && <Palette favorites={favorites} recents={recents} lang={lang} close={() => setPalette(false)} />}
    </div>
  );
}

function Directory({ catalog, setCatalog, lang, favorites, toggleFavorite, recents }: { catalog: Catalog; setCatalog: (state: Catalog) => void; lang: Language; favorites: string[]; toggleFavorite: (id: string) => void; recents: string[] }) {
  const { category, query } = catalog;
  const setCategory = (category: Filter) => setCatalog({ category, query });
  const setQuery = (query: string) => setCatalog({ category, query });
  function jump(category: Filter) {
    setCatalog({ category, query: '' });
    window.scrollTo(0, 0);
  }
  const search = useRef<HTMLInputElement>(null);
  const l = (tr: string, en: string) => t(lang, [tr, en]);
  const matched = useMemo(() => findTools(tools, query), [query]);
  const filtered = matched.filter((tool) => category === 'all' || tool.category === category || (category === 'favorites' && favorites.includes(tool.id)));
  const searching = query.trim().length > 0;
  const showFeatured = !searching && category === 'all';
  if (showFeatured) filtered.sort((a, b) => Number(featured.includes(a.id)) - Number(featured.includes(b.id)));
  const catalogTitle = category === 'favorites' ? l('Favoriler', 'Favorites') : category === 'all' ? l('Tüm araçlar', 'All tools') : t(lang, categoryNames[category]);

  return (
    <>
      <section className="kit-intro" aria-labelledby="kit-intro-title">
        <div className="kit-intro-content">
          <div>
            <h1 id="kit-intro-title">{l('Bugün ne yapmak istiyorsun?', 'What would you like to do?')}</h1>
            <p>{l(
              'Fonksiyonel dosya dönüştürme araçlarıyla görsel, ses ve video biçimlerini değiştir, görsellerden PDF oluştur.',
              'Use the Functional file converter to change image, audio and video formats or turn images into PDFs.',
            )}</p>
          </div>
          <p><ShieldCheck size={17} aria-hidden="true" /><span>
            {l('Dosyaların cihazında kalır.', 'Your files stay on your device.')} {' '}
            {pwaSupported ? <a className="kit-source-link" href="#/privacy">{l('Çevrim dışı kullanım', 'Offline setup')}</a>
              : packaged && l('İnternet gerekmez.', 'No internet required.')}
          </span></p>
          <div className="kit-search" role="search">
            <Search size={21} aria-hidden="true" />
            <input ref={search} type="search" placeholder={l('Araç ara (ör. PDF, QR, PNG)', 'Find a tool (e.g. PDF, QR, PNG)')} aria-label={l('Katalogda araç ara', 'Search the tool catalog')} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
            {query && <button type="button" className="kit-icon-button" onClick={() => { setQuery(''); search.current?.focus(); }} aria-label={l('Aramayı temizle', 'Clear search')}><X size={17} aria-hidden="true" /></button>}
          </div>
        </div>
      </section>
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
        </div>
      )}
      {!searching && recents.length > 0 && <section className="kit-recents"><h2><History size={17} aria-hidden="true" />{l('Son kullanılanlar', 'Recently used')}</h2>
            <div>{recents.map((id) => <a key={id} href={toolHref(id)}>{t(lang, toolsById.get(id)!.name)}<ArrowUpRight size={13} aria-hidden="true" /></a>)}</div>
          </section>}
      <section className="kit-directory-section" aria-labelledby="kit-catalog-title">
        <div className="kit-section-heading"><h2 id="kit-catalog-title">{catalogTitle}</h2><span className="kit-tool-count" aria-live="polite">{filtered.length} {l('araç', filtered.length === 1 ? 'tool' : 'tools')}</span></div>
        {filtered.length ? <div className="kit-grid">{filtered.map((tool) => <ToolCard key={tool.id} lang={lang} tool={tool} selected={favorites.includes(tool.id)} toggleFavorite={toggleFavorite} />)}</div> : (
          <div className="kit-empty"><Search size={24} aria-hidden="true" /><p>{category === 'favorites' && !searching ? l('Henüz favori aracın yok. Bir aracın yıldızına basarak ekleyebilirsin.', 'No favorites yet. Select the star on a tool to save it.') : l('Bu aramaya uyan araç bulunamadı.', 'No tools match your search.')}</p><button className="kit-button" onClick={() => jump('all')}>{l('Tüm araçları göster', 'Show all tools')}</button></div>
        )}
      </section>
      {!packaged && <Downloads lang={lang} compact />}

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
  const Icon = toolIcons[tool.id] ?? icons[tool.category];
  const route = toolHref(tool.id);
  const href = packaged ? route : `${import.meta.env.BASE_URL}tools/${tool.id}/`;
  return (
    <article className="kit-card" data-category={tool.category}>
      <div className="kit-card-top"><span className="kit-card-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span><FavoriteButton {...props} /></div>
      <h3><a href={href} onClick={(event) => {
        if (packaged || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        window.location.hash = route;
      }}>{t(lang, tool.name)}</a></h3>
      <p>{t(lang, tool.description)}</p>
      <ArrowUpRight className="kit-card-arrow" size={17} aria-hidden="true" />
    </article>
  );
}

function Palette({ favorites, recents, lang, close }: { favorites: string[]; recents: string[]; lang: Language; close: () => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const matches = useMemo(() => query.trim() ? findTools(tools, query).slice(0, 9)
    : [...new Set([...favorites, ...recents, ...toolsById.keys()])].slice(0, 9).map(id => toolsById.get(id)!), [query, favorites, recents]);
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
            const Icon = toolIcons[tool.id] ?? icons[tool.category];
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

function MobileDock({ lang, route, favorites, recents, home }: {
  lang: Language; route: string; favorites: string[]; recents: string[]; home: () => void;
}) {
  const l = (tr: string, en: string) => t(lang, [tr, en]);
  const [panel, setPanel] = useState<'categories' | 'favorites' | 'recent' | null>(null);
  const [category, setCategory] = useState<Category>();
  const sheet = useRef<HTMLDialogElement>(null);
  const labels = {
    categories: l('Kategoriler', 'Categories'),
    favorites: l('Favoriler', 'Favorites'),
    recent: l('Son kullanılanlar', 'Recently used'),
  };
  const items = panel === 'categories' ? tools.filter(item => item.category === category)
    : (panel === 'favorites' ? favorites : recents).map(id => toolsById.get(id)!);
  const title = category ? t(lang, categoryNames[category]) : panel ? labels[panel] : '';
  function show(next: NonNullable<typeof panel>) {
    setCategory(undefined);
    setPanel(next);
    sheet.current?.showModal();
  }
  useEffect(() => {
    const wide = matchMedia('(min-width: 721px)');
    const close = () => { if (wide.matches) sheet.current?.close(); };
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);
  return <>
    <nav className="kit-dock" aria-label={l('Hızlı erişim', 'Quick access')}>
      <button onClick={home} aria-pressed={!panel && route === 'home'}><Home />{l('Ana sayfa', 'Home')}</button>
      <button onClick={() => show('categories')} aria-haspopup="dialog" aria-expanded={panel === 'categories'}><LayoutGrid />{labels.categories}</button>
      <button onClick={() => show('favorites')} aria-haspopup="dialog" aria-expanded={panel === 'favorites'}><Star />{labels.favorites}</button>
      <button onClick={() => show('recent')} aria-haspopup="dialog" aria-expanded={panel === 'recent'}><History />{l('Sonlar', 'Recent')}</button>
      <a href="#/privacy" aria-current={route === 'privacy' ? 'page' : undefined}><Settings />{l('Ayarlar', 'Settings')}</a>
    </nav>
    <dialog className="kit-sheet" ref={sheet} aria-label={title} onClose={() => setPanel(null)}
      onClick={event => { if (event.target === event.currentTarget) sheet.current?.close(); }}>
      <div>
        <header>
          {category && <button className="kit-icon-button" aria-label={labels.categories} onClick={() => setCategory(undefined)}><ArrowLeft /></button>}
          <h2>{title}</h2>
          <button className="kit-icon-button" aria-label={l('Kapat', 'Close')} onClick={() => sheet.current?.close()}><X /></button>
        </header>
        {panel === 'categories' && !category ? categories.map(key => {
          const Icon = icons[key];
          return <button className="kit-sheet-row" key={key} onClick={() => setCategory(key)}>
            <Icon /><span>{t(lang, categoryNames[key])}</span><small>{tools.filter(item => item.category === key).length}</small><ChevronRight />
          </button>;
        }) : items.length ? items.map(item => {
          const Icon = toolIcons[item.id] ?? icons[item.category];
          return <a className="kit-sheet-row" key={item.id} href={toolHref(item.id)} onClick={() => sheet.current?.close()}>
            <Icon />{t(lang, item.name)}<ChevronRight />
          </a>;
        }) : <p>{panel === 'favorites' ? l('Araçları yıldızla işaretleyerek buraya ekle.', 'Star a tool to add it here.')
          : l('Açtığın son altı araç burada görünür.', 'Your last six tools will appear here.')}</p>}
      </div>
    </dialog>
  </>;
}
