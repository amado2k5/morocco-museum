// The douars of the census (work order 01): the join to the stored Wikidata, the rows of the communes, and the entries of the search.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { placesCompleteProblems } from '../tools/check/places-complete.ts';
import { DOUAR_FILE, douarLabelAgrees, populations, type Douar } from '../tools/ingest/lib/census.ts';
import { communesOf, joinDouars, printedName, villageRowsOf } from '../tools/ingest/lib/douars.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';
import { listedPlaces, villagesOf } from '../site/lib/derived.ts';
import { load } from '../site/lib/store.ts';
import { villageAnchor, villageEntries } from '../site/lib/villages.ts';
import { classOf } from '../site/scripts/search-keys.js';

const row = (code: string, ar: string, fraction_ar: string, population = 100): Douar =>
  ({ code, commune: '10010301', kind: 'grouped', ar, fraction_ar, commune_ar: 'جماعة', cercle_ar: '', province_ar: '', region_ar: '', households: 10, population });
const entity = (q: string, ar: string): WdEntity => ({ q, ar, en: q, sl: {}, nsl: 0, c: {} } as unknown as WdEntity);
// The commune Qc holds the fractions Qf1 and Qf2; each douar of the source lies in a fraction.
const parents = new Map([['Q1', ['Qf1']], ['Q2', ['Qf2']], ['Q3', ['Qc']], ['Qf1', ['Qc']], ['Qf2', ['Qc']], ['Q9', ['Qx']]]);
const communes = new Map([['Qc', '10010301']]);
const fraction = (q: string) => (q === 'Qf1' ? new Set(['السواحل']) : undefined);
const join = (rows: Douar[], entities: WdEntity[]) => joinDouars(rows, entities, parents, communes, fraction);

test('a douar joins through its fraction, and an entity that reaches no commune joins nothing', () => {
  assert.deepEqual([...communesOf('Q1', parents, communes)], [['10010301', 'Qf1']]);
  assert.deepEqual([...communesOf('Q3', parents, communes)], [['10010301', undefined]]);
  const { joined, report } = join([row('a', 'أغبال', 'x')], [entity('Q1', 'اغبال'), entity('Q9', 'أغبال')]);
  assert.deepEqual([...joined].map(([code, j]) => [code, j.e.q, j.by]), [['a', 'Q1', 'name']]);
  assert.equal(report['an entity of a douar that reaches no commune of the census'], 1);
});

test('two rows of one name join nothing, unless the fraction or the count tells them apart', () => {
  const rows = [row('a', 'أغبال', 'السواحل'), row('b', 'أغبال', 'الجبل', 240)];
  assert.deepEqual([...join(rows, [entity('Q1', 'أغبال')]).joined].map(([code, j]) => [code, j.by]), [['a', 'name and fraction']]);
  assert.equal(join(rows, [entity('Q2', 'أغبال')]).joined.size, 0);
  assert.equal(join(rows, [entity('Q3', 'أغبال')]).joined.size, 0);
});

test('an entity that gives another count for the year of the census joins nothing', () => {
  const counted = (n: number) => ({ ...entity('Q1', 'أغبال'), c: { P1082: [{ v: n, q: { P585: { t: '+2024-09-01T00:00:00Z', p: 11 } } }] } }) as unknown as WdEntity;
  assert.deepEqual(populations(counted(100)), [{ year: 2024, n: 100 }]);
  assert.equal(join([row('a', 'أغبال', 'x')], [counted(100)]).joined.size, 1);
  assert.equal(join([row('a', 'أغبال', 'x')], [counted(97)]).joined.size, 0);
});

test('two entities that claim one row are both left out', () => {
  assert.equal(join([row('a', 'أغبال', 'x')], [entity('Q1', 'أغبال'), entity('Q2', 'أغبال')]).joined.size, 0);
});

test('the English label must be the name of the census, whole or a part of it', () => {
  for (const [label, ar] of [['Aghbal', 'أغبال'], ['Douar Righa', 'ريغة'], ['Agla', 'أكلا أحدادين'], ['El Brahma', 'لبراهمة'], ['Laghouazi', 'الغوازي'], ['Bou Abbad', 'بوعباد'], ['Oulad Bouachate', 'بوعشات']]) assert.ok(douarLabelAgrees(label!, ar!), label);
  for (const [label, ar] of [['Aït Aazimène', 'بني عزيمان'], ['Torres Castle', 'طوريس القلعة'], ['Azmamra', 'المعصرة'],
    // Short names: one consonant that differs is another name; so is another first word.
    ['Amlaouk', 'املوحة'], ['Aouacha', 'أوجا'], ['Timisse', 'تينيس'], ['Sidi Youssef', 'أيت يوسف'], ['Aïn Mayyit', 'آيت مايت'], ['Bou Chia', 'بني شيا']]) assert.ok(!douarLabelAgrees(label!, ar!), label);
});

test('a row has the name of the census, or the label of its record with that name beside it; a lone bracket goes', () => {
  const rows = (list: Douar[]) => villageRowsOf(list, 2024, (c) => (c === 'b' ? { id: 'place/aghbal', label: 'Aghbal' } : undefined));
  assert.deepEqual(rows([row('a', 'أغبال', 'x'), row('c', 'أغبال', 'x')])[0], { name: 'أغبال', people: 100, at: '2024' });
  // Two lines of one name in two fractions say which fraction each is in.
  assert.deepEqual(rows([row('a', 'أغبال', 'x'), row('b', 'أغبال', 'y')]), [{ name: 'أغبال', in: 'x', people: 100, at: '2024' }, { name: 'Aghbal', ar: 'أغبال', id: 'place/aghbal', in: 'y', people: 100, at: '2024' }]);
  assert.equal(printedName('(بن شرو'), 'بن شرو');
  assert.equal(printedName('علوانة (2)'), 'علوانة (2)');
});

test('the rows of all communes are the whole list, and no douar without a position has a record', () => {
  const places = [...allRecords()].filter((r) => r.id.startsWith('place/'));
  const douars = places.filter((r) => r.ext?.hcp?.length === 13);
  const files = listedPlaces('villages').map((id) => villagesOf(id)!);
  const rows = files.flatMap((f) => f.rows);
  // The list of 1 September 2024: 33,189 lines in 1,279 communes, 13,551,229 people (docs/work-orders/01-villages-and-douars.md, section 3).
  assert.deepEqual([files.length, rows.length, rows.reduce((a, r) => a + r.people!, 0)], [1279, 33189, 13551229]);
  if (existsSync(DOUAR_FILE)) assert.equal(rows.length, readFileSync(DOUAR_FILE, 'utf8').trim().split('\n').length);
  assert.ok(douars.length > 1000 && douars.every((r) => r.geo && r.ext!.wikidata));
  assert.equal(rows.filter((r) => r.id).length, douars.length);
});

test('every row without a record is an entry of the search that leads to its own line', () => {
  const store = load();
  const entries = villageEntries(store);
  assert.equal(new Set(entries.map((e) => e.url)).size, entries.length);
  const rows = listedPlaces('villages').reduce((n, id) => n + villagesOf(id)!.rows.filter((r) => !r.id).length, 0);
  assert.equal(entries.length, rows);
  assert.equal(classOf(entries[0]!.url!), 'place');
  assert.ok(entries[0]!.url!.endsWith(villageAnchor(villagesOf(entries[0]!.id.split('#')[0]!)!.rows.findIndex((r) => r.name === entries[0]!.label))));
});

test('the check finds a douar under the wrong commune', () => {
  const census = [{ id: 'source/hcp-census-2024' }];
  const facts = ['population', 'households'].map((k) => ({ k, v: 5, at: '2024', s: 0 }));
  const commune = { id: 'place/c', kind: 'commune', label: 'C', ext: { hcp: '10010301' } };
  const douar = (hcp: string) => ({ id: 'place/d', kind: 'douar', label: 'D', names: [{ t: 'اسم', lang: 'ar', s: 0 }], geo: [34, -5], ext: { hcp, wikidata: 'Q1' }, rel: [['located_in', 'place/c', { s: 0 }]], facts, src: census });
  const said = (hcp: string) => placesCompleteProblems([commune, douar(hcp)] as never, new Map()).filter((p) => p.id === 'place/d').map((p) => p.message);
  assert.deepEqual(said('0010301201001'), []);
  assert.match(said('0010303201001').join(), /is of another commune than place\/c/);
});
