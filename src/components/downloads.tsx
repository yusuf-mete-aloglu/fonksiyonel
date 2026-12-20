import { ChevronLeft, Download, Laptop, Monitor } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language } from '../toolkit/shell/content';

interface ReleaseInfo {
  version: string;
  windows: string | null;
  macos: string | null;
}

function readRelease(value: unknown): ReleaseInfo {
  if (typeof value !== 'object' || value === null || !('version' in value)
    || !('windows' in value) || !('macos' in value)
    || typeof value.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(value.version)
    || (value.windows !== null && typeof value.windows !== 'string')
    || (value.macos !== null && typeof value.macos !== 'string')) throw new Error();
  const assets = [
    [value.windows, 'Windows-x64.exe'],
    [value.macos, 'macOS-universal.dmg'],
  ] as const;
  for (const [url, asset] of assets) {
    if (url === null) continue;
    const link = new URL(url);
    const [, owner, repository, releases, download, tag, filename, ...extra] = link.pathname.split('/');
    if (link.origin !== 'https://github.com' || link.username || link.password
      || !owner || !repository || releases !== 'releases' || download !== 'download'
      || tag !== `v${value.version}` || extra.length
      || (filename !== `Functional-${asset}` && filename !== `Fonksiyonel-${asset}`)) throw new Error();
  }
  return { version: value.version, windows: value.windows, macos: value.macos };
}

type ReleaseState = { status: 'loading' | 'unavailable' } | { status: 'ready'; release: ReleaseInfo };

export function Downloads({ lang = 'tr', compact = false }: { lang?: Language; compact?: boolean } = {}) {
  const l = (tr: string, en: string) => lang === 'tr' ? tr : en;
  const [state, setState] = useState<ReleaseState>({ status: 'loading' });
  const platform = navigator.userAgent;
  const preferred = /Windows/i.test(platform) ? 'windows'
    : /Macintosh/i.test(platform) && navigator.maxTouchPoints < 2 ? 'macos' : null;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        // GitHub Pages caches unchanged URLs across deployments.
        const minute = Math.floor(Date.now() / 60_000);
        const response = await fetch(`${import.meta.env.BASE_URL}release.json?minute=${minute}`, { signal: controller.signal, cache: 'no-cache' });
        if (!response.ok) throw new Error();
        setState({ status: 'ready', release: readRelease(await response.json()) });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'unavailable' });
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  const platforms = [
    { id: 'windows', name: 'Windows', system: l('Windows 10 veya 11 · x64', 'Windows 10 or 11 · x64'), extension: 'EXE', icon: Monitor,
      install: l('Kurulum dosyasını açın ve ekrandaki adımları izleyin. Uygulamayı Başlat menüsünden açabilirsiniz.', 'Open the installer and follow the on-screen instructions. Launch the app from the Start menu.') },
    { id: 'macos', name: 'macOS', system: l('macOS 13.3 veya üzeri · Apple Silicon ve Intel', 'macOS 13.3 or later · Apple Silicon and Intel'), extension: 'DMG', icon: Laptop,
      install: l('DMG dosyasını açın, uygulamayı Uygulamalar klasörüne sürükleyin ve oradan başlatın.', 'Open the DMG and drag the app into Applications. Launch it from there.') },
  ] as const;
  const sorted = preferred === 'macos' ? [...platforms].reverse() : platforms;

  if (compact) return (
    <section className="kit-desktop-downloads" aria-labelledby="kit-desktop-title">
      <h2 id="kit-desktop-title">{l('Masaüstü uygulamasını indir', 'Download the desktop app')}</h2>
      <div className="kit-desktop-links">
        {state.status === 'ready' && sorted.map(({ id, name, extension }) => {
          const url = state.release[id];
          return url && <a key={id} className="kit-button" href={url}>
            <Download size={16} aria-hidden="true" /> {name} ({extension})
          </a>;
        })}
        <a className="kit-button" href="#indir">{l('Kurulum bilgileri', 'Installation details')}</a>
      </div>
    </section>
  );

  return (
    <>
      <a className="back-link" href="#donustur"><ChevronLeft size={17} aria-hidden="true" /> {l('Dönüştürücü', 'Converter')}</a>
      <section className="hero download-hero" aria-labelledby="download-title">
        <h1 id="download-title">{l('Masaüstü uygulaması', 'Desktop app')}</h1>
        <p>{l('62 aracın tamamını Windows ve macOS uygulamasında kullanın.', 'Use all 62 tools in the Windows and macOS app.')}</p>
      </section>
      <div className="release-status" role="status">
        {state.status === 'loading' && l('Sürüm bilgisi alınıyor…', 'Loading release information…')}
        {state.status === 'unavailable' && l('Functional masaüstü sürümü henüz yayımlanmadı.', 'The Functional desktop release has not been published yet.')}
        {state.status === 'ready' && `${l('Güncel sürüm', 'Latest release')} · ${state.release.version}`}
      </div>
      <div className="platform-grid">
        {sorted.map(({ id, name, system, extension, icon: Icon, install }) => (
          <section key={id} className={`platform-card ${preferred === id ? 'preferred' : ''}`}>
            <div className="platform-heading">
              <span className="tile"><Icon size={23} aria-hidden="true" /></span>
              {preferred === id && <span className="format-pill">{l('Bu cihaz için', 'For this device')}</span>}
            </div>
            <h2>{name}</h2><p>{system}</p>
            {state.status === 'ready' && state.release[id] && (
              <a className={`button ${preferred === id ? 'primary' : 'secondary'}`} href={state.release[id]}>
                <Download size={17} aria-hidden="true" /> {l(`${name} için indir`, `Download for ${name}`)} ({extension})
              </a>
            )}
            {state.status === 'ready' && !state.release[id] && <p className="small">{l('Bu platform için kurulum dosyası henüz yayımlanmadı.', 'An installer for this platform has not been published yet.')}</p>}
            <h3>{l('Kurulum', 'Installation')}</h3><p>{install}</p>
            {id === 'macos' && <p className="small">{l('Sertifikasız paketlerde macOS ilk açılışta güvenlik uyarısı gösterebilir.', 'macOS may show a security alert the first time an uncertified app opens.')}</p>}
            {id === 'windows' && <p className="small">{l('Kurulum, gerekiyorsa Microsoft WebView2’yi yükler.', 'The installer adds Microsoft WebView2 if needed.')}</p>}
          </section>
        ))}
      </div>
    </>
  );
}
