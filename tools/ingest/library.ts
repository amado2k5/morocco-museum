// The library: one source record for each scanned book that the museum can cite.
// Input: $MUSEUM_WORK/library/scans.jsonl, made by tools/ingest/library_export.py from the full-text index, the
// harvest lists, the harvest manifest, the Internet Archive's metadata and the catalogue records of Arabic
// Collections Online. Output: data/source/library-NN.jsonl.
//
//   python3 -I tools/ingest/library_export.py
//   node tools/ingest/library.ts
//
// The same input can hold documents on the modern country (tools/library/modern-documents.json). Each becomes one
// record of the same shard; see lib/documents.ts. The list is empty today.
//
// Rules: one record for a book, not for a volume; the volumes of a journal or of a series are records of their
// own; a title, an author and a year are copied only where the material states them; an id, the label of a volume
// and the reading that a page number means never change once they are written.
// See docs/engineering/10-library-and-citations.md.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { documentLicence, documentRecord, documentSlugs, isDocScan, type DocScan } from './lib/documents.ts';
import { noLineProblems } from '../check/imports.ts';
import { importsFile, readImports } from './lib/imports.ts';
import { readJsonl, writeShards } from './lib/jsonl.ts';
import {
  bookOf, citedReading, compareVolumes, groupScans, idOf, langCodes, licenceOfBook, heldForSafety, otherReadings, printDates, remember, RULES_VERSION, scanKey, standsApart, xAlt, xVol,
  PAGE_PARTS, pageNote, readPages, yearFact, yearsOf,
  type Before, type Book, type Group, type Scan, type PagePart, type TitlePage, type XVol,
} from './lib/library.ts';
import { DATA, ROOT, WORK } from './lib/paths.ts';
import { plainLetters } from './lib/plain-names.ts';
import { Registry } from './lib/registry.ts';
import { slugify } from './lib/slug.ts';
import type { Fact, Name, Rec, Src } from './lib/types.ts';

const BY = 'ingest/library';
const licences = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, unknown>;
// What a person read in the material and the tool cannot: the label of a file that its name does not state, and
// the reading to cite where it is not the one that the rule gives (schema/library-books.json).
// `ids`: a word for the id of a book that the material does not tell apart from another book (lib/library.ts, idOf).
type ByHand = { volumes?: { scan: string; file?: string; v: string; says: string }[]; readings?: { scan: string; file?: string; reading: 'ia' | 'vision'; says: string }[];
  ids?: { scan: string; file?: string; word: string; says: string }[]; title_pages?: TitlePage[] };
const hand = JSON.parse(readFileSync(join(ROOT, 'schema', 'library-books.json'), 'utf8')) as ByHand;
const handKey = (r: { scan: string; file?: string }): string => (r.file ? `ia:${r.scan}/${r.file.normalize('NFC')}` : /_aco\d+$/.test(r.scan) ? `aco:${r.scan}` : `ia:${r.scan}`);
const byHand = new Map((hand.volumes ?? []).map((r) => [handKey(r), r.v]));
const chosen = new Map((hand.readings ?? []).map((r) => [handKey(r), r.reading]));
const idWords = new Map((hand.ids ?? []).map((r) => [handKey(r), r.word]));
// `title_pages`: what the title page says where the catalogue is silent or wrong (lib/library.ts, readPages).
const pageOf = new Map((hand.title_pages ?? []).map((r) => [handKey(r), r]));
if (pageOf.size !== (hand.title_pages ?? []).length) throw new Error('schema/library-books.json, title_pages: a scan has two rows');

const lines = [...readJsonl<Scan | DocScan>(join(WORK, 'library', 'scans.jsonl'))];
const scans = lines.filter((s): s is Scan => !isDocScan(s));
const docScans = lines.filter(isDocScan);
for (const key of [...byHand.keys(), ...chosen.keys(), ...idWords.keys(), ...pageOf.keys()]) {
  if (!scans.some((s) => scanKey(s) === key)) throw new Error(`schema/library-books.json names the scan ${key}, which the export does not have`);
}

// What an earlier run wrote: the id of each scan's book, the label of each volume and the reading that it cites.
type X = { ia?: string[]; aco?: string[]; vols?: XVol[]; indexed?: boolean; pages?: number; alt?: { ia?: string; aco?: string; file?: string; lic?: string }[];
  other?: { f: string; r?: string; of?: string; why: string }[]; basis?: string };
const before: Before = { id: new Map(), label: new Map(), folder: new Map() };
const prevDoc = new Map<string, string>();
const sourceDir = join(DATA, 'source');
for (const f of existsSync(sourceDir) ? readdirSync(sourceDir).sort() : []) {
  if (!/^library-\d\d\.jsonl$/.test(f)) continue;
  for (const rec of readJsonl<Rec>(join(sourceDir, f))) {
    if (rec.ext?.doc) prevDoc.set(rec.ext.doc, rec.id);
    else remember(before, rec.id, (rec.x as X | undefined)?.vols ?? [], rec.prov.v >= RULES_VERSION);
  }
}

// The reading of each scan that the record cites. The grouping then sees the scan with that reading only.
for (const s of scans) {
  const key = scanKey(s);
  s.cited = citedReading(s, before.folder.get(key), chosen.get(key));
  s.indexed = s.cited !== undefined;
  s.folder = s.cited?.f;
  s.pages = s.cited?.pages ?? null;
  s.text_pages = s.cited?.text_pages;
}

// A title page can correct a volume label from an earlier run. Keep the old
// labels for every other scan, including scans with no title-page correction.
for (const [key, volume] of byHand) before.label.set(key, volume);
const groups = groupScans(scans, before.label, { apart: standsApart, sets: true, files: true, byHand, same: true });
const registry = Registry.load((rec) => rec.prov.by === BY);
// A source record for the place that a scan comes from, where the museum has one. Else the record names itself.
const IA = 'source/internet-archive';
const ACO = 'source/arabic-collections-online';
const OWN = 'source/morocco-museum';

const stats: Record<string, number> = {};
const bump = (k: string, n = 1): void => { stats[k] = (stats[k] ?? 0) + n; };
const recs: Rec[] = [];
const usedIds = new Set<string>();
type Row = { id: string; from: string; lic: string; kind: string; indexed: boolean; vols: number; label: string; langs: string[]; author: boolean; year: boolean; desc: boolean };
const report: Row[] = [];
// The scans whose record matches the content-safety list. No record is written; the report names the scans.
const held: string[] = [];

function buildX(g: Group, cls: string): X {
  const vols = g.vols.map(({ v, scan }) => xVol(v, scan));
  const ia = [...new Set(vols.map((v) => v.ia).filter((x): x is string => Boolean(x)))];
  const aco = [...new Set(vols.map((v) => v.aco).filter((x): x is string => Boolean(x)))];
  const indexed = vols.some((v) => v.f !== undefined);
  const x: X = { ...(ia.length ? { ia } : {}), ...(aco.length ? { aco } : {}), vols, indexed };
  if (indexed) x.pages = vols.reduce((n, v) => n + (v.n ?? 0), 0);
  if (g.alt.length) x.alt = g.alt.map((s) => xAlt(s, cls, licences));
  const other = otherReadings([...g.vols.map((v) => v.scan), ...g.alt]);
  if (other.length) x.other = other;
  return x;
}

// The words of every book first: a slug that several books share is given to none of them (lib/library.ts, idOf).
const ordered = [...groups].sort((a, b) => (scanKey(a.vols[0].scan) < scanKey(b.vols[0].scan) ? -1 : 1));
// Plain letters for a label: no mark over or under a letter, and no prime between two letters ("Adʹham").
const plain = (t: string): string => plainLetters(t).normalize('NFD').replace(/[\u0300-\u036f\u02b9\u02ba]/g, '').normalize('NFC');
const pagesOf = (g: Group): TitlePage[] => g.vols.flatMap((v) => pageOf.get(scanKey(v.scan)) ?? []);
const books = new Map<Group, Book>(ordered.map((g) => [g, bookOf(g, plain, pagesOf(g))]));
// A word that a person gave to a scan makes one more slug for its book, after the slugs of the rule.
for (const [g, book] of books) {
  const word = g.vols.map((v) => idWords.get(scanKey(v.scan))).find(Boolean);
  if (word && book.slugs.length) book.slugs.push(`${book.slugs[0]}-${slugify(word, 40)}`);
}
const shared = new Map<string, number>();
for (const b of books.values()) for (const s of b.slugs) shared.set(s, (shared.get(s) ?? 0) + 1);

for (const g of ordered) {
  const first = g.vols[0].scan;
  const book = books.get(g)!;
  // A book with no words in its label has no title that a reader can use: it gets no record.
  if (!/\p{L}{3}/u.test(book.label)) { bump(`no usable title: ${first.aco ? 'Arabic Collections Online' : 'Internet Archive'}`); continue; }
  const seen = new Set<string>();
  for (const v of g.vols) { if (seen.has(v.v)) throw new Error(`${scanKey(first)}: two volumes have the label ${v.v}`); seen.add(v.v); }
  // "Public domain" on the word of the holder alone (no harvest list names the book) is checked against the last
  // year in which a volume of the book can have been printed (lib/library.ts, licenceOfBook).
  const lic = licenceOfBook(g, book, licences);
  const x = buildX(g, lic.cls);
  x.basis = lic.basis;

  // The id: the one an earlier run gave to one of these volumes, else a new one from the author and the title.
  const keys = g.vols.flatMap((v) => (v.scan.part && v.scan.ia ? [scanKey(v.scan), `ia:${v.scan.ia}`] : [scanKey(v.scan)]));
  // A book without a slug would need an id from the identifier of its holder, which the id rule forbids.
  if (!book.slugs.length) throw new Error(`${scanKey(first)}: the label "${book.label}" gives no slug, so the book has no id. The tool makes no id from the identifier of a holder.`);
  const id = idOf(keys, book.slugs, before, (i) => usedIds.has(i) || registry.has(i), (s) => (shared.get(s) ?? 0) > 1);
  registry.claim(id, []);
  usedIds.add(id);

  // The sources of the record: the place that holds the scan and its catalogue, then the harvest list of the
  // museum, whose label names the author, the title, the editor or translator, the volume and the year.
  const src: Src[] = [];
  let page: string | undefined;
  if (first.ia) {
    page = `https://archive.org/details/${encodeURIComponent(first.ia)}`;
    src.push({ id: registry.has(IA) ? IA : id, loc: first.ia, url: page });
  } else {
    // The lasting address of the book. The catalogue can write several addresses in one field: the handle is read.
    const handle = (first.marc?.handle ?? '').split(/\s+/).find((u) => /^https?:\/\/hdl\.handle\.net\//.test(u))?.replace(/^http:/, 'https:');
    page = handle ?? first.marc?.url;
    src.push({ id: registry.has(ACO) ? ACO : id, loc: first.aco, ...(first.marc?.url ?? handle ? { url: first.marc?.url ?? handle } : {}),
      note: book.from === 'catalogue' ? 'The catalogue record of Arabic Collections Online names the title, the author, the publisher and the year.'
        : 'The museum holds no catalogue record of this volume. The list of the volumes that it chose names the title, the place, the publisher and the year. It names no author.' });
  }
  const s0 = 0;
  let sWords = s0;
  if (book.from === 'list') {
    sWords = src.length;
    src.push({ id: OWN, note: 'The list that the museum worked from when it gathered its library names the author, the title, the editor or translator, the volume and the year.' });
  }

  // A person looked at the title page: what it says has the scan itself as its source, with the leaf.
  const pages = pagesOf(g).filter((r) => r.closed || PAGE_PARTS.some((k) => r[k] !== undefined));
  const said = readPages(pages, g.vols.length);
  const sPage = src.length;
  if (pages.length) {
    const cover = pages.every((r) => r.on === 'cover');
    src.push({ id, loc: pages.length === 1 ? `${cover ? 'cover' : 'title page'}, leaf ${pages[0].leaf} of the scan` : `${cover ? 'covers' : 'title pages'} of the scans`, note: pageNote(said, pages.length, cover) });
  }
  const by = (k: PagePart, other: number): number => (said[k] !== undefined ? sPage : other);
  const sYear = said.years ? sPage : sWords;

  const facts: Fact[] = [];
  if (book.author) facts.push({ k: 'author', v: book.author, s: by('author', sWords) });
  if (book.body) facts.push({ k: 'issued by', v: book.body, s: sWords });
  if (book.editor) facts.push({ k: 'editor', v: book.editor, s: by('editor', sWords) });
  if (book.translator) facts.push({ k: 'translator', v: book.translator, s: by('translator', sWords) });
  // The year as the material gives it: one exact year is a number, and a span or a doubt is said in words.
  const printed = yearsOf(book);
  const yearValue = yearFact(printed);
  if (yearValue !== undefined) facts.push({ k: 'year', v: yearValue, s: sYear });
  if (book.series) facts.push({ k: 'series', v: book.series, s: sWords });
  if (book.place) facts.push({ k: 'place of print', v: book.place, s: by('place', s0) });
  if (book.publisher) facts.push({ k: 'publisher', v: book.publisher, s: by('publisher', s0) });
  if (book.reprint) facts.push({ k: 'reprint', v: book.reprint, s: by('reprint', s0) });
  if (book.langs.length) facts.push({ k: 'language', v: book.langs.join(', '), s: sWords });
  // The files of one volume, or of a book that the list does not cut into volumes, are files and not volumes.
  facts.push(book.files ? { k: 'files', v: book.files, s: s0 } : { k: 'volumes', v: g.vols.length, s: s0 });
  const counts = g.vols.map(({ scan }) => scan.cited?.pages ?? (scan.ia_meta?.imagecount ? Number(scan.ia_meta.imagecount) : undefined));
  if (counts.every((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0)) {
    facts.push({ k: 'pages', v: (counts as number[]).reduce((a, b) => a + b, 0), s: s0 });
  }

  const names: Name[] = book.names.map((n) => ({ ...n, s: s0 }));
  const dates = printDates(printed, said.whole ? 'title page' : 'catalogue');
  const from = sYear || src.length > 1 ? { s: sYear } : {};   // a record with two sources says which one gives the year, also when it is the first
  const rec: Rec = {
    id, kind: book.kind, label: book.label, names, ...(book.desc ? { desc: book.desc } : {}),
    ...(dates.start ? { start: { ...dates.start, ...from } } : {}),
    ...(dates.end ? { end: { ...dates.end, ...from } } : {}),
    facts, ext: first.ia ? { ia: first.ia } : { aco: first.aco! },
    lic: lic.cls, page, x: x as Record<string, unknown>, src, prov: { by: BY, v: RULES_VERSION }, imp: 3,
  };
  if (heldForSafety(rec)) { held.push(first.ia ?? first.aco!); continue; }
  recs.push(rec);
  report.push({ id, from: first.aco ? 'Arabic Collections Online' : 'Internet Archive', lic: lic.cls, kind: book.kind, indexed: x.indexed === true, vols: g.vols.length,
    label: book.label, langs: book.langs.length ? book.langs : langCodes(first.ia_meta?.language), author: Boolean(book.author), year: yearValue !== undefined, desc: Boolean(book.desc) });
}

// The documents. One record for each; a document keeps the id of an earlier run.
for (const s of [...docScans].sort((a, b) => (a.doc < b.doc ? -1 : 1))) {
  const old = prevDoc.get(s.doc);
  let id: string;
  if (old && !usedIds.has(old) && !registry.has(old)) { id = old; registry.claim(id, []); }
  else id = registry.mint('source', documentSlugs(s), []);
  const rec = documentRecord(s, id, licences, BY);
  if (!rec) { bump('document without a public address or a label: no record'); continue; }
  usedIds.add(id);
  if (heldForSafety(rec)) { held.push(s.doc); continue; }
  recs.push(rec);
  const { differs } = documentLicence(s, licences);
  if (differs) console.log(`  licence: ${s.doc}: ${differs}`);
  report.push({ id, from: 'documents', lic: rec.lic!, kind: rec.kind, indexed: s.indexed, vols: 1, label: rec.label, langs: [], author: false, year: rec.start !== undefined, desc: Boolean(rec.desc) });
}

// Volumes in their order, and no folder of the index under two records: a page must lead to one book.
const folders = new Map<string, string>();
for (const rec of recs) {
  const vols = (rec.x as X | undefined)?.vols ?? [];
  for (let i = 1; i < vols.length; i++) if (compareVolumes(vols[i - 1].v, vols[i].v) > 0) throw new Error(`${rec.id}: the volumes are not in order`);
  for (const v of vols) {
    if (!v.f) continue;
    if (folders.has(v.f)) throw new Error(`${rec.id} and ${folders.get(v.f)} both cite the text ${v.f}`);
    folders.set(v.f, rec.id);
  }
}

// A class that allows copying needs a line of the manifests behind it (decision D75): the check `imports` has the same rule.
const bare = noLineProblems(recs, readImports(), importsFile(), licences as Record<string, { copy: boolean }>);
if (bare.length) throw new Error(`nothing was written:\n  ${bare.join('\n  ')}`);

const written = writeShards('source', 'library', recs);

// The report of the run, for the person who starts it. It is not in git.
const count = (f: (r: Row) => string | string[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const r of report) for (const k of [f(r)].flat()) out[k] = (out[k] ?? 0) + 1;
  return Object.fromEntries(Object.entries(out).sort());
};
const summary = {
  scans: scans.length, books: groups.length, documents: docScans.length, records_written: written,
  held_for_content_safety: held,
  by_place: count((r) => r.from), by_kind: count((r) => r.kind), by_licence: count((r) => r.lic), by_language: count((r) => (r.langs.length ? r.langs : ['not stated'])),
  indexed: report.filter((r) => r.indexed).length, not_indexed: report.filter((r) => !r.indexed).length,
  indexed_by_licence: Object.fromEntries(Object.entries(count((r) => (r.indexed ? r.lic : '-'))).filter(([k]) => k !== '-')),
  with_author: report.filter((r) => r.author).length, without_author: report.filter((r) => !r.author).length,
  with_year: report.filter((r) => r.year).length, without_year: report.filter((r) => !r.year).length,
  with_sentence: report.filter((r) => r.desc).length,
  volumes_cited: report.reduce((n, r) => n + r.vols, 0),
  books_of_several_volumes: report.filter((r) => r.vols > 1).length,
  other_scans_of_the_same_volume: groups.reduce((n, g) => n + g.alt.length, 0),
  ids_kept_from_the_run_before: report.filter((r) => [...before.id.values()].includes(r.id)).length,
  notes: stats,
};
mkdirSync(join(WORK, 'library'), { recursive: true });
writeFileSync(join(WORK, 'library', 'report.json'), JSON.stringify({ summary, records: report }, null, 1) + '\n');
console.log(JSON.stringify(summary, null, 1));
