// The check of target T2 (tools/check/places-complete.ts): it finds a unit that is missing, a unit under the wrong
// unit, a unit without a name or a position, and a count that does not come from the list.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byHand, landsOfProvinces, LIST_2024, listCount, placeNameProblems, placesCompleteProblems, type UnitRec } from '../tools/check/places-complete.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { waitForSource } from './lib/records.ts';

const CENSUS = { id: 'source/hcp-census-2024' };
const LIST = { year: '2024', regions: 1, provinces: 2, communes: 3, total: 30 };
const LANDS = new Map([['Q1', 'land/a'], ['Q2', 'land/a']]);
/** `urban`: the urban people that the list states for a province. A city and a town are urban communes, a commune is a rural one. */
const rec = (id: string, kind: string, code: string, n: number, up?: string, prov?: string, urban?: number): Rec => ({
  id, kind, label: id.slice(6), names: [{ t: 'اسم', lang: 'ar', s: 0 }], geo: [34, -5], ext: { hcp: code },
  facts: [{ k: 'population', v: n, at: '2024', s: 0 }, ...(urban !== undefined ? [{ k: 'urban population', v: urban, at: '2024', s: 0 }] : [])], ...(up ? { rel: [['located_in', up, { s: 0 }]] } : {}),
  x: { ...(prov ? { prov } : {}), ...(['city', 'town'].includes(kind) ? { commune: 'urban' } : kind === 'commune' ? { commune: 'rural' } : {}) }, src: [CENSUS], prov: { by: 'test', v: 1 },
});
const tree = (): Rec[] => [
  rec('place/north', 'region', '1', 30),
  rec('place/a-province', 'province', '1001', 20, 'place/north', 'Q1', 8),
  rec('place/b-prefecture', 'prefecture', '1002', 10, 'place/north', 'Q2', 10),
  rec('place/c1', 'commune', '10010301', 12, 'place/a-province', 'Q1'),
  rec('place/c2', 'town', '10010101', 8, 'place/a-province', 'Q1'),
  rec('place/c3', 'city', '1002010', 10, 'place/b-prefecture', 'Q2'),
  rec('place/a1', 'arrondissement', '10020101', 6, 'place/c3', 'Q2'),
  rec('place/a2', 'arrondissement', '10020103', 4, 'place/c3', 'Q2'),
  // A place that is no unit of the list is not looked at.
  { id: 'place/a-ksar', kind: 'ksar', label: 'A Ksar', src: [{ id: 'source/wikidata' }], prov: { by: 'test', v: 1 } },
];
const problems = (recs: UnitRec[]) => placesCompleteProblems(recs, LANDS, LIST).map((p) => `${p.id}: ${p.message}`);
const change = (id: string, to: (r: Rec) => Rec | undefined): Rec[] => tree().flatMap((r) => (r.id === id ? [to(r)].filter((x): x is Rec => !!x) : [r]));

test('a whole list passes', () => {
  assert.deepEqual(problems(tree()), []);
});

test('a commune that is missing breaks the count and the sum of its province', () => {
  assert.deepEqual(problems(change('place/c2', () => undefined)), [
    'place: 2 communes have a record; the list has 3',
    'place/a-province: the 1 communes of this province give 12 people; the list gives 20',
    'place/a-province: the urban communes and the urban centres of this province give 0 people; the list gives 8 urban people',
  ]);
});

test('a commune under the wrong province breaks two sums', () => {
  const moved = change('place/c2', (r) => ({ ...r, rel: [['located_in', 'place/b-prefecture', { s: 0 }]] }));
  assert.deepEqual(problems(moved), [
    'place/a-province: the 1 communes of this province give 12 people; the list gives 20',
    'place/b-prefecture: the 2 communes of this prefecture give 18 people; the list gives 10',
    'place/a-province: the urban communes and the urban centres of this province give 0 people; the list gives 8 urban people',
    'place/b-prefecture: the urban communes and the urban centres of this prefecture give 18 people; the list gives 10 urban people',
  ]);
});

test('a province that is missing is counted, and its communes have no unit above', () => {
  const found = problems(change('place/b-prefecture', () => undefined));
  assert.ok(found.includes('place: 1 provinces and prefectures have a record; the list has 2'));
  assert.ok(found.includes('place/c3: the unit above, place/b-prefecture, has no record'));
  assert.ok(found.includes('place/north: the 1 provinces and prefectures of this region give 20 people; the list gives 30'));
});

test('the regions give the sum of the whole list, and the arrondissements give their city', () => {
  assert.deepEqual(placesCompleteProblems(tree(), LANDS, { ...LIST, total: 31 }).map((p) => p.message), ['the regions give 30 people; the census list gives 31']);
  assert.deepEqual(problems(change('place/a2', () => undefined)), ['place/c3: the 1 arrondissements of this city give 6 people; the list gives 10']);
});

test('a unit needs both names, a position in the frame, a count of the list and a land', () => {
  assert.deepEqual(problems(change('place/c1', (r) => ({ ...r, names: [{ t: 'Nom', lang: 'fr', s: 0 }] }))), ['place/c1: the record has no name in Arabic letters']);
  assert.deepEqual(problems(change('place/c1', (r) => ({ ...r, label: 'اسم' }))), ['place/c1: the name "اسم" has no Latin letters']);
  assert.deepEqual(problems(change('place/c1', ({ geo: _geo, ...r }) => r)), ['place/c1: the record has no position']);
  assert.deepEqual(problems(change('place/c1', (r) => ({ ...r, geo: [48.85, 2.35] }))), ['place/c1: the position 48.85, 2.35 lies outside the frame of the maps']);
  assert.deepEqual(problems(change('place/c1', (r) => ({ ...r, x: { prov: 'Q9', commune: 'rural' } }))), ['place/c1: the record is in no land of schema/lands.json (its province is Q9), so its page has no line for the chapters']);
  const noCount = problems(change('place/c1', (r) => ({ ...r, facts: [{ k: 'population', v: 12, at: '2014', s: 0 }] })));
  assert.ok(noCount.includes('place/c1: the record has no count of 2024'));
});

test('a code stands on one record, and the count of the list names the list as its source', () => {
  assert.deepEqual(problems(change('place/c2', (r) => ({ ...r, ext: { hcp: '10010301' } }))), ['place/c2: the code 10010301 of the list also stands on place/c1']);
  const other = change('place/c1', (r) => ({ ...r, src: [{ id: 'source/wikidata' }] }));
  assert.deepEqual(problems(other), ['place/c1: the count of 2024 does not name the list of the census as its source']);
  assert.deepEqual(problems(change('place/c1', (r) => ({ ...r, kind: 'village' }))).slice(0, 1), ['place/c1: a record with a code of the list has the kind "village"; a unit is a region, a province, a prefecture, a commune (also as a town or a city) or an arrondissement']);
});

test('a place that is no unit is neither a city nor a town', () => {
  const low = (kind: string): Rec => ({ id: 'place/jrawa', kind, label: 'Jrawa', x: { prov: 'Q1' }, src: [{ id: 'source/wikidata' }], prov: { by: 'test', v: 1 } });
  assert.deepEqual(problems([...tree(), low('settlement')]), []);
  assert.deepEqual(problems([...tree(), low('city')]), ['place/jrawa: a place that is no unit of the list is called a city; the census decides that word']);
});

test('a unit shows one count of people: an older count beside it is a problem', () => {
  const older = change('place/c1', (r) => ({ ...r, facts: [...r.facts!, { k: 'population', v: 11, at: '2014', s: 1 }], src: [CENSUS, { id: 'source/wikidata' }] }));
  assert.deepEqual(problems(older), ['place/c1: the record has 2 counts "population"; a unit of the list shows one, that of 2024']);
});

test('the unit above is of the right kind: a commune in a province, an arrondissement in a city', () => {
  const found = problems(change('place/a1', (r) => ({ ...r, rel: [['located_in', 'place/b-prefecture', { s: 0 }]] })));
  assert.ok(found.includes('place/a1: the unit above is place/b-prefecture, a prefecture'));
  assert.ok(problems(change('place/north', (r) => ({ ...r, rel: [['located_in', 'place/c1', { s: 0 }]] }))).includes('place/north: a region lies in no other unit; the record says place/c1'));
});

// The records of the museum.
const places = [...allRecords(['place'])];
const units = places.filter((r) => r.ext?.hcp !== undefined);

test('the museum has every unit of the list of 2024, and the list adds up', waitForSource('place', 'census-units'), () => {
  assert.deepEqual(placesCompleteProblems(places, landsOfProvinces()), []);
  assert.equal(units.filter((r) => r.kind === 'region').length, LIST_2024.regions);
  assert.equal(units.filter((r) => r.kind === 'province' || r.kind === 'prefecture').length, LIST_2024.provinces);
  assert.equal(units.filter((r) => ['commune', 'town', 'city'].includes(r.kind)).length, LIST_2024.communes);
  assert.equal(units.filter((r) => r.kind === 'region').reduce((a, r) => a + listCount(r, '2024')!, 0), LIST_2024.total);
});

test('the Arabic name of a unit comes first, and a Latin form beside it is a reading of it', waitForSource('place', 'census-units'), () => {
  for (const r of units) assert.equal(r.names?.[0]?.lang, 'ar', r.id);
  // "Casablanca" is another name of the city; it is no reading of its Arabic name.
  const casablanca = units.find((r) => r.id === 'place/casablanca');
  assert.ok(casablanca, 'place/casablanca');
  assert.equal(casablanca.names![0]!.tr, undefined);
});

// A name in Tifinagh needs a second witness. The cases are those of the fresh review of Set 4.
const named = (id: string, ar: string, fr: string, tf: string, lang = 'tzm', q = 'Q0'): Rec => ({
  id, kind: 'commune', label: fr, names: [{ t: ar, lang: 'ar', tr: fr, s: 0 }, { t: tf, lang, s: 0 }], ext: { hcp: '1', wikidata: q }, src: [CENSUS], prov: { by: 'test', v: 1 },
});
const nameProblems = (...recs: Rec[]) => placeNameProblems(recs, { tifinagh: new Map([['Q216939', 'ⵎⵓⴳⴰⴷⵓⵔ']]), labels: new Map(), douars: new Map() }).map((p) => `${p.id}: ${p.message}`);

test('a Tifinagh name of another place is a problem', () => {
  assert.deepEqual(nameProblems(named('place/abadou', 'أبادو', 'Abadou', 'ⴰⴱⴰⴷⵓ')), []);
  assert.match(nameProblems(named('place/bni-oukil', 'بني وكيل', 'Bni Oukil', 'ⵙⵓⵇ ⵙⴱⵜ ⵡⵍⴰⴷ ⵏⵎⴰ'))[0]!, /agree with no name of the place/);
  // A true other name stands by hand.
  assert.deepEqual(nameProblems(named('place/essaouira', 'الصويرة', 'Essaouira', 'ⵎⵓⴳⴰⴷⵓⵔ', 'zgh', 'Q216939')), []);
  assert.equal(nameProblems(named('place/essaouira', 'الصويرة', 'Essaouira', 'ⵎⵓⴳⴰⴷⵓⵔ', 'zgh')).length, 1);
});

test('one Tifinagh name on two places with other Arabic names is a problem, though each agrees by itself', () => {
  const ayad = named('place/oulad-ayad', 'أولاد عياد', 'Ouled Ayad', 'ⵡⵍⴰⴷ ⵄⵢⵢⴰⴷ'), daoud = named('place/oulad-daoud', 'أولاد داود', 'Oulad Daoud', 'ⵡⵍⴰⴷ ⵄⵢⵢⴰⴷ');
  assert.deepEqual(nameProblems(daoud), []);
  assert.match(nameProblems(ayad, daoud)[0]!, /one Tifinagh name, .* place\/oulad-ayad .* place\/oulad-daoud/);
  // Two communes of one name are in order, with the article or without it.
  assert.deepEqual(nameProblems(named('place/a', 'العثامنة', 'Laatamna', 'ⵍⵄⵜⴰⵎⵏⴰ'), named('place/b', 'لعثامنة', 'Laatamna', 'ⵍⵄⵜⴰⵎⵏⴰ')), []);
});

test('a Tifinagh name begins with no word for a kind of unit, and says its language', () => {
  const p = named('place/x-province', 'خنيفرة', 'Khénifra', 'ⵜⴰⵎⵏⴱⴰⴹⵜ ⵏ ⵅⵏⵉⴼⵔⴰ');
  assert.ok(nameProblems(p).some((m) => /begins with a word for a kind of unit/.test(m)));
  assert.match(nameProblems(named('place/abadou', 'أبادو', 'Abadou', 'ⴰⴱⴰⴷⵓ', 'ber'))[0]!, /has the language "ber"/);
});

test('a label that is the name of another place, or carries a word for a unit, is a problem', () => {
  const commune = (label: string, ar: string, fr: string, q = 'Q0'): Rec => ({ ...named('place/x', ar, fr, 'ⴰ', 'zgh', q), label, names: [{ t: ar, lang: 'ar', tr: fr, s: 0 }] });
  assert.match(nameProblems(commune('Tangier', 'بني شيكر', 'Bni Chiker'))[0]!, /the label "Tangier" agrees with no name of the list/);
  assert.match(nameProblems(commune('Chbaika', 'بن خليل', 'Ben Khlil'))[0]!, /agrees with no name/);
  assert.match(nameProblems(commune('Al-Gharbiyyah Commune', 'الغربية', 'Lgharbia'))[0]!, /carries a word/);
  assert.match(nameProblems(commune('Imlil, Tadla-Azilal', 'امليل', 'Imlil'))[0]!, /carries a word/);
  assert.deepEqual(nameProblems(commune('Marrakech', 'مراكش', 'Marrakech')), []);
  const hand = { tifinagh: new Map(), labels: new Map([['Q1004716', 'Ras Kebdana']]), douars: new Map() };
  assert.deepEqual(placeNameProblems([commune('Ras Kebdana', 'رأس الماء', 'Ras-El-Ma', 'Q1004716')], hand), []);
  // The row allows one label, and no other.
  assert.equal(placeNameProblems([commune('Tangier', 'رأس الماء', 'Ras-El-Ma', 'Q1004716')], hand).length, 1);
});

test('the label of a village stands on the strict rule, or on what a reader judged of just that label and that name', () => {
  const village = (label: string, ar: string, q: string): Rec => ({ id: 'place/x', kind: 'douar', label, names: [{ t: ar, lang: 'ar', s: 0 }], ext: { hcp: '1234567890123', wikidata: q }, src: [CENSUS], prov: { by: 'test', v: 1 } });
  const hand = { tifinagh: new Map(), labels: new Map(), douars: new Map([['Q1', { label: 'Berhout', name: 'برغوت', same: true }], ['Q2', { label: 'Tachirt', name: 'تيزيرت', same: false }]]) };
  const n = (r: Rec): number => placeNameProblems([r], hand).length;
  assert.equal(n(village('Berhout', 'برغوت', 'Q1')), 0);
  // Without its row the pair fails; the row says nothing of another village, another label, another name or a commune.
  assert.equal(n(village('Berhout', 'برغوت', 'Q9')), 1);
  assert.equal(n(village('Tangier', 'برغوت', 'Q1')), 1);
  assert.equal(n(village('Berhout', 'مراكش', 'Q1')), 1);
  assert.equal(n({ ...village('Berhout', 'مراكش', 'Q1'), kind: 'commune' }), 1);
  // A pair that the reader called two names is a problem, also where the consonants agree.
  assert.equal(n(village('Tachirt', 'تيزيرت', 'Q2')), 1);
  assert.equal(n(village('Aghbal', 'أغبال', 'Q9')), 0);
});

test('every Tifinagh name of the museum agrees with the name of its place', waitForSource('place', 'census-units'), () => {
  assert.deepEqual(placeNameProblems(places, byHand()), []);
  // The names of other places that the review found.
  const wrong = ['ben-slimane-province', 'ait-hani', 'ain-kaicher', 'ait-ammar', 'bir-mezoui', 'bni-oukil', 'koudiat-bni-dghough', 'mers-el-kheir', 'sidi-azzouz', 'younane', 'oulad-daoud', 'sijilmasa',
    'dayat-aoua', 'casablanca-prefecture', 'znada', 'sfafaa', 'mrhassiyine', 'ermila'];
  for (const id of wrong) assert.ok(!places.find((r) => r.id === `place/${id}`)!.names?.some((n) => /[\u2d30-\u2d7f]/.test(n.t)), id);
  // The tag is the source's own.
  assert.equal(places.find((r) => r.id === 'place/oulad-ayad')!.names!.find((n) => /[\u2d30-\u2d7f]/.test(n.t))!.lang, 'tzm');
});

test('a rural commune that is called a town breaks the urban sum of its province, and so does an urban one that is called rural', () => {
  // The fault of the review: Tassoultante lies in no cercle, its people live in douars, and it was a "city".
  const town = problems(change('place/c1', (r) => ({ ...r, kind: 'town', x: { ...r.x, commune: 'urban' } })));
  assert.deepEqual(town, ['place/a-province: the urban communes and the urban centres of this province give 20 people; the list gives 8 urban people']);
  const rural = problems(change('place/c2', (r) => ({ ...r, kind: 'commune', x: { ...r.x, commune: 'rural' } })));
  assert.deepEqual(rural, ['place/a-province: the urban communes and the urban centres of this province give 0 people; the list gives 8 urban people']);
  // The word alone is a fault too: a town that says that it is rural.
  assert.ok(problems(change('place/c2', (r) => ({ ...r, x: { ...r.x, commune: 'rural' } }))).includes('place/c2: a rural commune is called a town; only an urban commune is a city or a town'));
});

test('the urban centre of a rural commune counts in the urban sum', () => {
  const recs = change('place/c1', (r) => ({ ...r, facts: [...r.facts!, { k: 'urban centre', v: 'Ras El Mae, 5 people', at: '2024', s: 0 }] }))
    .map((r) => (r.id === 'place/a-province' ? { ...r, facts: r.facts!.map((f) => (f.k === 'urban population' ? { ...f, v: 13 } : f)) } : r));
  assert.deepEqual(problems(recs), []);
});

// This test held the fault of the fresh review in place: it asked a town for `x.commune === 'urban'`, a value that the
// tool had written from the same wrong rule. The words of the record are now held against sums that the list states,
// and against communes that the review names.
test('the census decides what is a city, a town and a commune', waitForSource('place', 'census-units'), () => {
  const count = (r: Rec) => listCount(r, '2024')!;
  const divided = (r: Rec) => units.some((a) => a.kind === 'arrondissement' && a.rel?.[0]?.[1] === r.id);
  for (const r of units) {
    if (r.kind === 'city') assert.ok(count(r) >= 50_000 || divided(r), `${r.id} is a city of ${count(r)} people`);
    if (r.kind === 'town') assert.ok(count(r) < 50_000, `${r.id} is a town of ${count(r)} people`);
    if (r.kind === 'commune' && r.x?.commune === 'urban') assert.ok(r.facts!.some((f) => f.k === 'note'), `${r.id} is an urban commune that is not called a town`);
  }
  // The sum of the list for every province and prefecture, added up here and not by the check.
  const provinces = units.filter((r) => r.kind === 'province' || r.kind === 'prefecture');
  for (const p of provinces) {
    const own = units.filter((r) => r.x?.commune && r.rel?.[0]?.[1] === p.id);
    const centres = own.flatMap((r) => r.facts!.filter((f) => f.k === 'urban centre').map((f) => Number(String(f.v).match(/([\d,]+) people$/)![1]!.replace(/,/g, ''))));
    const sum = own.filter((r) => r.x!.commune === 'urban').reduce((a, r) => a + count(r), 0) + centres.reduce((a, n) => a + n, 0);
    assert.equal(sum, p.facts!.find((f) => f.k === 'urban population')!.v, p.id);
  }
  // The communes that the review names: they lie in no cercle, and most of their people live in douars.
  for (const code of ['73510113', '32710105', '104730107', '44410113', '35910103']) {
    const r = units.find((u) => u.ext!.hcp === code)!;
    assert.deepEqual([r.kind, r.x!.commune], ['commune', 'rural'], r.id);
  }
});

test('a commune whose seat lies in a town says so, and the town is a unit of the list', waitForSource('place', 'census-units'), () => {
  const seats = units.filter((r) => r.rel?.some((e) => e[0] === 'seat_at'));
  assert.ok(seats.length > 0);
  for (const r of seats) {
    const edge = r.rel!.find((e) => e[0] === 'seat_at')!;
    const host = units.find((u) => u.id === edge[1]);
    assert.ok(host && ['town', 'city', 'commune'].includes(host.kind), `${r.id} has its seat at ${edge[1]}`);
    assert.equal(r.src[(edge[2] as { s: number }).s]?.id, 'source/openstreetmap', `${r.id}: the source of the seat`);
  }
});

test('a count of people with no year is a problem, on a unit of the list and on any other place', () => {
  const village: Rec = { id: 'place/village', kind: 'village', label: 'village', facts: [{ k: 'population', v: 8843, s: 0 }, { k: 'elevation', v: 1740, s: 0 }], src: [CENSUS], prov: { by: 'test', v: 1 } };
  const found = placesCompleteProblems([...tree(), village], LANDS, LIST);
  assert.deepEqual(found.map((p) => `${p.id}: ${p.message}`), ['place/village: the count "population" (8843) has no year']);
  village.facts![0]!.at = '2014';
  assert.deepEqual(placesCompleteProblems([...tree(), village], LANDS, LIST), []);
});

