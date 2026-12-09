import { useState } from 'react';
import { desktop, saveOutput } from '../platform';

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

  if (!desktop) return <a className={className} href={url} download={name}>{label}</a>;
  return <>
    <button className={className} type="button" disabled={saving} onClick={() => void save()}>{label}</button>
    {error && <span role="alert">{error}</span>}
    {status && <span role="status">{status}</span>}
  </>;
}
