// 1 January by Wikidata is most often a year without a day (tools/ingest/lib/new-years-day.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysOf, yearsOf } from '../site/lib/calendar.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { dateFromHijriYear } from '../tools/ingest/lib/chronology.ts';
import { guardNewYearsDay, NEW_YEARS_NOTE } from '../tools/ingest/lib/new-years-day.ts';

const wd = [{ id: 'source/wikidata' }];
const day = (y: number, m = 1, d = 1) => ({ y, m, d, p: 'day' });

test('a birth on 1 January becomes its year, and the note keeps the day of the source', () => {
  const r = { id: 'person/a', start: day(1931), end: day(2009, 3, 4), src: wd };
  assert.equal(guardNewYearsDay(r), 1);
  assert.deepEqual(r.start, { y: 1931, p: 'year', note: NEW_YEARS_NOTE });
  assert.deepEqual(r.end, day(2009, 3, 4));
  assert.equal(guardNewYearsDay(r), 0, 'the second time nothing is left to do');
});

test('an old death and a work lose the day; a death of our time, an event and another source keep it', () => {
  assert.equal(guardNewYearsDay({ id: 'person/a', end: day(1674), src: wd }), 1);
  assert.equal(guardNewYearsDay({ id: 'work/a', start: day(1989), src: wd }), 1);
  assert.equal(guardNewYearsDay({ id: 'person/a', end: day(2015), src: wd }), 0);
  assert.equal(guardNewYearsDay({ id: 'event/a', start: day(1860), src: wd }), 0);
  assert.equal(guardNewYearsDay({ id: 'person/a', start: day(1931), src: [{ id: 'source/a-book' }] }), 0);
});

test('a bare year of our time is not called Julian, and an old day stays Julian', () => {
  const r = { id: 'person/a', start: { y: 1969, p: 'year', cal: 'julian' }, src: wd };
  assert.equal(guardNewYearsDay(r), 1);
  assert.deepEqual(r.start, { y: 1969, p: 'year' });
  assert.equal(guardNewYearsDay({ id: 'person/a', start: { y: 1873, m: 5, d: 12, p: 'day', cal: 'julian' }, src: wd }), 0);
});

test('such a birth stands on the page of its year and on no page of a day', () => {
  const r = { id: 'person/a', cls: 'person', label: 'A', start: { ...day(1931) } as { y: number; p?: 'year' }, src: wd };
  guardNewYearsDay(r);
  assert.deepEqual(yearsOf(r), [1931]);
  assert.deepEqual(daysOf(r), []);
});

test('a year of the Hijra without a month gives two years, and stands on no page of a year', () => {
  const d = dateFromHijriYear(1200)!;
  assert.equal(d.p, 'circa');
  assert.match(d.note!, /^AH 1200, which is 1785 to 1786$/);
  assert.deepEqual(yearsOf({ id: 'event/a', cls: 'event', label: 'A', start: d }), []);
});

test('no record of the museum gives such a day', () => {
  const left = [...allRecords(['person', 'work'])].filter((r) => r.own !== 'im' && guardNewYearsDay(structuredClone(r) as unknown as Record<string, unknown>)).map((r) => r.id);
  assert.deepEqual(left, []);
});
