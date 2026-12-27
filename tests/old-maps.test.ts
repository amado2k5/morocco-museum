import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { mapProblems, mapRecord, pageOf, type OldMap } from '../tools/ingest/maps.ts';
import { esaBase, mapBase, originals } from '../tools/media/lib/originals.ts';

const map = (over: Partial<OldMap> = {}): OldMap => ({ key: 'icgc:africa-1', slug: 'a-map', label: 'A map, 1800', year: 1800, p: 'year', lang: 'fr', desc: 'Map in French.', ...over });

test('the first sheet of a map gives its picture, and the Army Map Service its index', () => {
  assert.equal(mapBase('maps/icgc/africa-472/01-africa-472.jpg'), 'maps/icgc-africa-472');
  assert.equal(mapBase('maps/icgc/africa-601/02-africa-583.jpg'), undefined);
  assert.equal(mapBase('maps/pcl/historical/morocco_1830.jpg'), 'maps/pcl-morocco-1830');
  assert.equal(mapBase('maps/pcl/ams/morocco_200k/index_map.jpg'), 'maps/pcl-ams');
  assert.equal(mapBase('maps/pcl/ams/morocco_50k/x.jpg'), undefined);
  assert.equal(esaBase('images/esa/192076-marrakesh-morocco.jpg'), 'esa/192076');
  assert.equal(esaBase('images/esa/192076-marrakesh-morocco.json'), undefined);
  assert.deepEqual([...originals(['maps', 'esa'], ['images/esa/5-x.tif', 'maps/icgc/africa-9/01-africa-9.jpg'])].map((o) => o.base), ['maps/icgc-africa-9', 'esa/5']);
});

test('a map of 1930 or later shows no picture', () => {
  assert.deepEqual(mapProblems([map()]), []);
  assert.match(mapProblems([map({ year: 1930 })])[0]!, /shows no picture/);
  assert.deepEqual(mapProblems([map({ year: 1930, picture: false })]), []);
  assert.match(mapProblems([map({ year: undefined })])[0]!, /precision/);
  assert.match(mapProblems([map(), map({ slug: 'other' })])[0]!, /stands twice/);
  assert.match(mapProblems([map({ place: 'land/rif' })])[0]!, /is no place/);
});

test('a map is about a place only when the list names one', () => {
  assert.equal(mapRecord(map(), undefined, 'pd', undefined).rel, undefined);
  assert.deepEqual(mapRecord(map({ place: 'place/larache' }), undefined, 'pd', undefined).rel, [['about', 'place/larache', { s: 0 }]]);
  assert.equal(pageOf('icgc:africa-472'), 'https://cartotecadigital.icgc.cat/digital/collection/africa/id/472');
  assert.equal(pageOf('pcl:morocco_1830'), 'https://maps.lib.utexas.edu/maps/historical/morocco_1830.jpg');
});

test('the list of old maps has no fault', () => {
  assert.deepEqual(mapProblems(JSON.parse(readFileSync(join(ROOT, 'schema', 'old-maps.json'), 'utf8')).maps), []);
});
