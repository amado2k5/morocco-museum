// The private list of the hard block (tools/ingest/lib/private-ids.ts). Every id here is made up.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { leftOutProblems } from '../tools/check/records.ts';
import { privateIds, privateIdsIfThere } from '../tools/ingest/lib/private-ids.ts';
import { blockedIds } from '../tools/ingest/lib/wd.ts';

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
  for (const [f, why] of stops) assert.throws(() => privateIds(f), (e: Error) => why.test(e.message) && !/Q\d/.test(e.message));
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
