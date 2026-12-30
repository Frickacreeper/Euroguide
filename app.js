import { Map as MapView, Marker, NavigationControl, LngLatBounds, setWorkerUrl } from './vendor/maplibre-gl.js';
import { inArea, simplify, distanceKm, formatKm, fold, foldQuery, safeUrl, parseBackup, formatTime, tripSteps, visitTotals, cleanPlace, friendCode } from './lib.js';
import * as post from './mail.js';

setWorkerUrl(new URL('vendor/maplibre-gl-worker.js', location.href).href);

const CATS = {
  castle: ['Castles', 'Castle / Palace', '#6a3fb5', '<path d="M2.500 21V4H5v2.500h1.500V4H9v2.500h1V9h4V6.500h1V4h2.500v2.500H19V4h2.500v17H14.500v-4a2.500 2.500 0 0 0-5 0v4z"/>'],
  museum: ['Museums', 'Museum', '#c33a55', '<path d="M12 2.500 3 7.500v2h18v-2zM5 11h2.500v6H5zM10.750 11h2.500v6h-2.500zM16.500 11H19v6h-2.500zM3 18.500h18V21H3z"/>'],
  church: ['Churches', 'Cathedral / Church', '#2a5fc0', '<path d="M11 1.500h2v2h2v2h-2v2.500l4 3.500v2l4 2.500V21h-7v-3.500a2 2 0 0 0-4 0V21H3v-5l4-2.500v-2L11 8V5.500H9v-2h2z"/>'],
  lake: ['Lakes', 'Lake', '#14808c', '<path d="M3 7c3-3 6 3 9 0s6 3 9 0M3 12.500c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'],
  viewpoint: ['Viewpoints', 'Viewpoint', '#b45f06', '<path d="M1.500 20 9 7.500l4.500 7 2-2.500 7 8zM17.500 4a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z"/>'],
  landmark: ['Landmarks', 'Landmark', '#7a5a3e', '<path d="M7 2.500h10V5H7zM3 6h18v3H3zM4 10.500h2.800V20H4zM10.600 10.500h2.800V20h-2.800zM17.200 10.500H20V20h-2.800zM2.500 20.500h19V22h-19z"/>'],
  trail: ['Trails', 'Hiking trail', '#2c7a3c', '<circle cx="13" cy="3.600" r="2.100"/><path d="M11.800 8.300 10.300 14l3.500 3 1 5M10.200 14.500 7.500 22M12.200 8.500l2.500 3.500h3M18.500 10v12" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.800 7.200 6.500 7l-1.300 5.500 2.800.6z"/>'],
};
const ICONS = {
  star: '<path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9z"/>',
  starEmpty: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900-4.300-4.100 5.900-.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  check: '<path d="m4 12.500 5.500 5.500L20 7" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  go: '<path d="m12 2 8 19-8-4-8 4z"/>',
  back: '<path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  pin: '<path d="M12 2.500c4 0 7 3 7 6.800 0 4.700-7 12.200-7 12.200S5 14 5 9.300c0-3.800 3-6.800 7-6.800z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9.500" r="2.300"/>',
  search: '<path d="M10.500 3.500a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM15.800 15.800 21 21" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  pencil: '<path d="m4 20 1-4.500L16.500 4 20 7.500 8.500 19zM14 6.500 17.500 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  length: '<path d="M4 18c3-9 5 2 8-6s4-1 6-5M14.500 6.500 18.500 6l.5 4" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  level: '<path d="M4 14h3.500v7H4zM10.200 9h3.500v12h-3.500zM16.500 4H20v17h-3.500z"/>',
  warn: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4.500v5.500m0 2.800v.4" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  globe: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18z" fill="none" stroke="currentColor" stroke-width="1.800"/>',
  up: '<path d="M12 15V3.500M7.500 7.500 12 3l4.500 4.500M4 13v7h16v-7" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  down: '<path d="M12 3v11.500M7.500 10.500 12 15l4.500-4.500M4 13v7h16v-7" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  expand: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="m5 5 14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>',
  offline: '<path d="M3 3l18 18M8.500 15.500a5 5 0 0 1 7 0M5 12a10 10 0 0 1 5-2.700M14.500 9.500A10 10 0 0 1 19 12M2 8.500A15 15 0 0 1 7 5.500M11 4.600a15 15 0 0 1 11 3.900" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="19" r="1.500"/>',
  noPin: '<path d="M12 2.500c4 0 7 3 7 6.800 0 4.700-7 12.200-7 12.200S5 14 5 9.300c0-3.800 3-6.800 7-6.800zM3 3l18 18" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><circle cx="12" cy="9.500" r="2.300"/>',
  clock: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3.500 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  link: '<path d="M10 14 20 4m-6 0h6v6M18 14v6H4V6h6" fill="none" stroke="currentColor" stroke-width="2"/>',
  area: '<path d="M12 2.500 20.500 8 18 20 7 21.500 3 11z" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-dasharray="4 2.500"/>',
  camera: '<path d="M3 7.500h4l2-3h6l2 3h4v12H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.600" fill="none" stroke="currentColor" stroke-width="2"/>',
  mail: '<path d="M3 5.500h18v13H3zM3 6l9 7 9-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  send: '<path d="M2.500 11 21.500 3l-6 18-4-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  people: '<circle cx="8.500" cy="8" r="3.500"/><path d="M2 20c0-4.500 3-7 6.500-7s6.500 2.500 6.500 7zM15.500 4.800a3.400 3.400 0 0 1 0 6.400M17 13.300c3 .7 5 3 5 6.700h-4"/>',
  scan: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M4 12h16" fill="none" stroke="currentColor" stroke-width="2.200"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};
const DIFFICULTY = {
  strolling: 'Easy walk', hiking: 'Easy (T1)', mountain_hiking: 'Moderate (T2)', demanding_mountain_hiking: 'Demanding (T3)',
  alpine_hiking: 'Alpine (T4)', demanding_alpine_hiking: 'Difficult alpine (T5)', difficult_alpine_hiking: 'Very difficult alpine (T6)',
};
const SCENE = '<svg class="scene" viewBox="0 0 200 80" aria-hidden="true"><path d="M5 72 48 34l22 18 30-32 38 34 14-10 43 28z" fill="#8fb9cf" opacity=".6"/><path d="M62 72 100 38l40 34z" fill="#5f8fb0" opacity=".7"/><path d="m148 14-13 22h7l-9 16h12v20h6V52h12l-9-16h7zM172 34l-8 14h5l-6 11h7v13h4V59h7l-6-11h5z" fill="#2c5b9c"/></svg>';
// Folders in data/, made by scripts/fetch-data.js. To add a country: here, in sw.js, and in the wording.
const COUNTRIES = { de: 'Germany', fr: 'France', ch: 'Switzerland', at: 'Austria', es: 'Spain' };
const START_VIEW = [[-9.4, 35.9], [17.2, 55.1]];
const PAGE = 50;

const $ = id => document.getElementById(id);
const svg = inner => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${inner}</svg>`;
  return t.content.firstChild;
};
// Place names and descriptions come from public data, so everything goes in as text, never as HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'color') el.style.setProperty('--c', v);
    else if (v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter(c => c || c === 0));
  return el;
}
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 5000);
}

// ---------- State ----------
const places = new Map();
const active = new Set();
// Like the names in mail.js, this one is from when the app was called Euro-Guide. Changing them would lose what people saved.
const COUNTRY_STORE = 'euro-guide-countries';
const chosen = new Set((localStorage.getItem(COUNTRY_STORE) ?? '').split(' ').filter(c => COUNTRIES[c])); // empty means all countries
let outlines = { type: 'FeatureCollection', features: [] };
let showAll = false, knownLoaded, dataReady = false;
let origin = null; // { lat, lon, kind: 'me' | 'point' }; null means the map centre
let limit = PAGE, searchKind = 'all', offlineClosed = false, locationDenied = false, shownPlace = null;

// The app was first called Travel Map. Keep this key and the backup marker, or saved places and old backups are lost.
const STORE = 'travel-map-saved';
function readSaved() {
  const raw = localStorage.getItem(STORE);
  if (!raw) return {};
  try { return parseBackup(raw, Object.keys(CATS)); } catch {
    localStorage.setItem(`${STORE}-damaged-${Date.now()}`, raw); // never overwrite notes we failed to read
    toast('Saved places could not be read. A copy was kept.');
    return {};
  }
}
const backupText = () => JSON.stringify({ app: 'travel-map', saved }, (k, v) => k === 'key' || k === 'cc' ? undefined : v); // only for searching and filtering
let saved = readSaved();
function writeSaved() {
  try { localStorage.setItem(STORE, backupText()); return true; } catch {
    toast('Could not save: this browser’s storage is full or blocked.');
    return false;
  }
}
window.addEventListener('storage', e => { if (e.key === STORE) { saved = readSaved(); render(); drawPins(); } });

function update(p, change) {
  const before = saved[p.id];
  const next = { place: p, want: false, visited: false, note: '', ...before, ...change };
  if (next.want || next.visited || next.note) saved[p.id] = next; else delete saved[p.id];
  if (!writeSaved()) { if (before) saved[p.id] = before; else delete saved[p.id]; return; }
  if (change.want || change.visited) { navigator.storage?.persist?.(); keepOffline(p); }
  drawPins();
}

// ---------- Data ----------
const loads = {};
function loadCountry(file, cc) {
  const get = () => getJson(`data/${cc}/${file}.json`, 120), only = [cc]; // one list shared by all places of the country
  return loads[file + cc] ??= get().catch(get).then(list => { // one retry, as mobile connections drop
    for (const p of list) {
      if (file !== 'more') notableIds.add(p.id);
      const twin = places.get(p.id);
      if (twin) { if (!twin.cc.includes(cc)) twin.cc = [...twin.cc, cc]; continue; } // cross-border trails are in both countries
      p.cc = only;
      places.set(p.id, p);
    }
  }).catch(e => { delete loads[file + cc]; throw e; });
}
async function load(file, countries = Object.keys(COUNTRIES)) {
  const lists = await Promise.allSettled(countries.map(cc => loadCountry(file, cc)));
  const failed = lists.filter(l => l.status === 'rejected');
  if (failed.length === lists.length) throw failed[0].reason;
  if (failed.length) toast('Some countries could not be loaded. Reopen the app when you’re online.');
}
const loadMore = () => load('more', chosen.size ? [...chosen] : undefined);
const keyOf = p => p.key ??= fold([p.n, p.e, p.we].filter(Boolean).join(' | '));
// Prepares the search text in small steps, so that the first search is quick and nothing freezes meanwhile.
async function prepareSearch() {
  let n = 0;
  for (const p of places.values()) {
    keyOf(p);
    if (++n % 500 === 0) await new Promise(r => setTimeout(r, 4));
  }
}
async function setShowAll(on) {
  if (on) {
    toast('Loading all places…');
    try { await loadMore(); if ($('toast').textContent === 'Loading all places…') toast(''); } catch { toast('Could not load all places. Check your connection.'); render(); return; }
  }
  showAll = on;
  if (on && map.getZoom() < NEAR_ZOOM) toast('Zoom in to see the lesser-known places on the map.');
  refresh();
}
const notableIds = new Set();
const inChosen = p => !chosen.size || p.cc.some(c => chosen.has(c));
const visible = p => inChosen(p) && (showAll || notableIds.has(p.id)) && (!active.size || active.has(p.c));
const findPlace = id => places.get(id) ?? saved[id]?.place;

// ---------- Wikipedia and trail routes ----------
const wikiOf = p => p.we ? ['en', p.we] : p.wd ? ['de', p.wd] : p.wf ? ['fr', p.wf] : p.wi ? ['it', p.wi] : p.ws ? ['es', p.ws] : p.wc ? ['ca', p.wc] : null;
const summaryUrl = ([lang, title]) => `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
const routeUrl = p => `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(`[out:json][timeout:60];rel(${p.id.slice(1)});>>->.m;way.m;out geom qt;`)}`;
const bundledRoute = p => `data/routes/${p.id}.json`;
async function getRoute(p) {
  try { return await getJson(bundledRoute(p)); } catch { /* a minor trail: ask the live service */ }
  const { elements, remark } = await getJson(routeUrl(p));
  const lines = elements.filter(e => e.geometry).map(e => e.geometry.filter(Boolean).map(g => [g.lon, g.lat])).filter(l => l.length > 1);
  if (remark || !lines.length) throw new Error(remark ?? 'empty route');
  return lines;
}
async function getJson(url, seconds = 20) {
  const res = await fetch(url, { signal: AbortSignal.timeout(seconds * 1000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// Saved places keep their description, photo and route in a cache that is never trimmed.
async function keepOffline(p) {
  if (!('caches' in window)) return;
  const cache = await caches.open('saved-places');
  const keep = async url => { if (!await cache.match(url)) await cache.add(new Request(url, { mode: 'cors' })); };
  try {
    const w = wikiOf(p);
    if (w) {
      await keep(summaryUrl(w));
      const s = await (await cache.match(summaryUrl(w))).json();
      if (s.thumbnail) await keep(heroPhoto(s));
    }
    if (p.c === 'trail') await keep(bundledRoute(p)).catch(() => keep(routeUrl(p)));
  } catch { /* offline or busy service: the place itself is saved, details load next time it is opened */ }
}

// ---------- Towns, cities, states and countries ----------
const areas = new Map(); // 'R62428' -> { id, name, detail, geo, box }
let area = null;
// Asked only when the user taps or presses Enter: the free service forbids search-as-you-type.
async function fetchAreas(path, params) {
  const q = new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', polygon_geojson: 1, polygon_threshold: 0.0005, ...params });
  const found = await getJson(`https://nominatim.openstreetmap.org/${path}?${q}`, 40); // whole countries can take a while
  return found.filter(x => /^(boundary|place)$/.test(x.category)).map(x => {
    const [south, north, west, east] = x.boundingbox.map(Number);
    const width = distanceKm({ lat: south, lon: west }, { lat: north, lon: east });
    // About 15 m for a city, 450 m for a big country. Islands too small to draw at that scale are dropped.
    const thin = rings => rings.map(ring => simplify(ring, width / 2)).filter(ring => ring.length > 3);
    const geo = x.geojson?.type === 'Polygon' ? { type: 'Polygon', coordinates: thin(x.geojson.coordinates) }
      : x.geojson?.type === 'MultiPolygon' ? { type: 'MultiPolygon', coordinates: x.geojson.coordinates.map(thin).filter(p => p.length) } : null;
    const a = { id: x.osm_type[0].toUpperCase() + x.osm_id, name: x.name, detail: x.display_name, geo, box: [[west, south], [east, north]], lat: +x.lat, lon: +x.lon };
    areas.set(a.id, a);
    return a;
  });
}
async function findAreas(text) {
  const spot = h('div', { class: 'skeleton' });
  show('Finding area…', spot);
  setSize('half');
  const same = () => $('search').value === text && !location.hash;
  let found;
  try { found = await fetchAreas('search', { q: text.trim(), limit: 8, layer: 'address', viewbox: '-9.4,55.1,17.2,35.9' }); } catch {
    if (same()) show('Area search', h('div', { class: 'banner' }, navigator.onLine ? 'The area search is not responding.' : 'Finding a new area needs internet.', h('button', { class: 'btn', type: 'button', onclick: () => findAreas(text) }, 'Try again')));
    return;
  }
  if (!same()) return;
  if (found.length === 1) { openArea(found[0]); return; }
  if (!found.length) { toast(`No town, city or country called “${text.trim()}”.`); limit = PAGE; render(); return; }
  show('Which one?', backToResults(),
    h('ul', { class: 'rows' }, found.map(a => h('li', { class: 'card', color: '#2c5b9c' },
      h('button', { class: 'open', type: 'button', onclick: () => openArea(a) }, h('span', { class: 'thumb' }, svg(ICONS.area)), h('span', {}, h('b', {}, a.name), h('span', { class: 'sub' }, a.detail)))))));
}
const backToResults = () => h('button', { class: 'btn', style: 'margin-bottom:10px', type: 'button', onclick: () => render() }, svg(ICONS.back), 'Back to results');
function openArea(a) {
  $('search').blur();
  if (a.geo) { location.hash = `area/${a.id}`; return; }
  toast(`No border is mapped for ${a.name}. Showing what is nearby.`);
  $('search').value = '';
  setOrigin({ lat: a.lat, lon: a.lon, kind: 'point' });
  map.easeTo({ center: [a.lon, a.lat], zoom: 11, offset: centreOffset() });
}
function drawArea() {
  if (mapReady) map.getSource('area').setData(area ? { type: 'Feature', properties: {}, geometry: area.geo } : collection([]));
}
function renderArea() {
  if (area.checked !== places.size) { // the border test is slow for a whole country, so do it once
    const [[west, south], [east, north]] = area.box;
    area.places = [...places.values()].filter(p => p.lat >= south && p.lat <= north && p.lon >= west && p.lon <= east && inArea(area.geo, p))
      .sort((a, b) => (b.r ?? 0) - (a.r ?? 0)); // best known first
    area.checked = places.size;
  }
  const inside = area.places.filter(visible);
  const list = inside.slice(0, limit);
  show(`${area.name}: ${inside.length.toLocaleString('en')} place${inside.length === 1 ? '' : 's'}`,
    h('div', { class: 'row-head' }, scope(), showAllSwitch()),
    h('button', { class: 'btn', style: 'margin-bottom:10px', type: 'button', onclick: () => { $('search').value = ''; location.hash = ''; } }, 'Clear area'),
    h('p', { class: 'sub where' }, `${area.detail} · best known first`),
    list.length ? h('ul', { class: 'list' }, list.map(p => card(p, origin?.kind === 'me' ? origin : null)))
      : emptyState('No places here', 'Wishpost covers Germany, France, Switzerland, Austria and Spain so far. Inside them, try Show all or other categories.'),
    moreButton(inside.length),
    chosen.size > 0 && h('p', { class: 'sub' }, `Only places in ${chosenNames().join(', ')} are shown.`), allCountries());
  loadThumbs(list);
}

const thumbs = new Map();
let thumbRun;
async function loadThumbs(list) {
  const run = thumbRun = {};
  await new Promise(r => setTimeout(r, 250)); // while the map is being dragged only the last list needs photos
  if (run !== thumbRun) return;
  await Promise.all(['en', 'de', 'fr', 'it', 'es', 'ca'].map(async lang => {
    const want = list.filter(p => wikiOf(p)?.[0] === lang && !thumbs.has(p.id));
    for (let i = 0; i < want.length; i += 50) {
      const batch = want.slice(i, i + 50);
      const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: 250, pilimit: 50, titles: batch.map(p => wikiOf(p)[1]).join('|') });
      try {
        const { query } = await getJson(`https://${lang}.wikipedia.org/w/api.php?${q}`);
        const src = new Map(query.pages.map(x => [x.title, x.thumbnail?.source]));
        for (const p of batch) if (!thumbs.has(p.id)) thumbs.set(p.id, src.get(wikiOf(p)[1]));
      } catch { return; }
    }
  }));
  for (const el of document.querySelectorAll('.thumb[data-id]')) {
    const src = thumbs.get(el.dataset.id);
    if (src && !el.querySelector('img')) el.append(photo(src));
    if (el.querySelector('img')) el.querySelector('svg')?.remove();
  }
}
// Wikipedia's standard picture is small; ask for a sharper one when the original is big enough.
function heroPhoto(s) {
  const width = isWide() ? 960 : 500;
  return s.originalimage?.width > width ? s.thumbnail.source.replace(/\/\d+px-/, `/${width}px-`) : s.thumbnail.source;
}
function photo(src) {
  return h('img', { src, alt: '', loading: 'lazy', crossorigin: 'anonymous', onerror: e => e.target.remove() });
}

// ---------- Panel ----------
const panel = $('panel'), content = $('content');
const isWide = () => matchMedia('(min-width: 900px)').matches;
function setSize(size) {
  const opening = panel.dataset.size === 'peek' && size !== 'peek';
  panel.dataset.size = size;
  $('handle').setAttribute('aria-expanded', size !== 'peek');
  if (opening && document.body.dataset.view === 'map' && !location.hash) render();
}
let drag;
$('handle').addEventListener('pointerdown', e => {
  if (isWide()) return;
  drag = { y: e.clientY, h: panel.offsetHeight, moved: false };
  $('handle').setPointerCapture(e.pointerId);
});
$('handle').addEventListener('pointermove', e => {
  if (!drag || Math.abs(e.clientY - drag.y) < 6 && !drag.moved) return;
  if (!drag.moved) { drag.moved = true; if (panel.dataset.size === 'peek') render(); }
  panel.classList.add('dragging');
  panel.style.setProperty('--h', `${Math.max(56, Math.min(innerHeight - 72, drag.h + drag.y - e.clientY))}px`);
});
const endDrag = () => {
  if (!drag) return;
  panel.classList.remove('dragging');
  if (drag.moved) {
    const share = panel.offsetHeight / innerHeight;
    panel.style.removeProperty('--h');
    setSize(share < 0.25 ? 'peek' : share < 0.7 ? 'half' : 'full');
  }
  setTimeout(() => { drag = null; }); // after the click that follows a drag
};
$('handle').addEventListener('pointerup', endDrag);
$('handle').addEventListener('pointercancel', endDrag);
$('handle').addEventListener('click', () => {
  if (isWide() || drag?.moved) return;
  setSize({ peek: 'half', half: 'full', full: 'peek' }[panel.dataset.size]);
});

const line = (icon, text, cls = 'sub') => h('span', { class: cls }, svg(icon), h('span', {}, text));
const distance = text => { const [n, unit] = text.split(' '); return h('span', { class: 'den' }, n, ' ', h('small', {}, unit)); };
// The round postmark on a visited place: its town along the top and the date in the middle.
let marks = 0;
function postmark({ on, town = 'Wishpost' }) {
  const id = `arc${marks++}`, [year, month, day] = on?.split('-') ?? [];
  const date = on ? `${+day} ${new Date(on).toLocaleString('en', { month: 'short', timeZone: 'UTC' })}` : 'Visited';
  const el = document.createElement('template');
  el.innerHTML = `<svg class="mark" viewBox="0 0 128 104" role="img"><circle class="ink" cx="50" cy="52" r="40"/><g fill="none" stroke="currentColor" stroke-width="2.200"><circle cx="50" cy="52" r="38"/><circle cx="50" cy="52" r="25"/><path d="M90 34q10-6 19 0t19 0M90 46q10-6 19 0t19 0M90 58q10-6 19 0t19 0M90 70q10-6 19 0t19 0"/></g><path id="${id}" d="M22 52a28 28 0 0 1 56 0" fill="none"/><g fill="currentColor" text-anchor="middle" font-weight="700"><text font-size="${Math.min(10.5, 124 / town.length).toFixed(1)}"><textPath href="#${id}" startOffset="50%"></textPath></text><text x="50" y="${on ? 50 : 56}" font-size="11"></text><text x="50" y="62" font-size="11"></text></g></svg>`;
  const mark = el.content.firstChild, texts = mark.querySelectorAll('textPath, g > text:not(:first-child)');
  [town.toUpperCase(), date, year ?? ''].forEach((t, i) => { texts[i].textContent = t; });
  mark.setAttribute('aria-label', ['Visited', town !== 'Wishpost' && town, on && `${date} ${year}`].filter(Boolean).join(', '));
  return mark;
}
function card(p, from, note) {
  const [, label, color, icon] = CATS[p.c], s = saved[p.id];
  const trail = p.c === 'trail' && [p.d && `${p.d} km`, p.s && (DIFFICULTY[p.s] ?? p.s)].filter(Boolean).join(' · ');
  const star = h('button', { class: 'star', type: 'button', 'aria-pressed': String(!!s?.want), 'aria-label': `Save ${p.n}`, onclick: () => {
    update(p, { want: !saved[p.id]?.want });
    const on = !!saved[p.id]?.want;
    star.setAttribute('aria-pressed', on);
    star.replaceChildren(svg(on ? ICONS.star : ICONS.starEmpty));
  } }, svg(s?.want ? ICONS.star : ICONS.starEmpty));
  return h('li', { class: 'card', color },
    h('button', { class: 'open', type: 'button', onclick: () => { location.hash = `place/${p.id}`; } },
      h('span', { class: 'stamp' },
        h('span', { class: 'thumb', 'data-id': p.id }, svg(icon), thumbs.get(p.id) && photo(thumbs.get(p.id))),
        from && distance(formatKm(distanceKm(from, p))),
        h('span', { class: 'cap' }, h('b', { lang: p.e || !p.cc ? undefined : { fr: 'fr', es: 'es' }[[...p.cc][0]] ?? 'de' }, p.e ?? p.n), /* the language lets long names hyphenate */ line(icon, trail || label, 'cat'))),
      s?.visited && postmark(s),
      note && line(ICONS.pencil, note, 'sub note')),
    star);
}
const emptyState = (title, text, ...more) => {
  const el = h('div', { class: 'empty' }, h('b', {}, title), h('p', {}, text), ...more);
  el.insertAdjacentHTML('afterbegin', SCENE);
  return el;
};
function show(title, ...nodes) {
  $('handle-text').textContent = title;
  content.replaceChildren(...nodes.flat().filter(Boolean));
}
const moreButton = total => total > limit && h('button', { class: 'btn', style: 'width:100%;margin-top:10px', type: 'button', onclick: () => { limit += PAGE; render(); } }, 'Show more');

const showAllSwitch = () => h('label', { class: 'switch' }, 'Show all', h('input', { type: 'checkbox', role: 'switch', checked: showAll, onchange: e => setShowAll(e.target.checked) }));
const scope = () => h('span', {}, showAll ? 'All places, including long treks' : 'Notable places and day hikes');

// ---------- Countries ----------
const chosenNames = () => [...chosen].map(c => COUNTRIES[c]);
const allCountries = () => chosen.size > 0 && h('button', { class: 'btn', style: 'width:100%;margin-top:10px', type: 'button', onclick: () => { chooseCountries([]); render(); } }, 'Show all countries');
function chooseCountries(list) {
  chosen.clear();
  for (const c of list) chosen.add(c);
  try { localStorage.setItem(COUNTRY_STORE, [...chosen].join(' ')); } catch { /* the choice just is not remembered */ }
  limit = PAGE;
  drawChips(); drawPins(); drawFade(); fitCountries();
  // A newly picked country may not have its lesser-known places yet.
  if (showAll) loadMore().then(() => { drawPins(); if (location.hash !== '#countries') render(); }, () => toast('Could not load all places. Check your connection.'));
}
function fitCountries() {
  const box = new LngLatBounds();
  for (const f of outlines.features) if (chosen.has(f.properties.cc)) for (const c of f.geometry.coordinates.flat(2)) box.extend(c);
  map.fitBounds(box.isEmpty() ? START_VIEW : box, { padding: padding() });
}
function renderCountries() {
  const counts = {};
  for (const id of notableIds) for (const c of places.get(id).cc) counts[c] = (counts[c] ?? 0) + 1;
  const all = h('button', { class: 'btn', type: 'button', disabled: !chosen.size, onclick: () => { chooseCountries([]); renderCountries(); } }, 'All countries');
  show('Countries',
    h('p', { class: 'sub' }, 'Tick the countries you want to see. With none ticked, all are shown.'),
    h('div', { class: 'facts countries' }, Object.entries(COUNTRIES).sort((a, b) => a[1].localeCompare(b[1])).map(([c, name]) => h('label', {},
      h('input', { type: 'checkbox', checked: chosen.has(c), onchange: e => {
        chooseCountries(e.target.checked ? [...chosen, c] : [...chosen].filter(x => x !== c));
        all.disabled = !chosen.size;
      } }), h('b', {}, name), h('span', { class: 'sub' }, `${(counts[c] ?? 0).toLocaleString('en')} places`)))),
    h('div', { class: 'actions' }, all, h('button', { class: 'btn saved', type: 'button', onclick: () => back('') }, 'Done')));
}

function renderNearby() {
  const c = map.getCenter();
  const from = origin ?? { lat: c.lat, lon: c.lng };
  const near = [];
  for (const p of places.values()) if (Math.abs(p.lat - from.lat) < .23 && visible(p)) { const d = distanceKm(from, p); if (d <= 25) near.push([d, p]); } // .23° is just over 25 km
  const title = `${near.length.toLocaleString('en')} place${near.length === 1 ? '' : 's'} nearby`;
  if (!isWide() && panel.dataset.size === 'peek' && !drag?.moved) { show(title); return; } // the list is made when the panel opens
  near.sort((a, b) => a[0] - b[0]);
  const list = near.slice(0, limit).map(x => x[1]);
  const where = !origin ? 'the map centre' : origin.kind === 'me' ? 'you' : 'your chosen point';
  show(title,
    h('div', { class: 'row-head' }, scope(), showAllSwitch()),
    h('p', { class: 'sub where' }, `Within 25 km of ${where}`),
    origin && h('button', { class: 'btn', style: 'margin-bottom:10px', type: 'button', onclick: () => setOrigin(null) }, 'Use map centre instead'),
    list.length ? h('ul', { class: 'list' }, list.map(p => card(p, from)))
      : emptyState('Nothing here yet', 'Move the map, choose other categories, or turn on Show all.', allCountries()),
    moreButton(near.length));
  loadThumbs(list);
}

function renderSearch(text) {
  const queries = foldQuery(text).filter(Boolean);
  const hits = [];
  for (const p of places.values()) {
    if (!showAll && !notableIds.has(p.id) || !inChosen(p)) continue;
    const at = Math.max(0, ...queries.map(q => keyOf(p).startsWith(q) ? 2 : p.key.includes(q) ? 1 : 0));
    if (at) hits.push([at * 40 + (p.r ?? 0), p]);
  }
  hits.sort((a, b) => b[0] - a[0]);
  const trails = hits.filter(x => x[1].c === 'trail'), sights = hits.filter(x => x[1].c !== 'trail');
  const shown = { all: hits, sights, trails }[searchKind];
  const kind = (id, label, n) => h('button', { class: 'pill', type: 'button', 'aria-pressed': String(searchKind === id), onclick: () => { searchKind = id; limit = PAGE; render(); } }, `${label} (${n.toLocaleString('en')})`);
  const list = shown.slice(0, limit).map(x => x[1]);
  const all = !showAll && h('button', { class: 'btn', style: 'width:100%;margin-top:10px', type: 'button', onclick: () => setShowAll(true) }, 'Also search long treks and lesser-known places');
  show(`${shown.length.toLocaleString('en')} result${shown.length === 1 ? '' : 's'}`,
    h('div', { class: 'pills' }, kind('all', 'All', hits.length), kind('sights', 'Places', sights.length), kind('trails', 'Trails', trails.length)),
    h('button', { class: 'btn area-find', type: 'button', onclick: () => findAreas(text) }, svg(ICONS.area), h('span', {}, `Show “${text.trim()}” as a town, city or country`)),
    list.length ? h('ul', { class: 'list' }, list.map(p => card(p, origin)))
      : emptyState('No results found', `Nothing matches “${text.trim()}”. Try another spelling, the local name, or a town.`),
    moreButton(shown.length), all, allCountries());
  loadThumbs(list);
}

const countryOf = p => {
  const [cc] = places.get(p.id)?.cc ?? [outlines.features.find(f => inArea(f.geometry, p))?.properties.cc];
  return COUNTRIES[cc] ?? 'Elsewhere';
};
function renderSaved() {
  const all = Object.values(saved).filter(s => s.want || s.visited).sort((a, b) => a.visited - b.visited), album = {};
  for (const s of all) (album[countryOf(s.place)] ??= []).push(s);
  show('Saved places',
    h('div', { class: 'title-row' }, h('h1', {}, 'Your album'),
      h('button', { class: 'round', type: 'button', 'aria-label': 'Export backup', title: 'Export backup', onclick: exportBackup }, svg(ICONS.up)),
      h('button', { class: 'round', type: 'button', 'aria-label': 'Import backup', title: 'Import backup', onclick: () => $('import-file').click() }, svg(ICONS.down))),
    all.some(s => s.visited) && h('a', { class: 'btn year-link', href: '#year' }, 'Your year in stamps'),
    all.length ? Object.entries(album).sort((a, b) => a[0].localeCompare(b[0])).map(([country, list]) => h('section', {},
      h('div', { class: 'album' }, h('h2', {}, country), h('span', { class: 'sub' }, `${list.filter(s => s.visited).length} of ${list.length} postmarked`)),
      h('ul', { class: 'list' }, list.map(s => card(s.place, null, s.note)))))
      : emptyState('Your album is empty', 'Save places you want to see. When you’ve been there, each one gets a postmark.'),
    h('button', { class: 'btn text wide', type: 'button', onclick: showIntro }, 'How it works'));
  loadThumbs(all.map(s => s.place));
}
// ---------- Your year in stamps ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const inAlbum = () => /^#(saved|year)/.test(location.hash);
const visitedIn = when => Object.values(saved).filter(s => s.visited && s.on?.startsWith(when)).sort((a, b) => a.on.localeCompare(b.on));
// The address is #year, #year/2027 or #year/2027-03. Without a year it is the latest one with a dated visit.
function chosenTime() {
  const [, year, month] = /^#year(?:\/(\d{4})(?:-(0[1-9]|1[0-2]))?)?$/.exec(location.hash) ?? [];
  return { year: year ?? visitedIn('').at(-1)?.on.slice(0, 4) ?? today().slice(0, 4), month };
}
function openTime(when) {
  history.replaceState(null, '', `#year/${when}`); // one step in the history, however many months are looked at
  visits[visits.length - 1] = cameFrom = location.hash;
  render(); drawPins();
  content.querySelector(`[data-when="${when}"]`)?.focus({ preventScroll: true });
}
// A small map of the countries in the app: visited ones are filled in, and every visit is a dot. It spans 10° W to 18° E and 35° to 55° N, in Mercator.
const xy = (lon, lat) => [(lon + 10) * 10, 672 - Math.log(Math.tan((lat + 90) * Math.PI / 360)) * 1800 / Math.PI].map(n => n.toFixed(1));
let shapes;
function stampMap(list, countries) {
  if (!outlines.features.length) return;
  shapes ??= outlines.features.filter(f => f.properties.cc !== 'ru').map(f => [COUNTRIES[f.properties.cc], f.geometry.coordinates.map(([ring]) => `M${ring.map(c => xy(...c)).join('L')}z`).join('')]);
  const el = document.createElement('template');
  el.innerHTML = `<svg class="year-map" viewBox="0 0 280 295" role="img">${shapes.map(([name, d]) => `<path d="${d}"${countries.has(name) ? ' class="on"' : ''}/>`).join('')}${list.map(s => { const [x, y] = xy(s.place.lon, s.place.lat); return `<circle cx="${x}" cy="${y}" r="3.500"/>`; }).join('')}</svg>`;
  const map = el.content.firstChild;
  map.setAttribute('aria-label', countries.size ? `Map with ${[...countries].join(', ')} filled in` : 'Map with no country filled in yet');
  return map;
}
function renderYear() {
  const { year, month } = chosenTime(), when = month ? `${year}-${month}` : year;
  const all = visitedIn(year), list = visitedIn(when), undated = Object.values(saved).filter(s => s.visited && !s.on).length;
  const years = [...new Set([...visitedIn('').map(s => s.on.slice(0, 4)), today().slice(0, 4), year])].sort();
  const perMonth = MONTHS.map((_, i) => all.filter(s => +s.on.slice(5, 7) === i + 1).length), best = Math.max(...perMonth);
  const countries = new Set(list.map(s => countryOf(s.place)).filter(c => c !== 'Elsewhere')), { km, apart } = visitTotals(list);
  const fact = (number, text) => h('div', {}, h('b', {}, number), h('span', {}, text));
  const name = month ? `${MONTHS[month - 1]} ${year}` : year;
  show(`${name} in stamps`,
    h('div', { class: 'title-row' }, h('button', { class: 'round', type: 'button', 'aria-label': 'Back to album', onclick: () => back('#saved') }, svg(ICONS.back)), h('h1', {}, `${name} in stamps`)),
    years.length > 1 && h('div', { class: 'pills' }, years.map(y => h('button', { class: 'pill', type: 'button', 'data-when': y, 'aria-pressed': String(y === year), onclick: () => openTime(y) }, y))),
    h('div', { class: 'months' }, MONTHS.map((m, i) => {
      const id = `${year}-${String(i + 1).padStart(2, '0')}`, on = id === when, n = perMonth[i];
      // Tapping the open month again goes back to the whole year.
      return h('button', { class: n ? 'month has' : 'month', type: 'button', 'data-when': id, 'aria-pressed': String(on), 'aria-label': `${m}, ${n} visited`, onclick: () => { openTime(on ? year : id); } }, h('span', {}, m.slice(0, 3)), h('b', {}, n || '–'));
    })),
    month && h('button', { class: 'btn', style: 'width:100%;margin-top:10px', type: 'button', onclick: () => openTime(year) }, `Show all of ${year}`),
    list.length > 0 && [
      h('div', { class: 'totals' },
        fact(list.length, list.length === 1 ? 'place visited' : 'places visited'),
        fact(countries.size, countries.size === 1 ? 'country' : 'countries'),
        km > 0 && fact(formatKm(km), 'of trails'),
        apart >= 1 && fact(formatKm(apart), 'between your furthest stamps'),
        !month && best > 0 && fact(MONTHS[perMonth.indexOf(best)], 'busiest month')),
      stampMap(list, countries),
      ...MONTHS.map((m, i) => [m, list.filter(s => +s.on.slice(5, 7) === i + 1)]).filter(([, l]) => l.length).map(([m, l]) => h('section', {},
        h('div', { class: 'album' }, h('h2', {}, m), h('span', { class: 'sub' }, `${l.length} postmarked`)),
        h('ul', { class: 'list' }, l.map(s => card(s.place, null, s.note)))))],
    !list.length && emptyState(`No postmarks in ${name}`, 'Open a place you’ve been to and tap “I’ve been here”. You can set the date yourself.'),
    undated > 0 && h('p', { class: 'sub' }, `${undated} visited ${undated === 1 ? 'place has' : 'places have'} no date yet, so ${undated === 1 ? 'it is' : 'they are'} not counted here. Open ${undated === 1 ? 'it' : 'one'} from the album to set its postmark date.`));
  loadThumbs(list.map(s => s.place));
}
async function exportBackup() {
  let cards;
  try { cards = await post.cardsForBackup(); } catch { toast('Your pictures could not be read, so no backup was made. Close the app and try again.'); return; }
  const file = new File([JSON.stringify({ ...JSON.parse(backupText()), cards, account: post.account ?? undefined })], `wishpost-backup-${today()}.json`, { type: 'application/json' });
  // An app on an iPhone's home screen cannot download files, but it can share them, for example to Files.
  if (navigator.standalone && navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
  download(file);
}
function download(file) {
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
$('import-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let incoming, extra;
  try { const text = await file.text(); incoming = parseBackup(text, Object.keys(CATS)); extra = JSON.parse(text); } catch { toast('That file is not a Wishpost backup.'); return; }
  const before = { ...saved };
  for (const [id, s] of Object.entries(incoming)) {
    const mine = saved[id];
    saved[id] = mine ? { ...mine, want: mine.want || s.want, visited: mine.visited || s.visited, on: mine.on ?? s.on, town: mine.town ?? s.town, note: mine.note || s.note } : s;
  }
  if (!writeSaved()) { saved = before; return; }
  let added = 0;
  try {
    added = await post.importCards(extra.cards, KINDS);
    for (const s of Object.values(saved)) await showOwnPicture(s.place);
    if (post.online && !post.account && extra.account?.secret) { await post.signIn(String(extra.account.secret)); syncMail(); }
  } catch { toast('Your places are back, but not all pictures or your mailbox. Import the file again when you’re online.'); render(); drawPins(); return; }
  toast(`Imported ${Object.keys(incoming).length} places${added ? ` and ${plural(added, 'postcard')}` : ''}. Your existing notes were kept.`);
  render(); drawPins();
});

function renderPlace(p) {
  const [, label, color, icon] = CATS[p.c], trail = p.c === 'trail', w = wikiOf(p);
  const from = origin?.kind === 'me' ? origin : null;
  const away = from && formatKm(distanceKm(from, p));
  const back = h('button', { class: 'back', type: 'button', onclick: closePlace }, svg(ICONS.back), h('span', {}, cameFrom === '#saved' ? 'Back to album' : cameFrom.startsWith('#year') ? 'Back to your year' : cameFrom === '#mail' ? 'Back to mailbox' : 'Back to map'));
  const hero = h('div', { class: 'hero' }, svg(icon)), mark = h('div', { class: 'mark-slot' });
  const about = h('div', {}, w && h('div', { class: 'skeleton' }));
  const length = h('span', {}, p.d ? `${p.d} km` : 'Length unknown');
  const hours = p.h && p.h.split(/;\s*/).flatMap((l, i) => i ? [h('br'), l] : [l]);
  const status = h('div', {});
  const actions = h('div', { class: 'actions' });
  const drawActions = () => {
    const s = saved[p.id];
    mark.replaceChildren(...s?.visited ? [postmark(s)] : []);
    actions.replaceChildren(...[
      h('a', { class: 'btn primary', href: `#go/${p.id}` }, svg(ICONS.go), 'Directions'),
      h('button', { class: `btn${s?.want ? ' saved' : ''}`, type: 'button', 'aria-pressed': String(!!s?.want), onclick: () => { update(p, { want: !saved[p.id]?.want }); drawActions(); } }, svg(s?.want ? ICONS.star : ICONS.starEmpty), s?.want ? 'Saved' : 'Save'),
      h('button', { class: `btn${s?.visited ? ' done' : ''}`, type: 'button', 'aria-pressed': String(!!s?.visited), onclick: () => { const visited = !saved[p.id]?.visited; update(p, { visited, on: visited ? today() : undefined, town: undefined }); drawActions(); findTown(); } }, svg(ICONS.check), s?.visited ? 'Visited' : 'I’ve been here'),
      s?.visited && h('label', { class: 'postdate' }, 'Postmark date', h('input', { type: 'date', value: s.on, max: today(), onchange: e => { update(p, { on: e.target.value || undefined }); drawActions(); } }))].filter(Boolean));
  };
  // The town is looked up once; without internet the postmark says Wishpost until the place is opened again.
  const findTown = async () => {
    if (!saved[p.id]?.visited || saved[p.id].town) return;
    try {
      const town = await townOf(p);
      if (town && saved[p.id]?.visited) { update(p, { town }); drawActions(); }
    } catch { /* the postmark works without a town */ }
  };
  drawActions();
  findTown();
  const site = p.u && safeUrl(p.u);
  show(label,
    h('div', { class: 'detail', color }, back,
      !trail && h('div', { class: 'big' }, h('div', { class: 'stamp' }, hero, away && distance(away),
        h('div', { class: 'cap' }, h('h1', {}, p.e ?? p.n), p.e && h('div', {}, p.n), line(icon, label, 'cat'))), mark),
      h('div', { class: 'detail-info' },
        trail && [mark, h('h1', {}, p.e ?? p.n), p.e && h('div', { class: 'sub' }, p.n), h('div', { class: 'meta' }, line(icon, label, 'cat')),
          h('div', { class: 'meta strong' }, h('span', {}, svg(ICONS.length), length), p.s && line(ICONS.level, DIFFICULTY[p.s] ?? p.s, ''), away && line(ICONS.pin, `${away} to middle`, ''))].filter(Boolean),
        pictures(p), status, about,
        trail && h('div', { class: 'banner' }, svg(ICONS.warn), h('div', {}, h('b', {}, 'Check local trail conditions'), h('div', {}, 'Routes can be closed or changed. In March, higher routes can be snowy.'))),
        (hours || site) && h('div', { class: 'facts' },
          hours && h('div', {}, svg(ICONS.clock), h('div', {}, h('b', {}, 'Opening hours'), h('div', {}, hours), h('div', { class: 'sub' }, 'May be out of date. Check before you go.'))),
          site && h('a', { href: site, target: '_blank', rel: 'noopener' }, svg(ICONS.globe), h('div', {}, h('b', {}, 'Website'), h('div', {}, new URL(site).hostname)), svg(ICONS.link))),
        actions,
        h('h2', {}, svg(ICONS.pencil), h('label', { for: 'note' }, 'Personal note')),
        noteBox(p))));
  content.scrollTop = 0;
  if (saved[p.id]?.want || saved[p.id]?.visited) keepOffline(p); // fills in anything that failed when it was saved

  const current = () => shownPlace === p && !going, own = ownPicture(p);
  if (own) post.photoUrl(own.id).then(src => { if (current()) hero.append(photo(src)); }, () => {});
  if (w) getJson(summaryUrl(w)).then(s => {
    if (!current()) return;
    if (s.thumbnail && !own) hero.append(photo(heroPhoto(s)));
    about.replaceChildren(h('p', { lang: w[0] }, s.extract ?? ''),
      h('p', { class: 'sub' }, h('a', { href: `https://${w[0]}.wikipedia.org/wiki/${encodeURIComponent(w[1].replace(/ /g, '_'))}`, target: '_blank', rel: 'noopener' }, own ? 'Text from Wikipedia' : 'Text and photo from Wikipedia'), ' (CC BY-SA)'));
  }).catch(() => { if (current()) about.replaceChildren(h('p', { class: 'sub' }, 'Description unavailable right now.')); });

  if (trail) {
    const loadRoute = (retry = true) => {
      status.replaceChildren(h('p', { class: 'sub' }, 'Loading route…'));
      getRoute(p).then(lines => {
        if (!current()) return;
        status.replaceChildren();
        if (!p.d) {
          let km = 0;
          for (const l of lines) for (let i = 1; i < l.length; i++) km += distanceKm({ lon: l[i - 1][0], lat: l[i - 1][1] }, { lon: l[i][0], lat: l[i][1] });
          length.textContent = `About ${formatKm(km)} mapped`;
        }
        drawRoute(lines);
      }).catch(() => {
        if (!current()) return;
        if (retry && navigator.onLine) setTimeout(() => { if (current()) loadRoute(false); }, 2000); // the free route service is often briefly busy
        else status.replaceChildren(h('div', { class: 'banner' }, 'Route could not be loaded.', h('button', { class: 'btn', type: 'button', onclick: () => loadRoute() }, 'Try again')));
      });
    };
    loadRoute();
  }
}
const today = () => new Date().toLocaleDateString('sv'); // the local date as 2027-03-14
function noteBox(p) {
  return h('textarea', { id: 'note', placeholder: p.c === 'trail' ? 'Add a note (e.g. sections to hike, where to start)…' : 'Add a note (e.g. best time to visit, travel ideas)…', oninput: e => update(p, { note: e.target.value }) }, saved[p.id]?.note ?? '');
}
let cameFrom = ''; // the list or page an opened place goes back to
const closePlace = () => back(cameFrom);
// Goes back in the browser's history when that is where the target is, so the phone's Back button does not reopen what was closed.
const visits = [location.hash];
function back(target) {
  if (visits.length > 1 && visits.at(-2) === target.replace(/^#?(?=.)/, '#')) history.back(); else location.hash = target;
}
function dropHash() {
  if (location.hash) history.replaceState(null, '', location.pathname);
  visits[visits.length - 1] = '';
}

// ---------- Pictures and postcards ----------
const REPLIES = { WOW: '#b8302a', LOVELY: '#234f8c', 'TAKE ME TOO': '#2c7a3c', JEALOUS: '#6a3fb5' };
const KINDS = Object.keys(CATS), COLORS = Object.values(CATS).map(c => c[2]);
const inMail = () => /^#(mail|card|friends|scan|picture)/.test(location.hash);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const localDay = at => new Date(at).toLocaleDateString('sv');
function when(at) {
  const day = localDay(at);
  if (day === today()) return 'Today';
  if (day === localDay(Date.now() - 864e5)) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: day.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' });
}
const titleRow = (title, onBack, ...more) => h('div', { class: 'title-row' }, onBack && h('button', { class: 'round', type: 'button', 'aria-label': 'Back', onclick: onBack }, svg(ICONS.back)), h('h1', {}, title), ...more);
const nameOf = id => post.box.friends.find(f => f.id === id)?.nickname ?? 'A friend';
const ownPicture = p => post.mine().find(c => c.place.id === p.id);
function cardPhoto(id, alt = '') {
  const img = h('img', { alt });
  post.photoUrl(id).then(src => { img.src = src; }, () => img.replaceWith(svg(ICONS.camera)));
  return img;
}
// Your own newest picture takes the place of the one from Wikipedia.
async function showOwnPicture(place) {
  const own = ownPicture(place);
  try { if (own) thumbs.set(place.id, await post.photoUrl(own.id)); else thumbs.delete(place.id); } catch { /* not on this phone and offline */ }
}
async function townOf(p) {
  const { address: a = {} } = await getJson(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat: p.lat, lon: p.lon, zoom: 10, format: 'jsonv2', 'accept-language': 'en' })}`);
  return a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
}

let draft = null, pictureFor, cardsReady = false;
function takePicture(p) { pictureFor = p; $('camera').click(); }
$('camera').addEventListener('change', async e => {
  const file = e.target.files[0], p = pictureFor;
  e.target.value = '';
  if (!file) return;
  let photo;
  try { photo = await post.shrink(file); } catch { toast('That picture could not be opened.'); return; }
  if (draft?.place.id !== p.id) {
    const mineNow = draft = { place: cleanPlace(p.id, p, KINDS), message: '', town: saved[p.id]?.town };
    // How far away you are. Without a position you may still send: inside a castle there often is none.
    draft.near = post.online ? locate().then(async me => { mineNow.away = distanceKm(me, await tripEnd(p, me)); }, () => {}) : Promise.resolve();
    draft.named = draft.town ? Promise.resolve() : townOf(p).then(town => { mineNow.town = town; }, () => {});
  }
  if (draft.url) URL.revokeObjectURL(draft.url);
  Object.assign(draft, { photo, url: URL.createObjectURL(photo) });
  if (location.hash === '#picture') render(); else location.hash = 'picture';
});
// shortcut: one distance for every place, and a longer one for lakes, whose point is in the middle; use outlines if big places get refused
const tooFar = ({ place, away }) => away > (place.c === 'lake' ? 5 : 1); // km; the introduction (intro.js) mentions these too

function postcard({ photo, place, town, at, message, from, to, open }) {
  const [, , color] = CATS[place.c];
  return h('div', { class: 'postcard', color },
    h(open ? 'button' : 'div', { class: 'front', type: open && 'button', onclick: open }, photo(`Picture of ${place.e ?? place.n}`), h('span', { class: 'name' }, h('b', {}, place.e ?? place.n), town), open && h('span', { class: 'expand' }, svg(ICONS.expand), h('span', { class: 'hidden' }, 'Show the whole picture'))),
    h('div', { class: 'backside' }, message,
      h('div', { class: 'address' }, h('div', { class: 'little' }, h('span', { class: 'stamp' }, photo('')), postmark({ on: localDay(at), town: town || undefined })),
        h('div', {}, h('span', {}, `To: ${to}`), h('span', {}, `From: ${from}`)))));
}
function renderPicture() {
  const d = draft, friends = post.account ? post.box.friends.length : 0, next = post.nextPost(d.place);
  const text = h('textarea', { class: 'written', id: 'message', maxlength: 500, 'aria-label': 'Message', placeholder: 'Write something, if you like…', oninput: e => { d.message = e.target.value; } }, d.message);
  const actions = h('div', {});
  const draw = () => {
    const send = friends > 0 && !next && !tooFar(d);
    const [stop, why] = !post.online ? ['', 'It goes in your album and your mailbox.']
      : !friends ? ['No friends to send it to yet', 'Add friends in your mailbox first.']
      : next ? ['Already sent from here', `The next postcard from this place can go out on ${next.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`]
      : tooFar(d) ? ['Too far away to send', `You are ${formatKm(d.away)} from here. Postcards only go out within ${d.place.c === 'lake' ? 5 : 1} km of the place.`]
      : ['', `Goes to ${friends === 1 ? nameOf(post.box.friends[0].id) : `all ${friends} friends`}`];
    const go = h('button', { class: 'btn post', type: 'button', onclick: async () => {
      go.disabled = true;
      if (send) {
        await Promise.race([d.near, new Promise(r => setTimeout(r, 8000))]);
        if (tooFar(d)) { draw(); return; }
      }
      if (draft === d && !await keepPicture(send)) go.disabled = false;
    } }, svg(send ? ICONS.send : ICONS.check), send ? 'Send' : 'Save to album');
    actions.replaceChildren(stop ? h('div', { class: 'banner', role: 'status' }, svg(ICONS.warn), h('div', {}, h('b', {}, stop), h('div', {}, why))) : '', h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => takePicture(d.place) }, svg(ICONS.camera), 'Retake'), go), stop ? '' : h('p', { class: 'sub centre', role: 'status' }, why));
  };
  draw();
  d.near.then(() => { if (actions.isConnected && tooFar(d)) draw(); });
  const sheet = postcard({ ...d, photo: alt => h('img', { src: d.url, alt }), at: Date.now(), message: text, from: 'you', to: friends ? plural(friends, 'friend') : 'your album' });
  if (!d.town) d.named.then(() => { // filled in by itself, so that the keyboard stays open while you write
    if (!d.town) return;
    sheet.querySelector('.name').append(d.town);
    sheet.querySelector('.mark').replaceWith(postmark({ on: today(), town: d.town }));
  });
  show('Write your postcard', titleRow('Write your postcard', () => back(`#place/${d.place.id}`)), sheet, actions);
}
async function keepPicture(send) {
  const { place, photo, message, town } = draft, id = crypto.randomUUID();
  try { await post.saveCard({ id, place, message: message.trim(), town, at: new Date().toISOString(), state: send ? 'waiting' : 'album' }, photo); } catch {
    toast('Could not save the picture: this browser’s storage is full or blocked.');
    return false;
  }
  URL.revokeObjectURL(draft.url);
  draft = null;
  navigator.storage?.persist?.();
  if (!saved[place.id]?.visited) update(place, { visited: true, on: today(), town });
  await showOwnPicture(place);
  if (location.hash === '#picture') { // the phone's Back button then goes to the place, not to the empty writing page
    history.replaceState(null, '', `#card/${id}`);
    visits[visits.length - 1] = location.hash;
    navigate();
  }
  if (send) syncMail();
  return true;
}
function pictures(p) {
  const list = post.mine().filter(c => c.place.id === p.id), open = draft?.place.id === p.id;
  const slots = [h('button', { class: 'slot hot', type: 'button', onclick: () => { if (open) location.hash = 'picture'; else takePicture(p); } }, svg(ICONS.camera), open ? 'Finish your postcard' : 'Take a picture'),
    ...list.map(c => h('a', { class: 'slot', href: `#card/${c.id}`, 'aria-label': `Your picture, ${when(c.at)}` }, cardPhoto(c.id)))];
  while (slots.length < 3) slots.push(h('span', { class: 'slot' }));
  return [h('div', { class: 'album' }, h('h2', {}, 'Your pictures')), h('div', { class: 'slots' }, slots)];
}

// ---------- Mailbox ----------
let mailFrom = 'all';
function renderMail() {
  const all = [...post.box.got, ...post.mine()].sort((a, b) => new Date(b.at) - new Date(a.at));
  const senders = [...new Set(all.map(c => c.from ?? 'you'))];
  if (!senders.includes(mailFrom)) mailFrom = 'all';
  const list = all.filter(c => mailFrom === 'all' || (c.from ?? 'you') === mailFrom), months = new Map();
  for (const c of list.slice(0, limit)) {
    const [year, month] = localDay(c.at).split('-'), name = `${MONTHS[month - 1]}${year === today().slice(0, 4) ? '' : ` ${year}`}`;
    if (!months.has(name)) months.set(name, []);
    months.get(name).push(c);
  }
  const pill = (id, label) => h('button', { class: 'pill', type: 'button', 'aria-pressed': String(mailFrom === id), onclick: () => { mailFrom = id; limit = PAGE; render(); } }, label);
  show('Mailbox', titleRow('Mailbox', null, post.online && h('a', { class: 'btn', href: '#friends' }, svg(ICONS.people), 'Friends')),
    post.account && post.canNotify() && h('button', { class: 'btn wide', type: 'button', onclick: async () => {
      try { toast(await post.notifyMe() ? 'You’ll hear when a postcard arrives.' : 'Notifications are switched off for this app.'); } catch { toast('Notifications could not be switched on. Try again later.'); }
      render();
    } }, svg(ICONS.mail), 'Tell me when a postcard arrives'),
    senders.length > 1 && h('div', { class: 'pills' }, pill('all', 'Everyone'), senders.map(id => pill(id, id === 'you' ? 'You' : nameOf(id)))),
    [...months].map(([month, cards]) => h('section', {},
      h('div', { class: 'album' }, h('h2', {}, month), h('span', { class: 'sub' }, cards.some(c => c.seen === false) ? `${cards.filter(c => c.seen === false).length} new` : plural(cards.length, 'postcard'))),
      h('ul', { class: 'list' }, cards.map(c => {
        const [, , color] = CATS[c.place.c], fresh = c.seen === false;
        return h('li', { class: 'card', color }, h('a', { class: 'open', href: `#card/${c.id}` },
          h('span', { class: 'stamp' }, h('span', { class: 'thumb' }, cardPhoto(c.id)), h('span', { class: fresh ? 'who fresh' : 'who' }, c.from ? nameOf(c.from) : 'You', fresh && h('span', { class: 'hidden' }, ', new')),
            h('span', { class: 'cap' }, h('b', {}, c.place.e ?? c.place.n), h('span', { class: 'cat' }, c.state === 'waiting' ? 'Waiting to be sent' : when(c.at))))));
      })))),
    moreButton(list.length),
    !all.length && emptyState('No postcards yet', post.online && !post.box.friends.length ? 'Pictures you take at a place land here. Add friends to swap postcards with them.' : 'Open a place you’re at and tap “Take a picture”. Your postcard lands here.'));
}
// The page shows part of a tall picture; a tap brings the whole one to the front, growing out of its place on the page.
async function popOut(front) {
  const small = front.querySelector('img');
  if (!small?.naturalWidth || document.querySelector('.pop')) return; // still loading, or not on this phone
  const img = h('img', { src: small.src, alt: small.alt }), paper = h('div', { class: 'paper-front' }, img, h('div', { class: 'name' }, ...[...front.querySelector('.name').childNodes].map(n => n.cloneNode(true))));
  const box = h('dialog', { class: 'pop', 'aria-label': small.alt, onclose: () => { window.removeEventListener('hashchange', gone); front.style.visibility = ''; box.remove(); } }, paper, h('button', { class: 'round', type: 'button', 'aria-label': 'Close' }, svg(ICONS.close)));
  const gone = () => box.close();
  await img.decode().catch(() => {});
  if (!front.isConnected) return;
  document.body.append(box);
  box.showModal();
  window.addEventListener('hashchange', gone);
  const move = back => {
    const a = front.getBoundingClientRect(), b = paper.getBoundingClientRect();
    const there = { transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${a.width / b.width}) rotate(-2deg)`, opacity: back ? 0 : .3 };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return paper.animate(back ? [{}, there] : [there, {}], { duration: still ? 0 : back ? 200 : 380, easing: back ? 'ease-in' : 'cubic-bezier(.2, .9, .3, 1.2)', fill: back ? 'forwards' : 'none' }).finished;
  };
  move();
  front.style.visibility = 'hidden';
  let closing;
  const close = e => { e?.preventDefault(); if (closing) return; closing = true; box.classList.add('leaving'); move(true).catch(() => {}).then(() => box.close()); };
  box.addEventListener('click', close);
  box.addEventListener('cancel', close);
}
const rubber = text => h('span', { class: 'rubber', color: REPLIES[text] }, text);
function renderCard(id) {
  const own = post.cards.get(id), c = own && !own.gone ? own : post.box.got.find(x => x.id === id);
  if (!c) { toast('That postcard is no longer there.'); location.hash = 'mail'; return; }
  const sent = post.box.sent.find(x => x.id === id), name = c.from && nameOf(c.from);
  if (c.seen === false) { c.seen = true; drawNav(); post.rpc('seen', { p_id: id }).catch(() => {}); }
  const remove = async () => {
    if (!confirm(!c.from && c.state !== 'album' ? 'Delete this postcard? It also disappears from your friends’ mailboxes.' : 'Delete this postcard?')) return;
    try { await post.removeCard(id); } catch { toast('It could not be deleted. Check your connection.'); return; }
    if (!c.from) { await showOwnPicture(c.place); syncMail(); }
    if (location.hash === `#card/${id}`) leaveCard();
  };
  const reply = async text => {
    const before = c.stamp;
    c.stamp = text;
    render();
    try { await post.rpc('reply', { p_id: id, p_stamp: text }); } catch { c.stamp = before; toast('Your reply could not be sent. Check your connection.'); if (location.hash === `#card/${id}`) render(); }
  };
  const want = saved[c.place.id]?.want;
  show(name ? `From ${name}` : 'Your postcard', titleRow(name ? `From ${name}` : 'Your postcard', leaveCard),
    postcard({ ...c, open: e => popOut(e.currentTarget), photo: alt => cardPhoto(id, alt), message: h('p', { class: 'written' }, c.message), from: name ?? 'you', to: name ? 'you' : c.state === 'album' ? 'your album' : sent ? plural(sent.friends, 'friend') : 'your friends' }),
    !name && c.state === 'waiting' && h('p', { class: 'sub centre' }, navigator.onLine ? 'On its way to your friends…' : 'Waiting for internet. It goes out the next time the app is open and online.'),
    h('div', { class: 'actions' }, name && h('button', { class: `btn${want ? ' saved' : ''}`, type: 'button', 'aria-pressed': String(!!want), onclick: () => { update(c.place, { want: !want }); render(); } }, svg(want ? ICONS.star : ICONS.starEmpty), want ? 'Saved' : 'Want to go too'),
      h('a', { class: 'btn', href: `#place/${c.place.id}` }, svg(ICONS.pin), 'Open place'),
      !name && h('button', { class: 'btn', type: 'button', onclick: e => sharePicture(c, e.currentTarget) }, svg(ICONS.up), 'Share picture')),
    name && [h('h2', {}, c.stamp ? 'Your reply' : 'Stamp a reply'), h('div', { class: 'rubbers' }, Object.keys(REPLIES).map(text => h('button', { type: 'button', 'aria-pressed': String(c.stamp === text), onclick: () => reply(text) }, rubber(text))))],
    sent?.replies.length > 0 && [h('h2', {}, 'Replies'), h('div', { class: 'facts' }, sent.replies.map(r => h('div', { class: 'reply' }, h('b', {}, nameOf(r.from)), rubber(r.stamp)))), h('p', { class: 'sub' }, 'Only you see these replies.')],
    h('button', { class: 'btn text wide', type: 'button', onclick: remove }, 'Delete postcard'));
}
// The finished picture is shown first: phones only open the share menu right after a tap, and drawing takes a moment.
async function sharePicture(c, button) {
  button.disabled = true;
  try {
    const { storyPicture } = await import('./share.js'), [year, month, day] = localDay(c.at).split('-'), country = countryOf(c.place), [, , color, icon] = CATS[c.place.c];
    const blob = await storyPicture({ photo: await post.photoUrl(c.id), color, icon, name: c.place.e ?? c.place.n, town: c.town, country: country === 'Elsewhere' ? undefined : country,
      date: [`${+day} ${new Date(Date.UTC(year, month - 1, day)).toLocaleString('en', { month: 'short', timeZone: 'UTC' })}`, year] });
    if (!button.isConnected) return;
    const file = new File([blob], `wishpost-${localDay(c.at)}.jpg`, { type: 'image/jpeg' }), url = URL.createObjectURL(file);
    const phone = matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] });
    const box = h('dialog', { class: 'share', 'aria-label': 'Share picture', onclose: () => { box.remove(); URL.revokeObjectURL(url); } },
      h('img', { src: url, alt: `Your postcard from ${c.place.e ?? c.place.n}, ready to share` }),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => box.close() }, 'Close'),
        h('button', { class: 'btn primary', type: 'button', onclick: () => { if (phone) navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') download(file); }); else download(file); } }, svg(phone ? ICONS.send : ICONS.down), phone ? 'Share' : 'Download')));
    document.body.append(box);
    box.showModal();
  } catch { toast('The picture could not be made. Check your connection and try again.'); } finally { button.disabled = false; }
}
const leaveCard = () => { if (visits.length > 1) history.back(); else location.hash = 'mail'; };

// ---------- Friends ----------
const spaced = code => code.match(/.{4}/g).join('-');
const field = (label, props) => h('label', { class: 'field' }, label, h('input', { autocomplete: 'off', ...props }));
const known = new Set(post.box.friends.map(f => f.id));
function renderFriends() {
  if (!post.account) return renderJoin();
  const { friends, got } = post.box;
  const typed = field('Got a friend’s code? Paste it here', { required: true, autocapitalize: 'characters', placeholder: 'A1B2-C3D4-E5F6' });
  const code = h('div', { class: 'stamp code' }), share = h('button', { class: 'btn wide', type: 'button', disabled: true }, svg(ICONS.send), 'Send my code');
  show('Friends', titleRow('Friends', () => back('#mail')),
    friends.length > 0 && h('ul', { class: 'list letters' }, friends.map((f, i) => {
      const cards = got.filter(c => c.from === f.id), fresh = cards.filter(c => !c.seen).length;
      return h('li', { class: 'card', color: COLORS[i % COLORS.length] }, h('button', { class: 'open', type: 'button', 'aria-label': `${f.nickname}: change or remove`, onclick: () => editFriend(f) },
        h('span', { class: 'stamp' }, h('span', { class: 'thumb' }, [...f.nickname][0].toUpperCase()), h('span', { class: 'cap' }, h('b', {}, f.nickname), h('span', { class: 'cat' }, fresh ? `${fresh} new` : cards.length ? plural(cards.length, 'postcard') : 'No postcards yet')))));
    })),
    h('div', { class: 'album' }, h('h2', {}, 'Add a friend')),
    h('div', { class: 'list' }, h('a', { class: 'slot hot tall', href: '#scan' }, svg(ICONS.scan), 'Scan their code'), code),
    h('p', { class: 'sub' }, 'Or let them scan yours. Each code works for one friend, then a new one appears.'), share,
    h('form', { onsubmit: async e => {
      e.preventDefault();
      const code = friendCode(typed.lastChild.value), go = e.target.querySelector('button');
      if (!code) { toast('No friend code found. It looks like A1B2-C3D4-E5F6.'); return; }
      go.disabled = true;
      await addFriend(code);
      go.disabled = false;
    } }, typed, h('button', { class: 'btn wide' }, 'Add friend')),
    h('details', {}, h('summary', {}, 'Your personal code'), h('p', { class: 'code-text' }, spaced(post.account.secret)),
      h('p', { class: 'sub' }, `You are ${post.account.name}. You need this code to open your mailbox on a new phone, and it is in your backup too. Keep it to yourself: anyone who has it can read your postcards.`)));
  Promise.all([post.rpc('invite'), import('./vendor/qrcode.js')]).then(([invite, { default: qrcode }]) => {
    const qr = qrcode(0, 'M');
    qr.addData(`WISHPOST:${invite}`);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    const el = document.createElement('template');
    el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="Your QR code" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
    code.replaceChildren(el.content.firstChild);
    share.disabled = false;
    share.onclick = async () => {
      const text = spaced(invite);
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied. Paste it in a message to your friend.'); } } catch { /* closed without sending */ }
    };
  }, () => code.replaceChildren(h('span', {}, 'Your code needs internet.')));
}
function renderJoin() {
  const name = field('Your name', { maxlength: 30, required: true, name: 'name', autocomplete: 'given-name' }), secret = field('Personal code', { required: true, name: 'secret', autocapitalize: 'characters' });
  const form = (action, button, ...nodes) => h('form', { onsubmit: async e => {
    e.preventDefault();
    const go = e.target.querySelector('button');
    go.disabled = true;
    try { await action(); await syncMail(); render(); } catch (err) {
      toast(err.message === 'no account' ? 'No mailbox has this code. Check it for typing mistakes.' : err.message === 'storage' ? 'This browser’s storage is full or blocked.' : 'The mailbox can’t be reached. Check your connection.');
      go.disabled = false;
    }
  } }, ...nodes, h('button', { class: 'btn primary wide' }, button));
  show('Friends', titleRow('Open your mailbox', () => back('#mail')),
    h('p', {}, 'Send a postcard from every place you visit, and get your friends’ postcards here.'),
    form(() => post.join(name.lastChild.value.trim()), 'Open my mailbox', name, h('p', { class: 'sub' }, 'Friends see this name when they add you.')),
    h('details', {}, h('summary', {}, 'I already have a personal code'), form(() => post.signIn(post.cleanSecret(secret.lastChild.value)), 'Use this code', secret)));
}
function editFriend(f, title) {
  const nickname = field('Nickname', { maxlength: 30, required: true, value: f.nickname });
  const change = async (work, failed) => { try { await work; await syncMail(); } catch { toast(failed); } if (location.hash === '#friends') render(); };
  const box = h('dialog', { 'aria-label': title ?? f.nickname, onclose: () => box.remove() }, h('form', { method: 'dialog', onsubmit: () => {
    const text = nickname.lastChild.value.trim();
    if (text && text !== f.nickname) change(post.rpc('nickname', { p_friend: f.id, p_nickname: text }), 'The nickname could not be saved. Check your connection.');
  } }, h('h1', {}, title ?? f.nickname), nickname, h('p', { class: 'sub' }, 'Only you see this name.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary' }, 'Save'),
      title ? null : h('button', { class: 'btn text', type: 'button', onclick: () => {
        if (!confirm(`Remove ${f.nickname}? You will no longer see each other’s postcards.`)) return;
        box.close();
        known.delete(f.id);
        change(post.rpc('unfriend', { p_friend: f.id }), 'Your friend could not be removed. Check your connection.');
      } }, 'Remove friend'), title ? null : h('button', { class: 'btn text', type: 'button', onclick: () => box.close() }, 'Cancel'))));
  document.body.append(box);
  box.showModal();
}
async function addFriend(code) {
  let friend;
  try { friend = await post.rpc('accept', { p_code: code }); } catch (e) {
    toast(e.message === 'used code' ? 'This code was already used or is too old. Ask your friend for a new one.' : e.message === 'own code' ? 'That is your own code.' : 'The mailbox can’t be reached. Check your connection.');
    return;
  }
  known.add(friend.id);
  await syncMail();
  if (location.hash === '#scan') back('#friends');
  editFriend(friend, `You found ${friend.nickname}`);
}
async function renderScan() {
  if (!post.account) { location.hash = 'friends'; return; }
  const video = h('video', { playsinline: true, muted: true, 'aria-label': 'Camera' }), status = h('p', { class: 'sub centre', role: 'status' }, 'Starting the camera…');
  video.muted = true;
  show('Scan a friend’s code', titleRow('Scan a friend’s code', () => back('#friends')), h('div', { class: 'finder' }, video), status);
  let stream;
  const here = () => location.hash === '#scan' && video.isConnected;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const { default: jsQR } = await import('./vendor/jsqr.js');
    video.srcObject = stream;
    await video.play();
    status.textContent = 'On their phone: Mailbox, then Friends.';
    const canvas = document.createElement('canvas'), paper = canvas.getContext('2d', { willReadFrequently: true });
    let last;
    while (here()) {
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)), w = canvas.width = Math.round(video.videoWidth * scale), t = canvas.height = Math.round(video.videoHeight * scale);
      if (w && t) {
        paper.drawImage(video, 0, 0, w, t);
        const text = jsQR(paper.getImageData(0, 0, w, t).data, w, t, { inversionAttempts: 'dontInvert' })?.data;
        if (text && text !== last) {
          last = text;
          const code = /^WISHPOST:([0-9A-F]{12})$/.exec(text)?.[1];
          if (code) await addFriend(code); else toast('That is not a Wishpost friend code.');
        }
      }
      await new Promise(r => setTimeout(r, 150));
    }
  } catch { if (here()) status.textContent = 'The camera is not available. Allow it for this app, or paste their code on the Friends page.'; } finally { stream?.getTracks().forEach(t => t.stop()); }
}

// Fetches new post and redraws what is open, but never a page where something is being typed.
async function syncMail() {
  let changed = true;
  const friends = post.box.friends.length, watched = watching;
  try { changed = await post.sync(KINDS); } catch (e) {
    if (e.message === 'too soon') toast('You already sent a postcard from here in the last 30 days. This one stays in your album.');
    else if (e.message === 'too many') toast('That was the last of 30 postcards for today. This one stays in your album.');
    else if (e.message === 'no friends') toast('You have no friends in your mailbox yet. This postcard stays in your album.');
    else if (/^bad/.test(e.message)) toast('This postcard could not be sent. It stays in your album.');
  }
  if (!changed) return;
  drawNav();
  const top = content.scrollTop, newcomer = post.box.friends.find(f => !known.has(f.id));
  if (/^#(mail|card)/.test(location.hash) || location.hash === '#friends' && post.box.friends.length !== friends) { render(); content.scrollTop = top; }
  for (const f of post.box.friends) known.add(f.id);
  if (newcomer && watched && location.hash === '#friends' && !document.querySelector('dialog')) editFriend(newcomer, `${newcomer.nickname} added you`);
}
// While the friends page is open, the friend who scans your code shows up by themselves.
let watching = false;
async function watchFriends() {
  if (watching) return;
  watching = true;
  while (location.hash === '#friends' && post.account) {
    if (!document.hidden) await syncMail();
    await new Promise(r => setTimeout(r, 4000));
  }
  watching = false;
}
window.addEventListener('online', syncMail);
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncMail(); });

// ---------- Directions ----------
const MODES = { foot: ['Walk', 'walking'], bike: ['Bike', 'bicycling'], car: ['Drive', 'driving'] };
const trips = new Map();
let going = false, travelMode, tripRun, nextTrip = 0;
async function getTrip(mode, from, to, current, retry = true) {
  const at = ({ lat, lon }) => `${lon.toFixed(5)},${lat.toFixed(5)}`;
  const url = `https://routing.openstreetmap.de/routed-${mode}/route/v1/driving/${at(from)};${at(to)}?overview=full&geometries=geojson&steps=true`;
  if (!trips.has(url)) {
    await new Promise(r => setTimeout(r, Math.max(0, nextTrip - Date.now()))); // the free service allows one request a second
    if (!current()) return;
    nextTrip = Date.now() + 1100;
    try { trips.set(url, await getJson(url)); } catch (e) {
      if (!retry || e.message === 'HTTP 400' || !navigator.onLine) throw e; // 400 means there is no such route
      nextTrip = Date.now() + 2000; // the free service is sometimes briefly busy
      return getTrip(mode, from, to, current, false);
    }
  }
  return trips.get(url);
}
// A trail's own position is its middle, so aim for the closest point of its route instead.
async function tripEnd(p, from) {
  if (p.c !== 'trail') return p;
  try {
    const points = (await getRoute(p)).flat().map(([lon, lat]) => ({ lon, lat }));
    return points.reduce((a, b) => distanceKm(from, b) < distanceKm(from, a) ? b : a);
  } catch { return p; }
}
function renderGo(p) {
  const run = tripRun = {}, current = () => tripRun === run && going && shownPlace === p;
  const from = origin, mode = travelMode ?? (from && distanceKm(from, p) < 3 ? 'foot' : 'car');
  const trip = h('div', {}, h('p', { class: 'sub' }, from ? 'Finding the way…' : 'Finding your location…'));
  const again = h('button', { class: 'btn', type: 'button', onclick: () => render() }, 'Try again');
  const say = (text, ...more) => { if (current()) { trip.replaceChildren(h('div', { class: 'banner' }, h('div', {}, text), ...more)); drawRoute([]); } };
  const google = new URLSearchParams({ api: 1, destination: `${p.lat},${p.lon}`, travelmode: MODES[mode][1], ...from?.kind === 'point' && { origin: `${from.lat},${from.lon}` } });
  const out = href => ({ href, target: '_blank', rel: 'noopener' });
  show('Directions', h('div', { class: 'detail', color: CATS[p.c][2] },
    h('button', { class: 'back', type: 'button', onclick: () => back(`#place/${p.id}`) }, svg(ICONS.back), h('span', {}, 'Back to place')),
    h('div', { class: 'detail-info' },
      h('h1', {}, p.e ?? p.n),
      h('p', { class: 'sub' }, `From ${from?.kind === 'point' ? 'your chosen point' : 'your location'}. Tap the map to start somewhere else.`),
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Travel by' }, Object.entries(MODES).map(([id, [label]]) =>
        h('button', { type: 'button', 'aria-pressed': String(id === mode), onclick: () => { travelMode = id; render(); } }, label))),
      trip,
      h('div', { class: 'actions' },
        from && h('button', { class: 'btn', type: 'button', onclick: () => {
          toast('Finding your location…');
          locate().then(o => { toast(''); if (going && shownPlace === p) setOrigin(o); }, () => toast('Your location could not be found.'));
        } }, svg(ICONS.pin), from.kind === 'me' ? 'Update my location' : 'Use my location'),
        h('a', { class: 'btn', ...out(`https://www.google.com/maps/dir/?${google}`) }, svg(ICONS.link), 'Open in Google Maps')),
      h('p', { class: 'sub' }, 'Routes by ', h('a', out('https://routing.openstreetmap.de/about.html'), 'FOSSGIS'), ', data © ', h('a', out('https://www.openstreetmap.org/copyright'), 'OpenStreetMap contributors'), ' · ', h('a', out('https://www.openstreetmap.org/fixthemap'), 'Fix the map')))));

  if (!from) {
    locate().then(o => { if (current()) setOrigin(o); }, () => say('Your location is not available. Allow location for this site, or tap the map where you want to start.', again));
    return;
  }
  if (distanceKm(from, p) > 2000) { say(`This is ${formatKm(distanceKm(from, p))} away, too far for directions. Tap the map where you want to start.`); return; }
  tripEnd(p, from).then(to => getTrip(mode, from, to, current)).then(found => {
    if (!current()) return;
    const [{ distance, duration, geometry, legs }] = found.routes, [start, end] = found.waypoints.map(w => w.distance / 1000);
    const gap = [start > .3 && `starts ${formatKm(start)} from your start point`, end > .3 && `ends ${formatKm(end)} from the ${p.c === 'trail' ? 'trail' : 'place'}`].filter(Boolean).join(' and ');
    trip.replaceChildren(...[
      h('div', { class: 'meta strong' }, line(ICONS.clock, formatTime(duration), ''), line(ICONS.length, formatKm(distance / 1000), '')),
      p.c === 'trail' && h('p', { class: 'sub' }, 'To the closest point of the trail.'),
      mode === 'car' && h('p', { class: 'sub' }, 'Without traffic.'),
      gap && h('div', { class: 'banner' }, svg(ICONS.warn), h('div', {}, `This route ${gap}. The rest may not be reachable this way.`)),
      h('ol', { class: 'steps' }, tripSteps(legs.flatMap(l => l.steps)).map(s => h('li', {}, h('span', {}, s.text), s.km >= .01 && h('span', { class: 'sub' }, formatKm(s.km)))))].filter(Boolean));
    drawRoute([geometry.coordinates]);
  }).catch(e => e.message === 'HTTP 400' ? say('No route found this way. Try another way of travelling or another start.')
    : say(navigator.onLine ? 'Directions are not responding.' : 'Directions need internet.', again));
}

// ---------- Banners ----------
function renderBanners() {
  $('banners').replaceChildren(...navigator.onLine || offlineClosed ? [] : [
    h('div', { class: 'offline' }, svg(ICONS.offline), h('div', {}, h('b', {}, 'You’re offline'), h('div', {}, 'Saved places and lists are available. The map, new photos and unopened trails may not be.')),
      h('button', { type: 'button', 'aria-label': 'Close', onclick: () => { offlineClosed = true; renderBanners(); } }, svg(ICONS.close)))]);
}
function renderLocationHelp() {
  show('Nearby', h('div', { class: 'empty' }, h('div', { class: 'big-icon' }, svg(ICONS.noPin)), h('b', {}, 'Location access needed'),
    h('p', {}, 'Allow location for this site in your browser settings to see nearby sights and trails.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => $('near').click() }, 'Try again'),
    h('button', { class: 'btn text', type: 'button', onclick: () => { locationDenied = false; setOrigin(null); } }, 'Not now')));
}
window.addEventListener('online', renderBanners);
window.addEventListener('offline', () => { offlineClosed = false; renderBanners(); });

// ---------- Map ----------
const dark = matchMedia('(prefers-color-scheme: dark)');
const blank = () => ({ version: 8, sources: {}, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', layers: [{ id: 'background', type: 'background', paint: { 'background-color': dark.matches ? '#14243a' : '#eaf0f1' } }] });
// The map in the album's colours. Hill shading and pictures are left out, which also saves data.
function recolour(style) {
  const [land, wood, water, road, edge, text, halo, built] = dark.matches ? ['#14243a', '#173142', '#0a1524', '#2f4664', '#24384f', '#c9d6e2', '#0f1b2c', '#1a2d46'] : ['#eaf0f1', '#cfe0dc', '#8fb9cf', '#ffffff', '#c0cfd5', '#17304f', '#f3f7f8', '#dbe4e8'];
  style.layers = style.layers.filter(l => l.type !== 'raster' && l.type !== 'hillshade');
  for (const l of style.layers) {
    const id = l.id, paint = l.paint ??= {};
    if (l.type === 'background') l.paint = { 'background-color': land };
    else if (l.type === 'fill') l.paint = { 'fill-color': /water/.test(id) ? water : /wood|grass|park|forest/.test(id) ? wood : /building/.test(id) ? edge : /resid|urban|commer|indus/.test(id) ? built : land, 'fill-opacity': /water/.test(id) ? 1 : .75 };
    else if (l.type === 'line') paint['line-color'] = /water/.test(id) ? water : /casing/.test(id) ? edge : /road|street|highway|motorway|bridge|tunnel/.test(id) ? road : edge;
    else if (l.type === 'symbol' && !/shield/.test(id)) Object.assign(paint, { 'text-color': text, 'text-halo-color': halo });
  }
}
async function baseStyle() {
  try {
    const style = await getJson(`https://tiles.openfreemap.org/styles/${dark.matches ? 'dark' : 'liberty'}`);
    style.layers = style.layers.filter(l => !l.id.startsWith('poi_')); // our pins replace the map's own
    recolour(style);
    // Country borders are faint in both styles, so draw our own in their place: a crisp line over a soft band.
    const own = /^boundary_(2$|country)/, at = style.layers.findIndex(l => own.test(l.id));
    if (at >= 0) {
      const border = (id, opacity, ...widths) => ({ id, type: 'line', source: 'openmaptiles', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['!', ['has', 'claimed_by']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': dark.matches ? '#ff8fab' : '#b3174d', 'line-opacity': opacity, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, widths[0], 7, widths[1], 12, widths[2]] } });
      style.layers.splice(at, 0, border('border-band', .2, 5, 9, 16), border('border-line', .9, 1.2, 2, 3));
      style.layers = style.layers.filter(l => !own.test(l.id));
    }
    return style;
  } catch { return blank(); }
}
const map = new MapView({ container: 'map', style: blank(), bounds: START_VIEW, fitBoundsOptions: { padding: 20 }, attributionControl: { compact: true, customAttribution: '© OpenStreetMap contributors' }, dragRotate: false, pitchWithRotate: false, touchPitch: false, pixelRatio: Math.min(devicePixelRatio, 2) /* sharper than this only costs memory and speed */ });
map.touchZoomRotate.disableRotation();
map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

const HOLES = [0, 6, 12, 18, 24, 30, 36].flatMap(n => [[n, 0], [n, 36], [0, n], [36, n]]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700"/>`).join('');
function pinImage(name, fill, ink, icon) {
  const img = new Image(84, 84);
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="-3 -3 42 42"><mask id="m"><path d="M0 0h36v36H0z" fill="#fff"/>${HOLES}</mask><g mask="url(#m)"><path d="M0 0h36v36H0z" fill="#17304f" opacity=".45" transform="translate(0 .8)"/><path d="M0 0h36v35.200H0z" fill="#fff"/></g><path d="M4.500 4.500h27v27h-27z" fill="${fill}"/><g transform="translate(8.400 8.400) scale(.8)" color="${ink}" fill="${ink}">${icon}</g></svg>`;
  return new Promise(resolve => {
    img.onload = () => { if (!map.hasImage(name)) map.addImage(name, img, { pixelRatio: 2 }); resolve(); };
    img.src = `data:image/svg+xml,${encodeURIComponent(text)}`;
  });
}
const feature = (p, props) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, c: p.c, name: p.e ?? p.n, r: -(p.r ?? 0), ...props } });
const collection = features => ({ type: 'FeatureCollection', features });

async function applyStyle() {
  const style = await baseStyle();
  map.setStyle(style, { diff: false });
  await new Promise(r => map.once('style.load', r));
  // The tm- prefix avoids the base map's own icons, which include "castle" and "museum".
  await Promise.all([...Object.entries(CATS).map(([c, [, , color, icon]]) => pinImage(`tm-${c}`, color, '#fff', icon)),
    pinImage('tm-saved', '#17304f', '#ffc53d', ICONS.star), pinImage('tm-visited', '#e4e1ef', '#33275c', `<circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="1.800"/><g transform="translate(3 3) scale(.75)">${ICONS.check}</g>`), pinImage('tm-cluster', '#17304f', '#fff', '')]);
  map.addSource('outlines', { type: 'geojson', data: outlines });
  // Countries that are not chosen are greyed. Close up it clears, so streets across a border stay readable.
  map.addLayer({ id: 'fade', type: 'fill', source: 'outlines', paint: { 'fill-color': dark.matches ? '#0f1b2c' : '#e3e8ea', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, .75, 10, 0] } });
  if (dark.matches) map.addLayer({ id: 'lit', type: 'fill', source: 'outlines', filter: ['literal', false], paint: { 'fill-color': '#4f86b8', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, .3, 10, 0] } }); // greying hardly shows on a dark map
  drawFade();
  map.addSource('area', { type: 'geojson', data: collection([]) });
  const areaColor = dark.matches ? '#8fc1ee' : '#2c5b9c';
  map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': areaColor, 'fill-opacity': .12 } });
  map.addLayer({ id: 'area-line', type: 'line', source: 'area', layout: { 'line-join': 'round' }, paint: { 'line-color': areaColor, 'line-width': 3.5 } });
  map.addSource('route', { type: 'geojson', data: route });
  map.addLayer({ id: 'route-edge', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#7b1fa2', 'line-width': 4 } });
  map.addSource('places', { type: 'geojson', data: collection([]), cluster: true, clusterRadius: 55, clusterMaxZoom: 12 });
  map.addSource('saved', { type: 'geojson', data: collection([]) });
  map.addLayer({ id: 'clusters', type: 'symbol', source: 'places', filter: ['has', 'point_count'], layout: { 'icon-image': 'tm-cluster', 'icon-size': ['step', ['get', 'point_count'], .95, 50, 1.1, 500, 1.3], 'icon-allow-overlap': true, 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
  const pin = (image, extra) => ({ 'icon-image': image, 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 11, ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 1.5], 'text-optional': true, 'text-max-width': 9, ...extra });
  const text = dark.matches ? { 'text-color': '#fff', 'text-halo-color': '#0f1b2c', 'text-halo-width': 1.5 } : { 'text-color': '#17304f', 'text-halo-color': '#fff', 'text-halo-width': 1.5 };
  map.addLayer({ id: 'pins', type: 'symbol', source: 'places', filter: ['!', ['has', 'point_count']], layout: pin(['concat', 'tm-', ['get', 'c']], { 'symbol-sort-key': ['get', 'r'] }), paint: text });
  map.addLayer({ id: 'saved', type: 'symbol', source: 'saved', layout: pin(['get', 'icon']), paint: text });
  mapReady = true;
  drawn = '';
  drawArea();
  drawPins();
}
let mapReady = false, route = collection([]);
function drawFade() {
  if (!map.getLayer('fade')) return;
  const picked = ['in', ['get', 'cc'], ['literal', [...chosen]]];
  map.setFilter('fade', chosen.size ? ['!', picked] : ['literal', false]);
  if (map.getLayer('lit')) map.setFilter('lit', picked);
}

let drawn = ''; // what the map last grouped into pins: grouping tens of thousands of places is slow, so only do it when they change
// With Show all on, lesser-known places are only put on the map around the view and from this zoom on: there are 200,000 of them.
const NEAR_ZOOM = 9;
let around = null; // [west, south, east, north], or null when zoomed out
function lookAround() {
  if (!showAll || map.getZoom() < NEAR_ZOOM) { around = null; return; }
  const b = map.getBounds(), [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
  if (around && w > around[0] && s > around[1] && e < around[2] && n < around[3]) return;
  around = [w - (e - w) / 2, s - (n - s) / 2, e + (e - w) / 2, n + (n - s) / 2];
}
const onMap = p => visible(p) && (!showAll || notableIds.has(p.id) || around && p.lon > around[0] && p.lat > around[1] && p.lon < around[2] && p.lat < around[3]);
function drawPins() {
  if (!mapReady) return;
  const { year, month } = location.hash.startsWith('#year') ? chosenTime() : {};
  const mine = (year ? visitedIn(month ? `${year}-${month}` : year) : Object.values(saved)).filter(s => (s.want || s.visited) && (!going || s.place.id === shownPlace.id)); // directions show only their own place
  // An opened place always gets its own pin, even when filters or clusters would hide it.
  if (shownPlace && !mine.some(s => s.place.id === shownPlace.id)) mine.push({ place: shownPlace });
  lookAround();
  const now = [showAll && around ? places.size : notableIds.size, around, ...active, ...chosen].join();
  if (now !== drawn) {
    drawn = now;
    const list = [];
    for (const p of places.values()) if (onMap(p)) list.push(feature(p));
    map.getSource('places').setData(collection(list));
  }
  const others = inAlbum() || inMail() || going ? 'none' : 'visible';
  for (const l of ['clusters', 'pins']) map.setLayoutProperty(l, 'visibility', others);
  map.setFilter('pins', ['!', ['any', ['has', 'point_count'], ['in', ['get', 'id'], ['literal', mine.map(s => s.place.id)]]]]);
  map.getSource('saved').setData(collection(mine.map(s => feature(s.place, { icon: s.visited ? 'tm-visited' : s.want ? 'tm-saved' : `tm-${s.place.c}` }))));
}
function drawRoute(lines) {
  route = lines.length ? collection([{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines } }]) : collection([]);
  if (mapReady) map.getSource('route').setData(route);
  if (!lines.length) return;
  const box = new LngLatBounds();
  for (const l of lines) for (const c of l) box.extend(c);
  map.fitBounds(box, { padding: padding(), maxZoom: 15 });
}
// easeTo would remember padding and fitBounds would then add it twice, so centring uses an offset.
const centreOffset = () => isWide() ? [0, 0] : [0, (padding().top - padding().bottom) / 2];
const padding = () => isWide() ? 60 : { top: Math.min(130, innerHeight * .2), left: 30, right: 30, bottom: Math.round(innerHeight * (panel.dataset.size === 'peek' ? .12 : .55)) };

map.on('click', async e => {
  if (!mapReady) return;
  const { x, y } = e.point, tapped = { lat: e.lngLat.lat, lon: e.lngLat.lng, kind: 'point' };
  if (going) { setOrigin(tapped); return; }
  const hit = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['saved', 'pins', 'clusters'] })[0];
  if (!hit) {
    if (location.hash.startsWith('#area/')) return; // keep the highlighted area until it is cleared
    if (shownPlace) { closePlace(); return; }
    if (location.hash) { location.hash = ''; return; }
    setOrigin(tapped);
  } else if (hit.layer.id === 'clusters') {
    const zoom = await map.getSource('places').getClusterExpansionZoom(hit.properties.cluster_id);
    map.easeTo({ center: hit.geometry.coordinates, zoom });
  } else location.hash = `place/${hit.properties.id}`;
});
for (const l of ['pins', 'saved', 'clusters']) {
  map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
}
map.on('moveend', () => { if (showAll) drawPins(); });
map.on('moveend', () => { if (dataReady && !origin && !locationDenied && !location.hash && !$('search').value.trim()) { limit = PAGE; renderNearby(); } });
dark.addEventListener('change', () => { mapReady = false; applyStyle(); });

let originMarker;
function setOrigin(o) {
  origin = o;
  originMarker?.remove();
  originMarker = o && new Marker(o.kind === 'me' ? { element: h('div', { class: 'me' }) } : { color: '#cf3a34', scale: .8 }).setLngLat([o.lon, o.lat]).addTo(map);
  limit = PAGE;
  if (panel.dataset.size === 'peek') setSize('half');
  content.scrollTop = 0;
  render();
}
const locate = () => new Promise((found, failed) => {
  const ask = (options, otherwise) => navigator.geolocation.getCurrentPosition(({ coords }) => found({ lat: coords.latitude, lon: coords.longitude, kind: 'me' }), otherwise, options);
  if (!navigator.geolocation) return failed();
  // Indoors a precise position can take too long; a rough one is good enough then. Code 1 means permission was refused.
  ask({ enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }, e => e.code === 1 ? failed(e) : ask({ timeout: 10000, maximumAge: 600000 }, failed));
});
$('near').append(svg(ICONS.go), 'Near me');
$('search-box').prepend(svg(ICONS.search));
$('near').addEventListener('click', () => {
  const failed = e => {
    if (e && e.code !== 1) { toast('Your location could not be found. Try again outside, or tap the map.'); return; }
    locationDenied = true; if (panel.dataset.size === 'peek') setSize('half'); if (location.hash) location.hash = ''; else render();
  };
  toast('Finding your location…');
  locate().then(me => {
    toast('');
    locationDenied = false;
    $('search').value = '';
    location.hash = '';
    setOrigin(me);
    map.easeTo({ center: [me.lon, me.lat], zoom: 11, offset: centreOffset() });
  }, e => { toast(''); failed(e); });
});

// ---------- Navigation ----------
function drawChips() {
  const scroll = $('chips').scrollLeft;
  const [name, ...others] = chosenNames();
  $('chips').replaceChildren(h('button', { class: 'chip', id: 'countries', type: 'button', 'aria-pressed': String(chosen.size > 0), 'aria-label': `Countries: ${chosenNames().join(', ') || 'all'}`, color: '#17304f', onclick: () => { location.hash = location.hash === '#countries' ? '' : 'countries'; } },
    h('span', {}, svg(ICONS.globe), !name ? 'All countries' : others.length ? `${name} + ${others.length}` : name)), ...Object.entries(CATS).map(([c, [label, , color, icon]]) =>
    h('button', { class: 'chip', type: 'button', 'aria-pressed': String(active.has(c)), color, onclick: () => { if (!active.delete(c)) active.add(c); refresh(); } }, h('span', {}, svg(icon), label))));
  $('chips').scrollLeft = scroll;
}
function refresh() {
  limit = PAGE;
  locationDenied = false;
  drawChips();
  drawPins();
  if (location.hash && !location.hash.startsWith('#area/')) location.hash = ''; else render();
}
function drawNav() {
  const fresh = post.box.got.filter(c => !c.seen).length, tab = inMail() ? 'mail' : inAlbum() ? 'saved' : '';
  const link = (to, icon, text, ...more) => h('a', { href: `#${to}`, 'aria-current': tab === to && 'page' }, svg(icon), text, ...more);
  $('nav').replaceChildren(link('', ICONS.map, 'Map'), link('saved', ICONS.starEmpty, 'Album'),
    link('mail', ICONS.mail, 'Mailbox', fresh > 0 && h('span', { class: 'count', 'aria-label': `${fresh} new` }, fresh)));
}
function render() {
  const onSaved = inAlbum();
  drawNav();
  $('near').hidden = going;
  const searching = !location.hash && !area && $('search').value.trim().length > 1;
  document.body.dataset.view = shownPlace ? (going || shownPlace.c === 'trail' ? 'trail' : 'place') : onSaved || inMail() ? 'saved' : searching ? 'search' : 'map';
  if (shownPlace) return going ? renderGo(shownPlace) : renderPlace(shownPlace);
  if (onSaved) return location.hash === '#saved' ? renderSaved() : renderYear();
  if (inMail()) {
    const [, page, id] = /^#(\w+)\/?(.*)$/.exec(location.hash);
    if (!cardsReady) return show('Mailbox', h('div', { class: 'spinner' }));
    if (page === 'friends' && post.online) watchFriends();
    return page === 'picture' ? renderPicture() : page === 'card' ? renderCard(id) : page === 'mail' || !post.online ? renderMail() : page === 'scan' ? renderScan() : renderFriends();
  }
  if (!dataReady) return;
  if (location.hash === '#countries') return renderCountries();
  if (locationDenied) return renderLocationHelp();
  if (area) return renderArea();
  if ($('search').value.trim().length > 1) return renderSearch($('search').value);
  renderNearby();
}
async function navigate() {
  if (location.hash === '#picture' && !draft) dropHash(); // the app was reopened, and an unsaved picture is not kept
  const [, view, id] = /^#(place|go)\/([nwr]\d+)$/.exec(location.hash) ?? [];
  let p = id && findPlace(id);
  if (id && !p) {
    if (!dataReady) return; // start() calls navigate again once the data is in
    try { await knownLoaded; if (!findPlace(id)) await load('more'); } catch {}
    p = findPlace(id);
    if (!p) { toast('That place could not be found.'); location.hash = ''; return; }
    if (location.hash !== `#${view}/${id}`) return;
  }
  const areaId = /^#area\/([NWR]\d+)$/.exec(location.hash)?.[1];
  let next = id ? area : null; // an open place keeps its area highlighted
  if (areaId) {
    if (!dataReady) return;
    const here = location.hash;
    next = areas.get(areaId);
    if (!next) {
      show('Finding area…', h('div', { class: 'skeleton' }));
      try { next = (await fetchAreas('lookup', { osm_ids: areaId }))[0]; } catch {}
      if (location.hash !== here) return;
    }
    if (!next?.geo) { toast('That area could not be loaded.'); location.hash = ''; return; }
  }
  const newArea = next && next !== area;
  area = next;
  drawArea();
  if (newArea) limit = PAGE;
  if (location.hash.startsWith('#card/')) cameFrom ||= '#mail';
  else if (!id && !inMail() || location.hash === '#mail') cameFrom = location.hash === '#countries' ? '' : location.hash;
  const changed = shownPlace !== (p || null) || going !== (view === 'go');
  going = view === 'go';
  shownPlace = p || null;
  if (changed) drawRoute([]);
  if (going) setSize('half');
  else if (p) {
    setSize(p.c === 'trail' ? 'half' : 'full');
    map.easeTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 12), offset: centreOffset() });
  } else if (area) {
    setSize('half');
    if (newArea) {
      const box = new LngLatBounds(), parts = area.geo.type === 'Polygon' ? [area.geo.coordinates] : area.geo.coordinates;
      for (const [ring] of parts) if (ring[0][0] > -32 && ring[0][1] > 27) for (const c of ring) box.extend(c); // without overseas islands
      map.fitBounds(box.isEmpty() ? area.box : box, { padding: padding() });
    }
  } else if (location.hash === '#countries') setSize('half');
  else if (inAlbum() || inMail() || $('search').value) setSize('full');
  else if (panel.dataset.size === 'full') setSize('half');
  drawPins();
  content.scrollTop = 0;
  render();
}
window.addEventListener('hashchange', () => {
  if (visits.at(-2) === location.hash) visits.pop(); else visits.push(location.hash);
  navigate();
});
let searchTimer;
$('search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    limit = PAGE;
    content.scrollTop = 0;
    locationDenied = false;
    dropHash();
    shownPlace = null;
    going = false;
    area = null;
    drawArea();
    cameFrom = '';
    setSize($('search').value.trim().length > 1 ? 'full' : 'half');
    drawRoute([]);
    drawPins();
    render();
  }, 150);
});
$('search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  clearTimeout(searchTimer); // Enter goes straight to the town, city or country
  e.target.blur();
  const text = e.target.value;
  if (text.trim().length < 2) return;
  dropHash();
  shownPlace = area = null;
  going = false;
  locationDenied = false;
  cameFrom = '';
  drawRoute([]); drawArea(); drawPins();
  findAreas(text);
});

// ---------- Introduction ----------
// On Android the installed app shares its storage with the browser, but the introduction should show in both.
const INTRO_STORE = matchMedia('(display-mode: standalone)').matches ? 'euro-guide-intro-app' : 'euro-guide-intro';
function showIntro() {
  import('./intro.js').then(({ openIntro }) => {
    openIntro({ h, svg, ICONS, CATS, postmark });
    try { localStorage.setItem(INTRO_STORE, 'seen'); } catch { /* it just shows again next time */ }
  }, () => toast('The introduction could not be loaded. Check your connection.'));
}

// ---------- Start ----------
async function start() {
  // A page that needs the postcards waits for them; the map does not.
  post.loadCards().catch(() => toast('Your pictures can’t be opened: this browser’s storage is blocked.')).then(async () => {
    cardsReady = true;
    if (inMail()) navigate();
    for (const place of new Map(post.mine().map(c => [c.place.id, c.place])).values()) await showOwnPicture(place);
    if (inAlbum() || shownPlace && !document.activeElement?.matches('textarea, input') && post.mine().some(c => c.place.id === shownPlace.id)) render();
    syncMail();
  });
  try {
    await load('notable');
  } catch {
    show('Places could not be loaded', emptyState('Places could not be loaded', 'Check your connection.', h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Try again')));
    setSize('half');
    return;
  }
  dataReady = true;
  knownLoaded = load('known').then(() => {
    drawPins();
    if (!shownPlace && !inAlbum() && !inMail()) render(); // an open place may have a note being typed
  }, () => toast('Some places could not be loaded. Reopen the app when you’re online.'));
  navigate();
  try { outlines = await getJson('data/countries.json'); } catch { return knownLoaded; } // the filter still works, only the fading is missing
  map.getSource('outlines')?.setData(outlines);
  if (chosen.size && !location.hash && !origin) fitCountries();
  await knownLoaded;
  prepareSearch();
  if (inAlbum()) render(); // now the country of every place is known
}
setSize('peek');
drawChips();
renderBanners();
render();
applyStyle();
// The offline copy is made last, so it does not slow down the first open.
if (!localStorage.getItem(INTRO_STORE) && !location.hash) showIntro(); // once, but not over a page opened from a link or a notification
navigator.serviceWorker?.addEventListener('message', e => {
  if (e.data !== 'new version') return;
  $('update').replaceChildren(svg(ICONS.down), 'New version available. Tap to update.');
  $('update').hidden = false;
});
$('update').addEventListener('click', () => { if (!draft || confirm('Update now? The postcard you are writing will be lost.')) location.reload(); });
start().finally(() => navigator.serviceWorker?.register('sw.js'));
