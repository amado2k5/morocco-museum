// The rules that join the list of the census to the stored Wikidata and to OpenStreetMap (tools/ingest/lib/census.ts).
// The entities here are made for the tests; their ids are not ids of Wikidata.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  CENSUS_YEAR, foldArabic, foldLatin, joinUnit, km, nameAgrees, namesOf, nameWithin, olderCounts, osmUnits, populationIn,
  populations, readsAs, seatNames, sumProblems, type Unit,
} from '../tools/ingest/lib/census.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';

const count = (n: number, year: number) => ({ v: n, q: { P585: { t: `+${year}-00-00`, p: 9 } } });
const entity = (q: string, en: string, ar: string, more: Partial<WdEntity> & { counts?: [number, number][]; geo?: boolean } = {}): WdEntity => {
  const { counts, geo, ...rest } = more;
  return {
    q, en, ar, sl: {}, nsl: 1,
    c: { ...(counts ? { P1082: counts.map(([n, y]) => count(n, y)) } : {}), ...(geo ? { P625: [[34, -5]] } : {}) },
    ...rest,
  };
};
const unit = (code: string, fr: string, ar: string, population: number, more: Partial<Unit> = {}): Unit => ({
  code, kind: 'commune', fr, ar, moroccans: population, foreigners: 0, population, households: 1, parent: null, ...more,
});

test('a name in Latin letters is compared without accents, signs and capitals', () => {
  assert.equal(foldLatin('Fès'), 'fes');
  assert.equal(foldLatin('Aïn-Sebaâ'), 'ain sebaa');
  assert.equal(foldLatin("M'diq-Fnideq"), 'mdiq fnideq');
  // The article of French stands apart; the sign inside a name does not.
  assert.equal(foldLatin("Arrondissement d'Al Fida"), 'arrondissement d al fida');
  assert.equal(foldLatin('Sidi Yahya Ou Youssef'), 'sidi yahya ou youssef');
});

test('a name in Arabic letters is compared without vowel signs, and with one alif, one ya and one kaf', () => {
  assert.equal(foldArabic('إقليم'), foldArabic('اقليم'));
  assert.equal(foldArabic('مَدِينَة'), foldArabic('مدينه'));
  assert.equal(foldArabic('أكادير'), foldArabic('اڭادير'));
  assert.equal(foldArabic('مولاي يعقوب'), foldArabic('مولاى يعقوب'));
  assert.notEqual(foldArabic('الحصن'), foldArabic('الحسن'));
});

test('the word that says what a unit is does not count as a part of its name', () => {
  const tetouan = unit('1571', 'Tétouan', 'تطوان', 611928, { kind: 'province' });
  assert.ok(nameAgrees(tetouan, namesOf(entity('Q900001', 'Tétouan Province', 'إقليم تطوان'))));
  assert.ok(nameAgrees(tetouan, namesOf(entity('Q900002', 'Province de Tétouan', ''))));
  assert.ok(nameAgrees(unit('3231', 'Fès', 'فاس', 1, { kind: 'prefecture' }), namesOf(entity('Q900003', 'Fez Prefecture', 'عمالة فاس'))), 'the Arabic name agrees');
  assert.ok(nameAgrees(unit('61410111', 'Al-Fida', 'الفداء', 1, { kind: 'arrondissement' }), namesOf(entity('Q900004', "Arrondissement d'Al Fida", 'مقاطعة الفداء'))));
  assert.ok(!nameAgrees(tetouan, namesOf(entity('Q900005', 'Tangier', 'طنجة'))));
});

test('every name of an entity is a name: the labels, the other names and the official names', () => {
  const e = entity('Q900010', 'Zug', 'الزوك', { aen: ['Zoug'], l: { fr: 'Zoug (Maroc)' }, c: { P1448: [{ v: { mt: 'زوك', l: 'ar' } }] } });
  const names = namesOf(e);
  assert.ok(names.latin.has('zug') && names.latin.has('zoug'));
  assert.ok(names.arabic.has(foldArabic('زوك')));
  assert.ok(nameAgrees(unit('120660309', 'Zoug', 'الزوك', 592), names));
});

test('a name inside a longer name is a witness only as whole words, and only from four letters', () => {
  const khemis = { latin: new Set(['khemis sahel']), arabic: new Set([foldArabic('خميس الساحل')]) };
  assert.ok(nameWithin(unit('13311111', 'Sahel', 'الساحل', 18258), khemis));
  assert.ok(nameWithin(unit('15110107', 'Médina', 'المدينة', 343535), { latin: new Set(['tanger medina']), arabic: new Set() }));
  // "Ain" is in a hundred names.
  assert.ok(!nameWithin(unit('1', 'Ain', 'عين', 1), { latin: new Set(['ain bou ali']), arabic: new Set() }));
  // A part of a word is no word.
  assert.ok(!nameWithin(unit('1', 'Sale', 'سلا', 1), { latin: new Set(['salem']), arabic: new Set() }));
});

test('the French name stands as the reading of the Arabic name only when the consonants agree', () => {
  for (const [ar, fr] of [['تليليت', 'Talilit'], ['العرائش', 'Larache'], ['زاوية سيدي قاسم', 'Zaouiat Sidi Kacem'], ['غفساي', 'Rhafsai'],
    ['الصخور السوداء', 'Asoukhour Assawda'], ['أولاد سعيد الواد', 'Ouled Said Loued'], ['فاس', 'Fès'], ['طنجة-أصيلة', 'Tanger-Assilah'], ['العيون', 'Laâyoune']] as const) {
    assert.ok(readsAs(ar, fr), `${fr} reads ${ar}`);
  }
  // Another name of the place, or a translation, is no reading.
  for (const [ar, fr] of [['الدار البيضاء', 'Casablanca'], ['الشرق', 'Oriental'], ['مشور الدار البيضاء', 'Méchouar de Casablanca'], ['الصخور السوداء', 'Roches Noires']] as const) {
    assert.ok(!readsAs(ar, fr), `${fr} does not read ${ar}`);
  }
  assert.ok(!readsAs('', 'Fès') && !readsAs('فاس', ''));
});

test('a count is read with its year; an older count is kept only for a census year, and no round thousand', () => {
  const e = entity('Q900020', 'A Town', 'مدينة', { counts: [[3215935, 2024], [4370000, 2016], [3359818, 2014], [2500000, 1982], [946815, 2004], [500, 2012]] });
  assert.equal(populationIn(e, CENSUS_YEAR), 3215935);
  assert.equal(populationIn(e, 1994), undefined);
  assert.deepEqual(populations(e).map((p) => p.year), [2024, 2016, 2014, 2012, 2004, 1982]);
  // 2016 and 2012 are no census years; 1982 is one, and "2,500,000" is an estimate.
  assert.deepEqual(olderCounts(e), [{ year: 2014, n: 3359818 }, { year: 2004, n: 946815 }]);
  // A count without a year is no count of a year.
  assert.equal(populationIn({ ...e, c: { P1082: [{ v: 10 }] } }, CENSUS_YEAR), undefined);
});

test('an entity is joined by the name and the count, by the name, or by the count; never when two could be meant', () => {
  const u = unit('35910501', 'Ain Bou Ali', 'عين بوعلي', 9000);
  const both = entity('Q900030', 'Ain Bou Ali', 'عين بوعلي', { counts: [[9000, 2024]] });
  const named = entity('Q900031', 'Aïn Bou Ali', '', { counts: [[8000, 2024]] });
  const counted = entity('Q900032', 'Another Name', 'اسم آخر', { counts: [[9000, 2024]] });
  const stranger = entity('Q900033', 'Stranger', 'غريب', { counts: [[1, 2024]] });
  assert.deepEqual(joinUnit(u, [stranger, named, both, counted]), { q: 'Q900030', by: 'name and count' });
  assert.deepEqual(joinUnit(u, [stranger, named]), { q: 'Q900031', by: 'name' });
  assert.deepEqual(joinUnit(u, [stranger, counted]), { q: 'Q900032', by: 'count' });
  assert.deepEqual(joinUnit(u, [stranger]), { why: 'no entity in the unit above has the name or the count' });
  // Two entities with the name: the rank decides, when it can.
  const village = entity('Q900034', 'Ain Bou Ali', 'عين بوعلي');
  assert.deepEqual(joinUnit(u, [named, village]), { why: 'several entities have the name' });
  assert.deepEqual(joinUnit(u, [named, village], (e) => (e.q === 'Q900031' ? 2 : 0)), { q: 'Q900031', by: 'name' });
  assert.deepEqual(joinUnit(u, [counted, { ...counted, q: 'Q900035' }]), { why: 'several entities have the count' });
  // Two entities with the name and the count are one thing written two times: the one with more articles stays.
  assert.deepEqual(joinUnit(u, [both, { ...both, q: 'Q900036', nsl: 5 }]), { q: 'Q900036', by: 'name and count' });
});

test('the sums of the list are checked: regions give the whole list, provinces their region, communes their province', () => {
  const list = [
    { code: '1', kind: 'region', fr: 'North', parent: null, population: 30 },
    { code: '1001', kind: 'province', fr: 'A', parent: '1', population: 20 },
    { code: '1002', kind: 'prefecture', fr: 'B', parent: '1', population: 10 },
    { code: '100103', kind: 'cercle', fr: 'C', parent: '1001', population: 12 },
    { code: '10010301', kind: 'commune', fr: 'c1', parent: '100103', population: 12 },
    { code: '10010101', kind: 'commune', fr: 'c2', parent: '1001', population: 8 },
    { code: '1002010', kind: 'commune', fr: 'c3', parent: '1002', population: 10 },
    { code: '10020101', kind: 'arrondissement', fr: 'a1', parent: '1002010', population: 10 },
  ] as Parameters<typeof sumProblems>[0];
  assert.deepEqual(sumProblems(list, 30), []);
  assert.deepEqual(sumProblems(list, 31), ['the regions give 30; the census list gives 31']);
  const short = list.filter((u) => u.code !== '10010101');
  assert.deepEqual(sumProblems(short, 30), ['the units of A (1001) give 12; the list says 20']);
});

test('the distance on the ground is the distance of the great circle', () => {
  assert.ok(Math.abs(km([0, 0], [0, 1]) - 111.19) < 0.05);
  assert.ok(Math.abs(km([34, -5], [35, -5]) - 111.19) < 0.05);
  assert.equal(km([33.5, -7.6], [33.5, -7.6]), 0);
});

test('the names of a seat are read from the one line that carries three scripts', () => {
  const names = seatNames('Driouch ⴷⵔⵉⵡⴻⵛ الدريوش');
  assert.deepEqual([...names.latin], ['driouch']);
  assert.ok(names.arabic.has(foldArabic('الدريوش')));
  assert.ok(nameAgrees(unit('21670109', 'Driouch', 'الدريوش', 1), names));
  assert.ok(!nameAgrees(unit('21671709', 'Mtalssa', 'امطالسة', 1), names));
  assert.deepEqual(seatNames(''), { latin: new Set(), arabic: new Set() });
});

test('the units of OpenStreetMap are read by their code; a level that is no unit of the census is left out', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'osm-units-')), 'admin-units.jsonl');
  writeFileSync(file, [
    { code: '1510105', ref: '01.051.01.05.', relation: 11, level: '8', name: 'Imzouren إمزورن', fr: 'Imzouren', ar: 'إمزورن', wikidata: 'Q900040', population: '33852', population_date: '2014', seat: { node: 5, role: 'admin_centre', lat: 35.1, lon: -3.8, name: 'Imzouren' } },
    { code: '1510105', ref: '01.051.01.05', relation: 12, level: '6', fr: 'Cercle', ar: 'دائرة' },
    { code: '1510107', ref: '01.051.01.07.', relation: 13, level: '7', fr: 'A caidat' },
    { code: '1051', ref: '01.051.', relation: 14, level: '5', fr: "Province d'Al Hoceïma", ar: 'إقليم الحسيمة', wikidata: 'not an id', population: 'about 400000' },
  ].map((l) => JSON.stringify(l)).join('\n') + '\n');
  const units = osmUnits(file);
  assert.deepEqual(units.get('1510105')!.map((o) => [o.relation, o.kinds]), [[11, ['commune']], [12, ['cercle']]]);
  const commune = units.get('1510105')![0]!;
  assert.equal(commune.wikidata, 'Q900040');
  assert.deepEqual([commune.population, commune.populationYear], [33852, 2014]);
  assert.equal(commune.seat?.node, 5);
  assert.ok(nameAgrees(unit('1510105', 'Imzouren', 'امزورن', 1), commune.names));
  assert.equal(units.has('1510107'), false, 'a caidat is no unit of the list');
  const province = units.get('1051')![0]!;
  assert.deepEqual(province.kinds, ['province', 'prefecture']);
  assert.equal(province.wikidata, undefined);
  assert.equal(province.population, undefined);
  assert.ok(nameAgrees(unit('1051', 'Al Hoceima', 'الحسيمة', 1, { kind: 'province' }), province.names));
  assert.throws(() => osmUnits(join(tmpdir(), 'no-such-folder', 'admin-units.jsonl')), /osm_admin_export\.py/);
});
