// The rules by which a person of Wikidata has a record (work order 04).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageOf, branchesOf, cautionIn, chargeIn, heldBack, isMinor, lineOfItsOwn, lineOfOffices, lineOfPerson, namesTheState, officeOfTheState, saysWhere, yearOnly, type PersonTies } from '../tools/ingest/lib/people-rules.ts';
import type { DateV } from '../tools/ingest/lib/types.ts';

const none: PersonTies = { office: false, author: false, born: false, died: false, buried: false, active: false, member: false, citizen: false, listed: false, named: false };
const y = (n: number, p: DateV['p'] = 'year'): DateV => ({ y: n, p });

test('a citizen without another tie is left out; the same citizen on a list is kept', () => {
  assert.deepEqual(branchesOf({ ...none, citizen: true }), []);
  assert.deepEqual(branchesOf({ ...none, listed: true }), []);
  assert.deepEqual(branchesOf({ ...none, citizen: true, listed: true }), [], 'no second text names the country');
  assert.deepEqual(branchesOf({ ...none, citizen: true, listed: true, named: true }), ['listed citizen']);
  // With another tie the citizenship says nothing more.
  assert.deepEqual(branchesOf({ ...none, citizen: true, listed: true, died: true, born: true }), ['born', 'died']);
});

test('a life is old, modern, perhaps not over, or without a date', () => {
  assert.equal(ageOf(y(1304), y(1377), 2026), 'old');
  assert.equal(ageOf(y(1850), y(1900), 2026), 'old');
  assert.equal(ageOf(undefined, y(1890, 'decade'), 2026), 'old');
  assert.equal(ageOf(undefined, y(1800, 'century'), 2026), 'old');
  assert.equal(ageOf(y(1850), y(1912), 2026), 'modern');
  assert.equal(ageOf(y(1790), undefined, 2026), 'old');
  assert.equal(ageOf(y(1880), undefined, 2026), 'modern');
  assert.equal(ageOf(y(1920), undefined, 2026), 'alive?');
  assert.equal(ageOf(undefined, undefined, 2026), 'undated');
});

test('a modern person needs a second text, and one who may be alive needs a public life', () => {
  const p = { label: 'A', age: 'old', read: 'none', publicLife: false, does: true, minor: false } as const;
  assert.equal(heldBack(p), undefined);
  assert.match(heldBack({ ...p, label: undefined })!, /English label/);
  assert.match(heldBack({ ...p, read: 'hit' })!, /by hand/);
  assert.match(heldBack({ ...p, age: 'modern' })!, /second text/);
  assert.equal(heldBack({ ...p, age: 'modern', read: 'clean' }), undefined);
  assert.match(heldBack({ ...p, age: 'modern', read: 'clean', does: false })!, /no office and no work/);
  assert.match(heldBack({ ...p, age: 'alive?', read: 'clean', publicLife: true, minor: true })!, /under 18/);
  assert.match(heldBack({ ...p, age: 'alive?', read: 'clean' })!, /may be alive/);
  assert.match(heldBack({ ...p, age: 'undated', read: 'clean' })!, /may be alive/);
  assert.equal(heldBack({ ...p, age: 'alive?', read: 'clean', publicLife: true }), undefined);
});

test('a person under 18 is a minor, a dead one is not', () => {
  assert.equal(isMinor(y(2009), undefined, 2026), true);
  assert.equal(isMinor(y(2008), undefined, 2026), true, 'the birthday may be still to come');
  assert.equal(isMinor(y(2007), undefined, 2026), false);
  assert.equal(isMinor(y(2009), y(2020), 2026), false);
  assert.equal(isMinor(undefined, undefined, 2026), false);
});

test('the line of a person says the office, then the work, and of a living person nothing of the life', () => {
  const t = { offices: [], work: ['historian', 'poet'], living: false };
  assert.equal(lineOfPerson({ ...t, born: 'Tangier', died: 'Fez', end: y(1368) }), 'Historian and poet, died in Fez in 1368.');
  assert.equal(lineOfPerson({ ...t, born: 'Tangier', start: y(1300, 'century') }), 'Historian and poet, born in Tangier.');
  assert.equal(lineOfPerson({ ...t, work: [], born: 'Salé', start: y(1700), died: 'Fez', end: y(1760, 'circa') }), 'Born in Salé in 1700, died in Fez about 1760.');
  assert.equal(lineOfPerson({ ...t, living: true, born: 'Tangier', start: y(1970) }), 'Historian and poet.');
  assert.equal(lineOfPerson({ ...t, work: [], living: true, born: 'Tangier' }), undefined);
  assert.equal(lineOfPerson({ ...t, offices: [{ office: 'Member of the House of Representatives of Morocco', from: 2007, to: 2011 }, { office: 'Member of the House of Representatives of Morocco', from: 2011, to: 2016 }, { office: 'Finance Minister of Morocco', from: 2018 }] }),
    'Finance Minister of Morocco from 2018; Member of the House of Representatives of Morocco from 2007 to 2016.');
});

test('an office of the state is not the office of another state in it, and a line names the state once', () => {
  assert.equal(officeOfTheState('ambassador of Morocco to France'), true);
  assert.equal(officeOfTheState('ambassador of Japan to Morocco'), false);
  assert.equal(namesTheState('Finance Minister of Morocco', 'Kingdom of Morocco'), true);
  assert.equal(namesTheState('Minister of Justice', 'Kingdom of Morocco'), false);
  assert.equal(namesTheState('Almohad caliph', 'Almohad Caliphate'), true);
});

test('the day of birth of a living person is not kept', () => {
  assert.deepEqual(yearOnly({ y: 1970, m: 3, d: 4, p: 'day' }), { y: 1970, p: 'year' });
  assert.deepEqual(yearOnly(y(1970, 'decade')), y(1970, 'decade'));
});

test('a line that the source has word for word says the tie too', () => {
  assert.equal(lineOfItsOwn('Football player.', 'football player', 'Born in Fez.'), 'Football player, born in Fez.');
  assert.equal(lineOfItsOwn('Football player.', 'Moroccan football player', 'Born in Fez.'), 'Football player.');
  assert.equal(lineOfItsOwn('Football player.', undefined, 'Born in Fez.'), 'Football player.');
});

test('a word of caution counts in the first sentence, and not in the name', () => {
  const p = [/\b(?:jihad|convicted)\b/i];
  assert.equal(cautionIn('Jihad Example (born 1992) is a basketball player.', 'Jihad Example', p), undefined);
  assert.equal(cautionIn('An Example is a singer and convicted thief. More.', 'An Example', p), 'convicted');
  assert.equal(cautionIn('An Example is a judge. The court convicted others.', 'An Example', p), undefined);
});

test('the tie takes the first office of the line, with all its years', () => {
  const seats = [{ office: 'Member of the House of Representatives of Morocco', from: 1993, to: 2012 }, { office: 'Minister of the Interior of Morocco', from: 2012, to: 2013 }];
  assert.equal(lineOfOffices(seats, 1), 'Minister of the Interior of Morocco from 2012 to 2013.');
});

test('the head of a government stands before an ambassador, and a seat without an end does not say that the person sits there today', () => {
  assert.equal(lineOfOffices([{ office: 'Ambassador of Morocco to France', from: 1990, to: 1994 }, { office: 'Prime Minister of Morocco', from: 2007, to: 2011 }]),
    'Prime Minister of Morocco from 2007 to 2011; Ambassador of Morocco to France from 1990 to 1994.');
  assert.equal(lineOfOffices([{ office: 'President of the Socialist Union of Popular Forces in Morocco', from: 2008, to: 2012 }, { office: 'Minister of Justice in Morocco', from: 2007, to: 2010 }], 1), 'Minister of Justice in Morocco from 2007 to 2010.');
  assert.equal(lineOfOffices([{ office: 'Member of the House of Representatives of Morocco', from: 2016 }]), 'Member of the House of Representatives of Morocco, a seat taken in 2016.');
});

test('an office that names its country stands in the line of a person whom a birth or a death ties here', () => {
  assert.equal(saysWhere('King of Portugal'), true);
  assert.equal(saysWhere('member of the French National Assembly'), true);
  assert.equal(saysWhere('Knesset member'), true);
  assert.equal(saysWhere('president'), false);
  assert.equal(saysWhere('President of the Sahrawi Arab Democratic Republic'), false);
  assert.equal(saysWhere('Member of the Reial Acadèmia de Bones Lletres de Barcelona'), false);
  assert.equal(lineOfPerson({ offices: [], abroad: [{ office: 'King of Portugal', from: 1557, to: 1578 }], work: ['politician'], died: 'Ksar el-Kebir', end: { y: 1578, p: 'day' }, living: false }),
    'King of Portugal from 1557 to 1578, died in Ksar el-Kebir in 1578.');
});

test('the text of a living person is read whole for a charge', () => {
  assert.equal(chargeIn(['An Example is a journalist. In 2019 the police arrested others, and the writer was sentenced.'], /\bsentenced\b/), 'sentenced');
  assert.equal(chargeIn(['An Example is a journalist.'], /\bsentenced\b/), undefined);
});

test('one office in two spellings is one, a term inside a longer one says nothing more, and the tie is not said twice', () => {
  assert.equal(lineOfOffices([{ office: 'Mayor of Thiais', from: 1983, to: 2020 }, { office: 'mayor of Thiais', from: 1989, to: 1995 }]), 'Mayor of Thiais from 1983 to 2020.');
  const line = 'Prime Minister of Morocco from 2011 to 2017.';
  assert.equal(lineOfItsOwn(line, 'Prime Minister of Morocco from 2011 to 2017', line, 'politician'), 'Politician, Prime Minister of Morocco from 2011 to 2017.');
});
