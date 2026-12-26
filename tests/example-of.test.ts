// An object leads to the page that explains the thing it is (tools/ingest/lib/example-of.ts), by a sure word of its own museum only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exampleEdges, exampleOf } from '../tools/ingest/lib/example-of.ts';

const thing = (kind: string, label: string, more: object = {}) =>
  exampleOf({ kind, label, facts: [], ...more } as never).map(([, id]) => id);

test('a tiraz needs the word, and a thing in the style of one is none', () => {
  assert.deepEqual(thing('textile', 'Tiraz Fragment'), ['topic/tiraz']);
  assert.deepEqual(thing('textile', 'Fragment of a Tiraz-Style Textile'), []);
  // The word in the name that the source gives the object counts as the title does.
  assert.deepEqual(thing('textile', 'Fragment', { facts: [{ k: 'object name', v: 'Tiraz', s: 0 }] }), ['topic/tiraz']);
  // A thing of another kind is no example, whatever its title says.
  assert.deepEqual(thing('painting', 'A Weaver of Tiraz'), []);
});

test('a word with a doubt makes no link', () => {
  assert.deepEqual(thing('textile', 'Tiraz fragment (?)'), []);
  assert.deepEqual(thing('textile', 'Tiraz, probably'), []);
  assert.deepEqual(thing('textile', 'Tiraz or embroidered band'), []);
});

test('no edge is made to a page that is not there', () => {
  const it = { kind: 'textile', label: 'Tiraz Fragment', facts: [] } as never;
  assert.deepEqual(exampleEdges(it, (id) => id === 'topic/tiraz'), [['example_of', 'topic/tiraz', { s: 0, by: 'text' }]]);
  assert.deepEqual(exampleEdges(it, () => false), []);
});
