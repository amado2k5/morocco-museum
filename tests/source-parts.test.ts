// Parts of a scan that are a work of their own (schema/source-parts.json, site/lib/source-parts.ts).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { partAt, sourceParts, type SourcePart } from '../site/lib/source-parts.ts';

const ROOT = resolve(import.meta.dirname, '..');

// A made-up table: one whole volume that is a translation, and two modern studies bound before an old text.
const LIST: SourcePart[] = [
  { in: 'source/a-chronicle', v: '5', as: 'source/a-chronicle-in-english', words: 'Part IIa, page {p} of the file', url: 'https://example.org/part-2a.pdf#page={p}' },
  { in: 'source/another-chronicle', v: '1', pages: [570, 580], as: 'source/a-study-of-the-author', words: 'page {p} of the scan' },
  { in: 'source/another-chronicle', v: '1', pages: [581, 600], as: 'source/an-introduction-to-the-author', words: 'page {p} of the scan' },
];

test('a page of the English translation names the translator and opens at the page', () => {
  assert.deepEqual(partAt('source/a-chronicle', 5, 118, LIST), {
    id: 'source/a-chronicle-in-english', loc: 'Part IIa, page 118 of the file',
    url: 'https://example.org/part-2a.pdf#page=118',
  });
  assert.equal(partAt('source/a-chronicle', 1, 118, LIST), undefined);
  // A part without an address of its own gives none.
  assert.deepEqual(partAt('source/another-chronicle', '1', 576, LIST), { id: 'source/a-study-of-the-author', loc: 'page 576 of the scan' });
});

test('the modern studies before an old chronicle are not cited as the chronicle', () => {
  assert.equal(partAt('source/another-chronicle', '1', 576, LIST)?.id, 'source/a-study-of-the-author');
  assert.equal(partAt('source/another-chronicle', '1', 588, LIST)?.id, 'source/an-introduction-to-the-author');
  assert.equal(partAt('source/another-chronicle', '1', 40, LIST), undefined);
  assert.equal(partAt('source/another-chronicle', '2', 576, LIST), undefined);
  // The first and the last page of a part belong to it.
  assert.equal(partAt('source/another-chronicle', '1', 570, LIST)?.id, 'source/a-study-of-the-author');
  assert.equal(partAt('source/another-chronicle', '1', 580, LIST)?.id, 'source/a-study-of-the-author');
  assert.equal(partAt('source/another-chronicle', '1', 581, LIST)?.id, 'source/an-introduction-to-the-author');
  assert.equal(partAt('source/another-chronicle', '1', 601, LIST), undefined);
});

test('every part names a source record that exists, and two parts of one volume do not overlap', () => {
  const ids = new Set(readdirSync(join(ROOT, 'data', 'source')).filter((f) => f.endsWith('.jsonl'))
    .flatMap((f) => [...readFileSync(join(ROOT, 'data', 'source', f), 'utf8').matchAll(/^\{"id":"([^"]+)"/gm)].map((m) => m[1])));
  const list = sourceParts();
  for (const p of list) assert.ok(ids.has(p.as) && ids.has(p.in), `${p.in} or ${p.as} is no record`);
  for (const a of list) for (const b of list) {
    if (a === b || a.in !== b.in || a.v !== b.v) continue;
    assert.ok(a.pages && b.pages && (a.pages[1] < b.pages[0] || b.pages[1] < a.pages[0]), `${a.as} and ${b.as} overlap`);
  }
});
