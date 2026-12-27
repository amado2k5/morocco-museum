// Tests of the first rule set of the Wikidata tool (tools/ingest/lib/wd-slice.ts): a state, its rulers, and the
// monuments of a land that belong to its time.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixesFile } from '../tools/ingest/lib/fixes.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { ruleFile } from '../tools/ingest/lib/rule.ts';
import { stateFile } from '../tools/ingest/lib/states.ts';
import type { DateV } from '../tools/ingest/lib/types.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';
import {
  chapterOfRuler, houseWord, inTheYears, joinOpenRules, lifeDates, lineOfMonument, lineOfRuler, lineOfState, namesOf, nearestAbove, numberDiffers,
  innermost, isEdition, keepEvent, keepGroup, keepWork, kindAbove, lineOfEvent, lineOfGroup, lineOfHouse, lineOfParty, lineOfWork, stateRulesOf, tieOfEvent, titlesOf, unnamedParties,
  ofTheTime, parentsOfToday, positionOf, ruleOver, rulerOf, rulesInLife, rulesOf, rulesProblems, slugsOf, tieOfRuler, yearsOfDate,
  type Rule, type SliceRules, type Years,
} from '../tools/ingest/lib/wd-slice.ts';
import { waitFor } from './lib/records.ts';

// The ids of these tests are invented: they have the shape of an id and name nothing.
const SULTAN = 'Q90000001', AMIR = 'Q90000002', ABOUT = 'Q90000003', VIZIER = 'Q90000004';
const STATE = 'Q90000010', SEAT = 'Q90000011', ELSEWHERE = 'Q90000012';
const RULES: SliceRules = {
  jurisdictions: [
    { id: 'state/a-sultanate', wikidata: STATE, label: 'A Sultanate' },
    { id: 'place/a-seat', wikidata: SEAT, label: 'A Seat', seat_of: 'state/a-sultanate' },
  ],
  generic_offices: ['sultan', 'Amir'],
  generic_office_ids: [{ wikidata: SULTAN, label: 'sultan' }, { wikidata: AMIR, label: 'Amir' }],
  ruler_of: ['state/a-sultanate'],
  about_dates: { qualifier: 'P1480', values: [{ wikidata: ABOUT, label: 'circa' }] },
};
const SPAN: Years = [1215, 1465];
const yearsOf = (state: string): Years | undefined => (state === 'state/a-sultanate' ? SPAN : undefined);
const time = (t: string, p = 9) => ({ t, p, j: 1 });
const entity = (c: WdEntity['c'], more: Partial<WdEntity> = {}): WdEntity => ({ q: 'Q90000100', en: 'A Ruler', sl: {}, nsl: 0, c, ...more });
const held = (office: string, q: Record<string, unknown>) => ({ v: office, q });
const y = (n: number, p: DateV['p'] = 'year'): DateV => ({ y: n, p });

test('a statement of a generic office that names the state, with its years, is a relation "ruler of" with those years', () => {
  const e = entity({ P39: [held(SULTAN, { P1001: STATE, P580: time('+1286-03-00', 10), P582: time('+1307-05-13', 11), P1365: 'Q90000101', P1366: 'Q90000102' })] });
  const rules = rulesOf(e, RULES, yearsOf);
  assert.equal(rules.length, 1);
  assert.deepEqual(rulerOf(rules[0]!), ['ruler_of', 'state/a-sultanate', { s: 0, from: 1286, to: 1307 }]);
  assert.equal(rules[0]!.replaces, 'Q90000101');
  assert.equal(rules[0]!.replacedBy, 'Q90000102');
  // A noble title (P97) is read like a position, and a date that the source marks as approximate says so.
  const amir = entity({ P97: [held(AMIR, { P1001: STATE, P580: time('+1244-00-00'), P1480: ABOUT })] });
  assert.deepEqual(rulesOf(amir, RULES, yearsOf).map(rulerOf), [['ruler_of', 'state/a-sultanate', { s: 0, from: 1244, circa: true }]]);
});

test('an office that is not listed, a statement with no jurisdiction, and a jurisdiction that is not listed are no rule', () => {
  const st = { from: 1300, to: 1310 };
  assert.equal(ruleOver({ office: VIZIER, of: STATE, ...st }, RULES, yearsOf), undefined);
  assert.equal(ruleOver({ office: SULTAN, ...st }, RULES, yearsOf), undefined);
  assert.equal(ruleOver({ office: SULTAN, of: ELSEWHERE, ...st }, RULES, yearsOf), undefined);
  assert.equal(ruleOver({ office: SULTAN, of: STATE }, RULES, yearsOf), 'state/a-sultanate');
  assert.deepEqual(rulesOf(entity({ P39: [SULTAN, held(VIZIER, { P1001: STATE })] }), RULES, yearsOf), []);
});

test('a statement over the seat of the state is rule over the state only inside the years of the state', () => {
  const at = (from?: number, to?: number) => ruleOver({ office: SULTAN, of: SEAT, ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) }, RULES, yearsOf);
  assert.equal(at(1374, 1384), 'state/a-sultanate');
  assert.equal(at(1215, 1465), 'state/a-sultanate');
  assert.equal(at(1400), 'state/a-sultanate');
  // After the state, before it, across its last year, and with no year: the town was the seat of other states too.
  assert.equal(at(1472, 1504), undefined);
  assert.equal(at(808, 828), undefined);
  assert.equal(at(1460, 1470), undefined);
  assert.equal(at(), undefined);
  // A date to the decade is no year: it does not say that the statement lies inside.
  assert.equal(ruleOver({ office: SULTAN, of: SEAT, from: 1300, tod: { y: 1310, p: 'decade' } }, RULES, yearsOf), undefined);
  // A state with no years of its own allows no statement over its seat.
  assert.equal(ruleOver({ office: SULTAN, of: SEAT, from: 1300 }, RULES, () => undefined), undefined);
  const e = entity({ P39: [held(SULTAN, { P1001: SEAT, P580: time('+1472-00-00'), P582: time('+1504-00-00') })] });
  assert.deepEqual(rulesOf(e, RULES, yearsOf), []);
  const inside = entity({ P39: [held(SULTAN, { P1001: SEAT, P580: time('+1374-00-00'), P582: time('+1384-00-00') }), held(SULTAN, { P1001: STATE, P580: time('+1387-00-00'), P582: time('+1393-00-00') })] });
  assert.deepEqual(rulesOf(inside, RULES, yearsOf).map(rulerOf), [
    ['ruler_of', 'state/a-sultanate', { s: 0, from: 1374, to: 1384 }], ['ruler_of', 'state/a-sultanate', { s: 0, from: 1387, to: 1393 }]]);
});

test('a statement with no jurisdiction, or with the country alone, is rule over the state of the house, in the years of the state or close beside them', () => {
  const COUNTRY = 'Q90000020', rules = { ...RULES, country: COUNTRY };
  const at = (of: string | undefined, from: number | undefined, houses: string[]) => ruleOver({ office: SULTAN, ...(of ? { of } : {}), ...(from !== undefined ? { from } : {}) }, rules, yearsOf, houses);
  assert.equal(at(undefined, 1300, [STATE]), 'state/a-sultanate');
  assert.equal(at(COUNTRY, 1300, [STATE]), 'state/a-sultanate');
  // The first leaders of a house stand a few years before its state; a man of the house 200 years later does not rule it.
  assert.equal(at(undefined, 1195, [STATE]), 'state/a-sultanate');
  assert.equal(at(undefined, 1700, [STATE]), undefined);
  // No year, no house, or another house: nothing says which state.
  assert.equal(at(undefined, undefined, [STATE]), undefined);
  assert.equal(at(COUNTRY, 1300, []), undefined);
  assert.equal(at(undefined, 1300, [ELSEWHERE]), undefined);
  // A seat is no house.
  assert.equal(at(undefined, 1300, [SEAT]), undefined);
  assert.deepEqual(rulesOf(entity({ P39: [held(SULTAN, { P580: time('+1300-00-00') })], P53: [STATE] }), rules, yearsOf).map((r) => r.over), ['state/a-sultanate']);
});

test('a statement that names a state and lies wholly outside its years is no rule over it', () => {
  const at = (from: number, to: number) => ruleOver({ office: SULTAN, of: STATE, from, to }, RULES, yearsOf);
  assert.equal(at(1700, 1710), undefined);
  assert.equal(at(1000, 1010), undefined);
  assert.equal(at(1460, 1480), 'state/a-sultanate');
  assert.equal(at(1195, 1217), 'state/a-sultanate');
});

test('an office with a record of its own carries the ruler where no state of the list is named', () => {
  const OFFICE = 'Q90000030', rules = { ...RULES, offices: [{ id: 'topic/an-office', wikidata: OFFICE, label: 'Sultan of a Country' }] };
  const e = entity({ P39: [held(OFFICE, { P580: time('+1700-00-00'), P582: time('+1710-00-00') })] });
  assert.deepEqual(rulesOf(e, rules, yearsOf).map(rulerOf), [['held_office', 'topic/an-office', { s: 0, from: 1700, to: 1710 }]]);
  const w = { ...worded({ from: 1700, to: 1710 }), over: 'topic/an-office', stateLabel: 'Sultan of a Country', kindWord: '' };
  assert.equal(tieOfRuler([w]), 'Sultan of a Country, ruled 1700 to 1710.');
});

test('a statement inside another one of the same person over the same state says nothing more', () => {
  const rule = (r: Partial<Rule>): Rule => ({ office: SULTAN, over: 'state/a-sultanate', ...r });
  assert.deepEqual(joinOpenRules([rule({ from: 1303, to: 1327 }), rule({ from: 1308, to: 1327, office: AMIR })]).rules, [rule({ from: 1303, to: 1327 })]);
  assert.deepEqual(joinOpenRules([rule({ from: 1309, to: 1313 }), rule({ from: 1310 })]).rules, [rule({ from: 1309, to: 1313 })]);
  // Two rules that only touch, and a rule over another state, stay.
  assert.equal(joinOpenRules([rule({ from: 1303, to: 1310 }), rule({ from: 1308, to: 1327 })]).joined, 0);
  assert.equal(joinOpenRules([rule({ from: 1303, to: 1327 }), { ...rule({ from: 1308, to: 1310 }), over: 'state/b' }]).joined, 0);
});

test('a statement with no date beside one with a date, and a second statement of the same first year, are repeats', () => {
  const e = entity({ P39: [
    held(SULTAN, { P1001: STATE, P580: time('+1361-00-00'), P582: time('+1362-00-00') }),
    held(SULTAN, { P1001: STATE, P580: time('+1361-00-00'), P582: time('+1361-00-00') }),
    held(SULTAN, { P1001: STATE }),
    SULTAN,
  ] });
  assert.deepEqual(rulesOf(e, RULES, yearsOf).map(rulerOf), [['ruler_of', 'state/a-sultanate', { s: 0, from: 1361, to: 1362 }]]);
  // With no date at all, the statement stays: the person ruled, and the source does not say when.
  assert.deepEqual(rulesOf(entity({ P39: [held(SULTAN, { P1001: STATE })] }), RULES, yearsOf).map(rulerOf), [['ruler_of', 'state/a-sultanate', { s: 0 }]]);
  // An open rule and a later rule with both years are two statements, as the source has them.
  const two = entity({ P39: [held(SULTAN, { P1001: STATE, P580: time('+1269-00-00'), P582: time('+1286-00-00') }), held(SULTAN, { P1001: STATE, P580: time('+1259-00-00') })] });
  assert.equal(rulesOf(two, RULES, yearsOf).length, 2);
});

const worded = (r: Partial<Rule>, officeWord = 'sultan') => ({ office: SULTAN, over: 'state/a-sultanate', ...r, stateLabel: 'Marinid Sultanate', kindWord: 'sultanate', officeWord });

test('the line of a ruler and the line of the tie are built from the statements of rule', () => {
  assert.equal(tieOfRuler([worded({ from: 1286, to: 1307 })]), 'Marinid sultan, ruled 1286 to 1307.');
  assert.equal(tieOfRuler([worded({ from: 1244, to: 1258 }, 'Amir')]), 'Marinid amir, ruled 1244 to 1258.');
  assert.equal(tieOfRuler([worded({ from: 1386, to: 1386 })]), 'Marinid sultan, ruled in 1386.');
  assert.equal(tieOfRuler([worded({ from: 1362, to: 1366 }), worded({ from: 1358, to: 1358 })]), 'Marinid sultan, ruled in 1358 and 1362 to 1366.');
  assert.equal(tieOfRuler([worded({ from: 1269, to: 1286 }), worded({ from: 1259 })]), 'Marinid sultan, ruled from 1259 and from 1269 to 1286.');
  assert.equal(tieOfRuler([worded({ from: 1300, to: 1310, circa: true })]), 'Marinid sultan, ruled about 1300 to about 1310.');
  assert.equal(tieOfRuler([worded({})]), 'Marinid sultan.');
  assert.equal(tieOfRuler([]), '');
  assert.equal(lineOfRuler([worded({ from: 1286, to: 1307 })], 'A Father'), 'Marinid sultan from 1286 to 1307, after A Father.');
  assert.equal(lineOfRuler([worded({ from: 1374, to: 1384 }), worded({ from: 1387, to: 1393 })], 'A Father'), 'Marinid sultan from 1374 to 1384 and from 1387 to 1393.');
  assert.equal(lineOfRuler([worded({ to: 1307 })]), 'Marinid sultan until 1307.');
  // A state whose label does not end in the word of its kind is named whole.
  assert.equal(houseWord('Marinid Sultanate', 'sultanate'), 'Marinid');
  assert.equal(houseWord('Kingdom of Fez', 'kingdom'), undefined);
  assert.equal(tieOfRuler([{ ...worded({ from: 1500, to: 1510 }), stateLabel: 'Kingdom of Fez', kindWord: 'kingdom' }]), 'Sultan of the Kingdom of Fez, ruled 1500 to 1510.');
  // An office whose name holds the country keeps its capital, and a state without a kind word in its name takes no article.
  assert.equal(tieOfRuler([worded({ from: 1557, to: 1574 }, 'Sultan of Morocco')]), 'Marinid sultan of Morocco, ruled 1557 to 1574.');
  assert.equal(tieOfRuler([{ ...worded({ from: 1659, to: 1665 }, 'Sultan of Morocco'), stateLabel: "Zawiya Dila'iya", kindWord: 'state' }]), "Sultan of Morocco, of the Zawiya Dila'iya, ruled 1659 to 1665.");
  assert.equal(tieOfRuler([{ ...worded({}, 'King'), stateLabel: 'Barghawata', kindWord: 'confederation' }]), 'King of Barghawata.');
  assert.equal(tieOfRuler([{ ...worded({}, 'King'), stateLabel: 'Kingdom of Mauretania', kindWord: 'kingdom' }]), 'King of Mauretania.');
  assert.equal(lineOfState('kingdom', y(1956), undefined, []), 'Kingdom, from 1956.');
  // A seat with no years in the source is "a seat": the line does not say that it was the seat from the first year.
  assert.equal(lineOfState('sultanate', y(1215), y(1465), ['Fez']), 'Sultanate, 1215 to 1465; a seat of the state was Fez.');
  assert.equal(lineOfState('sultanate', y(1215), y(1465), ['Fez', 'Marrakesh']), 'Sultanate, 1215 to 1465; seats of the state were Fez and Marrakesh.');
  assert.equal(lineOfState('sultanate', y(1200, 'century'), y(1465), []), 'Sultanate.');
  assert.equal(lineOfState('kingdom', y(1956), undefined, ['Rabat'], true), 'Kingdom, from 1956; a seat of the state is Rabat.');
});

test('a birth and a death that contradict each other: the doubtful date is left out, and none is guessed', () => {
  // Two dates that the source knows to the year, the death before the birth: nobody knows which is wrong.
  const both = lifeDates(y(1350), y(1340));
  assert.equal(both.start, undefined);
  assert.equal(both.end, undefined);
  assert.match(both.left!, /both dates left out/);
  // A life of more than 130 years.
  assert.deepEqual(Object.keys(lifeDates(y(1200), y(1400))), ['left']);
  // "Born in the 13th century" is stored as 1300, and the death in 1260 seems to come before it. The year stays.
  const century = lifeDates(y(1300, 'century'), y(1260));
  assert.deepEqual(century.end, y(1260));
  assert.equal(century.start, undefined);
  assert.match(century.left!, /the birth goes/);
  // Born in the 14th century (stored as 1400), died in the 1380s: the decade is the sharper of the two.
  const decade = lifeDates(y(1400, 'century'), y(1380, 'decade'));
  assert.deepEqual(decade.end, y(1380, 'decade'));
  assert.equal(decade.start, undefined);
  // Born in the 15th century, died in 1260: the two cannot meet.
  assert.deepEqual(Object.keys(lifeDates(y(1500, 'century'), y(1260))), ['left']);
  // "About 1349" and a death in 1340: the year that the source is sure of stays.
  assert.deepEqual(lifeDates(y(1349, 'circa'), y(1340)).end, y(1340));
  assert.equal(lifeDates(y(1349, 'circa'), y(1340)).start, undefined);
  // Dates that agree are kept as they are, and so is one date alone.
  assert.deepEqual(lifeDates(y(1329), { y: 1358, m: 1, d: 10, p: 'day' }), { start: y(1329), end: { y: 1358, m: 1, d: 10, p: 'day' } });
  assert.deepEqual(lifeDates(undefined, y(1393)), { end: y(1393) });
  assert.deepEqual(lifeDates(y(1380, 'decade'), undefined), { start: y(1380, 'decade') });
  assert.deepEqual(lifeDates(undefined, undefined), {});
});

test('a rule outside the life of the person is left out, and a last year after the death goes', () => {
  const rule = (from: number, to?: number): Rule => ({ office: SULTAN, over: 'state/a-sultanate', from, ...(to !== undefined ? { to } : {}) });
  assert.deepEqual(rulesInLife([rule(1420, 1465)], y(1419), y(1465)), { rules: [rule(1420, 1465)], left: [] });
  // One year after the death is allowed: two sources count the years in two ways.
  assert.deepEqual(rulesInLife([rule(1361, 1362)], y(1329), y(1361)).left, []);
  assert.deepEqual(rulesInLife([rule(1500, 1510)], y(1329), y(1361)).rules, []);
  assert.deepEqual(rulesInLife([rule(1300, 1310)], y(1329), y(1361)).rules, []);
  const late = rulesInLife([rule(1350, 1370)], y(1329), y(1361));
  assert.deepEqual(late.rules, [rule(1350)]);
  assert.equal(late.left.length, 1);
  // A date to the decade is not sure enough to contradict a rule.
  assert.deepEqual(rulesInLife([rule(1386, 1387)], undefined, y(1380, 'decade')).left, []);
});

test('a ruler stands in the chapter of the state, where the years of the rule lie in it', () => {
  const chapter = { id: 'period/a-chapter', start: 1215, end: 1465 };
  const of = (state: string) => (state === 'state/a-sultanate' ? chapter : undefined);
  const rule = (from?: number, to?: number, over = 'state/a-sultanate'): Rule => ({ office: SULTAN, over, ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) });
  assert.equal(chapterOfRuler([rule(1244, 1258)], of), 'period/a-chapter');
  assert.equal(chapterOfRuler([rule(1420, 1465)], of), 'period/a-chapter');
  assert.equal(chapterOfRuler([rule()], of), 'period/a-chapter');
  assert.equal(chapterOfRuler([rule(1460, 1470)], of), undefined);
  assert.equal(chapterOfRuler([rule(1300, 1310), rule(1320, 1330, 'state/another')], of), undefined);
  assert.equal(chapterOfRuler([rule(1300, 1310, 'state/another')], of), undefined);
});

test('the years that a date can mean', () => {
  assert.deepEqual(yearsOfDate(y(1350)), [1350, 1350]);
  assert.deepEqual(yearsOfDate({ y: 1357, m: 5, d: 6, p: 'day' }), [1357, 1357]);
  assert.deepEqual(yearsOfDate(y(1340, 'decade')), [1340, 1349]);
  assert.deepEqual(yearsOfDate(y(1400, 'century')), [1301, 1400]);
  assert.deepEqual(yearsOfDate(y(1350, 'century')), [1301, 1400]);
  assert.deepEqual(yearsOfDate(y(2000, 'millennium')), [1001, 2000]);
  assert.deepEqual(yearsOfDate(y(-100, 'century')), [-100, -1]);
  assert.deepEqual(yearsOfDate(y(-335, 'decade')), [-339, -330]);
  assert.equal(inTheYears(y(1350), SPAN), 'inside');
  assert.equal(inTheYears(y(1215), SPAN), 'inside');
  assert.equal(inTheYears(y(1465), SPAN), 'inside');
  assert.equal(inTheYears(y(1466), SPAN), 'outside');
  assert.equal(inTheYears(y(1400, 'century'), SPAN), 'inside');
  assert.equal(inTheYears(y(1300, 'century'), SPAN), 'reaches outside');
  assert.equal(inTheYears(y(1210, 'decade'), SPAN), 'reaches outside');
  assert.equal(inTheYears(undefined, SPAN), 'none');
});

test('a monument outside the time of the state is left out, and a ruler as founder keeps one that has no date', () => {
  const none = { by: false, named: false };
  assert.deepEqual(ofTheTime(y(1350), none, SPAN), { keep: true, start: y(1350) });
  assert.deepEqual(ofTheTime(y(1732), none, SPAN), { keep: false, why: 'a date outside the years of the state' });
  assert.deepEqual(ofTheTime(y(859), none, SPAN), { keep: false, why: 'a date outside the years of the state' });
  assert.deepEqual(ofTheTime(undefined, none, SPAN), { keep: false, why: 'no date and no ruler among its founders' });
  assert.equal(ofTheTime(y(1300, 'century'), none, SPAN).keep, false);
  // A ruler of the state commissioned it: it is of the time, with the date or without one.
  assert.deepEqual(ofTheTime(undefined, { by: true, named: false }, SPAN), { keep: true });
  assert.deepEqual(ofTheTime(y(1300, 'century'), { by: true, named: false }, SPAN), { keep: true, start: y(1300, 'century') });
  // The founder ruled the state, and the date lies outside its years: the date is not kept, and no other is put there.
  const doubt = ofTheTime(y(1565), { by: true, named: false }, SPAN);
  assert.equal(doubt.keep, true);
  assert.equal(doubt.keep && doubt.start, undefined);
  assert.match(doubt.keep && doubt.left || '', /the date is left out/);
  // The name of a ruler on a building of another time is no tie to the time of the ruler.
  assert.equal(ofTheTime(y(1950), { by: false, named: true }, SPAN).keep, false);
  assert.deepEqual(ofTheTime(undefined, { by: false, named: true }, SPAN), { keep: true });
});

test('a position with latitude and longitude in the other order stops the tool', () => {
  const at = (point: unknown) => positionOf(entity({ P625: [point] }, { q: 'Q90000200', en: 'A Madrasa' }));
  assert.deepEqual(at([34.06221, -4.98273]), { geo: [34.06221, -4.98273], geop: 'approx' });
  assert.throws(() => at([-4.98273, 34.06221]), /Q90000200 \(A Madrasa\).*other order/);
  assert.deepEqual(at([48.85, 2.35]), { why: 'outside' });
  assert.deepEqual(positionOf(entity({})), { why: 'none' });
  // South of the parallel that the tools know of, the record carries the flag of the standing note.
  assert.deepEqual(at([23.7, -15.9]), { geo: [23.7, -15.9], geop: 'approx', flags: ['western-sahara'] });
});

test('the land of a monument is found through its units of today', () => {
  const parents = new Map([['Q90000300', ['Q90000301']], ['Q90000301', ['Q90000302', 'Q90000303']], ['Q90000302', ['Q90000304']], ['Q90000305', ['Q90000305']]]);
  const up = (q: string) => parents.get(q) ?? [];
  assert.equal(nearestAbove('Q90000300', up, (q) => q === 'Q90000304'), 'Q90000304');
  // The nearest one wins, and the entity itself is never its own place.
  assert.equal(nearestAbove('Q90000300', up, (q) => q === 'Q90000304' || q === 'Q90000303'), 'Q90000303');
  assert.equal(nearestAbove('Q90000300', up, (q) => q === 'Q90000300'), undefined);
  assert.equal(nearestAbove('Q90000300', up, (q) => q === 'Q90000304', 2), undefined);
  assert.equal(nearestAbove('Q90000305', up, () => false), undefined);
  // A unit with an end date is a unit of an older division.
  assert.deepEqual(parentsOfToday(entity({ P131: ['Q90000301', { v: 'Q90000306', q: { P582: time('+2015-00-00') } }, { v: 'Q90000307', q: { P580: time('+2015-00-00') } }] })), ['Q90000301', 'Q90000307']);
});

test('names: Arabic, Tifinagh only in the IRCAM alphabet, French when it is spelled otherwise', () => {
  const e = entity({}, { en: 'A Madrasa', ar: 'مدرسة', l: { zgh: 'ⴼⴰⵙ', fr: 'Une médersa' } });
  assert.deepEqual(namesOf(e, 'A Madrasa'), { names: [{ t: 'مدرسة', lang: 'ar', s: 0 }, { t: 'ⴼⴰⵙ', lang: 'zgh', s: 0 }, { t: 'Une médersa', lang: 'fr', s: 0 }] });
  assert.deepEqual(namesOf(e, 'A Madrasa', ['ar']), { names: [{ t: 'مدرسة', lang: 'ar', s: 0 }] });
  // A Tuareg letter is not in the alphabet: the name is not shown, and the tool counts it.
  assert.deepEqual(namesOf(entity({}, { en: 'X', l: { zgh: 'ⴼⴰⵌ' } }), 'X'), { names: [], odd: true });
  // A label in Latin letters in the field of the Tifinagh label is no Tifinagh name.
  assert.deepEqual(namesOf(entity({}, { en: 'X', l: { zgh: 'Fas', fr: 'X' } }), 'X'), { names: [] });
});

test('the Arabic name of a ruler with another number than the English label is not shown', () => {
  assert.equal(numberDiffers('Abu Said Uthman III', 'عثمان الثاني المريني'), true);
  assert.equal(numberDiffers('Abu Zayyan Muhammad V ibn Ali', 'محمد الرابع المريني'), true);
  assert.equal(numberDiffers('Abd al-Haqq II', 'عبد الحق الثاني المريني'), false);
  assert.equal(numberDiffers('Abu Faris Abdul Aziz I al-Marini', 'عبد العزيز الأول المريني'), false);
  // One of the two has no number: nothing contradicts.
  assert.equal(numberDiffers('Muhammad ben Yaqub', 'أبو زيان محمد الثاني المريني'), false);
  assert.equal(numberDiffers("Abu Sa'id Uthman II", 'أبو سعيد عثمان بن يعقوب'), false);
  assert.equal(numberDiffers('Abu Inan Faris', undefined), false);
  // A capital letter inside a name is no number.
  assert.equal(numberDiffers('Ibn Idhari', 'ابن عذاري الثاني'), false);
});

test('slugs: the label, then the label with one more word; no word twice, and never a Wikidata number', () => {
  assert.deepEqual(slugsOf('Bou Inania Madrasa', ['Meknes']), ['bou-inania-madrasa', 'bou-inania-madrasa-meknes']);
  assert.deepEqual(slugsOf('The Great Mosque of New Fez', ['Fez']), ['the-great-mosque-of-new-fez']);
  assert.deepEqual(slugsOf('Abd al-Haqq II', ['Marinid', '1420']), ['abd-al-haqq-ii', 'abd-al-haqq-ii-marinid', 'abd-al-haqq-ii-1420']);
  assert.deepEqual(slugsOf('Abu al-Salim al-Marini', ['Marinid', '1359']), ['abu-al-salim-al-marini', 'abu-al-salim-al-marini-marinid', 'abu-al-salim-al-marini-1359']);
  assert.deepEqual(slugsOf('A Gate', ['Q90000400']), ['a-gate']);
  assert.deepEqual(slugsOf('مدرسة'), []);
});

test('the line of a monument says its kind, its place and its date, or who founded it', () => {
  assert.equal(lineOfMonument('madrasa', 'madrasa', 'Fez', y(1350)), 'Madrasa in Fez, founded in 1350.');
  assert.equal(lineOfMonument('house', 'house', 'Fez', { y: 1357, m: 5, d: 6, p: 'day' }), 'House in Fez, built in 1357.');
  assert.equal(lineOfMonument('mosque', 'mosque', 'Fez', y(1340, 'decade')), 'Mosque in Fez, founded in the 1340s.');
  assert.equal(lineOfMonument('mosque', 'mosque', 'Fez', y(1400, 'century')), 'Mosque in Fez, founded in the 14th century.');
  assert.equal(lineOfMonument('gate', 'gate', 'Fez', y(1276, 'circa')), 'Gate in Fez, built about 1276.');
  assert.equal(lineOfMonument('mosque', 'mosque', 'Fez', undefined, { founded: ['A Sultan'] }), 'Mosque in Fez, founded by A Sultan.');
  assert.equal(lineOfMonument('madrasa', 'madrasa', 'Meknes', undefined, { founded: ['A Son'], commissioned: ['A Father'] }), 'Madrasa in Meknes, founded by A Son, commissioned by A Father.');
  assert.equal(lineOfMonument('madrasa', 'madrasa', 'Fez', undefined, { commissioned: ['A Sultan', 'A Son'] }), 'Madrasa in Fez, commissioned by A Sultan and A Son.');
  // The source gives two years: the line names none, and the page prints the date with its note.
  assert.equal(lineOfMonument('madrasa', 'madrasa', 'Fez', { y: 1320, p: 'year', note: 'the source also gives 1323' }, { commissioned: ['A Sultan'] }), 'Madrasa in Fez, commissioned by A Sultan.');
  assert.equal(lineOfMonument('archaeological-site', 'archaeological site', undefined, undefined), 'Archaeological site.');
});

test('a list that names an identifier under another label than the stored Wikidata is refused', () => {
  const labels = new Map([[SULTAN, 'sultan'], [AMIR, 'Amir'], [STATE, 'A dynasty'], [SEAT, 'A Seat']]);
  const records = new Map([[STATE, { id: 'state/a-sultanate', label: 'A Sultanate' }], [SEAT, { id: 'place/a-seat', label: 'A Seat' }]]);
  const fixed = [[STATE, 'A dynasty', 'A Sultanate', 'the record is the state']];
  const ask = (rules: SliceRules, l = labels, r = records, f = fixed) => rulesProblems(rules, (q) => l.get(q), (q) => r.get(q), f);
  assert.deepEqual(ask(RULES), []);
  // The label of the record differs from the label of the source, and no row of the fixes says so.
  assert.match(ask(RULES, labels, records, [])[0]!, /calls Q90000010 "A Sultanate"; the stored Wikidata calls it "A dynasty"/);
  // The source has another label than the list, or no such entity.
  assert.match(ask(RULES, new Map([...labels, [SULTAN, 'king']]))[0]!, /calls Q90000001 "sultan"; the stored Wikidata calls it "king"/);
  assert.match(ask(RULES, new Map([...labels].filter(([q]) => q !== AMIR)))[0]!, /Q90000002 "Amir"; the stored Wikidata has no such entity/);
  // The record is missing, or is another one.
  assert.match(ask(RULES, labels, new Map([[STATE, records.get(STATE)!]]))[0]!, /no record carries Q90000011/);
  assert.match(ask(RULES, labels, new Map([...records, [SEAT, { id: 'place/a-seat', label: 'Another Seat' }]]))[0]!, /expects place\/a-seat "A Seat"/);
  // The two lists of the generic offices say the same, a seat names a listed state, and "ruler of" may name the state.
  assert.match(ask({ ...RULES, generic_offices: ['sultan'] })[0]!, /"Amir" \(Q90000002\) is not in generic_offices/);
  assert.match(ask({ ...RULES, generic_offices: ['sultan', 'Amir', 'king'] })[0]!, /"king" has no row/);
  assert.match(ask({ ...RULES, jurisdictions: [RULES.jurisdictions[1]!] }).join('\n'), /which is no listed state/);
  assert.match(ask({ ...RULES, ruler_of: [] }).join('\n'), /which ruler_of does not list/);
  assert.match(ask({ ...RULES, generic_office_ids: [...RULES.generic_office_ids, { wikidata: SULTAN, label: 'sultan' }] })[0]!, /names Q90000001 twice/);
});

test('schema/rulers.json and schema/states.json: the lists of the rule set agree with each other and with the records', waitFor('state'), () => {
  const rules = ruleFile() as unknown as SliceRules;
  const fixed = fixesFile().labels;
  const records = new Map([...allRecords(['state', 'place'])].filter((r) => r.ext?.wikidata).map((r) => [r.ext!.wikidata!, { id: r.id, label: r.label }]));
  // The compact file is not in git. The label of the source is taken from the lists here; the tool reads it back.
  const labelOf = (q: string) => fixed.find((row) => row[0] === q)?.[1] ?? rules.jurisdictions.find((j) => j.wikidata === q)?.label ?? rules.generic_office_ids.find((o) => o.wikidata === q)?.label;
  assert.deepEqual(rulesProblems(rules, labelOf, (q) => records.get(q), fixed), []);
  for (const o of [...rules.generic_office_ids, ...rules.jurisdictions]) assert.match(o.wikidata, /^Q\d+$/);
  const kinds = (JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')) as { kinds: { state: Record<string, unknown> } }).kinds.state;
  for (const [id, q, label, kind] of stateFile().line) {
    assert.ok(kind !== undefined && kind in kinds, `${id}: the kind "${kind}" is no kind of a state`);
    // A state whose record has another label than its entity says so in the fixes, with the label of the entity.
    const fix = fixed.find((row) => row[0] === q);
    if (fix) assert.equal(fix[2], label, id);
  }
});

test('an open statement of rule and the statement after it are one rule; a statement between them keeps them apart', () => {
  const rule = (more: Partial<Rule>): Rule => ({ office: SULTAN, over: 'state/a-sultanate', ...more }) as Rule;
  // "Sultan from 1259" and "sultan from 1269 to 1286", in the order of the source: one rule from 1259 to 1286.
  const two = joinOpenRules([rule({ from: 1269, to: 1286 }), rule({ from: 1259 })]);
  assert.equal(two.joined, 1);
  assert.deepEqual(two.rules.map((r) => [r.from, r.to]), [[1259, 1286]]);
  // Two closed rules stay two: the person ruled twice.
  const twice = joinOpenRules([rule({ from: 1374, to: 1384 }), rule({ from: 1387, to: 1393 })]);
  assert.equal(twice.joined, 0);
  assert.deepEqual(twice.rules.map((r) => [r.from, r.to]), [[1374, 1384], [1387, 1393]]);
  // Another office, another state, or an open statement that comes last: nothing is joined.
  assert.equal(joinOpenRules([rule({ from: 1259 }), rule({ from: 1269, to: 1286, office: AMIR })]).joined, 0);
  assert.equal(joinOpenRules([rule({ from: 1259 }), rule({ from: 1269, to: 1286, over: 'state/another' })]).joined, 0);
  assert.equal(joinOpenRules([rule({ from: 1259, to: 1262 }), rule({ from: 1269 })]).joined, 0);
  // A rule of one year between the two keeps them apart.
  assert.equal(joinOpenRules([rule({ from: 1259 }), rule({ from: 1262, to: 1262, office: AMIR }), rule({ from: 1269, to: 1286 })]).joined, 0);
});

// Rule set 2 (decision D72).
test('an event needs a place, a state or a row of the list; a country is no tie, and the kinds of the present are left out', () => {
  const no = { places: 0, states: 0, row: false };
  assert.deepEqual(keepEvent('battle', { ...no, places: 1 }), { keep: true });
  assert.deepEqual(keepEvent('treaty', { ...no, states: 1 }), { keep: true });
  assert.deepEqual(keepEvent('law', { ...no, row: true }), { keep: true });
  assert.equal(keepEvent('battle', no).keep, false);
  for (const kind of ['election', 'protest', 'summit', 'census', 'accident', 'conquest']) assert.equal(keepEvent(kind, { places: 3, states: 3, row: true }).keep, false, kind);
});

test('a group needs a kind of history and a place; a work needs its author or its subject', () => {
  assert.equal(keepGroup(plain, 'tribe', 1).keep, true);
  assert.equal(keepGroup(plain, 'tribe', 0).keep, false);
  for (const kind of ['football-club', 'university', 'government-body']) assert.equal(keepGroup(plain, kind, 2).keep, false, kind);
  assert.equal(keepWork(1, 0).keep, true);
  assert.equal(keepWork(0, 1).keep, true);
  assert.equal(keepWork(0, 0).keep, false);
});

/** An entity whose words are clean. */
const plain = { q: 'Q1', en: 'A Group', c: {}, nsl: 0 } as unknown as Parameters<typeof keepGroup>[0];
test('a political party comes in by its founding date in the source, when the latest year of that date is before 1956', () => {
  const party = (founded?: DateV, places = 0, here = true) => keepGroup(plain, 'political-party', places, { ...(founded ? { founded } : {}), here });
  const late = { keep: false, why: 'party founded in 1956 or later, or at a date that can mean it: a group of the present, no record' };
  assert.equal(party(y(1943), 1, false).keep, true);
  assert.equal(party(y(1955)).keep, true);
  assert.equal(party({ y: 1955, m: 12, d: 31, p: 'day' }).keep, true);
  assert.deepEqual(party(y(1956), 1), late);
  assert.deepEqual(party({ y: 1956, m: 1, p: 'month' }), late);
  // A decade and a century are judged by their last year.
  assert.equal(party({ y: 1940, p: 'decade' }).keep, true);
  assert.deepEqual(party({ y: 1950, p: 'decade' }), late);
  assert.deepEqual(party({ y: 1901, p: 'century' }), late);
  assert.equal(party({ y: 1801, p: 'century' }).keep, true);
  // "About 1934" is read as its decade, and another year that the source gives beside the date counts too.
  assert.equal(party({ y: 1934, p: 'circa' }).keep, true);
  assert.deepEqual(party({ y: 1955, p: 'circa' }), late);
  assert.deepEqual(party({ y: 1943, p: 'circa', note: 'the source gives a time from 1943 to 1957' }), late);
  assert.deepEqual(party({ ...y(1943), note: 'the source also gives 1959' }), late);
  assert.deepEqual(party(undefined, 2), { keep: false, why: 'party with no founding year in the source: no record' });
  assert.equal(party(y(1943), 0, false).keep, false);
  // The year and the country bring in no other group of the present.
  assert.equal(keepGroup(plain, 'university', 1, { founded: y(1943), here: true }).keep, false);
});
test('the line of a party gives its date in the precision of the source, and never a year that the source does not give', () => {
  const line = (start: DateV, seats: string[] = []) => lineOfParty('political party', 'Morocco', start, seats);
  assert.equal(line(y(1943), ['Rabat']), 'Political party of Morocco, founded in 1943; seated in Rabat.');
  assert.equal(line({ y: 1934, m: 5, d: 2, p: 'day' }), 'Political party of Morocco, founded in 1934.');
  assert.equal(line({ y: 1930, p: 'decade' }), 'Political party of Morocco, founded in the 1930s.');
  assert.equal(line({ y: 1901, p: 'century' }), 'Political party of Morocco, founded in the 20th century.');
  assert.equal(line({ y: 1934, p: 'circa' }), 'Political party of Morocco, founded about 1934.');
  // Two years in the source: the page prints them with the note, and the line none.
  assert.equal(line({ ...y(1943), note: 'the source also gives 1944' }, ['Rabat']), 'Political party of Morocco; seated in Rabat.');
});
test('the safety list stops a group before every other rule, a party of 1943 too', () => {
  // The name is assembled so that this file does not hold it as plain text.
  const blocked = { ...plain, en: ['Islamic', 'State'].join(' ') };
  const stop = { keep: false, why: 'skip: content-safety (the words of the entity)' };
  assert.deepEqual(keepGroup(blocked, 'political-party', 1, { founded: y(1943), here: true }), stop);
  assert.deepEqual(keepGroup(blocked, 'political-party', 1, { founded: y(1990), here: true }), stop);
  assert.deepEqual(keepGroup(blocked, 'tribe', 1), stop);
  assert.deepEqual(keepGroup({ ...plain, dar: blocked.en }, 'tribe', 1), stop);
});

test('a type is read through the types above it, the nearest first, and a circle ends', () => {
  const up: Record<string, string[]> = { a: ['b'], b: ['c'], c: ['a'], x: ['a'] };
  const known = (q: string) => (q === 'c' ? { cls: 'event', kind: 'battle' } : undefined);
  assert.deepEqual(kindAbove(['x'], (q) => up[q] ?? [], known), { cls: 'event', kind: 'battle' });
  assert.equal(kindAbove(['x'], (q) => up[q] ?? [], () => undefined), undefined);
});

test('the line of an event is built from its statements, and names two sides only when both have a name', () => {
  const town = [{ label: 'A Town' }], land = [{ label: 'A Province', wide: true }];
  const s = { id: 'state/a-sultanate', label: 'A Sultanate' }, p = { label: 'Kingdom of B' };
  assert.equal(lineOfEvent('battle', 'battle', y(1437), undefined, town, []), 'Battle of 1437 at A Town.');
  assert.equal(lineOfEvent('battle', 'battle', y(1437), undefined, land, [s, p], 'opposed'), 'Battle of 1437 in A Province, between the A Sultanate and the Kingdom of B.');
  // Two participants are no two sides: the source lists them.
  assert.equal(lineOfEvent('battle', 'battle', y(1437), undefined, land, [s, p]), 'Battle of 1437 in A Province; the A Sultanate and the Kingdom of B took part.');
  assert.equal(lineOfEvent('battle', 'battle', y(1437), undefined, land, [s, p], 'allied'), 'Battle of 1437 in A Province; the A Sultanate and the Kingdom of B took part; the source names no other party.');
  assert.equal(lineOfEvent('battle', 'battle', y(1437), undefined, town, [s, undefined]), 'Battle of 1437 at A Town.');
  assert.equal(lineOfEvent('war', 'war', y(1859), y(1860), [], [s, undefined, p]), 'War of 1859 to 1860; the A Sultanate, the Kingdom of B and others took part.');
  assert.equal(lineOfEvent('war', 'war', y(1121), undefined, [], [s, p], undefined, true), 'War from 1121; the A Sultanate and the Kingdom of B took part.');
  assert.equal(lineOfEvent('treaty', 'treaty', y(1912), undefined, town, []), 'Treaty of 1912, signed at A Town.');
  assert.equal(lineOfEvent('law', 'law', { y: 1930, m: 5, d: 16, p: 'day' }, undefined, [], []), 'Law of 16 May 1930.');
  assert.equal(lineOfEvent('battle', 'battle', { ...y(1437), note: 'or 1438' }, undefined, town, []), 'Battle at A Town.');
  assert.equal(lineOfEvent('war', 'war', y(1978), undefined, [], [s, { label: 'United States' }]), 'War of 1978; the A Sultanate and the United States took part.');
  assert.equal(tieOfEvent([s, p]), 'The A Sultanate took part.');
  assert.equal(tieOfEvent([p, undefined]), undefined);
  assert.equal(tieOfEvent([{ id: 'state/france', label: 'France' }, s]), 'France and the A Sultanate took part.');
  assert.match(unnamedParties(1), /^one more party, for which/);
  assert.match(unnamedParties(3), /^3 more parties, for which/);
});

test('the places of a line: the unit that holds another one of them is not named', () => {
  const up: Record<string, string[]> = { town: ['province'], province: ['region'] };
  assert.deepEqual(innermost([{ id: 'region' }, { id: 'town' }, { id: 'other' }], (id) => up[id] ?? []).map((p) => p.id), ['town', 'other']);
});

test('the lines of a group, of a ruling house and of a work', () => {
  assert.equal(lineOfGroup('Sufi order', 'founded in', ['A Town']), 'Sufi order, founded in A Town.');
  assert.equal(lineOfGroup('tribe', 'in', ['A Province']), 'Tribe in A Province.');
  assert.equal(lineOfHouse('A Sultanate', [1215, 1465]), 'Ruling house of the A Sultanate, 1215 to 1465.');
  assert.equal(lineOfWork('written work', y(1326), ['An Author'], ['A Subject']), 'Written work of 1326, by An Author.');
  assert.equal(lineOfWork('written work', undefined, [], ['A Subject']), 'Written work, about A Subject.');
  assert.deepEqual(titlesOf({ en: 'A Work', c: { P1476: [{ mt: 'The Long Title', l: 'en' }, { mt: 'A Work', l: 'en' }, { mt: 'Un titre', l: 'fr' }] } } as never), ['The Long Title']);
});

test('a book of the library is an edition when its title names the work and its author, or a spelling that a person read', () => {
  const names = ['Rawd al-Qirtas'], authors = ['Ibn Abi Zar'];
  assert.equal(isEdition("Ibn Abi Zar', Rawd al-Qirtas, ed. Tornberg", names, authors), true);
  assert.equal(isEdition("Ibn Abi Zar', Roudh el-Kartas", names, authors), false);
  assert.equal(isEdition("Ibn Abi Zar', Roudh el-Kartas", names, authors, ['Kartas']), true);
  assert.equal(isEdition('A Study of Rawd al-Qirtas', names, authors), false);
});

test('an office whose own name names the state is a rule over that state', () => {
  const offices = [{ wikidata: VIZIER, label: 'President of A Republic', word: 'president', over: 'state/a-republic' }];
  const rules = stateRulesOf(entity({ P39: [held(VIZIER, { P580: time('+1921-00-00T00:00:00Z') }), SULTAN] }), offices, new Set([ABOUT]));
  assert.deepEqual(rules.map((r) => [r.over, r.from]), [['state/a-republic', 1921]]);
});
