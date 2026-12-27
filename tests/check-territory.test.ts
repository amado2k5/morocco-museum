// The built-site check of the standing note on Western Sahara.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flagHolders } from '../tools/ingest/lib/frame.ts';
import { holderProblems, MARK, recordProblems, strayNotes, territoryProblems, textProblems } from '../tools/check/territory.ts';
import { territoryParts } from '../site/templates/territory.ts';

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

// A wide unit is not its point: the province of the review has its point north of the parallel and a commune south of it.
const FLAGGED = { flags: ['western-sahara'] };
const units = () => [
  { id: 'place/region', rel: [] as [string, string][], geo: [28.9, -10.0] },
  { id: 'place/province', rel: [['located_in', 'place/region']] as [string, string][], geo: [28.6, -9.4] },
  { id: 'place/north', rel: [['located_in', 'place/province']] as [string, string][], geo: [28.0, -9.3] },
  { id: 'place/south', rel: [['located_in', 'place/province']] as [string, string][], geo: [27.4, -9.0], ...FLAGGED },
  { id: 'place/other-province', rel: [['located_in', 'place/region']] as [string, string][], geo: [29.0, -10.1] },
  { id: 'monument/fort', rel: [['located_in', 'place/south']] as [string, string][], ...FLAGGED },
];

test('a place that holds a flagged place and has no flag is a problem of the records', () => {
  const found = holderProblems(units());
  assert.deepEqual(found.map((p) => p.file), ['place/province']);
  assert.match(found[0]!.message, /holds place\/south/);
  // A record of another class in a flagged place says nothing about the place.
  assert.deepEqual(holderProblems([{ id: 'place/a' }, { id: 'monument/m', flags: ['western-sahara'], rel: [['located_in', 'place/a']] }]), []);
});

test('the tool of the places gives the flag to each unit above a flagged place, and to no other', () => {
  const recs = units() as { id: string; flags?: string[]; rel: [string, string][] }[];
  assert.deepEqual(flagHolders(recs), ['place/province', 'place/region']);
  assert.deepEqual(recs.filter((r) => r.flags?.includes('western-sahara')).map((r) => r.id), ['place/region', 'place/province', 'place/south', 'monument/fort']);
  assert.deepEqual(holderProblems(recs), []);
  // A second run changes nothing, and a ring of two places that hold each other ends.
  assert.deepEqual(flagHolders(recs), []);
  const ring = [{ id: 'place/a', rel: [['located_in', 'place/b']] as [string, string][], ...FLAGGED }, { id: 'place/b', rel: [['located_in', 'place/a']] as [string, string][] }];
  assert.deepEqual(flagHolders(ring), ['place/b']);
  // A flag that the record has already keeps its place in the sorted list.
  const more = [{ id: 'place/low', rel: [['located_in', 'place/up']] as [string, string][], ...FLAGGED }, { id: 'place/up', flags: ['rough-position'] }];
  flagHolders(more);
  assert.deepEqual(more[1]!.flags, ['rough-position', 'western-sahara']);
});

test('the note names the part of a unit that lies in the territory, and names none for a unit that lies in it whole', () => {
  const recs = units().filter((r) => r.id.startsWith('place/')).map((r) => ({ ...r, cls: 'place', label: r.id.slice(6), url: `/${r.id}/` }));
  flagHolders(recs);
  const store = { byClass: new Map([['place', recs]]) } as never;
  const parts = (id: string) => territoryParts(store, recs.find((r) => r.id === id) as never).map((x) => `${x.partly ? 'a part of ' : ''}${x.place.id}`);
  assert.deepEqual(parts('place/province'), ['place/south']);
  assert.deepEqual(parts('place/region'), ['a part of place/province']);
  assert.deepEqual(parts('place/south'), []);
  assert.deepEqual(parts('place/north'), []);
  // A unit whose places all lie in the territory lies in it whole; a place with no position says nothing.
  const whole = [
    { id: 'place/w', cls: 'place', label: 'w', rel: [], geo: [25, -14], ...FLAGGED },
    { id: 'place/w1', cls: 'place', label: 'w1', rel: [['located_in', 'place/w']], geo: [25, -14], ...FLAGGED },
    { id: 'place/w2', cls: 'place', label: 'w2', rel: [['located_in', 'place/w']] },
  ];
  assert.deepEqual(territoryParts({ byClass: new Map([['place', whole]]) } as never, whole[0] as never), []);
});

test('a point south of the parallel needs the flag', () => {
  const line = "Commune of Morocco's administrative division of 2015, in Aousserd Province.";
  assert.deepEqual(recordProblems([{ id: 'place/a', geo: [23.7, -15.9], desc: line, ...FLAGGED }, { id: 'place/tah', geo: [27.67198, -12.95], desc: 'x' }, { id: 'place/fez', geo: [34, -5], desc: 'x' }]), []);
  const found = recordProblems([{ id: 'place/a', geo: [23.7, -15.9], desc: line }]);
  assert.match(found[0]!.message, /lies south of the parallel of 27°40′, and the record has not the flag/);
});

test('the line of a flagged record names the owner of the division', () => {
  const line = (desc: string) => recordProblems([{ id: 'place/a', geo: [27.15, -13.2], desc, ...FLAGGED }]).length;
  // The lines that the fresh review of Set 4 quotes.
  for (const old of ['City in Laâyoune Province; a commune of the administrative division.', 'Settlement in Laâyoune Province.', "Province of Morocco's administrative division, in the region of Guelmim-Oued Noun."]) assert.equal(line(old), 1, old);
  assert.equal(line("Settlement in Laâyoune Province of Morocco's administrative division of 2015."), 0);
});

test('a page with the note whose record has no flag is a problem; the page of the marked land is not', () => {
  const [pages] = site({ 'place/fez/': WITH, 'place/meknes/': '<h1>Meknes</h1>', [`${LAND}/`]: WITH });
  assert.deepEqual(strayNotes(['place/fez', 'place/meknes', 'place/no-page', LAND], [LAND], pages).map((p) => p.file), ['dist/place/fez/index.html']);
});

test('a text of islam.museum that names the territory needs the flag', () => {
  const rec = (summary: string, more = {}) => ({ id: 'person/x', own: 'im' as const, label: 'X', x: { summary }, ...more });
  assert.match(textProblems([rec('He built the town of Smara.')])[0]!.message, /names "Smara"/);
  assert.deepEqual(textProblems([rec('He built the town of Smara.', { flags: ['western-sahara'] })]), []);
  assert.deepEqual(textProblems([rec('Khalifa over the southern provinces under Hassan I.')]), [], 'the south of the country in the nineteenth century: a reader decides');
  assert.deepEqual(textProblems([rec('He built Smara.', { own: undefined })]), [], 'the other tools set the flag by the statements');
});
