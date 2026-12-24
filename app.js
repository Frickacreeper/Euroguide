import { Map as MapView, Marker, NavigationControl, LngLatBounds, setWorkerUrl } from './vendor/maplibre-gl.js';
import { inArea, simplify, distanceKm, formatKm, fold, foldQuery, safeUrl, parseBackup } from './lib.js';

setWorkerUrl(new URL('vendor/maplibre-gl-worker.js', location.href).href);

const CATS = {
  castle: ['Castles', 'Castle or palace', '#8b1e3f', '<path d="M4 21V6h3v2h2V6h2v2h2V6h2v2h2V6h3v15h-6v-4a2 2 0 0 0-4 0v4z"/>'],
  trail: ['Trails', 'Hiking trail', '#2e7d4f', '<path d="M11 2h2v2h5.500L21 6.500 18.500 9H13v2.500h-2V9H5V4h6zM11 12h8v5h-6v5h-2v-5H5.500L3 14.500 5.500 12z"/>'],
  lake: ['Lakes', 'Lake', '#1976d2', '<path d="M3 7c3-3 6 3 9 0s6 3 9 0M3 12.500c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'],
  museum: ['Museums', 'Museum', '#3f51b5', '<path d="M12 2.500 3 7.500v2h18v-2zM5 11h2.500v6H5zM10.750 11h2.500v6h-2.500zM16.500 11H19v6h-2.500zM3 18.500h18V21H3z"/>'],
  church: ['Cathedrals', 'Cathedral or church', '#a8690a', '<path d="M11 2h2v2h2v2h-2v2.500l5 4V21h-4.500v-4a1.500 1.500 0 0 0-3 0v4H6v-8.500l5-4V6H9V4h2z"/>'],
  viewpoint: ['Viewpoints', 'Viewpoint', '#d84e00', '<path d="M5 5h4v4h6V5h4l2.500 10a4 4 0 1 1-8 1v-2.500h-3V16a4 4 0 1 1-8-1z"/>'],
  landmark: ['Landmarks', 'Landmark', '#00796b', '<path d="m12 2 3 4-1 11h-4L9 6zM7 18h10v3H7z"/>'],
};
const ICONS = {
  star: '<path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9z"/>',
  starEmpty: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900-4.300-4.100 5.900-.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  check: '<path d="m4 12.500 5.500 5.500L20 7" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  go: '<path d="m12 2 8 19-8-4-8 4z"/>',
  back: '<path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  locate: '<path d="M12 1v5m0 12v5M1 12h5m12 0h5M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.500"/>',
  clock: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3.500 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  link: '<path d="M10 14 20 4m-6 0h6v6M18 14v6H4V6h6" fill="none" stroke="currentColor" stroke-width="2"/>',
  area: '<path d="M12 2.500 20.500 8 18 20 7 21.500 3 11z" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-dasharray="4 2.500"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};
const DIFFICULTY = {
  strolling: 'Easy walk', hiking: 'Easy (T1)', mountain_hiking: 'Moderate (T2)', demanding_mountain_hiking: 'Demanding (T3)',
  alpine_hiking: 'Alpine (T4)', demanding_alpine_hiking: 'Difficult alpine (T5)', difficult_alpine_hiking: 'Very difficult alpine (T6)',
};
const GERMANY = [[5.8, 47.2], [15.1, 55.1]];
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
let showAll = false, moreLoaded, dataReady = false;
let origin = null; // { lat, lon, kind: 'me' | 'point' }; null means the map centre
let limit = PAGE, savedTab = 'want', locationDenied = false, shownPlace = null;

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
const backupText = () => JSON.stringify({ app: 'travel-map', saved }, (k, v) => k === 'key' ? undefined : v); // key is only the search text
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
async function load(file) {
  const res = await fetch(`data/${file}.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  for (const p of await res.json()) {
    p.key = fold([p.n, p.e, p.we].filter(Boolean).join(' | '));
    places.set(p.id, p);
  }
}
const loadMore = () => moreLoaded ??= load('more').catch(e => { moreLoaded = undefined; throw e; });
async function setShowAll(on) {
  if (on) {
    toast('Loading all places…');
    try { await loadMore(); toast(''); } catch { toast('Could not load all places. Check your connection.'); render(); return; }
  }
  showAll = on;
  refresh();
}
const notableIds = new Set();
const visible = p => (showAll || notableIds.has(p.id)) && (!active.size || active.has(p.c));
const findPlace = id => places.get(id) ?? saved[id]?.place;

// ---------- Wikipedia and trail routes ----------
const wikiOf = p => p.we ? ['en', p.we] : p.wd ? ['de', p.wd] : null;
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
      if (s.thumbnail) await keep(s.thumbnail.source);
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
    // About 15 m for a city, 450 m for Germany. Islands too small to draw at that scale are dropped.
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
  try { found = await fetchAreas('search', { q: text.trim(), limit: 8, layer: 'address', viewbox: '5.8,55.1,15.1,47.2' }); } catch {
    if (same()) show('Area search', h('div', { class: 'banner' }, navigator.onLine ? 'The area search is not responding.' : 'Finding a new area needs internet.', h('button', { class: 'btn', type: 'button', onclick: () => findAreas(text) }, 'Try again')));
    return;
  }
  if (!same()) return;
  if (found.length === 1) { openArea(found[0]); return; }
  if (!found.length) { toast(`No town, city or country called “${text.trim()}”.`); limit = PAGE; render(); return; }
  show('Which one?', backToResults(),
    h('ul', { class: 'list' }, found.map(a => h('li', { class: 'card', color: '#5e35b1' },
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
    h('div', { class: 'row-head' }, h('span', {}, 'Best known first'), showAllSwitch()),
    h('button', { class: 'btn', style: 'margin-bottom:10px', type: 'button', onclick: () => { $('search').value = ''; location.hash = ''; } }, 'Clear area'),
    h('p', { class: 'sub' }, area.detail),
    list.length ? h('ul', { class: 'list' }, list.map(p => card(p, origin?.kind === 'me' ? origin : null)))
      : h('div', { class: 'empty' }, h('b', {}, 'No places here'), 'Travel Map only has places in Germany so far. Inside Germany, try Show all or other categories.'),
    moreButton(inside.length));
  loadThumbs(list);
}

const thumbs = new Map();
async function loadThumbs(list) {
  await Promise.all(['en', 'de'].map(async lang => {
    const want = list.filter(p => wikiOf(p)?.[0] === lang && !thumbs.has(p.id));
    for (let i = 0; i < want.length; i += 50) {
      const batch = want.slice(i, i + 50);
      const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: 120, pilimit: 50, titles: batch.map(p => wikiOf(p)[1]).join('|') });
      try {
        const { query } = await getJson(`https://${lang}.wikipedia.org/w/api.php?${q}`);
        const src = new Map(query.pages.map(x => [x.title, x.thumbnail?.source]));
        for (const p of batch) thumbs.set(p.id, src.get(wikiOf(p)[1]));
      } catch { return; }
    }
  }));
  for (const el of document.querySelectorAll('.thumb[data-id]')) {
    const src = thumbs.get(el.dataset.id);
    if (src && !el.querySelector('img')) el.append(photo(src));
    if (el.querySelector('img')) el.querySelector('svg')?.remove();
  }
}
function photo(src) {
  return h('img', { src, alt: '', loading: 'lazy', crossorigin: 'anonymous', onerror: e => e.target.remove() });
}

// ---------- Panel ----------
const panel = $('panel'), content = $('content');
const isWide = () => matchMedia('(min-width: 900px)').matches;
function setSize(size) {
  panel.dataset.size = size;
  $('handle').setAttribute('aria-expanded', size !== 'peek');
}
let drag;
$('handle').addEventListener('pointerdown', e => {
  if (isWide()) return;
  drag = { y: e.clientY, h: panel.offsetHeight, moved: false };
  $('handle').setPointerCapture(e.pointerId);
});
$('handle').addEventListener('pointermove', e => {
  if (!drag || Math.abs(e.clientY - drag.y) < 6 && !drag.moved) return;
  drag.moved = true;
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

function card(p, from, note) {
  const [, label, color, icon] = CATS[p.c], s = saved[p.id];
  const bits = [label, p.d && `${p.d} km long`, from && `${formatKm(distanceKm(from, p))} away`, s?.visited && 'Visited'];
  const star = h('button', { class: 'star', type: 'button', 'aria-pressed': String(!!s?.want), 'aria-label': `Save ${p.n}`, onclick: () => {
    update(p, { want: !saved[p.id]?.want });
    const on = !!saved[p.id]?.want;
    star.setAttribute('aria-pressed', on);
    star.replaceChildren(svg(on ? ICONS.star : ICONS.starEmpty));
  } }, svg(s?.want ? ICONS.star : ICONS.starEmpty));
  return h('li', { class: `card${s?.visited ? ' visited' : ''}`, color },
    h('button', { class: 'open', type: 'button', onclick: () => { location.hash = `place/${p.id}`; } },
      h('span', { class: 'thumb', 'data-id': p.id }, svg(icon), thumbs.get(p.id) && photo(thumbs.get(p.id))),
      h('span', {}, h('b', {}, p.e ?? p.n), h('span', { class: 'sub' }, bits.filter(Boolean).join(' · ')), note && h('span', { class: 'note' }, note))),
    star);
}
function show(title, ...nodes) {
  $('handle-text').textContent = title;
  content.replaceChildren(...nodes.flat().filter(Boolean));
}
const moreButton = total => total > limit && h('button', { class: 'btn', style: 'width:100%;margin-top:10px', type: 'button', onclick: () => { limit += PAGE; render(); } }, 'Show more');

const showAllSwitch = () => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: showAll, onchange: e => setShowAll(e.target.checked) }), 'Show all');

function renderNearby() {
  const c = map.getCenter();
  const from = origin ?? { lat: c.lat, lon: c.lng };
  const near = [];
  for (const p of places.values()) if (visible(p)) { const d = distanceKm(from, p); if (d <= 25) near.push([d, p]); }
  near.sort((a, b) => a[0] - b[0]);
  const list = near.slice(0, limit).map(x => x[1]);
  const where = !origin ? 'the map centre' : origin.kind === 'me' ? 'you' : 'your chosen point';
  show(`${near.length.toLocaleString('en')} place${near.length === 1 ? '' : 's'} nearby`,
    h('div', { class: 'row-head' }, h('span', {}, `Within 25 km of ${where}`), showAllSwitch()),
    origin && h('button', { class: 'btn', style: 'margin-bottom:10px', type: 'button', onclick: () => setOrigin(null) }, 'Use map centre instead'),
    list.length ? h('ul', { class: 'list' }, list.map(p => card(p, from)))
      : h('div', { class: 'empty' }, h('b', {}, 'Nothing here yet'), 'Move the map, choose other categories, or turn on Show all.'),
    moreButton(near.length));
  if (isWide() || panel.dataset.size !== 'peek') loadThumbs(list);
}

function renderSearch(text) {
  const queries = foldQuery(text.trim());
  const hits = [];
  for (const p of places.values()) {
    if (!showAll && !notableIds.has(p.id)) continue;
    const at = Math.max(...queries.map(q => p.key.startsWith(q) ? 2 : p.key.includes(q) ? 1 : 0));
    if (at) hits.push([at * 40 + (p.r ?? 0), p]);
  }
  hits.sort((a, b) => b[0] - a[0]);
  const list = hits.slice(0, limit).map(x => x[1]);
  const all = !showAll && h('button', { class: 'btn', style: 'width:100%;margin-top:10px', type: 'button', onclick: () => setShowAll(true) }, 'Also search lesser-known places');
  show(`${hits.length.toLocaleString('en')} result${hits.length === 1 ? '' : 's'}`,
    h('button', { class: 'btn area-find', type: 'button', onclick: () => findAreas(text) }, svg(ICONS.area), h('span', {}, `Show “${text.trim()}” as a town, city or country`)),
    list.length ? h('ul', { class: 'list' }, list.map(p => card(p, origin)))
      : h('div', { class: 'empty' }, h('b', {}, `No results for “${text.trim()}”`), 'Check the spelling or try the German name.'),
    moreButton(hits.length), all);
  loadThumbs(list);
}

function renderSaved() {
  const all = Object.values(saved);
  const list = all.filter(s => savedTab === 'visited' ? s.visited : s.want && !s.visited);
  const tab = (id, label) => h('button', { type: 'button', 'aria-pressed': String(savedTab === id), onclick: () => { savedTab = id; render(); } }, label);
  show('Saved places',
    h('div', { class: 'tabs' }, tab('want', 'Want to go'), tab('visited', 'Visited')),
    h('div', { class: 'actions' },
      h('button', { class: 'btn', type: 'button', onclick: exportBackup }, 'Export backup'),
      h('button', { class: 'btn', type: 'button', onclick: () => $('import-file').click() }, 'Import backup')),
    list.length ? h('ul', { class: 'list' }, list.map(s => card(s.place, origin, s.note)))
      : h('div', { class: 'empty' }, h('b', {}, savedTab === 'want' ? 'No saved places yet' : 'Nothing visited yet'),
        savedTab === 'want' ? 'Tap the star on any place to keep it here.' : 'Open a place and choose Mark as visited.'));
  loadThumbs(list.map(s => s.place));
}
function exportBackup() {
  const url = URL.createObjectURL(new Blob([backupText()], { type: 'application/json' }));
  h('a', { href: url, download: `travel-map-backup-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
$('import-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let incoming;
  try { incoming = parseBackup(await file.text(), Object.keys(CATS)); } catch { toast('That file is not a Travel Map backup.'); return; }
  const before = { ...saved };
  for (const [id, s] of Object.entries(incoming)) {
    const mine = saved[id];
    saved[id] = mine ? { ...mine, want: mine.want || s.want, visited: mine.visited || s.visited, note: mine.note || s.note } : s;
  }
  if (!writeSaved()) { saved = before; return; }
  toast(`Imported ${Object.keys(incoming).length} places. Your existing notes were kept.`);
  render(); drawPins();
});

function renderPlace(p) {
  const [, label, color, icon] = CATS[p.c], trail = p.c === 'trail', w = wikiOf(p);
  const from = origin?.kind === 'me' ? origin : null;
  const away = from && `${formatKm(distanceKm(from, p))} away`;
  const hero = h('div', { class: 'hero' }, svg(icon));
  const about = h('div', {}, w && h('div', { class: 'skeleton' }));
  const length = h('span', {}, p.d ? `${p.d} km` : 'Length unknown');
  const status = h('div', {});
  const actions = h('div', { class: 'actions' });
  const drawActions = () => {
    const s = saved[p.id];
    actions.replaceChildren(
      h('a', { class: 'btn primary', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}` }, svg(ICONS.go), 'Directions'),
      h('button', { class: `btn${s?.want ? ' saved' : ''}`, type: 'button', 'aria-pressed': String(!!s?.want), onclick: () => { update(p, { want: !saved[p.id]?.want }); drawActions(); } }, svg(s?.want ? ICONS.star : ICONS.starEmpty), s?.want ? 'Saved' : 'Save'),
      h('button', { class: `btn${s?.visited ? ' done' : ''}`, type: 'button', 'aria-pressed': String(!!s?.visited), onclick: () => { update(p, { visited: !saved[p.id]?.visited }); drawActions(); } }, svg(ICONS.check), s?.visited ? 'Visited' : 'Mark as visited'));
  };
  drawActions();
  const site = p.u && safeUrl(p.u);
  show(label,
    h('div', { color },
      h('button', { class: 'btn', style: 'margin-bottom:10px', type: 'button', onclick: closePlace }, svg(ICONS.back), 'Back'),
      !trail && hero,
      h('h1', {}, p.e ?? p.n),
      p.e && h('div', { class: 'sub' }, p.n),
      h('div', { class: 'sub' }, trail ? [length, p.s && ` · ${DIFFICULTY[p.s] ?? p.s}`, away && ` · middle of route ${away}`] : [label, away].filter(Boolean).join(' · ')),
      status, actions,
      trail && h('div', { class: 'banner' }, 'Always check local trail conditions before heading out. In March, higher routes can be snowy or closed.'),
      about,
      p.h && h('p', { class: 'fact' }, svg(ICONS.clock), h('span', {}, p.h.replace(/;\s*/g, '\n').split('\n').flatMap((l, i) => i ? [h('br'), l] : [l]), h('span', { class: 'sub' }, h('br'), 'Hours may be out of date. Check before you go.'))),
      site && h('p', { class: 'fact' }, svg(ICONS.link), h('a', { href: site, target: '_blank', rel: 'noopener' }, new URL(site).hostname)),
      h('h2', {}, h('label', { for: 'note' }, 'Notes')),
      noteBox(p)));
  content.scrollTop = 0;
  if (saved[p.id]?.want || saved[p.id]?.visited) keepOffline(p); // fills in anything that failed when it was saved

  const current = () => shownPlace === p;
  if (w) getJson(summaryUrl(w)).then(s => {
    if (!current()) return;
    if (s.thumbnail) hero.append(photo(s.thumbnail.source));
    about.replaceChildren(h('p', { lang: w[0] }, s.extract ?? ''),
      h('p', { class: 'sub' }, h('a', { href: `https://${w[0]}.wikipedia.org/wiki/${encodeURIComponent(w[1].replace(/ /g, '_'))}`, target: '_blank', rel: 'noopener' }, 'Text and photo from Wikipedia'), ' (CC BY-SA)'));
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
function noteBox(p) {
  return h('textarea', { id: 'note', placeholder: 'For example: book tickets', oninput: e => update(p, { note: e.target.value }) }, saved[p.id]?.note ?? '');
}
let cameFrom = '';
const closePlace = () => { location.hash = cameFrom; };

// ---------- Banners ----------
function renderBanners() {
  $('banners').replaceChildren(...[
    !navigator.onLine && h('div', { class: 'banner' }, 'You’re offline. Saved places and the place list work; the map and new photos may not.'),
    locationDenied && h('div', { class: 'banner error' }, 'Your location isn’t available. Allow location for this site in your browser, or',
      h('button', { class: 'btn', type: 'button', onclick: () => { locationDenied = false; renderBanners(); setOrigin(null); } }, 'Use map centre')),
  ].filter(Boolean));
}
window.addEventListener('online', renderBanners);
window.addEventListener('offline', () => { renderBanners(); toast('You’re offline'); });

// ---------- Map ----------
const dark = matchMedia('(prefers-color-scheme: dark)');
const blank = () => ({ version: 8, sources: {}, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', layers: [{ id: 'background', type: 'background', paint: { 'background-color': dark.matches ? '#1d2722' : '#e8efe6' } }] });
async function baseStyle() {
  try {
    const style = await getJson(`https://tiles.openfreemap.org/styles/${dark.matches ? 'dark' : 'liberty'}`);
    style.layers = style.layers.filter(l => !l.id.startsWith('poi_')); // our pins replace the map's own
    return style;
  } catch { return blank(); }
}
const map = new MapView({ container: 'map', style: blank(), bounds: GERMANY, fitBoundsOptions: { padding: 20 }, attributionControl: { compact: true, customAttribution: '© OpenStreetMap contributors' }, dragRotate: false, pitchWithRotate: false });
map.touchZoomRotate.disableRotation();
map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

function pinImage(name, color, icon, star) {
  const img = new Image(64, 80);
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="80" viewBox="0 0 32 40"><path d="M16 39C9 29 2 23.500 2 15.500a14 14 0 0 1 28 0C30 23.500 23 29 16 39z" fill="${color}" stroke="#fff" stroke-width="1.500"/><g transform="translate(7.500 7) scale(.71)" color="#fff" fill="#fff">${icon}</g>${star ? `<circle cx="25" cy="7" r="6.500" fill="#fff"/><g transform="translate(19.500 1.500) scale(.46)" fill="#e08a00">${ICONS.star}</g>` : ''}</svg>`;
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
  await Promise.all(Object.entries(CATS).flatMap(([c, [, , color, icon]]) => [
    // The tm- prefix avoids the base map's own icons, which include "castle" and "museum".
    pinImage(`tm-${c}`, color, icon), pinImage(`tm-${c}-star`, color, icon, true), pinImage(`tm-${c}-visited`, '#78909c', icon)]));
  map.addSource('area', { type: 'geojson', data: collection([]) });
  const areaColor = dark.matches ? '#b39ddb' : '#5e35b1';
  map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': areaColor, 'fill-opacity': .12 } });
  map.addLayer({ id: 'area-line', type: 'line', source: 'area', layout: { 'line-join': 'round' }, paint: { 'line-color': areaColor, 'line-width': 3.5 } });
  map.addSource('route', { type: 'geojson', data: route });
  map.addLayer({ id: 'route-edge', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1f7a45', 'line-width': 4 } });
  map.addSource('places', { type: 'geojson', data: collection([]), cluster: true, clusterRadius: 55, clusterMaxZoom: 12 });
  map.addSource('saved', { type: 'geojson', data: collection([]) });
  map.addLayer({ id: 'clusters', type: 'circle', source: 'places', filter: ['has', 'point_count'], paint: { 'circle-color': '#246b42', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2, 'circle-radius': ['step', ['get', 'point_count'], 16, 50, 20, 500, 25] } });
  map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'places', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
  const pin = (image, extra) => ({ 'icon-image': image, 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 11, ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, .2], 'text-optional': true, 'text-max-width': 9, ...extra });
  const text = dark.matches ? { 'text-color': '#fff', 'text-halo-color': '#111', 'text-halo-width': 1.5 } : { 'text-color': '#14201a', 'text-halo-color': '#fff', 'text-halo-width': 1.5 };
  map.addLayer({ id: 'pins', type: 'symbol', source: 'places', filter: ['!', ['has', 'point_count']], layout: pin(['concat', 'tm-', ['get', 'c']], { 'symbol-sort-key': ['get', 'r'] }), paint: text });
  map.addLayer({ id: 'saved', type: 'symbol', source: 'saved', layout: pin(['get', 'icon']), paint: { ...text, 'icon-opacity': ['case', ['get', 'visited'], .75, 1] } });
  mapReady = true;
  drawArea();
  drawPins();
}
let mapReady = false, route = collection([]);

function drawPins() {
  if (!mapReady) return;
  const inSaved = location.hash === '#saved';
  const mine = Object.values(saved).filter(s => s.want || s.visited);
  const mineIds = new Set(mine.map(s => s.place.id));
  const others = inSaved ? [] : [...places.values()].filter(p => visible(p) && !mineIds.has(p.id));
  // An opened place always gets its own pin, even when filters or clusters would hide it.
  if (shownPlace && !mineIds.has(shownPlace.id)) mine.push({ place: shownPlace });
  map.getSource('places').setData(collection(others.map(p => feature(p))));
  map.getSource('saved').setData(collection(mine.map(s => feature(s.place, { visited: !!s.visited, icon: `tm-${s.place.c}` + (s.visited ? '-visited' : s.want ? '-star' : '') }))));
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
const padding = () => isWide() ? 60 : { top: 130, left: 30, right: 30, bottom: Math.round(innerHeight * (panel.dataset.size === 'peek' ? 0.12 : 0.5)) };

map.on('click', async e => {
  if (!mapReady) return;
  const { x, y } = e.point;
  const hit = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['saved', 'pins', 'clusters'] })[0];
  if (!hit) {
    if (location.hash.startsWith('#area/')) return; // keep the highlighted area until it is cleared
    if (shownPlace) { closePlace(); return; }
    if (location.hash) { location.hash = ''; return; }
    setOrigin({ lat: e.lngLat.lat, lon: e.lngLat.lng, kind: 'point' });
  } else if (hit.layer.id === 'clusters') {
    const zoom = await map.getSource('places').getClusterExpansionZoom(hit.properties.cluster_id);
    map.easeTo({ center: hit.geometry.coordinates, zoom });
  } else location.hash = `place/${hit.properties.id}`;
});
for (const l of ['pins', 'saved', 'clusters']) {
  map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
}
map.on('moveend', () => { if (dataReady && !origin && !location.hash && !$('search').value.trim()) { limit = PAGE; renderNearby(); } });
dark.addEventListener('change', () => { mapReady = false; applyStyle(); });

let originMarker;
function setOrigin(o) {
  origin = o;
  originMarker?.remove();
  originMarker = o && new Marker({ color: o.kind === 'me' ? '#1769c2' : '#14201a', scale: .8 }).setLngLat([o.lon, o.lat]).addTo(map);
  limit = PAGE;
  if (panel.dataset.size === 'peek') setSize('half');
  render();
}
$('near').append(svg(ICONS.locate), 'Near me');
$('near').addEventListener('click', () => {
  const failed = () => { locationDenied = true; renderBanners(); if (panel.dataset.size === 'peek') setSize('half'); };
  if (!navigator.geolocation) return failed();
  toast('Finding your location…');
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    toast('');
    locationDenied = false;
    renderBanners();
    $('search').value = '';
    location.hash = '';
    setOrigin({ lat: coords.latitude, lon: coords.longitude, kind: 'me' });
    map.easeTo({ center: [coords.longitude, coords.latitude], zoom: 11, offset: centreOffset() });
  }, () => { toast(''); failed(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
});

// ---------- Navigation ----------
function drawChips() {
  const chip = (label, on, onclick, color, icon) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(on), color: color ?? '#246b42', onclick }, icon && svg(icon), label);
  const scroll = $('chips').scrollLeft;
  $('chips').replaceChildren(chip('All', !active.size, () => { active.clear(); refresh(); }),
    ...Object.entries(CATS).map(([c, [label, , color, icon]]) => chip(label, active.has(c), () => { if (!active.delete(c)) active.add(c); refresh(); }, color, icon)));
  $('chips').scrollLeft = scroll;
}
function refresh() {
  limit = PAGE;
  drawChips();
  drawPins();
  if (location.hash && !location.hash.startsWith('#area/')) location.hash = ''; else render();
}
function render() {
  const onSaved = location.hash === '#saved';
  $('nav').replaceChildren(
    h('a', { href: '#', 'aria-current': !onSaved && 'page' }, svg(ICONS.map), 'Map'),
    h('a', { href: '#saved', 'aria-current': onSaved && 'page' }, svg(ICONS.star), 'Saved'));
  if (shownPlace) return renderPlace(shownPlace);
  if (onSaved) return renderSaved();
  if (!dataReady) return;
  if (area) return renderArea();
  if ($('search').value.trim().length > 1) return renderSearch($('search').value);
  renderNearby();
}
async function navigate() {
  const id = /^#place\/([nwr]\d+)$/.exec(location.hash)?.[1];
  let p = id && findPlace(id);
  if (id && !p) {
    if (!dataReady) return; // start() calls navigate again once the data is in
    try { await loadMore(); } catch {}
    p = findPlace(id);
    if (!p) { toast('That place could not be found.'); location.hash = ''; return; }
    if (location.hash !== `#place/${id}`) return;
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
  if (!id) cameFrom = location.hash;
  const changed = shownPlace !== (p || null);
  shownPlace = p || null;
  if (changed) drawRoute([]);
  if (p) {
    setSize(p.c === 'trail' ? 'half' : 'full');
    map.easeTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 12), offset: centreOffset() });
  } else if (area) {
    setSize('half');
    if (newArea) map.fitBounds(area.box, { padding: padding() });
  } else if (location.hash === '#saved' || $('search').value) setSize('full');
  else if (panel.dataset.size === 'full') setSize('half');
  drawPins();
  render();
}
window.addEventListener('hashchange', navigate);
let searchTimer;
$('search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    limit = PAGE;
    if (location.hash) history.replaceState(null, '', location.pathname);
    shownPlace = null;
    area = null;
    drawArea();
    cameFrom = '';
    setSize('half');
    drawRoute([]);
    render();
  }, 150);
});
$('search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  clearTimeout(searchTimer); // Enter goes straight to the town, city or country
  e.target.blur();
  const text = e.target.value;
  if (text.trim().length < 2) return;
  if (location.hash) history.replaceState(null, '', location.pathname);
  shownPlace = area = null;
  cameFrom = '';
  drawRoute([]); drawArea(); drawPins();
  findAreas(text);
});

// ---------- Start ----------
async function start() {
  try {
    await load('notable');
  } catch {
    show('Places could not be loaded', h('div', { class: 'empty' }, h('b', {}, 'Places could not be loaded'), 'Check your connection.', h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Try again')));
    setSize('half');
    return;
  }
  for (const id of places.keys()) notableIds.add(id);
  dataReady = true;
  navigate();
}
setSize('peek');
drawChips();
renderBanners();
render();
applyStyle();
start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
