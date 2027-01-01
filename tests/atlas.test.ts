// The atlas as the build makes it: which records are points, in which file, the page without scripts, and the rule of
// the overlays (decision D68): a line over the land has a source and a date, or the build stops.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { emitAtlas, FILE_MOST, groupOf, GROUPS, partsOf, pointOf, rankOf, type LandFile, type Point } from '../site/lib/atlas.ts';
import { frameRatio, mercator, STILL_FILE, STILL_H, STILL_W, stillLand, stillXY, toMercator } from '../site/lib/atlas-frame.ts';
import { emitOverlays, overlayProblems, overlaySwitches, registered, type Overlay } from '../site/lib/overlays.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { t } from '../site/lib/strings.ts';
import { ATLAS_URL, atlasAt, atlasBody } from '../site/templates/atlas.ts';
import { MAP_FRAME } from '../tools/ingest/lib/frame.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const LANDS = ['land/fez-meknes-sais', 'land/draa', 'land/rif'];
const rec = (over: Partial<R>): R => ({ id: 'place/x', cls: 'place', kind: 'commune', label: 'X', url: '/place/x/', geo: [34.1, -5.1], imp: 3, land: LANDS[0], ...over } as R);

test('a record is a point of one of five groups, or no point', () => {
  const kind = (k: string) => groupOf(rec({ kind: k }));
  assert.deepEqual(['city', 'mellah', 'commune', 'arrondissement', 'ancient-city', 'oasis'].map(kind), ['s', 's', 'c', 'c', 'a', 'n']);
  assert.equal(groupOf(rec({ cls: 'monument', kind: 'madrasa' })), 'm');
  // An area is reached through the lists: its one point does not say where it is.
  for (const k of ['region', 'province', 'prefecture', 'wadi']) assert.equal(kind(k), null, k);
  assert.equal(groupOf(rec({ cls: 'person', kind: 'human' })), null);
});

test('a point holds its position, address, names, rank and land, and the mark of the standing note', () => {
  assert.deepEqual(pointOf(rec({ names: [{ t: 'إكس', lang: 'ar', s: 0 }] } as Partial<R>), LANDS), [34.1, -5.1, 'place/x', 'X', 'c', 3, 0, 'إكس', 0, 0]);
  assert.equal(pointOf(rec({ flags: ['western-sahara'], land: LANDS[1] }), LANDS)!.at(-1), 1);
  for (const [why, over] of Object.entries({
    'no position': { geo: undefined }, 'outside the frame': { geo: [48.8, 2.3] }, 'south of the frame': { geo: [MAP_FRAME.south - 0.01, -10] },
    'a position in doubt': { flags: ['doubtful-position'] }, 'no land': { land: undefined },
  } as Record<string, Partial<R>>)) assert.equal(pointOf(rec(over), LANDS), null, why);
});

test('the importance of a record decides which name comes first, then its inhabitants and the records that lead to it', () => {
  const people = (v: number) => ({ facts: [{ k: 'population', v }] }) as unknown as Partial<R>;
  const led = (n: number) => ({ inb: Array.from({ length: n }, () => ['located_in', 'monument/x']) }) as unknown as Partial<R>;
  const [first, second, third] = [rankOf(rec({ imp: 1 })), rankOf(rec({ imp: 2, ...people(9_000_000) })), rankOf(rec({ imp: 3, ...people(9_000_000) }))];
  assert.ok(first > second && second > third && rankOf(rec({ imp: 1, ...people(9_000_000) })) < 100);
  assert.ok(rankOf(rec({ imp: 2, ...led(1000) })) > rankOf(rec({ imp: 2, ...people(20_000) })));
});

test('there is one file for each land, also for a land without a point, and a small file for the first view', () => {
  const places = [
    rec({ id: 'place/a', url: '/place/a/', label: 'A', imp: 1 }), rec({ id: 'place/b', url: '/place/b/', label: 'B' }),
    rec({ id: 'place/c', url: '/place/c/', label: 'C', geo: [30.3, -5.8], land: LANDS[1], imp: 2 }), rec({ id: 'place/p', url: '/place/p/', kind: 'province', imp: 1 }),
  ];
  const lands = LANDS.map((id) => ({ id, label: id, quarter: 'south' }));
  const files = new Map<string, string>();
  const info = emitAtlas({ byClass: new Map([['place', places]]), lands } as unknown as Store, { write: (path: string, body: string) => { files.set(path, body); } } as never);
  assert.equal(info.points, 3);
  const labels = (path: string) => (JSON.parse(files.get(path)!) as Point[]).map((p) => p[3]);
  assert.deepEqual(labels('atlas/top.json'), ['A', 'C']);
  assert.deepEqual([labels('atlas/fez-meknes-sais.json'), labels('atlas/draa.json'), labels('atlas/rif.json')], [['A', 'B'], ['C'], []]);
  const index = JSON.parse(files.get('atlas/index.json')!);
  assert.deepEqual(index.frame, [MAP_FRAME.west, MAP_FRAME.south, MAP_FRAME.east, MAP_FRAME.north]);
  assert.deepEqual(index.files.map((f: { n: number; box: unknown }) => [f.n, f.box]), [[2, [-5.1, 34.1, -5.1, 34.1]], [1, [-5.8, 30.3, -5.8, 30.3]], [0, null]]);
});

const store = load();

test('no place of today falls among the natural places because its kind is new', () => {
  const natural = new Set((store.byClass.get('place') ?? []).filter((r) => groupOf(r) === 'n').map((r) => r.kind));
  for (const kind of natural) assert.ok(['oasis', 'mountain', 'island', 'cape', 'pass', 'lake', 'lagoon', 'cave', 'valley', 'beach'].includes(kind!), `the kind ${kind} has no group in site/lib/atlas.ts`);
});

test('a phone loads little: the first view, and the file of any one land, stay inside their budgets', () => {
  const sizes = new Map<string, number>();
  const info = emitAtlas(store, { write: (path: string, body: string) => { sizes.set(path, Buffer.byteLength(body)); } } as never);
  assert.ok(info.points > 1000);
  const first = ['index', 'top', 'rivers'].reduce((n, f) => n + sizes.get(`atlas/${f}.json`)!, 0);
  assert.ok(first <= 24_000, `the first view asks for ${first} bytes`);
  for (const [path, bytes] of sizes) assert.ok(bytes <= 25_000, `${path}: ${bytes} bytes`);
});

test('a land with very many villages keeps each of them once, in files that a phone can load', () => {
  const files = new Map<string, string>();
  const info = emitAtlas(store, { write: (path: string, text: string) => { files.set(path, text); } } as never);
  const index = JSON.parse(files.get('atlas/index.json')!) as { files: LandFile[] };
  const all = index.files.flatMap((f) => {
    const own = [f.file, ...(f.parts ?? []).map((p) => p.file)].flatMap((file) => JSON.parse(files.get(file.slice(1))!) as Point[]);
    assert.equal(own.length, f.n, f.id);
    for (const p of f.parts ?? []) for (const x of JSON.parse(files.get(p.file.slice(1))!) as Point[]) assert.ok(x[1] >= p.box[0] && x[0] >= p.box[1] && x[1] <= p.box[2] && x[0] <= p.box[3], x[2]);
    // A record below the floor of a page has the address of its parent, so its place is asked too.
    return own.map((p) => p.join('|'));
  });
  assert.equal(all.length, info.points);
  assert.equal(new Set(all).size, all.length);
  assert.ok(index.files.some((f) => f.parts));
  const many = Array.from({ length: 900 }, (_, i): Point => [35 + (i % 30) / 100, -5 - i / 1000, `place/x-${i}`, `Village ${i}`, 's', 3, 5, '', 0, 0]);
  const parts = partsOf(many);
  assert.ok(parts.length > 1 && parts.every((p) => Buffer.byteLength(JSON.stringify(p)) <= FILE_MOST));
  assert.equal(parts.flat().length, many.length);
});
const body = (overlays: Overlay[] = []) => atlasBody(store, 10, overlays).s;

test('without scripts the page is the list of every land and every region, each with a still map and a link', () => {
  const html = body();
  // The still picture of the whole frame stands in the box of the map, with the best-known places in the colours of the lands.
  const picture = /<div class="atlas-frame"><div class="pm atlas-still">(<svg .*?<\/svg>)<\/div><div class="atlas-map" id="atlas-map"/.exec(html)?.[1];
  assert.ok(picture);
  assert.ok(picture.includes(`viewBox="0 0 ${STILL_W} ${STILL_H}"`) && picture.includes(`<use href="${STILL_FILE}#land"/>`));
  assert.equal((picture.match(/<path class="atlas-dots" data-q="[a-z-]+" d="(?:M\d+ \d+h0)+"\/>/g) ?? []).length, 6);
  const still = html.slice(html.indexOf('id="h-atlas-lands"'));
  const regions = (store.byClass.get('place') ?? []).filter((p) => p.kind === 'region');
  assert.equal(store.lands.length, 14);
  assert.equal(regions.length, 12);
  for (const x of [...store.lands.map((l) => `/${l.id}/`), ...regions.map((r) => r.url)]) assert.ok(still.includes(`<a href="${x}">`), x);
  assert.equal((still.match(/<use href="\/map-land\.svg#land"\/>/g) ?? []).length, 26);
  // Every small map has its dots, and a dot is a step of no length: no line can be drawn with it.
  const dots = [...still.matchAll(/<path class="atlas-dots" d="([^"]*)"\/>/g)].map((m) => m[1]!);
  assert.equal(dots.length, 26);
  for (const d of dots) assert.match(d, /^(?:M\d+ \d+h0)+$/);
  assert.ok(html.includes(t('atlas.noLine')) && html.includes(t('territory.rule')));
});

test('a place in Western Sahara opens with the line of the standing note that its page shows', () => {
  const words = JSON.parse(/data-strings="([^"]*)"/.exec(body())![1]!.replaceAll('&quot;', '"').replaceAll('&amp;', '&')) as Record<string, string>;
  assert.equal(words.note, t('territory.rule'));
  // tests/atlas.test.js opens such a place, and one without the mark, on the map and in the list.
  const flagged = (store.byClass.get('place') ?? []).map((r) => pointOf(r, store.lands.map((l) => l.id))).filter((p) => p?.[9]);
  assert.ok(flagged.length > 10);
});

test('the filters are named from the strings file, one for each group', () => {
  for (const g of GROUPS) assert.ok(body().includes(`data-g="${g}" checked> `) && body().includes(t(`atlas.g.${g}s`)), g);
});

test('the legend alone explains a mark: the five shapes, each different, with the words of the checkboxes', () => {
  const html = body();
  const legend = /<ul class="atlas-key-shapes">(.*?)<\/ul>/.exec(html)![1]!;
  const rows = [...legend.matchAll(/<li>(<svg .*?<\/svg>)(.*?)<\/li>/g)];
  assert.deepEqual(rows.map((m) => m[2]), GROUPS.map((g) => t(`atlas.g.${g}s`)));
  assert.equal(new Set(rows.map((m) => m[1])).size, GROUPS.length);
  GROUPS.forEach((g, i) => assert.ok(html.includes(`data-g="${g}" checked> ${rows[i]![1]} ${rows[i]![2]}</label>`), g));
});

test('the address of a point on the atlas', () => {
  assert.equal(atlasAt(34.04333, -5.00333), `${ATLAS_URL}?at=10/34.0433/-5.0033`);
});

const LINE: Overlay = { id: 'test-line', label: 'A line for the test', file: 'schema/overlays/test-line.json', source: 'An invented source', url: 'https://example.org/line', date: '2015-02-20' };
const geojson = JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[-5, 34], [-4, 33]] } }] });
const files = (file: string) => (file === LINE.file ? geojson : null);

test('version 1 registers no overlay, and the page then has no switch for one', () => {
  assert.deepEqual(registered(), []);
  assert.doesNotMatch(body(), /data-overlay|atlas-lines/);
});

test('an overlay cannot be registered without a source and a date', () => {
  assert.deepEqual(overlayProblems(LINE, files), []);
  for (const [field, value, why] of [
    ['source', undefined, /names no source/], ['source', ' ', /names no source/], ['date', undefined, /has no date/], ['date', 'recent', /has no date/], ['date', '2015-13', /has no date/],
    ['url', 'http://example.org/', /no https address/], ['label', '', /no label/], ['id', 'A B', /no id/], ['file', '../x.json', /not a \.json file under schema/], ['file', 'schema/none.json', /not a GeoJSON file of lines/],
  ] as const) assert.throws(() => registered([{ ...LINE, [field]: value }], files), why, `${field}: ${value}`);
  const area = JSON.stringify({ type: 'FeatureCollection', features: [{ geometry: { type: 'Polygon' } }] });
  assert.throws(() => registered([LINE], () => area), /not a GeoJSON file of lines/);
  assert.throws(() => registered([LINE, LINE], files), /stands twice/);
});

test('an overlay is off by default, and the legend shows its source, its date and whose line it is', () => {
  const list = registered([LINE], files);
  const html = body(list);
  assert.match(html, /<input type="checkbox" autocomplete="off" data-overlay="\/atlas\/overlays\/test-line\.json"> A line for the test/);
  assert.ok(html.includes('The line is the source’s. The museum draws no border of its own.'));
  assert.ok(html.includes('<a href="https://example.org/line" rel="external">An invented source</a>, 20 February 2015'));
  assert.ok(overlaySwitches([{ ...LINE, date: '2015' }]).s.includes('</a>, 2015</span>'));
  const written = new Map<string, string>();
  emitOverlays(list, { write: (path: string, text: string) => { written.set(path, text); } } as never, files);
  assert.deepEqual([...written], [['atlas/overlays/test-line.json', geojson]]);
});

test('the box of the map has the shape of the frame of D53 in Web Mercator', () => {
  // One degree of longitude and one of latitude are equal at the equator, and near 60 degrees the second is twice the first.
  assert.ok(Math.abs(frameRatio({ west: 0, east: 1, south: -0.5, north: 0.5 }) - 1) < 1e-4);
  assert.ok(Math.abs(frameRatio({ west: 0, east: 1, south: 59.5, north: 60.5 }) - 0.5) < 1e-3);
  // The whole square of the web map: 85.0511 degrees is where its height is its width.
  assert.ok(Math.abs(frameRatio({ west: -180, east: 180, south: -85.0511288, north: 85.0511288 }) - 1) < 1e-6);
  const by = ((MAP_FRAME.east - MAP_FRAME.west) * Math.PI) / 180 / (mercator(MAP_FRAME.north) - mercator(MAP_FRAME.south));
  assert.equal(frameRatio(), by);
  assert.ok(frameRatio() > 0.91 && frameRatio() < 0.92);
  // The style sheet takes the number from the function, and the box stands before the script runs.
  const css = readFileSync(join(ROOT, 'site', 'styles', 'atlas.css'), 'utf8');
  assert.match(css, /--frame: FRAME_RATIO;/);
  assert.match(css, /\.atlas-frame \{[^}]*aspect-ratio: var\(--frame\)/);
});

test('the still picture is the drawing of the locator on the Mercator map', () => {
  assert.deepEqual(stillXY(MAP_FRAME.north, MAP_FRAME.west), [0, 0]);
  assert.deepEqual(stillXY(MAP_FRAME.south, MAP_FRAME.east), [STILL_W, STILL_H]);
  assert.equal(toMercator('M0 0l746.3 0 0 810z'), `M0 0l${STILL_W} 0 0 ${STILL_H}z`);
  assert.throws(() => toMercator('M0 0c1 1 2 2 3 3'), /command c/);
  const locator = readFileSync(join(ROOT, 'site', 'static', 'map-land.svg'), 'utf8');
  const still = stillLand(locator);
  // The land, four steps of high ground and the rivers; as many parts as the locator has, and nothing added.
  assert.equal((still.match(/<path /g) ?? []).length, 6);
  const lines = (svg: string) => [...svg.matchAll(/\bd="([^"]+)"/g)].map((m) => m[1]!.replace(/[^Mlz]/g, ''));
  assert.deepEqual(lines(still), lines(locator).filter((d) => d));
});
