// The shared part of the object ingest tools. Each tool maps the records of one collection to `ObjIn` and hands
// them to an `ObjectRun`, which builds the object records and their media records, links them, and writes the
// shards and the work files.
//
// A tool links what it can decide from an identifier of its source (the mint of a coin by its GeoNames id, a state
// by the address that the source gives to it) and passes the record ids. The words of a place (country, region, site)
// stay a fact; they make an edge only where the tie of the object names a place of the museum (`objectTie` in
// lib/ties.ts, decision D71).
import { EVERYWHERE, outsideQuotations, wordHits } from '../../check/voice.ts';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHAPTERS, chapterForYear, chapterNear, periodChapters } from '../lib/chronology.ts';
import { exampleEdges } from '../lib/example-of.ts';
import { careRowsOf, withCareById } from '../lib/fixes.ts';
import { flagsFor, isHumanRemainsCaption, isProphetDepiction, saysNotHumanMummy } from '../lib/flags.ts';
import { inventoryKey } from '../lib/holders.ts';
import { allRecords, tidy, writeShards } from '../lib/jsonl.ts';
import { normaliseLicence } from '../lib/licence.ts';
import { MediaReview } from '../lib/media-review.ts';
import { midYear, parseDateText, readSpan, titleAgainstDate, type DateRefusal, type Span } from '../lib/object-date.ts';
import { Importance, importanceByRule, IMPORTANCE_FILE } from '../lib/object-importance.ts';
import { objectKind, type KindText } from '../lib/object-kind.ts';
import { DATA, ROOT, WORK } from '../lib/paths.ts';
import { Registry } from '../lib/registry.ts';
import { NameIndex, reignNames, resolveRuler, type Spellings } from '../lib/resolve.ts';
import { isSlug, slugify } from '../lib/slug.ts';
import { slugsOf } from '../lib/wd-slice.ts';
import type { Fact, Name, Rec, Rel, Src } from '../lib/types.ts';
import { FORMAT } from '../../media/lib/format.ts';
import { loadFailed, loadProbe, MIN_SIDE, type Probe } from '../../media/lib/probe.ts';
import { widthsFor } from '../../media/lib/widths.ts';

export type ImageIn = {
  /** The base of the stored files: "ans/1917-215-2692-obv". */
  base: string;
  /** The address of the original picture at the source. */
  url?: string;
  /** The licence string of this picture. */
  licence?: string;
  credit?: string;
  /** The licence in the words of the source, with the address that the source gives for it. The caption shows them. */
  stated?: { name: string; url?: string };
  /** The caption and the alternative text, when the tool builds them from statements (the two sides of a coin). */
  label?: string;
  alt?: string;
  /** The sha256 of the original file and the day of its harvest, from its line in the manifest. */
  sha256?: string;
  at?: string;
};

/** A statement of place in the words of a source: where a thing was found or made. */
export type SpotIn = {
  /** The words before the place: "From", "Probably from", "Made in". */
  type?: string;
  country?: string; region?: string; subregion?: string; site?: string; sites?: string[];
  locale?: string; locus?: string; excavation?: string;
};

/** A person or a house of a record, with the role in the words of the holder and the Wikidata address that it gives. */
export type PersonIn = { name?: string; role?: string; wikidata?: string };

export type ObjIn = {
  /** The source's own id of the object. */
  sid: string;
  /** The id part after "<source>-". Default: the slug of `sid`. */
  slug?: string;
  /** The object's page at the source. */
  url: string;
  wikidata?: string;
  /** The source's name for the kind of thing. */
  name?: string;
  title?: string;
  classification?: string;
  /** Texts for the kind classifier, when they differ from name, title and classification. */
  kindText?: KindText;
  medium?: string;
  /** Longer text of the source. It is read by the flag classifiers and is not copied. */
  about?: string;
  /** A sentence that says what the object is: of the source itself, or built by the tool from statements of the source. When given, it is the description. */
  descText?: string;
  /** Subject headings of the source. The prophet rule reads each as a title. */
  subjects?: string[];
  /**
   * Words that say what the pictures show, where the record is a print or a photograph: its caption and its
   * subject headings. The caption rule for human remains reads each.
   */
  captions?: string[];
  /**
   * What stands behind the title where two things of one holder have the same: the date, then the accession number
   * (work order 10, rule 10). `runTied` fills it.
   */
  apart?: { date?: string; number?: string };
  /** The title that the tool built holds the date already. */
  dated?: boolean;
  dateText?: string;
  begin?: unknown;
  end?: unknown;
  /** Which leads when the date text and the numbers differ. Default: the first and last year of the holder (`leadOf`). */
  trustDates?: 'text' | 'numbers';
  /**
   * Whether the source itself says that the end of the date is in the common era. When it is not given, the
   * date text is read for "CE" or "AD". A tool that writes the date text from numbers must give it.
   */
  endEraStated?: boolean;
  period?: string;
  /** Period words that stand inside another field, such as the name of a state: they choose the chapter and are no fact of their own. */
  periodWords?: string;
  /** The ruling house in the words of the source. It is a fact, and its words help to choose the chapter. */
  dynasty?: string;
  reign?: string;
  culture?: string;
  dimensions?: string;
  accession?: string;
  creditLine?: string;
  provenance?: string;
  /**
   * Everybody who had a part in the thing, each with the role that the holder gives. The maker, the facts and the
   * sentence come from it by one rule: a role that is not artist or maker is printed as it is given.
   */
  people?: PersonIn[];
  /** The place in the words of the source. It becomes a fact; an edge comes only from `placed`. */
  spot?: SpotIn;
  /** The line that ties the thing to the country of the museum (`objectTie` in lib/ties.ts). */
  tie?: string;
  /** Edges to places that the tie found, with the doubt of the source. */
  placed?: { p: 'made_in' | 'found_at' | 'related_to' | 'depicts'; id: string; cert?: string }[];
  /** The day of the harvest of the record, when the tool knows it; else that of the source. */
  at?: string;
  /** The dates, when the tool has read them itself. Then the text and the numbers are not read. */
  span?: Span;
  /** Rulers whose time the source names, when the tool knows the records. `by` says how the tool decided. */
  rulers?: { id: string; cert?: string; by?: string }[];
  /** States under whose authority the thing was made, when the tool knows the records. */
  states?: { id: string; cert?: string; by?: string }[];
  /**
   * The mint of a coin. `id` is the place record, when the tool found it by an identifier of the source. Without
   * `id` the source names a mint that has no record: it counts as a stated place and makes no link.
   */
  mint?: { id?: string; cert?: string; by?: string };
  /** Places and monuments that a photograph or a print shows, by the words of its title. */
  shows?: string[];
  highlight?: boolean;
  /** A sherd, a scrap, a bead: with a picture and a place it is still no piece for a map or a hall (importance 3). */
  minor?: boolean;
  /**
   * The name of the shards, when the objects of a second harvest are kept beside those of the first. The id does
   * not change with it.
   */
  shard?: string;
  images?: ImageIn[];
  /** Media records that the tool makes itself, such as a 3D model: each function gets the id of the object. */
  ownMedia?: ((object: string) => Rec)[];
  moreFacts?: Fact[];
  /** Further places where the source can be read. They follow the first source, so they never change a fact's `s`. */
  moreSrc?: Src[];
  /** The word of the source when it doubts the period: "possibly". It goes on the edge to the chapter. */
  periodCert?: string;
  x?: Record<string, unknown>;
};

export type SourceDef = {
  /** Short key: the shard name, the prefix of the media ids and the key of `ext`. */
  key: string;
  /** The source record. */
  source: string;
  /** The holder record, or a function when one source feeds several holders. */
  holder: string | ((o: ObjIn) => string);
  /** `prov.by`. */
  by: string;
  /** The name of the holder in a credit line. */
  creditName: string | ((o: ObjIn) => string);
  /** The month or the day of the harvest. */
  at?: string;
  /**
   * How an object gets its id. `label`: from its label, then with its date or its place behind it, then a counter
   * (docs/engineering/05-ingest.md); the number of the source stands in `ext` alone. Else `<key>-<slug of sid>`.
   */
  ids?: 'label';
  /** The spellings of ruler names in this source (`lib/resolve.ts`). */
  spellings?: Spellings;
};

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
// Names of peoples, lands and faiths that open a medium line or a place line. They keep their capital inside a sentence.
const PROPER = /^(?:Moroccan|Maghribi|Berber|Amazigh|Andalusi|Andalusian|Arab|Arabic|Islamic|Jewish|Christian|Roman|Punic|Phoenician|Carthaginian|Mauretanian|Byzantine|Greek|Persian|Ottoman|Turkish|Spanish|Portuguese|French|English|Italian|Dutch|German|Venetian|Saharan|African|Mediterranean|Atlantic|Indian|Chinese|Syrian)\b/;
const lowerFirst = (s: string) => (PROPER.test(s) || /^[A-Z]{2}/.test(s) ? s : s[0]!.toLowerCase() + s.slice(1));

/**
 * A text of a source without its marks of type: "Wood (<em>Cedrus atlantica</em>?)" gives "Wood (Cedrus atlantica?)".
 * A mark inside a line (italic, bold, raised) leaves no space; a break or a paragraph leaves one.
 */
export function plain(text: string | undefined): string {
  return tidy((text ?? '').replace(/<\/?(?:em|i|b|strong|sup|sub|span|u|cite)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s*\n\s*/g, ' '));
}

/**
 * The date text of a source as it stands in a label or a sentence of the museum. The house style writes "BCE"
 * and "CE"; a full stop that the source doubled and a cataloguer's note "check" at the end are left out. The
 * fact "date" keeps the text as the source wrote it. The era stands once, after the years: "BCE 1500" and "-1000 (BCE)"
 * become "1500 BCE" and "1000 BCE". `before` is true when the dates of the object are all before the common era: then a
 * bare "150–100" gets its "BCE".
 */
export function labelDate(text: string | undefined, before = false): string {
  const t = eraWords(text);
  const minus = /^-?\d{3,4} ?(?:[-–]|to) ?-?\d{3,4} ?(?:-? ?BCE|\(BCE\)|CB)?$|^-\d{3,4} ?(?:\(?BCE\)?)?$/.exec(t);
  // "150-100 BCE" is in order as the source writes it.
  if (before && minus && !/^\d+ ?[-–] ?\d+ BCE$/.test(t)) return `${(t.match(/\d{3,4}/g) ?? []).join('–')} BCE`;
  const first = /^BCE (\d{1,4})(?: ?[-–] ?(?:BCE? ?)?((?:\d{1,2}(?:st|nd|rd|th) [Cc]entury)|\d{1,4}))?(, .*)?$/.exec(t);
  if (before && first) return `${first[1]}${first[2] ? `–${first[2].replace('C', 'c')}` : ''} BCE${first[3] ?? ''}`;
  return t;
}

function eraWords(text: string | undefined): string {
  return tidy((text ?? '').replace(/\s+check\s*$/i, '').replace(/\bB\.\s?C\.(?:\s?E\.)?/g, 'BCE').replace(/\bA\.\s?D\.\s?(\d+(?:st|nd|rd|th)(?:\s?[–-]\s?\d+(?:st|nd|rd|th))?\s(?:century|centuries))/g, '$1 CE')
    .replace(/\bA\.\s?D\.\s?(\d{1,4}(?:\s?[–-]\s?\d{1,4})?)(?!\d|st|nd|rd|th)/g, '$1 CE')
    .replace(/\bA\.\s?D\./g, 'CE').replace(/(BCE|CE)\.+$/, '$1'));
}

/** Cuts a text at a word, with a mark that it was cut. */
export function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.(-]+$/, '')}…`;
}

/**
 * A title as a label: one line, no full stop at the end, no wrapping quotes. Square brackets stay: they are the sign of
 * the holder for a title that it supplied itself.
 */
export function tidyTitle(title: string | undefined): string {
  let t = plain(title);
  t = t.replace(/\s+([,;.])/g, '$1').replace(/\.$/, '').replace(/^"(.*)"$/, '$1').trim();
  return clip(t, 180);
}

/**
 * The first term of an object name: "Bowl, lustre, fragment" gives "Bowl". A doubt that the holder sets on that
 * term is part of what it says and stays: "Weight (uncertain)", "razor, perhaps", "Lamp (?)".
 */
export function nameHead(name: string | undefined): string {
  const text = plain(name);
  const head = text.split(/[,;(]/)[0]!;
  const doubt = /^\s*(\((?:uncertain|\?|probably|possibly|perhaps)\)|,\s*(?:perhaps|possibly|probably)\b(?=\s*(?:[,;]|$)))/i.exec(text.slice(head.length));
  return tidy(head + (doubt ? (doubt[1]!.startsWith(',') ? doubt[1] : ` ${doubt[1]}`) : ''));
}

/** True for a title that says only what kind of thing the object is: "Astrolabe", "Tile fragment". */
export function isGenericTitle(title: string): boolean {
  if (!title) return true;
  const words = title.split(/\s+/);
  if (words.length > 2 || /\d/.test(title)) return false;
  // A second word with a capital is a name: "Dinar Tangier".
  return !(words.length === 2 && /^[A-Z]/.test(words[1]!));
}

/** The label: the title, or, where it is empty or generic, the object name with the date text. */
export function labelFor(o: Pick<ObjIn, 'title' | 'name' | 'dateText'>, kindLabel: string, before?: boolean): string {
  const title = tidyTitle(o.title);
  if (title && !isGenericTitle(title)) return title;
  const base = title || cap(nameHead(o.name)) || cap(kindLabel);
  const date = labelDate(o.dateText, before);
  return date && date.length <= 60 ? `${base}, ${date}` : base;
}

/**
 * The label as the museum prints it. A name of the holder with a word that the museum's own voice does not use
 * (`never` in schema/voice.json) stands in curly quotation marks, so that every place that prints the label shows whose word
 * it is. A date that the museum added stays outside: “Moorish bowl”, 14th century.
 */
export function voicedLabel(label: string, title?: string): string {
  if (!wordHits(outsideQuotations(label), EVERYWHERE).length) return label;
  const name = title && label.startsWith(title) ? title : label;
  return `“${name.replace(/“/g, '‘').replace(/”/g, '’')}”${label.slice(name.length)}`;
}

/**
 * The parts of a place joined as a reader would say them, after the words of the holder for what the place is: "Made in
 * Morocco, Fez". Where the holder gives no such words, the place stands alone: the tool adds none.
 */
export function spotText(f: SpotIn): string {
  const parts: string[] = [];
  for (const p of [f.country, f.region, f.subregion, f.site, ...(f.sites ?? []), f.locale, f.locus, f.excavation]) {
    const t = tidy(p ?? '');
    // "Uncertain" and "Not Given" in a place field say that the holder does not know the place: they are no place.
    if (/^(?:uncertain|unknown|not given|not recorded|none)$/i.test(t)) continue;
    if (t && !parts.some((x) => x.toLowerCase() === t.toLowerCase())) parts.push(t);
  }
  if (parts.length === 0) return '';
  return [tidy(f.type ?? ''), parts.join(', ')].filter(Boolean).join(' ');
}

type Part = { name: string; role: string };

/** The people and houses of a record in the order of the holder, each once for each role. "Unknown" is no name. */
function partsOf(people: PersonIn[] | undefined): Part[] {
  const out: Part[] = [];
  for (const c of people ?? []) {
    const x = { name: plain(c.name), role: plain(c.role) };
    if (x.name && !/^unknown$/i.test(x.name) && !out.some((o) => o.name === x.name && o.role === x.role)) out.push(x);
  }
  return out;
}

/** The roles of the one who made the thing. A record without a role names its artist. */
const MAKER = new Set(['', 'artist', 'maker']);
/** What the others did, in words. A role that is not here keeps the word of the holder: "A Friend (Dedicatee)". */
const ROLE: Record<string, string> = {
  publisher: 'published by', printer: 'printed by', engraver: 'engraved by', etcher: 'etched by', lithographer: 'lithographed by',
  photographer: 'by', workshop: 'from the workshop', designer: 'designed by', author: 'written by', editor: 'edited by', translator: 'translated by', illustrator: 'illustrated by',
  binder: 'bound by', decorator: 'decorated by', manufacturer: 'manufactured by', manufactory: 'manufactured by',
};
const isMaker = (role: string | undefined) => MAKER.has(plain(role).toLowerCase());

/** The makers alone: "Eugène Delacroix (Artist)". A printer or a publisher is no maker and has a fact of its own (`othersOf`). */
export function makersOf(people: PersonIn[] | undefined): string | undefined {
  const list = partsOf(people).filter((c) => isMaker(c.role)).map((c) => `${c.name}${c.role ? ` (${c.role})` : ''}`);
  return list.length ? list.join('; ') : undefined;
}

/** The Wikidata ids of the makers, for the tie `c`: only a maker can tie a thing by "Made by". */
export const makerIds = (people: PersonIn[] | undefined): string[] =>
  (people ?? []).filter((c) => isMaker(c.role)).map((c) => /Q\d+$/.exec(c.wikidata ?? '')?.[0]).filter((q): q is string => Boolean(q));

/** Everybody who is no maker, as a fact under the role that the holder gives: "publisher", "printer". */
export function othersOf(people: PersonIn[] | undefined): { k: string; v: string }[] {
  return partsOf(people).filter((c) => !isMaker(c.role)).map((c) => ({ k: c.role.toLowerCase(), v: c.name }));
}

/**
 * Everybody of the record inside a sentence, each with the part that they had. Where the holder writes the part before
 * the name ("Issued by Allen & Ginter", "After Eugène Delacroix", "Probably by A. Chauffy") these words stay. Else the
 * role decides: only a maker gets the bare "by".
 */
export function makersClause(people: PersonIn[] | undefined): string {
  const parts: { how: string; names: string[] }[] = [];
  for (const { name, role } of partsOf(people)) {
    const said = /^((?:Plates used from original issue|Issued|Probably|Possibly|Model and cast|Published|Printed|Designed|Probably designed|Design) by|After(?: a model by)?|Attributed to|Manner of|Possibly after a model by|Chez)\s+(.+)$/i.exec(name);
    const shop = /^(workshop|shop) of (.+)$/i.exec(name);
    const how = said ? `${/^plates/i.test(name) ? 'from ' : ''}${said[1]!.toLowerCase()}` : isMaker(role) ? 'by' : ROLE[role.toLowerCase()] ?? '';
    const who = said ? said[2]! : shop ? `the ${shop[1]!.toLowerCase()} of ${shop[2]}` : how ? name : `${name} (${role})`;
    const last = parts.at(-1);
    if (last && last.how === how) last.names.push(who); else parts.push({ how, names: [who] });
  }
  const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l.join(''));
  return parts.length ? ` ${and(parts.map((p) => `${p.how} ${and(p.names)}`.trim()))}` : '';
}

/** One plain sentence from the fields of the source. Nothing is added that the source does not say. */
export function descFor(o: ObjIn, kindLabel: string): string {
  const own = plain(o.descText);
  if (own) return `${cap(clip(own, 300)).replace(/[.\s]+$/, '')}.`;
  const what = cap(nameHead(o.name) || kindLabel);
  const medium = plain(o.medium);
  // A long medium is a technical note ("Warp: S-spun wool. Wefts: …"); it stays in the facts and out of the sentence.
  const head = medium && medium.length <= 90 && !/[.:;]\s/.test(medium) ? `${what} (${lowerFirst(medium)})` : what;
  const when: string[] = [];
  for (const p of [o.period, o.dynasty, o.reign, labelDate(o.dateText)]) {
    const t = plain(p);
    if (!t || when.some((x) => x.toLowerCase().includes(t.toLowerCase()))) continue;
    // "Marinid period" and then "Marinid period (1244–1465), 14th century": the longer statement holds the shorter.
    for (let i = when.length - 1; i >= 0; i--) if (t.toLowerCase().includes(when[i]!.toLowerCase())) when.splice(i, 1);
    when.push(t);
  }
  const where = o.spot ? spotText({ ...o.spot, locus: undefined, excavation: undefined }) : '';
  const parts = [`${head}${makersClause(o.people)}`, when.join(', '), where && tidy(o.spot?.type ?? '') ? lowerFirst(where) : where].filter(Boolean);
  // With no object name and nothing else from the source there is nothing to say: no sentence is better than
  // the bare word of the kind.
  if (!nameHead(o.name) && parts.length === 1) return '';
  return `${parts.join(', ').replace(/[.\s]+$/, '')}.`;
}

// Words with which a holder says that an object is not of the time that its style shows.
const NOT_OLD = /\b(?:modern|forger(?:y|ies)|fake|pastiche|imitation)\b/i;

/** "ca. 100 BCE or early 20th century", "1st century BCE (?); 20th century (?)": the holder doubts whether the piece is old. */
export const ancientOrModern = (text: string | undefined): boolean =>
  /\b(?:BCE|B\.?C\.?)/.test(text ?? '') && /\b(?:19|20)th\s?(?:-\s?\d+th\s?)?century|\bmodern\b/i.test(text ?? '') && /\?|\bor\b/.test(text ?? '');

/** Why a date was not taken whole: a refusal of `readSpan`, or an end that no period of the object reaches. */
type Refused = DateRefusal | 'end-against-period' | 'ancient-or-modern';

/**
 * Which leads, the words of the holder or its numbers. The first and last year say more than the words ("early 19th century" is
 * 1800 to 1825), and the words are what is printed. An open bound ("by 1673") is only in the words: its numbers would
 * make it an exact year. The rule holds for every holder; a tool gives `trustDates` only where the numbers of its holder are wrong.
 */
const leadOf = (o: Pick<ObjIn, 'dateText' | 'trustDates'>): 'text' | 'numbers' => o.trustDates ?? (parseDateText(o.dateText)?.open ? 'text' : 'numbers');

/**
 * The time of an object: its dates, what was refused, the chapters that its period words name, and the date words
 * that its label and its sentence (`shown`) and its fact "date" (`fact`) may state.
 */
export function datesOf(o: ObjIn): { span: Span; refused?: Refused; words: string[]; doubted: boolean; periodText: string; shown?: string; fact?: string } {
  const periodText = [o.period, o.periodWords, o.culture, o.dynasty].filter(Boolean).join('; ');
  // "Modern forgery", "In the style of the 12th century but essentially modern": the period words describe a style.
  const doubted = NOT_OLD.test(`${o.period ?? ''} ${o.dynasty ?? ''} ${o.dateText ?? ''}`);
  const words = doubted ? [] : periodChapters(periodText);
  const read = o.span ? { span: o.span, refused: undefined } : readSpan(o.dateText, o.begin, o.end, leadOf(o));
  const said = titleAgainstDate(o.title, read.span, /photograph|print|drawing|painting|postcard|negative|poster|book|model|replica|copy/i.test(`${o.name ?? ''} ${o.classification ?? ''} ${o.medium ?? ''}`));
  if (said) return { ...datesOf({ ...o, title: undefined, span: undefined, begin: undefined, end: undefined, dateText: `${labelDate(said)}, by the title of the source; its field for the date says ${o.dateText}`, trustDates: 'text' }), shown: labelDate(said) };
  const { span, refused } = read;
  const base = { span, words, doubted, periodText, fact: o.dateText };
  // A start before the common era and an end that the source does not say is in the common era, although every
  // chapter that the period words name ended before the common era: the sign of the end is a slip of the source
  // ("-350" and "100" for a Punic piece). The tool does not guess the right year; it leaves the end out.
  const ceStated = o.endEraStated ?? /(?<![a-z])(?:c\.?e\.?|a\.?d\.?)(?![a-z])/i.test(o.dateText ?? '');
  if (span.start && span.end && span.start.y < 0 && span.end.y > 0 && words.length && !ceStated &&
    words.every((id) => (CHAPTERS.find((c) => c.id === id)?.end ?? 9999) < 0)) {
    // Date words that a tool of this museum wrote from the numbers ("350 BCE–100 CE") would state the slip as a
    // fact. The label says only the start then, and the fact gives the numbers as the source has them.
    const made = o.endEraStated !== undefined;
    const from = `${/^c\. /.test(o.dateText ?? '') ? 'c. ' : ''}${-span.start.y} BCE`;
    // The start is where a range begins that has no end now, and not the year of the object.
    return { ...base, span: { start: { ...span.start, note: 'or later' } }, refused: 'end-against-period', shown: made ? `from ${from}` : o.dateText, fact: made ? `${String(o.begin)} to ${String(o.end)}` : o.dateText };
  }
  // "1st century BCE (?); 20th century (?)", "ca. 100 BCE or early 20th century": the holder does not know whether
  // the piece is old or a modern imitation. No year of the two is given, and no chapter; the page tells the words of
  // the holder.
  if (ancientOrModern(o.dateText)) return { ...base, span: {}, words: [], doubted: true, refused: 'ancient-or-modern' as const, shown: o.dateText };
  // An end before the start, a year that has not come, a "year" of five digits: the fact keeps the words of the
  // source, and the label and the sentence state no date.
  const broken = refused === 'order' || refused === 'future' || (refused === 'unread' && /(?<![\d,])\d{5,}(?![\d,])/.test(o.dateText ?? ''));
  return { ...base, ...(refused ? { refused } : {}), shown: broken ? undefined : o.dateText };
}

/**
 * The middle of the part of a century that the words name: "last half of 20th century" is about 1975 and not 1950. The dates of the record
 * stay the century; this year chooses the chapter alone.
 */
export function partYear(dateText: string | undefined, span: Span): number | undefined {
  if (span.start?.p !== 'century' || span.start.y < 0) return undefined;
  const m = /^(?:the )?(early|late|(?:first|second|last) half of(?: the)?|(?:first|second|third|last) quarter of(?: the)?) (\d{1,2})(?:st|nd|rd|th)[ -]century$/i.exec(tidy(dateText ?? ''));
  if (!m) return undefined;
  const w = m[1]!.toLowerCase(), from = (Number(m[2]) - 1) * 100;
  const quarter = /quarter/.test(w) ? ['first', 'second', 'third', 'last'].indexOf(w.split(' ')[0]!) * 25 + 13 : undefined;
  return from + (quarter ?? (w === 'early' ? 17 : w === 'late' ? 84 : w.startsWith('first') ? 25 : 75));
}

/**
 * The names that an object takes over from the Wikidata record that it replaces: its label, when the holder's is
 * another, and its names. On a later run the Wikidata record is gone, and the names come from the object's own
 * record of the run before. `s` is 1: the second source of the record.
 */
function namesOfTwin(label: string, owner: Owner | undefined, before: Rec | undefined): Name[] {
  const at = before?.src.findIndex((x) => x.id === 'source/wikidata') ?? -1;
  const list: Name[] = owner ? [{ t: owner.label, lang: 'en', type: 'variant' }, ...owner.names]
    : at > 0 ? (before?.names ?? []).filter((n) => n.s === at) : [];
  const out: Name[] = [];
  for (const n of list) {
    if (n.t.toLowerCase() === label.toLowerCase() || out.some((x) => x.t === n.t && x.lang === n.lang)) continue;
    out.push({ ...n, s: 1 });
  }
  return out;
}

type Stats = {
  read: number; written: number; skipped: Record<string, number>; kinds: Record<string, number>;
  flags: Record<string, number>; imp: Record<string, number>; labelsBuilt: number;
  pictures: { objectsWithPicture: number; mediaRecords: number; notUsable: number; licenceNoCopy: number; notReviewed: number; flaggedNotShown: number; veiled: number };
  /** What the picture review list changed: records left out, and flags given to or taken from a picture or an object. */
  review: { objectsDropped: number; picturesDropped: number; flagged: Record<string, number>; cleared: Record<string, number> };
  /**
   * `sameNumber`: an object of the Wikidata tool has the same holder and the same inventory number.
   * `duplicatesOfWikidataTool`: the Wikidata tool had made an object of the same entity; its id became an alias of
   * the holder's record. `besideMonument`: it had made a monument of it (a building that stands in a museum); both
   * records stay and point to each other. `aliases`: former ids that the records carry.
   */
  wikidata: { given: number; sameNumber: number; duplicatesOfWikidataTool: number; besideMonument: number; heldByOtherRecord: number; aliases: number };
  /** `stated`: the source names a place in words. `linked`: the tie gave an edge to a place of the museum. */
  findspot: { stated: number; linked: number };
  /** Objects whose words fit no kind of schema/kinds.json; they are of the kind "artefact". */
  noKind: number;
  /** `stated`: the source names a mint. `linked`: the tool found its place record by an identifier. */
  mint: { stated: number; linked: number };
  /** Edges to the states under whose authority a thing was made. */
  state: { edges: number };
  reign: { stated: number; linked: number; edges: number };
  /**
   * `textAgainstDate`: the period words name no chapter near the dates of the record, so the dates chose.
   * `doubted`: the holder says "modern" or "forgery" beside old dates, and no chapter was given.
   */
  period: { byText: number; byDate: number; none: number; textAgainstDate: number; doubted: number };
  /**
   * `unread`: the date text holds a number, and no date was read from it with certainty. `order`: the end was
   * before the start. `future`: a year after the year of the run. `numbersAgainstText`: the numbers of the holder
   * had another era than its text, and the text was taken. `endAgainstPeriod`: the end was in the common era
   * although every period that the holder names ended before it; the end was left out. `ancientOrModern`: the holder doubts
   * whether the piece is old or modern, and no year was given.
   */
  dates: { withStart: number; withEnd: number; none: number; unread: number; order: number; future: number; numbersAgainstText: number; endAgainstPeriod: number; ancientOrModern: number };
};

/** What the object run needs of a record of another tool. */
type Owner = { id: string; q?: string; by: string; aliases: string[]; label: string; names: Name[]; src?: Src };

/**
 * The objects of one holder that have the same Wikidata id. A holder may give the id of one piece to the piece and
 * to the group that it belongs to; nothing says which of the two is meant.
 */
export function sharedEntities(objects: Rec[]): Rec[] {
  const byQ = new Map<string, Rec[]>();
  for (const r of objects) if (r.ext?.wikidata) byQ.set(r.ext.wikidata, [...(byQ.get(r.ext.wikidata) ?? []), r]);
  return [...byQ.values()].filter((l) => l.length > 1).flat();
}

export class ObjectRun {
  readonly def: SourceDef;
  private registry: Registry;
  private index: NameIndex;
  private wdOwner = new Map<string, Owner>();
  /** Objects of the Wikidata tool by "holder|inventory number". Two with one number: neither is taken. */
  private wdByNumber = new Map<string, Owner | null>();
  /** The records of this tool in the run before that had taken the place of a Wikidata record. */
  private former = new Map<string, Rec>();
  private probe: Map<string, Probe>;
  private failed: Set<string>;
  private kindLabels: Record<string, string[]>;
  private review: MediaReview;
  private chosen: Importance;
  /** The shards of each record, by id. */
  private shardOf = new Map<string, string>();
  private objects: Rec[] = [];
  private media: Rec[] = [];
  private seen = new Set<string>();
  private statedSpots = new Map<string, number>();
  private refusedDates = new Map<string, number>();
  private periodConflicts = new Map<string, number>();
  private unlinkedReigns = new Map<string, number>();
  /** Pictures that no person has looked at. */
  private unseen: string[] = [];
  private duplicates: { mine: string; wikidata: string; duplicate: string }[] = [];
  private flagSamples: Record<string, string[]> = {};
  readonly stats: Stats = {
    read: 0, written: 0, skipped: {}, kinds: {}, flags: {}, imp: {}, labelsBuilt: 0,
    pictures: { objectsWithPicture: 0, mediaRecords: 0, notUsable: 0, licenceNoCopy: 0, notReviewed: 0, flaggedNotShown: 0, veiled: 0 },
    review: { objectsDropped: 0, picturesDropped: 0, flagged: {}, cleared: {} },
    wikidata: { given: 0, sameNumber: 0, duplicatesOfWikidataTool: 0, besideMonument: 0, heldByOtherRecord: 0, aliases: 0 },
    findspot: { stated: 0, linked: 0 },
    noKind: 0,
    mint: { stated: 0, linked: 0 },
    state: { edges: 0 },
    reign: { stated: 0, linked: 0, edges: 0 },
    period: { byText: 0, byDate: 0, none: 0, textAgainstDate: 0, doubted: 0 },
    dates: { withStart: 0, withEnd: 0, none: 0, unread: 0, order: 0, future: 0, numbersAgainstText: 0, endAgainstPeriod: 0, ancientOrModern: 0 },
  };

  constructor(def: SourceDef, review: MediaReview = MediaReview.load(), chosen: Importance = Importance.load()) {
    this.def = def;
    this.review = review;
    this.chosen = chosen;
    // The tool's own records of the last run are left out, so the same ids come out again.
    const own = (r: Rec) => r.prov?.by === def.by;
    this.registry = Registry.load(own, { remember: true });
    const others: Rec[] = [];
    for (const r of allRecords()) {
      if (own(r)) {
        if (r.aliases?.length) this.former.set(r.id, r);
        continue;
      }
      const q = r.ext?.wikidata;
      const by = r.prov?.by ?? '';
      const owner: Owner = { id: r.id, q, by, aliases: r.aliases ?? [], label: r.label, names: r.names ?? [], src: r.src.find((x) => x.id === 'source/wikidata') };
      if (q && !this.wdOwner.has(q)) this.wdOwner.set(q, owner);
      if (q && by === 'ingest/wikidata' && r.id.startsWith('object/')) {
        const n = r.facts?.find((f) => f.k === 'inventory number')?.v;
        for (const e of r.rel ?? []) if (e[0] === 'held_by' && n) {
          const k = inventoryKey(e[1], String(n));
          this.wdByNumber.set(k, this.wdByNumber.has(k) ? null : owner);
        }
      }
      if (r.id.startsWith('place/') || r.id.startsWith('monument/') || r.id.startsWith('person/') || r.id.startsWith('state/')) others.push(r);
    }
    this.index = NameIndex.fromRecords(others);
    this.probe = loadProbe();
    this.failed = loadFailed();
    this.kindLabels = JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')).kinds.object;
  }

  private skip(why: string): void {
    this.stats.skipped[why] = (this.stats.skipped[why] ?? 0) + 1;
  }

  private bump(m: Map<string, number>, k: string): void {
    m.set(k, (m.get(k) ?? 0) + 1);
  }

  /** Counts a record that a tool leaves out, with the reason. */
  leftOut(why: string): void {
    this.stats.read++;
    this.skip(why);
  }

  add(o: ObjIn): void {
    const { def, stats } = this;
    stats.read++;
    const slug = o.slug ?? slugify(o.sid);
    const part = `${def.key}-${slug}`;
    if (!slug || !isSlug(part)) return this.skip('no usable id');
    if (this.seen.has(part)) return this.skip('the id appears twice in the source');
    const key = `${def.key}:${o.sid}`;
    const kind = objectKind(o.kindText ?? { name: o.name, title: o.title, classification: o.classification });
    const kindLabel = this.kindLabels[kind]?.[0] ?? 'object';
    const when = datesOf(o);
    // The label and the sentence speak for the museum, so they state no date that was refused.
    const told: ObjIn = { ...o, dateText: when.shown };
    const bare = labelFor(told, kindLabel, (when.span.end ?? when.span.start)?.y !== undefined && (when.span.end ?? when.span.start)!.y < 0) + (o.apart?.date ? `, ${o.apart.date}` : '') + (o.apart?.number ? ` (${o.apart.number})` : '');
    if (!bare || !/[A-Za-z]/.test(bare)) return this.skip('no English label');
    // The address is made from the bare words; everything that is printed takes `label`.
    const label = voicedLabel(bare, tidyTitle(o.title));
    if (tidyTitle(o.title) !== bare) stats.labelsBuilt++;

    // A record of another tool (not the Wikidata tool) with the same Wikidata id is the same object: no second record.
    const given = o.wikidata && /^Q\d+$/.test(o.wikidata) ? o.wikidata : undefined;
    // An object of the Wikidata tool at the same holder with the same inventory number is this object as well,
    // also when the holder gives no Wikidata id or the id of another item.
    const holder = typeof def.holder === 'string' ? def.holder : def.holder(o);
    const numberKey = o.accession ? inventoryKey(holder, o.accession) : undefined;
    const sameNumber = numberKey ? this.wdByNumber.get(numberKey) ?? undefined : undefined;
    const before = this.former.get(def.ids === 'label' ? this.registry.formerId(key) ?? '' : `object/${part}`);
    const q = given ?? sameNumber?.q ?? before?.ext?.wikidata;
    const owner = q ? this.wdOwner.get(q) : undefined;
    if (given) stats.wikidata.given++;
    if (sameNumber) { stats.wikidata.sameNumber++; this.wdByNumber.delete(numberKey!); }
    if (owner && owner.by !== 'ingest/wikidata') {
      stats.wikidata.heldByOtherRecord++;
      return this.skip(`a record of ${owner.by || 'another tool'} has the same Wikidata id`);
    }
    this.seen.add(part);
    const slugs = def.ids === 'label' ? slugsOf(bare, [when.shown, o.spot?.site, makersOf(o.people)].filter((x): x is string => Boolean(x))) : [part];
    if (!slugs.length) return this.skip('no usable id');
    const id = this.registry.mint('object', slugs, [key]);
    // The picture review list leaves the record out: no object and no picture of it.
    if (this.review.dropped(id) !== undefined) {
      stats.review.objectsDropped++;
      return this.skip('left out by the picture review list');
    }
    // The former ids of this record are kept for good: they are old addresses of its page.
    const aliases = new Set(this.registry.aliasesOf(id));
    // The Wikidata tool made a record of the same entity. An object is this object: the holder's own record takes
    // its place, the next run of the Wikidata tool leaves its own out, and its id stays as an alias. A monument
    // that stands in a museum is a monument all the same: a visitor looks for it among the buildings. It keeps its
    // record and its Wikidata id, and the two records point to each other.
    const twin = owner && !owner.id.startsWith('object/') ? owner.id : undefined;
    if (twin) stats.wikidata.besideMonument++;
    const replaced = [...new Set([twin ? undefined : owner, sameNumber])].filter((x): x is Owner => !!x && x.id !== twin);
    for (const w of replaced) {
      stats.wikidata.duplicatesOfWikidataTool++;
      this.duplicates.push({ mine: id, wikidata: w.q!, duplicate: w.id });
      for (const a of [w.id, ...w.aliases]) aliases.add(a);
    }
    aliases.delete(id);
    stats.wikidata.aliases += aliases.size;

    const src: Src[] = [{ id: def.source, loc: o.sid, url: o.url, ...(o.at ?? def.at ? { at: o.at ?? def.at } : {}) }, ...(o.moreSrc ?? [])];
    // The names under which the object stood before stay with it, with their source: a visitor who knows the
    // name of the encyclopedia does not know the title of the holder.
    // Their source stands after the further places of `moreSrc`.
    const names = namesOfTwin(label, replaced[0], before).map((n) => ({ ...n, s: src.length }));
    if (names.length) src.push((replaced[0]?.src ?? before?.src.find((x) => x.id === 'source/wikidata'))!);
    const prov = { by: def.by, v: 1 };

    // The pictures that could be shown: usable, with a licence that allows copying, and not left out by the list.
    type Usable = { im: ImageIn; mid: string; p: Probe & { ow: number; oh: number }; cls: string; exact?: { name: string; url?: string } };
    const usable: Usable[] = [];
    let heldBack: string | undefined;
    for (const im of o.images ?? []) {
      const mid = `media/${im.base.replace('/', '-')}`;
      const hold = this.review.dropped(mid);
      if (hold !== undefined) { stats.review.picturesDropped++; heldBack ??= hold; continue; }
      const p = this.probe.get(im.base);
      if (!p || p.err || !p.ow || !p.oh || Math.max(p.ow, p.oh) < MIN_SIDE || this.failed.has(im.base)) { stats.pictures.notUsable++; continue; }
      const lic = normaliseLicence(im.licence);
      if (!lic.copy) { stats.pictures.licenceNoCopy++; continue; }
      // Nobody has looked at it: no record, so nothing can make, pack or show it. The run names it.
      if (!this.review.lineOf(mid, im.sha256)) { stats.pictures.notReviewed++; this.unseen.push(mid); continue; }
      // CC BY and CC BY-SA have several versions, and each has its own text. The caption names the exact one, with
      // the address of that version. A picture whose source does not say which version is not copied.
      const versioned = lic.cls === 'cc-by' || lic.cls === 'cc-by-sa';
      if (versioned && !lic.version) { stats.pictures.licenceNoCopy++; continue; }
      // For the other classes the caption names the licence in the words of the source, where the tool gives them.
      const exact = versioned
        ? { name: `CC ${lic.cls === 'cc-by' ? 'BY' : 'BY-SA'} ${lic.version}`, url: `https://creativecommons.org/licenses/${lic.cls === 'cc-by' ? 'by' : 'by-sa'}/${lic.version}/` }
        : im.stated;
      usable.push({ im, mid, p: p as Usable['p'], cls: lic.cls, exact });
    }

    // The flags: first by the words, then by the picture review list.
    const flagText = { name: o.name, title: o.title, medium: o.medium, desc: o.about };
    const flagWords = flagsFor(flagText);
    if (!flagWords.includes('prophet-depiction') && (o.subjects ?? []).some((t) => isProphetDepiction({ title: t }))) flagWords.push('prophet-depiction');
    // The caption of a print or of a photograph names what the picture shows.
    if (!flagWords.includes('human-remains') && (o.captions ?? []).some((c) => isHumanRemainsCaption(c))) flagWords.unshift('human-remains');
    // An object of the kind "human remains" with a picture is veiled, unless its words say that it is not the body
    // of a person. Where the words do not say and the picture shows no body, the list clears it.
    if (!flagWords.includes('human-remains') && usable.length && kind === 'human-remains' && !saysNotHumanMummy(flagText)) flagWords.unshift('human-remains');
    const reviewed = this.review.flagsOf(id, flagWords, usable.map((u) => u.mid));
    const flags = reviewed.object;
    const count = (before: string[], after: string[]) => {
      for (const f of after) if (!before.includes(f)) stats.review.flagged[f] = (stats.review.flagged[f] ?? 0) + 1;
      for (const f of before) if (!after.includes(f)) stats.review.cleared[f] = (stats.review.cleared[f] ?? 0) + 1;
    };
    if (usable.length) for (const u of usable) count(flagWords, reviewed.media.get(u.mid)!);
    else count(flagWords, flags);
    for (const f of flags) {
      stats.flags[f] = (stats.flags[f] ?? 0) + 1;
      (this.flagSamples[f] ??= []).push(`${id} | ${label}${o.name && o.name !== label ? ` | ${clip(tidy(o.name), 60)}` : ''}${o.medium ? ` | ${clip(tidy(o.medium), 50)}` : ''}`);
    }

    // The time of the object, read before the label.
    const { span, words, doubted, periodText } = when;
    if (when.refused === 'numbers-against-text') stats.dates.numbersAgainstText++;
    else if (when.refused) {
      stats.dates[when.refused === 'end-against-period' ? 'endAgainstPeriod' : when.refused === 'ancient-or-modern' ? 'ancientOrModern' : when.refused]++;
      this.bump(this.refusedDates, `${when.refused}: ${tidy(o.dateText ?? '') || `${String(o.begin)} to ${String(o.end)}`}${when.refused === 'end-against-period' ? ` | ${tidy(o.period ?? '')}` : ''}`);
    }
    if (span.start) stats.dates.withStart++;
    if (span.end) stats.dates.withEnd++;
    if (!span.start && !span.end) stats.dates.none++;

    // Edges.
    const rel: Rel[] = [['held_by', holder, { s: 0 }]];
    if (twin) rel.push(['same_as', twin, { s: 0 }]);
    // The years by which a chapter is tested: both ends, or the one year of a record that has one. A bound
    // ("after 1200 CE") is no such year.
    const one = span.start ?? span.end;
    const years: [number, number] | undefined = span.start && span.end ? [span.start.y, span.end.y] : one && !one.note ? [one.y, one.y] : undefined;
    // A chapter that the period words name is taken when it comes near the dates of the record. Where the words
    // and the dates are far apart, the dates decide: they are what the page of the object states.
    let named = words;
    if (years && named.length) {
      named = named.filter((id) => chapterNear(id, years[0], years[1]));
      if (named.length === 0) { stats.period.textAgainstDate++; this.bump(this.periodConflicts, `${tidy(periodText)} | ${tidy(o.dateText ?? '')}`); }
    }
    named = named.slice(0, 3);
    if (named.length) {
      stats.period.byText++;
      for (const c of named) rel.push(['in_period', c, { s: 0, by: 'text', ...(o.periodCert ? { cert: o.periodCert } : {}) }]);
    } else {
      const y = years ? partYear(o.dateText, span) ?? midYear(span) : undefined;
      let byYear = y !== undefined ? chapterForYear(y) : undefined;
      // "Roman or modern": the holder itself doubts the old date, so no old chapter is given.
      if (doubted && byYear && y !== undefined && y < 1500) { byYear = undefined; stats.period.doubted++; }
      if (byYear) { stats.period.byDate++; rel.push(['in_period', byYear.id, { s: 0, by: 'date' }]); }
      else stats.period.none++;
    }
    // The link of a tool to a record that does not exist is a fault of the tool, so it stops the run.
    const known = (target: string, what: string) => {
      if (!this.index.kindOf(target)) throw new Error(`${id}: there is no record ${target} for ${what}`);
    };
    for (const s of o.states ?? []) {
      known(s.id, 'its state');
      if (rel.some((e) => e[0] === 'under_state' && e[1] === s.id)) continue;
      stats.state.edges++;
      rel.push(['under_state', s.id, { s: 0, ...(s.by ? { by: s.by } : {}), ...(s.cert ? { cert: s.cert } : {}) }]);
    }
    if (o.reign && tidy(o.reign)) {
      stats.reign.stated++;
      const r = reignNames(o.reign);
      let any = false;
      for (const n of r.names) {
        const a = resolveRuler(this.index, n, def.spellings);
        if (a.id) {
          any = true;
          stats.reign.edges++;
          if (!rel.some((e) => e[0] === 'in_reign_of' && e[1] === a.id)) rel.push(['in_reign_of', a.id, { s: 0, ...(r.uncertain || when.refused === 'ancient-or-modern' ? { cert: 'uncertain' } : {}) }]);
        } else this.bump(this.unlinkedReigns, `${n}${a.why === 'ambiguous' ? ' (ambiguous)' : ''}`);
      }
      if (r.names.length === 0) this.bump(this.unlinkedReigns, `[no name read] ${tidy(o.reign)}`);
      if (any) stats.reign.linked++;
    }
    for (const r of o.rulers ?? []) {
      known(r.id, 'its ruler');
      if (rel.some((e) => e[0] === 'in_reign_of' && e[1] === r.id)) continue;
      stats.reign.edges++;
      rel.push(['in_reign_of', r.id, { s: 0, ...(r.by ? { by: r.by } : {}), ...(r.cert ? { cert: r.cert } : {}) }]);
    }
    for (const place of o.shows ?? []) {
      known(place, 'what it shows');
      rel.push(['depicts', place, { s: 0, by: 'title' }]);
    }
    // A place counts for the importance of the object when the source states one, linked or not.
    let hasSpot = false;
    if (o.mint) {
      hasSpot = true;
      stats.mint.stated++;
      if (o.mint.id) {
        known(o.mint.id, 'its mint');
        stats.mint.linked++;
        rel.push(['minted_at', o.mint.id, { s: 0, ...(o.mint.by ? { by: o.mint.by } : {}), ...(o.mint.cert ? { cert: o.mint.cert } : {}) }]);
      }
    }
    for (const e of o.placed ?? []) {
      known(e.id, `its edge ${e.p}`);
      if (e.p !== 'depicts') { hasSpot = true; stats.findspot.linked++; }
      rel.push([e.p, e.id, { s: 0, ...(e.p === 'depicts' ? { by: 'title' } : {}), ...(e.cert ? { cert: e.cert } : {}) }]);
    }
    const spotWords = o.spot ? spotText(o.spot) : '';
    if (spotWords) {
      hasSpot = true;
      stats.findspot.stated++;
      this.bump(this.statedSpots, spotWords);
    }

    // Facts, each with the source.
    const facts: Fact[] = [];
    const fact = (k: string, v: string | undefined, max = 1200) => {
      const t = plain(v);
      if (t) facts.push({ k, v: clip(t, max), s: 0 });
    };
    fact('object name', o.name);
    fact('date', when.fact);
    fact('period', o.period);
    fact('dynasty', o.dynasty);
    fact('reign', o.reign);
    fact('culture', o.culture);
    fact('medium', o.medium);
    fact('dimensions', o.dimensions);
    fact('maker', makersOf(o.people));
    fact('classification', o.classification);
    fact('accession number', o.accession);
    fact('credit line', o.creditLine);
    fact('provenance', o.provenance, 2000);
    // The place in the words of the source, whole.
    fact('place, as the holder gives it', spotWords, 600);
    for (const f of [...othersOf(o.people), ...(o.moreFacts ?? [])]) if (tidy(String(f.v))) facts.push({ ...f, s: 0 });

    rel.push(...exampleEdges({ kind, label, names, desc: descFor(told, kindLabel), facts, ...span }, (x) => this.registry.has(x)));

    // Pictures. Each has its own flags: the list may flag or clear one picture of an object.
    const img: string[] = [];
    for (const { im, mid, p, cls, exact } of usable) {
      const mflags = reviewed.media.get(mid)!;
      const hidden = mflags.includes('prophet-depiction');
      const holderName = typeof def.creditName === 'string' ? def.creditName : def.creditName(o);
      // A credit line of two gifts comes in two lines; in a caption it is one line.
      const credit = im.credit ?? [holderName, tidy(o.creditLine ?? '').replace(/\s*\n\s*/g, '; ')].filter(Boolean).join(', ');
      const head = nameHead(o.name);
      // What a person saw in the picture says more than its title: the line of the review is the alternative text.
      const alt = this.review.lineOf(mid, im.sha256)?.shows ?? im.alt ?? (head && !label.toLowerCase().includes(head.toLowerCase()) ? `${cap(head)}: ${label}` : label);
      const x = { ...(hidden ? { base: im.base } : {}), ...(exact?.url ? { licence_url: exact.url } : {}), ...(im.sha256 ? { sha256: im.sha256 } : {}) };
      this.shardOf.set(mid, o.shard ?? def.key);
      this.media.push({
        id: mid, kind: 'image', label: voicedLabel(clip(im.label ?? bare, 88)), desc: clip(alt, 240),
        rel: [['depicts', id, { s: 0 }]],
        ...(exact ? { facts: [{ k: 'licence', v: exact.name, s: 0 }] } : {}),
        // A picture that must not be shown has no `file`: nothing can show it by mistake. Its base is kept so
        // that the check can prove that no file of it is in the packs.
        ...(hidden ? {} : { file: { base: im.base, w: widthsFor(p.ow), ow: p.ow, oh: p.oh, fmt: FORMAT } }),
        ...(Object.keys(x).length ? { x } : {}),
        lic: cls, credit, page: o.url,
        // The record of a hidden picture gives the page of the holder and not the address of the picture file:
        // the museum does not hand out what it does not show.
        src: [{ id: def.source, loc: o.sid, url: hidden ? o.url : im.url ?? o.url, ...(im.at ?? def.at ? { at: im.at ?? def.at } : {}) }],
        prov, ...(mflags.length ? { flags: mflags } : {}),
      });
      stats.pictures.mediaRecords++;
      if (hidden) stats.pictures.flaggedNotShown++;
      else {
        img.push(mid);
        if (mflags.includes('human-remains')) stats.pictures.veiled++;
      }
    }
    // The tool's own media, such as a 3D model. The figure of a prophet is not shown as a shape either.
    if (!flags.includes('prophet-depiction')) for (const make of o.ownMedia ?? []) {
      const m = make(id);
      this.shardOf.set(m.id, o.shard ?? def.key);
      this.media.push(m);
      stats.pictures.mediaRecords++;
      img.push(m.id);
    }
    if (img.length) stats.pictures.objectsWithPicture++;

    const imp = this.chosen.of(id) ?? importanceByRule({ highlight: o.highlight, picture: img.length > 0, spot: hasSpot, minor: o.minor });
    stats.imp[imp] = (stats.imp[imp] ?? 0) + 1;
    stats.kinds[kind] = (stats.kinds[kind] ?? 0) + 1;
    if (kind === 'artefact') stats.noKind++;
    // The words of the source are kept.
    // Who gave the title, and why the page has no picture, for the lines on the page.
    const titled = !tidyTitle(o.title) ? 'named' : tidyTitle(o.title) === bare ? 'holder' : o.apart?.number ? 'numbered' : 'dated';
    const x = { ...(o.x ?? {}), titled, ...(heldBack && !img.length ? { held_back: heldBack } : {}), ...(o.spot && spotWords ? { findspot: { ...o.spot, text: spotWords } } : {}) };
    const desc = descFor(told, kindLabel);
    this.shardOf.set(id, o.shard ?? def.key);
    this.objects.push({
      id, kind, label, ...(names.length ? { names } : {}), ...(desc ? { desc } : {}), ...(o.tie ? { tie: o.tie } : {}),
      ...span, rel, facts,
      ext: { [def.key]: o.sid, ...(q && !twin ? { wikidata: q } : {}) },
      ...(img.length ? { img } : {}),
      ...(Object.keys(x).length ? { x } : {}),
      src, prov, imp, ...(flags.length ? { flags } : {}), ...(aliases.size ? { aliases: [...aliases].sort() } : {}),
    });
    stats.written++;
  }

  /** Writes the shards and the work files, and prints the counts. */
  finish(): Stats {
    const { def, stats } = this;
    // An entry of the list that met no record of this source is a slip of the hand, or a record that a rule now
    // leaves out. A wrong id in `flag` or `drop` would show what must not be shown, so nothing is written.
    const unused = this.review.unused(def.key);
    if (unused.length) {
      throw new Error(`The picture review list names ${unused.length} records that the ${def.key} run did not meet. Correct the list:\n` +
        unused.map((e) => `  ${e.file}: ${e.list} ${e.id}`).join('\n'));
    }
    const twice = sharedEntities(this.objects);
    for (const r of twice) delete r.ext!.wikidata;
    if (twice.length) console.log(`${def.key}: ${twice.length} objects share a Wikidata id with another object of the holder, and none of them keeps it: ${twice.map((r) => r.id).join(', ')}`);
    const lost = this.chosen.unused(def.key);
    if (lost.length) throw new Error(`${IMPORTANCE_FILE} names ${lost.length} objects that the ${def.key} run did not write: ${lost.join(', ')}`);
    // Match notices to the holder's objects after the final identifiers are known.
    const notices = careRowsOf(['object']).filter((row) => this.shardOf.has(row[0]!));
    const objects = withCareById(this.objects, notices);
    for (const key of new Set([def.key, ...this.shardOf.values()])) {
      const mine = (r: Rec) => this.shardOf.get(r.id) === key;
      writeShards('object', key, objects.filter(mine));
      const media = this.media.filter(mine);
      if (media.length) { writeShards('media', key, media); continue; }
      // No pictures: no empty shard is left behind.
      const dir = join(DATA, 'media');
      try {
        for (const f of readdirSync(dir)) if (new RegExp(`^${key}-\\d\\d\\.jsonl$`).test(f)) rmSync(join(dir, f));
      } catch { /* the folder does not exist yet */ }
    }
    const out = join(WORK, 'objects');
    mkdirSync(out, { recursive: true });
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    writeFileSync(join(out, `${def.key}-stats.json`), JSON.stringify({
      ...stats,
      statedFindspots: top(this.statedSpots),
      refusedDates: top(this.refusedDates), periodAgainstDate: top(this.periodConflicts),
      unlinkedReigns: top(this.unlinkedReigns), wikidataDuplicates: this.duplicates,
      flagSamples: this.flagSamples,
    }, null, 1));
    // The report: what was read, what was written, and every reason for leaving a record out with its count.
    const left = Object.values(stats.skipped).reduce((a, n) => a + n, 0);
    console.log(`${def.key}: read ${stats.read}, written ${stats.written}, left out ${left}, pictures ${stats.pictures.mediaRecords} ` +
      `(not usable ${stats.pictures.notUsable}, licence does not allow a copy ${stats.pictures.licenceNoCopy}), ` +
      `mints linked ${stats.mint.linked} of ${stats.mint.stated}, edges to states ${stats.state.edges}, to rulers ${stats.reign.edges}, ` +
      `of no kind ${stats.noKind}, edges to places ${stats.findspot.linked}, flags ${JSON.stringify(stats.flags)}, review list ${JSON.stringify(stats.review)}`);
    if (this.unseen.length) console.log(`${def.key}: ${this.unseen.length} pictures have no line in schema/media-review/ and get no record: ${this.unseen.slice(0, 20).join(', ')}${this.unseen.length > 20 ? ' …' : ''}`);
    for (const [why, n] of Object.entries(stats.skipped).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
      console.log(`  ${n.toLocaleString('en-US').padStart(7)}  left out: ${why}`);
    }
    return stats;
  }
}
