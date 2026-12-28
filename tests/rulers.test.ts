// The rulers of the country: the years that a source gives for a reign, the ruler before and after each ruler, and the
// order of the page /time/rulers/. The tests that name the rulers who must stand on that page, and those who must
// not, are written when the rulers of the museum are gathered (schema/rulers.json).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namedChapter, reignsOf, ruleYears, rulersByChapter, type Reign, type RulerRules } from '../site/lib/calendar.ts';
import { load } from '../site/lib/store.ts';
import { rulerRules, stateOfRule, succession, type Person } from '../site/lib/succession.ts';
import { rulersOf, rulersPage, saysMore } from '../site/templates/calendar.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { chapterInOffice, ruleReader, type ReignRow, type RuleFile } from '../tools/ingest/lib/rule.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { stateFile } from '../tools/ingest/lib/states.ts';
import type { Rel, Src } from '../tools/ingest/lib/types.ts';
import { waitFor } from './lib/records.ts';

const store = load();
const { reigns } = rulersOf(store);

test('the steps of the rulers follow the rules in their order, and never contradict what the source says', waitFor('person'), () => {
  const dated = reigns.filter((x) => x.kind === 'office' && ruleYears(x));
  const rules = new Map<string, number>();
  for (const x of dated) rules.set(x.person, (rules.get(x.person) ?? 0) + 1);
  // A state beside the line of the states (the zawiya of Dila) has a line of its own, and its one ruler keeps the step that the source names.
  const table = rulerRules(ROOT, store.chapters);
  const main = new Set(stateFile().line.map((x) => x[0]));
  const beside = (p: string): string | undefined => dated.find((x) => x.person === p && x.officeId?.startsWith('state/') && !main.has(x.officeId))?.officeId;
  for (const id of rules.keys()) {
    const r = store.byId.get(id)!;
    // A ruler without a page of their own has no steps, and the steps of the others pass over them.
    if (r.below) continue;
    // Between two rulers with one rule each, "later" and then "earlier" leads back to the same page.
    if (r.nb?.l && beside(id) === beside(r.nb.l) && rules.get(id) === 1 && rules.get(r.nb.l) === 1) assert.equal(store.byId.get(r.nb.l)!.nb?.e, id, `${id} -> ${r.nb.l} does not lead back`);
    if (r.nb?.e && beside(id) === beside(r.nb.e) && rules.get(id) === 1 && rules.get(r.nb.e) === 1) assert.equal(store.byId.get(r.nb.e)!.nb?.l, id, `${r.nb.e} -> ${id} does not lead on`);
    // A ruler whom the source names as the one before is the step "earlier" of this ruler, or this ruler is the step
    // "later" of that one. The page shows both lines side by side ("Succeeded by", "Later").
    for (const e of r.rel ?? []) {
      if (e[0] !== 'successor_of' || !rules.has(e[1]) || store.byId.get(e[1])!.below) continue;
      // Rivals began to rule in one year (the three sons of Ahmad al-Mansur, 1603), and the source sets each after another,
      // in a ring: they stand by their last years. Only such a rival may stand between a ruler and the one before.
      const began = (p: string): number => Math.min(...dated.filter((x) => x.person === p).map((x) => ruleYears(x)![0]));
      if (began(e[1]) === began(id)) continue;
      let at = r.nb?.e;
      for (let n = 0; at && at !== e[1] && began(at) === began(id) && n < 5; n++) at = store.byId.get(at)!.nb?.e;
      // The Marinid Abu Yusuf Yaqub follows the last Almohad caliph in the source, and a Marinid in the line of his own state: the step keeps to the state.
      const over = (p: string): Set<string> => new Set(dated.filter((x) => x.person === p).map((x) => stateOfRule(x.officeId ?? '', ruleYears(x)![0], table)));
      const share = (p: string): boolean => [...over(p)].some((x) => over(id).has(x));
      // The last Idrisid ruled to 974 and the first Almoravid from 1042: more than fifty years apart is no step.
      if (began(id) - Math.max(...dated.filter((x) => x.person === e[1]).map((x) => ruleYears(x)![1])) > 50) continue;
      const own = r.nb?.e !== undefined && !share(e[1]) && share(r.nb.e);
      // One who ruled more than once has one step before the first rule and one after the last: a rule between them follows by its years.
      const years = (p: string): [number, number][] => dated.filter((x) => x.person === p).map((x) => ruleYears(x)!);
      const again = rules.get(id)! + rules.get(e[1])! > 2 && years(id).some(([from]) => years(e[1]).some(([, to]) => to === from));
      assert.ok(at === e[1] || own || again || store.byId.get(e[1])!.nb?.l === id, `${id} follows ${e[1]} in the source, and no step says so`);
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
  const s = succession([ruler('e', 'topic/king', 610, 641), ruler('w', 'topic/governor', 640, 664), ruler('t', 'topic/king', 690, 720)], RULES, () => false);
  assert.deepEqual([s.get('person/e')?.l, s.get('person/w')?.l, s.get('person/t')?.e], ['person/w', 'person/t', 'person/w']);
});

test('succession: the same office comes first, then a rule whose years touch; more than fifty years apart is no neighbour', () => {
  const people = [
    ruler('a', 'topic/king', 100, 110), ruler('b', 'topic/king', 110, 120), ruler('g', 'topic/governor', 105, 112),
    ruler('h', 'topic/governor', 112, 125), ruler('far', 'topic/king', 171, 180),
  ];
  const s = succession(people, RULES, () => false);
  assert.deepEqual(s.get('person/b'), { e: 'person/a' });
  // The governor of the same years is no neighbour of the king while a king stands beside him.
  assert.equal(s.get('person/a')?.l, 'person/b');
  assert.equal(s.get('person/g')?.l, 'person/h');
  // It has an entry without a step: nobody who only lived in the same years takes the place.
  assert.deepEqual(s.get('person/far'), {});
});

test('the steps stay in the line of one state; the last ruler leads to the next state when that one began to rule later', () => {
  const two: RulerRules = { ...RULES, ruler_of: ['state/old', 'state/new', 'state/last', 'state/beside'], line: ['state/old', 'state/new', 'state/last'], lines: [['topic/king', 200, 'state/last', 'the kings after 200']] };
  const over = (id: string, state: string, from: number, to: number): Person => ({ id: `person/${id}`, cls: 'person', label: id, rel: [['ruler_of', state, { s: 0, from, to }]] });
  const people = [
    over('o1', 'state/old', 100, 120), over('n1', 'state/new', 110, 125), over('o2', 'state/old', 120, 140), over('n2', 'state/new', 125, 200),
    over('x', 'state/beside', 121, 124), over('y', 'state/beside', 124, 130), ruler('k', 'topic/king', 200, 210), over('l', 'state/last', 210, 220),
  ];
  const s = succession(people, two, () => false);
  assert.deepEqual(s.get('person/o1'), { l: 'person/o2' });
  // The first ruler of the new state began before the last one of the old state: no step says "later" of the two.
  assert.deepEqual([s.get('person/o2'), s.get('person/n1')], [{ e: 'person/o1' }, { l: 'person/n2' }]);
  // An office of many houses stands in the line of the state of its years.
  assert.deepEqual([s.get('person/n2'), s.get('person/k'), s.get('person/l')], [{ e: 'person/n1', l: 'person/k' }, { e: 'person/n2', l: 'person/l' }, { e: 'person/k' }]);
  // A state beside the line has a line of its own.
  assert.deepEqual([s.get('person/x'), s.get('person/y')], [{ l: 'person/y' }, { e: 'person/x' }]);
});

test('the steps of the rulers of the museum, by name', waitFor('state'), () => {
  // Read from the statements of the stored Wikidata and from the lists of S. Lane-Poole (1894), pp. 35, 41, 45, 57, 58 and 61.
  const lines = [
    ['idris-ibn-abdallah', 'idris-ibn-idris', 'muhammad-ibn-idris', 'ali-ibn-muhammad', 'yahya-ibn-muhammad'],
    ['youssef-ibn-tashfin', 'ali-ibn-yusuf', 'tashfin-ibn-ali-almoravid', 'ibrahim-ibn-tashfin', 'ishaq-ibn-ali', 'abd-al-mumin', 'abu-yaqub-yusuf-i', 'abu-yusuf-yaqub-al-mansur', 'muhammad-al-nasir'],
    ['abd-al-haqq-i', 'abu-said-uthman-i-marinid', 'muhammad-ibn-abd-al-haqq', 'abu-yahya-ibn-abd-al-haqq'],
    ['abu-al-hasan-ali-ibn-uthman', 'abu-inan-faris', 'abu-bakr-ibn-faris'],
    ['ahmad-al-araj', 'muhammad-al-shaykh', 'abdallah-al-ghalib', 'abu-abdallah-mohammed-ii-saadi', 'abu-marwan-abd-al-malik-i-saadi', 'ahmad-al-mansur'],
    ['al-rashid-of-morocco', 'moulay-ismail', 'abul-abbas-ahmad-of-morocco'],
    ['mohammed-ben-abdallah', 'yazid-of-morocco', 'moulay-slimane', 'abd-al-rahman-of-morocco', 'muhammad-iv-of-morocco', 'hassan-i-of-morocco', 'abdelaziz-of-morocco', 'abd-al-hafid-of-morocco', 'yusef-of-morocco', 'mohammed-v-of-morocco', 'hassan-ii-of-morocco', 'mohammed-vi-of-morocco'],
  ];
  for (const line of lines) for (let i = 1; i < line.length; i++) assert.equal(store.byId.get(`person/${line[i]}`)?.nb?.e, `person/${line[i - 1]}`, `the ruler before ${line[i]}`);
  // The last ruler of the Almohads leads to no Marinid who began before the Almohad did.
  assert.equal(store.byId.get('person/abu-dabbous')!.nb?.l, undefined);
});

test('the page of the rulers: who stands there by name, and who does not', waitFor('state'), () => {
  const there = new Set(reigns.map((x) => x.person));
  for (const id of ['idris-ibn-idris', 'youssef-ibn-tashfin', 'abu-dabbous', 'abu-inan-faris', 'ahmad-al-mansur', 'moulay-ismail', 'mohammed-v-of-morocco', 'abd-el-krim']) assert.ok(there.has(`person/${id}`), id);
  // A pasha and a caid of the south held an office under the sultan, and no rule.
  for (const id of ['thami-el-glaoui', 'madani-el-glaoui']) {
    assert.ok(store.byId.has(`person/${id}`), id);
    assert.ok(!there.has(`person/${id}`), id);
  }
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
  // One ruler of another state ruled into the years of the Marinid chapter: the last Almohad caliph.
  const beside = /<p class="reign-else">.*?<\/p>/s.exec(chapter('marinids'))?.[0] ?? '';
  assert.deepEqual([...beside.matchAll(/href="(\/person\/[^"]+)"/g)].map((m) => m[1]), ['/person/abu-dabbous/']);
  assert.match(beside, /under the chapter <a href="#c-almohads">The Almohads<\/a>/);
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

test('an open ruler_of term for a living ruler reaches the edition year', waitFor('person'), () => {
  const ruler = store.byId.get('person/mohammed-vi-of-morocco')!;
  const rows = reignsOf(ruler, rulerRules(ROOT, store.chapters), () => false, 2026);
  const kingdom = rows.find((row) => row.via === 'ruler_of' && row.officeId === 'state/kingdom-of-morocco');
  assert.ok(kingdom);
  assert.deepEqual(ruleYears(kingdom), [1999, 2026]);
});

test('a living ruler who still rules leaves no gap; an open rule of long ago does', () => {
  const chapters = [{ id: 'period/old', start: 700, end: 800 }, { id: 'period/now', start: 1999, end: null }] as never;
  const reign = (person: string, from: number, to?: number): Reign => ({ person, kind: 'office', via: 'held_office', office: 'King', from, ...(to === undefined ? {} : { to }) });
  const got = rulersByChapter([reign('person/a', 749), reign('person/b', 760, 799), reign('person/k', 1999)], chapters, (y) => (y < 800 ? 'period/old' : 'period/now'), () => undefined, 2026, undefined, (x) => x.person !== 'person/b');
  assert.deepEqual(got.chapters.map((c) => c.gaps), [[[750, 759]], []]);
});

test('no state has a step to another by its years alone', () => {
  for (const s of store.byClass.get('state')!) for (const n of [s.nb?.e, s.nb?.l]) {
    if (n) assert.ok([...(s.rel ?? []), ...(store.byId.get(n)!.rel ?? [])].some((e) => (e[0] === 'follows' || e[0] === 'successor_of') && (e[1] === n || e[1] === s.id)), `${s.id} -> ${n}`);
  }
});
