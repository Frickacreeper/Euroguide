// Downloads Germany's sights and trails into data/. Run: npm run data
// Raw replies are kept in .cache/ so a failed run can resume; delete that folder for a full refresh.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseKm, safeUrl, simplify } from '../lib.js';

const root = new URL('../', import.meta.url);
const cache = new URL('.cache/', root);
await mkdir(cache, { recursive: true });
const headers = { 'User-Agent': 'travel-map-build/1.0', Accept: 'application/json' };

async function cached(name, run) {
  const file = new URL(`${name}.json`, cache);
  try { return JSON.parse(await readFile(file, 'utf8')); } catch {}
  const t = Date.now();
  const data = await run();
  await writeFile(file, JSON.stringify(data));
  console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(0)}s`);
  return data;
}

async function post(url, params) {
  for (let i = 0; ; i++) {
    let why;
    try {
      const res = await fetch(url, { method: 'POST', headers, body: new URLSearchParams(params), signal: AbortSignal.timeout(300000) });
      const text = await res.text();
      if (res.ok) {
        const data = JSON.parse(text);
        if (!data.remark) return data; // Overpass reports a timed-out query as a remark on a 200 reply
        why = data.remark;
      } else why = `HTTP ${res.status}`;
    } catch (e) { why = e.message; }
    if (i === 9) throw new Error(`${url}: ${why}`);
    const wait = Math.min(300, 10 * 2 ** i); // the free servers ask for doubling waits when they are full
    console.log(`${why}, retrying in ${wait}s`);
    await new Promise(r => setTimeout(r, wait * 1000));
  }
}

async function pool(jobs, size) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < jobs.length) { const i = next++; results[i] = await jobs[i](); }
  }));
  return results;
}

const overpass = (name, body, out = 'out tags center qt;') => () => cached(name, () =>
  post('https://overpass-api.de/api/interpreter', { data: `[out:json][timeout:240];area(3600051477)->.a;${body}${out}` }));

// Order matters: a castle that is also a museum is listed once, as a castle.
const queries = [
  ['castle', 'castles', 'nwr(area.a)[historic~"^(castle|palace)$"][name];'],
  ['church', 'churches', '(nwr(area.a)[amenity=place_of_worship][religion=christian][name][wikipedia];nwr(area.a)[building=cathedral][name];);'],
  ['museum', 'museums', 'nwr(area.a)[tourism=museum][name];'],
  ['lake', 'lakes', '(nwr(area.a)[natural=water][water=lake][name];nwr(area.a)[natural=water][water!~"^(river|canal|stream|lock|moat)$"][name][wikidata];);'],
  ['viewpoint', 'viewpoints', 'nwr(area.a)[tourism=viewpoint][name];'],
  ['landmark', 'landmarks', '(nwr(area.a)[tourism=attraction][name][!attraction][!zoo];nwr(area.a)[historic=monument][name][wikidata];);'],
  ['trail', 'trails-major', 'rel(area.a)[route=hiking][name][network~"^(iwn|nwn|rwn)$"];'],
  ['trail', 'trails-local', 'rel(area.a)[route=hiking][name][network!~"^(iwn|nwn|rwn)$"];'],
];
const replies = await pool(queries.map(([, name, q]) => overpass(name, q)), 2);

// Long trails made of stages have no centre of their own: use the stage nearest the middle.
const trails = [...replies[6].elements, ...replies[7].elements];
const orphans = trails.filter(e => !e.center).map(e => e.id);
if (orphans.length) {
  const parents = await overpass('trail-parents', `rel(id:${orphans});`, 'out body qt;')();
  const stages = await overpass('trail-stages', `rel(id:${orphans})->.p;rel(r.p);`, 'out ids center qt;')();
  const centre = new Map([...trails, ...stages.elements].filter(e => e.center).map(e => [e.id, e.center]));
  const members = new Map(parents.elements.map(e => [e.id, e.members ?? []]));
  for (const e of trails) if (!e.center) {
    const cs = (members.get(e.id) ?? []).map(m => centre.get(m.ref)).filter(Boolean);
    e.center = cs[cs.length >> 1];
  }
}

const qid = t => /^Q\d+/.exec(t.wikidata ?? '')?.[0];
const ids = [...new Set(replies.flatMap(r => r.elements.map(e => qid(e.tags))).filter(Boolean))].sort();
const chunks = [];
for (let i = 0; i < ids.length; i += 400) chunks.push(ids.slice(i, i + 400));
const wiki = new Map();
const facts = await pool(chunks.map((c, i) => () => cached(`wikidata-geo-${i}-${c[0]}`, () => post('https://query.wikidata.org/sparql', {
  format: 'json',
  query: `SELECT ?i ?n ?en ?we ?wd ?geo { VALUES ?i {${c.map(q => `wd:${q}`).join(' ')}} ?i wikibase:sitelinks ?n. BIND(EXISTS { ?i wdt:P625 [] } AS ?geo)
    OPTIONAL { ?i rdfs:label ?en. FILTER(LANG(?en)="en") }
    OPTIONAL { ?we schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>. }
    OPTIONAL { ?wd schema:about ?i; schema:isPartOf <https://de.wikipedia.org/>. } }`,
}))), 3);
const title = v => v && decodeURIComponent(v.value.split('/wiki/')[1]).replace(/_/g, ' ');
for (const f of facts) for (const b of f.results.bindings)
  wiki.set(b.i.value.split('/').pop(), { r: +b.n.value, e: b.en?.value, we: title(b.we), wd: title(b.wd), geo: b.geo.value === 'true' });

const seen = new Set(), notable = [], rest = [];
let noPosition = 0;
queries.forEach(([c], i) => {
  for (const e of replies[i].elements) {
    const t = e.tags, at = e.center ?? e;
    // Some places link to a topic ("museum", "common buzzard") instead of themselves; topics have no coordinates.
    const linked = qid(t), q = c === 'trail' || wiki.get(linked)?.geo ? linked : undefined;
    if (at.lat === undefined) { noPosition++; continue; }
    const id = e.type[0] + e.id;
    if (seen.has(id) || (c !== 'trail' && q && seen.has(q))) continue;
    seen.add(id);
    if (c !== 'trail' && q) seen.add(q);
    const w = wiki.get(q) ?? {};
    // Trail stages share their parent trail's Wikipedia entry, so its title would hide the stage name.
    const english = c === 'trail' ? t['name:en'] : w.we ?? t['name:en'] ?? w.e;
    const p = {
      id, c, n: t.name.trim(), lat: +at.lat.toFixed(5), lon: +at.lon.toFixed(5),
      e: english && english !== t.name ? english : undefined,
      we: w.we, wd: w.wd ?? (/^de:(.+)/.exec(t.wikipedia ?? '')?.[1]), r: w.r,
      h: t.opening_hours, u: safeUrl(t.website ?? t['contact:website'] ?? ''),
      d: c === 'trail' ? parseKm(t.distance) : undefined,
      s: c === 'trail' ? t.sac_scale ?? t.difficulty : undefined,
    };
    const isNotable = c === 'church' ? t.building === 'cathedral' || w.r >= 4
      : c === 'trail' ? i === 6 || !!q
      : !!q || !!t.wikipedia;
    (isNotable ? notable : rest).push(p);
  }
});

for (const [name, list] of [['notable', notable], ['more', rest]]) {
  if (list.length < 5000) throw new Error(`${name}: only ${list.length} places, keeping the old file`);
  const text = JSON.stringify(list);
  await writeFile(new URL(`data/${name}.json`, root), text);
  const counts = {};
  for (const p of list) counts[p.c] = (counts[p.c] ?? 0) + 1;
  console.log(name, list.length, `${(text.length / 1e6).toFixed(1)} MB`, counts);
}
console.log('skipped without a position:', noPosition);

// Routes of the major trails ship with the app, because the live route service is often busy.
// shortcut: follows stages one level deep; deeper trails fall back to the live service in the app
const major = replies[6].elements.map(e => e.id).sort((a, b) => a - b), batches = [];
for (let i = 0; i < major.length; i += 100) batches.push(major.slice(i, i + 100));
await mkdir(new URL('data/routes/', root), { recursive: true });
let routeCount = 0;
await pool(batches.map((ids, i) => async () => {
  const batch = await cached(`routes-${i}-${ids[0]}`, async () => {
    const { elements } = await post('https://overpass-api.de/api/interpreter', { data:
      `[out:json][timeout:240];rel(id:${ids})->.p;(.p;rel(r.p);)->.q;.q out skel qt;way(r.q);out skel geom qt;` });
    const ways = new Map(), rels = new Map();
    for (const e of elements) {
      if (e.type === 'relation') rels.set(e.id, e.members ?? []);
      else if (e.geometry) ways.set(e.id, simplify(e.geometry.filter(Boolean).map(g => [+g.lon.toFixed(5), +g.lat.toFixed(5)]), 8));
    }
    return ids.map(id => {
      const refs = new Set((rels.get(id) ?? []).flatMap(m => m.type === 'relation' ? rels.get(m.ref) ?? [] : [m]).filter(m => m.type === 'way').map(m => m.ref));
      return [id, [...refs].map(r => ways.get(r)).filter(l => l?.length > 1)];
    });
  });
  // Saved batch by batch, so the app can use what has arrived so far.
  for (const [id, lines] of batch) if (lines.length) { await writeFile(new URL(`data/routes/r${id}.json`, root), JSON.stringify(lines)); routeCount++; }
}), 1);
console.log(`routes: ${routeCount} of ${major.length}`);
