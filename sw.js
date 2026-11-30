const CACHE_NAME = 'gita-pwa-v3';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/gita-medallion.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(
      CORE_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith('gita-pwa-') && k !== CACHE_NAME).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

function isShellAsset(pathname) {
  return pathname.endsWith('/') || pathname.endsWith('/index.html') || pathname.endsWith('/manifest.webmanifest');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.get('X-Gita-Prefetch') === '1') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = (await cache.match(req, { ignoreSearch: true }))
      || (url.pathname.endsWith('/') ? await cache.match('./index.html', { ignoreSearch: true }) : null);

    if (cached) {
      // Refresh small app shell assets in the background when online; keep large audio HTMLs zero-traffic once cached
      if (isShellAsset(url.pathname)) {
        event.waitUntil(
          fetch(req).then((res) => {
            if (res && res.ok) return cache.put(req, res.clone());
          }).catch(() => {})
        );
      }
      return cached;
    }

    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        try {
          await cache.put(req, res.clone());
        } catch (_) {}
      }
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        return new Response(
          '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Bhagavad Gita</title><style>body{font-family:Georgia,serif;background:#f8f4eb;color:#292d26;margin:0;padding:36px 20px;display:grid;place-items:center;min-height:100vh;text-align:center}.card{max-width:420px;background:#fbf9f3;border:1px solid #d8d1c4;padding:28px;border-radius:6px}a{display:inline-block;margin-top:16px;padding:10px 18px;background:#562b38;color:#fff7df;text-decoration:none;border-radius:4px;font-family:system-ui,sans-serif;font-size:14px}</style></head><body><div class="card"><h2>Chapter not saved offline yet</h2><p>Connect once and open this chapter—or tap <b>Save all chapters offline</b> on the library page—to listen without internet.</p><a href="./index.html">Back to Chapter Library</a></div></body></html>',
          { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
      throw err;
    }
  })());
});
