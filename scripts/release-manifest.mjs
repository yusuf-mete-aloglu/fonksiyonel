import { writeFile } from 'node:fs/promises';

const repository = process.env.GITHUB_REPOSITORY;
if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Expected GITHUB_REPOSITORY.');
const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
const headers = { Accept: 'application/vnd.github+json' };
if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;

const windows = 'Functional-Windows-x64.exe';
const macos = 'Functional-macOS-universal.dmg';
const response = await fetch(`${api}/repos/${repository}/releases/latest`, { headers });
let manifest = null;
if (response.ok) {
  const release = await response.json();
  const version = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1];
  function getAsset(name) {
    const expected = `https://github.com/${repository}/releases/download/${release.tag_name}/${name}`;
    return release.assets.find((asset) => asset.name === name && asset.state === 'uploaded'
      && asset.browser_download_url.toLowerCase() === expected.toLowerCase())?.browser_download_url;
  }
  // Keep existing desktop releases available during the rename.
  const windowsUrl = getAsset(windows) ?? getAsset('Fonksiyonel-Windows-x64.exe') ?? null;
  const macosUrl = getAsset(macos) ?? getAsset('Fonksiyonel-macOS-universal.dmg') ?? null;
  if (version && (windowsUrl || macosUrl)) manifest = { version, windows: windowsUrl, macos: macosUrl };
} else if (response.status !== 404) {
  throw new Error(`GitHub Releases returned HTTP ${response.status}`);
}
await writeFile(new URL('../dist/release.json', import.meta.url), JSON.stringify(manifest) + '\n');
