import { packaged } from '../../platform';

export type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export const pwaSupported = !packaged && import.meta.env.PROD && import.meta.env.MODE !== 'desktop' && 'serviceWorker' in navigator && 'caches' in window;
const scope = new URL(import.meta.env.BASE_URL, location.href);
const cachePrefix = 'fonksiyonel:' + scope.href + ':';
let registration: ServiceWorkerRegistration | undefined;
let waiting: ServiceWorker | undefined;
let installPrompt: InstallPrompt | undefined;
let started = false;

type Status = { waiting?: ServiceWorker; installPrompt?: InstallPrompt; ready: boolean };
const subscribers = new Set<(state: Status) => void>();
let status: Status = { ready: false };

function publish() {
  status = { waiting, installPrompt, ready: Boolean(navigator.serviceWorker?.controller) };
  subscribers.forEach((subscriber) => subscriber(status));
}

export function subscribe(subscriber: (state: Status) => void) {
  subscribers.add(subscriber);
  subscriber(status);
  return () => { subscribers.delete(subscriber); };
}

function retainEarlyResources() {
  if (navigator.serviceWorker.controller || !('PerformanceObserver' in window)) return;
  let controlledAt: number | undefined;
  const resources = new Set<string>();

  function warmResources() {
    const worker = navigator.serviceWorker.controller;
    if (worker && resources.size) {
      worker.postMessage({ type: 'WARM_USED_ASSETS', urls: [...resources] });
      resources.clear();
    }
  }

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (controlledAt === undefined || entry.startTime < controlledAt) {
        if (entry.name.startsWith(scope.href)) resources.add(entry.name);
      }
    }
    warmResources();
  });
  observer.observe({ type: 'resource', buffered: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    controlledAt = performance.now();
    warmResources();
    window.setTimeout(() => observer.disconnect(), 15_000);
  }, { once: true });
}

export function startPwa() {
  if (started || !pwaSupported) return;
  started = true;
  retainEarlyResources();
  // The browser can fire this before the React shell finishes loading.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event as InstallPrompt;
    publish();
  });
  window.addEventListener('appinstalled', () => { installPrompt = undefined; publish(); });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (registration?.active === waiting) waiting = undefined;
    publish();
  });
  void navigator.serviceWorker.register(new URL('service-worker.js', scope), { scope: scope.href, updateViaCache: 'none' }).then((worker) => {
    registration = worker;
    waiting = worker.waiting ?? undefined;
    publish();
    worker.addEventListener('updatefound', () => {
      const installing = worker.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          waiting = installing;
          publish();
        }
      });
    });
  }).catch(() => { /* The application remains available without service worker support. */ });
}

export async function requestInstallation() {
  const prompt = installPrompt;
  if (!prompt) return;
  installPrompt = undefined;
  publish();
  await prompt.prompt();
  await prompt.userChoice;
}

export function applyUpdate() {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('ACTIVATE_UPDATE');
}

export async function cacheSize() {
  let bytes = 0;
  const keys = (await caches.keys()).filter((key) => key.startsWith(cachePrefix));
  for (const key of keys) {
    const cache = await caches.open(key);
    for (const request of await cache.keys()) {
      const response = await cache.match(request);
      if (!response) continue;
      const length = response.headers.get('content-length');
      if (length && /^\d+$/.test(length) && !response.headers.has('content-encoding')) {
        bytes += Number(length);
        await response.body?.cancel();
      } else {
        bytes += (await response.blob()).size;
      }
    }
  }
  return bytes;
}

export async function clearCache() {
  const keys = (await caches.keys()).filter((key) => key.startsWith(cachePrefix));
  await Promise.all(keys.map((key) => caches.delete(key)));
}

export function prepareOffline(progress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return reject();
    const { port1, port2 } = new MessageChannel();
    function finish(success: boolean) {
      clearTimeout(timer);
      port1.close();
      if (success) resolve();
      else reject();
    }
    let timer = window.setTimeout(() => finish(false), 120000);
    port1.onmessage = ({ data }) => {
      if (data.done || data.failed) return finish(Boolean(data.done));
      clearTimeout(timer);
      timer = window.setTimeout(() => finish(false), 120000);
      progress(Math.floor(100 * data.completed / data.total));
    };
    worker.postMessage('PREPARE_OFFLINE', [port2]);
  });
}
