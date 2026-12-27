import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEFORE_CONQUEST, begunOutsideLife, oddFact, outsideLife } from '../tools/ingest/lib/odd-facts.ts';

// The year that the rule of the public life names. It is the first year of the chapter of the Arab conquest.
const YEAR = new RegExp(String(BEFORE_CONQUEST));

test('a list, a word for our own time and a trait of a person are no facts of a thing', () => {
  assert.match(oddFact('monument', { k: 'part of', v: 'list of World Heritage in Danger' })!, /list/);
  assert.match(oddFact('person', { k: 'part of', v: 'Gottbegnadeten list' })!, /list/);
  assert.match(oddFact('event', { k: 'period', v: '2005-2006 one-year-period' })!, /date/);
  assert.match(oddFact('event', { k: 'period', v: 'newest history' })!, /date/);
  assert.match(oddFact('topic', { k: 'occupation', v: 'necropolis scholar' })!, /topic/);
  assert.match(oddFact('holder', { k: 'citizenship', v: 'France' })!, /holder/);
  assert.match(oddFact('group', { k: 'elevation', v: 32 })!, /group/);
});

test('what a visitor can use stays', () => {
  assert.equal(oddFact('person', { k: 'occupation', v: 'scribe' }), undefined);
  assert.equal(oddFact('person', { k: 'part of', v: 'companions of the Prophet' }), undefined);
  assert.equal(oddFact('place', { k: 'population', v: 1200 }), undefined);
  assert.equal(oddFact('monument', { k: 'elevation', v: 78 }), undefined);
  assert.equal(oddFact('event', { k: 'period', v: 'Late Bronze Age' }), undefined);
  assert.equal(oddFact('monument', { k: 'part of', v: 'Pachomian monasteries' }), undefined);
});

test('nobody spoke Arabic here before the Arab conquest, and a person of the caliphate did', () => {
  assert.match(oddFact('person', { k: 'language', v: 'Arabic' }, -1500)!, /Arabic/);
  assert.match(oddFact('person', { k: 'language', v: 'Moroccan Arabic' }, 540)!, /Arabic/);
  assert.equal(oddFact('person', { k: 'language', v: 'Arabic' }, 833), undefined);
  assert.equal(oddFact('person', { k: 'language', v: 'Arabic' }), undefined);
  assert.equal(oddFact('person', { k: 'language', v: 'Old Arabic' }, -30), undefined);
  assert.equal(oddFact('person', { k: 'language', v: 'Latin' }, 540), undefined);
});

test('a queen consort is no queen regnant, and a queen who ruled keeps the word', () => {
  assert.match(oddFact('person', { k: 'occupation', v: 'queen regnant' }, -1700, 'ancient Egyptian queen consort')!, /consort/);
  assert.match(oddFact('person', { k: 'office', v: 'queen regnant' }, undefined, 'Ancient Egyptian queen consort')!, /consort/);
  assert.equal(oddFact('person', { k: 'title', v: 'queen consort' }, -1700, 'ancient Egyptian queen consort'), undefined);
  assert.match(oddFact('person', { k: 'title', v: 'king' }, undefined, 'Ancient Egyptian queen consort')!, /consort/);
  assert.equal(oddFact('person', { k: 'title', v: 'king' }, 1951, 'King of Egypt'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'queen regnant' }, -1760, 'Egyptian queen regnant'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'queen regnant' }, -115, 'Queen of Egypt from 116–115 BC'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'queen regnant' }, -115), undefined);
});

test('a princess who was a priestess was no sovereign', () => {
  const wife = 'ancient Egyptian princess and priestess, God\'s Wife of Amun';
  assert.match(oddFact('person', { k: 'occupation', v: 'sovereign' }, -586, wife)!, /priestess/);
  assert.match(oddFact('person', { k: 'occupation', v: 'sovereign' }, -600, '6th century BC Egyptian princess, High Priest of Amun')!, /priestess/);
  assert.equal(oddFact('person', { k: 'office', v: 'God\'s Wife of Amun' }, -586, wife), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'sovereign' }, -30, 'Queen of Ptolemaic Kingdom of Egypt from 51 to 30 BCE'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'sovereign' }, -1186, 'Egyptian pharaoh of the 20th dynasty'), undefined);
});

test('no king, queen or vizier before the Arab conquest is a politician, unless the source describes a public life', () => {
  assert.match(oddFact('person', { k: 'occupation', v: 'politician' }, -2566, 'Fourth Dynasty ancient Egyptian pharaoh')!, YEAR);
  assert.match(oddFact('person', { k: 'occupation', v: 'statesperson' }, 217, 'Roman emperor from 211 to 217')!, YEAR);
  assert.match(oddFact('person', { k: 'occupation', v: 'politician' }, -2200)!, YEAR);
  // A person without years: the description says that the person is of antiquity.
  assert.match(oddFact('person', { k: 'occupation', v: 'statesperson' }, undefined, 'king of Mauretania')!, YEAR);
  assert.match(oddFact('person', { k: 'occupation', v: 'politician' }, undefined, 'ancient Berber king')!, YEAR);
  assert.match(oddFact('person', { k: 'occupation', v: 'politician' }, undefined, 'Numidian king (died 148 BC)')!, YEAR);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }, undefined, 'Moroccan politician'), undefined);
  // The year of the rule is the first year of the chapter of the conquest: the year before it is old, the year itself is not.
  assert.match(oddFact('person', { k: 'occupation', v: 'politician' }, BEFORE_CONQUEST - 1, 'king')!, YEAR);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }, BEFORE_CONQUEST, 'king'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }, -48, 'Ancient Roman politician, consul in 49 BCE'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'statesperson' }, -44, 'Roman general and dictator'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }, 682, 'Governor of Egypt'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }, undefined, 'Egyptian politician'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }, undefined, 'Prince of the Muhammad Ali dynasty'), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'politician' }), undefined);
  assert.equal(oddFact('person', { k: 'occupation', v: 'vizier' }, -1449, 'ancient Egyptian vizier'), undefined);
});

test('an office outside a life belongs to a namesake, and a marriage loses its impossible year only', () => {
  const life = [{ y: 1840, p: 'day' }, { y: 1914, p: 'day' }] as const;
  assert.equal(outsideLife(['held_office', 'topic/minister-of-public-works', { from: 1949, to: 1950 }], ...life), 'statement');
  assert.equal(outsideLife(['member_of', 'group/zamalek-sc', { from: 1920 }], { y: 1995, p: 'day' }), 'statement');
  assert.equal(outsideLife(['spouse_of', 'person/wahid-al-naqash', { from: 1937 }], { y: 1941, p: 'day' }), 'year');
  assert.equal(outsideLife(['held_office', 'topic/prime-minister-of-egypt', { from: 1891, to: 1893 }], ...life), undefined);
  assert.equal(outsideLife(['held_office', 'topic/pharaoh', { from: 1915 }], ...life), undefined, 'two sources count one year in two ways');
  assert.equal(outsideLife(['held_office', 'topic/pharaoh', { from: 1500 }], { y: 1600, p: 'century' }), undefined, 'a century is no year');
  assert.equal(outsideLife(['held_office', 'topic/pharaoh', { from: -1349, to: -1332 }], { y: -1370, p: 'year' }, { y: -1335, p: 'year' }), undefined, 'two chronologies');
  assert.equal(outsideLife(['member_of', 'holder/institut-degypte', { from: 1898, to: 1941 }], ...life), 'end');
  assert.equal(outsideLife(['held_office', 'topic/pasha', {}], ...life), undefined);
  assert.equal(outsideLife(['spouse_of', 'person/mohamed-ali-fattouh', { from: 1935, to: 1950 }], { y: 1926, p: 'day' }), 'year', 'a wedding at nine years');
  assert.equal(outsideLife(['held_office', 'topic/sultan-of-egypt', { from: 1421 }], { y: 1419, p: 'year' }), undefined, 'a sultan of two years');
  assert.equal(outsideLife(['died_in', 'place/cairo', { from: 1950 }], ...life), undefined);
});

test('a founder who died long before the building was begun is not named as its founder', () => {
  assert.equal(begunOutsideLife({ y: 1600, p: 'circa' }, { y: 1440, p: 'year' }, { y: 1540, p: 'year' }), true);
  assert.equal(begunOutsideLife({ y: 1261, p: 'year' }, undefined, { y: 1314, p: 'year' }), false);
  assert.equal(begunOutsideLife({ y: 1550, p: 'circa' }, undefined, { y: 1540, p: 'year' }), false, 'about 1550 may be 1540');
  assert.equal(begunOutsideLife({ y: 1550, p: 'year' }, undefined, { y: 1540, p: 'year' }), true);
  assert.equal(begunOutsideLife({ y: 1500, p: 'century' }, undefined, { y: 1410, p: 'year' }), false, 'a century is no year');
  assert.equal(begunOutsideLife({ y: 1200, p: 'year' }, { y: 1230, p: 'year' }, { y: 1290, p: 'year' }), true);
  assert.equal(begunOutsideLife(undefined, { y: 1230, p: 'year' }), false);
});
