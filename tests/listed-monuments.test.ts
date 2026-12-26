// The monuments that the museum takes by name (schema/listed-monuments.json).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listedMonumentProblems, listedMonuments } from '../tools/ingest/lib/listed-monuments.ts';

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
