const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'lib.js', 'mail.js', 'config.js', 'intro.js', 'share.js', 'manifest.webmanifest', 'icon-pin-192.png', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl-worker.js', 'vendor/maplibre-gl.css', 'vendor/jost-latin.woff2', 'vendor/jost-latin-ext.woff2', 'data/countries.json', 'data/de/notable.json', 'data/fr/notable.json', 'data/ch/notable.json', 'data/at/notable.json', 'data/es/notable.json', 'data/de/known.json', 'data/fr/known.json', 'data/ch/known.json', 'data/at/known.json', 'data/es/known.json'];

// All or nothing: after a dropped connection the old version stays whole, instead of old and new files being mixed.
async function refresh() {
  const cache = await caches.open('app'), code = SHELL.filter(u => /^[a-z]+\.(html|css|js)$/.test(u)); // every real update changes one of these
  const read = () => Promise.all(code.map(async u => (await cache.match(u))?.text()));
  const before = await read();
  await cache.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })));
  const after = await read();
  if (before.some(Boolean) && before.some((text, i) => text !== after[i])) for (const page of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) page.postMessage('new version');
}
const own = new Set(SHELL.map(u => new URL(u, location).href));

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(refresh());
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function store(name, request, response, max) {
  if (!response.ok) return;
  const cache = await caches.open(name);
  await cache.put(request, response);
  if (max) for (const old of (await cache.keys()).slice(0, -max)) await cache.delete(old);
}

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;

  if (url.origin === location.origin) {
    // shortcut: opens from cache and updates in the background, so a new release shows on the second open; add versioned files if releases become frequent
    if (request.mode === 'navigate') e.waitUntil(new Promise(r => setTimeout(r, 3000)).then(refresh).catch(() => {})); // the map goes first
    if (own.has(url.origin + url.pathname)) { e.respondWith(caches.match(url.origin + url.pathname, { cacheName: 'app' }).then(hit => hit ?? fetch(request))); return; }
    const fresh = fetch(request, request.mode === 'navigate' ? {} : { cache: 'no-cache' }).then(r => { const copy = r.clone(); return store('app', request, copy).then(() => r); });
    e.respondWith(caches.match(request, { ignoreSearch: true }).then(hit => hit ?? fresh));
    e.waitUntil(fresh.catch(() => {}));
    return;
  }
  const details = /(^|\.)(wikipedia|wikimedia)\.org$/.test(url.hostname) || url.hostname === 'nominatim.openstreetmap.org', route = url.hostname === 'overpass-api.de';
  const mapFile = url.hostname === 'tiles.openfreemap.org' && !/\.(pbf|png)$/.test(url.pathname) || /\/(fonts|sprites)\//.test(url.pathname);
  if (details || route) {
    e.respondWith(caches.match(request).then(async hit => {
      if (hit) return hit;
      const r = await fetch(request);
      e.waitUntil(store(route ? 'routes' : 'details', request, r.clone(), route ? 30 : 400));
      return r;
    }));
  } else if (/\/(styles|fonts|sprites)\//.test(url.pathname) && mapFile) {
    const fresh = fetch(request).then(r => { const copy = r.clone(); return store('map', request, copy).then(() => r); });
    e.respondWith(caches.match(request).then(hit => hit ?? fresh));
    e.waitUntil(fresh.catch(() => {}));
  } else if (mapFile) { // this lists the current map tiles, so an old copy is only for offline
    e.respondWith(fetch(request).then(r => { e.waitUntil(store('map', request, r.clone())); return r; })
      .catch(async err => { const hit = await caches.match(request); if (hit) return hit; throw err; }));
  }
});

// A push message carries no text: server/notify.js only says that there is something.
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Wishpost', { body: 'A new postcard is in your mailbox', icon: 'icon-pin-192.png', tag: 'postcard' })));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(([open]) => open ? open.focus().then(c => c.navigate('./#mail')) : self.clients.openWindow('./#mail')));
});
