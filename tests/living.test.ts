// The guard of people who may be living (tools/ingest/lib/living.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { allRecords, recordLine } from '../tools/ingest/lib/jsonl.ts';
import { forbiddenTies, guardLiving, guardOf, lineOfWork, livingFile, livingForPictures, mayBeLiving, ownLine, plainLine } from '../tools/ingest/lib/living.ts';
import { waitFor } from './lib/records.ts';

const wd = { prov: { by: 'ingest/wikidata' } };
// The movements of these tests are made up. The table of the museum names its own, and no test repeats them.
const TABLE = guardOf({
  ...livingFile(),
  movements: ['group/a-movement', 'group/the-party-of-the-movement', 'topic/head-of-the-movement'],
  movement_names: ['A Youth Movement'],
  lines: { 'person/with-a-line-by-hand': 'Scholar of law and diplomat' },
});
const guarded = (r: Record<string, unknown>): Record<string, unknown> => { const c = structuredClone({ ...wd, ...r }); guardLiving(c, TABLE); return c; };

test('who may be living: no death, and born in the first year of the table or later, or no year and nothing that speaks of an older time', () => {
  const from = livingFile().born_from;
  assert.equal(mayBeLiving({ id: 'person/a', start: { y: 1984 }, ...wd }), true);
  assert.equal(mayBeLiving({ id: 'person/a', start: { y: from }, ...wd }), true);
  assert.equal(mayBeLiving({ id: 'person/a', start: { y: from - 1 }, ...wd }), false);
  assert.equal(mayBeLiving({ id: 'person/a', start: { y: 1984 }, end: { y: 2020 }, ...wd }), false);
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'Moroccan actress', ...wd }), true);
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'Ancient Roman governor', ...wd }), false);
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'Roman commander and writer (AD23/24–79)', ...wd }), false);
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'Sultan of Morocco', ...wd }), false);
  // A chapter that was over before 1900 speaks of an older time; a chapter of today does not.
  const over = CHAPTERS.find((c) => typeof c.end === 'number' && c.end < 1900)!;
  const today = CHAPTERS.at(-1)!;
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'poet', rel: [['in_period', over.id, { s: 0 }]], ...wd }), false);
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'poet', rel: [['in_period', today.id, { s: 0 }]], ...wd }), true);
  assert.equal(mayBeLiving({ id: 'person/a', desc: 'poet', rel: [['in_period', over.id, { s: 0 }], ['in_period', today.id, { s: 0 }]], ...wd }), true);
  assert.equal(mayBeLiving({ id: 'person/a', start: { y: 1984 }, prov: { by: 'ingest/islam-museum' } }), false);
});

test('a line with a word that nobody has read is not printed; the work of the person takes its place', () => {
  const fact = (v: string) => ({ k: 'occupation', v, s: 0 });
  assert.equal(guarded({ id: 'person/a', start: { y: 1984 }, desc: 'Moroccan actress' }).desc, 'Moroccan actress');
  assert.equal(guarded({ id: 'person/a', start: { y: 1984 }, desc: 'Assassin', facts: [fact('association football player')] }).desc, 'Association football player.');
  assert.equal(guarded({ id: 'person/a', start: { y: 1984 }, desc: 'Moroccan qwertyist', facts: [fact('actor'), fact('singer'), fact('poet'), fact('writer')] }).desc, 'Actor, singer and poet.');
  assert.equal('desc' in guarded({ id: 'person/a', start: { y: 1984 }, desc: 'Terror suspect' }), false);
  // A line that a person wrote by hand takes the place of the line of the source.
  assert.equal(guarded({ id: 'person/with-a-line-by-hand', start: { y: 1984 }, desc: 'Assassin' }).desc, 'Scholar of law and diplomat');
  // The same words about a person of the past stay: history names them.
  assert.equal(guarded({ id: 'person/a', start: { y: 1840 }, end: { y: 1881 }, desc: 'Assassin' }).desc, 'Assassin');
});

test('an occupation that nobody has read is not written, nor a tie to a movement that can be a charge', () => {
  const r = guarded({ id: 'person/a', start: { y: 1984 }, facts: [{ k: 'occupation', v: 'spy' }, { k: 'occupation', v: 'actor' }, { k: 'sport', v: 'chess' }],
    rel: [['member_of', 'group/a-movement', { s: 0 }], ['member_of', 'group/a-football-club', { s: 0 }]] });
  assert.deepEqual((r.facts as { v: string }[]).map((f) => f.v), ['actor', 'chess']);
  assert.deepEqual((r.rel as string[][]).map((x) => x[1]), ['group/a-football-club']);
});

test('neither the words of a fact nor a party nor the head of a movement carries the tie, and an office of the state stays', () => {
  const r = { id: 'person/a', start: { y: 1984 }, facts: [{ k: 'member of', v: 'A Youth Movement' }, { k: 'member of', v: 'Union of Writers' }],
    rel: [['member_of', 'group/the-party-of-the-movement', { s: 0 }], ['held_office', 'topic/head-of-the-movement', { s: 0 }],
      ['held_office', 'topic/minister-of-information', { s: 0, from: 2012 }]] };
  assert.equal(forbiddenTies({ ...r, prov: { by: 'ingest/wikidata' } } as never, TABLE).length, 3);
  const g = guarded(r);
  assert.deepEqual((g.facts as { v: string }[]).map((f) => f.v), ['Union of Writers']);
  assert.deepEqual((g.rel as string[][]).map((x) => x[1]), ['topic/minister-of-information']);
  assert.deepEqual(forbiddenTies(g as never, TABLE), []);
  // History keeps its facts: a person who died has the tie.
  assert.equal(forbiddenTies({ ...r, end: { y: 2009 }, prov: { by: 'ingest/wikidata' } } as never, TABLE).length, 0);
});

test('the parts of the rule', () => {
  assert.equal(plainLine('Moroccan football player'), true);
  assert.equal(plainLine('Moroccan torturer'), false);
  assert.equal(plainLine('Moroccan '.repeat(20)), false);
  assert.equal(lineOfWork([]), undefined);
  assert.equal(lineOfWork(['poet', 'poet', 'judge']), 'Poet and judge');
});

test('the table of the museum is well formed: no list names a value twice, and a movement is a record or a name', () => {
  const t = livingFile();
  assert.ok(Number.isInteger(t.born_from));
  for (const list of [t.words, t.occupations, t.genres, t.movements, t.movement_names]) assert.equal(new Set(list).size, list.length);
  // A word of a line is compared in lower case.
  for (const w of t.words) assert.equal(w, w.toLowerCase(), w);
  for (const id of t.movements) assert.match(id, /^(?:group|topic)\/[a-z0-9-]+$/);
  for (const [id, line] of Object.entries(t.lines)) assert.ok(/^person\/[a-z0-9-]+$/.test(id) && line.trim().length > 3, id);
  assert.ok(t.words.length > 0 && t.occupations.length > 0);
});

test('every record of a person in the museum went through the guard', waitFor('person'), () => {
  for (const r of allRecords(['person'])) {
    if (!mayBeLiving(r as never)) continue;
    const line = JSON.stringify(r);
    assert.equal(recordLine(JSON.parse(line)), line, r.id);
  }
  // How many such people the museum must hold is a matter of fullness: the launch check counts them (D47).
});

test('a person without a death date who was born after 1900, or nobody knows when, counts as living for a picture', () => {
  const of = (r: object, id = 'person/a') => livingForPictures({ id, ...r } as never);
  for (const r of [{}, { start: { y: 1901, p: 'year' } }, { start: { y: 1990, p: 'day' } }, { start: { y: 1900, p: 'decade' } }, { start: { y: 1910 } }]) assert.equal(of(r), true, JSON.stringify(r));
  for (const r of [{ end: { y: 1990, p: 'year' } }, { start: { y: 1900, p: 'year' } }, { start: { y: 1850, p: 'circa' } }, { start: { y: 1890, p: 'decade' } }]) assert.equal(of(r), false, JSON.stringify(r));
  assert.equal(of({}, 'place/a'), false);
});

test('a line of the record\'s own offices, occupations and tie is printed; a word from elsewhere is not', () => {
  const r = { facts: [{ k: 'office', v: 'Minister of Fisheries' }, { k: 'nickname', v: 'Butcher' }], tie: 'Born in Zagora.' };
  assert.equal(ownLine('Minister of Fisheries from 2021 to 2024.', r, TABLE), true);
  assert.equal(ownLine('Born in Zagora.', r, TABLE), true);
  assert.equal(ownLine('Minister of Fisheries, called Butcher.', r, TABLE), false);
});
