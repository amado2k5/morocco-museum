// The built-site check of the standing note on Western Sahara.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARK, territoryProblems } from '../tools/check/territory.ts';

const WITH = `<aside class="notice territory" aria-labelledby="h-territory"><h2 ${MARK}>Western Sahara</h2></aside>`;
const site = (pages: Record<string, string>) => [
  (address: string) => pages[address] ?? null,
  (address: string) => Object.keys(pages).filter((p) => p.startsWith(address) && p !== address).sort(),
] as const;
const LAND = 'land/sahara-oued-noun-to-oued-eddahab';

test('a flagged record and the marked land with the note pass', () => {
  const [pages, under] = site({ 'place/laayoune/': WITH, [`${LAND}/`]: WITH, 'at/sahara-oued-noun-to-oued-eddahab/alawites/': WITH });
  assert.deepEqual(territoryProblems(['place/laayoune'], [LAND], pages, under), []);
});

test('a flagged record whose page has no note is a problem; a record with no page is not', () => {
  const [pages, under] = site({ 'place/laayoune/': '<h1>Laayoune</h1>', [`${LAND}/`]: WITH });
  const found = territoryProblems(['place/laayoune', 'person/below-the-floor'], [LAND], pages, under);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.file, 'dist/place/laayoune/index.html');
  assert.match(found[0]!.message, /does not carry the standing note/);
});

test('the land page and each page of the land in a chapter must carry the note', () => {
  const [pages, under] = site({ [`${LAND}/`]: '<h1>The Sahara</h1>', 'at/sahara-oued-noun-to-oued-eddahab/alawites/': '<h1>x</h1>', 'at/rif/alawites/': '<h1>y</h1>' });
  const files = territoryProblems([], [LAND], pages, under).map((p) => p.file);
  assert.deepEqual(files, [`dist/${LAND}/index.html`, 'dist/at/sahara-oued-noun-to-oued-eddahab/alawites/index.html']);
});

test('a marked land with no page is a problem', () => {
  const [pages, under] = site({});
  assert.match(territoryProblems([], [LAND], pages, under)[0]!.message, /made no page/);
});
