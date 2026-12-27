// The private list of the hard block (tools/ingest/lib/private-ids.ts). Every id here is made up.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { idProblems, leftOutProblems } from '../tools/check/records.ts';
import { baseRecord, readCopy, type Context, type Im } from '../tools/ingest/lib/im.ts';
import { IM_VERSIONS } from '../tools/ingest/lib/im-version.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { privateIds, privateIdsIfThere } from '../tools/ingest/lib/private-ids.ts';
import { blockedIds } from '../tools/ingest/lib/wd.ts';

const ROOT = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'private-ids-'));
const file = (name: string, text: string): string => { const f = join(dir, name); writeFileSync(f, text); return f; };
const many = Array.from({ length: 450 }, (_, i) => `Q${900000000 + i}`);

test('the ids are read from a plain list and from an object, and other words are no ids', () => {
  assert.equal(privateIds(file('list.json', JSON.stringify(many))).size, 450);
  const got = privateIds(file('object.json', JSON.stringify({ morocco: ['Q900000001', 'Q0', 'xQ5'], Q900000002: 'a word' })), 1);
  assert.deepEqual([...got].sort(), ['Q900000001', 'Q900000002']);
});

test('no import runs without the list, with a broken file or with too few ids, and no message holds an id', () => {
  const stops: [string, RegExp][] = [
    [join(dir, 'nothing.json'), /is missing/],
    [file('broken.json', '["Q900000001", '), /cannot be read as JSON/],
    [file('empty.json', '[]'), /holds 0 ids, fewer than 400/],
    [file('short.json', '["Q900000001"]'), /holds 1 ids, fewer than 400/],
  ];
  // The random name of the folder of the test may hold a Q before a digit: it is taken out before the message is read.
  for (const [f, why] of stops) assert.throws(() => privateIds(f), (e: Error) => why.test(e.message) && !/Q\d/.test(e.message.replaceAll(dir, '')));
});

test('a check runs where the list is not, and stops on a broken one', () => {
  assert.equal(privateIdsIfThere(join(dir, 'nothing.json')).size, 0);
  assert.throws(() => privateIdsIfThere(join(dir, 'broken.json')));
});

test('the ingest leaves out the ids of the private list beside its own, and stops when the list stops', () => {
  const work = join(dir, 'work');
  mkdirSync(join(work, 'wd'), { recursive: true });
  writeFileSync(join(work, 'wd', 'blocked.json'), JSON.stringify({ dropped: ['Q900000101'], tied: ['Q900000102'] }));
  const got = blockedIds(work, () => new Set(['Q900000103']));
  for (const q of ['Q900000101', 'Q900000102', 'Q900000103']) assert.ok(got.has(q));
  assert.ok(!got.has('Q900000104'));
  assert.throws(() => blockedIds(work, () => privateIds(join(dir, 'nothing.json'))), /is missing/);
});

test('a record that holds an id of the list fails, and the message does not say which', () => {
  const found = leftOutProblems([['data/person/a-00.jsonl', '{"id":"person/one","ext":{"wikidata":"Q900000105"}}\n{"id":"person/two","ext":{"wikidata":"Q900000001"}}']], ['Q900000001']);
  assert.deepEqual(found.map((p) => [p.file, p.line]), [['data/person/a-00.jsonl', 2]]);
  assert.ok(!/Q\d/.test(found[0]!.message));
});

test('the copy of islam.museum is read without such a person: no record, no link, no source and no former id names one', () => {
  const work = join(dir, 'copy');
  mkdirSync(join(work, 'im'), { recursive: true });
  const im = (id: string, more: Partial<Im> = {}): Im => ({ id, class: id.split('/')[0]!, label: { en: id }, summary: { en: 'A text.' }, ...more });
  const rows = [
    im('person/hidden', { external_ids: { wikidata: 'Q900000001' }, aliases: ['person/hidden-of-old'] }),
    im('person/friend', { summary: { en: 'A friend of [[person/hidden|a man]].' } }),
    im('person/friend-of-old', { summary: { en: 'A friend of [[person/hidden-of-old|a man]].' } }),
    im('source/his-book', { summary: { en: 'A book by [[person/hidden|Made-up Name]].' } }),
    im('person/one', { external_ids: { wikidata: 'Q900000106' }, summary: { en: 'A friend of [[person/known]].' }, relations: [{ type: 'student_of', target: 'person/hidden' }, { type: 'student_of', target: 'person/known' }] }),
    im('source/a-book', { summary: { en: 'A book on [[person/known|Known]].' } }),
  ];
  const links = [{ id: 'person/hidden', label: { en: 'Made-up Name' }, ext: { wikidata: 'Q900000001' } }, { id: 'person/known', label: { en: 'Known' }, ext: { wikidata: 'Q900000105' } }];
  writeFileSync(join(work, 'im', 'records.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync(join(work, 'im', 'targets.jsonl'), links.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const { records, targets, left } = readCopy(work, new Set(['Q900000001']));
  assert.deepEqual(records.map((r) => r.id), ['person/one', 'source/a-book']);
  assert.equal(left.length, 4);
  assert.deepEqual([...targets.keys()], ['person/known']);
  const kinds = JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')).kinds as Context['kinds'];
  const rec = baseRecord(records[0]!, 'person/one', { commit: 'x', targets, kinds, hasSource: () => false, resolve: () => undefined });
  assert.ok(JSON.stringify(rec).includes('Known') && !JSON.stringify(rec).includes('Made-up'));
  assert.equal(readCopy(work, new Set()).records.length, rows.length);
});

test('no tool reads the copy of islam.museum by another door than readCopy, except for the names of the parties', () => {
  const at = (d: string): string[] => readdirSync(join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? at(join(d, e.name)) : e.name.endsWith('.ts') ? [join(d, e.name)] : []));
  const doors = at('tools').filter((f) => /['"](?:records|targets)\.jsonl['"]/.test(readFileSync(join(ROOT, f), 'utf8'))).sort();
  assert.deepEqual(doors, ['tools/ingest/islam-museum.ts', 'tools/ingest/lib/im.ts', 'tools/ingest/wikidata.ts']);
  // The first only says which file is missing.
  assert.equal((readFileSync(join(ROOT, 'tools/ingest/islam-museum.ts'), 'utf8').match(/readJsonl<[^>]*>\(imFile/g) ?? []).length, 0);
});

test('the tools that name entities stop without the list', () => {
  const work = join(dir, 'tools');
  mkdirSync(join(work, 'wd'), { recursive: true }); mkdirSync(join(work, 'im'), { recursive: true });
  writeFileSync(join(work, 'wd', 'blocked.json'), JSON.stringify({ dropped: [], tied: [] }));
  for (const f of ['records', 'targets']) writeFileSync(join(work, 'im', `${f}.jsonl`), '');
  writeFileSync(join(work, 'im', 'meta.json'), JSON.stringify({ commit: Object.keys(IM_VERSIONS)[0], listed: 0 }));
  for (const tool of ['tools/ingest/islam-museum.ts', 'tools/dev/left-out.ts', 'tools/ingest/must.ts']) {
    const run = spawnSync(process.execPath, [tool], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_WORK: work, MUSEUM_RAW: join(dir, 'raw'), MUSEUM_HARD_BLOCK_IDS: join(dir, 'nothing.json') } });
    assert.notEqual(run.status, 0, tool);
    assert.match(run.stderr, /the private list of the hard block .* is missing/, tool);
  }
});

test('the tool of a reader counts such an entity and shows nothing of it', () => {
  const work = join(dir, 'reader');
  // The corrections of single statements ask for their entities: each stands in the small file with the statement it names.
  const corrected = new Map<string, { q: string; en: string; sl: object; nsl: number; c: Record<string, unknown[]> }>();
  for (const [q, en, prop, value] of (JSON.parse(readFileSync(join(ROOT, 'schema', 'record-fixes.json'), 'utf8')) as { leftOut: [string, string, string, string][] }).leftOut) {
    const e = corrected.get(q) ?? { q, en, sl: {}, nsl: 0, c: {} };
    // "Q1 P580=+1358-00-00" is a statement with a qualifier; "P39/P1366" is the qualifier of a statement.
    const [alone, only] = value.split(' '), [of, qualifier] = prop.split('/');
    const [p, at] = only?.split('=') ?? [];
    if (qualifier) (e.c[of!] ??= []).push({ v: 'Q900000900', q: { [qualifier]: value } });
    else (e.c[prop] ??= []).push(p && at ? { v: alone, q: { [p]: { t: at, p: 9 } } } : value);
    corrected.set(q, e);
  }
  // A thing that a row puts in another unit stands in the old one, and the new unit is in the file under its label.
  for (const [q, en, from, to, unit] of (JSON.parse(readFileSync(join(ROOT, 'schema', 'record-fixes.json'), 'utf8')) as { within: [string, string, string, string, string][] }).within) {
    const e = corrected.get(q) ?? { q, en, sl: {}, nsl: 0, c: {} };
    (e.c.P131 ??= []).push(from);
    corrected.set(q, e);
    if (!corrected.has(to)) corrected.set(to, { q: to, en: unit, sl: {}, nsl: 0, c: {} });
  }
  mkdirSync(join(work, 'wd'), { recursive: true });
  writeFileSync(join(work, 'wd', 'blocked.json'), JSON.stringify({ dropped: [], tied: [] }));
  writeFileSync(join(work, 'wd', 'compact.jsonl'), [
    ...[['Q900000001', 'Reader Hidden'], ['Q900000500', 'Reader Shown']].map(([q, en]) => ({ q, en, sl: {}, nsl: 50, c: { P31: ['Q5'] } as Record<string, string[]> })),
    ...corrected.values(),
  ].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const list = join(dir, 'list.json'), out = join(dir, 'out.tsv');
  const run = (...args: string[]) => spawnSync(process.execPath, ['tools/dev/left-out.ts', ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_WORK: work, MUSEUM_RAW: join(dir, 'raw'), MUSEUM_HARD_BLOCK_IDS: list } });
  const found = run('--find', 'reader'), listed = run('--min', '0', '--out', out);
  assert.equal(found.status, 0, found.stderr); assert.equal(listed.status, 0, listed.stderr);
  for (const text of [found.stdout, readFileSync(out, 'utf8')]) assert.ok(text.includes('Q900000500') && !text.includes('Q900000001') && !text.includes('Hidden'));
  assert.match(listed.stdout, /left out by the hard block and not shown 1/);
});

test('the check safety takes the private list, and reads the records and what is made from them', () => {
  const fez = [...allRecords(['place'])].find((r) => r.id === 'place/fez')!.ext!.wikidata!;
  assert.ok(idProblems([fez]).some((p) => p.file!.startsWith('data/place/')));
  assert.deepEqual(idProblems(['Q900000001']), []);
  const list = file('with-fez.json', JSON.stringify([...many, fez]));
  const run = spawnSync(process.execPath, ['tools/check/run.ts', 'safety'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_WORK: '/nonexistent', MUSEUM_HARD_BLOCK_IDS: list } });
  assert.notEqual(run.status, 0);
  assert.match(run.stdout + run.stderr, /data\/place\//);
  assert.ok(!(run.stdout + run.stderr).includes(fez));
});
