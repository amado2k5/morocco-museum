import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterForDate, chapterForYear } from '../tools/ingest/lib/chronology.ts';

const day = (y: number, m: number, d?: number) => chapterForDate({ y, m, ...(d ? { d } : {}), p: d ? 'day' : 'month' })?.id;
test('in a year in which one chapter follows another, the day decides', () => {
  // The French-Moroccan declaration of independence has the date 2 March 1956.
  assert.equal(day(1956, 3, 1), 'period/protectorates');
  assert.equal(day(1956, 3, 3), 'period/independence-hassan-ii');
  // A date that is known to its month goes by the month, and the month of the change belongs to the later chapter.
  assert.equal(day(1912, 2), 'period/nineteenth-century-crises');
  assert.equal(day(1912, 3), 'period/protectorates');
  assert.equal(day(1912, 5), 'period/protectorates');
  // A life that began and ended in the year of the change stands in the chapter of its end.
  assert.equal(chapterForDate({ y: 1912, m: 1, d: 6, p: 'day' }, 1912, { y: 1912, m: 12, d: 9, p: 'day' })?.id, 'period/protectorates');
  // A year alone is the year of the later chapter.
  assert.equal(chapterForDate({ y: 1956, p: 'year' })?.id, 'period/independence-hassan-ii');
  assert.equal(chapterForDate({ y: 1999, p: 'year' })?.id, 'period/morocco-today');
});
test('a year in which one chapter ends and the next begins has a chapter, and a year before the first chapter has none', () => {
  assert.equal(chapterForYear(1757)?.id, 'period/sidi-mohammed-to-isly');
  assert.equal(chapterForYear(1844)?.id, 'period/nineteenth-century-crises');
  assert.equal(chapterForYear(-900000), undefined);
});
