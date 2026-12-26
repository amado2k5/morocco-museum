// The rules of the places tool (tools/ingest/lib/unit-rules.ts), on cases that are written here. The names and the
// numbers of the cases come from the fresh review of Set 4 where a case has one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Unit } from '../tools/ingest/lib/census.ts';
import { communeKind, communesWithDouars, isRural, urbanSumProblems } from '../tools/ingest/lib/unit-rules.ts';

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
