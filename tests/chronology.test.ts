import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS, chapterForDate, chapterForYear, chapterNear, chapterOfState, chaptersInText, dateFromWikidata, endCannotBe, fitsDates, periodChapters, sharperDate, yearFor, yearOfHijriDeath }
  from '../tools/ingest/lib/chronology.ts';

test('there are twenty-one chapters, numbered in order; two are of deep time; each boundary names its source', () => {
  assert.equal(CHAPTERS.length, 21);
  CHAPTERS.forEach((c, i) => assert.equal(c.n, i + 1));
  assert.deepEqual(CHAPTERS.filter((c) => c.deep).map((c) => c.id), ['period/first-people', 'period/herders-farmers-rock-art']);
  for (const c of CHAPTERS) {
    assert.ok(c.src?.start?.label, `${c.id}: the first year has no source`);
    assert.ok(c.end == null || c.src?.end?.label, `${c.id}: the last year has no source`);
  }
  // No year between the first chapter and today is outside every chapter.
  for (let y = CHAPTERS[0]!.start; y <= 2030; y += y < -1000 ? 1000 : 1) assert.ok(chapterForYear(y), `the year ${y} is in no chapter`);
});

test('a year falls in the right chapter', () => {
  assert.equal(chapterForYear(-300000)?.id, 'period/first-people');
  assert.equal(chapterForYear(-5000)?.id, 'period/herders-farmers-rock-art');
  assert.equal(chapterForYear(-100)?.id, 'period/kingdom-of-mauretania');
  assert.equal(chapterForYear(39)?.id, 'period/kingdom-of-mauretania');
  assert.equal(chapterForYear(40)?.id, 'period/roman-tingitana');
  assert.equal(chapterForYear(800)?.id, 'period/idrisids-first-emirates');
  assert.equal(chapterForYear(1300)?.id, 'period/marinids');
  assert.equal(chapterForYear(1700)?.id, 'period/moulay-ismail-successors');
  assert.equal(chapterForYear(1930)?.id, 'period/protectorates');
  assert.equal(chapterForYear(2024)?.id, 'period/morocco-today');
});

test('where chapters overlap, the shorter one wins', () => {
  // The Almohad movement began in 1121, when the Almoravids still ruled; Marrakesh fell in 1147.
  assert.equal(chapterForYear(1130)?.id, 'period/almoravids');
  assert.equal(chapterForYear(1150)?.id, 'period/almohads');
  // The Marinids took Fes in 1248, before the last Almohad caliph died in 1269.
  assert.equal(chapterForYear(1250)?.id, 'period/almohads');
  assert.equal(chapterForYear(1420)?.id, 'period/wattasids-portuguese-coast');
  assert.equal(chapterForYear(1610)?.id, 'period/zawiyas-corsairs-first-alawis');
});

test('the day decides in the year in which one chapter followed another', () => {
  // The treaty of Fes was signed on 30 March 1912.
  assert.equal(chapterForDate({ y: 1912, m: 1, d: 15, p: 'day' })?.id, 'period/nineteenth-century-crises');
  assert.equal(chapterForDate({ y: 1912, m: 4, d: 17, p: 'day' })?.id, 'period/protectorates');
  // Hassan II died on 23 July 1999.
  assert.equal(chapterForDate({ y: 1999, m: 3, d: 1, p: 'day' })?.id, 'period/independence-hassan-ii');
  assert.equal(chapterForDate({ y: 1999, m: 7, d: 30, p: 'day' })?.id, 'period/morocco-today');
});

test('period words of museum records are read', () => {
  assert.deepEqual(chaptersInText('Almohad'), ['period/almohads']);
  assert.deepEqual(chaptersInText('Almoravid or Almohad'), ['period/almoravids', 'period/almohads']);
  assert.deepEqual(chaptersInText('Merinid dynasty'), ['period/marinids']);
  assert.deepEqual(chaptersInText('Neolithic'), ['period/herders-farmers-rock-art']);
  assert.deepEqual(chaptersInText('Mauretania Tingitana'), ['period/roman-tingitana']);
  assert.deepEqual(chaptersInText('Mauretanian kingdom'), ['period/kingdom-of-mauretania']);
  assert.deepEqual(chaptersInText(''), []);
});

test('a state stands in the chapter of its years', () => {
  assert.equal(chapterOfState('Almohad Caliphate', { y: 1121, p: 'year' }, { y: 1269, p: 'year' }), 'period/almohads');
  assert.equal(chapterOfState('Marinid Sultanate', { y: 1244, p: 'year' }, { y: 1465, p: 'year' }), 'period/marinids');
});

test('Wikidata times become dates; BCE years are negative; year 0 is refused', () => {
  assert.deepEqual(dateFromWikidata({ t: '+1147-00-00T00:00:00Z', p: 9 }), { y: 1147, p: 'year' });
  assert.equal(dateFromWikidata({ t: '-0146-00-00T00:00:00Z', p: 9 })?.y, -146);
  assert.equal(dateFromWikidata({ t: '+0000-00-00T00:00:00Z', p: 9 }), undefined);
  assert.equal(dateFromWikidata(undefined), undefined);
});

test('an end that cannot belong to its start is found, and a real long span is not', () => {
  const y = (n: number) => ({ y: n, p: 'year' as const });
  // The source had "+0715" for the end of a dynasty that began in 945 BCE, and "+1213" for a death.
  assert.equal(endCannotBe('state', 'dynasty', y(-945), y(715)), true);
  assert.equal(endCannotBe('person', 'person', y(-1300), y(1213)), true);
  // Real spans across the year 1: an era of 973 years, a dynasty of 275 years, a life of 76 years.
  assert.equal(endCannotBe('state', 'era', y(-332), y(641)), false);
  assert.equal(endCannotBe('state', 'dynasty', y(-305), y(-30)), false);
  assert.equal(endCannotBe('person', 'person', y(-63), y(14)), false);
  assert.equal(endCannotBe('person', 'person', y(-63), undefined), false);
  // A date that is not exact is as wide as its precision: born in the 1st century BCE, died in 36 CE.
  assert.equal(endCannotBe('person', 'person', { y: -100, p: 'century' }, y(36)), false);
  assert.equal(endCannotBe('person', 'person', { y: -100, p: 'century' }, { y: 100, p: 'century' }), false);
  assert.equal(endCannotBe('person', 'person', { y: -1300, p: 'millennium' }, y(1213)), true);
});

test('the name of a dynasty that ruled through several chapters gives all of them, and the dates choose', () => {
  const alawi = periodChapters('Alaouite');
  assert.equal(alawi.length, 7);
  assert.equal(alawi[0], 'period/zawiyas-corsairs-first-alawis');
  assert.equal(alawi[6], 'period/morocco-today');
  assert.deepEqual(periodChapters("'Alawi"), alawi);
  assert.deepEqual(periodChapters('Saadian'), ['period/saadians']);
  assert.deepEqual(periodChapters('Roman'), ['period/roman-tingitana']);
  assert.deepEqual(periodChapters(undefined), []);
});

test('a chapter is near a span of years when it comes within sixty years of it', () => {
  assert.ok(chapterNear('period/almohads', 1150, 1200));
  assert.ok(!chapterNear('period/roman-tingitana', 1150, 1200));
  assert.ok(chapterNear('period/marinids', 1150, 1200));
  assert.ok(!chapterNear('period/saadians', 1150, 1200));
  assert.ok(!chapterNear('period/none-such', 1, 2));
});

test('the year that stands for a wide date is the middle of the time that the date can mean', () => {
  assert.equal(yearFor({ y: 1147, p: 'year' }), 1147);
  assert.equal(yearFor({ y: 1905, p: 'decade' }), 1905);
  // "The 3rd millennium BCE" is stored as its first year or as its last one: the same time, and so the same chapter.
  assert.equal(yearFor({ y: -3000, p: 'millennium' }), yearFor({ y: -2001, p: 'millennium' }));
  assert.equal(chapterForYear(yearFor({ y: -2001, p: 'millennium' }))?.id, 'period/herders-farmers-rock-art');
});

test('a chapter must come near the dates of a record', () => {
  assert.ok(fitsDates('period/almohads', { y: 1150, p: 'year' }, { y: 1200, p: 'year' }));
  assert.ok(!fitsDates('period/almohads', { y: 1500, p: 'year' }, { y: 1550, p: 'year' }));
  assert.ok(fitsDates('period/almohads', undefined, undefined));
});

test('"born in the 13th century, died in 1260": the exact date stays, and two dates that cannot meet say nothing', () => {
  assert.equal(sharperDate({ y: 1300, p: 'century' }, { y: 1260, m: 10, d: 24, p: 'day' }), 'end');
  assert.equal(sharperDate({ y: 1300, p: 'century' }, { y: 1160, p: 'year' }), undefined);
  assert.equal(sharperDate({ y: 1300, p: 'year' }, { y: 1260, p: 'year' }), undefined);
  assert.equal(sharperDate({ y: -40, p: 'year' }, { y: -100, p: 'century' }), 'start');
});

test('the month of the Hijri year decides the year of a death', () => {
  assert.equal(yearOfHijriDeath("caliphs; died Dhu'l-Hijja 874 {cite:x p. 1}", 874), 1470);
  assert.equal(yearOfHijriDeath("died in Egypt, Rabi\u2019 I 264", 264), 877);
  assert.equal(yearOfHijriDeath('died 3 Ramadan 658', 658), 1260);
  // The text names another year, or no month: the table of years stays.
  assert.equal(yearOfHijriDeath("died Dhu'l-Hijja 873", 874), undefined);
  assert.equal(yearOfHijriDeath('died in 874', 874), undefined);
});
