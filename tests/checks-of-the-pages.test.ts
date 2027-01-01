// The checks `claims`, `scripts` and `deterministic`, the two new flags of `territory`, the lists of what must not be
// missed, and the sentence under the rulers of a state.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statedNumbers, typedFigures } from '../tools/check/claims.ts';
import { differences, volatileLines } from '../tools/check/deterministic.ts';
import { LOCATOR } from '../tools/ingest/lib/documents.ts';
import { DOOR_EXAMPLES, doorPictures, duePoints, isScan, unseenScans } from '../tools/check/launch.ts';
import { scriptProblems, subsets } from '../tools/check/scripts.ts';
import { flagProblems } from '../tools/check/territory.ts';
import { recordKeys } from '../tools/check/gaps.ts';
import { gapsFile, gapsText, subjectReader } from '../tools/ingest/lib/gaps.ts';
import { abroadIn, stateFile } from '../tools/ingest/lib/states.ts';
import { itemsOf, lostItems, mustFile, mustText, OWN_REASONS, sortItems, verdictOf } from '../tools/ingest/lib/must.ts';
import { markScripts } from '../site/lib/html.ts';
import { Notes } from '../site/lib/prose.ts';
import { comparedLine, datesApart, officeBefore } from '../site/templates/record.ts';
import { clause, outsideNote, spanishNote, spanishSources } from '../site/templates/territory.ts';

const FIXED = { chapters: 21, lands: 14, quarters: 6, doors: 8 };

test('claims: a typed figure is refused, a token is not, and the fixed parts must have their number', () => {
  const say = (s: string) => typedFigures('f', s, FIXED).map((p) => p.message).join();
  assert.match(say('The museum has 3,176 records.'), /"3,176 records" is a figure that is typed/);
  assert.match(say('It holds 128 fine objects.'), /typed/);
  assert.match(say('It holds twelve books.'), /typed/);
  assert.match(say('Four events and five old monuments.'), /"Four events" .*"five old monuments"/);
  assert.equal(say('Two books and three events.'), '', 'plain speech');
  assert.equal(say('The museum has {{n:all}} records and {0} places.'), '');
  assert.equal(say('The eight doors and the twenty-one chapters.'), '');
  assert.match(say('The nine doors.'), /the museum has 8 doors/);
  assert.equal(say('Units of 2015, with their provinces; two records; in 1912 people left.'), '');
  assert.equal(say('<!-- verify-at-launch: 300 books -->'), '');
});

test('claims: the numbers for machines are those of the records', () => {
  const llms = '21 chapters, 4 states and dynasties, 152 events. 14 lands; 1,726 places; 0 roads and crossings. 8 kinds of place, 23 monuments and sites. 54 people and 12 peoples, tribes. 2 works and 843 sources. 5 subjects.';
  const counts = { state: 4, event: 152, place: 1726, route: 0, monument: 23, person: 54, group: 12, work: 2, source: 843, topic: 5 };
  assert.deepEqual(statedNumbers(counts, llms, { files: [{ class: 'event', records: 152 }] }, FIXED).map((p) => p.message), []);
  assert.match(statedNumbers({ ...counts, event: 153 }, llms, { files: [] }, FIXED)[0]!.message, /says 152 for the class "event"; the data has 153/);
  assert.match(statedNumbers(counts, llms, { files: [{ class: 'event', records: 150 }] }, FIXED)[0]!.message, /open data has 150/);
});

const FACES = subsets('@font-face { font-family: "Noto Naskh Arabic"; unicode-range: U+0600-06FF; } @font-face { font-family: "Noto Serif Hebrew"; unicode-range: U+0590-05FF; } @font-face { font-family: "Noto Sans Tifinagh"; unicode-range: U+2D30-2D65, U+2D6F; }');
const AR = '\u0641\u0627\u0633', TF = '\u2d30\u2d33\u2d30\u2d37\u2d49\u2d54';
test('scripts: each word has its language, its direction, its brackets and its typeface', () => {
  const say = (body: string) => scriptProblems(`<html lang="en"><body>${body}</body></html>`, FACES).join('\n');
  assert.equal(say(`<p>Fez (<bdi lang="ar" dir="rtl">${AR}</bdi>), <bdi lang="zgh" dir="ltr">${TF}</bdi></p>`), '');
  assert.match(say(`<p>${AR}</p>`), /Arabic .* no element that names its language \(lang="en"\)/);
  assert.match(say(`<span lang="zgh">${TF}</span>`), /Tifinagh .* no element that names its direction/);
  assert.match(say(`<span lang="ar" dir="rtl">${AR}</span>`), /not isolated/);
  assert.match(say(`<bdi lang="ar" dir="rtl">${AR} (${AR}</bdi>)`), /holds one bracket of a pair and not the other/);
  assert.match(say('<bdi lang="zgh" dir="ltr">\u2d7f</bdi>'), /the character U\+2D7F .* is not in the subset/);
  assert.equal(say(`<select><option>${AR}</option></select>`), '', 'an option takes no markup');
});

test('scripts: the closing bracket of an Arabic run stays inside it, and a bracket of the sentence outside', () => {
  const run = (s: string) => `<bdi lang="ar" dir="rtl">${s}</bdi>`;
  assert.equal(markScripts(`${AR} (${AR} 17 ${AR} 2026)`), run(`${AR} (${AR} 17 ${AR} 2026)`));
  assert.equal(markScripts(`${AR} ([${AR}]); Fas`), `${run(`${AR} ([${AR}])`)}; Fas`);
  assert.equal(markScripts(`${AR} «${AR} 17»`), run(`${AR} «${AR} 17»`));
  assert.equal(markScripts(`${TF} (${TF} 17)`), `<bdi lang="zgh" dir="ltr">${TF} (${TF} 17)</bdi>`);
  assert.equal(markScripts(`Fez «${AR}»`), `Fez «${run(AR)}»`);
  assert.equal(markScripts(`Fez (${AR})`), `Fez (${run(AR)})`);
  assert.equal(markScripts(`${AR} (x`), `${run(AR)} (x`);
});

test('deterministic: the generator reads no clock and no chance, and two builds are compared file by file', () => {
  assert.equal(volatileLines('site/lib/x.ts', 'const a = new Date();').length, 1);
  assert.equal(volatileLines('site/lib/x.ts', 'Math.random()').length, 1);
  assert.equal(volatileLines('site/lib/x.ts', "new Date('2026-01-01') // new Date()").length, 0);
  assert.equal(volatileLines('site/scripts/x.ts', 'Date.now()').length, 0);
  const a = new Map([['a', '1'], ['b', '1']]), b = new Map([['a', '1'], ['b', '2'], ['c', '1']]);
  assert.deepEqual(differences(a, b), ['b: the bytes differ', 'c: only the second build made it']);
});

test('territory: the flag `spanish-city` has its three sentences with their sources, and `outside` its state and its tie', () => {
  // The sources are not on the shelf yet. Until the three are there, the check refuses the flag.
  assert.ok([0, 3].includes(spanishSources().length));
  const three = ['a', 'b', 'c'].map((x) => ({ id: `source/${x}` }));
  const notes = new Notes();
  const spanish = String(spanishNote({ byId: new Map() }, notes, { flags: ['spanish-city'] }, three));
  assert.match(spanish, /This place is a part of Spain\.<sup.*Morocco claims it\.<sup.*It does not stand in the list of Non-Self-Governing Territories of the United Nations\.<sup/s);
  assert.equal(String(spanishNote({ byId: new Map() }, notes, {})), '');
  const outside = { flags: ['outside'], x: { today: 'Algeria' }, tie: 'The Marinid Sultanate took part.' };
  assert.match(String(outsideNote(outside)), /This place lies in Algeria today\. It is in the museum because the Marinid Sultanate took part\./);
  assert.equal(clause('Abu Inan built it.'), 'Abu Inan built it');
  const check = (r: object, html: string, n = 3) => flagProblems([{ id: 'place/a', ...r }], n, () => html).map((p) => p.message).join('\n');
  assert.equal(check({ flags: ['spanish-city'] }, spanish), '');
  assert.match(check({ flags: ['spanish-city'] }, ''), /does not carry the three sentences/);
  assert.match(check({ flags: ['spanish-city'] }, spanish, 2), /2 of the three sentences/);
  assert.match(check({}, spanish), /has not the flag/);
  assert.match(check({ flags: ['outside'] }, 'id="h-outside"'), /does not name the state.*does not say why/s);
  assert.equal(check(outside, 'id="h-outside"'), '');
});

test('must: an item is due when a statement ties it; the country alone ties no event and no work', () => {
  const home = new Set(['Q1']), has = (q: string) => (q === 'Q2' ? 'place/town' : undefined);
  const v = (c: Record<string, string[]>, list: string, cls: { cls: string } | 'skip' | null = null) => verdictOf({ q: 'Q9', c }, list, has, cls, home);
  assert.deepEqual(v({ P19: ['Q2'] }, 'people-top-1500'), { due: 'P19' });
  assert.deepEqual(v({ P27: ['Q1'] }, 'people-top-1500'), { due: 'P27' });
  assert.match((v({ P27: ['Q1'] }, 'people-top-1500', { cls: 'person' }) as { why: string }).why, /by links/, 'citizenship alone ties no person');
  assert.deepEqual(v({ P27: ['Q1'] }, 'rulers-by-state', { cls: 'person' }), { due: 'P27' });
  assert.deepEqual(v({ P276: ['Q2'], P17: ['Q1'] }, 'events-top-800'), { due: 'P276' });
  assert.match((v({ P17: ['Q1'] }, 'events-top-800') as { why: string }).why, /the country alone/);
  // A power abroad has a record, and it ties nothing (tools/ingest/must.ts gives no record for it).
  const abroad = abroadIn(stateFile());
  assert.ok(abroad.entities.has('Q142') && abroad.ids.has('state/france') && !abroad.entities.has('Q582861') && !abroad.ids.has('state/emirate-of-nekor'));
  assert.match((v({ P19: ['Q3'] }, 'people-top-1500') as { why: string }).why, /^The list was made by links between pages, not by subject\.$/);
  assert.match((v({ P131: ['Q2'] }, 'buildings-and-sites-top-800', 'skip') as { why: string }).why, /leave this kind of thing out/);
  assert.match((verdictOf(undefined, 'works-top-500', has, null, home) as { why: string }).why, /has no entity of it/);
  assert.deepEqual(itemsOf({ Q5: { rulers: [{ id: 'Q6', en: 'A', position_id: 'Q7' }] } }), [{ id: 'Q6', en: 'A', kind: ['Q7'] }]);
});

test('must: a row by hand takes no tied item off the list and brings none in; an item that would vanish is named', () => {
  const items = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'].map((id) => ({ id }));
  const tied: Record<string, string> = { Q1: 'record', Q2: 'P17', Q3: 'P17', Q4: 'P131' };
  const got = sortItems(items, new Set(['Q1', 'Q2', 'Q9']), new Set(['Q2', 'Q4', 'Q5']), (x) => (tied[x.id] ? { due: tied[x.id]! } : { why: 'no tie' }));
  const of = (l: [{ id: string }, string][]) => l.map(([x, w]) => `${x.id} ${w}`);
  assert.deepEqual(of(got.due), ['Q1 record', 'Q2 P17', 'Q3 P17'], 'Q2 is on the list and has a row by hand: it stays');
  assert.deepEqual(of(got.left), ['Q6 no tie']);
  assert.deepEqual(of(got.settled), ['Q4 P131']);
  const before = [['Q2', 'A river'], ['Q8', 'Gone'], ['Q9', 'Has a row'], ['Q10', 'Has a record']];
  assert.deepEqual(lostItems(before, [['Q2']], [['Q9']], (q) => (q === 'Q10' ? 'place/x' : undefined)), [['Q8', 'Gone']]);
  const gaps = gapsFile();
  const due = new Set(mustFile().due.map((r) => r[0])), rows = new Set(gaps.left.map((r) => r[0]));
  const has = subjectReader(recordKeys(), gaps);
  for (const [q, id] of [['Q486636', 'place/draa-river'], ['Q2371903', 'place/tensift-river'], ['Q207053', 'place/ziz-river'], ['Q52598', 'place/loukkos-river']] as const) {
    assert.ok(due.has(q) && !rows.has(q), q);
    assert.equal(has(q), id);
  }
  assert.ok(!due.has('Q894940') && rows.has('Q894940'), 'the Bou Regreg is on none of the seven lists, and has its row');
});

test('must: the two files are written as the tool writes them, and no item stands in both', () => {
  const must = mustFile(), gaps = gapsFile();
  assert.deepEqual(JSON.parse(mustText(must)), must);
  assert.deepEqual(JSON.parse(gapsText(gaps)), gaps);
  const due = new Set(must.due.map((r) => r[0]));
  assert.equal(due.size, must.due.length);
  assert.deepEqual(gaps.left.filter((r) => OWN_REASONS.includes(r[2]!) && due.has(r[0]!)), []);
});

test('launch: due items without a record, doors without pictures and scans that nobody opened are points', () => {
  const must = { about: '', due: [['Q1', 'A', 'works-top-500', 'P50'], ['Q2', 'B', 'works-top-500', 'record']] };
  assert.deepEqual(duePoints(must, (q) => (q === 'Q2' ? 'work/b' : undefined)), ['1 of the 2 due items of the list "works-top-500" have no record yet: A (Q1)']);
  assert.deepEqual(duePoints(must, () => 'x'), []);
  const door = (n: number) => doorPictures([{ id: 'door/ksar', label: 'The ksar' }], new Map([['door/ksar', Array.from({ length: n }, () => ({ img: ['media/a'] })) as never]]), (r) => Boolean(r.img?.length));
  assert.deepEqual([door(3), door(2)].map(([d]) => d!.pictures < DOOR_EXAMPLES), [false, true]);
  assert.deepEqual([{ prov: { by: 'ingest/library' } }, { prov: { by: 'ingest/documents' }, x: { vols: [] } }, { prov: { by: 'ingest/documents' } }].map((r) => isScan(r as never)), [true, true, false]);
  const scan = (id: string) => ({ id, x: { vols: [{ v: '1' }] } });
  assert.deepEqual(unseenScans([scan('source/a'), scan('source/b')], [['source/a', '1', '2026-12-26', 'x']]).unseen, ['source/b']);
});

test('the title-page audit keeps scans and distinguishes web pages on the documents shelf', () => {
  const source = (by: string, ...files: string[]) => ({
    prov: { by, v: 1 }, x: { shelf: 'documents', vols: files.map((f, i) => ({ v: String(i + 1), f })) },
  });
  assert.equal(isScan(source('ingest/documents', 'report.html')), false);
  const page = source('ingest/documents', 'documents/official/chronology');
  assert.equal(isScan({ ...page, x: { ...page.x, locator: LOCATOR.html } }), false);
  assert.equal(isScan(source('ingest/documents', 'report.pdf')), true);
  assert.equal(isScan(source('ingest/documents', 'index.htm', 'report.pdf')), true);
  assert.equal(isScan(source('ingest/library', 'report.html')), true);
  assert.equal(isScan(source('ingest/documents', 'unknown')), true);
});

test('the rulers of a state: the list says whether it was compared with a printed one', () => {
  const src = [{ id: 'source/wikidata' }, { id: 'source/book', loc: 'p. 57' }];
  const line = (x: object | undefined, to: number) => String(comparedLine({ byId: new Map() }, { id: 'state/s', cls: 'state', src, x, inb: [['ruler_of', 'person/a', { to }]] } as never, new Notes())).replace(/<sup.*?<\/sup>/g, '*').replace(/<[^>]+>/g, '');
  assert.equal(line(undefined, 1400), 'This list has not yet been compared with a printed list of rulers.');
  assert.equal(line({ compared: { from: 57, to: 59, s: 1 } }, 1465), 'Compared with the list of S. Lane-Poole (1894), pp. 57–59. Names and years can differ from it.*');
  assert.equal(line({ compared: { from: 61, to: 61, s: 1 } }, 1908), 'Compared with the list of S. Lane-Poole (1894), p. 61. Names and years can differ from it.* The rulers after 1893 have not been compared with a printed list.');
});

test('two sources that end a life in different years: the page says so, and names no year that is only a repeat', () => {
  const words = (end: object, rel: unknown[]) => String(datesApart({ cls: 'person', end, rel } as never)).replace(/<[^>]+>/g, '');
  const rule = (to: number, s: number) => ['ruler_of', 'state/x', { from: 1224, to, s }];
  assert.equal(words({ y: 1224, p: 'circa', s: 0 }, [rule(1227, 6)]), 'The sources do not agree on this life: one puts the end about 1224, and another gives a rule to 1227.');
  assert.equal(words({ y: 1227, p: 'year', s: 0 }, [rule(1227, 6)]), '');
  assert.equal(words({ y: 1224, p: 'circa', s: 6 }, [rule(1227, 6)]), '');
});

test('the page of the kingdom points to the sultans before 1956, who stand under their office', () => {
  const store = { byId: new Map([['topic/sultan-of-morocco', { url: '/topic/sultan-of-morocco/', label: 'Sultan of Morocco' }]]) } as never;
  const words = (id: string, y: number) => String(officeBefore(store, { cls: 'state', id, start: { y } } as never)).replace(/<[^>]+>/g, '');
  assert.equal(words('state/kingdom-of-morocco', 1956), 'The rulers before 1956 stand under their office, Sultan of Morocco, on the page The rulers in order.');
  assert.equal(words('state/saadi-dynasty', 1549), 'The rulers before 1549 stand under their office, Sultan of Morocco, on the page The rulers in order.');
  assert.equal(words('state/marinid-sultanate', 1215), '');
});
