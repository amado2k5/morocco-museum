// The wall of people in the hall of the people.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../site/lib/store.ts';
import { peopleToStartWith } from '../site/lib/guides.ts';
import { faces, hasThumb } from '../site/templates/parts.ts';

const store = load();
const list = peopleToStartWith(store);

test('every person of the wall has a tile with a picture or a name in Arabic letters', () => {
  const html = String(faces(store, list));
  assert.equal(html.split('<span class="face">').length - 1, list.length);
  const pictures = list.filter((r) => hasThumb(store, r)).length;
  assert.equal(html.split('<img class="thumb"').length - 1, pictures);
  assert.equal(html.split('lang="ar"').length - 1, list.length - pictures, 'a tile without a picture needs a name in Arabic');
  // The wall is worth its place when it shows faces: with people in the museum, at least twenty have a picture.
  if (list.length) assert.ok(pictures >= 20, `only ${pictures} of ${list.length} have a picture`);
});

test('the wall shows nobody whom the museum never shows', () => {
  for (const r of list) assert.ok(!r.flags?.includes('no-depiction'), r.id);
});
