// The rules of an event (tools/ingest/lib/event-rules.ts), the reach of the hard block, and the check on both sides.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leftOutProblems } from '../tools/check/records.ts';
import { partyProblems } from '../tools/check/territory.ts';
import { fixesFile } from '../tools/ingest/lib/fixes.ts';
import { ROOT, WORK } from '../tools/ingest/lib/paths.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { blockedTies, historyIn, wordsOfEntity, type Why } from '../tools/ingest/lib/blocked-ties.ts';
import { partyOfItsTime } from '../tools/ingest/lib/states.ts';
import { allOrNone, careOfEvent, datesOfEvent, dayInWords, elsewhere, inherited, insideWhole, MASSACRE, partiesAmong, type Sort } from '../tools/ingest/lib/event-rules.ts';
import { dateOf } from '../tools/ingest/lib/rule.ts';
import { unnamedParties } from '../tools/ingest/lib/wd-slice.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';

const day = (t: string, p = 11) => ({ t: `+${t}`, p });
const entity = (c: Record<string, unknown[]>, den?: string): WdEntity => ({ q: 'Q90000001', en: 'An event', den, sl: {}, nsl: 0, c }) as unknown as WdEntity;
const ABOUT = new Set(['Q90000009']);

test('dates of a part of the event, or a span outside the point in time, do not stand for the event', () => {
  const second = { P585: [day('1419-10-00', 10)], P582: [day('1419-08-20')] };
  const part = datesOfEvent(entity({ ...second, P580: [{ v: day('1419-08-13'), q: { P518: 'Q90000002' } }] }), ABOUT);
  assert.deepEqual([part.start, part.end], [{ y: 1419, m: 10, p: 'month' }, undefined]);
  const outside = datesOfEvent(entity({ ...second, P580: [day('1419-08-13')] }), ABOUT);
  assert.deepEqual(outside.start, { y: 1419, m: 10, p: 'month' });
  assert.equal(outside.left.length, 1);
  // Five days between the end and the point in time are no other event.
  const near = datesOfEvent(entity({ P580: [day('1247-08-00', 10)], P582: [day('1248-11-23')], P585: [day('1248-11-28')] }), ABOUT);
  assert.deepEqual([near.start?.y, near.end?.y, near.left], [1247, 1248, []]);
});

test('a day that the description contradicts is left out; month and year stay', () => {
  assert.deepEqual(dayInWords('battle on August 23, 1908'), { y: 1908, m: 8, d: 23 });
  assert.deepEqual(dayInWords('on 30 October 1340'), { y: 1340, m: 10, d: 30 });
  assert.equal(dayInWords('1908 battle'), undefined);
  assert.deepEqual(datesOfEvent(entity({ P585: [day('1908-08-19')] }, 'battle on August 23, 1908'), ABOUT).start, { y: 1908, m: 8, p: 'month' });
  assert.deepEqual(datesOfEvent(entity({ P585: [day('1908-07-19')] }, 'battle on August 23, 1908'), ABOUT).start, { y: 1908, p: 'year' });
  assert.equal(datesOfEvent(entity({ P585: [day('1340-10-30')] }, 'battle on 30 October 1340'), ABOUT).start?.d, 30);
});

test('no mark of doubt on a date is lost', () => {
  const at = (mark: string) => dateOf(entity({ P585: [{ v: day('1341-07-00', 10), q: { P1480: mark } }] }), ABOUT, 'P585');
  assert.deepEqual(at('Q90000009'), { y: 1341, p: 'circa' });
  assert.deepEqual(at('Q18122778'), { y: 1341, m: 7, p: 'month', note: 'the source says "presumably"' });
  // A mark whose word the museum does not know still says that the date is not exact.
  assert.deepEqual(at('Q90000008'), { y: 1341, p: 'circa' });
});

test('a person with a name is a party, and nothing is said of a participant with no name and no type in a list of people', () => {
  const sorts: Record<string, Sort> = { state: 'party', army: 'party', captain: 'person', nobody: 'person', barred: 'person' };
  const names: Record<string, string> = { state: 'A State', army: 'An Army', captain: 'A Captain', barred: 'A Barred Name' };
  const among = (...list: string[]) => partiesAmong(list, (q) => sorts[q] ?? 'unknown', (q) => names[q], (q, name) => q === 'left-out' || name === 'A Barred Name');
  assert.deepEqual(among('state', 'captain', 'nobody', 'x'), { parties: ['state', 'captain'], untold: ['nobody', 'x'], barred: 0 });
  // The hard block works by the id and by the name.
  assert.deepEqual(among('state', 'captain', 'barred', 'left-out'), { parties: ['state', 'captain'], untold: [], barred: 2 });
  // With no person in the list, a participant without a name is still a party that the page counts.
  assert.deepEqual(among('state', 'army', 'x'), { parties: ['state', 'army', 'x'], untold: [], barred: 0 });
});

test('the two battles of Bou Hmara name both sides', () => {
  const recs = new Map([...allRecords(['event'])].map((r) => [r.id, r]));
  for (const id of ['event/battle-of-el-aioun-sidi-mellouk', 'event/battle-of-el-heberja']) {
    const r = recs.get(id)!;
    const named = [...(r.facts ?? []).filter((f) => f.k === 'participant').map((f) => String(f.v)), ...(r.rel ?? []).filter(([p]) => p === 'had_participant').map(([, to]) => to)];
    assert.equal(named.length, 2, id);
    assert.match(r.desc ?? '', /; Bou Hmara and the Sharifian Empire took part\.$/);
  }
});

test('two participants of one side are not set against each other', () => {
  const r = [...allRecords(['event'])].find((x) => x.id === 'event/battle-of-bou-yahia');
  assert.equal(r?.desc, 'Battle of 1918 at Azilal; the French Third Republic and the French protectorate in Morocco took part; the source names no other party.');
});

test('an event outside the years of a war is no part of it', () => {
  const war = { start: { y: 1921, p: 'year' }, end: { y: 1926, p: 'year' } } as const;
  assert.equal(insideWhole({ start: { y: 1916, m: 6, d: 28, p: 'day' } }, war), false);
  assert.equal(insideWhole({ start: { y: 1925, p: 'year' } }, war), true);
  assert.equal(insideWhole({}, war), true);
});

test('a battle has the flag of the war that it is a part of, at any depth', () => {
  assert.deepEqual([...inherited(['war'], new Map([['campaign', ['war']], ['battle', ['campaign']], ['other', ['elsewhere']]]))].sort(), ['battle', 'campaign', 'war']);
});

test('the care notice comes from the kind of the event', () => {
  assert.deepEqual(careOfEvent(entity({ P1120: [{ v: 628, u: 'Q1' }] }), 'earthquake'), ['earthquake']);
  assert.deepEqual(careOfEvent(entity({ P1120: [0] }), 'earthquake'), []);
  assert.deepEqual(careOfEvent(entity({}), 'famine'), ['famine']);
  assert.deepEqual(careOfEvent(entity({}), 'epidemic'), ['epidemic']);
  assert.deepEqual(careOfEvent(entity({ P31: [MASSACRE] }), 'battle'), ['violence']);
  assert.deepEqual(careOfEvent(entity({}), 'war', ['Q1', 'A war', 'violence, famine']), ['violence', 'famine']);
  assert.deepEqual(careOfEvent(entity({}), 'battle'), []);
});

test('a place with no record is named, with its state of today where one state is certain', () => {
  const names: Record<string, string> = { Q1: 'A Town', Q2: 'A Strait', Q3: 'A Spanish Place' };
  const states: Record<string, string[]> = { Q1: ['A Country'], Q2: ['A Country', 'B Country'], Q3: ['A Country'] };
  const at = (item: unknown) => elsewhere(entity({ P276: [item] }), (q) => names[q], (q) => states[q] ?? [], new Set(['Q3']));
  assert.deepEqual(at('Q1'), { name: 'A Town', country: 'A Country' });
  assert.deepEqual(at({ v: 'Q1', q: { P1480: 'Q9' } }), { name: 'A Town', country: 'A Country', near: true });
  assert.deepEqual(at('Q2'), { name: 'A Strait' });
  // The state of a Spanish place on the coast is told only with the three sentences of its note.
  assert.deepEqual(at('Q3'), { name: 'A Spanish Place' });
  assert.equal(at('Q4'), undefined);
});

const WAR = 'event/western-sahara-war';
const war = { id: WAR, flags: ['western-sahara'], rel: [['had_participant', 'group/polisario-front', {}]] as [string, string, unknown][], facts: [{ k: 'participant', v: 'Morocco' }] };
const battle = (names: string[], more: object = { flags: ['western-sahara'] }) => ({ id: 'event/battle', rel: [['part_of', WAR, {}]] as [string, string, unknown][], facts: names.map((v) => ({ k: 'participant', v })), ...more });

test('an event of the matter that names one side alone fails', () => {
  assert.deepEqual(partyProblems([war, battle(['Morocco', 'Sahrawi Arab Democratic Republic'])]), []);
  assert.deepEqual(partyProblems([war, battle([])]), []);
  for (const names of [['Morocco', unnamedParties(1)], ['Morocco'], ['Morocco', 'Mauritania'], ['Sahrawi Arab Democratic Republic']]) assert.equal(partyProblems([war, battle(names)]).length, 1, names.join());
  // The flag alone brings an event into the matter too.
  assert.equal(partyProblems([{ id: 'event/x', flags: ['western-sahara'], facts: [{ k: 'participant', v: 'An Army' }, { k: 'participant', v: unnamedParties(1) }] }]).length, 1);
  assert.deepEqual(partyProblems([{ id: 'event/y', facts: [{ k: 'participant', v: 'An Army' }, { k: 'participant', v: unnamedParties(1) }] }]), []);
  assert.deepEqual(allOrNone(true, ['Morocco'], 1), []);
  assert.deepEqual(allOrNone(false, ['Morocco'], 1), ['Morocco']);
  // Nobody of one side of the war: no party is named.
  assert.deepEqual(allOrNone(true, ['Algeria', 'Morocco'], 0, true), []);
  assert.deepEqual(allOrNone(true, ['Morocco', 'Polisario Front'], 0, false), ['Morocco', 'Polisario Front']);
});

test('a part of the war without the flag fails: its page would carry no standing note', () => {
  const found = partyProblems([war, battle(['Morocco', 'Sahrawi Arab Democratic Republic'], {})]);
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /has not the flag itself/);
});

const claim = (id: string) => ({ mainsnak: { datavalue: { value: { id } } } });
const at = (time: string) => ({ mainsnak: { datavalue: { value: { time } } } });
test('the hard block reaches a member and a founder, and one step only', () => {
  const t = blockedTies();
  assert.equal(t.read({ id: 'Q10', claims: { P571: [at('+1999-00-00')], P112: [claim('Q13')] } }, true), true);
  t.read({ id: 'Q11', claims: { P463: [claim('Q10')] } }, false);
  t.read({ id: 'Q12', claims: { P108: [claim('Q11')] } }, false);
  t.read({ id: 'Q13' }, false);
  t.read({ id: 'Q14', claims: { P463: [{ rank: 'deprecated', ...claim('Q10') }] } }, false);
  const got = t.done();
  assert.deepEqual([got.dropped, got.tied], [['Q10'], ['Q11', 'Q13']]);
  assert.deepEqual(got.why, [{ q: 'Q10', why: 'its own words', year: 1999 }, { q: 'Q11', why: 'P463' }, { q: 'Q13', why: 'P112 of an organisation' }]);
});

test('the hard block never drops history: not by a word, not by a tie', () => {
  const t = blockedTies();
  // A medieval battle and a medieval organisation whose words meet the list, and a member of that organisation.
  assert.equal(t.read({ id: 'Q392538', claims: { P31: [claim('Q178561')], P585: [at('+1086-10-23')] } }, true), false);
  assert.equal(t.read({ id: 'Q75613', claims: { P571: [at('+1040-00-00')] } }, true), false);
  t.read({ id: 'Q21', claims: { P463: [claim('Q75613')] } }, false);
  // An organisation of the present, and a founder who died before 1900: a statement that cannot be right blocks nobody.
  t.read({ id: 'Q22', claims: { P571: [at('+1990-00-00')], P112: [claim('Q23')] } }, true);
  t.read({ id: 'Q23', claims: { P31: [claim('Q5')], P570: [at('+1106-00-00')] } }, false);
  const got = t.done();
  assert.deepEqual([got.dropped, got.tied], [['Q22'], []]);
  assert.deepEqual(historyIn([...got.why, { q: 'Q1', why: 'its own words', year: 1086 }]).map((w) => w.q), ['Q1']);
});

test('the list is held against the languages of the museum only', () => {
  const words = wordsOfEntity({ id: 'Q1', labels: { en: { value: 'one' }, ca: { value: 'two' } }, aliases: { fr: [{ value: 'three' }], es: [{ value: 'four' }] }, sitelinks: { arwiki: { title: 'five' }, cawiki: { title: 'six' } } });
  assert.deepEqual(words.split(/\s+/), ['one', 'five', 'three']);
});

test('the dropped set of the last run holds nothing dated before 1900, and Sagrajas has its record', () => {
  const file = join(WORK, 'wd', 'blocked.json');
  if (existsSync(file)) assert.deepEqual(historyIn((JSON.parse(readFileSync(file, 'utf8')) as { why: Why[] }).why), []);
  const battle = [...allRecords(['event'])].find((r) => r.ext?.wikidata === 'Q392538');
  assert.equal(battle?.start?.y, 1086);
});

test('no file of the repository marks an id as left out by the hard block: that would say it of a person in public', () => {
  const marked = readdirSync(join(ROOT, 'schema')).filter((f) => f.endsWith('.json')).filter((f) => /"Q\d+",\s*"(?:the )?hard block"/i.test(readFileSync(join(ROOT, 'schema', f), 'utf8')));
  assert.deepEqual(marked, []);
  assert.equal('leave_out' in fixesFile(), false);
});

test('a tracked list that holds an id or a name of the hard block fails, and the message names nobody', () => {
  const found = leftOutProblems([['index/a.json', '[\n {"id": "Q90000011"},\n {"id": "Q900000110"}\n]'], ['schema/b.json', 'x\n"A Made-up Person"']], ['Q90000011'], ['A Made-up Person']);
  assert.deepEqual(found.map((p) => [p.file, p.line]), [['index/a.json', 2], ['schema/b.json', 2]]);
  assert.ok(found.every((p) => !/Q9|Made-up/.test(p.message)));
  // No file is excused.
  assert.deepEqual(leftOutProblems([['schema/record-fixes.json', '{"words": [["Q90000011"]]}']], ['Q90000011']).map((p) => p.line), [1]);
});

test('the state of today is no party of an event before it began', () => {
  const kingdom = { start: { y: 1956 } };
  assert.equal(partyOfItsTime(kingdom, { start: { y: 1851 }, end: { y: 1851 } }), false);
  assert.equal(partyOfItsTime(kingdom, { start: { y: 1950 }, end: { y: 1957 } }), true);
  assert.equal(partyOfItsTime(kingdom, { start: { y: 1963 } }), true);
  // An event without a year, or a state without one: nothing speaks against the source.
  assert.deepEqual([partyOfItsTime(kingdom, {}), partyOfItsTime({}, { start: { y: 1851 } }), partyOfItsTime(undefined, { start: { y: 1851 } })], [true, true, true]);
});
