import { useEffect, useState } from 'react';
import { applyUpdate, cacheSize, clearCache, prepareOffline, pwaSupported, requestInstallation, subscribe } from './runtime';
import type { Language } from '../shell/content';

export default function Controls({ lang, compact = false }: { lang: Language; compact?: boolean }) {
  const [waiting, setWaiting] = useState(false);
  const [installable, setInstallable] = useState(false);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState<string>('—');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const l = (tr: string, en: string) => lang === 'tr' ? tr : en;

  useEffect(() => {
    if (!pwaSupported) return;
    return subscribe((status) => {
      setWaiting(Boolean(status.waiting));
      setInstallable(Boolean(status.installPrompt));
      setReady(status.ready);
    });
  }, []);

  useEffect(() => {
    if (!pwaSupported || compact || !ready) return;
    let mounted = true;
    void cacheSize().then((bytes) => {
      if (mounted) setSize(new Intl.NumberFormat(lang, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1_000_000));
    }).catch(() => {});
    return () => { mounted = false; };
  }, [compact, lang, ready]);

  async function prepare() {
    setBusy(true);
    setMessage(l('Hazırlanıyor…', 'Preparing…'));
    try {
      await prepareOffline(percent => setMessage(l('İndiriliyor', 'Downloading') + ' · ' + percent + '%'));
      setMessage(l('Bu sürüm çevrim dışı kullanıma hazır.', 'This version is ready for offline use.'));
      const bytes = await cacheSize();
      setSize(new Intl.NumberFormat(lang, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1_000_000));
    } catch {
      setMessage(l('İndirme tamamlanamadı. Bağlantıyı ve boş alanı kontrol edip tekrar dene.', 'Download incomplete. Check your connection and free space, then retry.'));
    } finally {
      setBusy(false);
    }
  }

  async function removeCache() {
    setBusy(true);
    try {
      await clearCache();
      setSize(new Intl.NumberFormat(lang, { style: 'unit', unit: 'megabyte' }).format(0));
      setMessage(l('Önbellek temizlendi.', 'Cache cleared.'));
    } catch {
      setMessage(l('Önbellek temizlenemedi.', 'Cache could not be cleared.'));
    } finally {
      setBusy(false);
    }
  }

  function install() {
    void requestInstallation().catch(() => { setMessage(l('Kurulum penceresi açılamadı.', 'The install dialog could not open.')); });
  }

  if (!pwaSupported || (compact && !waiting && !installable && !message)) return null;
  return (
    <div className={compact ? 'kit-pwa-strip kit-width' : 'kit-setting'}>
      {!compact && <div><h2>{l('Çevrim dışı önbellek', 'Offline cache')}</h2>
        <p>{ready ? l(`Kullanılan alan: ${size}`, `Space used: ${size}`) : l('Çevrim dışı kullanım için uygulama hazırlanıyor.', 'Preparing the app for offline use.')}</p>
        <p>{l('Yaklaşık 60 MB indirme. Tüm araçların işlem motorlarını ve arka plan modelini indir. Sürüm değişirse veya tarayıcı önbelleği silerse yeniden hazırla.', 'About 60 MB. Download all processing engines and the background model. Repeat after updates or if the browser removes cached files.')}</p>
        {!installable && !window.matchMedia('(display-mode: standalone)').matches && <p>{l('Desteklenen tarayıcılarda menüden uygulamayı kurabilir veya ana ekrana ekleyebilirsin.', 'Use the browser menu to install the app or add it to your home screen when supported.')}</p>}
      </div>}
      <div className="kit-pwa-actions">
        {waiting && <button className="kit-button" type="button" onClick={applyUpdate}>{l('Yeni sürümü yükle', 'Install update')}</button>}
        {installable && <button className="kit-button" type="button" onClick={install}>{l('Uygulamayı kur', 'Install app')}</button>}
        {!compact && <button className="kit-button" type="button" onClick={prepare} disabled={busy || !ready || waiting}>{l('Çevrim dışı kullanıma hazırla', 'Prepare for offline use')}</button>}
        {!compact && <button className="kit-button" type="button" onClick={() => void removeCache()} disabled={busy || !ready}>{l('Önbelleği temizle', 'Clear cache')}</button>}
      </div>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
