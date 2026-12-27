// The rules of the roads (work order 14, tools/ingest/lib/roads.ts), on invented segments and places.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { thurayya } from '../site/lib/derived.ts';
import { load } from '../site/lib/store.ts';
import { handProblems, handRecord, isChain, joinedBy, joinTown, placesOfEnds, romanRows, sortOut, whyOut, type HandRoute, type Segment } from '../tools/ingest/lib/roads.ts';

type P = [number, number];
const seg = (id: number, name: string, line: P[], more: Record<string, unknown> = {}, places: Segment['properties']['pleiadesPlaces'] = []): Segment => ({
  geometry: { type: 'LineString', coordinates: line },
  properties: { properties: { _id: id, name, type: 'Main Road', lowerDate: 0, upperDate: 0, segmentCertainty: 'Conjectured', itinerary: null, bibliography: 'BAtlas 28', _lengthInKm: 10, ...more }, pleiadesPlaces: places },
});
const A: P = [-5.8, 35.7], B: P = [-5.9, 35.5], C: P = [-6, 35.3];
const src = { id: 'source/itiner-e' };
const rows = (l: Segment[]) => romanRows(l, placesOfEnds(l).joined, (t) => (t === 'Alpha' ? 'place/tangier' : undefined), src);

test('two segments with their ends turned round are one row, in the same order on every run', () => {
  const list = [seg(7, 'Beta-Alpha', [C, B]), seg(3, 'Alpha-Beta', [A, B]), seg(5, 'Beta-Gamma', [C, A])];
  const out = rows(list);
  assert.deepEqual(out.map((r) => r.segments), [[3, 7], [5]]);
  assert.deepEqual(out[0]!.stretch.km, [20]);
  assert.deepEqual(out[0]!.stretch.from, { t: 'Alpha', id: 'place/tangier' });
  assert.deepEqual(out[0]!.stretch.to, { t: 'Beta' });
  assert.deepEqual(out[0]!.stretch.line![0]![0], [35.7, -5.8]);
  assert.deepEqual(rows([...list].reverse()), out);
});

test('a row whose segments form no chain gives the length of each and no sum', () => {
  assert.deepEqual(rows([seg(1, 'Alpha-Beta', [A, B]), seg(2, 'Alpha-Beta', [A, [-5.7, 35.6], B], { _lengthInKm: 11 })])[0]!.stretch.km, [10, 11]);
  // The same line two times counts once, and both numbers are cited.
  const [twice] = rows([seg(1, 'Alpha-Beta', [A, B]), seg(2, 'Alpha-Beta', [A, B]), seg(3, 'Alpha-Beta', [B, C])]);
  assert.deepEqual([twice!.stretch.km, twice!.stretch.line!.length, twice!.src.loc], [[20], 2, 'segments 1, 2, 3']);
  assert.deepEqual(rows([seg(1, 'Alpha-Beta', [A, [-5.85, 35.6]]), seg(2, 'Alpha-Beta', [B, C])])[0]!.stretch.km, [10, 10]);
  const fork: P[][] = [[A, B], [B, C], [B, [-6.2, 35.5]]];
  assert.equal(isChain(fork), false);
  assert.equal(isChain(fork.slice(0, 2)), true);
});

test('a date of 0 makes no year, another date stops the tool, and words of two kinds stand with their lengths', () => {
  const [r] = rows([seg(1, 'Alpha-Beta', [A, B]), seg(2, 'Alpha-Beta', [B, C], { segmentCertainty: 'Certain', _lengthInKm: 0.81 })]);
  assert.equal(r!.stretch.cert, 'Conjectured (10 km), Certain (0.8 km)');
  assert.doesNotMatch(JSON.stringify(r), /"y":|year/);
  assert.throws(() => rows([seg(1, 'Alpha-Beta', [A, B], { lowerDate: 40 })]), /has a date/);
  assert.equal(rows([seg(1, 'Alpha-Beta', [A, B], { bibliography: null })])[0]!.src.note, 'The segment has no bibliography.');
});

test('a segment in Algeria, one across the line and a sea lane are left out, each with its reason', () => {
  assert.equal(whyOut(seg(1, 'X-Y', [[-1.5, 35], [-1.2, 35]])), 'east of 1.95° west');
  assert.equal(whyOut(seg(1, 'X-Y', [[-2.1, 35], [-1.2, 35]])), 'across 1.95° west');
  assert.equal(whyOut(seg(1, 'X-Y', [A, B], { type: 'Sea Lane' })), 'a sea lane');
  assert.equal(whyOut(seg(1, 'X-Y', [A, B])), undefined);
  assert.throws(() => whyOut(seg(1, 'X-Y', [A, B], { type: 'River' })), /no rule says/);
  // A stretch is whole or it is out.
  const { used, out } = sortOut([seg(1, 'X-Y', [A, B]), seg(2, 'Y-X', [[-2.1, 35], [-1.2, 35]]), seg(3, 'X-Z', [A, B])]);
  assert.deepEqual([used.length, out.map((x) => x.why)], [1, ['the rest of a stretch that crosses 1.95° west', 'across 1.95° west']]);
});

test('an end is a listed place only by its name and within 2 km; a near place with another name is reported', () => {
  const place = (id: number, name: string, at: P) => ({ id, geometry: { coordinates: at }, properties: { name } });
  const { joined, other } = placesOfEnds([seg(1, 'Alpha-Beta', [A, B], {}, [place(10, 'Alpha?', [-5.8, 35.71]), place(11, 'Beta', [-5.9, 35.473]), place(12, 'Delta', [-5.9, 35.505])])]);
  assert.deepEqual([...joined.keys()], ['Alpha']);
  assert.deepEqual(other.map((x) => x.name), ['Delta']);
});

test('a line that stops short of a place that is known says so, and is silent where the place is not sure', () => {
  const place = (id: number, name: string, at: P) => ({ id, geometry: { coordinates: at }, properties: { name } });
  const list = [seg(1, 'Alpha-Beta', [A, B], {}, [place(10, 'Alpha', A), place(11, 'Beta?', B)]), seg(2, 'Alpha-Gamma', [[-5.8, 35.6], C]), seg(3, 'Beta-Gamma', [[-5.9, 35.4], C])];
  assert.deepEqual(rows(list).map((r) => r.stretch.short), [undefined, ['Alpha'], undefined]);
  assert.match(rows(list)[2]!.src.note!, /marks the place of Beta as not sure/);
});

test('a medieval place joins a record by its Arabic name and by its distance, never by one of them', () => {
  const rec = (id: string, ar: string, geo: P) => ({ id, geo, names: [{ t: ar, lang: 'ar' }] });
  const town = { key: 'TANJA', en: 'Tanja', ar: ['تنجة'], geo: [35.78, -5.85] as P };
  assert.equal(joinTown(town, [rec('place/tangier', 'طنجة', [35.77, -5.8])])?.id, 'place/tangier');
  assert.equal(joinTown(town, [rec('place/tangier', 'طنجة', [35.42, -5.8])]), undefined);
  assert.equal(joinTown(town, [rec('place/asilah', 'أصيلة', [35.77, -5.8])]), undefined);
});

test('a bend of a route is no stop: the way goes on to the next named place', () => {
  const ways = [{ from: 'A', to: 'ROUTPOINT1', id: '1' }, { from: 'B', to: 'ROUTPOINT1', id: '2' }, { from: 'B', to: 'C', id: '3' }];
  assert.deepEqual(joinedBy('A', ways), [{ to: 'B', ids: ['1', '2'] }]);
  assert.deepEqual(joinedBy('B', ways).map((x) => x.to), ['A', 'C']);
});

test('a road from a book needs a page for every stretch, two stops with a record, and its reader', () => {
  const good: HandRoute = { id: 'route/x', kind: 'caravan-route', label: 'X', desc: 'X.', by: 'a reader', on: '2026-12-27', stops: [{ id: 'place/fez' }, { t: 'El-Mezi' }, { id: 'place/sijilmasa' }], stretches: [{ source: 'source/b', loc: 'p. 280' }, { source: 'source/b', loc: 'p. 281' }] };
  assert.deepEqual(handProblems([good]), []);
  assert.match(handProblems([{ ...good, stretches: [good.stretches[0]!, { source: '', loc: '' }] }]).join(), /stretch 2 names no source/);
  assert.match(handProblems([{ ...good, stretches: good.stretches.slice(1) }]).join(), /3 stops need 2 stretches/);
  assert.match(handProblems([{ ...good, stops: [{ id: 'place/fez' }, { t: 'a' }, { t: 'b' }] }]).join(), /fewer than two stops/);
  assert.deepEqual(handRecord(good, { by: 'ingest/roads', v: 1 } as never).stops!.map((s) => s.s), [0, 0, 1]);
  assert.deepEqual(handProblems((JSON.parse(readFileSync('schema/routes.json', 'utf8')) as { rows: HandRoute[] }).rows), []);
});

test('every edge of a road has its row or stop, every row or stop with a record its edge, and every stretch its source', () => {
  const s = load(), all = s.byClass.get('route') ?? [];
  assert.ok(all.length);
  for (const r of all) {
    const named = new Set([...(r.stretches ?? []).flatMap((x) => [x.from.id, x.to.id]), ...(r.stops ?? []).map((x) => x.id)].filter(Boolean));
    assert.deepEqual([...named].sort(), (r.rel ?? []).filter((e) => e[0] === 'passes').map((e) => e[1]).sort(), r.id);
    for (const x of r.stretches ?? []) assert.ok(r.src[x.s!], r.id);
  }
  for (const x of thurayya()!.rows) for (const id of [x.place, x.id]) assert.ok(!id || s.byId.has(id), id);
});
