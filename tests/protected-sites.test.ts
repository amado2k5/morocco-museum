// The official lists of protected sites (work order 05): how a row is read, what it joins, and what the pages say of it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { applyProtection, layerLines, protectionSentence, readProtection } from '../site/lib/protection.ts';
import { dataFiles, dataSources, termsOf } from '../site/lib/licence.ts';
import type { R, Store } from '../site/lib/store.ts';
import { gapProblems, gapsFile } from '../tools/ingest/lib/gaps.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { actInEnglish, foldArabic, gazetteNumber, inNamesFile, listedSitesProblems, numberInOrder, protectionOf, protectionsOf, rowKey, SiteIndex, townOfList, type ListedSites, type ListRow, type NameLine } from '../tools/ingest/lib/protected-sites.ts';

const row = (over: Partial<ListRow> = {}): ListRow => ({ site: 'باب القصب', province: 'فاس', kind: 'listed', kind_ar: 'التقييد', act: 'ظهير بتاريخ 19 نونبر 1920', dates: ['1920-11-19'], gazette: 'ج . ر، رقم 423 في 30 نونبر 1920', ...over });

test('an act has its English word and its number, and a cell that is no act has none', () => {
  assert.equal(actInEnglish('ظهير بتاريخ 19 نونبر 1920'), 'dahir');
  assert.equal(actInEnglish('قرار رقم 2345,16 الصادر في30 شعبان 1437 (06 يونيو 2016)'), 'order no. 2345.16');
  assert.equal(actInEnglish('قرار وزيري رقم 2-57-1145 بتاريخ 12 غشت 1957'), 'vizirial order no. 2-57-1145');
  assert.equal(actInEnglish('قرار وزيري بتاريخ 16 أكتوبر 1948'), 'vizirial order');
  assert.equal(actInEnglish('مرسوم بتاريخ 30 غشت 1940'), 'decree');
  assert.equal(actInEnglish('ج . ر، رقم 370 في 24 نوفمبر 1919'), 'the act in the Bulletin officiel no. 370');
  assert.equal(actInEnglish('1919'), undefined);
  assert.equal(gazetteNumber('ج . ر، رقم 1557 في 28 غشت 1942 ج . ر، رقم 1919 في 05 غشت 1949'), '1557');
});

test('a row with an open procedure is not called protected', () => {
  assert.deepEqual(protectionOf(row()), { kind: 'listed', act: 'dahir', date: '1920-11-19', gazette: '423' });
  assert.deepEqual(protectionOf(row({ kind: 'open' })), { why: 'open' });
  assert.ok('why' in protectionOf(row({ dates: [] })));
});

test('a number that was typed from right to left stands in its order, and an impossible one is left out', () => {
  assert.equal(numberInOrder('مرسوم رقم 452-97-2 بتاريخ 04 يوليو 1997'), '2-97-452');
  assert.equal(numberInOrder('قرار وزيري رقم 2-57-1145 بتاريخ 12 غشت 1957'), '2-57-1145');
  assert.equal(numberInOrder('قرار رقم 135- 99 -1 بتاريخ فاتح مارس 1999'), '1-99-135');
  assert.equal(numberInOrder('مرسوم رقم 199-00-2 بتاريخ 07 فبراير 2001'), '2-00-199', 'the number is of the year before the act');
  assert.equal(numberInOrder('مرسوم 147-30-2 بتاريخ 13 نوفمبر 2003'), null);
  assert.equal(actInEnglish('مرسوم 147-30-2 بتاريخ 13 نوفمبر 2003'), 'decree');
  assert.equal(actInEnglish('مرسوم 453-00-2 بتاريخ 08 يونيو 2000'), 'decree no. 2-00-453', 'the word for "number" is missing');
  assert.equal(numberInOrder('قرار رقم 2345,16 الصادر في 06 يونيو 2016'), undefined);
});

test('a row with several acts gives every one of them, and an act that only opens an inquiry is none', () => {
  const two = row({ act: 'ظهير بتاريخ 06 يونيو 1914 يقضي بترتيب بعض الأجزاء من القصبة ظهير بتاريخ 10 أبريل 1944 يقضي بترتيب البقايا', dates: ['1914-06-06', '1944-04-10'], gazette: 'ج . ر، رقم 86 في 19 يونيو 1914' });
  assert.deepEqual(protectionsOf(two), [{ kind: 'listed', act: 'dahir', date: '1914-06-06', gazette: '86' }, { kind: 'listed', act: 'dahir', date: '1944-04-10' }]);
  const palms = row({ act: 'ظهير بتاريخ 25 مارس 1929 مرسوم رقم 400-56-2 سنة 1956', dates: ['1929-03-25'], gazette: 'رقم 860 رقم 2280' });
  assert.deepEqual(protectionsOf(palms), [{ kind: 'listed', act: 'dahir', date: '1929-03-25', gazette: '860' }, { kind: 'listed', act: 'decree no. 2-56-400', date: '1956', gazette: '2280' }]);
  const inquiry = row({ act: 'ظهير بتاريخ 09 دجنبر 1947 ظهير بتاريخ 13 فبراير 1958 القاضي باحراء البحت من اجل تغيير قرار الترتيب السابق', dates: ['1947-12-09', '1958-02-13'], gazette: '' });
  assert.deepEqual(protectionsOf(inquiry), [{ kind: 'listed', act: 'dahir', date: '1947-12-09' }]);
  assert.throws(() => protectionsOf(row({ act: 'ظهير بتاريخ 1 ظهير بتاريخ 2', dates: ['1947-12-09'] })), /Read the row/);
  assert.equal((protectionsOf(row()) as unknown[]).length, 1);
});

test('a row joins a record only inside its province, and two records of one name wait for a reader', () => {
  const ix = new SiteIndex([{ id: 'monument/a', province: 'place/p1', names: ['بابُ القَصَب'] }, { id: 'monument/b', province: 'place/p2', names: ['باب القصب'] }, { id: 'monument/c', names: ['باب آخر'] }]);
  assert.deepEqual(ix.find('place/p1', 'باب القصـب'), ['monument/a']);
  assert.deepEqual(ix.find('place/p3', 'باب القصب'), []);
  assert.deepEqual(new SiteIndex([{ id: 'monument/a', province: 'p', names: ['دار'] }, { id: 'monument/b', province: 'p', names: ['دار'] }]).find('p', 'دار'), ['monument/a', 'monument/b']);
  assert.equal(foldArabic('المدرسة  العطّارين'), foldArabic('المدرسه العطارين'));
});

test('a name of the French file in another town joins nothing', () => {
  const lines: NameLine[] = [{ qid: 'Q1', label_ar: 'باب القصب', label_en: 'Reed Gate', lists: [{ list: "Liste des monuments d'El Jadida", revision: 1 }] }];
  assert.equal(townOfList("Liste des monuments d'El Jadida"), 'El Jadida');
  assert.equal(townOfList('Liste des monuments de Fès'), 'Fès');
  const town = (t: string): string | undefined => ({ 'El Jadida': 'place/p1' })[t];
  assert.equal(inNamesFile(lines, row(), 'place/p1', town).length, 1);
  assert.equal(inNamesFile(lines, row(), 'place/p2', town).length, 0);
});

test('a hand-read join has its evidence and stands once', () => {
  const j = { province: 'فاس', site: 'موقع', to: 'Q1', label: 'Site', ar: 'موقع' };
  assert.deepEqual(listedSitesProblems({ about: '', provinces: {}, joins: [j] }), []);
  assert.equal(listedSitesProblems({ about: '', provinces: {}, joins: [j, j] }).length, 1);
  assert.equal(listedSitesProblems({ about: '', provinces: {}, joins: [{ ...j, ar: '' }] }).length, 1);
  assert.equal(listedSitesProblems({ about: '', provinces: {}, joins: [{ ...j, ar: '', none: 'no Arabic name' }] }).length, 0);
  assert.equal(listedSitesProblems({ about: '', provinces: {}, joins: [{ ...j, kind: 'gate' }] }).length, 1);
  assert.equal(rowKey('سلا', 'قيساريـة  سلا'), 'سلا|قيسارية سلا');
  const file = JSON.parse(readFileSync(join(ROOT, 'schema', 'listed-sites.json'), 'utf8')) as ListedSites;
  assert.deepEqual(listedSitesProblems(file), []);
});

test('the layer says one of two sentences, with the list as its source, and the open data of the record stay without it', () => {
  assert.equal(protectionSentence({ kind: 'classified', act: 'dahir', date: '1920-11-19' }), 'Classified by dahir of 19 November 1920');
  assert.equal(protectionSentence({ kind: 'listed', act: 'order no. 2345.16', date: '2016-06-06' }), 'Listed by order no. 2345.16 of 6 June 2016');
  const make = (id: string, over: object): R => ({ id, names: [], facts: [], src: [], label: id, url: `/${id}/`, prov: { by: 'test', v: 1 }, ...over }) as unknown as R;
  const open = make('source/open', { kind: 'dataset', lic: 'cc0' }), lists = make('source/lists', { kind: 'dataset', lic: 'odbl' }), m = make('monument/a', { kind: 'gate', src: [{ id: 'source/open' }] });
  const byId = new Map([open, lists, m].map((r) => [r.id, r]));
  const store = { byId, byClass: new Map([['monument', [m]]]), schema: { licences: { cc0: { label: 'CC0' }, odbl: { label: 'ODbL 1.0', attribution: true, share_alike: true } } } } as unknown as Store;
  applyProtection(byId, { v: 1, src: [{ id: 'source/lists', loc: 'a.doc' }], rows: [{ id: 'monument/a', ar: 'باب', kind: 'listed', act: 'dahir', date: '1920-11-19', gazette: '423', s: 0 }] });
  assert.deepEqual(m.facts, [{ k: 'protection', v: 'Listed by dahir of 19 November 1920', s: 1 }, { k: 'gazette', v: 'Bulletin officiel no. 423', s: 1 }]);
  assert.deepEqual(dataSources(store, m).map((s) => s.id), ['source/open', 'source/lists'], 'the page credits the list');
  assert.equal(termsOf(store, m), 'cc0');
  assert.deepEqual(dataFiles(store).map((f) => f.name), ['monument.jsonl.gz']);
  assert.throws(() => applyProtection(byId, { v: 1, src: [{ id: 'source/lists' }], rows: [{ id: 'monument/none', ar: 'باب', kind: 'listed', act: 'dahir', date: '1920', s: 0 }] }), /no record monument\/none/);
});

test('the files of the museum: every row has a record or a page of its province and a row in schema/gaps.json, and no record says more of a protection', () => {
  const layer = readProtection();
  assert.ok(layer.rows.length > 90);
  const sites = gapsFile().sites!;
  const pages = readdirSync(join(ROOT, 'derived', 'protected')).flatMap((f) => (JSON.parse(readFileSync(join(ROOT, 'derived', 'protected', f), 'utf8')) as { rows: { ar: string; date: string }[] }).rows.map((r) => ({ ...r, f })));
  // A site with two acts has two rows on the page and one row in the list of gaps. A site that stands in the list twice has two there.
  const open = new Set(sites.filter((r) => /Latin letters/.test(r[2]!)).map((r) => `${r[0]!.slice(6)}.json ${rowKey('', r[1]!)}`)), shown = new Set(pages.map((r) => `${r.f} ${rowKey('', r.ar)}`));
  assert.deepEqual([...open].filter((x) => !shown.has(x)), []);
  assert.deepEqual([...shown].filter((x) => !open.has(x)), []);
  assert.ok(pages.length >= open.size);
  assert.equal(layerLines().length, layer.rows.length + pages.length);
  assert.equal(gapProblems({ about: '', subjects: [], left: [], sites: [['place/none', 'باب', 'No name in Latin letters in a source.']] }, { ids: new Set(), byWikidata: new Map(), joined: new Map() }).length, 1);
  for (const f of readdirSync(join(ROOT, 'data', 'monument'))) assert.doesNotMatch(readFileSync(join(ROOT, 'data', 'monument', f), 'utf8'), /"k":"protection"/);
});
