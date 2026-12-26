import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { placeReader, placesProblems, recordOfSet, wordPattern, type Places } from '../tools/ingest/lib/commons-places.ts';
import { waitForSource } from './lib/records.ts';

// The lists of these tests are fixtures: a few words for one country and a few for places abroad.
const places: Places = { home: ['morocc*', 'maroc*', 'tangier', 'ksar el kebir', 'draa'], elsewhere: ['jerusalem', 'holy land', 'palestin*', "souvenirs d'orient, 1878"] };
const where = placeReader(places);
const real = (): Places => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'schema', 'commons-places.json'), 'utf8')) as Places;

test('a place word is matched whole, without regard to capitals; * stands for further letters', () => {
  const re = wordPattern(['tangier', 'morocc*', 'draa']);
  assert.ok(re.test('A street in TANGIER'));
  assert.ok(re.test('Moroccan women'));
  assert.ok(re.test('(Morocco.)'));
  assert.ok(!re.test('Tangiers'));
  assert.ok(!re.test('Draaisma'));
  assert.ok(!re.test('Quadraat'));
});

test('a space in a word also matches a hyphen, and a longer word is not cut short', () => {
  const re = wordPattern(['ksar el kebir', 'holy land']);
  assert.ok(re.test('Gate of Ksar-el-Kebir'));
  assert.ok(re.test('Views of the Holy  Land'));
  assert.ok(!re.test('Holyland Model'));
});

test('a list with no word finds nothing', () => {
  assert.ok(!wordPattern([]).test('A street in Tangier'));
  assert.ok(!wordPattern([]).test(''));
  // A reader with no words leaves every picture for the look of a person: it drops nothing and admits nothing.
  assert.deepEqual(placeReader({ home: [], elsewhere: [] })(['Mosque of Omar', 'Jerusalem in the 1880s']), { cls: 'neither' });
});

test('a picture is of the country, of elsewhere, of both, or of neither by the words of its title and categories', () => {
  assert.deepEqual(where(['A gate', 'Photographs of Morocco in the 1880s']), { cls: 'home', home: 'Morocco' });
  assert.deepEqual(where(['Mosque of Omar', 'Jerusalem in the 1880s']), { cls: 'elsewhere', elsewhere: 'Jerusalem' });
  assert.equal(where(['A convent', 'Jerusalem', 'Photographs of Morocco and Palestine']).cls, 'both');
  assert.equal(where(['Arabpipe', 'Félix Bonfils']).cls, 'neither');
  assert.equal(where(["Souvenirs d'Orient, 1878 by Félix Bonfils 0042"]).cls, 'elsewhere');
});

test('the word lists are checked: small letters, no word twice or in both lists, no very short word', () => {
  assert.deepEqual(placesProblems(places), []);
  assert.match(placesProblems({ home: ['Tangier'], elsewhere: ['jerusalem'] })[0], /not a word in small letters/);
  assert.match(placesProblems({ home: ['tangier', 'tangier'], elsewhere: ['jerusalem'] })[0], /there twice/);
  assert.match(placesProblems({ home: ['tangier'], elsewhere: ['tangier'] })[0], /in both lists/);
  assert.match(placesProblems({ home: ['fe'], elsewhere: ['jerusalem'] })[0], /shorter than three letters/);
  assert.match(placesProblems({ home: [] })[0], /not a list of words/);
  assert.match(placesProblems({ home: ['tangier'] }).join(), /"elsewhere" is not a list of words/);
});

test('a set names one place or monument, once, and the record is there', () => {
  const of = (...sets: unknown[]) => placesProblems({ ...places, sets });
  assert.deepEqual(of(['a-town', 'place/a-town'], ['a-gate', 'monument/a-gate']), []);
  assert.match(of(['a-town', 'person/a-ruler'])[0]!, /not a set and the id/);
  assert.match(of(['A Town', 'place/a-town'])[0]!, /not a set and the id/);
  assert.match(of(['a-town'])[0]!, /not a set and the id/);
  assert.match(of(['a-town', 'place/a-town'], ['a-town', 'place/b'])[0]!, /there twice/);
  assert.equal(recordOfSet(real(), 'volubilis'), 'place/volubilis');
  assert.equal(recordOfSet(real(), 'morocco-1910s'), undefined);
  const ids = new Set([...allRecords(['place', 'monument'])].map((r) => r.id));
  assert.deepEqual((real().sets ?? []).filter(([, id]) => !ids.has(id)), []);
});

test('the file of the museum has its two lists, and nothing but words in them', () => {
  const f = real() as Places & { about: string };
  assert.ok(f.about.length > 40);
  assert.ok(Array.isArray(f.home) && Array.isArray(f.elsewhere));
  // An empty list is reported, and it is the only problem that the file may have before the pictures are read.
  assert.deepEqual(placesProblems(f).filter((p) => !/is not a list of words$/.test(p)), []);
});

// The lists are read for the pictures of Wikimedia Commons only: a coin of a museum's catalogue needs no word of them.
test('the word lists of the museum have no problem when the museum has pictures of Commons', waitForSource('media', 'commons'), () => {
  assert.deepEqual(placesProblems(real()), []);
});

test('known cases of the harvest: a set named after Morocco holds many pictures of Europe', () => {
  const read = placeReader(real() as Places);
  assert.equal(read(['Stone tools from Jebel Irhoud', 'Middle Stone Age artefacts']).cls, 'home');
  assert.equal(read(['Specialised bone tool in the Aterian Middle Stone Age of North Africa 90,000 year-old Dar es-Soltan', 'Aterian artefacts']).cls, 'home');
  assert.equal(read(['Venus of Tan-Tan', 'Paleolithic sculpture']).cls, 'home');
  assert.equal(read(['Bell Beakers from England', 'Bellbeaker culture']).cls, 'elsewhere');
  assert.equal(read(['British barrows (Page 241) BHL18753384', 'Bellbeaker culture']).cls, 'elsewhere');
  assert.equal(read(['Silbury 1', 'Bellbeaker culture']).cls, 'neither');
});
