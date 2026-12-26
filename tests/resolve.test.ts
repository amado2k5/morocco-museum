// The index of names (tools/ingest/lib/resolve.ts): a name in the words of a source finds one record, or none.
// The records of these tests are made up: their names, kinds and points stand for no real place and no real person.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NameIndex, normName, reignNames, resolveRuler, rulerNames, type Spellings } from '../tools/ingest/lib/resolve.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const rec = (id: string, kind: string, label: string, more: Partial<Rec> = {}): Rec =>
  ({ id, kind, label, src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...more });

const OFFICES = new Set(['topic/sultan-of-the-country']);
const records: Rec[] = [
  rec('monument/old-city', 'archaeological-site', 'Old City', { geo: [34.07, -5.55], names: [{ t: 'Oulili', lang: 'en', type: 'variant' }] }),
  rec('monument/house-of-the-columns', 'house', 'House of the Columns', { rel: [['part_of', 'monument/old-city']] }),
  rec('monument/mosaic-room', 'building', 'Mosaic Room', { rel: [['part_of', 'monument/house-of-the-columns']] }),
  rec('monument/river-airport', 'airport', 'River Airport', { names: [{ t: 'Riverton', lang: 'en' }] }),
  rec('place/riverton', 'town', 'Riverton (Riverside)', { ext: { enwiki: 'Riverton, Northland' } }),
  rec('place/the-ford', 'village', 'The Ford', { ext: { enwiki: 'Old Ford' } }),
  // The village and its ruins: two records of one name.
  rec('place/tell-rock', 'village', 'Tell Rock', { geo: [33.9, -5.5], ext: { pleiades: '1' } }),
  rec('monument/tell-rock', 'archaeological-site', 'Tell Rock', { geo: [33.9, -5.5] }),
  rec('place/douar-one', 'douar', 'Ait One'),
  rec('place/ancient-one', 'ancient-city', 'Ancient One'),
  rec('place/town-one', 'town', 'Town One/Second Name'),
  rec('monument/twin-a', 'tower', 'Twin Tower'),
  rec('monument/twin-b', 'tower', 'Twin Tower'),
  rec('monument/twin-c', 'tower', 'Lone Tower', { imp: 1, names: [{ t: 'Great Tower', lang: 'en' }] }),
  rec('monument/twin-d', 'tower', 'Second Tower', { imp: 2, names: [{ t: 'Great Tower', lang: 'en' }] }),
  rec('person/ahmad-i', 'person', 'Ahmad I', { desc: 'Sultan of the country' }),
  rec('person/ahmad-i-scribe', 'person', 'Ahmad I', { desc: 'A scribe' }),
  rec('person/yusuf-ii', 'person', 'Yusuf II', { rel: [['member_of', 'state/a-dynasty']] }),
  rec('person/idris-the-builder', 'person', 'Idris the Builder', { desc: 'emir' }),
  rec('person/wah', 'person', 'Wah', { desc: 'An estate manager' }),
  // Three of the house of a ruler, and one of them ruled.
  rec('person/lalla-queen', 'person', 'Lalla Amina', { desc: 'queen consort of the country', rel: [['member_of', 'state/a-dynasty']] }),
  rec('person/prince-son', 'person', 'Hassan', { desc: 'Eldest son of the sultan Ahmad I, and a judge' }),
  rec('person/prince-who-ruled', 'person', 'Zaydan', { desc: 'prince of the ruling house', rel: [['held_office', 'topic/sultan-of-the-country']] }),
  rec('state/a-dynasty', 'dynasty', 'A dynasty'),
  rec('object/a-coin', 'coin', 'Old City'),
];
const ix = NameIndex.fromRecords(records, OFFICES);

test('normName makes the spellings of one name equal', () => {
  assert.equal(normName('Djebel Toubkal'), normName('Jbel Toubkal'));
  assert.equal(normName('Jabal Toubkal'), normName('Jebel Toubkal'));
  assert.equal(normName('Oued Draa'), normName('Wadi Draa'));
  assert.equal(normName('Ksar el-Kebir'), normName('Qsar al Kebir'));
  assert.equal(normName('Sidi Cheikh'), normName('Sidi Shaykh'));
  assert.equal(normName('Moulay Idriss'), normName('Mulay Idriss'));
  assert.equal(normName('Aït  Ben-Haddou'), normName('ait ben haddou'));
  assert.equal(normName('The Ford'), normName('Ford'));
  assert.notEqual(normName('Tamesna'), normName('Tamuda'));
  assert.equal(normName(' - '), '');
});

test('one name finds one record: the label, the name without its brackets, each of two names, the title of the article', () => {
  assert.deepEqual(ix.one('Old City', ['place', 'monument']), { id: 'monument/old-city', why: 'ok' });
  assert.deepEqual(ix.one('Oulili', ['place', 'monument']), { id: 'monument/old-city', why: 'ok' });
  assert.equal(ix.one('Riverside', ['place']).id, undefined);
  assert.equal(ix.one('Riverton (Riverside)', ['place']).id, 'place/riverton');
  assert.equal(ix.one('Riverton, Northland', ['place']).id, 'place/riverton');
  assert.equal(ix.one('Second Name', ['place']).id, 'place/town-one');
  assert.equal(ix.one('Old Ford', ['place']).id, 'place/the-ford');
  assert.deepEqual(ix.one('Nowhere Hill', ['place', 'monument']), { why: 'none' });
  // A class that the index does not read has no entry.
  assert.deepEqual(ix.all('Old City', ['object']), []);
});

test('one name, several records: the label wins over another name, then the first class, then the importance', () => {
  // "Riverton" is the label of the town and only another name of the airport.
  assert.equal(ix.one('Riverton', ['monument', 'place']).id, 'place/riverton');
  assert.equal(ix.one('Riverton', ['monument']).id, 'monument/river-airport');
  assert.equal(ix.one('Tell Rock', ['place', 'monument']).id, 'place/tell-rock');
  assert.equal(ix.one('Tell Rock', ['monument', 'place']).id, 'monument/tell-rock');
  assert.equal(ix.one('Great Tower', ['monument']).id, 'monument/twin-c');
  assert.deepEqual(ix.one('Twin Tower', ['monument']), { why: 'ambiguous', ids: ['monument/twin-a', 'monument/twin-b'] });
  // A caller can leave records out: here every airport.
  assert.deepEqual(ix.one('Riverton', ['monument'], (h) => h.kind !== 'airport'), { why: 'none' });
});

test('how well a place is known, where a record lies, and what it is part of', () => {
  const tier = (name: string) => ix.all(name, ['place', 'monument']).map((e) => e.hit.tier);
  assert.deepEqual(tier('Ancient One'), [0]);
  assert.deepEqual(tier('Tell Rock'), [0, 0]);
  assert.deepEqual(tier('Riverton (Riverside)'), [1]);
  assert.deepEqual(tier('The Ford'), [1]);
  assert.deepEqual(tier('Ait One'), [2]);
  // A record with no point of its own lies where the record lies that it is part of.
  assert.deepEqual(ix.point('monument/mosaic-room'), [34.07, -5.55]);
  assert.equal(ix.point('place/riverton'), undefined);
  assert.equal(ix.within('monument/mosaic-room', 'monument/old-city'), true);
  assert.equal(ix.within('monument/old-city', 'monument/mosaic-room'), false);
  assert.deepEqual(ix.parentsOf('monument/mosaic-room'), ['monument/house-of-the-columns']);
  assert.equal(ix.kindOf('monument/river-airport'), 'airport');
});

test('a new record gives the answer on the next run with no change to the code', () => {
  assert.deepEqual(ix.one('New Site', ['place']), { why: 'none' });
  const later = NameIndex.fromRecords([...records, rec('place/new-site', 'ancient-place', 'New Site')], OFFICES);
  assert.equal(later.one('New Site', ['place']).id, 'place/new-site');
});

test('reign texts give the names of the rulers', () => {
  assert.deepEqual(reignNames('reign of Ahmad I'), { names: ['Ahmad I'], uncertain: false });
  assert.deepEqual(reignNames('Joint reign of Yusuf II and Ahmad I'), { names: ['Yusuf II', 'Ahmad I'], uncertain: false });
  assert.deepEqual(reignNames('reign of Sultan Ahmad I or later'), { names: ['Ahmad I'], uncertain: true });
  // A question mark is a hedge of the source.
  assert.deepEqual(reignNames('time of Yusuf II (?)'), { names: ['Yusuf II'], uncertain: true });
  assert.deepEqual(reignNames('probably reign of Yusuf II'), { names: ['Yusuf II'], uncertain: true });
  assert.deepEqual(reignNames(undefined), { names: [], uncertain: false });
});

test('a ruler is found under the spelling of the source, and only a person who ruled is taken', () => {
  const spellings: Spellings = { names: { 'Joseph II': ['Yusuf II'], 'Idris Builder': ['Idris the Builder', 'Idris I'] }, first: [[/^(?:Ahmed|Achmet)\b/i, 'Ahmad']] };
  assert.deepEqual(rulerNames('Joseph II', spellings), ['Yusuf II']);
  assert.deepEqual(rulerNames('Ahmed I', spellings), ['Ahmed I', 'Ahmad I']);
  assert.deepEqual(rulerNames('Ahmed I'), ['Ahmed I']);
  assert.equal(resolveRuler(ix, 'Joseph II', spellings).id, 'person/yusuf-ii');
  assert.equal(resolveRuler(ix, 'Joseph II').id, undefined);
  // Of two people of one name the one who ruled is taken.
  assert.equal(resolveRuler(ix, 'Achmet I', spellings).id, 'person/ahmad-i');
  assert.equal(resolveRuler(ix, 'Ahmad I').id, 'person/ahmad-i');
  assert.equal(resolveRuler(ix, 'Idris Builder', spellings).id, 'person/idris-the-builder');
  assert.equal(resolveRuler(ix, 'Wah').id, undefined);
  assert.equal(resolveRuler(ix, 'Nobody II').id, undefined);
  // The wife or the son of a ruler is not taken for one. A prince who held a listed office of rule is.
  assert.equal(resolveRuler(ix, 'Lalla Amina').id, undefined);
  assert.equal(resolveRuler(ix, 'Hassan').id, undefined);
  assert.equal(resolveRuler(ix, 'Zaydan').id, 'person/prince-who-ruled');
  // Without the list of offices the same prince is no ruler.
  assert.equal(resolveRuler(NameIndex.fromRecords(records, new Set()), 'Zaydan').id, undefined);
});
