// The rules by which a person of Wikidata has a record (work order 04).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageOf, branchesOf, heldBack, type PersonTies } from '../tools/ingest/lib/people-rules.ts';
import type { DateV } from '../tools/ingest/lib/types.ts';

const none: PersonTies = { office: false, author: false, born: false, died: false, buried: false, active: false, member: false, citizen: false, listed: false };
const y = (n: number, p: DateV['p'] = 'year'): DateV => ({ y: n, p });

test('a citizen without another tie is left out; the same citizen on a list is kept', () => {
  assert.deepEqual(branchesOf({ ...none, citizen: true }), []);
  assert.deepEqual(branchesOf({ ...none, listed: true }), []);
  assert.deepEqual(branchesOf({ ...none, citizen: true, listed: true }), ['listed citizen']);
  // With another tie the citizenship says nothing more.
  assert.deepEqual(branchesOf({ ...none, citizen: true, listed: true, died: true, born: true }), ['born', 'died']);
});

test('a life is old, modern, perhaps not over, or without a date', () => {
  assert.equal(ageOf(y(1304), y(1377), 2026), 'old');
  assert.equal(ageOf(y(1850), y(1900), 2026), 'old');
  assert.equal(ageOf(undefined, y(1890, 'decade'), 2026), 'old');
  assert.equal(ageOf(undefined, y(1800, 'century'), 2026), 'old');
  assert.equal(ageOf(y(1850), y(1912), 2026), 'modern');
  assert.equal(ageOf(y(1790), undefined, 2026), 'old');
  assert.equal(ageOf(y(1880), undefined, 2026), 'modern');
  assert.equal(ageOf(y(1920), undefined, 2026), 'alive?');
  assert.equal(ageOf(undefined, undefined, 2026), 'undated');
});

test('a modern person needs a second text, and one who may be alive needs a public life', () => {
  const p = { label: 'A', age: 'old', read: 'none', publicLife: false } as const;
  assert.equal(heldBack(p), undefined);
  assert.match(heldBack({ ...p, label: undefined })!, /English label/);
  assert.match(heldBack({ ...p, read: 'hit' })!, /by hand/);
  assert.match(heldBack({ ...p, age: 'modern' })!, /second text/);
  assert.equal(heldBack({ ...p, age: 'modern', read: 'clean' }), undefined);
  assert.match(heldBack({ ...p, age: 'alive?', read: 'clean' })!, /may be alive/);
  assert.match(heldBack({ ...p, age: 'undated', read: 'clean' })!, /may be alive/);
  assert.equal(heldBack({ ...p, age: 'alive?', read: 'clean', publicLife: true }), undefined);
});
