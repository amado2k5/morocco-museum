// The rules of the places tool (tools/ingest/lib/unit-rules.ts), on cases that are written here. The names and the
// numbers of the cases come from the fresh review of Set 4 where a case has one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Unit } from '../tools/ingest/lib/census.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';
import { communeKind, communePoint, communesWithDouars, giveUpTifinagh, isRural, lowerKind, pointOf, sameUnit, tifinaghForms, tifinaghOf, unitLabel, unitLine, urbanSumProblems, widePoint, type Point } from '../tools/ingest/lib/unit-rules.ts';

const unit = (code: string, kind: Unit['kind'], parent: string | null, population: number, more: Partial<Unit> = {}): Unit =>
  ({ code, kind, fr: code, ar: 'اسم', moroccans: population, foreigners: 0, population, households: 1, parent, ...more });

test('a commune in no cercle is rural when the census lists a douar of it, and urban when it lists none', () => {
  const kinds: Record<string, Unit['kind']> = { p: 'prefecture', c: 'cercle' };
  const kindOf = (code: string) => kinds[code];
  const douars = communesWithDouars([{ commune: 'tassoultante' }, { commune: 'tassoultante' }]);
  assert.equal(isRural({ code: 'tassoultante', parent: 'p' }, kindOf, douars), true);
  assert.equal(isRural({ code: 'town', parent: 'p' }, kindOf, douars), false);
  // Mijik: in a cercle, with no douar in the list, and rural in the sums of the list.
  assert.equal(isRural({ code: 'mijik', parent: 'c' }, kindOf, douars), true);
});

test('only an urban commune is a city or a town', () => {
  assert.equal(communeKind({ population: 106_013 }, true), 'commune');
  assert.equal(communeKind({ population: 50_000 }, false), 'city');
  assert.equal(communeKind({ population: 49_999 }, false), 'town');
  assert.equal(communeKind({ population: 40_000, divided: true }, false), 'city');
  assert.equal(communeKind({ population: 3_127, note: 'local-administration' }, false), 'commune');
});

test('the urban people that the list states prove the reading of urban and rural', () => {
  const units = [
    unit('1', 'province', null, 130, { population_urban: 70 }),
    unit('101', 'commune', '1', 50), unit('102', 'commune', '1', 80), unit('1021', 'centre', '102', 20),
  ];
  assert.deepEqual(urbanSumProblems(units, new Set(['102'])), []);
  // By the code alone the second commune is urban too, and the sum breaks.
  assert.deepEqual(urbanSumProblems(units, new Set()), ['the urban communes and the urban centres of 1 (1) give 150 people; the list says 70']);
});

const entity = (l: Record<string, string>, c: Record<string, unknown[]>): WdEntity => ({ q: 'Q1', l, sl: {}, nsl: 0, c });

test('the Tifinagh forms of an entity keep the tag of the source, and only zgh and tzm are taken', () => {
  const e = entity({ zgh: 'ⴰⴳⵍⵓ' }, { P1705: [{ mt: 'أكلو', l: 'ar' }, { mt: 'ⵜⵏⵉⵏ  ⴰⴳⵍⵓ', l: 'tzm' }, { mt: 'ⴰⴳⵍⵓⵓ', l: 'rif' }], P1448: [{ mt: 'ⴰⴳⵍⵓ ⵣ', l: 'zgh' }] });
  assert.deepEqual(tifinaghForms(e), [
    { t: 'ⴰⴳⵍⵓ', lang: 'zgh', from: 'label' }, { t: 'ⴰⴳⵍⵓ ⵣ', lang: 'zgh', from: 'statement' }, { t: 'ⵜⵏⵉⵏ ⴰⴳⵍⵓ', lang: 'tzm', from: 'statement' },
  ]);
});

test('a Tifinagh form stands only when it agrees with a name of the place; the next form of the source is tried', () => {
  const form = (t: string, lang: 'zgh' | 'tzm' = 'tzm') => ({ t, lang, from: 'statement' as const });
  // Oued Zem on Ain Kaicher.
  assert.deepEqual(tifinaghOf([form('ⵡⴰⴷ ⵣⴰⵎ')], ['عين قيشر', 'Ain Kaicher']), { why: 'another name' });
  assert.deepEqual(tifinaghOf([form('ⵜⴰⵎⵏⴱⴰⴹⵜ ⵏ ⴰⵏⴼⴰ')], ['أنفا', 'Anfa']), { why: 'unit word' });
  assert.deepEqual(tifinaghOf([form('ⵎⵓⴳⴰⴷⵓⵔ', 'zgh')], ['الصويرة', 'Essaouira'], 'ⵎⵓⴳⴰⴷⵓⵔ'), { name: form('ⵎⵓⴳⴰⴷⵓⵔ', 'zgh') });
  // The label leaves the day of the market out; the native name has it.
  assert.deepEqual(tifinaghOf([form('ⴳⵣⵓⵍⴰ', 'zgh'), form('ⵙⴻⴱⵜ ⴳⵣⵓⵍⴰ')], ['سبت كزولة', 'Sebt Gzoula']), { name: form('ⵙⴻⴱⵜ ⴳⵣⵓⵍⴰ') });
  assert.deepEqual(tifinaghOf([], ['أنفا']), { why: undefined });
});

test('of two places with one Tifinagh form, the one whose Arabic name it reads letter for letter keeps it', () => {
  const at = (id: string, ar: string, tifinagh: string) => ({ id, ar, tifinagh, label: id });
  assert.deepEqual(giveUpTifinagh([at('ayad', 'أولاد عياد', 'ⵡⵍⴰⴷ ⵄⵢⵢⴰⴷ'), at('ayyad', 'أولاد عياد', 'ⵡⵍⴰⴷ ⵄⵢⵢⴰⴷ'), at('daoud', 'أولاد داود', 'ⵡⵍⴰⴷ ⵄⵢⵢⴰⴷ')]), ['daoud']);
  assert.deepEqual(giveUpTifinagh([at('aguelmous', 'أكلموس', 'ⴰⴳⵍⵎⵓⵙ'), at('sijilmasa', 'سجلماسة', 'ⴰⴳⵍⵎⵓⵙ')]), ['sijilmasa']);
  // Neither reads it: both give it up.
  assert.deepEqual(giveUpTifinagh([at('a', 'بني درار', 'ⵣⵎⴰⵎⵔⴰ'), at('b', 'بني وكيل', 'ⵣⵎⴰⵎⵔⴰ')]), ['a', 'b']);
});

test('the label of a unit is the English label of its entity only when it is the name of the unit', () => {
  const label = (en: string | undefined, fr: string, ar: string, hand?: string) => unitLabel(en, { fr, ar }, hand).label;
  assert.equal(label('Tangier', 'Bni Chiker', 'بني شيكر'), 'Bni Chiker');
  assert.equal(label('Ajdir Province de Taza', 'Aknoul', 'أكنول'), 'Aknoul');
  assert.equal(label('Imlil, Tadla-Azilal', 'Imlil', 'امليل'), 'Imlil');
  assert.equal(label('Sidi Ghanem, Chichaoua Province', 'Sidi Ghanem', 'سيدي غانم'), 'Sidi Ghanem');
  assert.equal(label('Al-Gharbiyyah Commune', 'Lgharbia', 'الغربية'), 'Al-Gharbiyyah');
  assert.equal(label('Médiouna Casablanca', 'Mediouna', 'مديونة'), 'Mediouna');
  assert.equal(label('Fez', 'Fès', 'فاس'), 'Fez');
  assert.equal(label('Tazarine (Taza)', 'Tazarine', 'تزارين'), 'Tazarine');
  assert.equal(label(undefined, 'Mijik', 'ميجك'), 'Mijik');
  assert.equal(label('Ras Kebdana', 'Ras-El-Ma', 'رأس الماء', 'Ras Kebdana'), 'Ras Kebdana');
});

test('the line of every unit names the owner and the year of the division', () => {
  assert.equal(unitLine.region(), "Region of Morocco's administrative division of 2015.");
  assert.equal(unitLine.province('prefecture', 'Marrakesh-Safi'), "Prefecture of Morocco's administrative division of 2015, in the region of Marrakesh-Safi.");
  assert.equal(unitLine.commune('city', 'Laâyoune Province', false), "City and commune of Morocco's administrative division of 2015, in Laâyoune Province.");
  assert.equal(unitLine.commune('commune', 'Es Semara Province', true, 'Es-Semara'), "Rural commune of Morocco's administrative division of 2015, in the cercle of Es-Semara, Es Semara Province.");
  assert.equal(unitLine.commune('commune', 'Marrakesh Prefecture', true), "Rural commune of Morocco's administrative division of 2015, in Marrakesh Prefecture.");
  assert.equal(unitLine.commune('commune', 'Aousserd Province', false), "Commune of Morocco's administrative division of 2015, in Aousserd Province.");
  assert.equal(unitLine.arrondissement('Fez'), "Arrondissement of Morocco's administrative division of 2015, in the city of Fez.");
  assert.equal(unitLine.lower('settlement', 'the commune of Talilit'), 'Settlement in the commune of Talilit.');
  assert.equal(unitLine.lower('settlement', 'the commune of Dcheira', 'Laâyoune Province'), "Settlement in Laâyoune Province of Morocco's administrative division of 2015.");
  assert.equal(unitLine.lower('quarter', undefined), 'Quarter.');
});

test('the point of a commune: the nearest of its entity, or its seat', () => {
  const seat: Point = [33.6, -7.3], near: Point = [33.6027, -7.3], far: Point = [33.6746, -7.3], wrong: Point = [36, -3];
  assert.deepEqual(pointOf([far, near], seat), near);
  assert.deepEqual(pointOf([far, near], undefined), far);
  assert.deepEqual(communePoint([far, near], seat, []), { at: 'entity', geo: near });
  assert.deepEqual(communePoint([wrong], seat, []), { at: 'seat', geo: seat, why: 'far' });
  assert.deepEqual(communePoint([], seat, []), { at: 'seat', geo: seat, why: 'no point' });
  // Within 10 km of its seat, and on the seat of the commune beside it.
  assert.deepEqual(communePoint([far], seat, [[33.6746, -7.301]]), { at: 'seat', geo: seat, why: 'another seat' });
  assert.deepEqual(communePoint([far], undefined, []), { at: 'entity', geo: far });
  assert.equal(communePoint([], undefined, []), undefined);
});

test('the point of a wide unit: that of its entity, unless every commune lies far from it', () => {
  const seat: Point = [22.55, -14.33], c: Point = [23.7, -15.9];
  assert.deepEqual(widePoint([[23.6, -15.8]], seat, [c]), { at: 'entity', geo: [23.6, -15.8] });
  assert.deepEqual(widePoint([[20.8331, -17.1]], seat, [c]), { at: 'seat', geo: seat, why: 'far' });
  assert.deepEqual(widePoint([[20.8331, -17.1]], undefined, [c]), { at: 'entity', geo: [20.8331, -17.1] });
});

test('a place is the unit beside it when each of its names agrees', () => {
  const anfa = { id: '1', names: ['Anfa', 'أنفا'], geo: [33.594, -7.657] as Point };
  assert.equal(sameUnit(['Anfa', 'أنفا'], [33.595, -7.656], [anfa]), anfa);
  assert.equal(sameUnit(['Anfa'], [33.61, -7.65], [anfa]), undefined);
  // Quarters of Anfa.
  assert.equal(sameUnit(['Anfa Supérieur', 'أنفا العليا'], [33.595, -7.656], [anfa]), undefined);
  assert.equal(sameUnit(["Val d'Anfa", 'ڨال أنفا'], [33.595, -7.656], [anfa]), undefined);
});

test('the kind of a place that is no unit passes over "city" and "town"', () => {
  assert.equal(lowerKind(['city', 'settlement']), 'settlement');
  assert.equal(lowerKind(['town']), 'settlement');
  assert.equal(lowerKind(['town', 'quarter']), 'quarter');
  assert.equal(lowerKind(['settlement', 'ancient-city']), 'ancient-city');
});
