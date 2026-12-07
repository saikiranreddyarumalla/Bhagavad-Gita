// build: a3c7f64cb6
const CACHE_NAME = 'gita-pwa-51656291';

const CORE_ASSETS = [
  './',
  './index.html',
  './reader.html',
  './manifest.webmanifest',
  './assets/home.css',
  './assets/home.js',
  './assets/chapter.css',
  './assets/chapter.js',
  './assets/reader.css',
  './assets/reader.js',
  './assets/book-data.js',
  './assets/words-data.js',
  './icons/gita-medallion.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png',
  './art/ch12/s00.jpg',
  './art/ch12/s01.jpg',
  './art/ch12/s02.jpg',
  './art/ch12/s03.jpg',
  './art/ch12/s06.jpg',
  './art/ch12/s07.jpg',
  './art/ch12/s08.jpg',
  './art/ch12/s09.jpg',
  './art/ch12/s11.jpg',
  './art/ch12/s12.jpg',
  './art/ch12/s13.jpg',
  './art/ch12/s17.jpg',
  './art/ch12/s18.jpg'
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

function isFemaleAudio(pathname) {
  return pathname.includes('/audio/female/');
}

function isMediaAsset(pathname) {
  if (isFemaleAudio(pathname)) return false;
  return (
    pathname.includes('/audio/') ||
    pathname.includes('/art/') ||
    pathname.includes('/icons/') ||
    /\.(mp3|wav|ogg|jpg|jpeg|png|webp|ico)$/i.test(pathname)
  );
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const oldKeys = keys.filter((k) => k.startsWith('gita-pwa-') && k !== CACHE_NAME);
    const newCache = await caches.open(CACHE_NAME);
    let hadOfflineBulk = false;
    for (const ok of oldKeys) {
      try {
        const oc = await caches.open(ok);
        if (await oc.match('./_offline_opted_in')) hadOfflineBulk = true;
        const reqs = await oc.keys();
        const htmlCount = reqs.filter((r) => {
          const p = decodeURIComponent(new URL(r.url).pathname);
          return p.endsWith('.html') && !p.endsWith('/index.html');
        }).length;
        if (htmlCount >= 18) hadOfflineBulk = true;
        // Carry forward offline audio & artwork across SW updates (never re-downloading 118 MB),
        // while dropping old HTML/JS/CSS so app updates reflect immediately.
        for (const req of reqs) {
          const p = new URL(req.url).pathname;
          if (!isMediaAsset(p)) continue;
          if (!(await newCache.match(req, { ignoreSearch: true }))) {
            const oldRes = await oc.match(req);
            if (oldRes && oldRes.status === 200) {
              await newCache.put(req, oldRes);
            }
          }
        }
      } catch (_) {}
    }
    if (hadOfflineBulk) {
      try {
        await newCache.put('./_offline_opted_in', new Response('1', { headers: { 'Content-Type': 'text/plain' } }));
      } catch (_) {}
    }
    await Promise.all(oldKeys.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (hadOfflineBulk) {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of wins) {
        try { c.postMessage({ type: 'GITA_OFFLINE_SYNC' }); } catch (_) {}
      }
    }
  })());
});

async function buildRangeResponse(req, cached) {
  const rangeHeader = req.headers.get('range');
  if (!rangeHeader) return cached;
  const buf = await cached.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader);
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
        'Accept-Ranges': 'bytes',
        'Content-Length': String(total),
      },
    });
  }
  let start = 0;
  let end = total - 1;
  if (!match[1] && match[2]) {
    const suffix = parseInt(match[2], 10);
    start = Number.isFinite(suffix) && suffix > 0 ? Math.max(0, total - suffix) : 0;
  } else {
    start = match[1] ? parseInt(match[1], 10) : 0;
    end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;
  }
  if (start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }
  const sliced = buf.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(sliced.byteLength),
      'Content-Range': `bytes ${start}-${end}/${total}`,
    },
  });
}

function isStaticBundleAsset(pathname) {
  return pathname.includes('/assets/') || pathname.endsWith('/manifest.webmanifest');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.get('X-Gita-Prefetch') === '1') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Female voice recitations stream on demand without filling offline Cache Storage
  if (isFemaleAudio(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached =
      (await cache.match(req, { ignoreSearch: true })) ||
      (url.pathname.endsWith('/') ? await cache.match('./index.html', { ignoreSearch: true }) : null);

    // Static audio, artwork, and icons stay cache-first (fast + preserves 206 byte ranges + offline art fallback)
    if (isMediaAsset(url.pathname)) {
      if (cached) {
        if (req.headers.has('range')) return buildRangeResponse(req, cached);
        return cached;
      }
      try {
        const res = await fetch(req);
        if (res && res.status === 200 && res.type === 'basic') {
          const cloned = res.clone();
          event.waitUntil((async () => {
            try {
              const buf = await cloned.arrayBuffer();
              const ct = cloned.headers.get('Content-Type') || 'application/octet-stream';
              await cache.put(
                req,
                new Response(buf, {
                  status: 200,
                  headers: {
                    'Content-Type': ct,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': String(buf.byteLength),
                  },
                }),
              );
            } catch (_) {}
          })());
        }
        return res;
      } catch (err) {
        if (url.pathname.includes('/art/')) {
          const fallbackArt =
            (await cache.match('./art/ch12/s00.jpg', { ignoreSearch: true })) ||
            (await cache.match('./icons/gita-medallion.png', { ignoreSearch: true }));
          if (fallbackArt) return fallbackArt;
        }
        throw err;
      }
    }

    // CSS & JS bundles are pinned to CACHE_NAME per build -> instant 0ms cache-first alignment offline & online
    if (isStaticBundleAsset(url.pathname) && cached) {
      return cached;
    }

    // HTML pages use Network-First with fast 1.5s fallback to cache when offline (no timeout when uncached)
    const ctrl = cached && typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 1500) : 0;
    try {
      const opts = { cache: 'no-cache' };
      if (ctrl) opts.signal = ctrl.signal;
      const res = await fetch(req, opts);
      if (timer) clearTimeout(timer);
      if (res && res.status === 200 && res.type === 'basic') {
        const cacheTarget = url.pathname.endsWith('/') ? './index.html' : req;
        const cloned = res.clone();
        event.waitUntil((async () => {
          try {
            const buf = await cloned.arrayBuffer();
            const ct = cloned.headers.get('Content-Type') || 'application/octet-stream';
            await cache.put(cacheTarget, new Response(buf, { status: 200, headers: { 'Content-Type': ct } }));
          } catch (_) {}
        })());
      }
      return res;
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (cached) return cached;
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
