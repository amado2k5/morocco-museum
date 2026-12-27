// The check of the lives: ties that the years or the family contradict, and the text of a living person.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beforeItWasBuilt, madeAfterDeath, siblingOfTwoAges, trialOfTheLiving } from '../tools/check/lives.ts';
import type { Rel } from '../tools/ingest/lib/types.ts';

test('nobody founds a mosque after death', () => {
  const idris = { id: 'person/i', start: { y: 745 }, end: { y: 791 } };
  assert.match(madeAfterDeath('founded_by', { start: { y: 808, p: 'year' } }, idris)!, /begins in 808, and person\/i died in 791/);
  assert.equal(madeAfterDeath('founded_by', { start: { y: 788, p: 'year' } }, idris), undefined);
  assert.equal(madeAfterDeath('founded_by', { start: { y: 808, p: 'circa' } }, idris), undefined, 'a rough date proves nothing');
  assert.equal(madeAfterDeath('part_of', { start: { y: 808, p: 'year' } }, idris), undefined);
});

test('one man is not the brother of a father and of his child', () => {
  const rel: Record<string, Rel[]> = { 'person/child': [['child_of', 'person/father', {}]], 'person/father': [] };
  const of = (...ids: string[]) => siblingOfTwoAges({ id: 'person/x', rel: ids.map((i): Rel => ['sibling_of', i, {}]) }, (id) => rel[id]);
  assert.match(of('person/father', 'person/child')!, /sibling of person\/father and of person\/child/);
  assert.equal(of('person/father'), undefined);
  assert.equal(of('person/child'), undefined);
});

test('the text of a living person tells of no trial', () => {
  const text = (summary: string, more = {}) => trialOfTheLiving({ start: { y: 1972 }, x: { summary }, ...more }, 2026);
  assert.equal(text('Arrested in 2003, and later released.'), 'Arrested');
  assert.equal(text('A scholar born at Salé, and the author of many works.'), undefined);
  assert.equal(text('Arrested in 1937.', { start: { y: 1900 }, end: { y: 1960 } }), undefined, 'a life that has ended is history');
});

test('nobody is buried in a palace that was built after the death; a cemetery can take older graves', () => {
  const sultan = { id: 'person/s', end: { y: 1790, p: 'year' as const } };
  const palace = { id: 'monument/p', kind: 'palace', start: { y: 1864, p: 'year' as const } };
  assert.match(beforeItWasBuilt('buried_in', sultan, palace)!, /died in 1790, and monument\/p begins in 1864/);
  assert.equal(beforeItWasBuilt('buried_in', sultan, { ...palace, kind: 'cemetery' }), undefined);
  assert.equal(beforeItWasBuilt('buried_in', sultan, { ...palace, start: { y: 1864, p: 'circa' } }), undefined, 'a rough date proves nothing');
  assert.equal(beforeItWasBuilt('related_to', sultan, palace), undefined);
});
