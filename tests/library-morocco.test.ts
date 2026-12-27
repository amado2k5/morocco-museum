// The rules of this museum's library (tools/ingest/lib/library.ts, the part below "The library of this museum").
// The labels are labels of the harvest lists (scripts/countries/morocco-books.json); the catalogue fields are the
// ones that the Internet Archive and Arabic Collections Online give for the same scans. No drive is needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  archivePrint, bookOf, byScript, citedReading, copyKey, fixMojibake, groupScans, idOf, labelParts, labelText, labelYears, licenceOf, marcAuthor, marcPrint, marcYears,
  oneVolume, otherReadings, partLabels, remember, scanKey, sentence, slugOf, splitListLabel, standsApart, stricter, volKey, volumeMark, xVol,
  type Before, type Group, type Rules, type Scan, type XVol, LAST_OPEN_YEAR, heldForSafety, withOwnCheck, lastPrintYear, pageNote, readPages, yearsWith, type TitlePage
} from '../tools/ingest/lib/library.ts';
import { isSlug } from '../tools/ingest/lib/slug.ts';

const ROOT = join(import.meta.dirname, '..');
const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy?: boolean }>;
// The rules that tools/ingest/library.ts passes.
const RULES: Rules = { apart: standsApart, sets: true, files: true, same: true };

const SLANE4 = 'Ibn Khaldun, Histoire des Berberes, tr. de Slane, vol. 4 (1856)';
const HAMET = 'al-Nasiri, Kitab el-Istiqca, tome 4, Les Merinides, tr. Ismael Hamet (Archives marocaines 33) (1934)';
const MERCIER2 = "Ernest Mercier, Histoire de l'Afrique septentrionale, vol. 2 (1888)";
const TORNBERG = "Ibn Abi Zar', Rawd al-Qirtas, ed. and Latin tr. C. J. Tornberg, Annales regum Mauritaniae, vols. 1-2 (1843-46)";

/** One item of a harvest list with the Internet Archive's own text in the index. */
function item(ia: string, label: string, more: Partial<Scan> & { lic?: string; lang?: string } = {}): Scan {
  const { lic, lang, ...rest } = more;
  const s: Scan = {
    ia, indexed: true, list: { label, lic: lic ?? 'pd', lang: lang ?? 'fr', list: 'morocco-books.json' },
    readings: [{ r: 'ia', f: `books-public-domain/archive-org/${ia}`, pages: 500, text_pages: 480, how: 'hocr' }], ...rest,
  };
  return cite(s);
}
/** What the tool does before it groups: it chooses the reading of each scan. */
function cite(s: Scan, kept?: string, chosen?: 'ia' | 'vision'): Scan {
  s.cited = citedReading(s, kept, chosen);
  s.indexed = s.cited !== undefined;
  s.folder = s.cited?.f;
  s.pages = s.cited?.pages ?? null;
  s.text_pages = s.cited?.text_pages;
  return s;
}
const one = (label: string, more: Partial<Scan> & { lic?: string; lang?: string } = {}): Group => {
  const groups = groupScans([item('an-item', label, more)], new Map(), RULES);
  assert.equal(groups.length, 1);
  return groups[0];
};

test('the four example labels: what the record shows, and what the label states', () => {
  // The year that closes the label goes to the date of the record. Nothing else is taken away.
  assert.equal(labelText(SLANE4), 'Ibn Khaldun, Histoire des Berberes, tr. de Slane, vol. 4');
  assert.equal(labelText(HAMET), 'al-Nasiri, Kitab el-Istiqca, tome 4, Les Merinides, tr. Ismael Hamet (Archives marocaines 33)');
  assert.equal(labelText(MERCIER2), "Ernest Mercier, Histoire de l'Afrique septentrionale, vol. 2");
  assert.equal(labelText(TORNBERG), "Ibn Abi Zar', Rawd al-Qirtas, ed. and Latin tr. C. J. Tornberg, Annales regum Mauritaniae, vols. 1-2");

  assert.deepEqual(labelParts(SLANE4), { author: 'Ibn Khaldun', titles: ['Histoire des Berberes'], lead: 1, roles: [{ role: 'translator', who: 'de Slane' }],
    volume: '4', word: 'vol', after: [] });
  assert.deepEqual(labelParts(HAMET), { author: 'al-Nasiri', titles: ['Kitab el-Istiqca'], lead: 1, roles: [{ role: 'translator', who: 'Ismael Hamet' }],
    volume: '4', word: 'tome', series: 'Archives marocaines 33', after: ['Les Merinides'] });
  assert.deepEqual(labelParts(MERCIER2), { author: 'Ernest Mercier', titles: ["Histoire de l'Afrique septentrionale"], lead: 1, roles: [], volume: '2', word: 'vol', after: [] });
  assert.deepEqual(labelParts(TORNBERG), { author: "Ibn Abi Zar'", titles: ['Rawd al-Qirtas', 'Annales regum Mauritaniae'], lead: 1,
    roles: [{ role: 'editor', who: 'C. J. Tornberg' }, { role: 'translator', who: 'C. J. Tornberg', into: 'Latin' }], volume: '1-2', word: 'vols', after: [] });

  assert.deepEqual(labelYears(SLANE4), { year: 1856 });
  assert.deepEqual(labelYears(HAMET), { year: 1934 });
  assert.deepEqual(labelYears(MERCIER2), { year: 1888 });
  assert.deepEqual(labelYears(TORNBERG), { year: 1843, yearEnd: 1846 });
});

test('the four example labels as records of one scan: label, sentence, facts and slug', () => {
  const slane = bookOf(one(SLANE4));
  assert.equal(slane.label, 'Ibn Khaldun, Histoire des Berberes, tr. de Slane, vol. 4');
  assert.equal(slane.desc, 'French translation by de Slane of a work by Ibn Khaldun, volume 4, printed in 1856.');
  assert.deepEqual([slane.author, slane.translator, slane.editor, slane.year], ['Ibn Khaldun', 'de Slane', undefined, 1856]);
  assert.equal(slane.slugs[0], 'ibn-khaldun-histoire-des-berberes-vol-4');

  // A book that was printed as a number of a journal's series is a book of its author. The series is a fact.
  const hamet = bookOf(one(HAMET, { lic: 'read-only', ia_meta: { title: 'ARCHIVES MAROCAINES 1934', creator: 'Asteroide', date: '1934' } }));
  assert.equal(hamet.kind, 'book');
  assert.equal(hamet.label, 'al-Nasiri, Kitab el-Istiqca, tome 4, Les Merinides, tr. Ismael Hamet (Archives marocaines 33)');
  assert.equal(hamet.desc, 'French translation by Ismael Hamet of a work by al-Nasiri, volume 4, printed in 1934.');
  assert.equal(hamet.series, 'Archives marocaines 33');
  assert.equal(hamet.slugs[0], 'al-nasiri-kitab-el-istiqca-tome-4');
  // A title in capitals that only repeats the name of the file is no name of the book.
  assert.deepEqual(hamet.names, []);

  const mercier = bookOf(one(MERCIER2));
  assert.equal(mercier.desc, 'Book in French by Ernest Mercier, volume 2, printed in 1888.');
  assert.equal(mercier.slugs[0], 'ernest-mercier-histoire-de-lafrique-septentrionale-vol-2');

  // One scan that holds two volumes is one volume of the record, with the label of the list: v.1-2.
  const g = one(TORNBERG, { lang: 'ar', ia_meta: { title: 'Annales regum Mauritaniae a condito idriidarum imperio ad annum fugae 726;', language: 'lat; ara', volume: '1-2' } });
  assert.deepEqual(g.vols.map((v) => v.v), ['1-2']);
  const tornberg = bookOf(g);
  assert.equal(tornberg.label, "Ibn Abi Zar', Rawd al-Qirtas, ed. and Latin tr. C. J. Tornberg, Annales regum Mauritaniae, vols. 1-2");
  assert.equal(tornberg.desc, "Book in Arabic by Ibn Abi Zar', edited and translated into Latin by C. J. Tornberg, volumes 1 and 2, printed from 1843 to 1846.");
  assert.deepEqual([tornberg.year, tornberg.yearEnd], [1843, 1846]);
  assert.equal(tornberg.slugs[0], 'ibn-abi-zar-rawd-al-qirtas');
  assert.deepEqual(tornberg.names, [{ t: 'Annales regum Mauritaniae a condito idriidarum imperio ad annum fugae 726', lang: 'la' }]);
});

const SLANE = [
  item('khaldun-v-1', "Ibn Khaldun, Histoire des Berberes et des dynasties musulmanes de l'Afrique septentrionale, tr. W. M. de Slane, vol. 1 (1852)",
    { ia_meta: { title: "Histoire des Berberes et des dynasties musulmanes de l'Afrique Septentrionale v 1", creator: 'Ibn Khaldūn' } }),
  item('khaldun-v-2', 'Ibn Khaldun, Histoire des Berberes, tr. de Slane, vol. 2 (1854)',
    { ia_meta: { title: "Histoire des Berberes et des dynasties musulmanes de l'Afrique Septentrionale v 2", creator: 'Ibn Khaldūn' } }),
  item('khaldun-v-3', 'Ibn Khaldun, Histoire des Berberes, tr. de Slane, vol. 3 (1856)',
    { ia_meta: { title: "Histoire des Berberes et des dynasties musulmanes de l'Afrique Septentrionale v 3", creator: 'Ibn Khaldūn' } }),
  item('khaldun-v-4', SLANE4, { ia_meta: { title: "Histoire des Berberes et des dynasties musulmanes de l'Afrique Septentrionale v 4", creator: 'Ibn Khaldūn' } }),
];
const MOJIBAKE = "Histoire de l'Afrique septentrionale (Berbe\u00cc\u0081rie) depuis les temps les plus recule\u00cc\u0081s jusqu'a\u00cc\u20ac la conque\u00cc\u201ate franc\u00cc\u00a7aise (1830).";
const MERCIER = [
  item('mercier-01', "Ernest Mercier, Histoire de l'Afrique septentrionale (Berberie), vol. 1 (1888)", { ia_meta: { title: MOJIBAKE, creator: 'Mercier, Ernest, 1840-1907', volume: 'v.1' } }),
  item('mercier-02', MERCIER2, { ia_meta: { title: MOJIBAKE, creator: 'Mercier, Ernest, 1840-1907', volume: 'v.2' } }),
  item('mercier-03', "Ernest Mercier, Histoire de l'Afrique septentrionale, vol. 3 (1891)", { ia_meta: { title: MOJIBAKE, creator: 'Mercier, Ernest, 1840-1907', volume: 'v.3' } }),
];

test('the volumes of one book are one record: the list and the catalogue both say so', () => {
  const groups = groupScans([...MERCIER, ...SLANE], new Map(), RULES);
  assert.equal(groups.length, 2);
  const slane = groups.find((g) => g.vols[0].scan.ia === 'khaldun-v-1')!;
  assert.deepEqual(slane.vols.map((v) => [v.v, v.scan.ia]), [['1', 'khaldun-v-1'], ['2', 'khaldun-v-2'], ['3', 'khaldun-v-3'], ['4', 'khaldun-v-4']]);
  const book = bookOf(slane);
  // The fullest label, without a volume; the fullest form of each name; the short title in the slug.
  assert.equal(book.label, "Ibn Khaldun, Histoire des Berberes et des dynasties musulmanes de l'Afrique septentrionale, tr. W. M. de Slane");
  assert.equal(book.translator, 'W. M. de Slane');
  assert.equal(book.desc, 'French translation by W. M. de Slane of a work by Ibn Khaldun, in 4 volumes, printed from 1852 to 1856.');
  assert.deepEqual([book.year, book.yearEnd], [1852, 1856]);
  assert.equal(book.slugs[0], 'ibn-khaldun-histoire-des-berberes');
  assert.deepEqual(book.names, [{ t: "Histoire des Berberes et des dynasties musulmanes de l'Afrique Septentrionale", lang: 'fr' }]);

  const mercier = groups.find((g) => g.vols[0].scan.ia === 'mercier-01')!;
  assert.deepEqual(mercier.vols.map((v) => v.v), ['1', '2', '3']);
  const m = bookOf(mercier);
  assert.equal(m.label, "Ernest Mercier, Histoire de l'Afrique septentrionale (Berberie)");
  assert.equal(m.desc, 'Book in French by Ernest Mercier, in 3 volumes, printed from 1888 to 1891.');
  assert.equal(m.slugs[0], 'ernest-mercier-histoire-de-lafrique-septentrionale');
  // The catalogue's title, with its letters read again as UTF-8.
  assert.equal(m.names[0].t, "Histoire de l'Afrique septentrionale (Berbérie) depuis les temps les plus reculés jusqu'à la conquête française (1830).");
});

test('nothing is joined by a guess', () => {
  // Another translator is another book, also under the same author and title.
  const istiqsa = groupScans([
    item('am-1923', 'al-Nasiri, Kitab el-Istiqca, tome 1, tr. A. Graulle (Archives marocaines 30) (1923)', { ia_meta: { title: 'ARCHIVES MAROCAINES 1923', creator: 'Asteroide' } }),
    item('am-1934', HAMET, { ia_meta: { title: 'ARCHIVES MAROCAINES 1934', creator: 'Asteroide' } }),
    item('fumey-1', 'al-Nasiri, Kitab el-Istiqca, tr. E. Fumey, Chronique de la dynastie alaouie du Maroc, vol. 1 (Archives marocaines 9) (1906)'),
    item('fumey-2', 'al-Nasiri, Kitab el-Istiqca, tr. E. Fumey, Chronique de la dynastie alaouie du Maroc, vol. 2 (Archives marocaines 10) (1907)'),
  ], new Map(), RULES);
  assert.deepEqual(istiqsa.map((g) => g.vols.map((v) => v.scan.ia)).sort(), [['am-1923'], ['am-1934'], ['fumey-1', 'fumey-2']]);

  // A label that only writes a shorter title joins when the catalogue gives both scans the same title and author…
  const short = (title2: string): Group[] => groupScans([
    item('chenier-1', "Louis de Chenier, Recherches historiques sur les Maures et histoire de l'empire de Maroc, vol. 1 (1787)", { ia_meta: { title: 'Recherches historiques sur les Maures', creator: 'Chénier, Louis de' } }),
    item('chenier-2', 'Louis de Chenier, Recherches historiques sur les Maures, vol. 2 (1787)', { ia_meta: { title: title2, creator: 'Chénier, Louis de' } }),
  ], new Map(), RULES);
  assert.equal(short('Recherches historiques sur les Maures').length, 1);
  // …and stays apart when it does not.
  assert.equal(short('Histoire des Maures').length, 2);

  // The same title and the same editor are enough: the list states both.
  const dozy = groupScans([
    item('bayan-1', "Ibn 'Idhari, al-Bayan al-Mughrib, ed. R. Dozy, Histoire de l'Afrique et de l'Espagne, vol. 1 (Arabic text) (1848)", { lang: 'ar' }),
    item('bayan-2', "Ibn 'Idhari, al-Bayan al-Mughrib, ed. R. Dozy, vol. 2 (Arabic text) (1851)", { lang: 'ar' }),
    item('bayan-fr-2', "Ibn 'Idhari, al-Bayan al-Mughrib, tr. E. Fagnan, vol. 2 (1904)"),
  ], new Map(), RULES);
  assert.deepEqual(dozy.map((g) => g.vols.map((v) => v.scan.ia)).sort(), [['bayan-1', 'bayan-2'], ['bayan-fr-2']]);

  // A printing that the label does not name is not the printing of another label.
  const cairo = groupScans([
    item('istiqsa-4', "al-Nasiri al-Salawi, Kitab al-Istiqsa li-akhbar duwal al-Maghrib al-Aqsa, Cairo al-Matba'a al-Bahiyya, vol. 4 (1312/1894-95)", { lang: 'ar' }),
    item('istiqsa-1', "al-Nasiri al-Salawi (d. 1897), Kitab al-Istiqsa li-akhbar duwal al-Maghrib al-Aqsa, vol. 1 (IA date '19--]'; probably the Cairo 1312 printing, to be confirmed from the title page)", { lang: 'ar' }),
  ], new Map(), RULES);
  assert.equal(cairo.length, 2);
  // "probably vol. 2" names no volume.
  assert.equal(volumeMark("al-Nasiri al-Salawi, Kitab al-Istiqsa, Cairo al-Matba'a al-Bahiyya, the volume on the rise of the Marinids, probably vol. 2"), undefined);
});

test('a journal series is not joined: each volume is a record of its own', () => {
  const scans = [
    item('am-02', 'Archives marocaines, vol. 2 (1905)'),
    item('am-06', 'Archives marocaines, vol. 6 (1906)'),
    item('am-13', "Archives marocaines, vol. 13: al-Wansharisi, al-Mi'yar, tr. E. Amar, La pierre de touche des fetwas, tome 2 (title page 1909; IA date blank)", { lic: 'read-only' }),
    item('am-14-a', 'Archives marocaines, vol. 14: N. Slouschz, Judeo-Hellenes et Judeo-Berberes (1908)'),
    item('am-14-b', 'Archives marocaines, vol. 14, MEI copy (IA date blank)', { lic: 'read-only' }),
    item('vt-01', 'Villes et tribus du Maroc, vol. 1: Casablanca et les Chaouia, t. 1 (1915)'),
    item('vt-10', 'Villes et tribus du Maroc, vol. 10: Region des Doukkala, t. 1, Les Doukkala (title page 1932; IA date 1915)', { lic: 'morocco-pd' }),
    item('hesp-1931', 'Hesperis (from 1960 Hesperis-Tamuda), annual volume 1931 (year in IA title); in copyright: read and cite', { lic: 'read-only' }),
    item('hesp-1932', 'Hesperis (from 1960 Hesperis-Tamuda), annual volume 1932 (year in IA title); in copyright: read and cite', { lic: 'read-only' }),
  ];
  const groups = groupScans(scans, new Map(), RULES);
  // Each volume of the series is a record of its own. The two scans of volume 14 are one record: the list gives
  // them the same journal and the same volume. The scan that may be copied is cited, the other one is kept.
  assert.equal(groups.length, scans.length - 1);
  assert.ok(groups.every((g) => g.vols.length === 1));
  const fourteen = groups.find((g) => g.vols[0].v === '14')!;
  assert.equal(fourteen.vols[0].scan.ia, 'am-14-a');
  assert.deepEqual(fourteen.alt.map((s) => s.ia), ['am-14-b']);
  assert.ok(groups.every((g) => g === fourteen || g.alt.length === 0));
  const books = new Map(groups.map((g) => [g.vols[0].scan.ia!, bookOf(g)]));
  assert.equal(books.get('am-02')!.kind, 'journal');
  assert.equal(books.get('am-02')!.desc, 'Journal in French, volume 2, printed in 1905.');
  assert.equal(books.get('am-02')!.author, undefined);
  // The work that fills a volume stays in the label. The sentence says what the volume is: a volume of the journal.
  assert.equal(books.get('am-13')!.label, "Archives marocaines, vol. 13: al-Wansharisi, al-Mi'yar, tr. E. Amar, La pierre de touche des fetwas, tome 2");
  assert.equal(books.get('am-13')!.desc, 'Journal in French, volume 13, printed in 1909.');
  // A series of books: each numbered volume is a book.
  assert.equal(books.get('vt-10')!.kind, 'book');
  assert.equal(books.get('vt-10')!.year, 1932);
  // Every slug says which volume it is. No id names the library that gave a copy ("MEI copy"), and the label
  // of the record does not name it either.
  const ids = ids2(groups);
  assert.deepEqual(scans.filter((s) => s.ia !== 'am-14-b').map((s) => ids.get(s.ia!)), ['source/archives-marocaines-vol-2', 'source/archives-marocaines-vol-6',
    'source/archives-marocaines-vol-13', 'source/archives-marocaines-vol-14', 'source/villes-et-tribus-du-maroc-vol-1', 'source/villes-et-tribus-du-maroc-vol-10',
    'source/hesperis-annual-volume-1931', 'source/hesperis-annual-volume-1932']);
  assert.equal(labelText('Archives marocaines, vol. 14, MEI copy (IA date blank)'), 'Archives marocaines, vol. 14');
  assert.ok([...ids.values()].every((id) => !/\bmei\b|copy/.test(id)));
});

/** The ids of the books of a run, as tools/ingest/library.ts gives them. */
function ids2(groups: Group[], before: Before = { id: new Map(), label: new Map(), folder: new Map() }): Map<string, string> {
  const ordered = [...groups].sort((a, b) => (scanKey(a.vols[0].scan) < scanKey(b.vols[0].scan) ? -1 : 1));
  const books = new Map(ordered.map((g) => [g, bookOf(g)]));
  const shared = new Map<string, number>();
  for (const b of books.values()) for (const s of b.slugs) shared.set(s, (shared.get(s) ?? 0) + 1);
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const g of ordered) {
    const keys = g.vols.flatMap((v) => (v.scan.part && v.scan.ia ? [scanKey(v.scan), `ia:${v.scan.ia}`] : [scanKey(v.scan)]));
    const id = idOf(keys, books.get(g)!.slugs, before, (i) => used.has(i), (s) => (shared.get(s) ?? 0) > 1);
    used.add(id);
    for (const v of g.vols) out.set(v.scan.ia ?? v.scan.aco!, id);
  }
  return out;
}

test('the files of one item are the volumes of one record, named by the files', () => {
  const part = (name: string, text = false): Scan => cite({
    ia: 'AMVOL34', indexed: text, files: 5, part: name, pdf: `${name}.pdf`,
    list: { label: 'Archives marocaines, vols. 22 (1914), 23 (scan of a 1970s reprint), 31, 32 (al-Nasiri, Istiqsa t.3, tr. Hamet, 1927) and 34 (IA date blank; one item)', lic: 'read-only', lang: 'fr', list: 'morocco-r2-books.json' },
    ...(text ? { readings: [{ r: 'ia' as const, f: 'books-public-domain/archive-org/AMVOL34', pages: 334, text_pages: 330, how: 'djvu' as const }] } : {}),
  });
  const files = ['ARCHIVES MAROCAINES VOL 22-1914', 'ARCHIVES MAROCAINES VOL 23', 'ARCHIVES MAROCAINES VOL 31', 'ARCHIVES MAROCAINES VOL 34-1917', 'ARCHIVES MAROCAINES1932'];
  assert.deepEqual(partLabels(files), ['22', '23', '31', '34', '1932']);
  // The last file carries a year, not its number: a person wrote the number down (schema/library-books.json, volumes).
  const byHand = new Map([['ia:AMVOL34/ARCHIVES MAROCAINES1932', '32']]);
  const groups = groupScans(files.map((f, i) => part(f, i === 0)), new Map(), { ...RULES, byHand });
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].vols.map((v) => v.v), ['22', '23', '31', '32', '34']);
  const book = bookOf(groups[0]);
  assert.equal(book.kind, 'journal');
  assert.equal(book.label, 'Archives marocaines, vols. 22 (1914), 23 (scan of a 1970s reprint), 31, 32 (al-Nasiri, Istiqsa t.3, tr. Hamet, 1927) and 34');
  assert.equal(book.desc, 'Journal in French, volumes 22, 23, 31, 32 and 34.');
  assert.equal(book.files, undefined);
  assert.equal(book.year, undefined);
  assert.equal(book.slugs[0], 'archives-marocaines-vols-22-34');
  // The address of a page names the file, and only the file with text has a folder of the index.
  const vols = groups[0].vols.map((v) => xVol(v.v, v.scan));
  assert.deepEqual(vols[0], { v: '22', ia: 'AMVOL34', f: 'books-public-domain/archive-org/AMVOL34', n: 330, r: 'ia', file: 'ARCHIVES MAROCAINES VOL 22-1914' });
  assert.deepEqual(vols[3], { v: '32', ia: 'AMVOL34', file: 'ARCHIVES MAROCAINES1932' });

  // The two files of one volume are files, not volumes.
  const half = (name: string): Scan => cite({ ia: 'afrique79', indexed: false, files: 2, part: name, pdf: `${name}.pdf`,
    list: { label: 'Revue africaine (Societe historique algerienne, Algiers), vol. 79 (1936, date in IA title); has articles on Morocco per the general index', lic: 'read-only', lang: 'fr', list: 'morocco-r2-books.json' } });
  const revue = groupScans([half('Revue africaine Alger v79_1936_t1'), half('Revue africaine Alger v79_1936_t2')], new Map(), RULES);
  assert.deepEqual(revue.map((g) => g.vols.map((v) => v.v)), [['79-1', '79-2']]);
  const r79 = bookOf(revue[0]);
  assert.deepEqual([r79.label, r79.desc, r79.files, r79.slugs[0]], ['Revue africaine (Societe historique algerienne, Algiers), vol. 79', 'Journal in French, volume 79, in 2 files, printed in 1936.', 2, 'revue-africaine-vol-79']);

  // Other names of files.
  assert.deepEqual(partLabels(['Revue africaine Alger v79_1936_t1', 'Revue africaine Alger v79_1936_t2']), ['1', '2']);
  assert.deepEqual(partLabels(['Sources inédites histoire du Maroc - Angleterre Tome 2', 'Sources inédites histoire du Maroc - France Index']), ['angleterre-tome-2', 'france-index']);
  assert.deepEqual(partLabels(['SAL00', 'SAL01', 'SIN']), ['sal00', 'sal01', 'sin']);
  // A label that names one volume: its files are parts of that volume.
  assert.equal(oneVolume('Revue africaine (Societe historique algerienne, Algiers), vol. 79 (1936, date in IA title); has articles on Morocco per the general index'), '79');
  assert.equal(oneVolume('H. de Castries, Sources inedites, 1re serie, Angleterre t. 2 (1925) and the France index volume (1926) (IA date blank)'), undefined);
});

test('two readings of one scan are one volume, and the record cites the documented reading', () => {
  const vision = { r: 'vision' as const, f: 'ocr/annales01__annales01', pages: 768, text_pages: 753 };
  const ia = { r: 'ia' as const, f: 'books-public-domain/archive-org/annales01', pages: 788, text_pages: 759, how: 'hocr' as const, skip: [1, 51, 52] };
  const scan = (): Scan => ({ ia: 'annales01', indexed: true, list: { label: TORNBERG, lic: 'pd', lang: 'ar', list: 'morocco-books.json' }, readings: [vision, ia] });

  // The museum's own reading is cited where the index has it: it reads Arabic, and its pages are the pages of the PDF.
  const g = groupScans([cite(scan())], new Map(), RULES)[0];
  const vols = g.vols.map((v) => xVol(v.v, v.scan));
  assert.deepEqual(vols, [{ v: '1-2', ia: 'annales01', f: 'ocr/annales01__annales01', n: 753, r: 'vision' }]);
  // The other reading is written down, and no volume cites it.
  assert.deepEqual(otherReadings(g.vols.map((v) => v.scan)), [{ f: 'books-public-domain/archive-org/annales01', r: 'ia', why: 'another reading of a cited scan' }]);

  // Without the museum's reading the Internet Archive's text is cited, with the leaves that its reader hides.
  const only = cite({ ...scan(), readings: [ia] });
  assert.deepEqual(xVol('1-2', only), { v: '1-2', ia: 'annales01', f: 'books-public-domain/archive-org/annales01', n: 759, r: 'ia', skip: [1, 51, 52] });

  // A page number never changes its meaning: the reading of an earlier run stays when a new reading arrives.
  assert.equal(citedReading(scan(), 'books-public-domain/archive-org/annales01')!.r, 'ia');
  // A person can move a book to the other reading (schema/library-books.json, readings).
  assert.equal(citedReading(scan(), 'books-public-domain/archive-org/annales01', 'vision')!.r, 'vision');
  // The record writes the folder in composed letters; the index may hold letter and mark apart.
  const arabic = { r: 'vision' as const, f: 'ocr/x__\u0627\u0654\u064a\u0627\u0645', pages: 10, text_pages: 10 };
  assert.equal(citedReading({ ia: 'x', indexed: true, readings: [{ ...ia, f: 'books-public-domain/archive-org/x' }, arabic] }, 'ocr/x__\u0623\u064a\u0627\u0645')!.f, arabic.f);

  // A text of the index that belongs to a file outside the harvest is never cited.
  const stray = cite({ ia: 'bundle', indexed: false, files: 2, part: 'Volume 10', unplaced: { f: 'books-public-domain/archive-org/bundle', pages: 400, of: 'Volume 1' } });
  assert.deepEqual(xVol('10', stray), { v: '10', ia: 'bundle', file: 'Volume 10' });
  assert.deepEqual(otherReadings([stray]), [{ f: 'books-public-domain/archive-org/bundle', of: 'Volume 1', why: 'the text of a file that the harvest does not hold' }]);
});

test("an uploader's name is never an author", () => {
  // The catalogue of the Internet Archive names the uploader as "creator". The author comes from the label of the list.
  const journal = bookOf(one('Archives marocaines, vol. 6 (1906)', { ia_meta: { title: 'ARCHIVES MAROCAINES 1906 Vol 06', creator: 'Asteroide', date: '1906' } }));
  assert.equal(journal.author, undefined);
  assert.ok(!JSON.stringify(journal).includes('Asteroide'));
  const book = bookOf(one(HAMET, { ia_meta: { title: 'ARCHIVES MAROCAINES 1934', creator: 'Asteroide', date: '1934' } }));
  assert.equal(book.author, 'al-Nasiri');
  assert.ok(!JSON.stringify(book).includes('Asteroide'));
  // A label without an author: none is taken from anywhere else.
  const anon = bookOf(one('al-Dhakhira al-saniyya (history of the Marinid dynasty), 1921 printing (BULAC: Domaine public)', { lang: 'ar', ia_meta: { creator: 'BULAC' } }));
  assert.deepEqual([anon.author, anon.year, anon.label], [undefined, 1921, 'al-Dhakhira al-saniyya (history of the Marinid dynasty), 1921 printing']);
  assert.equal(bookOf(one("Anonymous (attrib. Ibn al-Khatib), al-Hulal al-mawshiyya fi dhikr al-akhbar al-Marrakushiyya, Tunis, editio princeps (1329/1911)", { lang: 'ar' })).author, undefined);
  // The editor and the translator are not authors.
  const guide = bookOf(one('Marcel Monmarche (ed.), Le Maroc (Guides bleus) (1919)'));
  assert.deepEqual([guide.author, guide.editor, guide.desc], [undefined, 'Marcel Monmarche', 'Book in French, edited by Marcel Monmarche, printed in 1919.']);
  assert.equal(guide.slugs[0], 'le-maroc-monmarche');

  // Arabic Collections Online: the main entry of the catalogue is the author; the library that gave the copy is not.
  const marc = { authors: ['Adʹham, ʻAlī,', 'Jafet Memorial Library.'], record: { author: 'Adʹham, ʻAlī,', author_kind: 'person' as const, title: 'Ṣaqr Quraysh :', language: 'ara' } };
  assert.deepEqual(marcAuthor(marc), { heading: 'Adʹham, ʻAlī', family: 'Adʹham', name: 'ʻAlī Adʹham' });
  // A body that issued the book is not its author either.
  assert.deepEqual(marcAuthor({ record: { author: 'Tunisia.', author_kind: 'body' } }), { body: 'Tunisia' });
  // A volume without a catalogue record has only a list of names, and the library can be among them: no author.
  assert.deepEqual(marcAuthor({ authors: ['Jafet Memorial Library.'] }), {});
});

test("a 'read-only' book cannot be copied", () => {
  const lic = (cls: string): { cls: string; basis: string } => licenceOf(item('x', 'A Book (1990)', { lic: cls }), classes);
  assert.equal(lic('read-only').cls, 'read-only');
  assert.equal(classes['read-only'].copy, false);
  assert.equal(lic('morocco-pd').cls, 'morocco-pd');
  assert.equal(classes['morocco-pd'].copy, false);
  assert.equal(lic('pd').cls, 'pd');
  assert.equal(classes.pd.copy, true);
  assert.equal(lic('read-only').basis, 'harvest list morocco-books.json: read-only');
  // A book takes the strictest class of its volumes.
  assert.equal(stricter('pd', 'read-only'), 'read-only');
  assert.equal(stricter('morocco-pd', 'pd'), 'morocco-pd');
  // A status that the lists do not have yet gives no right to copy.
  assert.equal(classes[lic('something new').cls].copy, false);
  // The statement of the holder in the harvest manifest.
  const aco: Scan = { aco: 'nyu_aco000001', indexed: false, manifest: { license: ['Public domain'], rights: [], pdfs: 1, bytes: 1 } };
  assert.equal(licenceOf(aco, classes).cls, 'pd');
  // A rights statement of the scan that is stricter than the list wins.
  const nc = item('y', 'A Book (1928)', { lic: 'pd', ia_meta: { licenseurl: 'http://creativecommons.org/licenses/by-nc-nd/3.0/' } });
  assert.equal(licenceOf(nc, classes).cls, 'nc');
});

test('a book that is public domain on the word of its holder alone is copied only when the year of print confirms it', () => {
  const stated = { cls: 'pd', basis: 'harvest manifest: Public domain (statement of the holder)' };
  // Printed in or before the last open year: the year confirms the statement.
  assert.deepEqual(withOwnCheck(stated, true, LAST_OPEN_YEAR), stated);
  assert.deepEqual(withOwnCheck(stated, true, 1885), stated);
  // Printed later, or with no year: read and cite, copy nothing. The holder's statement stays in the basis.
  const late = withOwnCheck(stated, true, LAST_OPEN_YEAR + 1);
  assert.equal(late.cls, 'stated-pd');
  assert.equal(classes['stated-pd'].copy, false);
  assert.match(late.basis, /^harvest manifest: Public domain \(statement of the holder\); printed in 1931, /);
  assert.match(withOwnCheck(stated, true, undefined).basis, /no year of print is known/);
  assert.equal(withOwnCheck(stated, true, undefined).cls, 'stated-pd');
  // A book that a harvest list names was judged by a person: the rule does not touch it.
  assert.deepEqual(withOwnCheck({ cls: 'pd', basis: 'harvest list morocco-books.json: pd' }, false, 1985), { cls: 'pd', basis: 'harvest list morocco-books.json: pd' });
  // A class that is closed already stays as it is.
  assert.equal(withOwnCheck({ cls: 'read-only', basis: 'x' }, true, 1990).cls, 'read-only');
  // A sentence that is read as the holder's statement (`stated-pd`) is confirmed by the year, on each side of the limit.
  const said = { cls: 'stated-pd', basis: 'harvest manifest: Public domain (the library says so)' };
  assert.deepEqual(withOwnCheck(said, true, 1930), { cls: 'pd', basis: said.basis });
  assert.deepEqual(withOwnCheck(said, true, 1931), { cls: 'stated-pd', basis: `${said.basis}; printed in 1931, so the year of print does not confirm the statement` });
  assert.equal(withOwnCheck(said, true, undefined).cls, 'stated-pd');
  assert.match(withOwnCheck(said, true, undefined).basis, /no year of print is known/);
  // The class that a person gave in a harvest list is not changed by the year.
  assert.deepEqual(withOwnCheck({ cls: 'stated-pd', basis: 'harvest list x' }, false, 1900), { cls: 'stated-pd', basis: 'harvest list x' });
  // The new class is less open than every class that may be copied, and more open than "read and cite only".
  assert.equal(stricter('pd', 'stated-pd'), 'stated-pd');
  assert.equal(stricter('stated-pd', 'read-only'), 'read-only');
});

test('ids, volume labels and readings are the same on a second run', () => {
  const scans = (): Scan[] => [...SLANE, ...MERCIER,
    item('bayan-1', "Ibn 'Idhari, al-Bayan al-Mughrib, ed. R. Dozy, Histoire de l'Afrique et de l'Espagne, vol. 1 (Arabic text) (1848)", { lang: 'ar' }),
    item('bayan-fr-1', "Ibn 'Idhari, al-Bayan al-Mughrib, tr. E. Fagnan, Histoire de l'Afrique et de l'Espagne, vol. 1 (1901)"),
    item('am-02', 'Archives marocaines, vol. 2 (1905)'),
  ].map((s) => ({ ...s }));
  const first = groupScans(scans(), new Map(), RULES);
  const ids = ids2(first);
  assert.equal(ids.get('khaldun-v-4'), 'source/ibn-khaldun-histoire-des-berberes');
  assert.equal(ids.get('mercier-02'), 'source/ernest-mercier-histoire-de-lafrique-septentrionale');
  // Two editions of one work: both say which they are.
  assert.equal(ids.get('bayan-1'), 'source/ibn-idhari-al-bayan-al-mughrib-vol-1-dozy');
  assert.equal(ids.get('bayan-fr-1'), 'source/ibn-idhari-al-bayan-al-mughrib-vol-1-fagnan');
  for (const id of ids.values()) assert.ok(isSlug(id.slice('source/'.length)), id);

  // What the first run wrote, as the second run reads it from the records.
  const before: Before = { id: new Map(), label: new Map(), folder: new Map() };
  for (const g of first) remember(before, ids.get(g.vols[0].scan.ia!)!, g.vols.map((v) => xVol(v.v, v.scan)));

  // The second run has the scans in another order, a new reading for a cited scan, a second volume for a book
  // that had one, and a new book whose slug an old book has.
  const again = scans().reverse();
  const v4 = again.find((s) => s.ia === 'khaldun-v-4')!;
  v4.readings = [{ r: 'vision', f: 'ocr/khaldun-v-4__khaldun-v-4', pages: 620, text_pages: 618 }, ...v4.readings!];
  again.push(item('bayan-2', "Ibn 'Idhari, al-Bayan al-Mughrib, ed. R. Dozy, vol. 2 (Arabic text) (1851)", { lang: 'ar' }));
  again.push(item('mercier-other', "Ernest Mercier, Histoire de l'Afrique septentrionale, 2nd printing (1905)"));
  for (const s of again) cite(s, before.folder.get(scanKey(s)));
  const second = groupScans(again, before.label, RULES);
  const ids2nd = ids2(second, before);
  for (const [scan, id] of ids) assert.equal(ids2nd.get(scan), id, scan);
  // The old book keeps its id, also with a new volume; the new book takes a longer one.
  assert.equal(ids2nd.get('bayan-2'), 'source/ibn-idhari-al-bayan-al-mughrib-vol-1-dozy');
  assert.equal(ids2nd.get('mercier-other'), 'source/ernest-mercier-histoire-de-lafrique-septentrionale-2nd-printing');
  // The page numbers of volume 4 still mean the reading of the first run.
  const slane = second.find((g) => g.vols.some((v) => v.scan.ia === 'khaldun-v-4'))!;
  assert.deepEqual(slane.vols.map((v) => v.v), ['1', '2', '3', '4']);
  assert.equal(xVol('4', slane.vols[3].scan).f, 'books-public-domain/archive-org/khaldun-v-4');
  // The key of a volume of a record is the key of its scan.
  const vol: XVol = { v: '22', ia: 'AMVOL34', file: 'ARCHIVES MAROCAINES VOL 22-1914' };
  assert.equal(volKey(vol), scanKey({ ia: 'AMVOL34', indexed: false, files: 5, part: 'ARCHIVES MAROCAINES VOL 22-1914' }));
  assert.equal(volKey({ v: '1', aco: 'nyu_aco000001' }), scanKey({ aco: 'nyu_aco000001', indexed: false }));
});

test('the year of a label: only what the museum read in the book', () => {
  const y = labelYears;
  // The date of the Internet Archive's catalogue alone is not a year of print.
  assert.deepEqual(y('Vincent Sheean, An American among the Riffi (IA date 1925)'), {});
  assert.deepEqual(y('Revue du monde musulman, vol. 12 (IA date 1907, the start of the series)'), {});
  assert.deepEqual(y('Archives marocaines, vol. 15 (title 1909; IA date 1919)'), { year: 1909 });
  assert.deepEqual(y('Villes et tribus du Maroc, vol. 11: Region des Doukkala, t. 2, Azemmour et sa banlieue (title page 1932; IA date 1915)'), { year: 1932 });
  assert.deepEqual(y("al-Qadiri, Nashr al-mathani, Fes lithograph, vol. 2 (1310/1892)"), { year: 1892 });
  assert.deepEqual(y("al-Maqqari, Nafh al-tib min ghusn al-Andalus al-ratib, Cairo al-Azhariyya, vols. 1-4 (1302-04/1884-87)"), { year: 1884, yearEnd: 1887 });
  assert.deepEqual(y('Thomas Pellow, The History of the Long Captivity and Adventures of Thomas Pellow in South-Barbary (c. 1740)'), { year: 1740, circa: true });
  assert.deepEqual(y("Luis del Marmol Carvajal, L'Afrique de Marmol, tr. Perrot d'Ablancourt, tome 2 (Paris 1667)"), { year: 1667 });
  assert.deepEqual(y('Ibn Battuta, Voyages, Arabic text with French tr. by C. Defremery and B. R. Sanguinetti, vol. 1 (1874 printing; first 1853)'), { year: 1874 });
  assert.deepEqual(y('Edmond Destaing, Textes arabes en parler des Chleuhs du Sous (Gallica scan; IA date 1920, printed edition 1937; author d. 1940)'), { year: 1937 });
  assert.deepEqual(y("al-Maqqari, Azhar al-riyad fi akhbar 'Iyad, Cairo, 1939-42"), { year: 1939, yearEnd: 1942 });
  assert.deepEqual(y('Hesperis (from 1960 Hesperis-Tamuda), annual volume 1931 (year in IA title); in copyright: read and cite'), { year: 1931 });
  // The date of the Internet Archive and the names that an uploader gave to the files are not a year of print.
  assert.deepEqual(y("Ibn Khaldun, Kitab al-'Ibar wa-diwan al-mubtada' wa-l-khabar, Bulaq printing (IA date and file names: 1865), vols. 2-6 only (vols. 1 and 7 already held); colour scan"), {});
  // A label that gives a year to each volume states no year for the whole, and keeps every year where it stands.
  const castries = 'H. de Castries, Sources inedites, 1re serie, Angleterre t. 2 (1925) and the France index volume (1926) (IA date blank)';
  assert.deepEqual(y(castries), {});
  assert.equal(labelText(castries), 'H. de Castries, Sources inedites, 1re serie, Angleterre t. 2 (1925) and the France index volume (1926)');
  // The notes of the person who wrote the list are not words of the book.
  assert.equal(labelText("Ibn Khaldun, Kitab al-'Ibar wa-diwan al-mubtada' wa-l-khabar, Bulaq printing (IA date and file names: 1865), vols. 2-6 only (vols. 1 and 7 already held); colour scan"),
    "Ibn Khaldun, Kitab al-'Ibar wa-diwan al-mubtada' wa-l-khabar, Bulaq printing, vols. 2-6");
  assert.equal(labelText('Robert Montagne, Les Berberes et le Makhzen dans le sud du Maroc (1930; IA date blank; author d. 1954)'), 'Robert Montagne, Les Berberes et le Makhzen dans le sud du Maroc');
  // A volume number that the list calls probable is said as probable, and it is no volume of the record.
  const probable = 'Archives marocaines, vol. 1 (probable: opens with Salmon and Michaux-Bellaire, Une tribu marocaine: les Fahcya) (1904)';
  assert.equal(labelText(probable), 'Archives marocaines, probably vol. 1 (opens with Salmon and Michaux-Bellaire, Une tribu marocaine: les Fahcya)');
  assert.equal(splitListLabel(probable).volume, undefined);
  const guessed = bookOf(groupScans([item('am-x', probable)], new Map(), RULES)[0]);
  assert.equal(guessed.desc, 'Journal in French, printed in 1904.');
  assert.deepEqual(guessed.slugs.filter((slug) => /vol/.test(slug)), []);
});

test('the catalogue of Arabic Collections Online: year, publisher, copies of one edition', () => {
  assert.deepEqual(marcYears({ date: '1955', date_statement: '1375 H. = 1955 M.' }), { year: 1955 });
  assert.deepEqual(marcYears({ date: '1902', date_statement: '1320 H., [1902? M.]' }), { year: 1902, circa: true });
  assert.deepEqual(marcYears({ date: '1931', date_statement: '1931-1947.' }), { year: 1931, yearEnd: 1947 });
  // The book gives the year; the coded date of the record is wrong or empty.
  assert.deepEqual(marcYears({ date: '18uu', date_statement: '1949.' }), { year: 1949 });
  // A century is not a year.
  assert.deepEqual(marcYears({ date: '1900', date_statement: '[19--]' }), {});
  assert.deepEqual(marcYears({ date: 'uuuu', date_statement: '[19??]' }), {});
  assert.deepEqual(marcYears({ date: '1936' }), { year: 1936 });
  assert.deepEqual(marcPrint({ place: '[Morocco] :', publisher: '[publisher not identified],' }), { place: '[Morocco]' });
  assert.deepEqual(marcPrint({ place: '[al-Qāhirah :', publisher: 'Maṭbaʿat Būlāq],' }), { place: '[al-Qāhirah]', publisher: '[Maṭbaʿat Būlāq]' });
  assert.deepEqual(marcPrint({ place: 'Tūnis :', publisher: 'Maṭbaʻat al-ʻArab,' }), { place: 'Tūnis', publisher: 'Maṭbaʻat al-ʻArab' });
  assert.deepEqual(marcPrint({ place: '[Cairo] : Jamʻyat al-thaqāfah al-islāmiyah,' }), { place: '[Cairo]', publisher: 'Jamʻyat al-thaqāfah al-islāmiyah' });
  assert.deepEqual(archivePrint('London : Methuen & Co.'), { place: 'London', publisher: 'Methuen & Co.' });
  assert.deepEqual(archivePrint('Oxford, UK ; Cambridge, USA : Blackwell'), { place: 'Oxford, UK ; Cambridge, USA', publisher: 'Blackwell' });
  assert.deepEqual(archivePrint('E. J. Brill'), { publisher: 'E. J. Brill' });
  // Without the colon a town of the list parts the two, before or after the publisher; a university keeps its town.
  assert.deepEqual(archivePrint('Paris E. Leroux'), { place: 'Paris', publisher: 'E. Leroux' });
  assert.deepEqual(archivePrint('London, Macmillan and co.'), { place: 'London', publisher: 'Macmillan and co.' });
  assert.deepEqual(archivePrint('New York, London, The Century Co'), { place: 'New York, London', publisher: 'The Century Co' });
  assert.deepEqual(archivePrint('Jules Carbonel (Alger)'), { place: 'Alger', publisher: 'Jules Carbonel' });
  assert.deepEqual(archivePrint('Routledge Kegan Paul Ltd. London'), { place: 'London', publisher: 'Routledge Kegan Paul Ltd.' });
  assert.deepEqual(archivePrint('Alger'), { place: 'Alger' });
  assert.deepEqual(archivePrint('Cambridge [Eng.] University Press'), { publisher: 'Cambridge [Eng.] University Press' });
  assert.deepEqual(archivePrint('[éditeur inconnu] (فاس); [éditeur inconnu] (Fās)'), { place: 'فاس' });
  assert.deepEqual(marcPrint({ place: 'Misr :', publisher: ': Ṭubiʻa bi-Miṣr' }), { place: 'Misr', publisher: 'Ṭubiʻa bi-Miṣr' });
  assert.deepEqual(archivePrint('[S.l.] : [s.n.]'), {});
  // A volume without a catalogue record: the list of the chosen volumes writes a field in two scripts, and one date.
  assert.deepEqual(marcPrint({ place: '| Dimashq | دمشق :', publisher: '| al-Maṭbaʻah al-ʻumūmiyah |  |' }), { place: 'Dimashq', publisher: 'al-Maṭbaʻah al-ʻumūmiyah' });
  assert.deepEqual(marcYears({ date: '1952?' }), { year: 1952, circa: true });
  // An open date: the book was printed from 1953, and the catalogue does not say until when.
  assert.deepEqual(marcYears({ date: '[1953]-' }), { year: 1953, open: true });
  assert.deepEqual(marcYears({ date: '19uu' }), {});

  const volume = (aco: string, bsn: string, more: object = {}, text = false): Scan => cite({
    aco, indexed: text, marc: { bsn, title: 'Tūnis al-thāʼirah', place: 'al-Qāhirah :', publisher: 'Lajnat Taḥrīr al-Maghrib al-ʻArabī,', date: '1954', date_statement: '1954.',
      handle: 'http://hdl.handle.net/2333.1/abc', record: { author: 'Balhawān, ʻAlī.', author_kind: 'person', title: 'Tūnis al-thāʼirah /', title_ar: 'تونس الثائرة / علي البلهوان.', language: 'ara' }, ...more },
    ...(text ? { readings: [{ r: 'vision' as const, f: `ocr/${aco}__${aco}_hi`, pages: 200, text_pages: 190 }] } : {}),
  });
  // Two libraries gave their copy of one edition: one book. The scan with text is cited, the other is kept.
  const copies = groupScans([volume('aub_aco000001', 'b1'), volume('columbia_aco000002', 'b2', {}, true)], new Map(), RULES);
  assert.equal(copies.length, 1);
  assert.deepEqual(copies[0].vols.map((v) => v.scan.aco), ['columbia_aco000002']);
  assert.deepEqual(copies[0].alt.map((s) => s.aco), ['aub_aco000001']);
  assert.equal(copyKey(copies[0].vols[0].scan.marc!), copyKey(copies[0].alt[0].marc!));
  // Another town of print is another edition; a place that the cataloguer did not find joins nothing.
  assert.equal(groupScans([volume('aub_aco000001', 'b1'), volume('columbia_aco000002', 'b2', { place: 'Tūnis :' })], new Map(), RULES).length, 2);
  assert.equal(groupScans([volume('aub_aco000001', 'b1'), volume('columbia_aco000002', 'b2', { place: '[Place of publication not identified] :' })], new Map(), RULES).length, 2);
  // The volumes of one catalogue record are the volumes of one book, with the labels of the catalogue.
  const set = groupScans([volume('nyu_aco000011', 'b9', { volume: 'v.2' }), volume('nyu_aco000010', 'b9', { volume: 'v.1' })], new Map(), RULES);
  assert.deepEqual(set.map((g) => g.vols.map((v) => [v.v, v.scan.aco])), [[['1', 'nyu_aco000010'], ['2', 'nyu_aco000011']]]);

  // The record: the family name and the title in plain letters; the catalogue's own letters and the Arabic script are names.
  const plain = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʻʼʹ]/g, "'");
  const book = bookOf(copies[0], plain);
  assert.equal(book.label, "Balhawan, Tunis al-tha'irah");
  assert.deepEqual(book.names, [{ t: 'Tūnis al-thāʼirah', lang: 'ar-Latn' }, { t: 'تونس الثائرة', lang: 'ar' }]);
  assert.equal(book.desc, "Book in Arabic by 'Ali Balhawan, printed in 1954.");
  assert.deepEqual([book.author, book.publisher, book.year], ['Balhawān, ʻAlī', 'Lajnat Taḥrīr al-Maghrib al-ʻArabī', 1954]);
  // The slugs: the title; then the town, the year, both; then the printer, for a twin that states no town.
  assert.deepEqual(book.slugs, ['balhawan-tunis-al-thairah', 'balhawan-tunis-al-thairah-al-qahirah', 'balhawan-tunis-al-thairah-1954', 'balhawan-tunis-al-thairah-al-qahirah-1954',
    'balhawan-tunis-al-thairah-lajnat-tahrir-al-maghrib-al-arabi', 'balhawan-tunis-al-thairah-lajnat-tahrir-al-maghrib-al-arabi-1954']);
  // A title in another language is in plain letters in the label too, and is a name in that language.
  const french = bookOf(groupScans([volume('aub_aco000999', 'b7', { title: 'Hayy Ben Yaqdhân', record: { author: 'Ibn Ṭufayl, Muḥammad ibn ʻAbd al-Malik, -1185', author_kind: 'person', title: 'Hayy Ben Yaqdhân /', language: 'fre' } })], new Map(), RULES)[0], plain);
  assert.deepEqual([french.label, french.names, french.desc], ['Ibn Tufayl, Hayy Ben Yaqdhan', [{ t: 'Hayy Ben Yaqdhân', lang: 'fr' }], "Book in French by Muhammad ibn 'Abd al-Malik Ibn Tufayl, printed in 1954."]);
  // No language in the catalogue: no sentence.
  assert.equal(bookOf(groupScans([cite({ aco: 'princeton_aco000284', indexed: false, marc: { title: 'Ghurūb al-Andalus', authors: ['Abāẓah, ʻAzīz'] } })], new Map(), RULES)[0], plain).desc, undefined);
});

test('the title of the Internet Archive as a name of the book', () => {
  // One title in two scripts is two names.
  assert.deepEqual(byScript('الرحلة العياشية Al-Riḥlaẗ al-ʻayyāšiyyaẗ'), ['الرحلة العياشية', 'Al-Riḥlaẗ al-ʻayyāšiyyaẗ']);
  assert.deepEqual(byScript("Anthologie d'auteurs arabes = كتاب نفح الازهار"), ["Anthologie d'auteurs arabes", 'كتاب نفح الازهار']);
  assert.deepEqual(byScript('Histoire des Berbères'), ['Histoire des Berbères']);
  // A title that changes its script more than once stays as the catalogue writes it.
  assert.deepEqual(byScript('Kitab الاستقصا li-akhbar المغرب'), ['Kitab الاستقصا li-akhbar المغرب']);
  const ms = bookOf(one("Abu Salim al-'Ayyashi, al-Rihla al-'Ayyashiyya (Ma' al-mawa'id), manuscript, MMSH MS 051", { lang: 'ar', ia_meta: { title: 'الرحلة العياشية Al-Riḥlaẗ al-ʻayyāšiyyaẗ' } }));
  assert.deepEqual(ms.names, [{ t: 'الرحلة العياشية', lang: 'ar' }, { t: 'Al-Riḥlaẗ al-ʻayyāšiyyaẗ', lang: 'ar-Latn' }]);
  assert.equal(ms.kind, 'manuscript');
  assert.equal(ms.desc, "Manuscript in Arabic by Abu Salim al-'Ayyashi.");
  // The catalogue's mark for "no publisher" is no publisher.
  assert.equal(bookOf(one('al-Nasiri al-Salawi, Kitab al-Istiqsa, vol. 1', { lang: 'ar', ia_meta: { publisher: 'د.ن' } })).publisher, undefined);
  assert.equal(bookOf(one('A. J. Dawson, Things Seen in Morocco (1904)', { lang: 'en', ia_meta: { publisher: 'London : Methuen & Co.,' } })).publisher, 'Methuen & Co.');
  // The date of the catalogue is not the year of print, and its title is not the label.
  const dawson = bookOf(one('A. J. Dawson, Things Seen in Morocco (IA date 1904)', { lang: 'en', ia_meta: { title: 'Things seen in Morocco', date: '1904' } }));
  assert.deepEqual([dawson.year, dawson.desc, dawson.names], [undefined, 'Book in English by A. J. Dawson.', [{ t: 'Things seen in Morocco', lang: 'en' }]]);
});

test('small rules: letters, slugs, sentences', () => {
  assert.equal(fixMojibake('Berbe\u00cc\u0081rie'), 'Berbérie');
  assert.equal(fixMojibake('Hespéris'), 'Hespéris');
  assert.equal(fixMojibake('Mémoire “Maroc”'), 'Mémoire “Maroc”');
  // A slug is not cut inside a word, does not end in a small word, and does not write the author twice.
  assert.equal(slugOf('Relation de la captivite du Sr. Mouette dans les royaumes de Fez et de Maroc', 48, 'Germain Mouette'), 'germain-mouette-relation-de-la-captivite');
  assert.equal(slugOf('Hashiyat al-Bannani ala Sharh al-Jalal', 64, 'Bannani'), 'bannani-hashiyat-ala-sharh-al-jalal');
  assert.equal(slugOf('Muqaddimat Ibn Khaldun', 64, 'Ibn Khaldun'), 'ibn-khaldun-muqaddimat');
  // A word that the title itself repeats is the title.
  assert.equal(slugOf('Tahafot al-Tahafot', 64, 'Averroes'), 'averroes-tahafot-al-tahafot');
  assert.equal(sentence({ kind: 'book', langs: [], vols: [] }), undefined);
  assert.equal(sentence({ kind: 'book', langs: ['fr'], author: 'Stephane Gsell', vols: ['1', '2', '3'], year: 1913, allYears: false }), 'Book in French by Stephane Gsell, in 3 volumes, printed from 1913.');
  assert.equal(sentence({ kind: 'book', langs: ['ar'], author: 'Ibn Khaldun', vols: ['1', '7'] }), 'Book in Arabic by Ibn Khaldun, volumes 1 and 7.');
  assert.equal(sentence({ kind: 'journal', langs: ['fr'], vols: [], volume: '79', files: 2, year: 1936 }), 'Journal in French, volume 79, in 2 files, printed in 1936.');
  assert.equal(sentence({ kind: 'journal', langs: ['fr'], vols: [], volume: '2-fasc3', year: 1917 }), 'Journal in French, volume 2, part 3, printed in 1917.');
  assert.equal(sentence({ kind: 'manuscript', langs: ['ar'], author: 'al-Wansharisi', vols: [], year: 1786 }), 'Manuscript in Arabic by al-Wansharisi.');
});

test('a record whose words match the content-safety list is not written', () => {
  // The phrase is put together here, so that this file does not hold it.
  const phrase = ['Islamic', 'State'].join(' ');
  assert.equal(heldForSafety({ id: 'source/a-book', label: `A Scholar, The Tribes and the ${phrase}: a Study` }), true);
  assert.equal(heldForSafety({ id: 'source/a-book', label: 'A Scholar, The Tribes and the Sultanate: a Study' }), false);
});

test('the title pages of a book settle its years, its author and its publisher', () => {
  const row = (o: Partial<TitlePage>): TitlePage => ({ scan: 'x', leaf: 5, says: 'Title page.', ...o });
  // One volume, one year. A Hijri year covers two years of the common era.
  assert.deepEqual(yearsWith(readPages([row({ year: 1920 })], 1), { year: 1921 }), { year: 1920 });
  assert.deepEqual(yearsWith(readPages([row({ year: 1909, or: 1910 })], 1), { year: 1909, circa: true }), { year: 1909, or: 1910 });
  // Every volume was read: the span of the pages stands, not the open year of the catalogue.
  assert.deepEqual(yearsWith(readPages([row({ year: 1928 }), row({ year: 1920 })], 2), { year: 1913, open: true }), { year: 1920, yearEnd: 1928 });
  // One of two volumes was read: the catalogue still counts, and an open end stays open.
  assert.deepEqual(yearsWith(readPages([row({ year: 1928 })], 2), { year: 1913, open: true }), { year: 1913, yearEnd: 1928, open: true });
  // A facsimile without a year of its own: the year of the catalogue is that of the original, and no year of print is known.
  assert.deepEqual(yearsWith(readPages([row({ closed: true })], 1), { year: 1908 }), { open: true });
  // A row that only says what was seen changes nothing.
  assert.deepEqual(yearsWith(readPages([row({})], 1), { year: 1908 }), { year: 1908 });
  assert.equal(pageNote(readPages([row({ closed: true })], 1), 1, true), 'The museum looked at the cover. It shows a later print without a year.');
  // A reprint that names its first print keeps that year, and says whose copy the scan shows.
  const again = readPages([row({ year: 1902, reprint: 'A Press, without a year' })], 1);
  assert.deepEqual(yearsWith(again, { year: 1902 }), { year: 1902 });
  assert.equal(again.reprint, 'A Press, without a year');
  assert.equal(pageNote(again, 1), 'The museum looked at the title page. It names the year and the reprint.');
  assert.equal(lastPrintYear({ kind: 'book', vols: [] } as unknown as Group, { year: 1902, pagesRead: true, reprint: 'A Press' }).year, undefined);
  assert.throws(() => readPages([row({ author: 'A. One' }), row({ author: 'B. Two' })], 2), /"A\. One" and "B\. Two" as author/);
  assert.equal(pageNote(readPages([row({ author: 'A. One', year: 1920 })], 1), 1), 'The museum looked at the title page. It names the author and the year.');
});

test('a book of the list takes the author and the year of its title page, and its licence follows the year', () => {
  const scan = cite({ ia: 'riffi', indexed: false, list: { label: 'Vincent Sheean, An American Among the Riffi', lic: 'pd', lang: 'en', list: 'morocco-books.json' } });
  const [g] = groupScans([scan], new Map(), RULES);
  const book = bookOf(g, undefined, [{ scan: 'riffi', leaf: 11, year: 1926, publisher: 'The Century Co.', place: 'New York & London', says: 'Title page.' }]);
  assert.equal(book.year, 1926);
  assert.equal(book.publisher, 'The Century Co.');
  assert.equal(book.place, 'New York & London');
  assert.equal(book.desc, 'Book in English by Vincent Sheean, printed in 1926.');
  assert.deepEqual(book.slugs, bookOf(g).slugs);
  assert.deepEqual(lastPrintYear(g, book), { year: 1926, words: 'printed in 1926' });
  // A facsimile of a book of 1908 without a year of its own: the old year no longer opens the book.
  const [old] = groupScans([cite({ aco: 'made_aco000001', indexed: false, marc: { title: 'A list', date_statement: '1908' } } as Scan)], new Map(), RULES);
  assert.equal(lastPrintYear(old, bookOf(old)).year, 1908);
  assert.equal(lastPrintYear(old, bookOf(old, undefined, [{ scan: 'made_aco000001', leaf: 1, on: 'cover', closed: true, says: 'Cover.' }])).year, undefined);
});
