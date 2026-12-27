// Builds data/outlines.json, the country shapes used to fade countries on the map: node scripts/fetch-outlines.js
import { writeFile } from 'node:fs/promises';

const BOX = [-27, 5, 46, 73]; // west, south, east, north: what the app's map can show
const PARTLY = ['TR', 'CY', 'GE', 'AM', 'AZ']; // Natural Earth counts these as Asia
const res = await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson');
if (!res.ok) throw new Error(`HTTP ${res.status}`);

const inBox = ([ring]) => {
  const xs = ring.map(c => c[0]), ys = ring.map(c => c[1]);
  return Math.max(...xs) > BOX[0] && Math.min(...xs) < BOX[2] && Math.max(...ys) > BOX[1] && Math.min(...ys) < BOX[3];
};
const features = (await res.json()).features.flatMap(({ properties: p, geometry: g }) => {
  const parts = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).filter(inBox);
  if (!parts.length) return [];
  const coordinates = parts.map(part => part.map(ring => ring.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)])));
  const eu = p.CONTINENT === 'Europe' || PARTLY.includes(p.ISO_A2_EH) || p.NAME === 'N. Cyprus';
  return [{ type: 'Feature', properties: { cc: p.ISO_A2_EH.toLowerCase(), eu }, geometry: { type: 'MultiPolygon', coordinates } }];
});
if (features.length < 60) throw new Error(`only ${features.length} countries, keeping the old file`);
await writeFile(new URL('../data/outlines.json', import.meta.url), JSON.stringify({ type: 'FeatureCollection', features }));
console.log(features.length, 'countries; faded:', features.filter(f => !f.properties.eu).map(f => f.properties.cc).join(' '));
