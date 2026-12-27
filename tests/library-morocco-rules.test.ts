// Rules of the library ingest that two reviews of Set 3 found without a test, and the same rules on the records
// that the ingest wrote (data/source/library-00.jsonl). The fixtures use the words of the catalogue and of the
// harvest lists as they stand in the material. No drive is needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  bookOf, byStatementOnly, citedReading, copyKey, groupScans, idOf, labelText, lastPrintYear, latestYear, licenceOf, licenceOfBook, licenceOfGroup,
  marcLanguage, marcYears, parseVolume, printDates, RANK, remember, RULES_VERSION, scanKey, sentence, slugOf, standsApart, stricter, uploaderWords,
  volKey, withOwnCheck, xAlt, xVol, yearFact, yearWords, LAST_OPEN_YEAR, type Before, type Group, type Rules, type Scan, type XVol,
} from '../tools/ingest/lib/library.ts';
import { scanAddress, type ScanVolume } from '../site/lib/scan.ts';
import { placeOfHit } from '../site/templates/library.ts';
import { waitForSource } from './lib/records.ts';

const ROOT = join(import.meta.dirname, '..');
const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy?: boolean }>;
const RULES: Rules = { apart: standsApart, sets: true, files: true, same: true };
// The statement of a holder. The whole sentence of Arabic Collections Online has more words, and a person reads those
// (schema/licence-statements.json); these tests are about the years of print.
const HOLDER = 'Public domain';

/** What the tool does before it groups: it chooses the reading of each scan. */
function cite(s: Scan): Scan {
  s.cited = citedReading(s);
  s.indexed = s.cited !== undefined;
  s.folder = s.cited?.f;
  s.pages = s.cited?.pages ?? null;
  s.text_pages = s.cited?.text_pages;
  return s;
}
/** One item of a harvest list. */
function item(ia: string, label: string, more: Partial<Scan> & { lic?: string; lang?: string } = {}): Scan {
  const { lic, lang, ...rest } = more;
  return cite({ ia, indexed: false, list: { label, lic: lic ?? 'pd', lang: lang ?? 'fr', list: 'morocco-books.json' }, ...rest });
}
/** One volume of Arabic Collections Online with a catalogue record. */
function volume(aco: string, bsn: string, marc: Record<string, unknown> = {}, record: Record<string, unknown> = {}): Scan {
  return cite({
    aco, indexed: false, manifest: { license: [HOLDER], rights: [], pdfs: 1, bytes: 1 },
    marc: { bsn, title: 'Kitāb al-Istiqṣā', place: 'al-Dār al-Bayḍāʼ :', publisher: 'Dār al-Kitāb,', date: '1954', date_statement: '1954.',
      record: { author: 'Salāwī, Aḥmad ibn Khālid, 1835-1897.', author_kind: 'person', title: 'Kitāb al-Istiqṣā /', title_ar: 'كتاب الاستقصا /', language: 'ara' }, ...marc,
      ...(Object.keys(record).length ? { record: { author: 'Salāwī, Aḥmad ibn Khālid, 1835-1897.', author_kind: 'person', title: 'Kitāb al-Istiqṣā /', title_ar: 'كتاب الاستقصا /', language: 'ara', ...record } } : {}) },
  });
}
const none = (): Before => ({ id: new Map(), label: new Map(), folder: new Map() });
/** The ids of the books of a run, as tools/ingest/library.ts gives them. */
function idsOf(groups: Group[]): Map<string, string> {
  const ordered = [...groups].sort((a, b) => (scanKey(a.vols[0].scan) < scanKey(b.vols[0].scan) ? -1 : 1));
  const books = new Map(ordered.map((g) => [g, bookOf(g)]));
  const shared = new Map<string, number>();
  for (const b of books.values()) for (const s of b.slugs) shared.set(s, (shared.get(s) ?? 0) + 1);
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const g of ordered) {
    const id = idOf(g.vols.map((v) => scanKey(v.scan)), books.get(g)!.slugs, none(), (i) => used.has(i), (s) => (shared.get(s) ?? 0) > 1);
    used.add(id);
    for (const v of g.vols) out.set(v.scan.ia ?? v.scan.aco!, id);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// 1. The year of print

test('a catalogue date: the Gregorian years are read, with their end and their doubt, and nothing more', () => {
  const y = (date: string, date_statement?: string) => marcYears({ date, ...(date_statement ? { date_statement } : {}) });
  // A range of Hijri years does not hide the Gregorian range, and the last year stays.
  assert.deepEqual(y('1930', '1348-1352 [1930-1933 or 1934]'), { year: 1930, yearEnd: 1933, endOr: 1934 });
  assert.deepEqual(y('1926', '1345-1349 [1926 or 1927-1931]'), { year: 1926, or: 1927, yearEnd: 1931 });
  assert.deepEqual(y('1884', '1302-1311 [1884 or 1885-1893 or 1894]'), { year: 1884, or: 1885, yearEnd: 1893, endOr: 1894 });
  assert.deepEqual(y('1936', '1355 [1936]-1360 [1941]'), { year: 1936, yearEnd: 1941 });
  // "Between" two years and "one year or the next" are no exact year.
  assert.deepEqual(y('1917', '[between 1917 and 1930]'), { year: 1917, yearEnd: 1930, between: true });
  assert.deepEqual(y('1909', '1327 [1909 or 1910]'), { year: 1909, or: 1910 });
  assert.deepEqual(y('1927', '1346 H. = 1927-1928 M.'), { year: 1927, or: 1928 });
  // A decade with a question mark is no first year; the last year is stated.
  assert.deepEqual(y('1970', '197-?-1983.'), { yearEnd: 1983 });
  // An open date has no last year.
  assert.deepEqual(y('1930', '[1930]-'), { year: 1930, open: true });
  assert.deepEqual(y('1897', '1315- [1897- ]'), { year: 1897, open: true });
  // A Hijri year alone states no Gregorian year: the museum does not convert it, and does not read the coded date
  // in its place, because the coded date is then the cataloguer's conversion and names one of two possible years.
  assert.deepEqual(y('1902', '1320 H.'), {});
  assert.deepEqual(y('1902', '1320'), {});
  // One plain year stays one exact year.
  assert.deepEqual(y('1865', '1282 [1865]'), { year: 1865 });
  assert.deepEqual(y('1955', '1375 H. = 1955 M.'), { year: 1955 });
});

test('a span or a doubt is said in words, and the stored dates carry it', () => {
  const of = (date: string, st: string) => marcYears({ date, date_statement: st });
  const wazzani = of('1930', '1348-1352 [1930-1933 or 1934]');
  assert.equal(yearWords(wazzani), 'from 1930 to 1933 or 1934');
  assert.equal(yearFact(wazzani), 'from 1930 to 1933 or 1934');
  assert.deepEqual(printDates(wazzani), { start: { y: 1930, p: 'year' }, end: { y: 1934, p: 'circa', note: 'the catalogue gives 1933 or 1934' } });
  const manyari = of('1917', '[between 1917 and 1930]');
  assert.equal(yearWords(manyari), 'between 1917 and 1930');
  assert.deepEqual(printDates(manyari), { start: { y: 1917, p: 'year', note: 'or later' }, end: { y: 1930, p: 'year', note: 'or earlier' } });
  const shinqiti = of('1909', '1327 [1909 or 1910]');
  assert.equal(yearWords(shinqiti), 'in 1909 or 1910');
  assert.equal(yearFact(shinqiti), '1909 or 1910');
  assert.deepEqual(printDates(shinqiti), { start: { y: 1909, p: 'circa', note: 'the catalogue gives 1909 or 1910' } });
  assert.equal(yearWords(of('1930', '[1930]-')), 'from 1930');
  assert.deepEqual(printDates(of('1930', '[1930]-')), { start: { y: 1930, p: 'year', note: 'or later' } });
  assert.equal(yearWords(of('1970', '197-?-1983.')), 'until 1983');
  assert.deepEqual(printDates(of('1970', '197-?-1983.')), { end: { y: 1983, p: 'year' } });
  // One exact year is a number; a plain span is written with a dash; nothing stated gives nothing.
  assert.equal(yearFact(of('1865', '1282 [1865]')), 1865);
  assert.equal(yearFact(of('1931', '1931-1947.')), '1931–1947');
  assert.equal(yearFact({}), undefined);
  // In the sentence of the record.
  assert.equal(sentence({ kind: 'book', langs: ['ar'], author: 'A', vols: [], ...manyari }), 'Book in Arabic by A, printed between 1917 and 1930.');
  assert.equal(sentence({ kind: 'book', langs: ['ar'], author: 'A', vols: [], ...shinqiti }), 'Book in Arabic by A, printed in 1909 or 1910.');
  assert.equal(sentence({ kind: 'book', langs: ['ar'], author: 'A', vols: ['1', '2'], ...wazzani }), 'Book in Arabic by A, in 2 volumes, printed from 1930 to 1933 or 1934.');
});

test('the latest possible year decides: an open or a questioned date is no known year', () => {
  const last = (date: string, st: string) => latestYear(marcYears({ date, date_statement: st }));
  assert.equal(last('1930', '1348-1352 [1930-1933 or 1934]'), 1934);
  assert.equal(last('1917', '[between 1917 and 1930]'), 1930);
  assert.equal(last('1909', '1327 [1909 or 1910]'), 1910);
  assert.equal(last('1970', '197-?-1983.'), 1983);
  assert.equal(last('1865', '1282 [1865]'), 1865);
  assert.equal(last('1930', '[1930]-'), undefined);
  assert.equal(last('1902', '1320 H., [1902? M.]'), undefined);
  assert.equal(last('1902', '1320 H.'), undefined);
});

test('a book is public domain on the word of its holder only when every volume was printed by 1930 for sure', () => {
  const book = (statements: string[], bsn = 'b1'): { g: Group; lic: { cls: string; basis: string } } => {
    const scans = statements.map((st, i) => volume(`nyu_aco00000${i + 1}`, bsn, { date_statement: st, date: st.replace(/\D/g, '').slice(0, 4), volume: `v.${i + 1}` }));
    const groups = groupScans(scans, new Map(), RULES);
    assert.equal(groups.length, 1);
    return { g: groups[0], lic: licenceOfBook(groups[0], bookOf(groups[0]), classes) };
  };
  // The statement of the holder alone: what the tool feeds the check.
  assert.equal(byStatementOnly(book(['1925.']).g), true);
  assert.equal(byStatementOnly({ from: 'list', title: 't', kind: 'book', vols: [{ v: '1', scan: item('x', 'A Book (1985)') }], alt: [] }), false);
  assert.equal(book(['1925.']).lic.cls, 'pd');
  assert.equal(book(['1930.', '1930.']).lic.cls, 'pd');
  // The first volume is of 1930 and the second of 1931: the book is not confirmed. The catalogue record of the
  // first volume alone says 1930, so every volume is read.
  const late = book(['1930.', '1931.']);
  assert.equal(late.lic.cls, 'stated-pd');
  assert.match(late.lic.basis, /; printed in 1931, so the year of print does not confirm the statement$/);
  assert.equal(lastPrintYear(late.g, bookOf(late.g)).year, 1931);
  // A range: its last possible year decides.
  assert.equal(latestYear({ year: 1935, yearEnd: 1920 }), 1935);
  assert.equal(book(['1348-1352 [1930-1933 or 1934]']).lic.cls, 'stated-pd');
  assert.equal(book(['[between 1917 and 1930]']).lic.cls, 'pd');
  assert.equal(book(['1327 [1909 or 1910]']).lic.cls, 'pd');
  assert.equal(book(['[between 1917 and 1931]']).lic.cls, 'stated-pd');
  // An open date, a question mark, a Hijri year alone, no date: no year of print is known.
  for (const st of ['[1930]-', '1320 H., [1902? M.]', '1320 H.', '[19--]']) assert.equal(book([st]).lic.cls, 'stated-pd', st);
  assert.match(book(['[1930]-']).lic.basis, /the catalogue leaves the last year of print open/);
  assert.match(book(['1320 H., [1902? M.]']).lic.basis, /question mark/);
  assert.match(book(['[19--]']).lic.basis, /no year of print is known/);
  assert.equal(classes['stated-pd'].copy, false);
  assert.equal(LAST_OPEN_YEAR, 1930);
  // A book of a harvest list keeps the class that a person gave it.
  const listed = groupScans([item('x', 'A Book (1985)')], new Map(), RULES)[0];
  assert.equal(licenceOfBook(listed, bookOf(listed), classes).cls, 'pd');
  assert.equal(withOwnCheck({ cls: 'pd', basis: 'b' }, true, 1931, 'printed from 1930 to 1931').basis, 'b; printed from 1930 to 1931, so the year of print does not confirm the statement');
});

test('a book takes the strictest class of its volumes', () => {
  const group = (lics: string[]): Group => ({
    from: 'list', title: 'A Book', kind: 'book', alt: [],
    vols: lics.map((lic, i) => ({ v: String(i + 1), scan: item(`set-0${i + 1}`, `A Book, vol. ${i + 1} (1900)`, { lic }) })),
  });
  assert.equal(licenceOfGroup(group(['pd', 'pd']), classes).cls, 'pd');
  assert.equal(licenceOfGroup(group(['pd', 'read-only', 'pd']), classes).cls, 'read-only');
  assert.equal(licenceOfGroup(group(['read-only', 'pd']), classes).cls, 'read-only');
  assert.equal(licenceOfGroup(group(['pd', 'morocco-pd']), classes).cls, 'morocco-pd');
  assert.equal(licenceOfGroup(group(['morocco-pd', 'nc', 'pd']), classes).cls, 'nc');
  // The basis names the statement of each class that the volumes have.
  assert.match(licenceOfGroup(group(['pd', 'read-only']), classes).basis, /pd.*read-only|read-only.*pd/);
});

test('another scan of a cited volume keeps a stricter class of its own', () => {
  // The list gives the dated scan the class pd and the scan without a date the class read-only. They are one
  // volume of the journal. The record has the class of the scan that it cites.
  const dated = item('am-14-a', 'Archives marocaines, vol. 14: N. Slouschz, Judeo-Hellenes et Judeo-Berberes (1908)');
  const undated = item('am-14-b', 'Archives marocaines, vol. 14, MEI copy (IA date blank)', { lic: 'read-only' });
  const groups = groupScans([undated, dated], new Map(), RULES);
  assert.equal(groups.length, 1);
  assert.deepEqual([groups[0].vols.map((v) => v.scan.ia), groups[0].alt.map((s) => s.ia)], [['am-14-a'], ['am-14-b']]);
  assert.equal(licenceOfBook(groups[0], bookOf(groups[0]), classes).cls, 'pd');
  assert.deepEqual(groups[0].alt.map((s) => xAlt(s, 'pd', classes)), [{ ia: 'am-14-b', lic: 'read-only' }]);
  // A scan of the same class, or of a more open class than the record, states nothing.
  assert.deepEqual(xAlt(dated, 'pd', classes), { ia: 'am-14-a' });
  assert.deepEqual(xAlt(dated, 'read-only', classes), { ia: 'am-14-a' });
  assert.deepEqual(xAlt(volume('nyu_aco000009', 'b9'), 'stated-pd', classes), { aco: 'nyu_aco000009' });
});

// ---------------------------------------------------------------------------------------------------------------
// 8. The order of the licence classes

test('every licence class has a rank, and the stricter of two is the one that allows less', () => {
  assert.deepEqual([...RANK].sort(), Object.keys(classes).sort(), 'RANK names every class of schema/licences.json, and no other');
  assert.equal(new Set(RANK).size, RANK.length);
  // Every class that allows a copy is more open than every class that allows none.
  const lastCopy = Math.max(...RANK.map((c, i) => (classes[c].copy ? i : -1)));
  const firstClosed = Math.min(...RANK.map((c, i) => (classes[c].copy ? RANK.length : i)));
  assert.ok(lastCopy < firstClosed, 'a class that may be copied stands after a class that may not');
  for (const open of RANK.filter((c) => classes[c].copy)) {
    for (const closed of RANK.filter((c) => !classes[c].copy)) {
      assert.equal(stricter(open, closed), closed, `${open} and ${closed}`);
      assert.equal(stricter(closed, open), closed, `${closed} and ${open}`);
    }
  }
  // The three classes that had no rank. Before, each of them won over every other class.
  assert.equal(stricter('read-only', 'us-gov'), 'read-only');
  assert.equal(stricter('us-gov', 'pd'), 'us-gov');
  assert.equal(stricter('no-known-restrictions', 'cc-by'), 'no-known-restrictions');
  assert.equal(stricter('no-known-restrictions', 'read-only'), 'read-only');
  for (const c of RANK) assert.equal(stricter(c, 'withdrawn'), 'withdrawn', c);
  // A work of the United States Government with a non-commercial licence address is not copied.
  const gov = item('gov', 'A Handbook (1985)', { lic: 'us-gov', ia_meta: { licenseurl: 'https://creativecommons.org/licenses/by-nc-nd/4.0/' } });
  assert.equal(licenceOf(gov, classes).cls, 'nc');
  assert.equal(licenceOf(item('gov2', 'A Handbook (1985)', { lic: 'us-gov' }), classes).cls, 'us-gov');
});

test("the Internet Archive's own copyright status is read", () => {
  const withStatus = (status: string) => licenceOf(item('s', 'A Book (1925)', { ia_meta: { 'possible-copyright_status': status } }), classes);
  assert.equal(withStatus('IN_COPYRIGHT').cls, 'read-only');
  assert.match(withStatus('IN_COPYRIGHT').basis, /restricted by the rights statement "IN COPYRIGHT"/);
  assert.equal(withStatus('NOT_IN_COPYRIGHT').cls, 'pd');
  assert.equal(withStatus('The Library is unaware of any copyright restrictions for this item.').cls, 'pd');
});

// ---------------------------------------------------------------------------------------------------------------
// 2. Volumes

test('the volume of a catalogue record: juz, qism, nisf and v.N are read; "2 v. in 1" is no volume', () => {
  assert.deepEqual(['v.1', 'v. 2', 'vol.3', 'juz 2', "juz' 1", 'juz.2', '(juz  3)', 'nisf 2', 'nisf.1', 'livre 1', '4'].map(parseVolume),
    ['1', '2', '3', '2', '1', '2', '3', '2', '1', '1', '4']);
  assert.equal(parseVolume('v.1-2'), '1-2');
  // A part inside a volume.
  assert.equal(parseVolume('v.1:pt.1'), '1-pt1');
  assert.equal(parseVolume('juz 28:qism 3'), '28-qism3');
  assert.equal(parseVolume('juz 28:qism 7/1'), '28-qism7-1');
  // "Two volumes in one": the number of volumes that the binding holds. It was read as volume 2.
  assert.equal(parseVolume('2 v.in 1'), undefined);
  assert.equal(parseVolume('2 v. in 1'), undefined);
  assert.equal(parseVolume('3 vols. in 2'), undefined);
  assert.equal(parseVolume(undefined), undefined);
});

test('the volumes of a catalogue set take the labels that the catalogue states, and two scans of one volume are one volume', () => {
  // The catalogue numbers the scans in another order than their identifiers: the label is the stated one.
  const set = groupScans([volume('p_aco002263', 'b1', { volume: 'juz 2' }), volume('p_aco002264', 'b1', { volume: 'juz 3' }), volume('p_aco002267', 'b1', { volume: 'juz 1' })], new Map(), RULES);
  assert.deepEqual(set.map((g) => g.vols.map((v) => [v.v, v.scan.aco])), [[['1', 'p_aco002267'], ['2', 'p_aco002263'], ['3', 'p_aco002264']]]);
  // Eight scans of three volumes: three volumes, and the other scans are kept beside them.
  const said = ['v.1', 'v.1', 'v.2', 'v.2', 'v.3', 'v.3', 'v.3', 'v.3'];
  const laws = groupScans(said.map((v, i) => volume(`aub_aco00398${i + 1}`, 'b2', { volume: v })), new Map(), RULES);
  assert.equal(laws.length, 1);
  assert.deepEqual(laws[0].vols.map((v) => v.v), ['1', '2', '3']);
  assert.equal(laws[0].alt.length, 5);
  assert.equal(bookOf(laws[0]).desc, 'Book in Arabic by Aḥmad ibn Khālid Salāwī, in 3 volumes, printed in 1954.');
  // The words of the catalogue stay in the record (`said`), so a reader of the record can check the label.
  assert.deepEqual(laws[0].vols.map((v) => xVol(v.v, v.scan).said), ['v.1', 'v.2', 'v.3']);
  // Parts of one volume keep the volume and the part.
  const parts = groupScans(['juz 28:qism 2', 'juz 28:qism 3', 'juz 28:qism 7/1'].map((v, i) => volume(`c_aco00067${i}`, 'b3', { volume: v })), new Map(), RULES);
  assert.deepEqual(parts[0].vols.map((v) => v.v), ['28-qism2', '28-qism3', '28-qism7-1']);
  // A record that names no volume for its scans: the scans are files in their order, and the record says "files".
  const files = groupScans([volume('q_aco000001', 'b4'), volume('q_aco000002', 'b4')], new Map(), RULES);
  assert.equal(files[0].files, true);
  assert.equal(bookOf(files[0]).desc, 'Book in Arabic by Aḥmad ibn Khālid Salāwī, in 2 files, printed in 1954.');
  // One scan with "2 v. in 1" names no volume.
  const bound = bookOf(groupScans([volume('r_aco000870', 'b5', { volume: '2 v.in 1' })], new Map(), RULES)[0]);
  assert.equal(bound.label, 'Salāwī, Kitāb al-Istiqṣā');
  assert.doesNotMatch(bound.desc!, /volume/);
});

test('the labels that an older version of the rules gave are dropped once', () => {
  const vols: XVol[] = [{ v: '2', aco: 'p_aco002263', f: 'ocr/p_aco002263__x' }];
  const kept = none();
  remember(kept, 'source/a-book', vols, true);
  assert.equal(kept.id.get(volKey(vols[0])), 'source/a-book');
  assert.equal(kept.label.get(volKey(vols[0])), '2');
  // A record of an older version: its id and its labels are not kept. The reading that it cited is kept, because
  // a page number of a citation counts the pages of that reading.
  const dropped = none();
  remember(dropped, 'source/a-book', vols, false);
  assert.equal(dropped.id.size, 0);
  assert.equal(dropped.label.size, 0);
  assert.equal(dropped.folder.get(volKey(vols[0])), 'ocr/p_aco002263__x');
  assert.ok(RULES_VERSION >= 2);
});

// ---------------------------------------------------------------------------------------------------------------
// 4. Ids

test('a slug keeps the words that tell a book from another: the volume, the town, the year', () => {
  const long = 'Kitab al-Istiqsa li-akhbar duwal al-Maghrib al-Aqsa wa-huwa tarikh al-dawlah al-Alawiyah al-sharifah';
  const one = slugOf(long, 64, 'al-Nasiri al-Salawi', 'vol 1');
  const four = slugOf(long, 64, 'al-Nasiri al-Salawi', 'vol 4');
  assert.ok(one.endsWith('-vol-1') && four.endsWith('-vol-4'));
  assert.notEqual(one, four);
  assert.ok(one.length <= 64);
  // No small word stands before the tail of a title that was cut.
  assert.doesNotMatch(one, /-(?:al|wa|li|de|des|of|the)-vol-1$/);
  // A short title is as before.
  assert.equal(slugOf('Tunis al-thairah', 64, 'Balhawan'), 'balhawan-tunis-al-thairah');
  assert.equal(slugOf('Tunis al-thairah', 88, 'Balhawan', 'al-Qahirah 1954'), 'balhawan-tunis-al-thairah-al-qahirah-1954');
});

test('when two books offer the same slug, neither takes it; a book without a slug of its own stops the run', () => {
  const free = () => false;
  assert.equal(idOf(['ia:a'], ['a-book', 'a-book-paris'], none(), free, (s) => s === 'a-book'), 'source/a-book-paris');
  assert.equal(idOf(['ia:a'], ['a-book', 'a-book-paris'], none(), free), 'source/a-book');
  // Every slug is also the slug of another book: no id is made up. Before, the book took the shared slug, or the
  // slug with a number at its end.
  assert.throws(() => idOf(['ia:b'], ['a-book', 'a-book-paris'], none(), free, () => true), /ia:b: no id is free.*schema\/library-books\.json/s);
  assert.throws(() => idOf(['ia:b'], ['a-book'], none(), (id) => id === 'source/a-book'), /no id is free/);
  // The id of a run before stays, when no other book of this run has taken it.
  const before = none();
  before.id.set('ia:c', 'source/old-id');
  assert.equal(idOf(['ia:c'], ['a-book'], before, free, () => true), 'source/old-id');
});

test('no id names the library that holds a copy', () => {
  // Two copies of one work whose catalogue records differ: each id says what the catalogue states, not who gave it.
  const scans = [
    volume('columbia_aco000001', 'b1', { volume: 'v.1' }), volume('columbia_aco000002', 'b1', { volume: 'v.2' }),
    volume('nyu_aco000003', 'b2', { volume: 'v.1' }), volume('nyu_aco000004', 'b2', { volume: 'v.2' }), volume('nyu_aco000005', 'b2', { volume: 'v.4' }),
    volume('cornell_aco000006', 'b3', { place: '', publisher: '' }),
    volume('aub_aco000007', 'b4', { place: '[Place of publication not identified] :', publisher: '[publisher not identified],' }, { title: 'Kitāb al-Furqān /', title_ar: 'كتاب الفرقان /' }),
    volume('auc_aco000008', 'b5', {}, { title: 'Kitāb al-Furqān /', title_ar: 'كتاب الفرقان /' }),
  ];
  const groups = groupScans(scans, new Map(), RULES);
  const ids = idsOf(groups);
  assert.equal(new Set(ids.values()).size, groups.length);
  assert.equal(ids.get('columbia_aco000001'), 'source/salawi-kitab-al-istiqsa-vols-1-2');
  assert.equal(ids.get('nyu_aco000003'), 'source/salawi-kitab-al-istiqsa-vols-1-2-4');
  assert.equal(ids.get('cornell_aco000006'), 'source/salawi-kitab-al-istiqsa-no-place');
  assert.equal(ids.get('aub_aco000007'), 'source/salawi-kitab-al-furqan-no-place');
  assert.equal(ids.get('auc_aco000008'), 'source/salawi-kitab-al-furqan-al-dar-al-bayda');
  for (const id of ids.values()) assert.doesNotMatch(id, /(?:^|[-/])(?:aub|auc|nyu|columbia|cornell|princeton|mei|copy)(?:-|$)/, id);
  // The list's note about the library that gave a scan is no part of a label and of no slug.
  assert.equal(labelText('Archives marocaines, vol. 15, fasc. 2, MEI copy (IA date blank)'), 'Archives marocaines, vol. 15, fasc. 2');
  const mei = bookOf(groupScans([item('32882019293565-archivesmarocai', 'Archives marocaines, vol. 15, fasc. 2, MEI copy (IA date blank)', { lic: 'read-only' })], new Map(), RULES)[0]);
  assert.ok(mei.slugs.every((s) => !/mei|copy/.test(s)), mei.slugs.join(' '));
});

// ---------------------------------------------------------------------------------------------------------------
// Copies and second records

test('copies of one edition are one record only when they hold the same volumes', () => {
  const key = (s: Scan) => copyKey(s.marc!);
  // Two libraries, one edition, the same two volumes: one record, each volume once.
  const same = groupScans([volume('aub_aco000001', 'b1', { volume: 'v.1' }), volume('aub_aco000002', 'b1', { volume: 'v.2' }),
    volume('nyu_aco000003', 'b2', { volume: 'v.1' }), volume('nyu_aco000004', 'b2', { volume: 'v.2' })], new Map(), RULES);
  assert.equal(same.length, 1);
  assert.deepEqual(same[0].vols.map((v) => v.v), ['1', '2']);
  assert.equal(same[0].alt.length, 2);
  // The same edition, other volumes: two records. To join them would give one record two "volume 1".
  const other = groupScans([volume('aub_aco000001', 'b1', { volume: 'v.1' }), volume('aub_aco000002', 'b1', { volume: 'v.2' }),
    volume('nyu_aco000003', 'b2', { volume: 'v.1' }), volume('nyu_aco000004', 'b2', { volume: 'v.2' }), volume('nyu_aco000005', 'b2', { volume: 'v.4' })], new Map(), RULES);
  assert.equal(other.length, 2);
  assert.equal(key(other[0].vols[0].scan), key(other[1].vols[0].scan));
  // One copy states "v.1" and the other states no volume: the catalogue does not say that they are the same volume.
  const unstated = groupScans([volume('nyu_aco000611', 'b1', { volume: 'v.1' }), volume('princeton_aco002726', 'b2')], new Map(), RULES);
  assert.equal(unstated.length, 2);
  // The heading of one author with and without its article: the same author.
  const plain = volume('nyu_aco001477', 'b1', {}, { author: 'Jāmiʻat al-Duwal al-ʻArabīyah. al-Idārah al-Siyāsīyah', author_kind: 'body' });
  const article = volume('princeton_aco002482', 'b2', {}, { author: 'Jāmiʻat al-Duwal al-ʻArabīyah. Idārah al-Siyāsīyah', author_kind: 'body' });
  assert.equal(key(plain), key(article));
  assert.equal(groupScans([plain, article], new Map(), RULES).length, 1);
});

test('the same edition at the Internet Archive stays a second record', () => {
  // The harvest list and the catalogue of Arabic Collections Online do not state that the two scans are one
  // edition in words that a rule can compare: the tool joins nothing across the two places.
  const scans = [
    item('kitabalistiqsa00sala', 'al-Nasiri al-Salawi, Kitab al-Istiqsa (1954)', { lang: 'ar' }),
    volume('nyu_aco000001', 'b1'),
  ];
  const groups = groupScans(scans, new Map(), RULES);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.from).sort(), ['catalogue', 'list']);
  assert.ok(groups.every((g) => g.alt.length === 0));
  assert.equal(new Set(idsOf(groups).values()).size, 2);
});

test('items that a list gives the same name are the files of one book; the list does not say which volume each is', () => {
  const a = "al-Maqqari, Nafh al-tib, Bulaq, al-Matba'a al-Miriyya, another volume of the same printing (volume number to be read from the title page; IA date [185-])";
  const b = "al-Maqqari, Nafh al-tib, Bulaq, al-Matba'a al-Miriyya, another volume of the same printing (IA date [185-])";
  assert.equal(labelText(a), "al-Maqqari, Nafh al-tib, Bulaq, al-Matba'a al-Miriyya");
  assert.equal(labelText(b), labelText(a));
  const groups = groupScans([item('AAlexandrina-150224', b, { lang: 'ar' }), item('AAlexandrina-084632', a, { lang: 'ar' })], new Map(), RULES);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].vols.map((v) => [v.v, v.scan.ia]), [['1', 'AAlexandrina-084632'], ['2', 'AAlexandrina-150224']]);
  const book = bookOf(groups[0]);
  assert.equal(book.desc, 'Book in Arabic by al-Maqqari, in 2 files.');
  assert.equal(book.files, 2);
});

// ---------------------------------------------------------------------------------------------------------------
// 6. Labels, names and sentences

test('a label states the book: no working note of the list, and a probable volume is said as probable', () => {
  const clean: [string, string][] = [
    ['al-Kattani, Salwat al-anfas, edition not identified (IA date blank; OCR poor)', 'al-Kattani, Salwat al-anfas'],
    ['Edward Westermarck, Ritual and Belief in Morocco, 2 vols. in one file (1926)', 'Edward Westermarck, Ritual and Belief in Morocco'],
    ['Ibn al-Zayyat al-Tadili, al-Tashawwuf ila rijal al-tasawwuf, another modern copy (IA date blank)', 'Ibn al-Zayyat al-Tadili, al-Tashawwuf ila rijal al-tasawwuf'],
    ['Archives marocaines, vol. 14, MEI copy (IA date blank)', 'Archives marocaines, vol. 14'],
    ['Archives marocaines, vol. 4 (probable: the tribes of the Loukkos, El-Qsar el-Kebir and Larache) (1905)', 'Archives marocaines, probably vol. 4 (the tribes of the Loukkos, El-Qsar el-Kebir and Larache)'],
  ];
  for (const [label, want] of clean) assert.equal(labelText(label), want);
  // What states the book stays: the printing, the town, a reprint.
  assert.equal(labelText("al-Qadiri, Nashr al-mathani, Fes lithograph, vol. 2 (1310/1892)"), 'al-Qadiri, Nashr al-mathani, Fes lithograph, vol. 2');
  assert.match(labelText('Archives marocaines, vols. 22 (1914), 23 (scan of a 1970s reprint), 31 and 34 (IA date blank; one item)'), /23 \(scan of a 1970s reprint\)/);
});

test("a name of a book is not an uploader's praise of a copy", () => {
  const titles = [
    'نسخة كاملة وواضحة من كتاب الأنيس المطرب بروض القرطاس - ابن أبي زرع',
    'العبر وديوان المبتدأ والخبر - ابن خلدون - طبعة نادرة و قديمة و ملونة',
    'نسخة مصورة أصلية من كتاب : سلوة الأنفاس ومحادثة الأكياس - محمد بن جعفر الكتاني',
    'الفخري لابن تقتقى بالفرنسية',
    'نشر المثاني للقادري مترجم إلى الفرنسية',
    'الاستقصا - الناصري - الطبعة المغربية الأصلية كاملة منسقة',
  ];
  for (const t of titles) assert.equal(uploaderWords(t), true, t);
  // Titles that only hold such letters inside another word, or no such word, stay.
  for (const t of ['الأعمال الكاملة', 'نشر المثاني', 'كتاب الحلل الموشية في ذكر الأخبار المراكشية', 'ازهار الرياض فى اخبار العياض']) assert.equal(uploaderWords(t), false, t);
  const names = (label: string, title: string, lang = 'ar') => bookOf(groupScans([item('x-item', label, { lang, ia_meta: { title } })], new Map(), RULES)[0]).names;
  assert.deepEqual(names("Ibn Abi Zar', al-Anis al-mutrib bi-rawd al-qirtas (IA date blank)", titles[0]), []);
  assert.deepEqual(names('al-Maqqari, Azhar al-riyad fi akhbar Iyad', 'ازهار الرياض فى اخبار العياض'), [{ t: 'ازهار الرياض فى اخبار العياض', lang: 'ar' }]);
  // The number of a report before the title is not part of the title.
  assert.deepEqual(names('US Army, Area Handbook Series: Morocco, a Country Study (1985; US government work)', 'DTIC ADA169723: Area Handbook Series: Morocco: A Country Study', 'en'),
    [{ t: 'Area Handbook Series: Morocco: A Country Study', lang: 'en' }]);
  // A title that repeats the identifier of the item is no name.
  assert.deepEqual(names('A Book of Travels (1900)', 'x-item', 'en'), []);
  assert.deepEqual(names('A Book of Travels (1900)', 'X Item', 'en'), []);
});

test('the language of a catalogue book: stated only when the code and the title agree', () => {
  const of = (record: Record<string, unknown>, more: Record<string, unknown> = {}) => volume('x_aco000001', 'b1', more, record);
  // Arabic by the code and a title in Arabic script.
  assert.deepEqual(marcLanguage(of({}).marc!), { lang: 'ar', latin: 'ar-Latn' });
  // The code says Arabic and the catalogue gives no title in Arabic script: the record states no language.
  const atlas = of({ author: 'Basset, André, 1895-1956.', title: 'Atlas linguistiques des parlers berbères.', title_ar: undefined }, { volume: 'v.1:pt.1', date_statement: '1936-', date: '1936' });
  assert.deepEqual(marcLanguage(atlas.marc!), { latin: 'und' });
  const plain = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const book = bookOf(groupScans([atlas], new Map(), RULES)[0], plain);
  assert.equal(book.label, 'Basset, Atlas linguistiques des parlers berberes, vol. 1, pt. 1');
  assert.equal(book.desc, 'Book by Andre Basset, volume 1, part 1, printed from 1936.');
  assert.deepEqual(book.names, [{ t: 'Atlas linguistiques des parlers berbères', lang: 'und' }]);
  assert.deepEqual(book.langs, []);
  // French by the code, and a title in Latin letters only.
  assert.deepEqual(marcLanguage(of({ title: 'Hayy Ben Yaqdhân /', title_ar: undefined, language: 'fre' }).marc!), { lang: 'fr', latin: 'fr' });
  // Another code on a title in Arabic script: the two fields do not agree.
  assert.deepEqual(marcLanguage(of({ language: 'urd' }).marc!), { latin: 'ar-Latn' });
  assert.deepEqual(marcLanguage(of({ language: 'mul' }).marc!), { latin: 'ar-Latn' });
});

test('the sentence of an edition with a translation does not give the language of the translation to the author', () => {
  const idrisi = "al-Idrisi, Nuzhat al-Mushtaq (Maghrib and Spain), ed. and tr. R. Dozy and M. J. de Goeje, Description de l'Afrique et de l'Espagne (1866)";
  const desc = (label: string, lang: string) => bookOf(groupScans([item('x', label, { lang })], new Map(), RULES)[0]).desc;
  // The list states French, and the label names an editor who is the translator: the book holds two languages,
  // and the material states one. The sentence leaves the language out.
  assert.equal(desc(idrisi, 'fr'), 'Book by al-Idrisi, edited and translated by R. Dozy and M. J. de Goeje, printed in 1866.');
  // The label names the language of the text and of the translation.
  assert.equal(desc('Ibn Battuta, Voyages, Arabic text with French tr. by C. Defremery and B. R. Sanguinetti, vol. 1 (1874 printing; first 1853)', 'fr'),
    'Book in Arabic by Ibn Battuta, edited and translated into French by C. Defremery and B. R. Sanguinetti, volume 1, printed in 1874.');
  assert.equal(desc("Ibn Abi Zar', Rawd al-Qirtas, ed. and Latin tr. C. J. Tornberg, Annales regum Mauritaniae, vols. 1-2 (1843-46)", 'ar'),
    "Book in Arabic by Ibn Abi Zar', edited and translated into Latin by C. J. Tornberg, volumes 1 and 2, printed from 1843 to 1846.");
  // A translation alone is as before.
  assert.equal(desc("al-Zarkashi, Tarikh al-dawlatayn, tr. E. Fagnan, Chronique des Almohades et des Hafcides (1895)", 'fr'),
    'French translation by E. Fagnan of a work by al-Zarkashi, printed in 1895.');
  // Nothing to say: no sentence.
  assert.equal(sentence({ kind: 'book', langs: [], vols: [] }), undefined);
});

// ---------------------------------------------------------------------------------------------------------------
// 5. The address of a page

test('the site and the citation tools make the same address of a page, and both refuse a hidden leaf', () => {
  const shared = JSON.parse(readFileSync(join(ROOT, 'tests', 'library', 'leaves.json'), 'utf8')) as {
    volumes: ScanVolume[]; cases: { v: string; page: number; want?: string; refused?: boolean }[] };
  for (const c of shared.cases) {
    const loc = `v.${c.v} p.${c.page}`;
    if (c.refused) assert.throws(() => scanAddress(shared.volumes, loc), /does not show/, loc);
    else assert.equal(scanAddress(shared.volumes, loc), c.want, loc);
  }
  assert.ok(shared.cases.some((c) => c.refused) && shared.cases.some((c) => c.want));
});

// ---------------------------------------------------------------------------------------------------------------
// The records themselves

type Stored = {
  id: string; kind: string; label: string; desc?: string; lic?: string; names?: { t: string; lang: string }[];
  start?: { y: number; p?: string; note?: string }; end?: { y: number; p?: string; note?: string };
  facts?: { k: string; v: unknown; s?: number | number[] }[]; src?: { id: string; loc?: string }[]; prov: { by: string; v: number };
  x?: { aco?: string[]; ia?: string[]; vols?: { v: string; said?: string; aco?: string; ia?: string }[]; alt?: { ia?: string; aco?: string; lic?: string }[]; basis?: string };
};
function stored(): Stored[] {
  return readFileSync(join(ROOT, 'data', 'source', 'library-00.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Stored);
}
const hasLibrary = waitForSource('source', 'library');

test('the records: a year is exact only where the material gives one year, and a doubt is stored with the date', hasLibrary, () => {
  const records = stored();
  assert.ok(records.length > 500);
  assert.ok(records.every((r) => r.prov.v >= RULES_VERSION), 'every record was made by the current rules');
  for (const r of records) {
    const year = r.facts?.find((f) => f.k === 'year')?.v;
    if (typeof year === 'number') {
      // One exact year: the start is that year, and there is no end and no doubt.
      assert.deepEqual([r.start?.y, r.start?.p, r.start?.note, r.end], [year, 'year', undefined, undefined], r.id);
    } else if (typeof year === 'string') {
      assert.ok(r.start !== undefined || r.end !== undefined, r.id);
      assert.ok(r.end !== undefined || r.start!.p === 'circa' || r.start!.note !== undefined, `${r.id}: "${year}" is a span or a doubt`);
    } else {
      assert.deepEqual([r.start, r.end], [undefined, undefined], r.id);
    }
    if (r.start && r.end) assert.ok(r.end.y >= r.start.y, r.id);
    // The sentence does not state an exact year that the dates do not.
    const said = /printed in (\d{4})\.$/.exec(r.desc ?? '');
    if (said) assert.deepEqual([r.start?.y, r.start?.p, r.end], [Number(said[1]), 'year', undefined], r.id);
  }
  const by = new Map(records.map((r) => [r.id, r]));
  const wazzani = by.get('source/wazzani-al-nashr-al-tayyib-ala-sharh-al-shaykh-al-tayyib')!;
  assert.deepEqual([wazzani.lic, wazzani.start, wazzani.end], ['stated-pd', { y: 1930, p: 'year' }, { y: 1934, p: 'circa', note: 'the catalogue gives 1933 or 1934' }]);
  assert.match(wazzani.desc!, /printed from 1930 to 1933 or 1934\.$/);
  const manyari = by.get('source/manyari-khatmat-al-faqih-al-allamah-al-mudarris-al-sayyid')!;
  assert.match(manyari.desc!, /printed between 1917 and 1930\.$/);
  assert.deepEqual([manyari.lic, manyari.start?.note, manyari.end?.note], ['pd', 'or later', 'or earlier']);
  assert.match(by.get('source/shinqiti-al-juz-al-awwal-al-juz-al-thalith-min-nashr-al-bunud')!.desc!, /printed in 1909 or 1910\.$/);
  // The Bulaq printing whose year the list took from the uploader's file names states no year.
  const bulaq = by.get('source/ibn-khaldun-kitab-al-ibar-wa-diwan-al-mubtada-wa-l-khabar')!;
  assert.deepEqual([bulaq.start, bulaq.end, bulaq.facts?.find((f) => f.k === 'year')], [undefined, undefined, undefined]);
});

test('the records: a book of Arabic Collections Online is public domain only when its last year of print is known and not after 1930', hasLibrary, () => {
  const records = stored().filter((r) => r.x?.aco?.length);
  assert.ok(records.length > 300);
  const counts = { pd: 0, stated: 0 };
  for (const r of records) {
    assert.ok(r.lic === 'pd' || r.lic === 'stated-pd', `${r.id}: ${r.lic}`);
    if (r.lic !== 'pd') { counts.stated++; continue; }
    counts.pd++;
    const last = r.end ?? r.start;
    assert.ok(last, `${r.id}: public domain without a year of print`);
    assert.ok(last!.y <= LAST_OPEN_YEAR, `${r.id}: printed until ${last!.y}`);
    // No end and "or later" is an open date; "about" without the two years of the catalogue is a question mark.
    assert.ok(r.end !== undefined || r.start!.note !== 'or later', `${r.id}: the last year of print is open`);
    if (last!.p === 'circa') {
      const two = /^the (?:catalogue|title page) gives (\d{4}) or (\d{4})$/.exec(last!.note ?? '');
      assert.ok(two && Number(two[2]) <= LAST_OPEN_YEAR, `${r.id}: the year of print is in doubt`);
    }
  }
  assert.ok(counts.pd > 0 && counts.stated > 0);
});

test('the records: volume labels are the ones that the catalogue states, each volume once', hasLibrary, () => {
  let stated = 0;
  for (const r of stored()) {
    const vols = r.x?.vols ?? [];
    assert.equal(new Set(vols.map((v) => v.v)).size, vols.length, `${r.id}: a volume label stands twice`);
    const said = vols.filter((v) => v.said !== undefined);
    for (const v of said) {
      const want = parseVolume(v.said);
      // A catalogue volume that names a volume gives the label, in a record of several volumes and in the label of one.
      if (want !== undefined && vols.length > 1) { assert.equal(v.v, want, `${r.id}: ${v.said}`); stated++; }
      if (want === undefined) assert.doesNotMatch(r.label, /, vol\. \d/, `${r.id}: "${v.said}" names no volume`);
    }
    // Two scans of one volume are one volume: no stated volume stands twice among the cited volumes.
    const named = said.map((v) => parseVolume(v.said)).filter((v) => v !== undefined);
    if (vols.length > 1) assert.equal(new Set(named).size, named.length, `${r.id}: one catalogue volume is cited twice`);
  }
  assert.ok(stated > 50);
  const by = new Map(stored().map((r) => [r.id, r]));
  const laws = by.get('source/majmuat-al-qawanin-al-tunisiyah')!;
  assert.deepEqual([laws.x!.vols!.map((v) => v.v), laws.x!.alt!.length], [['1', '2', '3'], 5]);
  assert.deepEqual(by.get('source/baladhuri-ansab-al-ashraf-bayrut')!.x!.vols!.map((v) => v.v), ['28-qism2', '28-qism3', '28-qism4', '28-qism7-1', '28-qism7-2']);
});

test('the records: no id names a holder, and no two records share an id', hasLibrary, () => {
  const records = stored();
  assert.equal(new Set(records.map((r) => r.id.toLowerCase())).size, records.length);
  for (const r of records) {
    assert.doesNotMatch(r.id, /(?:^|[-/])(?:mei|aub|auc|nyu|cornell|princeton)(?:-|$)|-copy(?:-|$)/, r.id);
    // The identifier that a library gave to its copy ("nyu_aco000611") is no part of the id.
    assert.doesNotMatch(r.id, /aco\d{6}/, r.id);
  }
  // The two scans of volume 14 of the journal are one record.
  const fourteen = records.filter((r) => /^source\/archives-marocaines-vol-14(?:-|$)/.test(r.id));
  assert.deepEqual(fourteen.map((r) => [r.id, r.lic, r.x?.alt?.map((s) => s.lic)]), [['source/archives-marocaines-vol-14', 'pd', ['read-only']]]);
});

test('the records: labels, names and sentences hold no working note, no praise of a copy and no language that the material does not decide', hasLibrary, () => {
  const NOTE = /another volume of the same printing|another [\p{L}-]+ copy|edition not identified|vols?\. in one file|\(probable:|\bMEI copy\b|\bIA date\b|DTIC ADA\d+/u;
  for (const r of stored()) {
    assert.doesNotMatch(r.label, NOTE, r.id);
    assert.doesNotMatch(r.desc ?? '', NOTE, r.id);
    for (const n of r.names ?? []) {
      assert.doesNotMatch(n.t, NOTE, r.id);
      assert.equal(uploaderWords(n.t), false, `${r.id}: ${n.t}`);
    }
    // A probable volume is not stated as a fact.
    if (/probably vol/.test(r.label)) assert.doesNotMatch(`${r.id} ${r.desc ?? ''}`, /vol(?:ume)?[- ]\d/, r.id);
    // A name is "Arabic in Latin letters" only beside the same name in Arabic script, or without a catalogue record.
    // An author that the title page names says nothing about a catalogue record.
    const ownPage = (x: typeof r, i?: number | number[]): boolean => x.src?.[Array.isArray(i) ? i[0]! : i ?? 0]?.id === x.id && /title page|cover/.test(x.src?.[Array.isArray(i) ? i[0]! : i ?? 0]?.loc ?? '');
    const latin = (r.names ?? []).some((n) => n.lang === 'ar-Latn');
    const arabic = (r.names ?? []).some((n) => n.lang === 'ar');
    if (latin && r.x?.aco?.length && r.facts?.some((f) => (f.k === 'author' || f.k === 'language') && !ownPage(r, f.s))) assert.ok(arabic, `${r.id}: ar-Latn without the Arabic title`);
    // The sentence names a language only when the record states one.
    const stated = r.facts?.find((f) => f.k === 'language');
    if (!stated && r.x?.aco?.length) assert.doesNotMatch(r.desc ?? '', /^Book in /, r.id);
  }
  const by = new Map(stored().map((r) => [r.id, r]));
  const atlas = by.get('source/basset-atlas-linguistiques-des-parlers-berberes-vol-1-pt1')!;
  // The catalogue leaves the end open ("1936-"), and the title page of the scan prints 1936.
  assert.equal(atlas.desc, 'Book by Andre Basset, volume 1, part 1, printed in 1936.');
  assert.deepEqual(atlas.names, [{ t: 'Atlas linguistiques des parlers berbères', lang: 'und', s: 0 }]);
  assert.match(by.get('source/al-idrisi-nuzhat-al-mushtaq')!.desc!, /^Book by al-Idrisi, edited and translated by /);
  assert.deepEqual(by.get('source/us-army-area-handbook-series')!.names!.map((n) => n.t), ['Area Handbook Series: Morocco: A Country Study']);
});

test('a line of In the library opens the page that a citation of it opens', () => {
  const book = (vols: ScanVolume[]) => ({ id: 'source/a', page: 'https://example.org/book', x: { vols } }) as unknown as Parameters<typeof placeOfHit>[0];
  const hidden = book([{ v: '1', ia: 'item', skip: [1, 2, 9] }]);
  assert.equal(placeOfHit(hidden, { s: 'source/a', v: 1, p: 8, n: 1 }), 'https://archive.org/details/item/page/n5', 'two hidden leaves stand before the page');
  assert.throws(() => placeOfHit(hidden, { s: 'source/a', v: 1, p: 9, n: 1 }), /does not show/);
  const files = book([{ v: '1', ia: 'item', file: 'One' }, { v: '2', ia: 'item', file: 'Two parts' }]);
  assert.equal(placeOfHit(files, { s: 'source/a', v: 2, p: 1, n: 1 }), 'https://archive.org/details/item/Two%20parts/page/n0');
  assert.equal(placeOfHit(book([{ v: '1' }]), { s: 'source/a', v: 1, p: 3, n: 1 }), 'https://example.org/book', 'a book elsewhere opens at its own page');
  assert.equal(placeOfHit(hidden, { s: 'source/a', n: 1 }), 'https://example.org/book');
});
