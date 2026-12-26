// The check of the line under the name of a record (target T7).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bare, ledeProblems } from '../tools/check/ledes.ts';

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
