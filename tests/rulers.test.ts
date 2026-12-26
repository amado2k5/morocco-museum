// The rulers of the country: the years that a source gives for a reign, the ruler before and after each ruler, and the
// order of the page /time/rulers/. The tests that name the rulers who must stand on that page, and those who must
// not, are written when the rulers of the museum are gathered (schema/rulers.json).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namedChapter, ruleYears, rulersByChapter, type Reign, type RulerRules } from '../site/lib/calendar.ts';
import { load } from '../site/lib/store.ts';
import { succession, type Person } from '../site/lib/succession.ts';
import { rulersOf, rulersPage, saysMore } from '../site/templates/calendar.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { chapterInOffice, ruleReader, type ReignRow, type RuleFile } from '../tools/ingest/lib/rule.ts';
import type { Rel, Src } from '../tools/ingest/lib/types.ts';
import { waitFor } from './lib/records.ts';

const store = load();
const { reigns } = rulersOf(store);

test('the steps of the rulers follow the rules in their order, and never contradict what the source says', waitFor('person'), () => {
  const dated = reigns.filter((x) => x.kind === 'office' && ruleYears(x));
  const rules = new Map<string, number>();
  for (const x of dated) rules.set(x.person, (rules.get(x.person) ?? 0) + 1);
  for (const id of rules.keys()) {
    const r = store.byId.get(id)!;
    // Between two rulers with one rule each, "later" and then "earlier" leads back to the same page.
    if (r.nb?.l && rules.get(id) === 1 && rules.get(r.nb.l) === 1) assert.equal(store.byId.get(r.nb.l)!.nb?.e, id, `${id} -> ${r.nb.l} does not lead back`);
    if (r.nb?.e && rules.get(id) === 1 && rules.get(r.nb.e) === 1) assert.equal(store.byId.get(r.nb.e)!.nb?.l, id, `${r.nb.e} -> ${id} does not lead on`);
    // A ruler whom the source names as the one before is the step "earlier" of this ruler, or this ruler is the step
    // "later" of that one. The page shows both lines side by side ("Succeeded by", "Later").
    for (const e of r.rel ?? []) {
      if (e[0] !== 'successor_of' || !rules.has(e[1])) continue;
      assert.ok(r.nb?.e === e[1] || store.byId.get(e[1])!.nb?.l === id, `${id} follows ${e[1]} in the source, and no step says so`);
    }
  }
  // How many rulers must have a step is a matter of fullness: the launch check counts them (D47).
});

const RULES = {
  offices: [{ id: 'topic/king', label: 'King' }, { id: 'topic/governor', label: 'Governor', under: true }],
  office_facts: [], generic_offices: [], words: [], consort: [], ruler_of: [], houses: [], exclude: [], doubt: [],
} as unknown as RulerRules;
const ruler = (id: string, office: string, from: number, to: number, more: Rel[] = []): Person =>
  ({ id: `person/${id}`, cls: 'person', label: id, rel: [['held_office', office, { s: 0, from, to }], ...more] });

test('among rulers of one year the source says who came after whom', () => {
  const after = (id: string): Rel => ['successor_of', `person/${id}`, { s: 0, office: 'topic/king' }];
  const people = [ruler('d', 'topic/king', 193, 193, [after('p')]), ruler('p', 'topic/king', 193, 193, [after('c')]), ruler('c', 'topic/king', 180, 192)];
  const s = succession(people, RULES, () => false);
  assert.deepEqual([s.get('person/c')?.l, s.get('person/p')?.l, s.get('person/d')?.l], ['person/p', 'person/d', undefined]);
});

test('a ruler who ruled two times: "earlier" is the ruler before the first rule, "later" the ruler after the last', () => {
  // a rules, b rules, a rules again, c rules.
  const a: Person = { id: 'person/a', cls: 'person', label: 'a', rel: [['held_office', 'topic/king', { s: 0, from: 100, to: 110 }], ['held_office', 'topic/king', { s: 0, from: 115, to: 120 }]] };
  const s = succession([a, ruler('b', 'topic/king', 110, 115), ruler('c', 'topic/king', 120, 130), ruler('z', 'topic/king', 90, 100)], RULES, () => false);
  assert.deepEqual(s.get('person/a'), { e: 'person/z', l: 'person/c' });
  // The ruler between the two rules leads back and on to the same ruler, as the years say.
  assert.deepEqual(s.get('person/b'), { e: 'person/a', l: 'person/a' });
  assert.deepEqual(s.get('person/c'), { e: 'person/a' });
  assert.deepEqual(s.get('person/z'), { l: 'person/a' });
});

test('a governor with no ruler above stands in the line of the rulers', () => {
  const s = succession([ruler('e', 'topic/king', 610, 641), ruler('w', 'topic/governor', 640, 664), ruler('t', 'topic/king', 700, 720)], RULES, () => false);
  assert.deepEqual([s.get('person/e')?.l, s.get('person/w')?.l, s.get('person/t')?.e], ['person/w', 'person/t', 'person/w']);
});

test('succession: the same office comes first, then a rule whose years touch; a hundred years apart is no neighbour', () => {
  const people = [
    ruler('a', 'topic/king', 100, 110), ruler('b', 'topic/king', 110, 120), ruler('g', 'topic/governor', 105, 112),
    ruler('h', 'topic/governor', 112, 125), ruler('far', 'topic/king', 400, 410),
  ];
  const s = succession(people, RULES, () => false);
  assert.deepEqual(s.get('person/b'), { e: 'person/a' });
  // The governor of the same years is no neighbour of the king while a king stands beside him.
  assert.equal(s.get('person/a')?.l, 'person/b');
  assert.equal(s.get('person/g')?.l, 'person/h');
  assert.equal(s.get('person/far'), undefined);
});

const row = (more: Partial<ReignRow> = {}): ReignRow => ({ wikidata: 'Q90000020', label: 'X', office: 'topic/king', from: 100, to: 110, src: 'source/book', loc: 'p. 1', says: 'from 100 to 110', ...more });
const file = (...rows: ReignRow[]): RuleFile => ({
  offices: [{ id: 'topic/king', wikidata: 'Q90000021', label: 'King' }], jurisdictions: [], about_dates: { qualifier: 'P1480', values: [] }, reigns: rows,
});

test('a reign from a book or an object: it takes the place of the same office with no date, and brings its source', () => {
  const rel: Rel[] = [['held_office', 'topic/king', { s: 0 }], ['born_in', 'place/x', { s: 0 }]];
  const src: Src[] = [{ id: 'source/wikidata', loc: 'Q90000020' }];
  assert.equal(ruleReader(file(row({ circa: true }))).addReigns('Q90000020', rel, src, '2026-12'), 1);
  assert.deepEqual(rel, [['born_in', 'place/x', { s: 0 }], ['held_office', 'topic/king', { s: 1, from: 100, to: 110, circa: true }]]);
  assert.deepEqual(src[1], { id: 'source/book', loc: 'p. 1', at: '2026-12' });
  // A person with no row keeps what the record has.
  assert.equal(ruleReader(file(row())).addReigns('Q90000022', rel, src, '2026-12'), 0);
});

test('a reign from a book does not go over the years of the first source without the word "instead"', () => {
  const dated = (): Rel[] => [['held_office', 'topic/king', { s: 0, from: 90, to: 95 }]];
  assert.throws(() => ruleReader(file(row())).addReigns('Q90000020', dated(), [], '2026-12'), /gives years/);
  const rel = dated();
  ruleReader(file(row({ instead: true }))).addReigns('Q90000020', rel, [], '2026-12');
  assert.deepEqual(rel, [['held_office', 'topic/king', { s: 0, from: 100, to: 110 }]]);
  // "instead" is an error when there is nothing to replace.
  assert.throws(() => ruleReader(file(row({ instead: true }))).addReigns('Q90000020', [['held_office', 'topic/king', { s: 0 }]], [], '2026-12'), /not needed/);
});

test('the chapter of a person is the one with the most years in office', () => {
  // The last two chapters follow each other and no other chapter holds their years.
  const [before, last] = [CHAPTERS.at(-2)!, CHAPTERS.at(-1)!];
  const turn = last.start;
  assert.equal(before.end, turn);
  assert.equal(chapterInOffice([{ from: turn - 20, to: turn - 5 }]), before.id);
  assert.equal(chapterInOffice([{ from: turn - 3, to: turn + 10 }]), last.id);
  assert.equal(chapterInOffice([{ from: turn - 10, to: turn + 3 }]), before.id);
  // Of two chapters with the same number of years, the earlier.
  assert.equal(chapterInOffice([{ from: turn - 5, to: turn + 5 }]), before.id);
  // An office with a first year only counts that year, and one with a last year only the year before it.
  assert.equal(chapterInOffice([{ from: turn }]), last.id);
  assert.equal(chapterInOffice([{ to: turn }]), before.id);
  assert.equal(chapterInOffice([]), undefined);
});

test('a reign of a numbered dynasty stands under the chapter of the dynasty, whatever its years say', () => {
  const chapters = [{ id: 'one', start: -300, end: -200 }, { id: 'two', start: -200, end: -100 }];
  const chapterOf = (y: number) => chapters.find((c) => y >= c.start && y < c.end)?.id;
  const x: Reign = { person: 'person/early', kind: 'office', via: 'held_office', office: 'King', from: -230, to: -220, house: 'state/h', dynasty: 1 } as Reign;
  const out = rulersByChapter([x], chapters, chapterOf, () => undefined, 2026, (r) => (r.dynasty === 1 ? 'two' : undefined));
  assert.deepEqual(out.chapters.map((c) => c.rows.filter((r) => r.reign).length), [0, 1]);
  assert.deepEqual(ruleYears(x), [-230, -220]);
});

test('a description that repeats the row is not printed again', () => {
  for (const d of ['Sultan of Morocco', 'Moroccan sultan (1600–1600)', 'Monarch', 'King of Morocco from 1961']) assert.equal(saysMore(d), false, d);
  for (const d of ['Usurper of the throne', 'Sultan of Morocco of the Saadi dynasty', 'Emir of Sijilmasa']) assert.equal(saysMore(d), true, d);
});

test('a ruler of a state that a chapter is named for stands under that chapter only', () => {
  // The chapter of a state: the one that its record gives by name. A chapter by date, or two by name, is none.
  const state = (rel: [string, string, { by?: string }?][]) => ({ cls: 'state', rel });
  assert.equal(namedChapter(state([['in_period', 'period/b', { by: 'name' }]])), 'period/b');
  assert.equal(namedChapter(state([['in_period', 'period/b', { by: 'date' }]])), undefined);
  assert.equal(namedChapter(state([['in_period', 'period/a', { by: 'name' }], ['in_period', 'period/b', { by: 'name' }]])), undefined);
  assert.equal(namedChapter({ cls: 'person', rel: [['in_period', 'period/b', { by: 'name' }]] }), undefined);
  assert.equal(namedChapter(undefined), undefined);
  // Two chapters that overlap: the second power rises while the first still stands. Without the rule a ruler of
  // the second in those years stands under both; with it, under the second only.
  const chapters = [{ id: 'period/a', start: 1100, end: 1270 }, { id: 'period/b', start: 1215, end: 1465 }];
  const early: Reign = { person: 'person/first-of-b', kind: 'office', via: 'ruler_of', office: '', officeId: 'state/b', from: 1244, to: 1258 };
  const chapterOf = (y: number): string | undefined => (y < 1270 ? 'period/a' : 'period/b');
  const under = (houseOf?: (x: Reign) => string | undefined): string[] =>
    rulersByChapter([early], chapters as never, chapterOf, () => undefined, 2026, houseOf).chapters.filter((c) => c.rows.some((r) => r.reign === early)).map((c) => c.id);
  assert.deepEqual(under(), ['period/a']);
  assert.deepEqual(under(() => 'period/b'), ['period/b']);
  // The chapter in whose years the rule lies points to it, so that it does not say "no ruler" for those years.
  const placed = rulersByChapter([early], chapters as never, chapterOf, () => undefined, 2026, () => 'period/b').chapters;
  assert.deepEqual(placed.map((c) => [c.id, c.elsewhere.map((e) => [e.reign.person, e.under])]), [['period/a', [['person/first-of-b', 'period/b']]], ['period/b', []]]);
  assert.deepEqual(rulersByChapter([early], chapters as never, chapterOf, () => undefined, 2026).chapters.map((c) => c.elsewhere.length), [0, 0]);
});

test('the page of the rulers: a chapter names the rulers of its years who stand under another chapter', waitFor('state'), () => {
  let html = '';
  rulersPage(store, { page: (_url: string, text: unknown) => { html = String(text); } } as never);
  const chapter = (slug: string): string => new RegExp(`<details class="reign-ch" data-c="${slug}">.*?</details>`, 's').exec(html)?.[0] ?? '';
  // The first Marinid emirs ruled in the years of the Almohad chapter; the last sultans in the years of the next one.
  for (const slug of ['almohads', 'wattasids-portuguese-coast']) {
    const c = chapter(slug);
    assert.match(c, /<p class="reign-else">Rulers of these years who stand under the chapter <a href="#c-marinids">The Marinids<\/a>: <a href="\/person\//, slug);
    assert.doesNotMatch(c, /<span class="says">The museum has no record of the rulers of this chapter yet\.<\/span>/, slug);
  }
  assert.match(chapter('wattasids-portuguese-coast'), /Abd al-Haqq II al-Marinid<\/a> \(1420 to 1465\)/);
  assert.doesNotMatch(chapter('marinids'), /reign-else/);
  assert.match(html, /The other chapter then names them and points to their rows\./);
});

test('the rulers of the museum: no ruler of a named state stands under another chapter', waitFor('state'), () => {
  const { got } = rulersOf(store);
  for (const c of got.chapters) {
    for (const row of c.rows) {
      if (!row.reign || row.reign.via !== 'ruler_of') continue;
      const named = namedChapter(store.byId.get(row.reign.officeId ?? ''));
      if (named) assert.equal(c.id, named, `${row.reign.person} stands under ${c.id}`);
    }
  }
});
