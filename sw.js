// Da aplikacija na iPadu dela tudi brez interneta: najprej splet (nova različica), sicer shranjena kopija.
const CACHE = 'klavir';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png',
  ...['app', 'audio', 'dom', 'exercises', 'keyboard', 'lesson', 'lessons', 'music', 'pitch', 'player', 'songs', 'staff', 'store'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { method, url } = e.request;
  if (method !== 'GET' || !url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (r.ok) await cache.put(url, r.clone());
      return r;
    } catch { return (await cache.match(url, { ignoreSearch: true })) || Response.error(); }
  })());
});
