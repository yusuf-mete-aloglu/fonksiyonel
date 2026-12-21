/* SITE_BUILD */
const cacheName = 'fonksiyonel:' + self.registration.scope + ':' + siteBuild.version;
const appCachePrefix = 'fonksiyonel:' + self.registration.scope + ':';
const shell = siteBuild.shell.map((file) => new URL(file, self.registration.scope).href);
const allowlist = new Set(siteBuild.assets.map((file) => new URL(file, self.registration.scope).href));
const home = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(shell)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((key) => key.startsWith(appCachePrefix) && key !== cacheName).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'WARM_USED_ASSETS' && Array.isArray(event.data.urls)) {
    const urls = [...new Set(event.data.urls)].filter((url) => allowlist.has(url));
    event.waitUntil((async () => {
      for (const url of urls) {
        try { await cacheAsset(new Request(url)); }
        catch { /* Optional assets are retried when requested later. */ }
      }
    })());
  }
});

function storable(response) {
  return response.ok && response.type === 'basic' && !response.headers.has('content-range');
}

async function cacheAsset(request) {
  let cache;
  try {
    cache = await caches.open(cacheName);
    // Allowlisted assets are immutable by URL. HTML module requests and
    // worker prefetches carry different Origin headers on some hosts.
    const stored = await cache.match(request, { ignoreVary: true });
    if (stored) return stored;
  } catch { /* Requests still work when cache storage is unavailable. */ }
  const response = await fetch(request);
  if (cache && storable(response)) {
    try { await cache.put(request, response.clone()); }
    catch { /* Quota can prevent saving optional resources. */ }
  }
  return response;
}

async function serveNavigation(request) {
  const cache = await caches.open(cacheName).catch(() => undefined);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) {
      if (cache && !(await cache.match(home))) {
        try { await cache.addAll(shell); }
        catch { /* An incomplete cache can be warmed on the next visit. */ }
      }
      return response;
    }
    return (await cache?.match(home)) ?? response;
  } catch (error) {
    const stored = await cache?.match(home);
    if (stored) return stored;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    const path = new URL(request.url).pathname.slice(new URL(self.registration.scope).pathname.length);
    if (path === '' || path === 'index.html' || /^tools\/[a-z0-9-]+\/(?:index\.html)?$/.test(path)) {
      event.respondWith(serveNavigation(request));
    }
    return;
  }
  if (!request.headers.has('range') && allowlist.has(request.url)) event.respondWith(cacheAsset(request));
});

// Only immutable app resources from the current build are eligible.
async function prepareOffline(port) {
  const cache = await caches.open(cacheName);
  const urls = [...allowlist];
  let completed = 0;
  async function download() {
    while (urls.length) {
      const url = urls.pop();
      const stored = await cache.match(url, { ignoreVary: true });
      if (!stored) {
        const response = await fetch(url);
        if (!storable(response)) throw new Error('Unavailable asset');
        await cache.put(url, response);
      }
      port.postMessage({ completed: ++completed, total: allowlist.size });
    }
  }
  const results = await Promise.allSettled([download(), download(), download()]);
  if (results.some(result => result.status === 'rejected')) throw new Error('Incomplete cache');
  const keys = new Set((await cache.keys()).map(request => request.url));
  if (urls.length || [...allowlist].some(url => !keys.has(url))) throw new Error('Missing asset');
}

self.addEventListener('message', event => {
  const port = event.ports[0];
  if (event.data !== 'PREPARE_OFFLINE' || !port) return;
  event.waitUntil(prepareOffline(port).then(
    () => port.postMessage({ done: true }),
    () => port.postMessage({ failed: true }),
  ));
});
