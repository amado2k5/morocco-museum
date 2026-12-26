// The script of the atlas without a map: which files of points it asks for, and what it says when points come, when a
// land has none, and when a file cannot be loaded. And the layer of the land: which tile it draws where one is absent.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ancestor, stepsToTry } from '../site/scripts/basemap-layer.js';
import { CLOSE, landRings, NEAR, pointStore } from '../site/scripts/atlas-points.js';
import { stillLand } from '../site/lib/atlas-frame.ts';
import { atlasStrings } from '../site/templates/atlas.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const S = atlasStrings();
const SCRIPT = readFileSync(join(ROOT, 'site', 'scripts', 'atlas.js'), 'utf8');
const POINTS = readFileSync(join(ROOT, 'site', 'scripts', 'atlas-points.js'), 'utf8');
const FEZ = [34.0433, -5.0033, 'place/fez', 'Fez', 's', 1, 98, 'فاس', 0, 0];
const SEFROU = [33.8305, -4.8353, 'place/sefrou', 'Sefrou', 's', 3, 20, '', 0, 0];
const ZAGORA = [30.3306, -5.8381, 'place/zagora', 'Zagora', 's', 2, 50, '', 1, 0];
const INDEX = {
  v: 1, frame: [-17.6, 20.4, -0.6, 36.6], points: 3, top: '/atlas/top.json', files: [
    { id: 'fez-meknes-sais', label: 'Fez, Meknes and the Saïs', q: 'capitals', n: 2, box: [-5.8, 33.5, -3.7, 34.8], file: '/atlas/fez-meknes-sais.json' },
    { id: 'draa', label: 'The Draa', q: 'south', n: 1, box: [-8.6, 29.5, -5.3, 31.3], file: '/atlas/draa.json' },
    { id: 'rif', label: 'The Rif', q: 'north', n: 0, box: null, file: '/atlas/rif.json' },
  ],
};
const FILES = { '/atlas/index.json': INDEX, '/atlas/top.json': [FEZ, ZAGORA], '/atlas/fez-meknes-sais.json': [FEZ, SEFROU], '/atlas/draa.json': [ZAGORA], '/atlas/rif.json': [] };
/** A server of files that remembers what was asked for. A file in `gone` does not come. */
function server(gone = []) {
  const asked = [];
  return { asked, gone, get: async (url) => { asked.push(url); if (gone.includes(url) || !(url in FILES)) throw new Error(`${url}: 404`); return structuredClone(FILES[url]); } };
}
const ALL = new Set(['s', 'c', 'a', 'm', 'n']);
const WORLD = [-18, 20, 0, 37];
const SAIS = [-5.5, 33.6, -4.5, 34.4];
const names = (list) => list.map((p) => p[3]);

test('points arrive: the best known first, then the files of the lands in view, and each file once', async () => {
  const web = server();
  const store = pointStore(web.get, '/atlas/index.json');
  assert.equal(await store.open(), true);
  assert.deepEqual(web.asked, ['/atlas/index.json', '/atlas/top.json']);
  // Far away no land is asked for, so a phone never loads every place at once.
  assert.deepEqual(store.near(WORLD, NEAR - 1), []);
  assert.deepEqual(names(store.seen(WORLD, 5, ALL)), ['Fez', 'Zagora']);
  const lands = store.near(SAIS, CLOSE);
  assert.deepEqual(lands.map((f) => f.id), ['fez-meknes-sais']);
  await store.want(lands);
  await store.want(lands);
  assert.deepEqual(web.asked.slice(2), ['/atlas/fez-meknes-sais.json']);
  assert.deepEqual(names(store.seen(SAIS, CLOSE, ALL)), ['Fez', 'Sefrou']);
  // A place of the first view that comes again with its land stands on the map once.
  assert.equal(store.points.size, 3);
  // One step farther away the records of importance 3 wait, and a group that is switched off is not shown.
  assert.deepEqual(names(store.seen(SAIS, NEAR, ALL)), ['Fez']);
  assert.deepEqual(names(store.seen(SAIS, CLOSE, new Set(['m']))), []);
  assert.equal(store.notice(S, lands, 'fez-meknes-sais'), '');
  // A land that the visitor chose comes whole, also when a phone shows it from far away.
  assert.deepEqual(store.near(SAIS, NEAR - 1, 'fez-meknes-sais').map((f) => f.id), ['fez-meknes-sais']);
  assert.deepEqual(names(store.seen(SAIS, NEAR - 1, ALL, 'fez-meknes-sais')), ['Fez', 'Sefrou']);
});

test('a land with no point says so in words, and its file is not asked for', async () => {
  const web = server();
  const store = pointStore(web.get, '/atlas/index.json');
  await store.open();
  await store.want([store.land('rif')]);
  assert.equal(web.asked.length, 2);
  assert.equal(store.notice(S, [], 'rif'), 'The museum has no point on the map in this land yet: The Rif.');
  assert.equal(store.notice(S, [], ''), '');
  assert.equal(store.notice(S, [], '', false), 'The map could not load its rivers.');
});

test('the points cannot be loaded: a sentence says so and leads to the lists, and a land is asked for again', async () => {
  for (const gone of [['/atlas/index.json'], ['/atlas/top.json']]) {
    const store = pointStore(server(gone).get, '/atlas/index.json');
    assert.equal(await store.open(), false);
    assert.deepEqual(store.near(SAIS, CLOSE), []);
    assert.match(store.notice(S, [], ''), /^The map could not load its points\. The lists .* lead to every place\.$/);
  }
  const web = server(['/atlas/fez-meknes-sais.json']);
  const store = pointStore(web.get, '/atlas/index.json');
  await store.open();
  const lands = store.near(SAIS, CLOSE);
  await store.want(lands);
  assert.match(store.notice(S, lands, ''), /^The map could not load the points of: Fez, Meknes and the Saïs\. /);
  assert.deepEqual(names(store.seen(SAIS, CLOSE, ALL)), ['Fez'], 'the points that are here stay');
  web.gone.length = 0;
  await store.want(lands);
  assert.equal(store.notice(S, lands, ''), '');
  assert.deepEqual(names(store.seen(SAIS, CLOSE, ALL)), ['Fez', 'Sefrou']);
});

test('the page gives the script every word that the script says, and no word that it does not say', () => {
  const given = new Set(Object.keys(S));
  const used = new Set([...(SCRIPT + POINTS).matchAll(/\bS\.([A-Za-z]+)/g)].map((m) => m[1]));
  assert.match(SCRIPT, /S\[`g\.\$\{p\[4\]\}`\]/);
  for (const g of ALL) used.add(`g.${g}`);
  assert.deepEqual([...used].sort(), [...given].sort());
});

test('every file of the atlas comes from this site', () => {
  for (const text of [SCRIPT, POINTS, readFileSync(join(ROOT, 'site', 'scripts', 'basemap-layer.js'), 'utf8')]) assert.doesNotMatch(text, /https?:\/\/|["'`]\/\//);
});

test('where a tile is absent the layer draws the part of a wider tile that covers the same ground', () => {
  assert.deepEqual(ancestor(10, 497, 409, 0), { z: 10, x: 497, y: 409, left: 0, top: 0, size: 512 });
  assert.deepEqual(ancestor(10, 497, 409, 1), { z: 9, x: 248, y: 204, left: 256, top: 256, size: 256 });
  assert.deepEqual(ancestor(10, 497, 409, 3), { z: 7, x: 62, y: 51, left: 64, top: 64, size: 64 });
  // An archive with the zooms 5 to 10: zoom 12 begins two levels wider, and no wider tile than zoom 5 is asked for.
  assert.deepEqual(stepsToTry(12, 5, 10), [2, 3, 4, 5, 6, 7]);
  assert.deepEqual(stepsToTry(7, 5, 10), [0, 1, 2]);
  assert.deepEqual(stepsToTry(4, 5, 10), []);
});

test('the land under the tiles is the land of the still picture, back in its place on the ground', () => {
  const locator = readFileSync(join(ROOT, 'site', 'static', 'map-land.svg'), 'utf8');
  const rings = landRings(stillLand(locator), INDEX.frame);
  const land = /\bd="([^"]+)"/.exec(locator)[1];
  assert.equal(rings.length, land.split('M').length - 1);
  const [x, y] = /^M([\d.]+) ([\d.]+)/.exec(land).slice(1).map(Number);
  assert.ok(Math.abs(rings[0][0][0] - (36.6 - y / 50)) < 0.01 && Math.abs(rings[0][0][1] - (x / 43.9 - 17.6)) < 0.03);
  // Fez lies on the land and the open sea west of it does not.
  const inside = ([lat, lon]) => rings.reduce((n, r) => n + r.reduce((k, [a, b], i) => { const [c, d] = r[(i + 1) % r.length]; return k + ((a > lat) !== (c > lat) && lon < ((d - b) * (lat - a)) / (c - a) + b ? 1 : 0); }, 0), 0) % 2 === 1;
  assert.equal(inside([34.04, -5]), true);
  assert.equal(inside([34.04, -12]), false);
});
