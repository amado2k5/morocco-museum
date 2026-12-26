// The check of the line under the name of a record (target T7).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { bare, comparedLines, hashProblems, ledeProblems, ledesCheck, NOT_COMPARED, SHARED, STORED, unhashed, wrongHashes } from '../tools/check/ledes.ts';
import { descriptionHash, withHash, withHashes } from '../tools/ingest/lib/description-hash.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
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

test('a hash that no text can be seen to have is refused, with no stored description at hand', () => {
  const said = (recs: Lede[], texts: string[] = []) => hashProblems(recs, texts).map((p) => p.message);
  const many = (n: number, dh: string) => Array.from({ length: n }, (_, i) => rec(undefined, { id: `place/p${i}`, x: { dh } }));
  assert.match(said([rec(undefined, { x: { dh: '0'.repeat(64) } })])[0]!, /is no SHA-256 of a text/);
  assert.match(said([rec(undefined, { x: { dh: 'abc' } })])[0]!, /is no SHA-256 of a text/);
  const dh = descriptionHash('rural commune in Morocco');
  assert.deepEqual(said(many(SHARED, dh)), []);
  assert.match(said(many(SHARED + 1, dh))[0]!, /21 records have the same x\.dh/);
  assert.deepEqual(said(many(SHARED + 1, dh), ['rural commune in Morocco']), [], 'a text that many entities truly share stands in the list');
  assert.match(said(many(SHARED + 1, dh), ['another text'])[0]!, /has no text with this hash/);
});

test('where the descriptions are stored the hash is computed again, in both forms of the store', () => {
  const dir = mkdtempSync(join(tmpdir(), 'again-'));
  const made = (text: string) => [rec('City in Fez Prefecture.', { x: { dh: descriptionHash(text) } })];
  for (const [name, line] of [['work', '{"q":"Q80985","den":"city in Morocco"}'], ['harvest', '{"id":"Q80985","description":{"en":"city in Morocco","fr":"ville"}}']] as const) {
    const file = join(dir, `${name}.jsonl`);
    writeFileSync(file, line + '\n');
    assert.deepEqual(comparedLines(made('city in Morocco'), [file]).problems, [], name);
    assert.match(comparedLines(made('town in Morocco'), [file]).problems[0]!.message, /not the hash of the stored description of Q80985/, name);
  }
  assert.deepEqual(wrongHashes(made('x'), new Map()), [], 'an entity that is not stored is not asked');
  assert.equal(wrongHashes(made('x'), new Map([['Q80985', '']])).length, 1, 'an entity without a description has the hash of the empty text');
});

test('writeShards computes the hash itself, also over one that a tool gave', () => {
  // The tools in a folder of their own, so that no record of the museum is touched.
  const dir = mkdtempSync(join(tmpdir(), 'shards-'));
  cpSync(join(ROOT, 'tools', 'ingest', 'lib'), join(dir, 'tools', 'ingest', 'lib'), { recursive: true });
  cpSync(join(ROOT, 'site', 'lib'), join(dir, 'site', 'lib'), { recursive: true });
  cpSync(join(ROOT, 'schema'), join(dir, 'schema'), { recursive: true });
  cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
  mkdirSync(join(dir, 'data'));
  mkdirSync(join(dir, 'work', 'wd'), { recursive: true });
  writeFileSync(join(dir, 'work', 'wd', 'compact.jsonl'), '{"q":"Q80985","den":"city in Morocco"}\n');
  const record = { id: 'place/fez', kind: 'city', label: 'Fez', src: WD, ext: { wikidata: 'Q80985' }, x: { dh: '0'.repeat(64) }, prov: { by: 'ingest/test', v: 1 }, imp: 1 };
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', `import { writeShards } from './tools/ingest/lib/jsonl.ts'; writeShards('place', 'test', [${JSON.stringify(record)}]);`],
    { cwd: dir, encoding: 'utf8', env: { ...process.env, MUSEUM_WORK: join(dir, 'work'), MUSEUM_RAW: join(dir, 'none') } });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, 'data', 'place', 'test-00.jsonl'), 'utf8')).x.dh, descriptionHash('city in Morocco'));
});
