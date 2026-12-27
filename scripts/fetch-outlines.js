// Builds data/outlines.json: the shape of every European country, and the land around Europe that the map hides: node scripts/fetch-outlines.js
import { writeFile } from 'node:fs/promises';

const PARTLY = ['TR', 'CY', 'GE', 'AM', 'AZ']; // Natural Earth counts these as Asia
const NEIGHBOURS = ['SY', 'IQ', 'IR', 'KZ', 'TM', 'UZ']; // hidden along their real border with Europe
// The other hidden parts are cut roughly, through the sea where there is sea.
const AMERICAS = [[-180, -85], [-180, 85], [-8, 85], [-8, 80], [-16, 75], [-19, 70.5], [-27, 67.5], [-32, 66], [-32, -85], [-180, -85]];
const AFRICA = [[-32, -85], [-32, 26.8], [-13.2, 26.8], [-13.2, 29], [-10, 30.5], [-10, 33.5], [-6.5, 35.85], [-2, 35.7], [0, 36.3], [3, 37.1], [9.8, 37.6], [11.4, 37.2], [11.6, 34.5], [15.5, 33], [20, 33.4], [24, 33.2],
  [33, 32.2], [34.4, 33.6], [35.5, 35.75], [36.5, 35.75], [42, 36.9], [60, 36.9], [60, -85], [-32, -85]];
const ASIA = [[60, -85], [60, 64], [66, 67.5], [70, 78], [70, 85], [180, 85], [180, -85], [60, -85]]; // Russia ends at the Urals

const res = await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson');
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const inBox = ([ring]) => ring.some(([x, y]) => x > -32 && x < 70 && y > 27); // leaves out overseas territories
const hidden = [[AMERICAS], [AFRICA], [ASIA]], features = [];
for (const { properties: p, geometry: g } of (await res.json()).features) {
  const eu = p.CONTINENT === 'Europe' || PARTLY.includes(p.ISO_A2_EH) || p.NAME === 'N. Cyprus';
  if (!eu && !NEIGHBOURS.includes(p.ISO_A2_EH)) continue;
  const parts = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).filter(inBox).map(part => part.map(ring => ring.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)])));
  if (!eu) hidden.push(...parts);
  else if (parts.length) features.push({ type: 'Feature', properties: { cc: p.ISO_A2_EH.toLowerCase() }, geometry: { type: 'MultiPolygon', coordinates: parts } });
}
if (features.length < 45) throw new Error(`only ${features.length} countries, keeping the old file`);
await writeFile(new URL('../data/outlines.json', import.meta.url), JSON.stringify({ countries: { type: 'FeatureCollection', features }, hidden: { type: 'MultiPolygon', coordinates: hidden } }));
console.log(features.length, 'countries,', hidden.length, 'hidden shapes');
