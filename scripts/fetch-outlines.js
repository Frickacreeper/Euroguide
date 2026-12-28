// Builds data/countries.json, the shapes used to grey out countries on the map: node scripts/fetch-outlines.js
import { writeFile } from 'node:fs/promises';

const PARTLY = ['TR', 'CY', 'GE', 'AM', 'AZ']; // Natural Earth counts these as Asia
const res = await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson');
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const inBox = ([ring]) => ring.some(([x, y]) => x > -32 && x < 70 && y > 27); // leaves out overseas territories
const features = [];
for (const { properties: p, geometry: g } of (await res.json()).features) {
  if (p.CONTINENT !== 'Europe' && !PARTLY.includes(p.ISO_A2_EH) && p.NAME !== 'N. Cyprus') continue;
  const parts = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).filter(inBox).map(part => part.map(ring => ring.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)])));
  if (parts.length) features.push({ type: 'Feature', properties: { cc: p.ISO_A2_EH.toLowerCase() }, geometry: { type: 'MultiPolygon', coordinates: parts } });
}
if (features.length < 45) throw new Error(`only ${features.length} countries, keeping the old file`);
await writeFile(new URL('../data/countries.json', import.meta.url), JSON.stringify({ type: 'FeatureCollection', features }));
console.log(features.length, 'countries');
