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
  assert.match(html, /Rural commune of Morocco(&#39;|'|’)s administrative division of 2015, in the cercle of Ain Bni Mathar, Jerada Province\./);
  assert.match(html, /<dt>Population<\/dt><dd>10,887 \(2024\)<sup[^>]*><a [^>]*href="#src-1"[^>]*>/);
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

test('a unit on both sides of the parallel carries the standing note, and the note names the part', wait, () => {
  const note = (id: string): string => /<aside class="notice territory".*?<\/aside>/s.exec(page(id))?.[0] ?? '';
  const part = (id: string): string => (/<p class="territory-part">.*?<\/p>/s.exec(note(id))?.[0] ?? '').replace(/<[^>]+>/g, '');
  // The line says by which rule the note stands here, and claims nothing more.
  const RULE = 'This note stands on the page of every place south of the parallel of 27°40′ north.';
  const REST = 'The other part lies north of the parallel.';
  // The point of the province lies north of the parallel, and one commune of seven lies south of it.
  assert.equal(part('place/assa-zag-province'), `${RULE} A part of Assa-Zag Province lies there: Mahbes. ${REST}`);
  assert.match(note('place/assa-zag-province'), /<a href="\/place\/mahbes\/">Mahbes<\/a>/);
  assert.equal(part('place/tarfaya-province'), `${RULE} A part of Tarfaya Province lies there: Daoura and El Hagounia. ${REST}`);
  // The region above such a province: the note names the province, and says that it is a part of it.
  assert.equal(part('place/guelmim-oued-noun'), `${RULE} A part of Guelmim-Oued Noun lies there: a part of Assa-Zag Province. ${REST}`);
  assert.match(part('place/laayoune-sakia-el-hamra'), / A part of Laâyoune-Sakia El Hamra lies there: Boujdour Province, Es Semara Province, Laâyoune Province and a part of Tarfaya Province\. /);
  // A unit that lies in the territory as a whole has the note with no such line; a unit north of it has no note.
  for (const id of ['place/mahbes', 'place/daoura', 'place/dakhla-oued-ed-dahab', 'place/la-guera']) {
    assert.match(note(id), /id="h-territory"/, id);
    assert.equal(part(id), '', id);
  }
  for (const id of ['place/zag', 'place/tarfaya', 'place/souss-massa', 'place/guelmim-province']) assert.equal(note(id), '', id);
});

test('each value of a row points to its own source, and a run of values with one source shares a marker', wait, () => {
  const fez = store!.byId.get('place/fez')!;
  const facts = [{ k: 'population', v: 30, at: '2024', s: 0 }, { k: 'population', v: 20, at: '2014', s: 1 }, { k: 'population', v: 10, at: '2004', s: 1 }, { k: 'population', v: 5, at: '1994', s: 0 }];
  const html = recordPage(store!, { ...fez, facts, src: fez.src.slice(0, 2) }).html;
  const row = /<dt>Population<\/dt><dd>(.*?)<\/dd>/s.exec(html)![1]!;
  // The number of the source in the list of the page stands in the address of each marker.
  const read = row.replace(/<sup.*?href="#src-(\d+)".*?<\/sup>/gs, '[$1]').replace(/<[^>]+>/g, '');
  const number = (id: string) => new RegExp(`<li id="src-(\\d+)"><a href="/${id}/"`).exec(html)![1]!;
  const census = number('source/hcp-census-2024'), wikidata = number('source/wikidata');
  assert.notEqual(census, wikidata);
  assert.equal(read, `30 (2024)[${census}]; 20 (2014); 10 (2004)[${wikidata}]; 5 (1994)[${census}]`);
});
