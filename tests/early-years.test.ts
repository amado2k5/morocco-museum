import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { CHAPTERS, FIRST_DATED_YEAR, chapterPrecision } from '../tools/ingest/lib/chronology.ts';
import { guardEarlyYears } from '../tools/ingest/lib/early-years.ts';
import { waitFor } from './lib/records.ts';

const wd = [{ id: 'source/wikidata', ref: 'Q90000001' }], museum = [{ id: 'source/a-museum' }];

// The first year that the chapters hold to be exact. The test reads it from the model and does not repeat it.
const CHAPTER_SURE = (() => {
  const years = CHAPTERS.flatMap((c) => [c.start, c.end]).filter((y): y is number => typeof y === 'number').sort((a, b) => a - b);
  for (let y = years[0]; y <= years[years.length - 1]; y++) if (chapterPrecision(y) === 'year') return y;
  throw new Error('no year of the chapters is exact');
})();
// The first year that an event or a life may have exactly (decision D42).
const SURE = FIRST_DATED_YEAR;

test('the chapters have a first sure year, and every year before it is an approximate one', () => {
  assert.equal(chapterPrecision(CHAPTER_SURE), 'year');
  assert.equal(chapterPrecision(CHAPTER_SURE - 1), 'circa');
});

test('a battle of the Roman record keeps its day, though the boundary of its chapter is approximate', () => {
  assert.ok(SURE < CHAPTER_SURE, 'an event is dated earlier than a chapter boundary');
  const battle = { start: { y: CHAPTER_SURE - 1, m: 4, d: 6, p: 'day', s: 0 }, src: wd };
  assert.equal(guardEarlyYears(battle), 0);
  assert.deepEqual(battle.start, { y: CHAPTER_SURE - 1, m: 4, d: 6, p: 'day', s: 0 });
  assert.equal(guardEarlyYears({ start: { y: SURE, p: 'year' }, src: wd }), 0);
  assert.equal(guardEarlyYears({ start: { y: SURE - 1, p: 'year' }, src: wd }), 1);
});

test('a year before the first sure year from Wikidata is an approximate one, also when it has a day', () => {
  const battle = { start: { y: SURE - 1400, m: 4, d: 16, p: 'day', s: 0 }, src: wd };
  assert.equal(guardEarlyYears(battle), 1);
  assert.deepEqual(battle.start, { y: SURE - 1400, p: 'circa', s: 0 });
  const king = { start: { y: SURE - 300, p: 'century' }, end: { y: SURE - 1, p: 'year' }, src: wd };
  assert.equal(guardEarlyYears(king), 1);
  assert.deepEqual([king.start.p, king.end.p], ['century', 'circa']);
});

test('a later year, and the years of a museum, stay as they are', () => {
  assert.equal(guardEarlyYears({ start: { y: SURE, p: 'year' }, src: wd }), 0);
  assert.equal(guardEarlyYears({ start: { y: SURE + 1400, m: 4, d: 16, p: 'day' }, src: wd }), 0);
  assert.equal(guardEarlyYears({ start: { y: SURE - 1300, p: 'year' }, end: { y: SURE - 1200, p: 'year' }, src: museum }), 0);
});

test('no record says an exact early year on the word of Wikidata',
  waitFor('person', 'event', 'monument', 'state', 'topic', 'group', 'work'), () => {
    const left: string[] = [];
    for (const r of allRecords(['person', 'event', 'monument', 'state', 'topic', 'group', 'work'])) {
      if (guardEarlyYears(structuredClone(r) as unknown as Record<string, unknown>)) left.push(r.id);
    }
    assert.deepEqual(left, []);
  });
