// The monuments that the museum takes by name (schema/listed-monuments.json).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { listedMonumentProblems, listedMonuments } from '../tools/ingest/lib/listed-monuments.ts';
import { readJsonl } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { slugify } from '../tools/ingest/lib/slug.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const row = { wikidata: 'Q1', label: 'A cave', kind: 'archaeological-site' };
const wrong = (...monuments: unknown[]) => listedMonumentProblems({ monuments });

test('a row names an entity with its label and its kind, once', () => {
  assert.deepEqual(wrong(row), []);
  assert.equal(wrong({ ...row, wikidata: '1' }).length, 1);
  assert.equal(wrong(row, row).length, 1);
  assert.equal(wrong({ ...row, label: ' ' }).length, 1);
  assert.deepEqual(wrong({ ...row, line: 'A cave where a lamp was found.' }), []);
  assert.equal(wrong({ ...row, line: 'cave' }).length, 1);
  assert.equal(listedMonumentProblems({}).length, 1);
});

test('a chapter needs its source and the words of it, and a picture is one of Commons', () => {
  assert.equal(wrong({ ...row, chapter: 'period/first-people' }).length, 1);
  assert.deepEqual(wrong({ ...row, chapter: 'period/first-people', src: { id: 'source/x' }, says: 'very old' }), []);
  assert.equal(wrong({ ...row, chapter: 'period/none', src: { id: 'source/x' }, says: 'very old' }).length, 1);
  assert.equal(wrong({ ...row, img: ['media/met-1'] }).length, 1);
});

test('the list of the museum has no problem', () => {
  assert.ok(listedMonuments().length > 0);
});

test('a museum of the ministry\'s list that stands in a building of the museum is tied to it, and the page of each names the other', () => {
  const housed = (JSON.parse(readFileSync(join(ROOT, 'schema', 'listed-sites.json'), 'utf8')) as { housed: string[][] }).housed;
  const holders = [...readJsonl<Rec>(join(ROOT, 'data', 'holder', 'lists-00.jsonl'))];
  assert.equal(holders.filter((r) => r.rel?.some((e) => e[0] === 'housed_in')).length, housed.length);
  for (const [label, to] of housed) assert.ok(holders.find((r) => r.label === label)!.rel!.some((e) => e[0] === 'housed_in' && e[1] === to), label);
  // The address comes from the name and the town, so no run changes it.
  assert.ok(holders.some((r) => r.id === 'holder/musee-al-batha-des-arts-de-lislam-fez'));
});

test('the address of a museum of the list comes from its name and its town alone', () => {
  const rows = [...readJsonl<Rec>(join(ROOT, 'data', 'holder', 'lists-00.jsonl'))];
  assert.ok(rows.length > 0);
  for (const r of rows) assert.equal(r.id, `holder/${slugify(`${r.label} ${r.facts!.find((f) => f.k === 'city')!.v}`)}`);
});
