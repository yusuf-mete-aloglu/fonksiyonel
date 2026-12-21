import { useMemo, useState } from 'react';
import { desktop, saveOutput, shareableFile, shareFile } from '../platform';

export function ShareButton({ blob, name, lang }: { blob: Blob; name: string; lang: 'tr' | 'en' }) {
  const file = useMemo(() => shareableFile(blob, name), [blob, name]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!file) return null;
  return <>
    <button className="button secondary compact" type="button" disabled={busy} onClick={async () => {
      setBusy(true);
      setFailed(await shareFile(file) === 'failed');
      setBusy(false);
    }}>{lang === 'tr' ? 'Paylaş' : 'Share'}</button>
    {failed && <span role="alert">{lang === 'tr' ? 'Paylaşılamadı. İzinleri kontrol et veya dosyayı indir.' : 'Sharing failed. Check permissions or download the file.'}</span>}
  </>;
}

export function FileDownload({ blob, name, url, className, label, lang }: {
  blob: Blob;
  name: string;
  url?: string;
  className: string;
  label: string;
  lang: 'tr' | 'en';
}) {
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function save() {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      if (await saveOutput(blob, name)) setStatus(lang === 'tr' ? 'Kaydedildi.' : 'Saved.');
    } catch {
      setError(lang === 'tr' ? 'Dosya kaydedilemedi.' : 'The file could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  if (!desktop) return <><a className={className} href={url} download={name}>{label}</a> <ShareButton blob={blob} name={name} lang={lang} /></>;
  return <>
    <button className={className} type="button" disabled={saving} onClick={() => void save()}>{label}</button>
    {error && <span role="alert">{error}</span>}
    {status && <span role="status">{status}</span>}
  </>;
}
