// The parts of the page of a place, of a land and of a chapter since 1956 (decision D74). The villages, the protected sites,
// the votes and the routes of al-Thurayya are invented here: their files come later.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { elections, listedPlaces, protectedOf, villagesOf } from '../site/lib/derived.ts';
import { spotOf } from '../site/lib/locator.ts';
import { isWide, km, neighboursOf, rankOf } from '../site/lib/neighbours.ts';
import type { Out } from '../site/lib/out.ts';
import { Notes } from '../site/lib/prose.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { axisPages, electionsSection } from '../site/templates/axes.ts';
import { marksMap, runs, whereWords } from '../site/templates/locator.ts';
import { hereByKind, kmWords, protectedSection, seeSection, sightsOf, thurayyaLine, villagesSection } from '../site/templates/place-parts.ts';
import { recordPage } from '../site/templates/record.ts';
import { electionProblems } from '../tools/check/records.ts';

const store = load();
const SRC = [{ id: 'source/hcp-census-2024', loc: 'trial' }];
const VOTE = { date: '1960', vote: 'x', source: 'source/hcp-census-2024', loc: 'table 1', says: 'Trial words of the source.' };
const at = (id: string) => store.byId.get(id)!;

test('the neighbours of a place are the six nearest of its rank or higher, and never a wide unit', () => {
  for (const id of ['place/fez', 'place/agdz', 'place/aarab-sebbah-gheris', 'place/mellah-of-fez']) {
    const r = at(id);
    const got = neighboursOf(store, r);
    const want = store.byClass.get('place')!.filter((x) => x !== r && x.geo && !x.below && !isWide(x) && rankOf(x) <= rankOf(r) && !x.flags?.includes('doubtful-position'))
      .map((x) => ({ id: x.id, km: km(r.geo as [number, number], x.geo as [number, number]) })).sort((a, b) => a.km - b.km || (a.id < b.id ? -1 : 1)).slice(0, 6);
    assert.deepEqual(got.map((x) => [x.r.id, x.km]), want.map((x) => [x.id, x.km]), id);
  }
  assert.deepEqual(neighboursOf(store, at('place/fez-prefecture')), []);
  assert.equal(Math.round(km([0, 0], [1, 0])), 111);
  assert.equal(kmWords(0.3), 'under 1 km');
  assert.equal(kmWords(28.6), '29 km');
});

test('the monuments of a place stand under "Here" by kind', () => {
  const html = recordPage(store, at('place/fez')).html;
  assert.match(html, /<h3>Here <span class="count">\d+<\/span><\/h3><h4 class="here-kind">Madrasas<\/h4>[\s\S]*<h4 class="here-kind">Mosques?<\/h4>/);
  assert.equal(String(hereByKind(store, [])), '');
});

test('a village without a page is a row of its commune: from a record below the floor and from the list', () => {
  const r = at('place/ternata');
  const low = { id: 'place/trial-douar', cls: 'place', kind: 'settlement', label: 'Trial Douar', names: [{ t: 'دوار', lang: 'ar', s: 0 }], facts: [{ k: 'population', v: 1250, at: '2024', s: 0 }], src: SRC, below: ['more'], parent: r.id, url: r.url, rel: [], inb: [] } as unknown as R;
  const s = { ...store, byId: new Map([...store.byId, [low.id, low]]), byClass: new Map([...store.byClass, ['place', [...store.byClass.get('place')!, low]]]) } as Store;
  const file = { v: 1 as const, commune: r.id, src: SRC, rows: [{ name: 'Another Douar', people: 40 }, { name: 'Trial Douar', id: 'place/trial-douar' }] };
  const html = String(villagesSection(s, r, new Notes(), file));
  assert.match(html, /Villages and douars <span class="count">3<\/span>/);
  assert.match(html, /data-record="place\/aghlan"[\s\S]*Another Douar<\/b> <span class="meta">40 people<\/span>[\s\S]*id="row-place-trial-douar"[\s\S]*<bdi lang="ar" dir="rtl">دوار<\/bdi> <span class="meta">1,250 people \(2024\)/);
  // The id says that a line is the record, and not the name: another line of that name is another village, and a row of its own.
  const two = String(villagesSection(s, r, new Notes(), { ...file, rows: [...file.rows, { name: 'Trial Douar', in: 'فخدة', people: 1 }] }));
  assert.match(two, /Villages and douars <span class="count">4<\/span>/);
  assert.equal(two.match(/<b class="t">Trial Douar<\/b>/g)?.length, 2);
  assert.match(two, /<span class="meta">1 person<\/span>/);
  assert.throws(() => villagesSection(s, r, new Notes(), { ...file, rows: [{ name: 'x', id: 'place/nowhere-x' }] }), /no record place\/nowhere-x/);
  assert.equal(String(villagesSection(store, at('place/fez-prefecture'), new Notes())), '');
});

test('the official list of a province: the Arabic word stands at the first use of each kind of protection, and the act has its date and source', () => {
  const rows = [{ ar: 'موقع أول', kind: 'classified' as const, act: 'Trial act', date: '1950-02-03' }, { ar: 'موقع ثان', kind: 'classified' as const, act: 'Trial act', date: '1951' }, { ar: 'موقع ثالث', kind: 'listed' as const, act: 'Trial act', date: '1952' }];
  const html = String(protectedSection(at('place/fez-prefecture'), new Notes(), { v: 1, province: 'place/fez-prefecture', src: SRC, rows }));
  assert.equal(html.match(/الترتيب/g)?.length, 1);
  assert.equal(html.match(/التقييد/g)?.length, 1);
  assert.match(html, /Protected sites of this province, from the official list <span class="count">3<[\s\S]*3 February 1950<sup class="cite">/);
});

test('al-Thurayya joins a place to others, with links where there is a record; an unknown record stops the build', () => {
  const file = { v: 1 as const, src: SRC, rows: [{ place: 'place/fez', to: 'Meknes', id: 'place/meknes' }, { place: 'place/fez', to: 'A bend' }, { place: 'place/sale', to: 'x' }] };
  assert.match(String(thurayyaLine(store, at('place/fez'), new Notes(), file)), /al-Thurayya joins this place to <a href="\/place\/meknes\/">Meknes<\/a><sup[\s\S]*<\/sup> and A bend<sup/);
  assert.equal(String(thurayyaLine(store, at('place/meknes'), new Notes(), file)), '');
  assert.throws(() => thurayyaLine(store, at('place/fez'), new Notes(), { ...file, rows: [{ place: 'place/fez', to: 'x', id: 'place/nowhere-x' }] }), /no record place\/nowhere-x/);
});

test('"Elections and referendums" stands on the two chapters since 1956 alone, each with the votes of its years', () => {
  const file = { v: 1 as const, about: 'Trial', rows: [{ ...VOTE, date: '2003-01-02', vote: 'Later trial vote' }, { ...VOTE, date: '1960-05', vote: 'Trial vote' }] };
  const one = String(electionsSection(store, { id: 'period/independence-hassan-ii' }, new Notes(), file));
  assert.match(one, /<th scope="row">May 1960<\/th><td>Trial vote<\/td><td><a href="\/source\/hcp-census-2024\/">[^<]+<\/a>, table 1<sup/);
  assert.doesNotMatch(one, /Later/);
  assert.match(String(electionsSection(store, { id: 'period/morocco-today' }, new Notes(), file)), /Later trial vote/);
  assert.equal(String(electionsSection(store, { id: 'period/marinids' }, new Notes(), file)), '');
});

test('"What to see" lists each monument and site of a unit once, by chapter in the order of time, with one map', () => {
  for (const id of ['place/fez-prefecture', 'land/fez-meknes-sais']) {
    const unit = at(id);
    const sights = sightsOf(store, unit);
    assert.ok(sights.length > 3 && sights.every((x) => !x.below));
    const html = String(seeSection(store, unit));
    for (const x of sights) assert.equal(html.split(`href="${x.url}"`).length, 2, x.id);
    assert.ok(html.indexOf('The Idrisids') < html.indexOf('The Marinids'));
    assert.equal(html.match(/<figure class="pm /g)?.length, 1);
  }
  assert.equal(String(seeSection(store, at('place/fez'))), '');
});

test('a chapter says how to cite it, as a record does', () => {
  const pages = new Map<string, string>();
  axisPages(store, { page: (url: string, html: string) => pages.set(url, html) } as unknown as Out);
  for (const c of store.chapters) assert.match(pages.get(`/${c.id}/`)!, new RegExp(`<h3>How to cite this page</h3><p class="cite-line">[\\s\\S]*/${c.id}/</p>`));
});

test('marks that would cover each other are one mark with their numbers, and a line joins points in their order', () => {
  assert.equal(runs([1, 2, 3, 5, 7, 8]), '1–3, 5, 7, 8');
  const map = String(marksMap([{ n: 1, at: [34, -5] }, { n: 2, at: [34.001, -5.001] }, { n: 3, at: [31, -8] }, { n: 4, at: [60, 60] }], 'Words.', [[[34, -5], [31, -8]]]));
  assert.deepEqual([...map.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]), ['1, 2', '3']);
  assert.equal(map.match(/<polyline/g)?.length, 1);
  assert.equal(String(marksMap([{ n: 1, at: [60, 60] }], 'Words.')), '');
});

test('the epicentre of an earthquake is a mark, with the source that gives it', () => {
  const quake = { ...at('event/2023-marrakesh-safi-earthquake'), geo: [31, -8.4], x: { ...at('event/2023-marrakesh-safi-earthquake').x, epicentre: { s: 0 } }, src: [{ id: 'source/usgs-al-haouz-earthquake-2023' }] } as unknown as R;
  const spot = spotOf(store, quake)!;
  assert.equal(spot.mark, 'dot');
  assert.match(whereWords({ spot }), /^The epicentre of the earthquake, as this source gives it: .*USGS/);
  assert.match(recordPage(store, quake).html, /class="pm-dot"[\s\S]*The epicentre of the earthquake/);
});

test('a list that does not keep its form stops the build, and each list of the museum has its place', () => {
  const root = mkdtempSync(join(tmpdir(), 'derived-'));
  try {
    for (const d of ['villages', 'protected']) mkdirSync(join(root, 'derived', d), { recursive: true });
    const write = (f: string, x: unknown) => writeFileSync(join(root, 'derived', f), JSON.stringify(x));
    write('villages/a.json', { v: 1, commune: 'place/a', src: SRC, rows: [{ name: 'A' }] });
    write('protected/a.json', { v: 1, src: SRC, rows: [{ ar: 'x', kind: 'open', act: 'y', date: '1950' }] });
    write('elections.json', { v: 1, about: 'Trial', rows: [{ ...VOTE, date: 'soon' }] });
    assert.equal(villagesOf('place/a', root)!.rows.length, 1);
    assert.equal(villagesOf('place/b', root), undefined);
    assert.throws(() => protectedOf('place/a', root), /"open" is not a kind of protection/);
    assert.throws(() => elections(root), /"soon" is not a date/);
    for (const [field, message] of [['source', /needs its source/], ['loc', /needs the place in its source/], ['says', /needs the words of its source/]] as const) {
      write('elections.json', { v: 1, about: 'Trial', rows: [{ ...VOTE, [field]: ' ' }] });
      assert.throws(() => elections(root), message);
      assert.match(electionProblems(root, new Set([VOTE.source])).map((p) => p.message).join(), message, 'the check `sources` says it too');
    }
    write('elections.json', { v: 1, about: 'Trial', rows: [VOTE] });
    assert.equal(elections(root)!.rows.length, 1);
    assert.deepEqual(electionProblems(root, new Set([VOTE.source])), []);
    assert.match(electionProblems(root, new Set())[0]!.message, /source\/hcp-census-2024 does not exist/);
    write('elections.json', { v: 1, rows: [VOTE] });
    assert.throws(() => elections(root), /"about"/);
  } finally { rmSync(root, { recursive: true }); }
  for (const folder of ['villages', 'protected'] as const) for (const id of listedPlaces(folder)) assert.ok(store.byId.has(id), id);
});
