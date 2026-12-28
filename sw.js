const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'lib.js', 'manifest.webmanifest', 'icon-castle-192.png', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl-worker.js', 'vendor/maplibre-gl.css', 'vendor/jost-latin.woff2', 'vendor/jost-latin-ext.woff2', 'data/countries.json', 'data/de/notable.json', 'data/fr/notable.json', 'data/ch/notable.json', 'data/at/notable.json', 'data/es/notable.json', 'data/de/known.json', 'data/fr/known.json', 'data/ch/known.json', 'data/at/known.json', 'data/es/known.json'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open('app').then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))));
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
