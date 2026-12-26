// Pure functions of the library ingest: cleaning titles, reading volume numbers and years, finding the licence
// class of a scan, and grouping scans into books. The tool that uses them is tools/ingest/library.ts.
import { normaliseLicence } from './licence.ts';
import { slugify } from './slug.ts';
import { findBlocked } from '../../safety/blocked.ts';

/** One scan (one PDF or one text) as tools/ingest/library_export.py writes it. */
export type Scan = {
  cat?: string;
  book?: string;
  indexed: boolean;
  folder?: string;
  pdf?: string;
  pages?: number | null;
  text_pages?: number;
  /** The number of files of this item that the index holds, when it is more than one (items outside the islam.museum harvest). */
  files?: number;
  ia?: string;
  ia_how?: string;
  pg?: string;
  idx?: { title?: string; author?: string };
  reg?: { title?: string; author?: string; publisher?: string; edition?: string; language?: string; year?: string; graph_ids?: string[] };
  meta?: { title?: string; creator?: string; date?: string; publisher?: string; language?: string; volume?: string;
    licence?: string; licence_basis?: string; from?: string };
  eg?: { title?: string; creator?: string; date?: string; publisher?: string; language?: string; volume?: string };
  file?: { title?: string; creator?: string };
  list?: { label: string; lic: string; lang: string; list: string };
  manifest?: { license: string[]; rights: string[]; pdfs: number; bytes: number };
  ia_meta?: { title?: string; creator?: string; date?: string; publisher?: string; language?: string; volume?: string;
    imagecount?: string; 'possible-copyright_status'?: string; licenseurl?: string; rights?: string };
  /** The id of a volume of Arabic Collections Online. Such a scan has no Internet Archive identifier. */
  aco?: string;
  /** The catalogue record of a volume of Arabic Collections Online. */
  marc?: Marc;
  /** The name of the PDF without its ending, for one of several files of an item of this museum's harvest. */
  part?: string;
  /** The texts that the index holds for this file. The tool cites one of them (`citedReading`). */
  readings?: Reading[];
  /** The reading that the record cites, once the tool has chosen it. */
  cited?: Reading;
  /** A text that the index holds under the item, of a file that the harvest does not hold. No volume cites it. */
  unplaced?: { f: string; pages?: number | null; of?: string };
};

/**
 * One text of a file in the index. `ia` is the Internet Archive's own text, `vision` the text of the museum's own
 * OCR. `how` says how the Internet Archive's text counts its pages: `hocr` counts every leaf of the scan, also the
 * leaves that the PDF and the reader leave out (`skip`, as page numbers of the index); `djvu` counts the pages of
 * the PDF, and so does `vision`.
 */
export type Reading = { r: 'ia' | 'vision'; f: string; pages?: number | null; text_pages?: number; how?: 'hocr' | 'djvu'; skip?: number[] };

/** What the catalogue of Arabic Collections Online says about a volume (tools/ingest/library_export.py). */
export type Marc = {
  bsn?: string; title?: string; authors?: string[]; place?: string; publisher?: string; date?: string; date_statement?: string;
  handle?: string; url?: string; volume?: string; volumes?: string[]; why?: string[]; contributed?: string; provider?: string;
  record?: { author?: string; author_kind?: 'person' | 'body'; title?: string; subtitle?: string; title_ar?: string; language?: string;
    added?: { name?: string; role?: string }[] };
};

/** One volume of a book: a scan with its label inside the book. */
export type Vol = { v: string; scan: Scan };

/** A book: its citable volumes in order, and other scans of the same volumes. */
export type Group = {
  /** Where the title comes from: a harvest list, the catalogue of the Internet Archive, Project Gutenberg, or the islam.museum harvest. */
  from: 'list' | 'catalogue' | 'gutenberg' | 'harvest';
  title: string;
  /** The title in Arabic script, when the material gives both. */
  titleAr?: string;
  kind: 'book' | 'journal' | 'map' | 'manuscript';
  vols: Vol[];
  alt: Scan[];
};

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

/** Decodes the HTML entities that catalogue titles carry. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
    }
    return ENTITIES[e.toLowerCase()] ?? all;
  });
}

/** A catalogue title without entities, without the catalogue's closing punctuation and with single spaces. */
export function cleanTitle(raw: string | undefined): string {
  if (!raw) return '';
  let t = decodeEntities(raw).normalize('NFC').replace(/[\u202a-\u202e\u2066-\u2069\u200e\u200f]/g, '');
  // A Bibliotheca Alexandrina file name used as a title: "086901_النجوم_الزاهرة".
  if (/^\d{5,6}[_-]/.test(t) || (t.includes('_') && !t.includes(' '))) t = t.replace(/^\d{5,6}[_-]+/, '').replace(/_/g, ' ');
  t = t.replace(/^\d{5,6}\s+-\s+/, '');
  t = t.replace(/\s*\[from old catalog\]/gi, '').replace(/^"(.*)"$/, '$1');
  t = t.replace(/\s+/g, ' ').trim();
  t = t.replace(/\s*[\/:;,]+$/g, '').replace(/^\[(.+)\]$/, '$1').trim();
  return t;
}

/** A catalogue heading of an author without the catalogue's own notes and quotation marks. */
export function cleanCreator(raw: string | undefined): string {
  if (!raw) return '';
  return decodeEntities(raw).normalize('NFC').split(';')
    .map((p) => p.replace(/\s*\[from old catalog\]/gi, '').replace(/^\s*"(.*)"\s*$/, '$1').replace(/\s+/g, ' ').trim().replace(/[.,]+$/, ''))
    .filter(Boolean).join('; ');
}

export const hasLatin = (t: string): boolean => /[A-Za-z]/.test(t);
export const hasArabic = (t: string): boolean => /[\u0600-\u06ff]/.test(t);

const alnum = (t: string): string => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * The title of a book of the islam.museum harvest, from the title that the index holds. The index title can carry
 * a catalogue number, a note about more scans, or only the book id again. Returns '' when no real title is left.
 */
export function indexTitle(raw: string | undefined, bookId: string): string {
  let t = cleanTitle(raw);
  if (!t || alnum(t) === alnum(bookId)) return '';
  const book = /^Book (.+?) \[\d+\] ---/.exec(t);
  if (book) t = book[1];
  t = t.replace(/\s*\(\+\d+ more scans?\)\s*$/, '');
  t = t.replace(/\s*\(book id [^)]*\).*$/, '');
  t = t.replace(/^\d{5,6}\s*[-_]?\s*/, '');
  t = t.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  t = cleanTitle(t);
  if (!/\p{L}/u.test(t)) return '';
  const key = alnum(t);
  const id = alnum(bookId);
  // A title that is only the book id (with or without the category in brackets) is not a title.
  if (key === id || key.startsWith(id) && key.length - id.length < 24 && /\(/.test(t)) return '';
  return t;
}

/** Splits "Arabic title (Latin title)" or "Latin title (Arabic title)" into its two scripts. */
export function splitScripts(title: string): { title: string; titleAr?: string } {
  const m = /^(.+?)\s*\(([^()]+)\)$/.exec(title);
  if (m) {
    const [a, b] = [m[1].trim(), m[2].trim()];
    if (hasArabic(a) && !hasLatin(a) && hasLatin(b) && !hasArabic(b)) return { title: b, titleAr: a };
    if (hasLatin(a) && !hasArabic(a) && hasArabic(b) && !hasLatin(b)) return { title: a, titleAr: b };
  }
  return { title };
}

/** The main title: the part before the subtitle. */
export function mainTitle(title: string): string {
  const cut = title.search(/\s[:\/]\s|;|,\s+or,|\s+or,\s/);
  return (cut > 8 ? title.slice(0, cut) : title).trim();
}

const ARTICLES = /^(the|a|an|le|la|les|l|der|die|das|el|al)\s+/;

/** A key that is the same for two spellings of one title. */
export function titleKey(title: string): string {
  let t = mainTitle(title).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  t = t.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(ARTICLES, '');
  return t.replace(/\s+/g, ' ');
}

/** The family name of the first author of a catalogue heading ("Carter, Howard, 1874-1939" gives "carter"). */
export function creatorKey(creator: string | undefined): string {
  if (!creator) return '';
  const first = cleanCreator(creator).split(';')[0].trim();
  const family = first.includes(',') ? first.slice(0, first.indexOf(',')) : first;
  return family.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * The year of a catalogue date, only when the date is one year ("1923", "[1923]", "c1923", "1923-05-01").
 * A range of years or free text gives undefined: the year of the volume is then not known.
 */
export function parseYear(date: string | undefined): number | undefined {
  if (!date) return undefined;
  const m = /^\[?c?(\d{4})\]?\.?$/.exec(date.trim()) ?? /^(\d{4})-\d\d(?:-\d\d)?$/.exec(date.trim());
  if (!m) return undefined;
  const y = Number(m[1]);
  return y >= 1450 && y <= 2026 ? y : undefined;
}

/** A volume label from a catalogue volume field ("V.1", "Copy 1, Vol. 2", "v.11-20", "2, Plates"). */
export function parseVolume(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const t = raw.trim().toLowerCase();
  if (/^c(?:opy)?\.?\s*\d+$/.test(t)) return undefined;
  const m = /^(?:copy\s*\d+,\s*)?(?:v|vol|volume|bd|band|t|tome|pt|part|no|fasc)?\.?\s*(\d+(?:-\d+)*)\b(.*)$/.exec(t);
  if (!m) return undefined;
  const num = m[1].replace(/^0+(?=\d)/, '');
  return /plates|planches|tafeln|atlas/.test(m[2]) ? `${num}-plates` : num;
}

/** Splits a title that ends with its volume ("A History vol.4", "The Records of a Land - Volume 2"). */
export function volumeInTitle(title: string): { title: string; volume?: string } {
  const m = /^(.+?)[\s,;:-]+v(?:ol(?:ume)?)?\.?\s*(\d+)$/i.exec(title);
  return m ? { title: cleanTitle(m[1]), volume: m[2].replace(/^0+(?=\d)/, '') } : { title };
}

/** A text with what stands in round brackets blanked out, so that a search does not look inside the brackets. */
function outsideBrackets(t: string): string {
  let depth = 0;
  let out = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '(') depth++;
    out += depth > 0 ? ' ' : t[i];
    if (t[i] === ')') depth = Math.max(0, depth - 1);
  }
  return out;
}

/**
 * Where a label names its volume: "vol. 4", "vols. 1-2", "tome 4", "t. 2", "v.2". `index` is where the words of
 * the volume start and `end` where its number ends. A volume inside brackets is a note ("(partial; tome 2 dated
 * 1786)"), and one that the list calls probable ("probably vol. 2") is not known: neither is a volume.
 */
export function volumeMark(label: string): { index: number; end: number; volume: string; word: string } | undefined {
  const flat = outsideBrackets(label);
  const m = /,?\s+(vols?\.\s*|tome\s+|t\.\s*|v\.(?=\d))([0-9][0-9A-Za-z.-]*)/.exec(flat);
  if (!m || m.index === 0 || /\bprobably$/.test(flat.slice(0, m.index))) return undefined;
  const volume = m[2].replace(/[.-]+$/, '').replace(/^0+(?=\d)/, '');
  const word = m[1].trim().replace(/\.$/, '');
  return { index: m.index, end: m.index + m[0].length, volume, word: word === 'v' ? 'vol' : word };
}

/**
 * Splits the label of a harvest list ("Author, The Title of the Book, vol. 1 (1884) [English]")
 * into the title part, the volume label, the year that stands alone in brackets, and a note after "; ".
 * A label that starts with "[map, …]" is a map.
 */
export function splitListLabel(label: string): { title: string; volume?: string; year?: number; map?: boolean; note?: string } {
  let t = label.replace(/\s+/g, ' ').trim().replace(/\s*\[[^\]]*\]\s*$/, '');
  const map = /^\[map\b[^\]]*\]\s*/i.exec(t);
  if (map) t = t.slice(map[0].length);
  // A note after "; " outside brackets (for example the legal basis of the licence class) is not part of the title.
  let depth = 0;
  let note: string | undefined;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '(') depth++;
    else if (t[i] === ')') depth = Math.max(0, depth - 1);
    else if (t[i] === ';' && depth === 0 && t[i + 1] === ' ') { note = t.slice(i + 2).trim(); t = t.slice(0, i).trim(); break; }
  }
  // The year of an author's death is a note about the licence, not part of the title.
  t = t.replace(/;\s*author d\. \d{4}\)$/, ')').replace(/\s*\(author d\. \d{4}\)$/, '');
  let volume: string | undefined;
  let year: number | undefined;
  const v = volumeMark(t);
  if (v) {
    volume = v.volume;
    let rest = t.slice(v.end).trim();
    const part = /^,?\s*(n\d+(?:-\d+)?|no\.? ?\d+|pt\.? ?\d+|part \d+|fasc\.? ?\d+)\b/i.exec(rest);
    if (part) { volume += '-' + part[1].toLowerCase().replace(/[^a-z0-9-]+/g, ''); rest = rest.slice(part[0].length).trim(); }
    if (/plates|planches/i.test(rest)) volume += '-plates';
    const y = /^\((\d{4})\)$/.exec(rest);
    if (y) year = Number(y[1]);
    t = t.slice(0, v.index).trim();
  } else {
    const y = /^(.+?)\s*\((\d{4})(?:;[^()]*)?\)$/.exec(t);
    if (y) { t = y[1].trim(); year = Number(y[2]); }
  }
  if (year !== undefined && (year < 1450 || year > 2026)) year = undefined;
  return { title: t.replace(/[,;:]+$/, '').trim(), ...(volume ? { volume } : {}), ...(year ? { year } : {}),
    ...(map ? { map: true } : {}), ...(note ? { note } : {}) };
}

// Titles of periodicals. A title that matches none of these is a book.
const PERIODICALS = [
  /^annales du service des antiquit/i, /^bulletin de l['’ ]institut/i, /^bulletin de la soci[eé]t[eé]/i, /^bulletin of the/i,
  /^zeitschrift f[uü]r/i, /^recueil de travaux/i, /^proceedings of the society/i,
  /^revue [eé]gyptologique/i, /^revue de l['’ ][eé]gypte/i, /^al-(manar|hilal|muqtataf)\b/i, /^m[eé]moires de l['’ ]institut/i,
  /^m[eé]moires pr[eé]sent[eé]s [aà] l['’ ]institut/i, /^sphinx\b/i, /^journal asiatique/i,
  /^comptes rendus/i, /^transactions of the society/i, /^the islamic review\b/i,
  /^archives marocaines\b/i, /^archives berb[eè]res\b/i, /^hesp[eé]ris\b/i, /^revue africaine\b/i, /^revue du monde musulman\b/i,
];

// Series whose numbered volumes are books of their own: each volume has its own title, year and licence.
const SERIES = [/^villes et tribus du maroc\b/i];

/** True for the title of a series of books that are numbered as its volumes. */
export function isSeries(title: string): boolean {
  return SERIES.some((p) => p.test(title));
}

/** `creator` is not read yet. It is for a journal whose title is also the title of a book: then the creator tells the two apart. */
export function isPeriodical(title: string, _creator?: string): boolean {
  return PERIODICALS.some((p) => p.test(title));
}

const LANG: Record<string, string> = {
  eng: 'en', english: 'en', en: 'en', fre: 'fr', fra: 'fr', french: 'fr', fr: 'fr', ger: 'de', deu: 'de', german: 'de', de: 'de',
  ara: 'ar', arabic: 'ar', ar: 'ar', lat: 'la', latin: 'la', la: 'la', ita: 'it', italian: 'it', it: 'it', dut: 'nl', nld: 'nl',
  nl: 'nl', rus: 'ru', ru: 'ru', grc: 'grc', tur: 'tr', tr: 'tr', spa: 'es', es: 'es', ota: 'ota',
  per: 'fa', fas: 'fa', fa: 'fa', heb: 'he', he: 'he', urd: 'ur', ur: 'ur', hin: 'hi',
};

/** BCP 47 codes for a catalogue language field ("eng", "French", "ger; grc"). Unknown words are left out. */
export function langCodes(raw: string | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(/[;,]/)) {
    const code = LANG[part.trim().toLowerCase()];
    if (code && !out.includes(code)) out.push(code);
  }
  return out;
}

// Licence classes from the most open to the least. A book takes the least open class of its volumes.
const RANK = ['pd', 'cc0', 'official', 'cc-by', 'cc-by-sa', 'ogl', 'odbl', 'open-attribution', 'stated-pd', 'morocco-pd', 'read-only', 'nc',
  'link-only', 'unknown'];
const rank = (cls: string): number => { const i = RANK.indexOf(cls); return i === -1 ? RANK.length : i; };

/** The less open of two licence classes. */
export function stricter(a: string, b: string): string {
  return rank(b) > rank(a) ? b : a;
}

/** A statement that a work is free of copyright, which the words "in copyright" inside it must not turn around. */
const FREE = /\bnot[ _]in[ _]copyright\b|no known copyright|unaware of any copyright|no longer under copyright/i;

/** The class of a rights statement when it restricts reuse, else undefined. */
export function restriction(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const t = text.replace(FREE, ' ');
  const cls = normaliseLicence(t).cls;
  if (cls === 'nc' || cls === 'read-only' || cls === 'link-only') return cls;
  if (/protected by copyright/i.test(t)) return 'read-only';
  return undefined;
}

/**
 * The licence class of one scan, with the statement it rests on. The order: the class that the harvest list gives;
 * the licence of the harvest manifest; the basis that the harvest recorded for the item; Project Gutenberg. A rights
 * statement of the uploader that restricts reuse always wins. Nothing stated gives 'unknown'.
 */
export function licenceOf(scan: Scan, classes: Record<string, unknown>): { cls: string; basis: string } {
  let cls = 'unknown';
  let basis = 'no licence statement in the harvested material';
  if (scan.list) {
    cls = classes[scan.list.lic] ? scan.list.lic : normaliseLicence(scan.list.lic).cls;
    basis = `harvest list ${scan.list.list}: ${scan.list.lic}`;
  } else if (scan.manifest?.license.length) {
    for (const [i, l] of scan.manifest.license.entries()) {
      // The manifest's sentence for this class ends with "read and cite", which must not hide the class.
      const c = /^public domain in morocco\b/i.test(l) ? 'morocco-pd' : normaliseLicence(l).cls;
      cls = i === 0 ? c : stricter(cls, c);
    }
    basis = `harvest manifest: ${scan.manifest.license.join(' | ')}`;
  } else if (scan.meta?.licence_basis) {
    cls = normaliseLicence(scan.meta.licence_basis).cls;
    basis = `harvest of the library: ${scan.meta.licence_basis}`;
  } else if (scan.pg) {
    cls = 'pd';
    basis = 'Project Gutenberg text; the harvester records it as public domain in the United States';
  }
  const stated = [...(scan.manifest?.rights ?? []), scan.ia_meta?.rights, scan.ia_meta?.licenseurl, scan.meta?.licence];
  for (const s of stated) {
    const r = restriction(s);
    if (r && rank(r) > rank(cls)) { cls = r; basis += `; restricted by the rights statement "${String(s).slice(0, 80)}"`; }
    else if (r && cls === 'unknown') { cls = r; basis = `rights statement "${String(s).slice(0, 80)}"`; }
  }
  return { cls, basis };
}

/** The last year of print whose books count as public domain by the year alone (the rule of the harvest lists: "printed before 1931"). */
/**
 * True when the words of a finished record match the content-safety list (tools/safety/blocked.ts). Such a record
 * is not written, also when the match is the title of a scholar's book that uses the words in another sense: the
 * list is the founder's, and only the founder adds a phrase to its "looks alike" part.
 */
export function heldForSafety(rec: unknown): boolean {
  return findBlocked(JSON.stringify(rec)).length > 0;
}

export const LAST_OPEN_YEAR = 1930;

/**
 * A book that is "public domain" by the statement of its holder alone, and that was printed after LAST_OPEN_YEAR or
 * has no known year: the museum reads and cites it and copies nothing from it (decision D54). The holder's statement
 * stays in the basis, with the reason. `year` is the last year of print that the record names.
 */
export function withOwnCheck(lic: { cls: string; basis: string }, byStatement: boolean, year: number | undefined): { cls: string; basis: string } {
  if (lic.cls !== 'pd' || !byStatement || (year !== undefined && year <= LAST_OPEN_YEAR)) return lic;
  const why = year === undefined ? 'no year of print is known' : `printed in ${year}`;
  return { cls: 'stated-pd', basis: `${lic.basis}; ${why}, so the year of print does not confirm the statement` };
}

/** Orders volume labels: by their first number, then as text. */
export function compareVolumes(a: string, b: string): number {
  const na = parseInt(a, 10);
  const nb = parseInt(b, 10);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  if (Number.isFinite(na) !== Number.isFinite(nb)) return Number.isFinite(na) ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The identity of a scan. In the museum's own harvest and the harvest lists one Internet Archive item is nearly
 * always one scan, so the identifier is the key. In the islam.museum harvest one item can hold many PDFs, so the
 * folder is the key. It is the key too for an item of a harvest list whose several PDF files are in the index
 * (`files`): the parts of a dictionary can be the files of one item.
 * A scan of the islam.museum harvest has a category (`cat`). A scan of the museum's own harvest has none.
 */
export function scanKey(s: Scan): string {
  if (s.aco) return `aco:${s.aco}`;
  if (s.part && s.ia) return `ia:${s.ia}/${s.part}`;
  if (s.cat) return `folder:${s.folder ?? `${s.cat}/${s.book}`}`;
  if (isPart(s)) return `folder:${s.folder}`;
  return s.ia ? `ia:${s.ia}` : s.pg ? `gutenberg:${s.pg}` : `folder:${s.folder ?? `${s.cat}/${s.book}`}`;
}

/** True for one of several files of one item that the index holds (outside the islam.museum harvest). */
export function isPart(s: Scan): boolean {
  return (s.files ?? 1) > 1 && (Boolean(s.folder) || Boolean(s.part)) && !s.cat;
}

/** Of two scans of the same volume, the one to cite: the indexed one, then the one with more text, then by key. */
function better(a: Scan, b: Scan): number {
  if (a.indexed !== b.indexed) return a.indexed ? -1 : 1;
  const d = (b.text_pages ?? 0) - (a.text_pages ?? 0);
  if (d !== 0) return d;
  return scanKey(a) < scanKey(b) ? -1 : 1;
}

type Draft = { from: Group['from']; key: string; title: string; titleAr?: string; volume?: string; scan: Scan };

/**
 * Groups scans into books.
 *  - A book of the islam.museum harvest (a scan with a category) is one book with its scans as volumes
 *    1, 2, 3 … in the order of their folders. A folder whose name is the first word of a sibling's name is a
 *    broken copy of that sibling and is left out.
 *  - An item of a harvest list takes its title and its volume from the label of the list.
 *  - Any other item of the museum's own harvest takes them from the Internet Archive's catalogue fields.
 *  Items with the same title key (and, outside the lists, the same author and year) and different volume labels
 *  are the volumes of one book. Two scans of the same volume: one is cited, the other is kept as `alt`.
 *  - An item with several files in the index, whose label or catalogue names no volume, is one book: its files
 *    are the volumes 1, 2, 3 … in the order of their folders. When the label names a volume (a volume with
 *    loose inserts), the file with the most text is that volume and the other files are kept as `alt`.
 *  `prev` holds the scans that an earlier run cited, with their volume labels, so that a citation never moves to
 *  another scan and a volume never changes its label.
 *  `rules` are the rules of one library (see `Rules`). Without them the function groups as it always did.
 *  - A volume of Arabic Collections Online (a scan with `aco`) belongs to the book of its catalogue record: the
 *    catalogue itself lists the volumes of one record.
 */
export function groupScans(scans: Scan[], prev: Map<string, string> = new Map(), rules: Rules = {}): Group[] {
  const groups: Group[] = [];
  const drafts = new Map<string, Draft[]>();
  const parts = new Map<string, Draft[]>();
  const harvest = new Map<string, Scan[]>();
  const records = new Map<string, Scan[]>();
  const sets = rules.sets ? labelSets(scans.filter((s) => s.list && !s.cat && !isPart(s)), rules.apart) : undefined;
  for (const s of scans) {
    if (s.cat) {
      const k = `${s.cat}/${s.book}`;
      (harvest.get(k) ?? harvest.set(k, []).get(k)!).push(s);
      continue;
    }
    if (s.aco) {
      const k = s.marc?.bsn ?? s.aco;
      (records.get(k) ?? records.set(k, []).get(k)!).push(s);
      continue;
    }
    let d: Draft;
    if (s.list) {
      const p = splitListLabel(s.list.label);
      // A label with no volume stands for itself: two such labels are never merged. Under the rules of a library
      // an item of a journal or of a series stands for itself too, and the other items follow `labelSets`.
      const alone = !p.volume || rules.apart?.(p.title) === true;
      const key = alone ? `list|${titleKey(p.title)}|${s.ia}` : sets ? `list|set|${sets.get(s)}` : `list|${titleKey(p.title)}`;
      d = { from: 'list', key, title: p.title, volume: p.volume, scan: s };
    } else if (s.pg) {
      d = { from: 'gutenberg', key: `pg|${s.pg}`, title: cleanTitle(s.meta?.title), scan: s };
    } else {
      const raw = cleanTitle(s.meta?.title);
      const inTitle = volumeInTitle(raw);
      const volume = parseVolume(s.meta?.volume) ?? inTitle.volume;
      const title = inTitle.volume ? inTitle.title : raw;
      const year = isPeriodical(title, s.meta?.creator) ? '' : String(parseYear(s.meta?.date) ?? '');
      d = { from: 'catalogue', key: `cat|${titleKey(title)}|${creatorKey(s.meta?.creator)}|${year}`, title, volume, scan: s };
    }
    if (!d.title) { groups.push({ from: d.from, title: '', kind: 'book', vols: [{ v: '1', scan: s }], alt: [] }); continue; }
    if (isPart(s) && (!d.volume || rules.files === true) && s.ia) {
      const k = rules.files ? `list|files|${s.ia}` : `${d.key}|files|${s.ia}`;
      (parts.get(k) ?? parts.set(k, []).get(k)!).push(d);
      continue;
    }
    (drafts.get(d.key) ?? drafts.set(d.key, []).get(d.key)!).push(d);
  }

  // The files of one item, in the order of their folders. A file keeps the label of an earlier run. Under the
  // rules of a library a file takes the label that a person read (`byHand`), else the one its name states.
  for (const [, list] of [...parts].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const name = (d: Draft): string => d.scan.part ?? d.scan.folder!;
    const sorted = [...list].sort((a, b) => (name(a) < name(b) ? -1 : 1));
    const stated = rules.files ? partLabels(sorted.map((d) => d.scan.part ?? d.scan.pdf ?? d.scan.folder!)) : [];
    const labels = new Map<Draft, string>();
    const used = new Set<string>();
    for (const d of sorted) {
      const old = prev.get(scanKey(d.scan));
      if (old && !used.has(old)) { labels.set(d, old); used.add(old); }
    }
    for (const [i, d] of sorted.entries()) {
      // The label names one volume and the item has several files: they are its parts, "79-1" and "79-2".
      const only = d.scan.list ? oneVolume(d.scan.list.label) : undefined;
      const whole = only && /^\d+$/.test(only) && /^\d+$/.test(stated[i] ?? '') ? `${only}-${stated[i]}` : stated[i];
      const want = rules.byHand?.get(scanKey(d.scan)) ?? whole;
      if (labels.has(d) || !want || used.has(want)) continue;
      labels.set(d, want);
      used.add(want);
    }
    let next = 1;
    for (const d of sorted) {
      if (labels.has(d)) continue;
      while (used.has(String(next))) next++;
      labels.set(d, String(next));
      used.add(String(next));
    }
    const first = sorted[0];
    const isMap = first.from === 'list' && splitListLabel(first.scan.list!.label).map === true;
    groups.push({ from: first.from, title: first.title, kind: isMap ? 'map' : isPeriodical(first.title, first.scan.meta?.creator) ? 'journal' : 'book',
      vols: sorted.map((d) => ({ v: labels.get(d)!, scan: d.scan })).sort((a, b) => compareVolumes(a.v, b.v)), alt: [] });
  }

  const pick = (ds: Draft[]): Draft => {
    const sorted = [...ds].sort((a, b) => better(a.scan, b.scan));
    return sorted.find((d) => prev.has(scanKey(d.scan))) ?? sorted[0];
  };
  for (const [, list] of [...drafts].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const byVol = new Map<string, Draft[]>();
    for (const d of list) {
      const v = d.volume ?? '';
      (byVol.get(v) ?? byVol.set(v, []).get(v)!).push(d);
    }
    const numbered = [...byVol.keys()].filter((v) => v !== '').sort(compareVolumes);
    const vols: Vol[] = [];
    const alt: Scan[] = [];
    for (const v of numbered.length ? numbered : ['']) {
      const ds = byVol.get(v)!;
      const p = pick(ds);
      vols.push({ v: v || '1', scan: p.scan });
      for (const d of ds) if (d !== p) alt.push(d.scan);
    }
    // A scan with no volume number beside numbered volumes: its place in the set is not known.
    if (numbered.length) for (const d of byVol.get('') ?? []) alt.push(d.scan);
    const first = list.find((d) => d.scan === vols[0].scan)!;
    const isMap = first.from === 'list' && splitListLabel(first.scan.list!.label).map === true;
    groups.push({ from: first.from, title: first.title, kind: isMap ? 'map' : isPeriodical(first.title, first.scan.meta?.creator) ? 'journal' : 'book', vols,
      alt: alt.sort((a, b) => (scanKey(a) < scanKey(b) ? -1 : 1)) });
  }

  // The volumes of one catalogue record of Arabic Collections Online, in the order of their ids. A volume takes
  // the label of the catalogue ("v.2") when every volume of the record has one of its own, else 1, 2, 3 …
  // Several libraries gave their copy of the same edition: the records then have the same title, author, year and
  // place of print (`copyKey`), and the same volumes. They are one book. Of two scans of one volume the better is cited (`better`), and
  // the other is kept as `alt`.
  const editions = new Map<string, { label: string; scan: Scan }[]>();
  for (const [bsn, list] of [...records].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const sorted = [...list].sort((a, b) => (a.aco! < b.aco! ? -1 : 1));
    const said = sorted.map((s) => parseVolume(s.marc?.volume));
    const stated = said.every(Boolean) && new Set(said).size === said.length;
    const copy = copyKey(sorted[0].marc ?? {});
    // Two records are copies only when they have the same volumes: the same labels, or as many volumes without a label.
    const key = copy ? `${copy}|${stated ? [...(said as string[])].sort(compareVolumes).join(',') : sorted.length}` : `record|${bsn}`;
    const rows = editions.get(key) ?? editions.set(key, []).get(key)!;
    sorted.forEach((s, i) => rows.push({ label: stated ? said[i]! : String(i + 1), scan: s }));
  }
  for (const [, rows] of [...editions].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const byLabel = new Map<string, Scan[]>();
    for (const r of rows) {
      const label = prev.get(scanKey(r.scan)) ?? r.label;
      (byLabel.get(label) ?? byLabel.set(label, []).get(label)!).push(r.scan);
    }
    const vols: Vol[] = [];
    const alt: Scan[] = [];
    for (const v of [...byLabel.keys()].sort(compareVolumes)) {
      const ranked = [...byLabel.get(v)!].sort(better);
      const cited = ranked.find((s) => prev.has(scanKey(s))) ?? ranked[0];
      vols.push({ v, scan: cited });
      for (const s of ranked) if (s !== cited) alt.push(s);
    }
    groups.push({ from: 'catalogue', title: marcTitle(vols[0].scan.marc ?? {}).title, kind: 'book', vols, alt: alt.sort((a, b) => (scanKey(a) < scanKey(b) ? -1 : 1)) });
  }

  for (const [, list] of [...harvest].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const withText = list.filter((s) => s.indexed).sort((a, b) => (a.folder! < b.folder! ? -1 : 1));
    const broken = (s: Scan): boolean => !/\.pdf$/i.test(s.pdf ?? '') && s.pdf !== '' &&
      withText.some((o) => o !== s && (o.pdf ?? '').startsWith(`${s.pdf} `) && o.pages === s.pages);
    const good = withText.filter((s) => !broken(s));
    const first = list[0];
    let title = indexTitle(first.idx?.title ?? first.reg?.title, first.book!);
    if (!title) title = cleanTitle(good.find((s) => s.file?.title)?.file?.title);
    if (title && !/\p{L}/u.test(title)) title = '';
    const sp = splitScripts(title);
    // A volume keeps the label of an earlier run; a new scan takes the next free number.
    const labels = new Map<Scan, string>();
    const used = new Set<string>();
    for (const s of good) {
      const old = prev.get(scanKey(s));
      if (old && !used.has(old)) { labels.set(s, old); used.add(old); }
    }
    let next = 1;
    for (const s of good) {
      if (labels.has(s)) continue;
      while (used.has(String(next))) next++;
      labels.set(s, String(next));
      used.add(String(next));
    }
    const vols = good.map((s) => ({ v: labels.get(s)!, scan: s })).sort((a, b) => compareVolumes(a.v, b.v));
    groups.push({ from: 'harvest', title: sp.title, ...(sp.titleAr ? { titleAr: sp.titleAr } : {}),
      kind: isPeriodical(sp.title) ? 'journal' : 'book', vols: vols.length ? vols : [{ v: '1', scan: first }],
      alt: withText.filter(broken) });
  }
  return groups;
}

// ---------------------------------------------------------------------------------------------------------------
// The library of this museum. Its books come from two places: the items of the Internet Archive that the harvest
// lists name (one label for each item, written by the museum: author, title, editor or translator, volume, year),
// and the volumes of Arabic Collections Online (one library catalogue record for each book).

/** The rules of one library for `groupScans`. */
export type Rules = {
  /** Titles whose items are never joined: a journal or a series, where each volume has its own work, year and licence. */
  apart?: (title: string) => boolean;
  /** Joins the labels of a list that name the volumes of one book, also where a later label writes a short title (`labelSets`). */
  sets?: boolean;
  /** The files of an item are its volumes, each with the label that its name states (`partLabels`). */
  files?: boolean;
  /** Volume labels that a person read in the material, by the key of the scan (schema/library-books.json, volumes). */
  byHand?: Map<string, string>;
};

/** True for a title whose volumes are records of their own in this library. */
export const standsApart = (title: string): boolean => isPeriodical(title) || isSeries(title);

const fold = (t: string): string => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const wordsOf = (t: string): string[] => fold(t).replace(/^(?:the|a|an|les|le|la|l)\s+/, '').split(' ').filter(Boolean);

// The letters that Windows-1252 has where Latin-1 has control codes, with their bytes.
const CP1252 = new Map([...'\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178']
  .map((ch, i) => [ch, 0x80 + i] as const));

/**
 * Letters of UTF-8 that a catalogue read as Windows-1252 or Latin-1 ("Berbe\u00cc\u0081rie" is "Berbérie"): the
 * bytes are read again as UTF-8. A text that is not such a slip stays as it is.
 */
export function fixMojibake(text: string): string {
  if (!/[\u00c2-\u00ef][\u0080-\u00bf\u0152-\u2122]/.test(text)) return text;
  const bytes: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    const b = CP1252.get(ch) ?? (code <= 0xff ? code : undefined);
    if (b === undefined) return text;
    bytes.push(b);
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes)).normalize('NFC'); } catch { return text; }
}

/** The label of a list without its closing "[…]" and without the note after "; ". */
function withoutNote(label: string): string {
  let t = label.replace(/\s+/g, ' ').trim().replace(/\s*\[[^\]]*\]\s*$/, '');
  const flat = outsideBrackets(t);
  const at = flat.indexOf('; ');
  if (at > 0) t = t.slice(0, at).trim();
  return t;
}

/** A year, with the last year where a span is given. "1843" and "46" give 1843 and 1846. */
function span(a: string, b?: string): { year: number; yearEnd?: number } | undefined {
  const y = Number(a);
  if (!(y >= 1450 && y <= 2026)) return undefined;
  const e = b ? Number(b.length < 4 ? a.slice(0, 4 - b.length) + b : b) : y;
  return e > y && e <= 2026 ? { year: y, yearEnd: e } : { year: y };
}

/**
 * The year that a note in brackets states: "1856", "1843-46", "1312/1894-95" (the second is the common era),
 * "Algiers 1847", "c. 1740", "1874 printing; first 1853", "title page 1909; IA date blank", "1917, date in title".
 * A note that only gives the date of the Internet Archive's catalogue ("IA date 1907") states no year: the list
 * writes it so when nobody read the year in the book.
 */
export function yearNote(note: string): { year: number; yearEnd?: number; circa?: boolean } | undefined {
  const t = note.trim();
  let m: RegExpExecArray | null;
  if ((m = /\bprinted edition (\d{4})\b/.exec(t))) return span(m[1]);
  if ((m = /\bfile names: (\d{4})\b/.exec(t))) return span(m[1]);
  if (/^IA date\b/i.test(t)) return undefined;
  if ((m = /^title(?: page)? (\d{4})\b/.exec(t))) return span(m[1]);
  if ((m = /^c\. (\d{4})$/.exec(t))) { const s = span(m[1]); return s ? { ...s, circa: true } : undefined; }
  if ((m = /^(\d{4})(?:-(\d{2,4}))?$/.exec(t))) return span(m[1], m[2]);
  if ((m = /^\d{3,4}(?:-\d{2,4})?\/(\d{4})(?:-(\d{2,4}))?$/.exec(t))) return span(m[1], m[2]);
  if ((m = /^\p{Lu}[\p{L}' -]* (\d{4})(?:-(\d{2,4}))?$/u.exec(t))) return span(m[1], m[2]);
  if ((m = /^(\d{4}) and (\d{4})\b/.exec(t))) return span(m[1], m[2]);
  if ((m = /^(\d{4})(?:-(\d{2,4}))? printing\b/.exec(t))) return span(m[1], m[2]);
  if ((m = /^(?:\p{Lu}\p{L}+ )?(\d{4})(?:-(\d{2,4}))?[;,] /u.exec(t))) return span(m[1], m[2]);
  if ((m = /, (\d{4})$/.exec(t))) return span(m[1]);
  return undefined;
}

/** The notes in round brackets of a text, outside any other bracket, with their places. */
function bracketNotes(t: string): { index: number; end: number; inner: string }[] {
  const out: { index: number; end: number; inner: string }[] = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '(') { if (depth === 0) start = i; depth++; }
    else if (t[i] === ')' && depth > 0) { depth--; if (depth === 0) out.push({ index: start, end: i + 1, inner: t.slice(start + 1, i) }); }
  }
  return out;
}

/**
 * The year of print that a label states. It is the last note in brackets that states a year, when that note closes
 * the label (or the word "only" follows it); else a year after a comma, "edition of 1989", "annual volume 1931".
 * A label that gives different years to the volumes it names states no year for the whole.
 */
export function labelYears(label: string): { year?: number; yearEnd?: number; circa?: boolean } {
  const t = withoutNote(label);
  const dated = bracketNotes(t).map((n) => ({ ...n, y: yearNote(n.inner) })).filter((n) => n.y !== undefined);
  const vol = volumeMark(t);
  if (vol) {
    const after = dated.filter((n) => n.index > vol.index);
    if (new Set(after.map((n) => `${n.y!.year}-${n.y!.yearEnd ?? ''}`)).size > 1) return {};
  }
  const flat = outsideBrackets(t);
  const last = dated.at(-1);
  // After the year stands nothing, or the volumes that the item holds ("…, vols. 2-6 only").
  if (last && /^\s*(?:,?\s*(?:vols?\.|tome|t\.)\s*[0-9][^,]*?)?\s*(?:only\b.*)?$/.test(flat.slice(last.end))) return last.y!;
  let m: RegExpExecArray | null;
  if ((m = /\b(?:annual volume|edition of) (\d{4})\b/.exec(flat))) return span(m[1]) ?? {};
  if ((m = /, (\d{4})(?:-(\d{2,4}))?(?= printing\b|,|\s*$)/.exec(flat))) return span(m[1], m[2]) ?? {};
  return {};
}

// Notes of the person who wrote the list: about the catalogue's date, the licence, the copy. They are not words of the book.
const WORK_NOTE = /\bIA\b|title page|already held|domaine public|\bdate in\b|\byear in\b|uploaded|undated|OCR poor|\b(?:author|translator) d\.|^d\. \d{4}$|to be confirmed|to be read|government work|Gallica scan|date not given|^not the |^title \d{4}|^\d{4} printing\b|^modern edition/i;

/**
 * The label of a list as a record shows it: without the note after "; ", without the notes of the list's writer
 * (wherever they stand) and without the year that closes it. The year goes to the date of the record.
 */
export function labelText(label: string): string {
  let t = withoutNote(label).replace(/\s*\(([^()]*)\)/g, (all, inner: string) => (WORK_NOTE.test(inner.trim()) ? '' : all));
  // "vols. 2-6 only, from a bundle": the word "only" and what follows say what the harvest took of an item.
  const only = /\s+only\b/.exec(outsideBrackets(t));
  if (only) t = t.slice(0, only.index);
  // The year that closes the label is the year of the whole book. Where the label gives a year to each of its
  // volumes, every year stays where it stands.
  while (labelYears(label).year !== undefined) {
    const m = /\s*\(([^()]*)\)$/.exec(t);
    if (!m || !yearNote(m[1])) break;
    t = t.slice(0, m.index);
  }
  return t.replace(/\s+([,;:])/g, '$1').replace(/\s{2,}/g, ' ').replace(/[,;:\s]+$/, '').trim();
}

/** The volume of a label that names one volume only: "vol. 79", and not "vols. 2-6" or "t. 2 and the index volume". */
export function oneVolume(label: string): string | undefined {
  const t = labelText(label);
  const v = volumeMark(t);
  if (!v || v.word === 'vols' || /\band\b/.test(outsideBrackets(t.slice(v.end)))) return undefined;
  return splitListLabel(label).volume ?? v.volume;
}

/** The same label without its volume and what follows it: the name of a book that joins several volumes. */
export function labelBook(label: string): string {
  const t = labelText(label);
  const v = volumeMark(t);
  return (v ? t.slice(0, v.index) : t).replace(/[,;:\s]+$/, '').trim();
}

export type Role = { role: 'editor' | 'translator' | 'introduction'; who: string; into?: string };
export type LabelParts = {
  /** The first part of the label, when a title follows it and it is no journal, no series and no "Anonymous". */
  author?: string;
  /** The other parts before the volume that are no editor and no translator: titles and words about the edition. */
  titles: string[];
  /** How many of them stand before the first editor or translator. */
  lead: number;
  roles: Role[];
  volume?: string;
  /** How the label names the volume: "vol", "vols", "tome", "t". */
  word?: string;
  /** A series with the number of the book in it, from a note after the volume: "Archives marocaines 33". */
  series?: string;
  /** The parts after the volume that are no editor and no translator: "MEI copy", "N. Slouschz", "(Arabic text)". */
  after: string[];
};

// Openings of a label that are a title, though a comma and more words follow.
const TITLE_FIRST = [/^actes d/i];
// A second part that names the edition, not a title: then the first part is the title, and the book names no author.
const EDITION_ONLY = /^(?:\d{4} printing|manuscript|[\p{L}' -]*\blithograph|[\p{L}' -]*\bedition|[\p{L}' -]*\bprinting)$/iu;
const NAME_MORE = /^\p{Lu}[\p{L}.'-]*(?: and \p{Lu}[\p{L}.'-]*)?$/u;
const INITIALS = /^(?:\p{Lu}\. ?)+\p{Lu}[\p{L}'-]+$/u;
const INITIALS_AND = /^(?:\p{Lu}\. ?)+\p{Lu}[\p{L}'-]+ and (?:\p{Lu}\. ?)+\p{Lu}[\p{L}'-]+$/u;

/** The editor or translator that one part of a label names: "tr. E. Fagnan", "ed. and Latin tr. C. J. Tornberg", "Arabic text ed. de Slane". */
function rolesOf(part: string): Role[] | undefined {
  const s = part.replace(/\s*\([^()]*\)\s*$/, '').trim();
  let m: RegExpExecArray | null;
  if ((m = /^(?:\p{Lu}\p{Ll}+ text )?ed\. and (?:(\p{Lu}\p{Ll}+) )?tr\. (?:by )?(.+)$/u.exec(s))) return [{ role: 'editor', who: m[2] }, { role: 'translator', who: m[2], ...(m[1] ? { into: m[1] } : {}) }];
  if ((m = /^\p{Lu}\p{Ll}+ text with (?:(\p{Lu}\p{Ll}+) )?tr\. (?:by )?(.+)$/u.exec(s))) return [{ role: 'editor', who: m[2] }, { role: 'translator', who: m[2], ...(m[1] ? { into: m[1] } : {}) }];
  if ((m = /^(?:(\p{Lu}\p{Ll}+) )?tr\. (?:by )?(.+)$/u.exec(s))) return [{ role: 'translator', who: m[2], ...(m[1] ? { into: m[1] } : {}) }];
  if ((m = /^(?:\p{Lu}\p{Ll}+ text )?ed\. (?:by )?(.+)$/u.exec(s))) return [{ role: 'editor', who: m[1] }];
  if ((m = /^intro\. (.+)$/.exec(s))) return [{ role: 'introduction', who: m[1] }];
  return undefined;
}

/** The parts of a text between commas, outside brackets. */
function commaParts(t: string): string[] {
  const flat = outsideBrackets(t);
  const out: string[] = [];
  let from = 0;
  for (const m of flat.matchAll(/,\s+/g)) { out.push(t.slice(from, m.index)); from = m.index + m[0].length; }
  out.push(t.slice(from));
  return out.map((p) => p.trim()).filter(Boolean);
}

/**
 * Reads the label of a harvest list of this museum: "Author, Title, tr. Translator, vol. 4 (1856)". The author is
 * the first part only where the label has that shape; a journal, a series and an anonymous work have none. The
 * translator and the editor are never authors.
 */
export function labelParts(label: string): LabelParts {
  const text = labelText(label);
  const vol = volumeMark(text);
  const head = commaParts(vol ? text.slice(0, vol.index) : text);
  const roles: Role[] = [];
  const titles: string[] = [];
  let author: string | undefined;
  let i = 0;
  const first = head[0] ?? '';
  if (head.length >= 2 && !standsApart(first) && !TITLE_FIRST.some((r) => r.test(first)) && !rolesOf(first) && !EDITION_ONLY.test(head[1])) {
    i = 1;
    if (/\s*\(ed\.\)$/.test(first)) roles.push({ role: 'editor', who: first.replace(/\s*\(ed\.\)$/, '') });
    else if (!/^anonymous\b/i.test(first)) {
      author = first;
      if (INITIALS.test(first) && INITIALS_AND.test(head[1]) && head.length >= 3) { author = `${first}, ${head[1]}`; i = 2; }
    }
  }
  let lead: number | undefined;
  const read = (parts: string[], keep: boolean): void => {
    for (let k = 0; k < parts.length; k++) {
      const found = rolesOf(parts[k]);
      if (!found) { if (keep) titles.push(parts[k]); continue; }
      if (keep) lead ??= titles.length;
      // "ed. Dozy, Dugat, Krehl and Wright": the names after the first belong to the same role.
      while (k + 1 < parts.length && NAME_MORE.test(parts[k + 1])) { k++; for (const r of found) r.who += `, ${parts[k]}`; }
      roles.push(...found);
    }
  };
  read(head.slice(i), true);
  let series: string | undefined;
  const after: string[] = [];
  if (vol) {
    const tail = text.slice(vol.end);
    series = /\((\p{Lu}[^()]*? \d+)\)/u.exec(tail)?.[1];
    const rest = commaParts(tail.replace(/^[:,\s]+/, '').replace(/^(?:n\d+(?:-\d+)?|no\.? ?\d+|pt\.? ?\d+|part \d+|fasc\.? ?\d+)\b[,\s]*/i, ''));
    read(rest, false);
    for (const part of rest) if (!rolesOf(part) && !roles.some((r) => r.who.endsWith(part))) after.push(part.replace(/\s*\(\p{Lu}[^()]*? \d+\)/u, '').trim());
  }
  return { ...(author ? { author } : {}), titles, lead: lead ?? titles.length, roles, ...(vol ? { volume: splitListLabel(label).volume ?? vol.volume, word: vol.word } : {}), ...(series ? { series } : {}),
    after: after.filter(Boolean) };
}

/** The family names of the editors and translators of a label, folded: "W. M. de Slane" and "de Slane" both give "slane". */
function families(roles: Role[]): Set<string> {
  const out = new Set<string>();
  for (const r of roles) for (const who of r.who.split(/,| and /)) { const w = fold(who).split(' ').at(-1); if (w) out.add(w); }
  return out;
}
const within = (a: Set<string>, b: Set<string>): boolean => [...a].every((x) => b.has(x));
/** True when `short` is `long`, or its beginning, or its end: "Histoire des Berberes" and "Histoire des Berberes et des dynasties …". */
const shortOf = (short: string[], long: string[]): boolean => short.length > 0 && short.length <= long.length &&
  (short.every((w, i) => w === long[i]) || short.every((w, i) => w === long[long.length - short.length + i]));

/** What the catalogue of the Internet Archive calls the book of a scan: its title without a volume, and its first author. */
function catalogueKey(s: Scan): string {
  const title = titleKey(volumeInTitle(cleanTitle(fixMojibake(s.ia_meta?.title ?? ''))).title);
  return title ? `${title}|${creatorKey(s.ia_meta?.creator)}` : '';
}

/**
 * True when two items of a harvest list are volumes of one book. Both labels name a volume, and not the same one.
 * They name the same author. Every title of the label with fewer titles is a title of the other, in full or in a
 * short form (its beginning or its end). The editors and translators of one are among those of the other: a tome
 * by another translator is another book. That is enough where the two labels write the same titles, or the same
 * first title and the same editor or translator. Else the catalogue of the Internet Archive must also give both
 * scans the same title and the same first author. Nothing is joined by a guess.
 */
export function sameSet(a: Scan, b: Scan): boolean {
  if (!a.list || !b.list) return false;
  const [pa, pb] = [labelParts(a.list.label), labelParts(b.list.label)];
  if (!pa.volume || !pb.volume || pa.volume === pb.volume) return false;
  const [fa, fb] = [families(pa.roles), families(pb.roles)];
  if (!within(fa, fb) && !within(fb, fa)) return false;
  const [na, nb] = [wordsOf(pa.author ?? ''), wordsOf(pb.author ?? '')];
  if (na.length + nb.length > 0 && !shortOf(na, nb) && !shortOf(nb, na)) return false;
  const [ta, tb] = [pa.titles.map(wordsOf), pb.titles.map(wordsOf)];
  const covers = (few: string[][], many: string[][]): boolean => few.length > 0 && few.every((t) => many.some((u) => shortOf(t, u)));
  if (!(ta.length <= tb.length && covers(ta, tb)) && !(tb.length <= ta.length && covers(tb, ta))) return false;
  if (titleKey(splitListLabel(a.list.label).title) === titleKey(splitListLabel(b.list.label).title)) return true;
  if (fa.size > 0 && fa.size === fb.size && within(fa, fb) && ta[0].join(' ') === tb[0].join(' ')) return true;
  const key = catalogueKey(a);
  return key !== '' && key === catalogueKey(b);
}

/** For each item of a list that names a volume: the key of the set of volumes it belongs to (the smallest identifier of the set). */
export function labelSets(scans: Scan[], apart: (title: string) => boolean = () => false): Map<Scan, string> {
  const pool = scans.filter((s) => s.list && s.ia && splitListLabel(s.list.label).volume && !apart(splitListLabel(s.list.label).title))
    .sort((a, b) => (a.ia! < b.ia! ? -1 : 1));
  const parent = pool.map((_, i) => i);
  const root = (i: number): number => { while (parent[i] !== i) i = parent[i]; return i; };
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) if (root(i) !== root(j) && sameSet(pool[i], pool[j])) parent[root(j)] = root(i);
  }
  return new Map(pool.map((s, i) => [s, pool[root(i)].ia!]));
}

/**
 * The volume labels of the files of one item, from their names. The first number that differs from file to file
 * is the label ("… 2 - 1865", "… 3 - 1865" give 2 and 3). Where a file has no such number, the words that differ
 * are the label ("Angleterre Tome 2", "France Index" give angleterre-tome-2 and france-index). Else 1, 2, 3 …
 */
export function partLabels(names: string[]): string[] {
  const stems = names.map((n) => n.replace(/\.pdf$/i, '').replace(/^.*\//, ''));
  const nums = stems.map((s) => s.match(/\d+/g) ?? []);
  const least = Math.min(...nums.map((n) => n.length));
  for (let i = 0; i < least; i++) {
    const col = nums.map((n) => n[i].replace(/^0+(?=\d)/, ''));
    if (new Set(col).size === stems.length) return col;
  }
  const tokens = stems.map((s) => s.split(/[\s_.-]+/).filter(Boolean));
  const shared = (tokens[0] ?? []).filter((w) => tokens.every((ts) => ts.includes(w)));
  const words = tokens.map((ts) => slugify(ts.filter((w) => !shared.includes(w)).join(' '), 24));
  if (words.every(Boolean) && new Set(words).size === stems.length) return words;
  return stems.map((_, i) => String(i + 1));
}

/**
 * The reading of a scan that the record cites, and so the reading whose page numbers a citation means.
 *  1. The reading that a person chose for this scan (schema/library-books.json, readings).
 *  2. The reading that an earlier run cited: a page number never changes its meaning.
 *  3. The museum's own OCR, when the index has it: it reads Arabic, and its pages are the pages of the PDF.
 *  4. The Internet Archive's text.
 */
export function citedReading(s: Scan, kept?: string, chosen?: 'ia' | 'vision'): Reading | undefined {
  const all = s.readings ?? [];
  const same = (f: string): boolean => kept !== undefined && f.normalize('NFC') === kept.normalize('NFC');
  return (chosen ? all.find((r) => r.r === chosen) : undefined) ?? all.find((r) => same(r.f)) ??
    all.find((r) => r.r === 'vision') ?? all.find((r) => r.r === 'ia');
}

/** One volume as the record writes it in `x.vols`. `f` is the folder of the cited reading in the index, `n` its pages with text. */
export type XVol = { v: string; ia?: string; aco?: string; f?: string; n?: number; r?: 'ia' | 'vision'; file?: string; skip?: number[] };

export function xVol(v: string, scan: Scan): XVol {
  const r = scan.cited;
  return {
    v, ...(scan.ia ? { ia: scan.ia } : {}), ...(scan.aco ? { aco: scan.aco } : {}),
    ...(r ? { f: r.f, n: r.text_pages ?? 0, r: r.r } : {}),
    // One of several files of an item: the reader's address of a page names the file.
    ...(scan.part ? { file: scan.part } : {}),
    ...(r?.skip?.length ? { skip: r.skip } : {}),
  };
}

/** The texts of the index that the record does not cite: the other reading of a scan, and a text of a file outside the harvest. */
export function otherReadings(scans: Scan[]): { f: string; r?: string; of?: string; why: string }[] {
  const out = new Map<string, { f: string; r?: string; of?: string; why: string }>();
  for (const s of scans) {
    for (const r of s.readings ?? []) if (r.f !== s.cited?.f) out.set(r.f, { f: r.f, r: r.r, why: 'another reading of a cited scan' });
    if (s.unplaced) out.set(s.unplaced.f, { f: s.unplaced.f, ...(s.unplaced.of ? { of: s.unplaced.of } : {}), why: 'the text of a file that the harvest does not hold' });
  }
  return [...out.values()].sort((a, b) => (a.f < b.f ? -1 : 1));
}

/** The title of a volume of Arabic Collections Online: the title proper of the catalogue (field 245 a), and the same in Arabic script. */
export function marcTitle(m: Marc): { title: string; titleAr?: string; lang?: string } {
  const lang = langCodes(m.record?.language)[0];
  let title = cleanTitle(m.record?.title ?? m.title).replace(/\bal- (?=\p{L})/gu, 'al-').replace(/\s+v\.\s?\d+(?:,\s?pt\.\s?\d+)?$/, '');
  // A title that the book also gives in another language ends with "=" in the catalogue.
  title = title.replace(/(?<=\p{L}{3})\.$/u, '').replace(/[\s=]+$/, '').trim();
  // The title in Arabic script, without the marks of direction and without what follows the title itself.
  const script = (m.record?.title_ar ?? '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').split(/\s=\s/).find((part) => hasArabic(part)) ?? '';
  const ar = cleanTitle(script.split(/\s*[:\/\u061b]\s/)[0]).replace(/[.،؛:\/=\s]+$/, '');
  return { title, ...(ar && hasArabic(ar) ? { titleAr: ar } : {}), lang };
}

/**
 * The year of print of a volume of Arabic Collections Online. The catalogue writes it as the book gives it
 * ("1375 H. = 1955 M.", "[1903?]", "1931-1947."): the year of the common era is read there, with "about" where
 * the cataloguer set a question mark. A statement without a full year ("[19--]") gives no year. The coded date of
 * the record is used only where the catalogue has no statement at all.
 */
export function marcYears(m: Marc): { year?: number; yearEnd?: number; circa?: boolean } {
  // A volume without a catalogue record has one date, written as the book gives it ("1952?", "[1953]-").
  const st = (m.date_statement ?? (/^\d{4}$/.test(m.date ?? '') ? '' : m.date ?? '')).split(' | ')[0].trim();
  if (!st) { const y = /^\d{4}$/.test(m.date ?? '') ? parseYear(m.date) : undefined; return y !== undefined ? { year: y } : {}; }
  const nums = [...st.matchAll(/(?<!\d)(\d{4})(?!\d)/g)].map((x) => Number(x[1])).filter((y) => y >= 1450 && y <= 2026);
  if (!nums.length) return {};
  const range = /(?<!\d)(\d{4})\s*-\s*(\d{4})(?!\d)/.exec(st);
  const coded = Number(m.date);
  const year = range && nums.includes(Number(range[1])) ? Number(range[1]) : nums.includes(coded) ? coded : nums.at(-1)!;
  const yearEnd = range && Number(range[1]) === year && Number(range[2]) > year && Number(range[2]) <= 2026 ? Number(range[2]) : undefined;
  return { year, ...(yearEnd !== undefined ? { yearEnd } : {}), ...(st.includes('?') ? { circa: true } : {}) };
}

/** What a catalogue writes where it found no publisher or no place: "s.n.", "[s.l.]", the Arabic "د.ن". */
const NO_PUBLISHER = /not identified|(?<![\p{L}.])s\.\s?[ln]\.|^\[?\s*\u062f\.\s?[\u0646\u0645\u062a]\.?\s*\]?$/iu;

/** The place and the printer or publisher as the catalogue writes them. A part that the cataloguer did not find ("[publisher not identified]") is left out. */
export function marcPublisher(m: Marc): string | undefined {
  // A field can hold the same words in two scripts, with "|" between them: the first form with letters is read.
  const part = (v: string | undefined): string => ((v ?? '').split('|').map((p) => p.replace(/\s+/g, ' ').replace(/[\s:;,]+$/, '').trim())
    .find((p) => /\p{L}/u.test(p)) ?? '');
  const parts = [part(m.place), part(m.publisher)].filter((v) => v && !NO_PUBLISHER.test(v));
  let out = parts.join(' : ');
  if ((out.match(/\[/g) ?? []).length !== (out.match(/\]/g) ?? []).length) out = out.replace(/[[\]]/g, '');
  return out || undefined;
}

/** The town of print in plain letters, for the key of an edition and for an id: "al-Qāhirah" gives "al-qahirah". */
function marcPlace(m: Marc): string {
  const place = (m.place ?? '').split('|').map((p) => p.trim()).find((p) => /\p{L}/u.test(p)) ?? '';
  return /not identified|\?/.test(place) ? '' : fold(place.split(/[,:;]/)[0]);
}

/** The key of an edition in the catalogue of Arabic Collections Online: title, author, year and town of print. Without one of the last three a record stands alone. */
export function copyKey(m: Marc): string | undefined {
  const title = titleKey(marcTitle(m).title);
  const who = marcAuthor(m);
  const year = marcYears(m).year;
  const place = marcPlace(m);
  return title && year !== undefined && place ? `${title}|${fold(who.heading ?? who.body ?? '')}|${year}|${place}` : undefined;
}

const MARC_DATES = /,\s*(?:(?:approximately|active|-|d\.)\s*)?[\d-][^,]*$/;

/**
 * The author of a volume of Arabic Collections Online: the main entry of the catalogue when it is a person (field
 * 100). `heading` is the entry as the catalogue writes it; `family` is its first part, for the label; `name` is
 * the name in the order of speech ("Zaydān, Jirjī" gives "Jirjī Zaydān"), for a sentence. A corporate body that
 * issued the book (field 110) is `body`. The library that holds the copy is neither.
 */
export function marcAuthor(m: Marc): { heading?: string; family?: string; name?: string; body?: string } {
  // Without a catalogue record there is only a list of names, and it does not say who is the author: the editor,
  // the translator and the library that gave the copy stand in the same list.
  const rec = m.record;
  const raw = rec?.author;
  if (!rec || !raw) return {};
  const heading = cleanCreator(raw);
  if (rec?.author_kind === 'body') return { body: heading };
  const bare = heading.replace(MARC_DATES, '').replace(/[.,\s]+$/, '');
  const parts = bare.split(/,\s*/);
  const name = parts.length === 2 && !/ of /.test(parts[1]) ? `${parts[1]} ${parts[0]}` : bare;
  return { heading, family: parts[0], name };
}

const LANGUAGE: Record<string, string> = { en: 'English', fr: 'French', ar: 'Arabic', es: 'Spanish', de: 'German', it: 'Italian', la: 'Latin',
  pt: 'Portuguese', nl: 'Dutch', tr: 'Turkish', he: 'Hebrew', fa: 'Persian', ur: 'Urdu' };
const list = (items: string[]): string => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

export type Words = {
  kind: Group['kind'];
  langs: string[];
  author?: string;
  editor?: string;
  translator?: string;
  /** The language of the translation, where the label names one that is not a language of the book ("Latin tr."). */
  into?: string;
  /** The labels of the volumes of the record. */
  vols: string[];
  /** The volume that the label of a single scan names. */
  volume?: string;
  year?: number;
  yearEnd?: number;
  circa?: boolean;
  /** False when some volume of the record states no year. */
  allYears?: boolean;
  /** The number of files of an item whose files the list does not name as volumes. */
  files?: number;
};

/**
 * The one sentence that describes a record, built by rule from what the material states: the kind, the language,
 * the author, the editor and the translator, the volumes and the year of print. Nothing else is said, and a part
 * that the material does not state is left out. No language: no sentence.
 */
export function sentence(w: Words): string | undefined {
  const langs = w.langs.map((c) => LANGUAGE[c]).filter(Boolean);
  if (!langs.length) return undefined;
  let s: string;
  const into = w.into && !langs.includes(w.into) ? ` into ${w.into}` : '';
  if (w.kind === 'book' && w.translator && w.translator !== w.editor && (w.into || langs.length === 1)) {
    // A translation: the language of the book is the language of the translation, and the author wrote in another.
    s = `${w.into ?? langs[0]} translation by ${w.translator}${w.author ? ` of a work by ${w.author}` : ''}`;
    if (w.editor) s += `, edited by ${w.editor}`;
  } else {
    s = `${{ book: 'Book', journal: 'Journal', manuscript: 'Manuscript', map: 'Map' }[w.kind]} in ${list(langs)}`;
    if (w.author) s += ` by ${w.author}`;
    if (w.editor && w.editor === w.translator) s += `, edited and translated${into} by ${w.editor}`;
    else {
      if (w.editor) s += `, edited by ${w.editor}`;
      if (w.translator) s += `, translated${into} by ${w.translator}`;
    }
  }
  const whole = w.vols.every((v) => /^\d{1,3}$/.test(v));
  const nums = w.vols.map(Number);
  const one = /^(\d+)(?:-(fasc|no|n|pt|part)(\d+(?:-\d+)?))?$/.exec(w.volume ?? '');
  if (w.files) {
    if (one) s += `, volume ${one[1]}`;
    s += `, in ${w.files} files`;
  } else if (w.vols.length > 1) {
    const run = whole && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
    if (run && nums[0] === 1) s += `, in ${nums.length} volumes`;
    else if (run && nums.length > 2) s += `, volumes ${nums[0]} to ${nums.at(-1)}`;
    else if (whole) s += `, volumes ${list(w.vols)}`;
    else s += `, in ${w.vols.length} parts`;
  } else if (w.volume) {
    const r = /^(\d+)-(\d+)$/.exec(w.volume);
    if (r) s += `, volumes ${r[1]} ${Number(r[2]) === Number(r[1]) + 1 ? 'and' : 'to'} ${r[2]}`;
    else if (one) s += `, volume ${one[1]}${one[2] ? `, ${{ fasc: 'part', no: 'number', n: 'number', pt: 'part', part: 'part' }[one[2]]} ${one[3]}` : ''}`;
  }
  if (w.year !== undefined && w.kind !== 'manuscript') {
    if (w.circa) s += `, printed about ${w.year}`;
    else if (w.yearEnd !== undefined && w.yearEnd !== w.year) s += `, printed from ${w.year} to ${w.yearEnd}`;
    else if (w.vols.length > 1 && w.allYears === false) s += `, printed from ${w.year}`;
    else s += `, printed in ${w.year}`;
  }
  return `${s}.`;
}

// Words that do not end a slug: "…-histoire-de" says less than "…-histoire".
const SMALL = new Set(['a', 'an', 'the', 'of', 'and', 'in', 'on', 'to', 'for', 'with', 'from', 'its', 'at', 'by', 'into', 'upon', 'over', 'de', 'du', 'des', 'la', 'le', 'les',
  'l', 'd', 'et', 'en', 'au', 'aux', 'sur', 'par', 'un', 'une', 'dans', 'pour', 'chez', 'sous', 'avec', 'sans', 'el', 'los', 'las', 'y', 'e', 'da', 'do', 'dos', 'del', 'por',
  'para', 'con', 'di', 'der', 'die', 'das', 'und', 'von', 'zu', 'al', 'wa', 'fi', 'li', 'bi', 'min', 'ila', 'ala', 'sr', 'dr', 'mr', 'm']);

/**
 * A slug from words: ASCII, not cut inside a word, no small word at its end. `lead` is the author, `text` the
 * title. A word of the author's name (four letters or more) is not written again in the title, with or without
 * its article: "Bannani, Hashiyat al-Bannani" gives bannani-hashiyat. A word that the title itself repeats stays.
 */
export function slugOf(text: string, max = 64, lead = ''): string {
  const tokens = (s: string): string[] => s.split(/\s+/).map((w) => slugify(w, 400)).filter(Boolean);
  const words = tokens(lead);
  const core = (w: string): string => w.replace(/^(?:al|el|l)-/, '');
  const seen = new Set(words.map(core));
  const first = words.length;
  for (const w of tokens(text)) {
    if (core(w).length < 4 || !seen.has(core(w))) { words.push(w); continue; }
    // The word is left out, and with it the "ibn" or "bi-ibn" that led to it: "Muqaddimat Ibn Khaldun" by Ibn Khaldun.
    const last = words.length > first ? words.at(-1)! : '';
    if (/^(?:[a-z]{1,3}-)?(?:ibn|bin|ben|abu|abi)$/.test(last)) words.pop();
  }
  while (words.length > 1 && words.join('-').length > max) words.pop();
  while (words.length > 1 && SMALL.has(words.at(-1)!)) words.pop();
  return words.join('-').slice(0, 96).replace(/-+$/, '');
}

/** The first words of a title: before a colon or a bracket, eight words at most. */
const shortTitle = (title: string): string => title.split(/:\s|\s\(/)[0].split(/\s+/).slice(0, 8).join(' ');

/** A book as its record shows it. Every part comes from the label of the list or from a catalogue; see `bookOf`. */
export type Book = {
  kind: Group['kind'];
  label: string;
  names: { t: string; lang: string }[];
  desc?: string;
  /** The author as the fact of the record writes him. */
  author?: string;
  body?: string;
  editor?: string;
  translator?: string;
  year?: number;
  yearEnd?: number;
  circa?: boolean;
  langs: string[];
  publisher?: string;
  series?: string;
  /** Where the label and its parts come from: the harvest list of the museum, a catalogue record, or the list of the chosen volumes of a collection (a volume without a catalogue record). */
  from: 'list' | 'catalogue' | 'selection';
  /** The number of files of an item whose files the list does not name as volumes. */
  files?: number;
  /** Slugs for the id, the plainest first. A slug that another book offers too is left to neither while a longer one is free. */
  slugs: string[];
};

const agreed = (values: (string | undefined)[]): string | undefined => {
  const set = new Set(values.filter((v): v is string => Boolean(v)).map((v) => v.replace(/\s+/g, ' ').trim()));
  return set.size === 1 ? [...set][0] : undefined;
};
const longest = (values: string[]): string | undefined => [...values].sort((a, b) => b.length - a.length || (a < b ? -1 : 1))[0];
const shortest = (values: string[]): string | undefined => [...values].sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0];

/** The letters that scholars use to write Arabic in Latin script. */
const SCHOLAR = /[\u0101\u012b\u016b\u1e25\u1e63\u1e0d\u1e6d\u1e93\u1e97\u1e0f\u1e96\u0121\u0161\u01e7\u02bf\u02be\u02bb\u02bc]/;

/**
 * A title that is written in Arabic script and then in Latin letters, or the other way round, is two names:
 * "الرحلة العياشية Al-Riḥlaẗ al-ʻayyāšiyyaẗ". A title that goes from one script to the other more than once stays whole.
 */
export function byScript(title: string): string[] {
  if (!hasArabic(title) || !hasLatin(title)) return [title];
  const tidy = (t: string): string => t.replace(/^[\s=:;,.\-\u2013\u2014\/]+|[\s=:;,\-\u2013\u2014\/]+$/g, '').trim();
  const cut = hasArabic(title[title.search(/[A-Za-z\u0600-\u06ff]/)]) ? title.search(/[A-Za-z]/) : title.search(/[\u0600-\u06ff]/);
  const parts = [tidy(title.slice(0, cut)), tidy(title.slice(cut))];
  return parts.every((p) => p.length > 2 && hasArabic(p) !== hasLatin(p)) ? parts : [title];
}

/** The publisher as a catalogue writes it, without the marks that close it; nothing where the catalogue found none. */
const publisherOf = (v: string | undefined): string | undefined => {
  const out = (v ?? '').replace(/\s*[,:;]+$/, '').trim();
  return out && !NO_PUBLISHER.test(out) ? out : undefined;
};

/** The title of the Internet Archive's catalogue, when it is a title: with small letters or Arabic letters, and not the identifier. */
function catalogueTitle(s: Scan): string {
  const t = volumeInTitle(cleanTitle(fixMojibake(s.ia_meta?.title ?? ''))).title.replace(/[\s.;,]*\.{2,}$/, '').replace(/\s*-\s*OCR Searchable$/i, '').trim();
  if (!t || alnum(t) === alnum(s.ia ?? '') || !(/\p{Ll}/u.test(t) || hasArabic(t)) || /[_\ufffd]|\.pdf$/i.test(t)) return '';
  return t;
}

/**
 * The words of a book of this library, from its volumes.
 *  - An item of a harvest list: the label of the list gives the label, the author, the editor, the translator,
 *    the volume and the year. One scan keeps its label with its volume; joined volumes take the fullest label
 *    without the volume. The catalogue of the Internet Archive gives a name (its title, in the language of the
 *    book) and the publisher, where all volumes agree. Its "creator" is never read: it is often the uploader.
 *  - A volume of Arabic Collections Online: the catalogue record gives everything. The label is the family name
 *    and the title in plain letters (`plain` turns the scholar's letters into plain ones); the title as the
 *    catalogue writes it and the title in Arabic script are names.
 */
export function bookOf(g: Group, plain: (t: string) => string = (t) => t): Book {
  const scans = g.vols.map((v) => v.scan);
  const first = scans[0];
  if (first.aco) {
    const m = first.marc ?? {};
    const { title, titleAr, lang } = marcTitle(m);
    const a = marcAuthor(m);
    // The label is in plain letters, as the labels of the harvest lists are. The catalogue writes an Arabic title
    // in the scholar's letters: that form is a name of the book, beside the title in Arabic script.
    const shown = plain(title);
    const family = a.family ? plain(a.family) : undefined;
    const volume = g.vols.length === 1 ? parseVolume(m.volume) : undefined;
    const label = `${family ? `${family}, ` : ''}${shown}${volume ? `, vol. ${volume}` : ''}`;
    const { year, yearEnd, circa } = marcYears(m);
    const latin = lang === 'ar' || lang === undefined || titleAr ? 'ar-Latn' : lang;
    const names = [...(shown !== title ? [{ t: title, lang: latin }] : []), ...(titleAr ? [{ t: titleAr, lang: 'ar' }] : [])];
    const who = a.name ? plain(a.name) : undefined;
    const langs = lang ? [lang] : [];
    const words: Words = { kind: g.kind, langs, author: who, vols: g.vols.map((v) => v.v), volume, year, yearEnd, circa, allYears: true };
    // The slug: the family name and the title; then the town of print, the year, and both.
    const stem = `${shortTitle(shown)}${volume ? ` vol ${volume}` : ''}`;
    const town = marcPlace(m);
    const lead = family ?? '';
    const slugs = [slugOf(stem, 64, lead), town ? slugOf(`${stem} ${town}`, 88, lead) : '', year !== undefined ? slugOf(`${stem} ${year}`, 88, lead) : '',
      town && year !== undefined ? slugOf(`${stem} ${town} ${year}`, 88, lead) : ''];
    return {
      kind: g.kind, label, names, desc: sentence(words), author: a.heading && !a.body ? a.heading : undefined, body: a.body, year, yearEnd, circa,
      langs, publisher: marcPublisher(m), from: m.record ? 'catalogue' : 'selection', slugs: slugs.filter((s, i, all) => s && all.indexOf(s) === i),
    };
  }
  const labels = [...new Set(scans.map((s) => s.list?.label ?? ''))].filter(Boolean);
  const parts = labels.map(labelParts);
  const one = labels.length === 1;
  const label = one ? labelText(labels[0]) : longest(labels.map(labelBook)) ?? '';
  const kind: Group['kind'] = g.kind === 'book' && /(?:^|, )manuscript(?:,|$)/.test(outsideBrackets(label)) ? 'manuscript' : g.kind;
  const author = longest(parts.map((p) => p.author ?? '').filter(Boolean));
  const role = (r: Role['role']): string | undefined => longest(parts.flatMap((p) => p.roles.filter((x) => x.role === r).map((x) => x.who)));
  const into = parts.flatMap((p) => p.roles.map((x) => x.into)).find(Boolean);
  const stated = scans.map((s) => labelYears(s.list?.label ?? ''));
  const years = stated.flatMap((y) => (y.year !== undefined ? [y.year, y.yearEnd ?? y.year] : []));
  const year = years.length ? Math.min(...years) : undefined;
  const yearEnd = years.length && Math.max(...years) !== year ? Math.max(...years) : undefined;
  const circa = stated.some((y) => y.circa === true);
  const langs = [...new Set(scans.map((s) => s.list?.lang ?? '').filter(Boolean))];
  // One label for several files: the list names them as volumes ("vols. 2-6"), or they are the files of one volume or of a book.
  const several = one && g.vols.length > 1;
  const named = several && parts[0].word === 'vols' && g.vols.every((v) => /^\d+$/.test(v.v));
  const volume = !one ? undefined : several ? oneVolume(labels[0]) : parts[0].volume;
  const words: Words = { kind, langs, author, editor: role('editor'), translator: role('translator'), into, vols: !one || named ? g.vols.map((v) => v.v) : [],
    volume, year, yearEnd, circa, allYears: stated.every((y) => y.year !== undefined), ...(several && !named ? { files: g.vols.length } : {}) };
  // The catalogue's title is a name of the book where every volume has the same one.
  const title = agreed(scans.map(catalogueTitle));
  const names: { t: string; lang: string }[] = [];
  if (title && fold(title) !== fold(label)) {
    const other = langCodes(first.ia_meta?.language).find((c) => c !== 'ar');
    for (const t of byScript(title)) {
      // A title in Latin letters with the scholar's marks is the Arabic title in other letters.
      const lang = hasArabic(t) ? 'ar' : hasArabic(title) && SCHOLAR.test(t) ? 'ar-Latn' : langs[0] !== 'ar' ? langs[0] ?? 'und' : other ?? 'und';
      if (fold(t) !== fold(label)) names.push({ t, lang });
    }
  }
  // The slug: the author and the shortest form of the first title that the labels write. One volume of a set, and
  // any volume of a journal or a series, adds its volume. The longer slugs add, in this order: the family name of
  // the editor or translator, the other parts of the label, the year.
  // A title of one word takes the next part with it: "France, Spain and the Rif".
  const head = (p: LabelParts): string => (p.titles[0] && !/\s/.test(p.titles[0]) && p.lead > 1 ? `${p.titles[0]}, ${p.titles[1]}` : p.titles[0] ?? '');
  const base = [...parts].sort((a, b) => head(a).length - head(b).length || a.titles.join().length - b.titles.join().length)[0];
  const titleWords = shortTitle(head(base) || label);
  const apart = g.kind !== 'book' || standsApart(titleWords);
  const numbers = g.vols.map((v) => v.v);
  const suffix = named && apart ? `vols ${numbers[0]}-${numbers.at(-1)}`
    : one && volume && (apart || /^\d+(?:-(?:fasc|no|n|pt|part)\d+)?$/.test(volume)) ? `${parts[0].word ?? 'vol'} ${volume}` : '';
  const who = [...families(parts.flatMap((p) => p.roles))].join(' ');
  // What the first title leaves out (after its colon), then the other parts of the label.
  const rest = head(base).slice(titleWords.length);
  const more = [rest.startsWith(':') ? rest.replace(/^[:\s]+/, '') : '', ...base.titles.slice(head(base) === base.titles[0] ? 1 : 2)].filter((m) => /\p{L}|\d/u.test(m));
  const slug = (before: string[], after: string[], max = 88): string => slugOf([titleWords, ...before, suffix, ...after].join(' '), max, author ?? '');
  const y = year !== undefined ? [String(year)] : undefined;
  // The bare title is not the name of one item of a journal or a series, nor of a book that states no author but an editor.
  const bare = !suffix && ((apart && more.length > 0) || (!author && who !== ''));
  const slugs = [
    bare ? '' : slug([], [], 64), who ? slug([], [who]) : '', more[0] ? slug([more[0]], []) : '', more[1] ? slug(more.slice(0, 2), []) : '',
    one && base.after[0] ? slug([], [base.after[0]]) : '', y ? slug([], y) : '', who && y ? slug([], [who, ...y]) : '', more[0] && y ? slug([more[0]], y) : '',
    one && base.after[0] && y ? slug([], [base.after[0], ...y]) : '',
  ];
  return {
    kind, label, names, desc: sentence(kind === 'journal' ? { ...words, editor: undefined, translator: undefined } : words), author, editor: role('editor'),
    translator: role('translator'), year, yearEnd, circa, langs,
    publisher: publisherOf(agreed(scans.map((s) => s.ia_meta?.publisher))), series: one ? parts[0].series : undefined, from: 'list',
    ...(words.files ? { files: words.files } : {}),
    slugs: slugs.filter((s, i, all) => s && all.indexOf(s) === i),
  };
}

/** What an earlier run wrote about each scan: the id of its book, the label of its volume and the reading it cited. */
export type Before = { id: Map<string, string>; label: Map<string, string>; folder: Map<string, string> };

/** The key of a volume of an earlier record: the same key that `scanKey` gives to its scan. */
export const volKey = (v: XVol): string => (v.aco ? `aco:${v.aco}` : v.file && v.ia ? `ia:${v.ia}/${v.file}` : `ia:${v.ia}`);

/** Reads the volumes of a record of an earlier run into `before`. */
export function remember(before: Before, id: string, vols: XVol[]): void {
  for (const v of vols) {
    const k = volKey(v);
    before.id.set(k, id);
    before.label.set(k, v.v);
    if (v.f) before.folder.set(k, v.f);
    // The item itself also leads to the record, so that the record keeps its id when its files are read apart later.
    if (v.ia && !before.id.has(`ia:${v.ia}`)) before.id.set(`ia:${v.ia}`, id);
  }
}

/**
 * The id of a book: the id that an earlier run gave to one of its scans, when no other book of this run has taken
 * it; else the first slug that is free. A slug that several books of this run share (`crowded`) is taken by none
 * of them while a longer one is free: so two editions of one work both say which they are.
 */
export function idOf(keys: string[], slugs: string[], before: Before, taken: (id: string) => boolean, crowded: (slug: string) => boolean = () => false): string {
  const old = keys.map((k) => before.id.get(k)).find((id) => id !== undefined && !taken(id));
  if (old) return old;
  const order = [...slugs.filter((s) => !crowded(s)), ...slugs.filter((s) => crowded(s))];
  for (const s of order) if (!taken(`source/${s}`)) return `source/${s}`;
  for (let n = 2; ; n++) if (!taken(`source/${order[0]}-${n}`)) return `source/${order[0]}-${n}`;
}
