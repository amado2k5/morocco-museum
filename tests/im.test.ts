// The records of islam.museum (decision D73): copied unchanged, labelled, tied; joined with care; edited by no tool.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { rulesOnce } from '../site/lib/rule-years.ts';
import { hintOf } from '../site/lib/search.ts';
import { Notes, plain } from '../site/lib/prose.ts';
import type { R, Store } from '../site/lib/store.ts';
import { copyProblems, shapeProblems } from '../tools/check/im.ts';
import { baseRecord, CLASS, dateOf, Joiner, kindOf, quietSources, reasonsOf, resolver, sameThing, saysDraft, tieOf, type Context, type Im, type Target } from '../tools/ingest/lib/im.ts';
import { ownedByIm, recordLine } from '../tools/ingest/lib/jsonl.ts';
import { Registry } from '../tools/ingest/lib/registry.ts';
import type { Rec, Rel } from '../tools/ingest/lib/types.ts';

const ROOT = resolve(import.meta.dirname, '..');
const KINDS = JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')).kinds as Context['kinds'];
const target = (id: string, en: string, ext?: Record<string, string>): [string, Target] => [id, { id, label: { en }, ...(ext ? { ext } : {}) }];
const targets = new Map([target('place/reedtown', 'Reedtown', { wikidata: 'Q1' }), target('place/far', 'Farburg'), target('polity/house', 'The House', { wikidata: 'Q2' }), target('job/x', 'A job')]);
const museum: Rec[] = [
  { id: 'place/reed', kind: 'city', label: 'Reed Town', ext: { wikidata: 'Q1' }, src: [{ id: 'source/wikidata', loc: 'Q1' }], prov: { by: 'ingest/places', v: 1 } },
  { id: 'state/house', kind: 'state', label: 'House', ext: { wikidata: 'Q2' }, src: [{ id: 'source/wikidata', loc: 'Q2' }], prov: { by: 'ingest/wikidata', v: 1 } },
];
const context: Context = { commit: 'd61cb85f13d', targets, kinds: KINDS, hasSource: (id) => id === 'source/book', resolve: resolver(museum, targets) };
const person = (more: Partial<Im> = {}): Im => ({
  id: 'person/scribe', class: 'person', label: { en: 'the Scribe of  Reedtown', ar: 'كاتب' }, names: [{ value: 'أبو كاتب', kind: 'kunya' }],
  born: { edtf: '1300', hijri: '0699' }, died: { edtf: '1350-02~', status: 'debated', note: 'a long note' }, roles: ['court_poet'],
  summary: { en: 'A scribe of [[place/reedtown|Reedtown]]. He wrote.. much {cite:book p. 3}.' },
  relations: [{ type: 'born_in', target: 'place/reedtown', sources: ['source/book'] }, { type: 'died_in', target: 'place/far' }, { type: 'lived_in', target: 'place/reedtown', confidence: 'low' }],
  external_ids: { wikidata: 'Q9' }, sources: ['source/book', 'source/none'], ...more,
});
const base = (im: Im = person(), id = 'person/scribe'): Rec => baseRecord(im, id, context);
const wd = (more: Partial<Rec> = {}): Rec => ({
  id: 'person/scribe-q9', kind: 'person', label: 'Scribe', names: [{ t: 'الكاتب', lang: 'ar', s: 0 }], start: { y: 1301, p: 'year' }, end: { y: 1350, p: 'year' },
  rel: [['born_in', 'place/other', { s: 0 }], ['ruler_of', 'state/house', { s: 0, from: 1320 }], ['in_period', 'period/marinids', { s: 0, by: 'state' }]],
  ext: { wikidata: 'Q9' }, src: [{ id: 'source/wikidata', loc: 'Q9' }], prov: { by: 'ingest/wikidata', v: 1 }, tie: 'Ruled the House from 1320.', ...more,
});

test('the export of islam.museum passes its unit tests', () => {
  const run = spawnSync('python3', ['-I', 'tests/im/test_im_export.py'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  assert.ok(Number(/Ran (\d+) tests? in/.exec(run.stderr)?.[1]) > 0);
});

test('the classes: three have another name here, and a class that is not named is not imported', () => {
  assert.deepEqual([CLASS.building, CLASS.polity, CLASS.concept], ['monument', 'state', 'topic']);
  for (const c of ['person', 'place', 'object', 'event', 'work', 'group', 'source']) assert.equal(CLASS[c], c);
  for (const c of ['exhibit', 'passage', 'question', 'quote']) assert.equal(CLASS[c], undefined);
  assert.equal(kindOf('monument', 'khan', KINDS), 'funduq');
  assert.equal(kindOf('monument', 'no-such-kind', KINDS), 'building');
});

test('a record keeps its label, names, dates and text, and is labelled as the record of islam.museum', () => {
  const r = base();
  assert.equal(r.label, 'the Scribe of  Reedtown');
  assert.deepEqual(r.names, [{ t: 'كاتب', lang: 'ar', s: 0 }, { t: 'أبو كاتب', lang: 'ar', type: 'kunya', s: 0 }]);
  assert.equal(r.x?.summary, person().summary.en);
  assert.equal(r.own, 'im');
  assert.equal(r.prov.by, 'islam.museum');
  assert.equal(r.ext?.im, 'person/scribe');
  assert.deepEqual(r.src[0], { id: 'source/islam-museum', loc: 'person/scribe', url: 'https://islam.museum/en/person/scribe/', at: 'd61cb85f13d' });
  // Its address there keeps the class there.
  assert.equal(baseRecord({ id: 'building/gate', class: 'building', label: { en: 'Gate' } } as Im, 'monument/gate', context).src[0]!.url, 'https://islam.museum/en/building/gate/');
});

test('a link to a record of this museum is a link; another link is a fact with the label', () => {
  const r = base();
  assert.deepEqual(r.rel, [['born_in', 'place/reed', { s: 1 }], ['lived_in', 'place/reed', { s: 0, cert: 'low confidence' }]]);
  assert.deepEqual(r.facts, [{ k: 'occupation', v: 'court poet', s: 0 }, { k: 'died in', v: 'Farburg', s: 0 }]);
  // One slug in two museums proves nothing.
  const same = resolver([{ id: 'place/far', ext: { wikidata: 'Q77' } }], targets);
  assert.equal(same('place/far'), undefined);
});

test('the forms of a date', () => {
  assert.deepEqual(dateOf({ edtf: '1300', hijri: '0699' }), { y: 1300, p: 'year', note: 'AH 699' });
  assert.deepEqual(dateOf({ edtf: '~1645' }), { y: 1645, p: 'circa' });
  assert.deepEqual(dateOf({ edtf: '1465-05~' }), { y: 1465, p: 'circa', note: 'about May 1465' });
  assert.deepEqual(dateOf({ edtf: '1332/1333', calendar: 'julian' }), { y: 1332, p: 'year', cal: 'julian', note: '1332 or 1333' });
  assert.deepEqual(dateOf({ edtf: '134X' }), { y: 1340, p: 'decade' });
  assert.deepEqual(dateOf({ edtf: '1727-03-22', status: 'debated' }), { y: 1727, m: 3, d: 22, p: 'day', note: 'debated' });
  for (const bad of ['unknown', '', '0000', undefined]) assert.equal(dateOf({ edtf: bad }), undefined);
});

test('no rule of this museum changes a word of the record: the line, the name guard, the fixes, retidy', () => {
  const ours = { ...base(), own: undefined };
  const line = JSON.parse(recordLine(base())) as Rec;
  // Only the form is set: two spaces are one. "He wrote.. much" and the link stay as islam.museum has them.
  assert.equal(line.label, 'the Scribe of Reedtown');
  assert.equal(line.x?.summary, person().summary.en);
  assert.notEqual(JSON.parse(recordLine(ours)).x?.summary, person().summary.en, 'the same text in a record of this museum is tidied');
  assert.match(readFileSync(join(ROOT, 'tools/ingest/retidy.ts'), 'utf8'), /if \(rec\.own === 'im'\) \{ theirs\+\+; continue; \}/);
  const fixes = JSON.parse(readFileSync(join(ROOT, 'schema/record-fixes.json'), 'utf8')) as Record<string, { im?: string }[]>;
  assert.deepEqual([...fixes.dates!, ...fixes.notes!].filter((r) => r.im), []);
  assert.deepEqual([fixes.texts, fixes.imSame], [[], []]);
});

test('one person: the same id, and years and descriptions that agree', () => {
  assert.deepEqual(sameThing(base(), wd()), { one: true, why: 'the same Wikidata id' });
  assert.equal(sameThing(base(), wd({ start: { y: 1200, p: 'year' }, end: { y: 1250, p: 'year' } }))?.one, false);
  const sultan = base(person({ summary: { en: 'A sultan of the House.' }, roles: [] }));
  assert.equal(sameThing(sultan, wd({ desc: 'Poet in Reedtown.' }))?.one, false);
  assert.equal(sameThing(sultan, wd({ desc: 'Amir of the House.' }))?.one, true);
  // Without the id: both years the same, and the name agrees. Near years are a pair for the report.
  const noId = base(person({ external_ids: {}, label: { en: 'Yusuf ibn Tashfin' }, died: { edtf: '1350' } }));
  const other = wd({ ext: {}, label: 'Yusuf Ibn Tashfin', start: { y: 1300, p: 'year' } });
  assert.equal(sameThing(noId, other)?.one, true);
  assert.equal(sameThing(noId, { ...other, start: { y: 1303, p: 'year' } })?.one, false);
  assert.equal(sameThing(noId, { ...other, label: 'Someone Else', names: [] }), undefined);
  assert.equal(sameThing(base(), { ...other, ext: { wikidata: 'Q10' } }), undefined);
});

test('a join adds what does not contradict, each with its own source, and lists it', () => {
  const j = new Joiner(base());
  j.join(wd());
  const r = j.done();
  assert.equal(r.label, 'the Scribe of  Reedtown');
  assert.deepEqual(r.start, base().start, 'the date of islam.museum stands');
  assert.deepEqual(r.rel!.filter((x) => x[0] === 'born_in').length, 1, 'no second place of birth');
  const wdAt = r.src.findIndex((s) => s.loc === 'Q9');
  assert.ok(wdAt > 0);
  assert.deepEqual(r.rel!.find((x) => x[0] === 'ruler_of'), ['ruler_of', 'state/house', { s: wdAt, from: 1320 }]);
  assert.deepEqual(r.x?.joined, ['name: الكاتب', 'name: Scribe', 'rel: ruler_of state/house', 'rel: in_period period/marinids', 'tie']);
  assert.equal(r.own, 'im');
  assert.deepEqual(copyProblems(JSON.parse(recordLine(r)) as Rec, person(), context), []);
  assert.deepEqual(shapeProblems(r), []);
});

test('the kinds of the care notice come with its flag, and stand once', () => {
  const cared = wd({ flags: ['care'], x: { care: ['violence', 'famine'] } });
  const j = new Joiner(base()); j.join(cared); j.join(cared);
  const r = j.done();
  assert.deepEqual([r.flags, r.x?.care], [['care'], ['violence', 'famine']]);
  assert.deepEqual((r.x!.joined as string[]).filter((x) => /care/.test(x)).sort(), ['care', 'flag: care']);
  assert.deepEqual(copyProblems(JSON.parse(recordLine(r)) as Rec, person(), context), []);
});

test('a rule without years at islam.museum gets the years of the joined record, and a page says the rule once', () => {
  const b = base(); b.rel = [...(b.rel ?? []), ['ruler_of', 'state/house', { s: 0 }]];
  const twice = wd(); twice.rel = [...(twice.rel ?? []).filter((x) => x[0] !== 'ruler_of'), ['ruler_of', 'state/house', { s: 0, from: 1320, to: 1330 }], ['ruler_of', 'state/house', { s: 0, from: 1340 }]];
  const j = new Joiner(b); j.join(twice);
  const r = j.done(), at = r.src.findIndex((s) => s.loc === 'Q9');
  const rules = (x: Rec['rel']) => (x ?? []).filter((e) => e[0] === 'ruler_of').map((e) => e[2]);
  assert.deepEqual(rules(r.rel), [{ s: 0 }, { s: at, from: 1320, to: 1330 }, { s: at, from: 1340 }]);
  assert.deepEqual(rules(rulesOnce(r.rel!)), [{ s: at, from: 1320, to: 1330 }, { s: at, from: 1340 }]);
  assert.deepEqual(shapeProblems(r), []);
  // An added statement still needs a source of its own.
  const bad = structuredClone(r); bad.rel!.filter((e) => e[0] === 'ruler_of')[1]![2]!.s = 0;
  assert.match(shapeProblems(bad).join(), /has no source of its own/);
  // Where islam.museum gives years, they stand alone.
  b.rel = [...b.rel.slice(0, -1), ['ruler_of', 'state/house', { s: 0, from: 1319 }]];
  const k = new Joiner(b); k.join(twice);
  assert.deepEqual(rules(k.done().rel), [{ s: 0, from: 1319 }]);
});

test('the check finds an edit, an addition that is not listed, and a record with no tie', () => {
  const j = new Joiner(base()); j.tie('Born in Reed Town.');
  const good = JSON.parse(recordLine(j.done())) as Rec;
  assert.deepEqual([...shapeProblems(good), ...copyProblems(good, person(), context)], []);
  const say = (r: Rec) => [...shapeProblems(r), ...copyProblems(r, person(), context)].join('\n');
  assert.match(say({ ...good, label: 'The Scribe' }), /label is not what islam\.museum has/);
  assert.match(say({ ...good, x: { ...good.x, summary: 'Another text.' } }), /x\.summary is not what/);
  assert.match(say({ ...good, end: { y: 1351, p: 'year' } }), /end is not what/);
  assert.match(say({ ...good, rel: [...good.rel!, ['lived_in', 'place/new', { s: 1 }]] }), /was added, and x\.joined does not say so/);
  assert.match(say({ ...good, prov: { by: 'ingest/wikidata', v: 1 } }), /no tool of this museum/);
  assert.match(say({ ...good, tie: undefined }), /what ties it to the country/);
  assert.match(say({ ...good, x: { ...good.x, joined: ['tie', 'rel: born_in place/reed'] }, rel: [['born_in', 'place/reed', { s: 0 }]] }), /has no source of its own/);
});

test('the tie is built from the links of the record', () => {
  const label = (id: string) => ({ 'place/fez': 'Fez', 'place/meknes': 'Meknes', 'state/marinid-sultanate': 'Marinid Sultanate' })[id];
  const tie = (...rel: NonNullable<Rec['rel']>) => tieOf({ ...base(), rel }, label);
  assert.equal(tie(['born_in', 'place/fez'], ['died_in', 'place/meknes']), 'Born in Fez; died in Meknes.');
  assert.equal(tie(['born_in', 'place/fez'], ['died_in', 'place/fez'], ['buried_in', 'place/fez']), 'Born, died and buried in Fez.');
  assert.equal(tie(['ruler_of', 'state/marinid-sultanate']), 'Ruled the Marinid Sultanate.');
  assert.equal(tie(['lived_in', 'place/fez', { cert: 'low confidence' }]), undefined, 'a doubt is no tie');
  // islam.museum calls a governor "ruler of" the city.
  assert.equal(tie(['ruler_of', 'place/meknes'], ['born_in', 'place/fez']), 'Born in Fez.');
  assert.equal(tie(['ruler_of', 'place/meknes']), 'Held an office in Meknes.');
  assert.equal(tie(['about', 'topic/x']), undefined);
});

test('a record comes when one of its own links names a place, a state or a person of this museum', () => {
  assert.deepEqual(reasonsOf({ ...base(), rel: [['lived_in', 'place/fez'], ['ruler_of', 'state/marinid-sultanate'], ['student_of', 'person/x'], ['lived_in', 'place/fez', { s: 1 }]] }),
    ['lived_in place/fez', 'ruler_of state/marinid-sultanate', 'student_of person/x']);
  // A link that islam.museum holds for doubtful brings no record.
  assert.deepEqual(reasonsOf({ ...base(), rel: [['lived_in', 'place/fez', { s: 0, cert: 'low confidence' }]] }), []);
  // A chapter, a subject, a people or a source ties nothing to the country; a place that has no record here is a fact and no link.
  assert.deepEqual(reasonsOf({ ...base(), rel: [['in_period', 'period/marinids'], ['about', 'topic/x'], ['of_people', 'group/x']], facts: [{ k: 'born_in', v: 'Kufa', s: 0 }] } as unknown as Rec), []);
});

test('a published record whose own text calls it a draft waits', () => {
  assert.ok(saysDraft({ id: 'event/x', class: 'event', summary: { en: 'Draft card for the battle; its sources are not yet checked on the page.' } }));
  assert.ok(!saysDraft({ id: 'event/x', class: 'event', summary: { en: 'The battle of 740. A draft of the treaty survives.' } }));
});

test('islam.museum owns the entity of its record, and not when the record is a second person', () => {
  const rec = { ...base(), id: 'person/scribe' };
  assert.deepEqual([...ownedByIm([rec])], [['person Q9', 'person/scribe']]);
  assert.deepEqual([...ownedByIm([{ ...rec, x: { apart: ['person/scribe-q9'] } }])], []);
  assert.deepEqual([...ownedByIm([wd()])], []);
  // A join by hand counts before the two records were joined, and for a record that the rule keeps apart.
  const byHand = { of: (im: string) => (im === rec.ext!.im ? 'Q9' : undefined) };
  assert.deepEqual([...ownedByIm([{ ...rec, ext: { im: rec.ext!.im! } }], byHand)], [['person Q9', 'person/scribe']]);
  assert.deepEqual([...ownedByIm([{ ...rec, x: { apart: ['person/scribe-q9'] } }], byHand)], [['person Q9', 'person/scribe']]);
  // Another tool finds the record by the Wikidata id, so a link of that tool leads to it.
  assert.equal(Registry.fromRecords([rec]).lookup(['wikidata:Q9']), 'person/scribe');
  assert.equal(Registry.fromRecords([{ ...rec, x: { apart: ['person/scribe-q9'] } }]).lookup(['wikidata:Q9']), undefined);
});

test('the text on the page: a link leads to a record of this museum, a locator stays as it was written', () => {
  const notes = new Notes();
  const html = plain('In [[place/reedtown|Reedtown]] and [[place/far|Farburg]] {cite:book p. 3} {cite:book p.24}.', notes, new Map([['place/reedtown', '/place/reed/']])).s;
  assert.match(html, /<a href="\/place\/reed\/">Reedtown<\/a> and Farburg/);
  assert.deepEqual(notes.list.map((n) => n.loc), ['p. 3', 'p.24']);
});

test('the list of results names islam.museum', () => {
  const store = { schema: { classes: { person: { label: 'person' } } }, byId: new Map() } as unknown as Store;
  assert.match(hintOf(store, { ...base(), cls: 'person' } as unknown as R), /islam\.museum$/);
  assert.doesNotMatch(hintOf(store, { ...base(), cls: 'person', own: undefined } as unknown as R), /islam\.museum/);
});

test('the chapter of a person who held an office is the chapter of the office; the rule of ten years stands without one', () => {
  const from = { id: 'source/wikidata', loc: 'Q9' };
  // The founder of the Idrisid state: he ruled from 789 and died in 791 (the numbers of the stored statement and of islam.museum).
  const founder = () => new Joiner({ id: 'person/idris', kind: 'ruler', label: 'Idris', end: { y: 791, p: 'year' }, src: [{ id: 'source/islam-museum' }], prov: { by: 'ingest/islam-museum', v: 1 } } as Rec);
  const chapter = (j: Joiner) => j.done().rel?.find((x) => x[0] === 'in_period');
  const bare = founder(); bare.chapterOfDates();
  assert.equal(chapter(bare)?.[1], 'period/arab-conquest-great-revolt', 'ten years before the death');
  assert.equal(chapter(bare)?.[2]?.by, 'date');
  const inOffice = founder(); inOffice.chapterOfDates([{ from: 789, to: 791 }], from);
  assert.equal(chapter(inOffice)?.[1], 'period/idrisids-first-emirates');
  assert.equal(chapter(inOffice)?.[2]?.by, 'office');
  // An office outside the life says nothing.
  const wrong = founder(); wrong.chapterOfDates([{ from: 1200, to: 1210 }], from);
  assert.equal(chapter(wrong)?.[1], 'period/arab-conquest-great-revolt');
});

test('a link of medium confidence is shown with its mark, and it still ties', () => {
  const rec = { ...base(), rel: [['died_in', 'place/fez', { s: 0, cert: 'medium confidence' }]] as Rel[] };
  assert.deepEqual(reasonsOf(rec), ['died_in place/fez']);
  assert.equal(tieOf({ ...rec, id: 'person/x' }, () => 'Fez'), 'Died in Fez.');
});

test('a link that is said twice, once with a doubt, stands once and without the doubt', () => {
  const links = (list: unknown[]) => baseRecord({ id: 'person/x', class: 'person', label: { en: 'X' }, relations: list } as unknown as Im, 'person/x', {
    commit: 'c', kinds: {}, hasSource: () => false, resolve: (id) => (id === 'place/fez' ? id : undefined),
    targets: new Map([['place/granada', { id: 'place/granada', label: { en: 'Granada' } }]]),
  });
  const twice = (target: string) => [{ type: 'born_in', target, confidence: 'medium' }, { type: 'born_in', target }];
  for (const list of [twice('place/granada'), twice('place/granada').reverse()]) assert.deepEqual(links(list).facts, [{ k: 'born in', v: 'Granada', s: 0 }]);
  for (const list of [twice('place/fez'), twice('place/fez').reverse()]) assert.deepEqual(links(list).rel, [['born_in', 'place/fez', { s: 0 }]]);
});

test('a source that only people who may be living cite stands without its text, and with it when somebody else cites it', () => {
  const page: Im = { id: 'source/page', class: 'source', label: { en: 'A page' }, summary: { en: 'It tells of the family and the faith of the player.' }, URL: 'https://example.org/p' };
  const cites = (id: string, more: Partial<Rec> = {}): Rec => ({ ...wd(more), id, src: [{ id: 'source/page' }] });
  const player = cites('person/player', { start: { y: 1984, p: 'year' }, end: undefined });
  assert.deepEqual([...quietSources([player])], ['source/page']);
  assert.deepEqual([...quietSources([player, cites('person/old')])], [], 'a person who died');
  assert.deepEqual([...quietSources([player, cites('event/match')])], []);
  assert.equal(quietSources([{ ...player, src: [], x: { summary: 'He played {cite:page p. 3}.' } }]).has('source/page'), true, 'a marker in the text counts');
  const quiet = baseRecord(page, 'source/page', { ...context, quiet: new Set(['source/page']) });
  assert.deepEqual([quiet.label, quiet.page, quiet.desc, quiet.x?.summary], ['A page', 'https://example.org/p', undefined, undefined]);
  assert.equal(baseRecord(page, 'source/page', context).x?.summary, 'It tells of the family and the faith of the player.');
});

test('a date names its own source, also one that the list of the record does not have', () => {
  const r = base(person({ died: { edtf: '1350', sources: ['source/book'] }, sources: [] }));
  assert.equal(r.src[r.end!.s!]!.id, 'source/book');
});

test('a line that islam.museum cut with two full stops gives no line under the name', () => {
  assert.equal(base(person({ summary: { en: "Entry on the caliph al-Sa'id of Marrakesh.. And more." } })).desc, undefined);
});

test('a place without an identifier is found by the hand row, and only where the record is there', () => {
  const rows = new Map([['place/far', 'place/reed']]);
  assert.equal(resolver(museum, targets, new Map(), new Map(), rows)('place/far'), 'place/reed');
  assert.equal(resolver([], targets, new Map(), new Map(), rows)('place/far'), undefined);
});
