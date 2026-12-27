// The objects of seven holders (tools/ingest/objects/, work order 10): the tie, the maker, the kind and the date, on real rows cut to the
// fields that the rules read; then the records themselves.
import assert from 'node:assert/strict';
import { originals } from '../tools/media/lib/originals.ts';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { liveLines } from '../tools/ingest/lib/manifest.ts';
import { notesOn, objectTie, showsNone, TieNames, type ObjectTies } from '../tools/ingest/lib/ties.ts';
import * as aic from '../tools/ingest/objects/aic.ts';
import * as cleveland from '../tools/ingest/objects/cleveland.ts';
import { makersClause, partYear } from '../tools/ingest/objects/lib.ts';
import * as mia from '../tools/ingest/objects/mia.ts';
import * as nga from '../tools/ingest/objects/nga.ts';
import * as princeton from '../tools/ingest/objects/princeton.ts';
import { decide, kindName, setApart, type Item } from '../tools/ingest/objects/tied.ts';

const names = new TieNames([...allRecords(['place', 'land', 'state', 'person'])]);
const tie = (i: Item) => objectTie(i.fields, names);
const made = (i: Item) => i.make(tie(i)!);
const HOLDERS = ['aic', 'cleveland', 'mia', 'princeton', 'nga', 'berlin', 'walters'];
const objects = [...allRecords(['object'])];
const of = (h: string) => objects.filter((r) => r.ext?.[h]);

test('Chicago: the line of the artist has the town and the doubt, and a people on it is no place', () => {
  assert.deepEqual(aic.placeOf({ place_of_origin: 'Morocco', artist_display: 'Morocco, Fès' }), { country: 'Morocco', city: 'Fès' });
  assert.deepEqual(aic.placeOf({ place_of_origin: 'Morocco', artist_display: 'Probably Morocco' }), { country: 'Probably Morocco' });
  const cape = aic.itemOf({ id: 180974, title: 'Akhnif (Man’s Cape)', place_of_origin: 'Morocco', artist_display: 'Ait Ouaouzguite Confederation\nSiroua Mountains, Morocco', artwork_type_title: 'Costume and Accessories' });
  assert.match(tie(cape)!.tie, /as Siroua Mountains, Morocco$/);
  assert.equal(made(cape).culture, 'Ait Ouaouzguite Confederation');
});

test('Cleveland: its culture is read part by part as a place, and an adjective stays a culture', () => {
  const lace = cleveland.itemOf({ id: 1, title: 'Border', type: 'Embroidery', culture: ['Africa, North Africa, Morocco, Fes, Moroccan embroiderer'], url: 'https://example.org' });
  assert.equal(tie(lace)?.edge?.id, 'place/fez');
  assert.equal(tie(cleveland.itemOf({ id: 2, title: 'Bowl', type: 'Ceramic', culture: ['Moroccan'], url: 'https://example.org' })), undefined);
  // A picture made in Spain is tied by its title alone.
  const mule = cleveland.itemOf({ id: 103228, title: 'Shoeing a Mule in Morocco', type: 'Print', culture: ['Spain, 19th century'], url: 'https://example.org' });
  assert.deepEqual([tie(mule)?.letter, tie(mule)?.edge], ['d', undefined]);
});

test('Minneapolis: a country, a town and a people in the field of the artist are no maker', () => {
  for (const artist of ['Morocco', 'Morocco (Fez)', 'Ait Jerrar Amazigh (Berber) artist', 'Unidentified Jewish', 'Moroccan', 'Mauritania']) assert.deepEqual(mia.peopleOf({ artist, role: 'Artist' }), [], artist);
  assert.deepEqual(mia.peopleOf({ artist: 'Editor and Publisher: Alfred Stieglitz' }), [{ name: 'Alfred Stieglitz', role: 'Editor and Publisher' }]);
  const towel = mia.itemOf({ id: 1, title: 'Towel', object_name: 'Towel', classification: 'Textiles', country: 'Morocco', nationality: 'Moroccan', artist: 'Morocco (Fez)', url: 'https://example.org' });
  assert.deepEqual(tie(towel)?.edge, { p: 'related_to', id: 'place/fez' });
  assert.match(made(towel).tie!, /writes "Morocco \(Fez\)" in the place of its maker$/);
  const pin = mia.itemOf({ id: 2, title: 'Pendant', object_name: 'Pendant', classification: 'Adornment/Jewelry (worn)', country: 'Morocco', artist: 'Ait Jerrar Amazigh (Berber) artist', markings: "'x/$1000', on tag", url: 'https://example.org' });
  assert.deepEqual(made(pin).moreFacts, [{ k: 'people of the maker', v: 'Ait Jerrar Amazigh (Berber)' }]);
});

test('Princeton: made and depicted are told apart, and "Morocco or Algeria" makes no edge', () => {
  const at = (code: string, country: string, city?: string) => tie(princeton.itemOf({ objectid: 1, displaytitle: 'A thing', classification: 'Metalwork', geography: [{ code, country, ...(city ? { city } : {}) }] }));
  assert.equal(at('Place made', 'Morocco', 'Fez')?.edge?.p, 'made_in');
  assert.equal(at('Place depicted', 'Morocco', 'Fez')?.edge?.p, 'depicts');
  assert.doesNotMatch(at('Place depicted', 'Morocco')!.tie, /\bfrom\b/i);
  const either = at('Place made', 'Morocco or Algeria');
  assert.deepEqual([either?.tie, either?.edge], ['Made in Morocco or Algeria', undefined]);
});

test('Washington: the title decides; an old spelling names the town; the years of a life are no date', () => {
  const row = (o: Partial<nga.Nga>) => nga.itemOf({ objectid: '1', accessionnum: '', title: '', displaydate: '', beginyear: '', endyear: '', medium: '', dimensions: '', inscription: '', provenancetext: '', attribution: '', creditline: '', classification: 'Print', subclassification: '', wikidataid: '', ...o }, [], []);
  assert.equal(tie(row({ title: 'A Street in Tangiers' }))?.edge?.id, 'place/tangier');
  assert.equal(tie(row({ title: 'Dead creature, Xauen, Morocco 1957.' }))?.edge?.id, 'place/chefchaouen');
  const undated = made(row({ title: 'Tánger (Seated Arabs)', beginyear: '1838', endyear: '1874' }));
  assert.deepEqual([undated.begin, undated.end], [undefined, undefined]);
  const joy = decide('nga', [{ ...row({ title: "M'ame Rabat-joie" }), sid: '114274' }], names, (k) => (k === 'nga:114274' ? 'a spoilsport' : undefined));
  assert.equal(joy.kept.length, 0);
  assert.ok(!of('nga').some((r) => r.ext?.nga === '114274'));
});

test('Berlin: a coin says who issued it and where it was struck, its label has the date once, and the mint is no place of the museum', () => {
  assert.equal(of('berlin').length, 8);
  for (const r of of('berlin')) {
    assert.match(String(r.tie), /ssued by Juba II; struck at Caesarea/, r.id);
    assert.equal(r.label.split(' CE').length <= 2 && !/(\d+\/\d+ CE), \1/.test(r.label), true, r.label);
    assert.ok(!(r.rel ?? []).some(([p, to]) => p === 'made_in' || /caesarea/.test(String(to))), r.id);
  }
});

test('a photographer and a workshop have their word in the sentence', () => {
  assert.equal(makersClause([{ name: 'Frederick B. Scheel', role: 'Photographer' }]), ' by Frederick B. Scheel');
  assert.equal(makersClause([{ name: 'Hadj Tahar', role: 'Workshop' }]), ' from the workshop Hadj Tahar');
  assert.equal(makersClause([{ name: 'Shop of A Weaver', role: 'Artist' }]), ' by the shop of A Weaver');
});

test('a textile panel is no door, a buckle under jewellery is no garment, and a cape is worn', () => {
  assert.equal(kindName('Door Panel', 'Textiles'), 'textile');
  assert.equal(kindName('Belt buckle and anklets', 'Adornment/Jewelry (worn), Metalwork'), 'jewellery');
  assert.equal(kindName('Cape (Handira)', 'Textiles'), 'clothing');
  assert.equal(kindName('Panel', 'Woodwork'), 'Panel');
});

test('the part of a century that the words name chooses the chapter, and the dates stay the century', () => {
  const century = { start: { y: 1901, p: 'century' as const }, end: { y: 2000, p: 'century' as const } };
  assert.equal(partYear('last half of 20th century', century), 1975);
  assert.equal(partYear('20th century', century), undefined);
  assert.equal(partYear('early 20th century', { start: { y: 1901, p: 'year' } }), undefined);
});

test('two things with one title stay apart by the date and then by the number of the holder, and a built label takes no second date', () => {
  const o = (accession: string, more = {}) => ({ sid: accession, url: '', title: 'Brooch with a Star', dateText: '1900', accession, ...more });
  assert.deepEqual(setApart([o('1'), o('2')]).map((x) => x.apart), [{ date: '1900', number: '1' }, { date: '1900', number: '2' }]);
  assert.deepEqual(setApart([o('1', { dated: true }), o('2', { dated: true })]).map((x) => x.apart), [{ number: '1' }, { number: '2' }]);
});

test('a name inside the longer name of a unit is not named a second time', () => {
  const two = new TieNames([{ id: 'place/fez', kind: 'city', label: 'Fez' }, { id: 'place/fez-region', kind: 'region', label: 'Fez Region' }]);
  assert.ok(two.in('Fez Region').length <= 1);
});

test('the notes and the works that show nothing of a place hold their titles and words to the source', () => {
  const f = { capital: [], culture: [], never: [], out: [], shows_none: [{ key: 'x:1', label: 'Untitled (Rabat)', why: 'stripes' }], notes: [{ key: 'x:2', label: 'Rug', k: 'people', v: 'A people', says: 'rugs of a people' }] } as ObjectTies;
  assert.equal(showsNone('x:1', 'Untitled (Rabat)', f), 'stripes');
  assert.throws(() => showsNone('x:1', 'Another', f), /expects the title/);
  assert.deepEqual(notesOn('x:2', 'Rug', 'the rugs of a people', f), [{ k: 'people', v: 'A people' }]);
  assert.throws(() => notesOn('x:2', 'Rug', 'nothing', f), /does not say/);
});

test('a withdrawn line and a file of a closed host give no object', () => {
  const raw = mkdtempSync(join(tmpdir(), 'holders-'));
  mkdirSync(join(raw, 'manifests'));
  const line = (n: number, more: object) => JSON.stringify({ source: 'mia', source_id: String(n), local_path: `museums/mia/metadata/${n}.json`, source_url: `https://search.artsmia.org/id/${n}`, license: 'CC0', license_class: 'cc0', sha256: 'a'.repeat(64), file_size_bytes: 10, timestamp_utc: '2026-12-01T00:00:00Z', ...more });
  writeFileSync(join(raw, 'manifests', 'harvest_manifest.jsonl'), [line(1, {}), line(2, { status: 'withdrawn' }), line(3, { source_url: 'https://numismatics.org/collection/3' })].join('\n') + '\n');
  assert.deepEqual([...liveLines(['museums/mia/metadata/'], raw).keys()], ['museums/mia/metadata/1.json']);
});

test('the pictures of Washington and Berlin have one base in the tool and in the probe', () => {
  const live = ['images/nga/722/f0fa330c-32d2-4c6f-bafc-90f1f0371ac9.jpg', 'images/berlin-muenzkabinett/18237794/18237794_vs.jpg', 'images/berlin-muenzkabinett/18237794/18237794.json'];
  assert.deepEqual([...originals(['nga', 'berlin'], live)].map((o) => o.base), ['nga/722-f0fa330c', 'berlin/18237794-vs']);
});

test('every object of the seven holders has its tie, its number, its holder and no picture yet', () => {
  for (const h of HOLDERS) {
    assert.ok(of(h).length > 0, h);
    for (const r of of(h)) {
      assert.ok(r.tie, r.id);
      assert.ok((r.rel ?? []).some(([p]) => p === 'held_by'), r.id);
      assert.ok((r.facts ?? []).some((f) => f.k === 'accession number'), r.id);
      assert.ok(!r.img?.length, r.id);
      if (/ or /.test(String(r.tie)) && !/gives its culture/.test(String(r.tie))) assert.ok(!(r.rel ?? []).some(([p]) => p === 'made_in'), r.id);
    }
  }
});
