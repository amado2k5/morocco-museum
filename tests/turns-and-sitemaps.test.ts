// Two rules of decision D77: the Turn of a chapter since 1956 says nothing of who held Western Sahara, and the page of a day without a
// record is the one kind of page that no sitemap names.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Store } from '../site/lib/store.ts';
import { t } from '../site/lib/strings.ts';
import { openQuestion, turnFaults, type Turn, type TurnMark } from '../site/lib/turns.ts';
import { isEmptyDay, sitemapProblems } from '../tools/check/built.ts';
import { MARK, strayNotes, territoryProblems } from '../tools/check/territory.ts';

const SOUTH = 'land/south', NORTH = 'land/north';
const store = {
  lands: [{ id: SOUTH, territory_note: true }, { id: NORTH }],
  chapters: [{ id: 'period/before', start: 1912 }, { id: 'period/since', start: 1956 }],
  byId: new Map(Object.entries({
    'place/in-the-south': { id: 'place/in-the-south', land: SOUTH }, 'place/flagged': { id: 'place/flagged', land: NORTH, flags: ['western-sahara'] }, 'place/north': { id: 'place/north', land: NORTH },
  })),
} as unknown as Store;
const s = { id: 'source/a-book' };
const turn = (chapter: string, key: 'reached' | 'partly' | 'sat', mark: Omit<TurnMark, 's'>): Turn => ({ chapter, [key]: [{ ...mark, s }] });

test('since 1956 a land or a place of Western Sahara is neither reached nor partly reached', () => {
  for (const key of ['reached', 'partly'] as const) {
    for (const mark of [{ land: SOUTH }, { place: 'place/in-the-south' }, { place: 'place/flagged' }]) {
      const faults = turnFaults(store, [turn('period/since', key, mark)]);
      assert.equal(faults.length, 1, JSON.stringify(mark));
      assert.match(faults[0]!, /is in Western Sahara; since 1956 the map says nothing of who held it/);
    }
    assert.deepEqual(turnFaults(store, [turn('period/since', key, { land: NORTH }), turn('period/since', key, { place: 'place/north' })]), []);
    // The chapters before 1956 are history like any other.
    assert.deepEqual(turnFaults(store, [turn('period/before', key, { land: SOUTH })]), []);
  }
  assert.deepEqual([1955, 1956].map((start) => openQuestion({ start })), [false, true]);
});

test('the faults of names are found as before', () => {
  assert.match(turnFaults(store, [turn('period/none', 'sat', { land: NORTH })])[0]!, /is no chapter/);
  assert.match(turnFaults(store, [turn('period/since', 'sat', { land: 'land/none' })])[0]!, /is no land/);
});

test('the page of a chapter since 1956 must carry the standing note, and is no stray', () => {
  const pages = (html: string) => (address: string) => (address === 'period/since/' ? html : null);
  assert.equal(territoryProblems([], [], pages('<h1>x</h1>'), () => [], ['period/since']).length, 1);
  assert.deepEqual(territoryProblems([], [], pages(MARK), () => [], ['period/since']), []);
  assert.equal(strayNotes(['period/since'], [], pages(MARK)).length, 1);
  assert.deepEqual(strayNotes(['period/since'], ['period/since'], pages(MARK)), []);
});

test('every page is in one sitemap; the page of a day without a record is in none, and no other page is excused', () => {
  const pages = ['/', '/day/01-01/', '/day/01-02/'];
  const empty = new Set(['/day/01-02/']);
  const maps = (...urls: string[]) => urls.reduce((m, u) => m.set(u, (m.get(u) ?? 0) + 1), new Map<string, number>());
  assert.deepEqual(sitemapProblems(pages, empty, maps('/', '/day/01-01/')), []);
  assert.match(sitemapProblems(pages, empty, maps('/', '/day/01-01/', '/day/01-02/'))[0]!, /day without a record and is in a sitemap/);
  assert.match(sitemapProblems(pages, empty, maps('/'))[0]!, /\/day\/01-01\/ is in 0 sitemaps/);
  assert.match(sitemapProblems(pages, empty, maps('/', '/', '/day/01-01/'))[0]!, /is in 2 sitemaps/);
  assert.match(sitemapProblems(pages, empty, maps('/', '/day/01-01/', '/gone/'))[0]!, /is not a page/);
  // The page itself says that it has no record.
  const html = `<p>${t('cal.day.none')}</p>`;
  assert.ok(isEmptyDay('/day/01-02/', html));
  assert.ok(!isEmptyDay('/day/01-02/', '<p>Something else.</p>'));
  assert.ok(!isEmptyDay('/place/fez/', html) && !isEmptyDay('/day/', html));
});
