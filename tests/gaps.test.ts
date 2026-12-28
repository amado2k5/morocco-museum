// The well-known subjects (schema/gaps.json): a record or a written reason, and never a silent loss.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { country } from '../tools/ingest/lib/country.ts';
import { csvRows } from '../tools/ingest/lib/csv.ts';
import { gapProblems, subjectReader, gapReader, gapsFile, isWellKnown, WELL_KNOWN, type Gaps, type RecordKeys } from '../tools/ingest/lib/gaps.ts';
import { recordKeys } from '../tools/check/gaps.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';

// The subjects of these tests are made up: the ids name nothing.
const keys = (): RecordKeys => ({
  ids: new Set(['topic/a-coin-of-the-country', 'topic/a-figure-of-tales', 'object/stela']),
  byWikidata: new Map([['Q1', 'topic/a-coin-of-the-country'], ['Q2', 'topic/a-figure-of-tales']]),
  joined: new Map([['Q3', 'object/stela']]),
});
const list = (subjects: string[][], left: string[][] = []): Gaps => ({ about: '', subjects, left });

test('a due subject can be identified by a book, with a record and a reason', () => {
  const subject = subjectReader(keys(), list([
    ['Q4', 'A figure of tales', 'topic/a-figure-of-tales', 'A book identifies the figure.'],
    ['Q5', 'A lost figure', 'topic/lost', 'A book identifies the figure.'],
    ['Q6', 'A coin', 'topic/a-coin-of-the-country'],
  ], [['Q7', 'A missing subject', 'No record of the subject.']]));
  assert.equal(subject('Q1'), 'topic/a-coin-of-the-country');
  assert.equal(subject('Q3'), 'object/stela');
  assert.equal(subject('Q4'), 'topic/a-figure-of-tales');
  assert.equal(subject('Q5'), undefined);
  assert.equal(subject('Q6'), undefined);
  assert.equal(subject('Q7'), undefined);
});

test('a subject has its record, by its own Wikidata id or by a join', () => {
  assert.deepEqual(gapProblems(list([['Q1', 'A coin of the country', 'topic/a-coin-of-the-country'], ['Q3', 'Stela', 'object/stela']], [['Q9', 'Foie gras', 'A French dish by its description']]), keys()), []);
});

test('a subject that has lost its record is a problem', () => {
  const k = keys(); k.ids.delete('topic/a-figure-of-tales'); k.byWikidata.delete('Q2');
  assert.match(gapProblems(list([['Q2', 'A figure of tales', 'topic/a-figure-of-tales']]), k).join(), /there is no record topic\/a-figure-of-tales/);
  // The record is there, and it is the record of something else.
  assert.match(gapProblems(list([['Q7', 'A curved sword', 'topic/a-figure-of-tales']]), keys()).join(), /does not carry this Wikidata id/);
  assert.deepEqual(gapProblems(list([['Q7', 'A curved sword', 'topic/a-figure-of-tales', 'made from books']]), keys()), []);
});

test('a subject that is left out has a reason and no record, and no subject has two rows', () => {
  assert.match(gapProblems(list([], [['Q9', 'Foie gras', '']]), keys()).join(), /no reason/);
  assert.match(gapProblems(list([], [['Q1', 'A coin of the country', 'A reason that is long enough']]), keys()).join(), /is its record/);
  assert.match(gapProblems(list([['Q1', 'A coin of the country', 'topic/a-coin-of-the-country'], ['Q1', 'A coin of the country', 'topic/a-coin-of-the-country']]), keys()).join(), /two rows/);
  assert.match(gapProblems(list([['1', 'No id', 'topic/a-coin-of-the-country']]), keys()).join(), /a row has a Wikidata id and a name/);
});

test('an object without a Wikidata id stands in the list by the number of its holder, and fails when it comes back', () => {
  const row: [string, string, string] = ['met:1', 'Necklace', 'A reason that is long enough'];
  assert.deepEqual(gapProblems(list([], [row]), keys()), []);
  assert.match(gapProblems(list([], [row]), { ...keys(), byNumber: new Map([['met:1', 'object/necklace']]) }).join(), /is its record/);
  assert.match(gapProblems(list([['met:1', 'Necklace', 'topic/a-coin-of-the-country']]), keys()).join(), /a row has a Wikidata id/);
});

test('an article that is left out has its number, its title and a reason, no link, and is not on the shelf', () => {
  const with_ = (...articles: string[][]): Gaps => ({ ...list([]), articles });
  const row = ['PMC1', 'An article', 'A reason that is long enough'];
  assert.deepEqual(gapProblems(with_(row), keys()), []);
  assert.match(gapProblems(with_(row, row), keys()).join(), /PMC1: two rows/);
  assert.match(gapProblems(with_(['PMC1', 'An article', '']), keys()).join(), /no reason/);
  assert.match(gapProblems(with_(['1', 'An article', row[2]!]), keys()).join(), /its number and its title/);
  assert.match(gapProblems(with_(['PMC1', 'An article', 'See https://example.org/PMC1 for it']), keys()).join(), /no link/);
  assert.match(gapProblems(with_(row), { ...keys(), shelf: new Set(['PMC1']) }).join(), /on the documents shelf/);
});

test('research data that is not used has its folder, its title and a reason, no link, and no use in the list of imports', () => {
  const with_ = (...datasets: string[][]): Gaps => ({ ...list([]), datasets });
  const row = ['zenodo/a-model', 'A model', 'A reason that is long enough'];
  assert.deepEqual(gapProblems(with_(row), keys()), []);
  assert.match(gapProblems(with_(row, row), keys()).join(), /zenodo\/a-model: two rows/);
  assert.match(gapProblems(with_(['zenodo/a-model', 'A model', '']), keys()).join(), /no reason/);
  assert.match(gapProblems(with_(['a-model', 'A model', row[2]!]), keys()).join(), /its folder and its title/);
  assert.match(gapProblems(with_(['zenodo/a-model', 'A model', 'See https://example.org for it']), keys()).join(), /no link/);
  assert.match(gapProblems(with_(row), { ...keys(), data: new Set(['zenodo/a-model']) }).join(), /names a use of them/);
  assert.match(gapProblems(with_(), { ...keys(), settledData: new Set(['zenodo/a-model']) }).join(), /no row of `datasets` gives the reason/);
  assert.match(gapProblems(with_(row), { ...keys(), settledData: new Set() }).join(), /no settled row/);
  assert.deepEqual(gapProblems(with_(row), { ...keys(), settledData: new Set(['zenodo/a-model']) }), []);
});

test('each of the 24 sets of research data of work order 09 has one answer: a use, a page that waits for it, or a reason', () => {
  const used = [...recordKeys().data!].filter((p) => /^(zenodo|mendeley|huggingface)\//.test(p)).sort();
  assert.deepEqual(used, ['mendeley/hassani-folktale-asmaimee-enda', 'mendeley/western-high-atlas-paleomaps', 'zenodo/arab-andalusian-metadata',
    'zenodo/eastern-rif-medieval-archaeology', 'zenodo/irhoud-11-mandible-3d', 'zenodo/medafricarbon']);
  assert.equal(new Set([...used, ...gapsFile().datasets!.map(([path]) => path)]).size, 24);
});

test('the ingest names a well-known subject of the country that has no class and no reason', () => {
  const home = country().wikidata;
  const e = (q: string, nsl: number, p17: string) => ({ q, en: q, nsl, sl: {}, c: { P17: [p17] } }) as unknown as WdEntity;
  assert.equal(isWellKnown(e('Q5', WELL_KNOWN, home)), true);
  assert.equal(isWellKnown(e('Q5', WELL_KNOWN - 1, home)), false);
  assert.equal(isWellKnown(e('Q5', 60, 'Q90000001')), false);
  // The country can have more than one id in the source: the country of today and what the source calls it in other times.
  assert.equal(isWellKnown(e('Q5', 60, 'Q90000001'), new Set([home, 'Q90000001'])), true);
  const r = gapReader({ left: [['Q9', 'Foie gras', 'why']] });
  for (const x of [e('Q5', 60, home), e('Q9', 60, home), e('Q6', 3, home)]) r.meet(x);
  assert.equal(r.unknown().length, 1);
  assert.match(r.unknown()[0]!, /^Q5 /);
});

test('the list of the museum is well formed', () => {
  const f = gapsFile();
  assert.ok(f.about.length > 40);
  for (const r of f.subjects) assert.ok(/^Q\d+$/.test(r[0]!) && r[1]!.trim() && /^[a-z]+\/[a-z0-9-]+$/.test(r[2]!), r.join(' | '));
  for (const r of f.left) assert.ok(/^(?:Q\d+|[a-z]+:\d+)$/.test(r[0]!) && r[1]!.trim() && (r[2] ?? '').trim().length >= 12, r.join(' | '));
  const qs = [...f.subjects, ...f.left].map((r) => r[0]);
  assert.equal(new Set(qs).size, qs.length);
});

test('a holder that gives no object has a row with its reason, and its figures come from the tool', () => {
  const recs: RecordKeys = { ids: new Set(), byWikidata: new Map(), joined: new Map(), byNumber: new Map([['met:1', 'object/a']]) };
  const of = (h: object) => gapProblems({ about: '', subjects: [], left: [], holders: [{ holder: 'a-holder', name: 'A Holder', has: { rows: 5, tied: 0, pictures: 0 }, reason: 'No row is tied by a rule.', ...h }] }, recs);
  assert.deepEqual(of({}), []);
  assert.match(of({ reason: '' })[0]!, /no reason/);
  assert.match(of({ has: undefined })[0]!, /figures are missing/);
  assert.match(of({ has: { rows: 5, tied: 2, pictures: 0 } })[0]!, /needs a tool of its own/);
  assert.match(of({ holder: 'met' })[0]!, /has one of it/);
  // The Walters was such a holder until the old spelling "Tangiers" tied one of its rows; it has a tool of its own now.
  assert.ok(!gapsFile().holders?.some((h) => h.holder === 'walters'));
  assert.ok(existsSync(join(ROOT, 'tools', 'ingest', 'objects', 'walters.ts')));
});

test('a comma-separated file: quotes, commas and line ends inside a field, and a cut file stops', () => {
  assert.deepEqual(csvRows('\ufeffa,b\r\n1,"x, ""y""\nz"\r\n2,\r\n'), [{ a: '1', b: 'x, "y"\nz' }, { a: '2', b: '' }]);
  assert.throws(() => csvRows('a,b\n1,"x'), /cut/);
  assert.throws(() => csvRows('a,b\n1'), /1 fields/);
});
