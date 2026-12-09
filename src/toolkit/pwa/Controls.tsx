import { useEffect, useState } from 'react';
import { applyUpdate, cacheSize, clearCache, pwaSupported, requestInstallation, subscribe } from './runtime';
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
        {!installable && !window.matchMedia('(display-mode: standalone)').matches && <p>{l('Desteklenen tarayıcılarda menüden uygulamayı kurabilir veya ana ekrana ekleyebilirsin.', 'Use the browser menu to install the app or add it to your home screen when supported.')}</p>}
      </div>}
      <div className="kit-pwa-actions">
        {waiting && <button className="kit-button" type="button" onClick={applyUpdate}>{l('Yeni sürümü yükle', 'Install update')}</button>}
        {installable && <button className="kit-button" type="button" onClick={install}>{l('Uygulamayı kur', 'Install app')}</button>}
        {!compact && <button className="kit-button" type="button" onClick={() => void removeCache()} disabled={busy || !ready}>{l('Önbelleği temizle', 'Clear cache')}</button>}
      </div>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
