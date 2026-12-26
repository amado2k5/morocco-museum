// What the museum has, measured (targets T3 to T5, decision D77): the floors of the texts and of the chapters, the
// rows that explain a gap, and the tool that keeps their figures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ACCOUNT_FLOORS, ARAB_CONQUEST, accountFloor, coverageOf, coverageText, measure, reached, shares, sparse, TEXT_FLOORS, under, type Coverage, type TextRow, type WrittenGaps } from '../site/lib/coverage.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { coverageProblems, measureProblems, rewritten, searchable, spreadLines } from '../tools/check/coverage.ts';
import { gapsText } from '../tools/ingest/lib/gaps.ts';

const ROOT = join(import.meta.dirname, '..');
const chapters = [{ id: 'period/first', n: 1, deep: true }, { id: 'period/old', n: 2 }, { id: ARAB_CONQUEST, n: 3 }, { id: 'period/late', n: 4 }];
const text = (id: string, words: number, citations: number, sources = 5): TextRow => ({ id, kind: 'record', words, citations, sources });
const cov = (texts: TextRow[], accounts = 0): Pick<Coverage, 'texts' | 'chapters'> => ({
  texts, chapters: Object.fromEntries(chapters.map((c) => [c.id, { records: 9, pages: 9, below: 0, accounts, im: 0, pictures: 0, words: 0, citations: 0 }])),
});
const why = { reason: 'The open books of the library name it twice, and no inventory describes it.', searched: ['source/gallica', 'archive-org', 'https://fr.wikisource.org/wiki/Fez'] };
const known = searchable(['source/gallica', 'source/a-book'], ['archive-org', 'met', undefined]);
const said = (c: Parameters<typeof coverageProblems>[0], gaps: WrittenGaps) => coverageProblems(c, gaps, chapters, known).map((p) => p.message);

test('a text is measured without its notes, and each citation and each source counts', () => {
  assert.deepEqual(measure('Two words. {cite:a-book p.1 "x|y"} <!-- a note of the builder --> And three more. {cite:a-book p.2} {cite:b-book p.1}'), { words: 5, citations: 3, sources: 2 });
  // Only the prose counts, and one page of one source once.
  assert.deepEqual(measure('# A heading of six words here\n\nA heading below\n===\n\nTwo words.\n\n![The gate from the south](a.jpg "A title")\n\n### Another heading {#with-an-id}\n<img alt="ten words" src="x"> Three more words. {.a-class}'), { words: 5, citations: 0, sources: 0 });
  assert.deepEqual(measure('One. {cite:a-book v.1 p.2 "x"} Two. {cite:a-book v.1  p.2 "y|z"} {cite:a-book v.2 p.2} <!-- {cite:b-book p.1} -->'), { words: 2, citations: 2, sources: 1 });
  const cards = coverageOf(load()).texts.find((x) => x.id === 'story/western-sahara-perspectives')!;
  assert.deepEqual({ ...cards, id: '', kind: '' }, { ...measure(readFileSync(join(ROOT, 'content', 'en', `${cards.id}.md`), 'utf8').replace(/^---[\s\S]*?\n---\n/, '')), id: '', kind: '' }, 'the cards beside a story are no prose of it');
  assert.deepEqual(under('record', { words: 150, citations: 3, sources: 1 }), [], 'at the floor is enough');
  assert.deepEqual(under('chapter', { words: 1000, citations: 24, sources: 3 }), ['24 citations of 25', '3 sources of 4']);
});

test('the floor of a chapter: prehistory, antiquity, and from the Arab conquest on', () => {
  assert.deepEqual(chapters.map((c) => accountFloor(chapters, c.id)), [ACCOUNT_FLOORS.deep, ACCOUNT_FLOORS.antiquity, ACCOUNT_FLOORS.later, ACCOUNT_FLOORS.later]);
  assert.throws(() => accountFloor(chapters, 'period/none'));
  assert.doesNotThrow(() => accountFloor(load().chapters, ARAB_CONQUEST), 'the chapter that the rule names is in the museum');
});

test('a text under its floor is a fault, and a row with a reason and three places answers it', () => {
  const short = text('monument/a-gate', 90, 2);
  assert.match(said(cov([short]), {})[0]!, /under the floor of its kind \(record\): 90 words of 150, 2 citations of 3/);
  const row = { id: short.id, has: { words: 90, citations: 2, sources: 5 }, ...why };
  assert.deepEqual(said(cov([short]), { texts: [row] }), []);
  assert.match(said(cov([short]), { texts: [{ ...row, searched: ['source/gallica', 'source/gallica', 'met'] }] })[0]!, /names 2 place/, 'one place twice is one place');
  assert.match(said(cov([short]), { texts: [{ ...row, reason: 'No.' }] })[0]!, /"reason" is a sentence/);
  assert.match(said(cov([short]), { texts: [{ ...row, has: { ...row.has, words: 91 } }] })[0]!, /npm run coverage/);
  assert.match(said(cov([short]), { texts: [row, row] })[0]!, /two rows/);
  assert.match(said(cov([]), { texts: [row] })[0]!, /no such text/);
  assert.match(said(cov([text(short.id, 200, 4)]), { texts: [row] })[0]!, /take the row out/);
});

test('a row says why in its own words, and names places that the museum knows', () => {
  const [a, b] = [text('monument/a-gate', 90, 2), text('monument/b-gate', 90, 2)];
  const row = (id: string, more: object = {}) => ({ id, has: { words: 90, citations: 2, sources: 5 }, ...why, ...more });
  const one = (more: object) => said(cov([a]), { texts: [row(a.id, more)] });
  assert.deepEqual(one({}), []);
  assert.match(one({ reason: 'The open sources have no more to say about this gate.' })[0]!, /12 words or more .* it has 11/);
  assert.match(one({ reason: 'x . . . . . . . . . . . . . .' })[0]!, /it has 1$/, 'marks are no words');
  for (const place of ['Gallica', 'the library list', 'source/none', 'https://', 'http://x', 'https://a b.org/', '', 7]) {
    assert.match(one({ searched: ['source/gallica', 'archive-org', 'met', place] })[0] ?? 'nothing', /which is no source of the museum/, String(place));
  }
  assert.match(one({ searched: ['https://a.org/x', 'https://A.org/x/', 'met'] })[0]!, /names 2 place/, 'one address in two forms');
  // Two rows with one reason, after case and spaces.
  const both = said(cov([a, b]), { texts: [row(a.id), row(b.id, { reason: `  ${why.reason.toUpperCase().replace(/ /g, '  ')}` })] });
  assert.deepEqual(both.length, 1);
  assert.match(both[0]!, /texts, monument\/b-gate: the reason is that of texts, monument\/a-gate/);
  assert.match(said(cov([a], 3), { texts: [row(a.id)], chapters: [{ chapter: 'period/old', floor: 25, has: 3, ...why }] })[0]!, /chapters, period\/old: the reason is that of texts/);
});

test('a chapter under its floor is no fault; its row must be true', () => {
  assert.deepEqual(said(cov([], 3), {}), [], 'the launch check names it');
  const row = { chapter: 'period/old', floor: 25, has: 3, ...why };
  assert.deepEqual(said(cov([], 3), { chapters: [row] }), []);
  assert.match(said(cov([], 3), { chapters: [{ ...row, has: 4 }] })[0]!, /npm run coverage/);
  assert.match(said(cov([], 25), { chapters: [row] })[0]!, /take the row out/);
  assert.match(said(cov([], 3), { chapters: [{ ...row, chapter: 'period/none' }] })[0]!, /no such chapter/);
  assert.ok(sparse('period/old', { chapters: [row] }) && !sparse('period/late', { chapters: [row] }) && !sparse('period/old', {}));
});

test('the tool writes the figures of a row again, and nothing else', () => {
  const gaps = { about: 'x', left: [['Q1', 'a', 'b']], texts: [{ id: 'monument/a-gate', has: { words: 1, citations: 1, sources: 1 }, ...why }], chapters: [{ chapter: 'period/old', floor: 1, has: 1, ...why, reason: 'The written sources of the chapter are few, and most of them name towns and not people.' }] };
  const c = cov([text('monument/a-gate', 90, 2)], 3);
  const after = rewritten(gaps, c, chapters);
  assert.deepEqual(after.texts![0], { ...gaps.texts[0], has: { words: 90, citations: 2, sources: 5 } });
  assert.deepEqual(after.chapters![0], { ...gaps.chapters[0], floor: 25, has: 3 });
  assert.deepEqual([after.about, after.left], [gaps.about, gaps.left]);
  assert.deepEqual(coverageProblems(c, after, chapters, known), []);
  // The file keeps its form, so the tool changes the lines of the rows and no other line.
  const file = readFileSync(join(ROOT, 'schema', 'gaps.json'), 'utf8');
  assert.equal(gapsText(JSON.parse(file)), file);
  assert.deepEqual(JSON.parse(gapsText(after)), after);
});

test('the shares of target T4: a group without a member lacks nothing, and importance 2 asks for 80 of 100', () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `place/${i}`);
  assert.ok(reached({ share: 0.8, all: ids(10), lack: ids(2) }));
  assert.ok(!reached({ share: 0.8, all: ids(10), lack: ids(3) }));
  assert.ok(!reached({ share: 1, all: ids(10), lack: ids(1) }));
  assert.ok(reached({ share: 1, all: [], lack: [] }));
  const store = load();
  const all = shares(store);
  assert.equal(all.find((s) => s.name === 'chapters')!.all.length, store.chapters.length);
  assert.equal(all.find((s) => s.name === 'lands')!.all.length, store.lands.length);
  for (const s of all) for (const id of s.lack) assert.ok(store.byId.has(id), id);
});

test('the museum itself: the sums are those of its records', () => {
  const store = load();
  const c = coverageOf(store);
  for (const [cls, row] of Object.entries(c.classes)) {
    assert.equal(row.records, store.byClass.get(cls)?.length ?? 0, cls);
    assert.ok(row.pages <= row.records && row.accounts <= row.records && row.pictures <= row.records, cls);
  }
  for (const x of c.texts) assert.ok(TEXT_FLOORS[x.kind] && x.words > 0, x.id);
});

test('the measure counts records, pages, rows, accounts, texts of islam.museum and pictures exactly, by class and by chapter', () => {
  const r = (id: string, more: object = {}) => ({ id, cls: id.split('/')[0], kind: 'x', label: 'A name', src: [], inb: [], x: {}, chapter: ARAB_CONQUEST, ...more }) as unknown as R;
  const pic = r('media/m', { file: { base: 'a', w: [400], fmt: 'avif' } });
  const list = [pic, r('state/s', { chapter: undefined }), r('event/full', { img: ['media/m'] }), r('event/thin', { below: ['more'] }), r('event/bare', { below: ['line', 'tie'], chapter: undefined }),
    r('event/kept', { own: 'im', x: { summary: 'word '.repeat(150) } }), r('event/short', { own: 'im', x: { summary: 'word '.repeat(149) } })];
  const byClass = new Map<string, R[]>();
  for (const x of list) byClass.set(x.cls, [...(byClass.get(x.cls) ?? []), x]);
  const store = { byId: new Map(list.map((x) => [x.id, x])), byClass, chapters, inChapter: new Map([[ARAB_CONQUEST, list.filter((x) => x.cls === 'event' && x.chapter)]]),
    schema: { classes: { state: { page: true }, event: { page: true }, media: { page: false } } } } as unknown as Store;
  const c = coverageOf(store, (x) => (x.id === 'state/s' ? { words: 700, citations: 15, sources: 2 } : undefined));
  const none = { words: 0, citations: 0 };
  assert.deepEqual(c.classes.event, { records: 5, pages: 3, below: 2, accounts: 1, im: 1, pictures: 1, ...none });
  assert.deepEqual(c.classes.state, { records: 1, pages: 1, below: 0, accounts: 1, im: 0, pictures: 0, words: 700, citations: 15 });
  assert.deepEqual(c.chapters[ARAB_CONQUEST], { records: 4, pages: 3, below: 1, accounts: 1, im: 1, pictures: 1, ...none });
  assert.deepEqual([c.chapters.none!.records, c.chapters.none!.below], [2, 1]);
  assert.deepEqual(c.below, { classes: { event: { [ARAB_CONQUEST]: 1, none: 1 } }, conditions: { label: 0, line: 1, tie: 1, more: 1 } });
});

test('the measured file is compared with the records: a count that is one off and no file are faults', () => {
  const now = coverageOf(load());
  assert.deepEqual(measureProblems(coverageText(now), now), []);
  const old = structuredClone(now);
  old.classes.event!.below++;
  assert.match(measureProblems(coverageText(old), now)[0]!.message, /is not the measure of the records of today/);
  assert.match(measureProblems(undefined, now)[0]!.message, /is missing/);
});

test('the spread of the texts: each one beside the floor of its kind', () => {
  assert.deepEqual(spreadLines([text('monument/a-gate', 200, 4, 2), { ...text('period/old', 748, 30, 6), kind: 'chapter' }, text('monument/a-wall', 90, 2, 1)]), [
    'chapter: 1 text(s), 748 to 748 words',
    `  period/old: 748 words (floor ${TEXT_FLOORS.chapter.words}), 30 citations (floor ${TEXT_FLOORS.chapter.citations}), 6 sources (floor ${TEXT_FLOORS.chapter.sources}); UNDER THE FLOOR`,
    'record: 2 text(s), 90 to 200 words',
    `  monument/a-wall: 90 words (floor ${TEXT_FLOORS.record.words}), 2 citations (floor ${TEXT_FLOORS.record.citations}), 1 sources; UNDER THE FLOOR`,
    `  monument/a-gate: 200 words (floor ${TEXT_FLOORS.record.words}), 4 citations (floor ${TEXT_FLOORS.record.citations}), 2 sources`,
  ]);
  assert.deepEqual(spreadLines([]), []);
});
