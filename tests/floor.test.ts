// The floor of a page and what follows from it (decision D72): the three conditions, the row on the page of the parent,
// the measure, and the checks `ties`, `floor` and `coverage`.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { floorProblems, tieProblems } from '../tools/check/floor.ts';
import { measure } from '../tools/ingest/lib/coverage.ts';
import { country } from '../tools/ingest/lib/country.ts';
import { belowFloor, hasLabel, hasLine, kindsOf, missing, parentOf, rowAnchor, statesTie, type Low } from '../tools/ingest/lib/floor.ts';
import type { Rec, Rel } from '../tools/ingest/lib/types.ts';
import { Out } from '../site/lib/out.ts';
import { load, rowsOf } from '../site/lib/store.ts';
import { rowsSection } from '../site/templates/parts.ts';

const rec = (id: string, more: Partial<Rec> = {}): Low => ({ id, label: 'A Thing', kind: 'battle', src: [{ id: 'source/a' }], ...more });
const none = () => undefined;
const lacks = (r: Low, others: Low[] = [], account?: string, into: [string, string][] = []) => { const all = new Map([r, ...others].map((x) => [x.id, x])); return missing(r, (id) => all.get(id), into, account); };
/** A battle that meets the three conditions by three kinds: a place, a date and a participant. */
const full = (more: Partial<Rec> = {}) => rec('event/a', { desc: 'Battle of 1500 at A Town.', start: { y: 1500 }, rel: [['occurred_at', 'place/town', {}], ['had_participant', 'state/s', {}]], ...more });
const near = [rec('place/town'), rec('state/s')];

test('a record that meets the three conditions has a page', () => {
  assert.deepEqual(lacks(full(), near), []);
});

test('condition 1: an English label, and a line that is not the raw description of a source', () => {
  assert.equal(hasLabel(rec('event/a', { label: '\u0645\u0639\u0631\u0643\u0629' })), false, 'a name in Arabic letters alone');
  assert.equal(hasLabel(rec('event/a', { x: { labelLang: 'fr' } })), false);
  const mosque = (names: Rec['names']) => rec('monument/m', { label: 'Mosquée A', x: { labelLang: 'fr' }, names });
  assert.equal(hasLabel(mosque([{ t: 'Mosquée A', lang: 'fr' }])), true, 'a monument whose only Latin name is French, and says so');
  assert.equal(hasLabel(mosque([])), false, 'the name has no tag of its language');
  const raw = { desc: 'battle', x: { ds: 0 }, src: [{ id: 'source/wikidata' }] };
  assert.equal(hasLine(rec('event/a', raw)), false);
  assert.equal(hasLine(rec('event/a', { ...raw, tie: 'The A Sultanate took part.' })), true);
  assert.equal(hasLine(rec('event/a', raw), 'An account.'), true);
  assert.deepEqual(lacks(full({ desc: undefined }), near), ['line']);
});

test('condition 2: a stated tie, of its own or of a record that it links to; a chapter by the date alone is none', () => {
  const dated: Rel = ['in_period', 'period/p', { by: 'date' }], given: Rel = ['in_period', 'period/p', { by: 'source' }];
  assert.equal(statesTie(rec('event/a', { rel: [dated] })), false);
  assert.equal(statesTie(rec('event/a', { rel: [given] })), true);
  assert.equal(statesTie(rec('topic/t', { facts: [{ k: 'country', v: country().name }] })), true);
  assert.equal(statesTie(rec('event/a', { facts: [{ k: 'country', v: country().name }] })), false, 'the country alone is no tie of an event');
  const loose = full({ rel: [['part_of', 'event/war', {}], dated], facts: [{ k: 'x', v: 1 }] });
  assert.deepEqual(lacks(loose, [rec('event/war')]), ['tie']);
  assert.deepEqual(lacks(loose, [rec('event/war', { rel: [['occurred_at', 'place/town', {}]] })]), [], 'the tie of the war is a tie of its battle');
});

test('condition 3: an account, or a picture, or three kinds of facts and links, or the position of a place', () => {
  const thin = full({ start: undefined });
  assert.deepEqual(lacks(thin, near), ['matter']);
  assert.deepEqual(lacks(thin, near, 'An account.'), []);
  assert.deepEqual(lacks({ ...thin, img: ['media/m'] }, near), []);
  assert.deepEqual(lacks(rec('place/p', { desc: 'Settlement.', geo: [31, -7] })), []);
  assert.deepEqual(lacks(rec('place/p', { desc: 'Settlement.' })), ['matter']);
  // Two links of one kind are one kind; a land, a chapter by date, a note and a link to no record count nothing.
  const same = rec('group/g', { rel: [['located_in', 'place/town', {}], ['located_in', 'place/b', {}], ['in_land', 'land/l', {}], ['in_period', 'period/p', { by: 'date' }], ['near', 'place/gone', {}]], facts: [{ k: 'note', v: 'x' }] });
  assert.deepEqual([...kindsOf(same, (id) => id !== 'place/gone')], ['link located_in']);
  assert.deepEqual([...kindsOf(same, none as never, [['member_of', 'person/a'], ['member_of', 'person/b']])], ['link to it member_of']);
});

test('a record below the floor is a row of the place, the state or the person that it is tied to, else of its chapter, and never of a record without a page', () => {
  const r = rec('event/a', { rel: [['had_participant', 'state/s', {}], ['occurred_at', 'place/town', {}], ['in_period', 'period/p', {}]] });
  assert.equal(parentOf(r, () => true), 'place/town');
  assert.equal(parentOf(r, (id) => id !== 'place/town'), 'state/s');
  assert.equal(parentOf(r, (id) => id.startsWith('period/')), 'period/p');
  assert.equal(parentOf(r, () => false), undefined);
  assert.equal(rowAnchor('event/a-siege'), 'row-event-a-siege');
});

test('the museum of today: every record below the floor is one row, on the page of its parent or on the list of its class', () => {
  const store = load();
  let n = 0;
  for (const r of store.byId.values()) {
    if (!r.low) continue;
    n++;
    const [page, anchor] = r.url.split('#') as [string, string];
    assert.equal(anchor, rowAnchor(r.id));
    const key = r.parent ?? page;
    assert.ok(rowsOf(store, key).includes(r), r.id);
    assert.ok(String(rowsSection(store, key)).includes(` id="${anchor}"`), r.id);
    if (r.parent) assert.equal(store.byId.get(r.parent)?.low, undefined, `${r.parent} has a page`);
  }
  assert.equal(n, belowFloor(new Map([...store.byId].map(([id, r]) => [id, r as unknown as Low]))).size);
});

test('a link to a record below the floor leads to its row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'museum-out-'));
  try {
    const out = new Out(dir);
    out.moved = new Map([['/event/a/', '/place/town/#row-event-a']]);
    out.page('/x/', '<a href="/event/a/">A</a> <a href="/event/b/">B</a> <a href="/event/a/#h-account">A</a>');
    assert.equal(readFileSync(join(dir, 'x', 'index.html'), 'utf8'), '<a href="/place/town/#row-event-a">A</a> <a href="/event/b/">B</a> <a href="/place/town/#row-event-a">A</a>');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the check `ties` asks a clause of a record that lies in no place of the museum', () => {
  const say = (r: Partial<Rec> & { id: string }) => tieProblems([r as Rec]).map((p) => p.message).join();
  for (const cls of ['person', 'object', 'monument', 'event', 'work', 'group']) assert.match(say({ id: `${cls}/a` }), /does not say what ties it/, cls);
  assert.equal(say({ id: 'event/a', tie: 'The A Sultanate took part.' }), '');
  assert.equal(say({ id: 'event/a', rel: [['occurred_at', 'place/town', {}]] }), '');
  assert.match(say({ id: 'person/a', rel: [['located_in', 'place/town', {}]] }), /does not say/, 'a person lies nowhere');
  assert.match(say({ id: 'event/a', tie: ' ' }), /the clause of the tie is/);
  assert.equal(say({ id: 'place/a' }), '');
});

test('the check `floor`: a page above it, a row with a redirect below it, no node of the graph, no flag in the data', () => {
  const high = { id: 'event/b', url: '/event/b/' }, low = { id: 'event/a', low: ['matter'], parent: 'place/town', url: '/place/town/#row-event-a' };
  const pages: Record<string, string> = { 'event/b/': 'x', 'place/town/': '<li id="row-event-a">A</li>' };
  const run = (list: object[], p = pages, to: Record<string, string> = { '/event/a/': '/place/town/' }, nodes: string[] = []) => floorProblems(list as never, () => true, (a) => p[a] ?? null, to, new Set(nodes)).map((x) => x.message).join('\n');
  assert.equal(run([high, low]), '');
  assert.match(run([high], {}), /made no page of it/);
  assert.match(run([low], { ...pages, 'event/a/': 'x' }), /made a page of it/);
  assert.match(run([low], { 'place/town/': 'x' }), /has no row of event\/a/);
  assert.match(run([low], pages, {}), /does not lead to \/place\/town\//);
  assert.match(run([low], pages, undefined, ['event/a']), /is a node of the graph/);
  assert.match(run([{ ...high, flags: ['below-floor'] }]), /stands in the data/);
});

test('the measure counts records, pages, rows, accounts and pictures by class and by chapter', () => {
  const p = 'period/marinids';
  const list = [rec('state/s'), rec('place/town', { geo: [34, -5], desc: 'Town.' }), full({ rel: [['occurred_at', 'place/town', {}], ['had_participant', 'state/s', {}], ['in_period', p, {}]], img: ['media/m'] }),
    rec('event/thin', { desc: 'Battle.', rel: [['in_period', p, {}]] })];
  const c = measure(new Map(list.map((r) => [r.id, r as Rec])), (id) => (id === 'state/s' ? 'An account.' : undefined));
  assert.deepEqual(c.classes.event, { records: 2, pages: 1, below: 1, accounts: 0, im: 0, pictures: 1 });
  assert.deepEqual(c.chapters[p], { records: 2, pages: 1, below: 1, accounts: 0, im: 0, pictures: 1 });
  assert.equal(c.classes.state!.accounts, 1);
  assert.deepEqual(c.below, { classes: { event: { [p]: 1 } }, conditions: { line: 0, tie: 0, matter: 1 } });
});
