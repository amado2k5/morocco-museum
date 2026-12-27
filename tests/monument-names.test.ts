// The names of the monuments of Wikidata, and the lines between the parts of a page (work order 05).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countsIn } from '../tools/check/claims.ts';
import { countFinder } from '../tools/check/counts.ts';
import { pairedBrackets, tidyLabel } from '../tools/ingest/lib/plain-names.ts';
import { placeInDescription } from '../tools/ingest/lib/tellapart.ts';

test('a label loses its slips of the keyboard and keeps its words', () => {
  assert.equal(tidyLabel('Aoulouz  dam '), 'Aoulouz dam');
  assert.equal(tidyLabel('Great Mosque ( Taza )'), 'Great Mosque (Taza)');
  assert.equal(tidyLabel('Bab Bou Jeloud'), 'Bab Bou Jeloud');
});

test('the brackets of a name stand in pairs', () => {
  assert.equal(pairedBrackets('(كنيسة سانت بيرنارد (الجديدة'), 'كنيسة سانت بيرنارد (الجديدة)');
  assert.equal(pairedBrackets('كنيسة (الجديدة)'), 'كنيسة (الجديدة)');
  assert.equal(pairedBrackets('(كنيسة'), 'كنيسة');
  assert.equal(pairedBrackets('كنيسة) الجديدة'), 'كنيسة الجديدة');
});

test('the place of a description comes without the full stop of its sentence', () => {
  assert.equal(placeInDescription('Mosque in Rabat.'), 'Rabat');
  assert.equal(placeInDescription('Mosque in Meknes, Morocco'), 'Meknes');
});

test('a run of parts between two words is one border, however many parts it has', () => {
  const find = countFinder(['earthquake']);
  for (const gap of [' | ', ' | | ', ' | | | ', ' | | | | ']) assert.deepEqual(find(`Source: Wikidata${gap}2019 Midelt earthquake | Earthquake`).map((x) => x.sentence), ['2019 Midelt earthquake']);
  assert.equal(countsIn('It has 312 monuments.').length, 1);
});
