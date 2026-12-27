// The names of the monuments of Wikidata, and the lines between the parts of a page (work order 05).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countsIn } from '../tools/check/claims.ts';
import { countFinder } from '../tools/check/counts.ts';
import { pairedBrackets, tidyLabel } from '../tools/ingest/lib/plain-names.ts';
import { withinReader } from '../tools/ingest/lib/fixes.ts';
import { lineOfMonument } from '../tools/ingest/lib/wd-slice.ts';
import { placeInDescription } from '../tools/ingest/lib/tellapart.ts';

test('a label loses its slips of the keyboard and keeps its words', () => {
  assert.equal(tidyLabel('Aoulouz  dam '), 'Aoulouz dam');
  assert.equal(tidyLabel('Great Mosque ( Taza )'), 'Great Mosque (Taza)');
  assert.equal(tidyLabel('Bab Bou Jeloud'), 'Bab Bou Jeloud');
  assert.equal(tidyLabel('Mausoleum of Al-Mu&#39;tamid'), "Mausoleum of Al-Mu'tamid");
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

test('the line of a monument names its founder and the ruler who built it later', () => {
  assert.equal(lineOfMonument('madrasa', 'madrasa', 'Marrakech', undefined, { founded: ['A'], commissioned: ['B'] }), 'Madrasa in Marrakech, founded by A, commissioned by B.');
  assert.equal(lineOfMonument('madrasa', 'madrasa', 'Marrakech', undefined, { founded: ['A'], commissioned: ['A'] }), 'Madrasa in Marrakech, founded by A.');
});

test('a row moves a thing to the unit that holds it, and a row that finds nothing stops the run', () => {
  type E = Parameters<ReturnType<typeof withinReader>['apply']>[0];
  const mine = { q: 'Q1', en: 'Mine', c: { P131: ['Q2'] } } as unknown as E, unit = { q: 'Q3', en: 'Tinghir', c: {} } as unknown as E;
  const row = ['Q1', 'Mine', 'Q2', 'Q3', 'Tinghir', 'why'];
  const r = withinReader([row]);
  r.apply(mine); r.apply(unit); r.done();
  assert.deepEqual(mine.c.P131, ['Q3']);
  assert.throws(() => { const x = withinReader([row]); x.apply(unit); x.done(); }, /does not stand in Q2/);
  assert.throws(() => withinReader([row]).apply({ q: 'Q1', en: 'Other', c: {} } as unknown as E), /expects the label/);
});
