// The page of deep time, and the Turn of a chapter that no one power led (decision D74).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { date, span } from '../site/lib/dates.ts';
import type { Out } from '../site/lib/out.ts';
import { Notes } from '../site/lib/prose.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { seatsOnly, type Turn } from '../site/lib/turns.ts';
import { turnSection, turnTitle } from '../site/templates/axes.ts';
import { deepChapters, deepDrawing, deepPage, deepSites } from '../site/templates/deep.ts';

const store = load();
const pageOf = (s: Store): string => { let html = ''; deepPage(s, { page: (_u: string, x: string) => { html = x; } } as unknown as Out); return html; };

test('deep time holds the chapters that began before 3000 BCE, each a band with its link, and the list says the same', () => {
  const chapters = deepChapters(store);
  assert.deepEqual(chapters.map((c) => c.id), store.chapters.filter((c) => c.start < -3000).map((c) => c.id));
  const drawing = String(deepDrawing(store));
  const html = pageOf(store);
  for (const c of chapters) {
    assert.equal(drawing.split(`<a href="/${c.id}/">`).length, 2);
    assert.match(html, new RegExp(`<h3 id="h-deep-\\d"><a href="/${c.id}/">`));
    for (const r of [...deepSites(store, c).dated, ...deepSites(store, c).undated]) assert.ok(html.includes(`href="${r.url}"`), r.id);
  }
  assert.match(html, /href="\/time\/#h-line"/);
});

test('a site with a date is a mark on the scale, the older the lower; a site without one stands in the list alone', () => {
  const [first] = deepChapters(store);
  const base = store.byClass.get('monument')!.find((r) => !r.below)!;
  const site = (id: string, y?: number) => ({ ...base, id: `monument/${id}`, url: `/monument/${id}/`, label: id, chapter: first!.id, ...(y ? { start: { y, p: 'ka' }, ty: y } : { start: undefined }) }) as unknown as R;
  const s = { ...store, inChapter: new Map([[first!.id, [site('young', -20000), site('old', -300000), site('none')]]]) } as Store;
  const drawing = String(deepDrawing(s));
  const y = (id: string) => Number(new RegExp(`cy="([\\d.]+)" r="5"/><a href="/monument/${id}/">`).exec(drawing)?.[1]);
  assert.ok(y('old') > y('young'));
  assert.doesNotMatch(drawing, /monument\/none/);
  assert.match(pageOf(s), /Sites with a date[\s\S]*c\. 300,000 years ago[\s\S]*Sites without a date in the records yet[\s\S]*monument\/none/);
});

test('Jebel Irhoud stands on the scale with the date of the page that its record cites', () => {
  const r = store.byId.get('monument/jebel-irhoud')!;
  assert.equal(r.src[r.start!.s!]!.id, 'source/richter-2017-age-hominin-fossils-jebel');
  assert.match(String(deepDrawing(store)), /<circle [^>]*\/><a href="\/monument\/jebel-irhoud\/">/);
  assert.match(pageOf(store), /Sites with a date[\s\S]*jebel-irhoud[\s\S]*c\. 315,000 years ago/);
});

test('a date in thousands of years is never printed as an exact year', () => {
  assert.equal(date({ y: -300000, p: 'ka' }), 'about 300,000 years ago');
  assert.equal(span({ y: -12000, p: 'ka' }), 'from c. 12,000 BCE');
});

test('the Turn of a chapter of history with `sites` alone speaks of its places, and that of deep time of traces', () => {
  const c = store.chapters.find((x) => x.id === 'period/after-rome')!;
  const turn: Turn = { chapter: c.id, sites: [{ place: 'place/fez', s: { id: 'source/wikidata', loc: 'trial' } }] };
  const html = String(turnSection(store, c, new Notes(), turn));
  assert.match(html, /<h2 id="h-turn">Places without one leading power<\/h2>[\s\S]*No one power led\. Places of this time are known in: [\s\S]*<dt>Places of this time<\/dt>[\s\S]*href="\/place\/fez\/"/);
  assert.doesNotMatch(html, /[Tt]races|Who held which land|the power held it/);
  const deep = store.chapters.find((x) => x.deep)!;
  assert.equal(turnTitle(deep, turn), 'Where traces are known');
  assert.match(String(turnSection(store, deep, new Notes(), { ...turn, chapter: deep.id })), /Lands with known traces/);
  // A Turn without `sites`, and a chapter whose Turn is not written.
  assert.equal(turnTitle(c, {}), 'Who held which land');
  assert.equal(turnTitle({ ...c, id: 'period/without-a-turn' }, undefined), 'Who held which land');
});

test('a chapter without a site keeps its heading and says nothing of what the museum does not have', () => {
  const none = pageOf({ ...store, inChapter: new Map() } as Store);
  assert.equal(none.match(/<h3 id="h-deep-\d">/g)?.length, deepChapters(store).length);
  assert.doesNotMatch(none, /has no site|<h4>/);
  assert.doesNotMatch(pageOf(store), /has no site/);
});

test('a Turn with seats alone has its own title, and one that also marks a land has not', () => {
  const c = store.chapters.find((x) => !x.deep)!;
  const s = { id: 'source/x', loc: 'p.1' };
  const seats: Partial<Turn> = { sat: [{ place: 'place/rabat', s }], beyond: [{ text: 'A zone in words', s }] };
  assert.equal(seatsOnly(seats), true);
  assert.equal(turnTitle(c, seats), 'Where power sat');
  assert.equal(seatsOnly({ ...seats, partly: [{ land: 'land/rif', s }] }), false);
  assert.equal(turnTitle(c, { ...seats, reached: [{ land: 'land/rif', s }] }), 'Who held which land');
  assert.equal(seatsOnly({}), false);
  assert.equal(seatsOnly(undefined), false);
});
