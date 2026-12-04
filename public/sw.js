/* Vite replaces these defaults with a content-hashed, complete offline shell. */
const RELEASE = 'source-shell';
const PRECACHE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const PREFIX = 'jd-radar:' + self.registration.scope + ':';
const CACHE = PREFIX + RELEASE;
const absolute = path => new URL(path, self.registration.scope).href;
const files = new Set(PRECACHE.map(absolute));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.map(path => new Request(absolute(path), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const url = new URL(req.url);
  url.search = ''; url.hash = '';
  if (req.mode !== 'navigate' && !files.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(req.mode === 'navigate' ? absolute('./index.html') : url.href) || fetch(req);
  })());
});
