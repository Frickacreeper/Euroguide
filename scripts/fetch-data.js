// Downloads one country's sights and trails into data/. Run: npm run data -- de (or fr, ch, at, es)
// Raw replies are kept in .cache/ so a failed run can resume; delete that folder for a full refresh.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { distanceKm, fold, parseKm, safeUrl, simplify } from '../lib.js';

const root = new URL('../', import.meta.url);
const COUNTRIES = { // OpenStreetMap area, and the Wikipedia languages used when there is no English article
  de: { area: 3600051477, langs: ['de'] },
  fr: { area: 3601403916, langs: ['fr'] }, // mainland France and Corsica
  ch: { area: 3600051701, langs: ['de', 'fr', 'it'] },
  at: { area: 3600016239, langs: ['de'] },
  es: { area: 3601311341, langs: ['es', 'ca'], nature: 15 }, // with the Balearic and Canary Islands
};
// Another public server can be used when the main one is down: OVERPASS=https://overpass.private.coffee/api/interpreter
const OVERPASS = process.env.OVERPASS ?? 'https://overpass-api.de/api/interpreter';
const code = process.argv[2], country = COUNTRIES[code];
if (!country) throw new Error(`Choose a country: ${Object.keys(COUNTRIES).join(', ')}`);
const field = lang => lang === 'es' ? 'ws' : `w${lang[0]}`; // the app reads local article titles from wd, wf, wi, ws and wc; we is English
const cache = new URL(`.cache/${code}/`, root);
await mkdir(cache, { recursive: true });
await mkdir(new URL(`data/${code}/`, root), { recursive: true });
const headers = { 'User-Agent': 'euro-guide-build/1.0', Accept: 'application/json' };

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
  post(OVERPASS, { data: `[out:json][timeout:240];area(${country.area})->.a;${body}${out}` }));

// Order matters: a castle that is also a museum is listed once, as a castle.
const queries = [
  ['castle', 'castles', 'nwr(area.a)[historic~"^(castle|palace)$"][name];'],
  ['church', 'churches', '(nwr(area.a)[amenity=place_of_worship][religion=christian][name][wikipedia];nwr(area.a)[building=cathedral][name];);'],
  ['museum', 'museums', 'nwr(area.a)[tourism=museum][name];'],
  ['lake', 'lakes', '(nwr(area.a)[natural=water][water=lake][name];nwr(area.a)[natural=water][water!~"^(river|canal|stream|lock|moat)$"][name][wikidata];);'],
  ['viewpoint', 'viewpoints', 'nwr(area.a)[tourism=viewpoint][name];'],
  ['landmark', 'landmarks', '(nwr(area.a)[tourism=attraction][name][!attraction][!zoo];nwr(area.a)[historic=monument][name][wikidata];);'],
  ['trail', 'trails-major', 'rel(area.a)[route=hiking][name][network~"^(iwn|nwn|rwn)$"];'],
  ['trail', 'trails-local', '(rel(area.a)[route=hiking][name][network!~"^(iwn|nwn|rwn)$"];rel(area.a)[type=site]["osmc:symbol"][name][wikidata];);'],
  // Only the famous ones of these two are kept (see FAMOUS), or thousands of minor peaks, funfair rides and chapels would bury them.
  ['landmark', 'nature', '(nwr(area.a)[natural~"^(peak|saddle|glacier|volcano|mountain_range|gorge|arch|cave_entrance|cliff)$"][name][wikidata];nwr(area.a)[waterway=waterfall][name][wikidata];nwr(area.a)[man_made=bridge][name][wikidata];way(area.a)[bridge=viaduct][name][wikidata];nwr(area.a)[attraction][name][wikidata];nwr(area.a)[heritage=1][name][wikidata][place!~"^(city|town)$"];);'],
  ['church', 'churches-wikidata', 'nwr(area.a)[amenity=place_of_worship][religion=christian][name][wikidata][!wikipedia];'],
];
const ROAD = /^(autoestrada|autopista|autov[ií]a|l[ií]nea) /i;
const FAMOUS = { nature: country.nature ?? 20, 'churches-wikidata': 4 }; // Wikipedia language editions needed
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
const idsOf = list => [...new Set(list.flatMap(r => r.elements.map(e => qid(e.tags))).filter(Boolean))].sort();
const ids = idsOf(replies.slice(0, 8)), known = new Set(ids), extra = idsOf(replies.slice(8)).filter(q => !known.has(q)), chunks = [];
for (const list of [ids, extra]) for (let i = 0; i < list.length; i += 400) chunks.push(list.slice(i, i + 400));
const wiki = new Map();
const facts = await pool(chunks.map((c, i) => () => cached(`wikidata-geo-${i}-${c[0]}`, () => post('https://query.wikidata.org/sparql', {
  format: 'json',
  query: `SELECT ?i ?n ?en ?we ${country.langs.map((_, n) => `?wd${n || ''}`).join(' ')} ?geo { VALUES ?i {${c.map(q => `wd:${q}`).join(' ')}} ?i wikibase:sitelinks ?n. BIND(EXISTS { ?i wdt:P625 [] } AS ?geo)
    OPTIONAL { ?i rdfs:label ?en. FILTER(LANG(?en)="en") }
    OPTIONAL { ?we schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>. }
    ${country.langs.map((lang, n) => `OPTIONAL { ?wd${n || ''} schema:about ?i; schema:isPartOf <https://${lang}.wikipedia.org/>. }`).join('\n    ')} }`,
}))), 3);
const title = v => v && decodeURIComponent(v.value.split('/wiki/')[1]).replace(/_/g, ' ');
for (const f of facts) for (const b of f.results.bindings)
  wiki.set(b.i.value.split('/').pop(), { r: +b.n.value, e: b.en?.value, we: title(b.we), local: country.langs.map((_, n) => title(b[`wd${n || ''}`])), geo: b.geo.value === 'true' });

// Known trails have a Wikipedia article. Their routes ship with the app, because the live route service is often busy.
// Files already in data/routes/ are kept, so a stopped run resumes; delete them to refresh the routes.
// shortcut: follows stages one level deep; deeper trails fall back to the live service in the app
const articles = t => { const w = wiki.get(qid(t)); return [w?.we, ...(w?.local ?? [])].filter(Boolean); };
const routeDir = new URL('data/routes/', root);
await mkdir(routeDir, { recursive: true });
const have = new Set(await readdir(routeDir));
const wanted = trails.filter(e => articles(e.tags).length && !have.has(`r${e.id}.json`)).map(e => e.id), batches = [];
for (let i = 0; i < wanted.length; i += 100) batches.push(wanted.slice(i, i + 100));
async function mappedKm(id) {
  let lines;
  try { lines = JSON.parse(await readFile(new URL(`r${id}.json`, routeDir), 'utf8')); } catch { return undefined; }
  return lines.flatMap(l => l.slice(1).map((c, i) => distanceKm({ lon: l[i][0], lat: l[i][1] }, { lon: c[0], lat: c[1] }))).reduce((a, b) => a + b, 0);
}
const kmOf = new Map();

// A trail is shown by default when it is known in its own right and can be walked in a day.
// Stages and link paths share their parent trek's article, so only the one named like the article counts.
const DAY_KM = 25;
const plain = text => fold(text.replace(/\(.*?\)|\[.*?\]/g, '')).replace(/[^a-z0-9]/g, '');
// Via ferratas are climbs that need safety gear, not walks.
const CLIMB = /klettersteig|v[ií]a ferra[dt]a/i;
const PIECE = /\bpart\b|long distance path|etappe|étape|abschnitt|teilst|deeltraject|tronçon|etapa|tramo|\btram\b|enlace|enllaç|section|variante|alternativ|verbindung|zuweg|zustieg|liaison|\[|\(.* [-–] .*\)/i;
const sharing = new Map(), sameName = new Map();
for (const e of trails) if (qid(e.tags)) {
  const q = qid(e.tags), twin = q + plain(e.tags.name);
  sharing.set(q, (sharing.get(q) ?? 0) + 1);
  sameName.set(twin, (sameName.get(twin) ?? 0) + 1);
}
// Does the article share a distinctive part of the name? If not it is about something else, such as the nearest town.
const GENERIC = /wander|rund|weg|pfad|steig|tour|sentier|chemin|randonnee|circuit|sendero|senda|camino|cami|ruta/g;
function aboutIt(t) {
  const name = plain(t.name), own = name.replace(GENERIC, ' '), other = plain(t.alt_name ?? t.name);
  return articles(t).map(plain).some(x => x === name || x === other || [...own].some((_, i) => /^\S{5}$/.test(own.slice(i, i + 5)) && x.includes(own.slice(i, i + 5))));
}
function knownDayHike({ id, tags: t }) {
  if (alpine.has(id) || PIECE.test(t.name) || CLIMB.test(t.name) || t.sac_scale?.includes('alpine')) return false;
  const name = plain(t.name);
  const exact = articles(t).map(plain).includes(name) && sameName.get(qid(t) + name) === 1; // several with one name are stages
  if (!exact && !(aboutIt(t) && sharing.get(qid(t)) === 1)) return false;
  const mapped = kmOf.get(id), lengths = [parseKm(t.distance), mapped].filter(Boolean);
  return lengths.length > 0 && Math.max(...lengths) <= DAY_KM && !(mapped < 0.5);
}

// Most high-alpine routes have no difficulty tag, but the article's introduction says so.
const ALPINE = /hochalpin|alpiner höhenweg|high[- ]alpine|haute montagne|alta montagna|alta montaña|alta muntanya|klettersteig|v[ií]a ferra[dt]a/i;
const alpine = new Set();
async function findAlpine(hikes) {
  const titles = [['en', w => w?.we], ...country.langs.map((lang, n) => [lang, w => w?.local?.[n]])];
  for (const [lang, titleOf] of titles) {
    const list = hikes.filter(e => titleOf(wiki.get(qid(e.tags))));
    for (let i = 0; i < list.length; i += 20) {
      const batch = list.slice(i, i + 20), name = e => titleOf(wiki.get(qid(e.tags)));
      const { query } = await post(`https://${lang}.wikipedia.org/w/api.php`, { action: 'query', format: 'json', formatversion: 2, prop: 'extracts', exintro: 1, explaintext: 1, exlimit: 20, titles: batch.map(name).join('|') });
      const intro = new Map(query.pages.map(p => [p.title, p.extract]));
      for (const e of batch) if (ALPINE.test(intro.get(name(e)))) { alpine.add(e.id); console.log('too alpine for a day hike:', e.tags.name); }
    }
  }
}

async function writeLists() {
  for (const e of trails) if (articles(e.tags).length) kmOf.set(e.id, await mappedKm(e.id));
  await findAlpine(trails.filter(knownDayHike));
  const seen = new Set(), notable = [], rest = [];
  let noPosition = 0;
  queries.forEach(([c, source], i) => {
    for (const e of replies[i].elements) {
      const t = e.tags, at = e.center ?? e;
      // Some places link to a topic ("museum", "common buzzard") instead of themselves; topics have no coordinates.
      const linked = qid(t), q = c === 'trail' || wiki.get(linked)?.geo ? linked : undefined;
      if (at.lat === undefined) { noPosition++; continue; }
      const id = e.type[0] + e.id;
      if (seen.has(id) || (c !== 'trail' && q && seen.has(q))) continue;
      const w = wiki.get(q) ?? {};
      if (FAMOUS[source] && !(w.r >= FAMOUS[source])) continue;
      // Viaducts can link to the whole road or railway. Ranges such as the Alps are too big to be a sight; Pilatus (Q15265) is mapped as one but is a single mountain.
      if (source === 'nature' && (!aboutIt(t) || ROAD.test(t.name) || t.natural === 'mountain_range' && q !== 'Q15265')) continue;
      seen.add(id);
      if (c !== 'trail' && q) seen.add(q);
      // Trail stages share their parent trail's Wikipedia entry, so its title would hide the stage name.
      const english = c === 'trail' ? t['name:en'] : w.we ?? t['name:en'] ?? w.e;
      const p = {
        id, c, n: t.name.trim(), lat: +at.lat.toFixed(5), lon: +at.lon.toFixed(5),
        e: english && english !== t.name ? english : undefined,
        we: w.we, ...Object.fromEntries(country.langs.map((lang, n) => [field(lang), w.local?.[n] ?? new RegExp(`^${lang}:(.+)`).exec(t.wikipedia ?? '')?.[1]])), r: w.r,
        h: t.opening_hours, u: safeUrl(t.website ?? t['contact:website'] ?? ''),
        // Some sections carry the length of the whole trek; then the app shows the mapped length instead.
        d: c === 'trail' && !(parseKm(t.distance) > 2 * kmOf.get(e.id)) ? parseKm(t.distance) : undefined,
        s: c === 'trail' ? t.sac_scale ?? t.difficulty : undefined,
      };
      const isNotable = c === 'church' ? t.building === 'cathedral' || w.r >= 4
        : c === 'trail' ? knownDayHike(e)
        : !!q || !!t.wikipedia;
      (isNotable ? notable : rest).push(p);
    }
  });

  for (const list of [notable, rest]) if (list.length < 1000) throw new Error(`only ${list.length} places, keeping the old files`);
  // The app opens with the most famous places and fetches the other known ones straight after, for slow connections.
  const first = p => p.r >= 6 || p.c === 'trail';
  for (const [name, list] of [['notable', notable.filter(first)], ['known', notable.filter(p => !first(p))], ['more', rest]]) {
    const text = JSON.stringify(list);
    await writeFile(new URL(`data/${code}/${name}.json`, root), text);
    const counts = {};
    for (const p of list) counts[p.c] = (counts[p.c] ?? 0) + 1;
    console.log(name, list.length, `${(text.length / 1e6).toFixed(1)} MB`, counts);
  }
  console.log('skipped without a position:', noPosition);
}

// The lists come first, so a busy route service does not hold them up; new routes then fill in missing lengths.
await writeLists();
console.log(`routes to download: ${wanted.length}`);
await pool(batches.map(ids => async () => {
  const { elements } = await post(OVERPASS, { data:
    `[out:json][timeout:240];rel(id:${ids})->.p;(.p;rel(r.p);)->.q;.q out skel qt;way(r.q);out skel geom qt;` });
  const ways = new Map(), rels = new Map();
  for (const e of elements) {
    if (e.type === 'relation') rels.set(e.id, e.members ?? []);
    else if (e.geometry) ways.set(e.id, simplify(e.geometry.filter(Boolean).map(g => [+g.lon.toFixed(5), +g.lat.toFixed(5)]), 8));
  }
  for (const id of ids) {
    const refs = new Set((rels.get(id) ?? []).flatMap(m => m.type === 'relation' ? rels.get(m.ref) ?? [] : [m]).filter(m => m.type === 'way').map(m => m.ref));
    const lines = [...refs].map(r => ways.get(r)).filter(l => l?.length > 1);
    if (lines.length) await writeFile(new URL(`r${id}.json`, routeDir), JSON.stringify(lines));
  }
}), 1);
if (wanted.length) await writeLists();
