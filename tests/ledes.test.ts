// The check of the line under the name of a record (target T7).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { bare, comparedLines, ledeProblems, ledesCheck, NOT_COMPARED, STORED, unhashed } from '../tools/check/ledes.ts';
import { descriptionHash, withHash, withHashes } from '../tools/ingest/lib/description-hash.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

type Lede = Parameters<typeof ledeProblems>[0][number];
const WD = [{ id: 'source/wikidata', loc: 'Q80985' }];
const rec = (desc: string | undefined, more: Partial<Lede> = {}): Lede => ({ id: 'place/fez', desc, src: WD, ext: { wikidata: 'Q80985' }, ...more }) as Lede;
const found = (r: Lede, raw?: (q: string) => string | undefined) => ledeProblems([r], raw).map((p) => p.message);

test('a line built from statements passes; a record with no line passes', () => {
  assert.deepEqual(found(rec('City in Fez Prefecture.')), []);
  assert.deepEqual(found(rec('Marinid sultan; ruled 1286 to 1307.')), []);
  assert.deepEqual(found(rec('“The white house”: a palace in Fez.')), []);
  assert.deepEqual(found(rec(undefined)), []);
});

test('a raw description is no sentence of the house style', () => {
  for (const d of ['city in Morocco', 'Muslim Berber dynasty (1244–1465)', 'Marinid sultan', 'human settlement in Taza Province, Morocco']) {
    assert.match(found(rec(d))[0]!, /no sentence of the house style/, d);
  }
});

test('a chapter or a land of the museum may have a heading for its line', () => {
  assert.deepEqual(found(rec('Sharifs of the south, sugar and gold', { id: 'period/saadians', src: [{ id: 'source/morocco-museum' }], ext: undefined })), []);
});

test('a description that names Wikidata as its text is refused', () => {
  assert.match(found(rec('City in Morocco.', { x: { ds: 0 } }))[0]!, /copied from Wikidata/);
  // A description copied from a source whose text may be copied is credited, and passes.
  const im = rec('Fez is the oldest of the four imperial cities.', { src: [...WD, { id: 'source/islam-museum' }], x: { ds: 1 } });
  assert.deepEqual(found(im), []);
});

test('with the stored Wikidata the copy is found whatever its capitals and its last mark', () => {
  const raw = (q: string) => (q === 'Q80985' ? 'city in Morocco' : undefined);
  assert.match(found(rec('City in Morocco.'), raw)[0]!, /the description of Q80985 in Wikidata, word for word/);
  assert.deepEqual(found(rec('City in Fez Prefecture.'), raw), []);
  assert.equal(bare('City in  Morocco. '), 'city in morocco');
});

test('the lines are compared wherever the stored descriptions are, and a place without them is said and never passed over', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledes-'));
  const recs = [{ id: 'place/a', desc: 'Human settlement in the hills.', src: [{ id: 'source/a-book' }], ext: { wikidata: 'Q1' }, x: {} }] as unknown as Parameters<typeof comparedLines>[0];
  const stored = join(dir, 'compact.jsonl.gz');
  writeFileSync(stored, gzipSync('{"q":"Q1","den":"human settlement in the hills"}\n{"q":"Q2","den":"x"}\n'));
  const found = comparedLines(recs, [join(dir, 'none.jsonl'), stored]);
  assert.equal(found.compared, 1);
  assert.match(found.problems[0]!.message, /word for word/);
  assert.deepEqual(comparedLines(recs, [join(dir, 'none.jsonl')]), { problems: [], compared: null });
  assert.ok(STORED.some((f) => f.includes(join('index', 'wikidata'))), 'the folder of the repository is asked');
  assert.match(NOT_COMPARED, /by hash alone/);
  ledesCheck.run();
  assert.match(ledesCheck.note!, /^\d+ records with the hash .*(?:compared with the descriptions of \d+|by hash alone)/);
});

test('a copied line is found by the hash of the stored description, with no stored description at hand', () => {
  const x = { dh: descriptionHash(' city in Morocco ') };
  for (const line of ['City in Morocco.', 'City in Morocco']) assert.match(found(rec(line, { x })).join(), /has the hash of the stored description of Q80985/, line);
  assert.deepEqual(found(rec('City in Fez Prefecture.', { x })), []);
  assert.deepEqual(found(rec('City in Morocco.', { x: { dh: descriptionHash('') } })), [], 'an entity without a description');
});

test('the ingest writes the hash into a record made from Wikidata, and changes nothing else', () => {
  const made = { id: 'place/fez', src: WD, ext: { wikidata: 'Q80985' }, x: { key: 1 } } as unknown as Rec;
  const stored = new Map([['Q80985', ' city in Morocco ']]);
  assert.deepEqual(withHash(made, stored), { ...made, x: { key: 1, dh: descriptionHash('city in Morocco') } });
  for (const other of [{ ...made, own: 'im' }, { ...made, src: [{ id: 'source/a-book' }] }, { ...made, ext: { wikidata: 'Q1' } }]) assert.deepEqual(withHash(other as Rec, stored), other);
  const dir = mkdtempSync(join(tmpdir(), 'hash-'));
  writeFileSync(join(dir, 'c.jsonl'), '{"q":"Q80985"}\n');
  assert.equal(withHashes([made], join(dir, 'c.jsonl'))[0]!.x!.dh, descriptionHash(''));
  assert.deepEqual(withHashes([made], join(dir, 'none.jsonl')), [made]);
  assert.deepEqual(unhashed([made, withHash(made, stored), { ...made, own: 'im' } as Rec]), ['place/fez']);
});

test('the museum itself: its records carry the hash; one without it is a point of the launch check and no fault here', () => {
  assert.ok([...allRecords()].some((r) => typeof r.x?.dh === 'string'));
});
