import test from 'node:test';
import assert from 'node:assert/strict';
import { inArea, simplify, distanceKm, formatKm, parseKm, fold, foldQuery, safeUrl, parseBackup, formatTime, tripSteps, visitTotals, cleanCard, mayPost, friendCode } from './lib.js';

test('distance Berlin to Munich is about 504 km', () => {
  const d = distanceKm({ lat: 52.52, lon: 13.405 }, { lat: 48.137, lon: 11.575 });
  assert.ok(Math.abs(d - 504) < 3, String(d));
  assert.equal(formatKm(0.25), '250 m');
  assert.equal(formatKm(3.21), '3.2 km');
});
test('simplify drops straight-line points, keeps bends and loops', () => {
  assert.deepEqual(simplify([[7, 50], [7.001, 50], [7.002, 50]], 10), [[7, 50], [7.002, 50]]);
  const bend = [[7, 50], [7.001, 50.001], [7.002, 50]];
  assert.deepEqual(simplify(bend, 10), bend);
  const loop = [[7, 50], [7.01, 50], [7.01, 50.01], [7, 50]];
  assert.deepEqual(simplify(loop, 10), loop);
});
test('places inside a border, in a hole, in a second part and outside', () => {
  const box = (a, b) => [[a, a], [b, a], [b, b], [a, b], [a, a]];
  const area = { type: 'MultiPolygon', coordinates: [[box(0, 10), box(4, 6)], [box(20, 22)]] };
  assert.deepEqual([1, 5, 21, 15].map(v => inArea(area, { lat: v, lon: v })), [true, false, true, false]);
  assert.equal(inArea({ type: 'Polygon', coordinates: [box(0, 10)] }, { lat: 5, lon: 5 }), true);
});
test('trail lengths parse, nonsense does not', () => {
  assert.deepEqual(['11,5 km', '12.3', '800 m', 'ca. 9 km', '10-12', '', undefined].map(parseKm), [11.5, 12.3, 0.8, 9, undefined, undefined, undefined]);
});
test('search ignores accents and German spellings', () => {
  for (const q of ['Königssee', 'konigssee', 'KOENIGSSEE']) assert.ok(foldQuery(q).some(x => fold('Königssee').includes(x)), q);
  for (const [q, name] of [['notre dame de paris', 'Notre-Dame de Paris'], ['lac d annecy', 'Lac d’Annecy'], ["l'orangerie", 'Musée de l’Orangerie'], ['haut koenigsbourg', 'Château du Haut-Kœnigsbourg']])
    assert.ok(foldQuery(q).some(x => fold(name).includes(x)), q);
});
test('only web links are accepted', () => {
  assert.equal(safeUrl('www.burg-eltz.de'), 'https://www.burg-eltz.de/');
  for (const bad of ['javascript:alert(1)', '', 'nothing']) assert.equal(safeUrl(bad), undefined, bad);
});
test('visit totals count only trail lengths and find the widest gap', () => {
  const at = (c, lat, d) => ({ place: { c, lat, lon: 7, d } });
  assert.deepEqual(visitTotals([]), { km: 0, apart: 0 });
  const { km, apart } = visitTotals([at('trail', 50, 12.5), at('castle', 52, 99), at('trail', 51), at('trail', 50.5, 4)]);
  assert.equal(km, 16.5);
  assert.equal(Math.round(apart), 222);
});
test('backups round-trip and bad entries are dropped', () => {
  const place = { id: 'w1', c: 'castle', n: 'Burg Eltz', wf: 'Château d’Eltz', wi: 'Castello di Eltz', ws: 'Castillo de Eltz', wc: 'Castell d’Eltz', lat: 50.2, lon: 7.3 };
  const good = { place, want: true, visited: false, note: 'book tickets' };
  const text = JSON.stringify({ app: 'travel-map', saved: { w1: good, x: good, w2: { place: { ...place, lat: 999 } }, w3: { place: { ...place, c: 'nope' } }, w4: null } });
  assert.deepEqual(parseBackup(text, ['castle']), { w1: good });
  const been = extra => parseBackup(JSON.stringify({ app: 'travel-map', saved: { w1: { ...good, visited: true, ...extra } } }), ['castle']).w1;
  assert.deepEqual(been({ on: '2027-03-14', town: 'Koblenz' }), { ...good, visited: true, on: '2027-03-14', town: 'Koblenz' });
  assert.deepEqual(been({ on: '2027-13-99', town: 5 }), { ...good, visited: true });
  assert.throws(() => parseBackup('{"a":1}', ['castle']));
  assert.throws(() => parseBackup('not json', ['castle']));
});

test('directions read as short instructions', () => {
  const step = (type, modifier, name, distance, more) => ({ maneuver: { type, modifier, ...more }, name, distance });
  assert.deepEqual(tripSteps([
    step('depart', 'left', 'Seebrücke', 100), step('new name', 'straight', 'Pilatusstrasse', 200), step('turn', 'slight right', '', 50),
    step('roundabout', 'right', 'Ring', 30, { exit: 2 }), step('exit roundabout', 'right', 'Ring', 70), step('continue', 'uturn', '', 10), step('arrive', 'left', '', 0),
  ]).map(s => `${s.text} ${Math.round(s.km * 1000)}`), ['Start on Seebrücke 300', 'Bear right 50', 'At the roundabout, take exit 2 onto Ring 100', 'Make a U-turn 10', 'Arrive, on the left 0']);
  assert.deepEqual([20, 2100, 3900].map(formatTime), ['1 min', '35 min', '1 h 05 min']);
});
test('one postcard per place every 30 days', () => {
  const now = Date.parse('2027-04-10T12:00:00Z');
  assert.equal(mayPost([], now), null);
  assert.equal(mayPost(['2027-03-11T11:00:00Z', '2026-01-01T00:00:00Z'], now), null);
  assert.equal(mayPost(['2026-01-01T00:00:00Z', '2027-03-14T12:00:00Z'], now).toISOString(), '2027-04-13T12:00:00.000Z');
});
test('postcards from a backup are cleaned', () => {
  const card = { id: '0b9a4d0e-1111-4222-8333-444455556666', place: { id: 'w1', c: 'castle', n: 'Burg', lat: 50, lon: 7, bad: 1 }, at: '2027-03-14T12:00:00Z', message: 'Hi', state: 'sent', other: 1 };
  assert.deepEqual(cleanCard(card, ['castle']), { id: card.id, place: { id: 'w1', c: 'castle', n: 'Burg', lat: 50, lon: 7 }, at: card.at, message: 'Hi', town: undefined, state: 'sent', gone: false });
  assert.equal(cleanCard({ ...card, id: '../x' }, ['castle']), undefined);
  assert.equal(cleanCard({ ...card, at: 'soon' }, ['castle']), undefined);
  assert.equal(cleanCard({ ...card, place: null }, ['castle']), undefined);
});
test('a friend code is found in a pasted message', () => {
  const app = 'https://frickacreeper.github.io/Wishpost/';
  assert.equal(friendCode(`Add me on Wishpost (${app}): open Mailbox, Friends, Scan their code, and type A1B2-C3D4-E5F6`), 'A1B2C3D4E5F6');
  assert.equal(friendCode('A1B2-C3D4-E5F6 is my code'), 'A1B2C3D4E5F6');
  assert.equal(friendCode(' a1b2 c3d4 e5f6 '), 'A1B2C3D4E5F6');
  assert.equal(friendCode('a1b2c3d4e5f6'), 'A1B2C3D4E5F6');
  assert.equal(friendCode(app), null);
  assert.equal(friendCode('A1B2-C3D4'), null);
});
