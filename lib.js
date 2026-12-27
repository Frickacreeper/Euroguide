// Pure helpers shared by the app, the data script and the tests.

export function distanceKm(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Drops points that lie within `metres` of the line through their neighbours (Douglas-Peucker). Points are [lon, lat].
export function simplify(line, metres) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)], ky = 111320, kx = ky * Math.cos(a[1] * Math.PI / 180);
  const dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, len2 = dx * dx + dy * dy;
  let far = 0, at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const x = (line[i][0] - a[0]) * kx, y = (line[i][1] - a[1]) * ky;
    const t = len2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / len2)) : 0;
    const d = Math.hypot(x - t * dx, y - t * dy);
    if (d > far) { far = d; at = i; }
  }
  if (far <= metres) return [a, b];
  return [...simplify(line.slice(0, at + 1), metres).slice(0, -1), ...simplify(line.slice(at), metres)];
}

// Is a place inside a GeoJSON Polygon or MultiPolygon? Holes (such as an enclosed town) count as outside.
export function inArea({ type, coordinates }, { lat, lon }) {
  return (type === 'Polygon' ? [coordinates] : coordinates).some(rings => {
    let inside = false;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}

export const formatKm = km => km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;

// OSM distances are free text: "11,5 km", "12.3", "800 m", "7 mi".
export function parseKm(text) {
  const m = /^\s*(?:ca\.?\s*)?(\d+(?:[.,]\d+)?)\s*(km|m|mi)?\s*$/i.exec(text ?? '');
  if (!m) return undefined;
  const n = parseFloat(m[1].replace(',', '.')) * ({ m: 0.001, mi: 1.609 }[m[2]?.toLowerCase()] ?? 1);
  return n > 0 && n < 20000 ? Math.round(n * 10) / 10 : undefined;
}

// Lowercase, without accents or punctuation: "koenigssee" finds "Königssee" and "notre dame" finds "Notre-Dame".
export const fold = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const foldQuery = s => [fold(s), fold(s).replace(/([aou])e/g, '$1')];

export function safeUrl(text) {
  try {
    const url = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : undefined;
  } catch { return undefined; }
}

// Backups come from outside the app: keep only well-formed entries, throw if it is not a backup at all.
export function parseBackup(text, categories) {
  const data = JSON.parse(text);
  if (data?.app !== 'travel-map' || !data.saved || typeof data.saved !== 'object') throw new Error('Not a Euro-Guide backup');
  const out = {};
  for (const [id, s] of Object.entries(data.saved)) {
    const p = s?.place;
    if (!/^[nwr]\d+$/.test(id) || !p || typeof p.n !== 'string' || !categories.includes(p.c) ||
      !(Math.abs(p.lat) <= 90) || !(Math.abs(p.lon) <= 180)) continue;
    const place = { id, c: p.c, n: p.n, lat: +p.lat, lon: +p.lon };
    for (const k of ['e', 'we', 'wd', 'wf', 'wi', 'h', 'u', 's']) if (typeof p[k] === 'string') place[k] = p[k];
    for (const k of ['d', 'r']) if (typeof p[k] === 'number') place[k] = p[k];
    out[id] = { place, want: !!s.want, visited: !!s.visited, note: typeof s.note === 'string' ? s.note : '' };
  }
  return out;
}
