// The page of a unit of the administrative list: what a visitor reads on it (target T2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { landsOfRegion, recordPage } from '../site/templates/record.ts';
import { waitForSource } from './lib/records.ts';

const wait = waitForSource('place', 'census-units');
const store = wait.skip ? undefined : load();
const page = (id: string): string => recordPage(store!, store!.byId.get(id)!).html;

test('every region lies in a land of the museum, so its page can lead to every chapter', wait, () => {
  const regions = (store!.byClass.get('place') ?? []).filter((r) => r.kind === 'region');
  assert.equal(regions.length, 12);
  for (const r of regions) assert.ok(landsOfRegion(store!, r).length >= 1, `${r.id} lies in no land`);
  // A region of today is wider than one land: Fès-Meknès holds the Rif, the Saïs and the Middle Atlas.
  const fes = store!.byId.get('place/fes-meknes')!;
  assert.deepEqual(landsOfRegion(store!, fes).map((l) => l.id), ['land/rif', 'land/fez-meknes-sais', 'land/middle-atlas']);
  assert.deepEqual(landsOfRegion(store!, store!.byId.get('place/fez')!), [], 'a city is no region');
});

test('the page of a region with records has a line for each of the 21 chapters, and names its lands', wait, () => {
  const html = page('place/fes-meknes');
  const block = /<section class="along".*?<\/section>/s.exec(html)?.[0];
  assert.ok(block, 'the block "This region through time"');
  assert.match(block, /<h2 id="h-through">This region through time<\/h2>/);
  assert.equal(block.match(/<li>/g)?.length, store!.chapters.length);
  assert.match(block, /This region lies in: “The Rif”, “Fez, Meknes and the Saïs”, “The Middle Atlas”\./);
  assert.match(block, /<a href="\/at\/fez-meknes-sais\/[a-z0-9-]+\/">Fez, Meknes and the Saïs<\/a>/);
});

test('the page of a commune shows its two names, the counts with the census as their source, and its codes', wait, () => {
  const html = page('place/bni-mathar');
  // The Arabic name of the list, with the French name of the list as its reading.
  assert.match(html, /<p class="plate">.*بني مطهر.*<span class="lg" lang="ar-Latn">Bni Mathar<\/span>/s);
  assert.match(html, /Rural commune in the cercle of Ain Bni Mathar, Jerada Province\./);
  assert.match(html, /<dt>Population<\/dt><dd>10,887 \(2024\); 8,870 \(2014\)/);
  assert.match(html, /<dt>Households<\/dt><dd>2,223 \(2024\)/);
  assert.match(html, /<li>Geographic code of the census: 22750501<\/li>/);
  assert.match(html, /<li>OpenStreetMap: <a href="https:\/\/www\.openstreetmap\.org\/relation\/4772795" rel="external">relation\/4772795<\/a><\/li>/);
  // The first source of the page is the list of the census.
  assert.match(html, /<li id="src-1"><a href="\/source\/hcp-census-2024\/">Census of Morocco, 2024: the legal population<\/a>, <span class="loc">geographic code 22750501<\/span>/);
  // Its seat lies in the town beside it, and the page says so.
  assert.match(html, /Seat.*<a href="\/place\/ain-bni-mathar\/">Ain Bni Mathar<\/a>/s);
});

test('the name plate of Casablanca does not show "Casablanca" as the reading of its Arabic name', wait, () => {
  const plate = /<p class="plate">.*?<\/p>/s.exec(page('place/casablanca'))?.[0];
  assert.ok(plate);
  assert.match(plate, /الدار البيضاء/);
  assert.doesNotMatch(plate, /lang="ar-Latn"/);
});

test('a commune of the south carries the note on the territory, and the count that the census did not collect says so', wait, () => {
  const html = page('place/la-guera');
  assert.match(html, /The status of Western Sahara is disputed\./);
  assert.match(html, /a unit of Morocco’s administrative division/);
  assert.match(html, /The census of 2024 marks this count with a star: the figures were collected from the local administration\./);
  assert.doesNotMatch(html, /Town in/);
});
