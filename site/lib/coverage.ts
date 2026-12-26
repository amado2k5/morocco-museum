// What the museum has, measured (targets T3 to T5; decision D77). For every class and every chapter: the records, the
// pages, the records with an account and with a picture, the words and the citations; and for every text its kind, its
// words, its citations and its sources. The build writes the result to derived/coverage.json, and the method page
// prints its numbers from the same object. The floors of a text are those of docs/editorial/writing.md, section 3.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { hasThumb } from '../templates/parts.ts';
import { rulersOf } from '../templates/calendar.ts';
import { accountFile, type Lack } from './floor.ts';
import { introsWritten, LIST_DIR } from './intros.ts';
import { wordCount } from './prose.ts';
import { STORY_CLASSES, type R, type Store } from './store.ts';
import { frontOf } from './writings.ts';

export type TextKind = 'chapter' | 'land' | 'unit' | 'door' | 'state' | 'ruler' | 'record' | 'story' | 'list';
export type Measure = { words: number; citations: number; sources: number };
/** The least that a text of each kind has. The number of sources is asked of a chapter alone. */
export const TEXT_FLOORS: Record<TextKind, Measure> = {
  chapter: { words: 1000, citations: 25, sources: 4 },
  land: { words: 500, citations: 10, sources: 0 },
  unit: { words: 250, citations: 5, sources: 0 },
  door: { words: 600, citations: 12, sources: 0 },
  state: { words: 600, citations: 15, sources: 0 },
  ruler: { words: 200, citations: 4, sources: 0 },
  record: { words: 150, citations: 3, sources: 0 },
  story: { words: 800, citations: 15, sources: 0 },
  // The introduction of a hall or of a list of a class (content/en/list/): 60 to 120 words, cited.
  list: { words: 60, citations: 1, sources: 0 },
};
/** A region, a province or a prefecture: the units that each have an account (T4). */
export const UNIT_KINDS = ['region', 'province', 'prefecture'];

/** The chapter with which the floor of T5 rises: "no chapter from the Arab conquest on". */
export const ARAB_CONQUEST = 'period/arab-conquest-great-revolt';
/** The least number of records with an account in a chapter (T5). */
export const ACCOUNT_FLOORS = { deep: 12, antiquity: 25, later: 40 };
export function accountFloor(chapters: { id: string; n: number; deep?: boolean }[], id: string): number {
  const c = chapters.find((x) => x.id === id);
  const turn = chapters.find((x) => x.id === ARAB_CONQUEST);
  if (!c || !turn) throw new Error(`there is no chapter ${c ? ARAB_CONQUEST : id}`);
  return c.deep ? ACCOUNT_FLOORS.deep : c.n < turn.n ? ACCOUNT_FLOORS.antiquity : ACCOUNT_FLOORS.later;
}

/** `below`: the records that are only a row (site/lib/floor.ts). `im`: those of the accounts that are texts of islam.museum. */
export type Row = { records: number; pages: number; below: number; accounts: number; im: number; pictures: number; words: number; citations: number };
/** The row of the records of STORY_CLASSES that belong to no chapter, among the chapters. */
export const NO_CHAPTER = 'none';
export type TextRow = { id: string; kind: TextKind } & Measure;
export type Coverage = { v: 1; about: string; classes: Record<string, Row>; chapters: Record<string, Row>; texts: TextRow[];
  /** The records below the floor: by class and chapter (NO_CHAPTER for none), and by what they lack. */
  below: { classes: Record<string, Record<string, number>>; conditions: Record<Lack, number> } };

// The source, and the place in it; the words in quotation marks after them are a hint for the citation checker.
const CITE = /\{cite:([a-z0-9-]+)([^}"]*)/g;
/**
 * The words, the citations and the different sources of the prose of a text in Markdown. The sentences count: a heading, the
 * text that stands for a picture, an attribute, a tag of HTML and a note of the builder are no words of it. Two markers
 * for one page of one source are one citation.
 */
export function measure(body: string): Measure {
  const text = body.replace(/<!--[\s\S]*?-->/g, ' ');
  const cites = [...text.matchAll(CITE)].map((m) => ({ source: m[1]!, at: m[2]!.trim().replace(/\s+/g, ' ') }));
  const prose = text
    .replace(/^ {0,3}#{1,6}(?: .*)?$/gm, ' ').replace(/^.*\n {0,3}(?:=+|-+) *$/gm, ' ')
    .replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])?/g, ' ').replace(/<[a-z/][^>]*>/gi, ' ')
    .replace(/\{(?!cite:)[^}]*\}/g, ' ').replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1');
  return { words: wordCount(prose), citations: new Set(cites.map((c) => `${c.source}|${c.at}`)).size, sources: new Set(cites.map((c) => c.source)).size };
}
/** What a text lacks for the floor of its kind, in words. An empty list: it meets the floor. */
export function under(kind: TextKind, m: Measure): string[] {
  const floor = TEXT_FLOORS[kind];
  return (['words', 'citations', 'sources'] as const).filter((k) => m[k] < floor[k]).map((k) => `${m[k]} ${k} of ${floor[k]}`);
}

/** The people who ruled Morocco: those of the page of the rulers. */
const rulerSets = new WeakMap<Store, Set<string>>();
export function rulers(store: Store): Set<string> {
  let set = rulerSets.get(store);
  if (!set) { set = new Set(rulersOf(store).reigns.map((x) => x.person)); rulerSets.set(store, set); }
  return set;
}

export function textKind(store: Store, r: Pick<R, 'id' | 'cls' | 'kind'>): TextKind {
  if (r.cls === 'period') return 'chapter';
  if (r.cls === 'land' || r.cls === 'door' || r.cls === 'state' || r.cls === 'story') return r.cls;
  if (r.cls === 'place' && UNIT_KINDS.includes(r.kind)) return 'unit';
  return r.cls === 'person' && rulers(store).has(r.id) ? 'ruler' : 'record';
}

/** The prose that the museum wrote for a record. The cards of a page of perspectives are lists of positions and no prose: they do not count. */
function ownText(r: R): Measure | undefined {
  const file = join(ROOT, accountFile(r));
  if (!existsSync(file)) return undefined;
  return measure(frontOf(readFileSync(file, 'utf8')).body);
}

const known = new WeakMap<Store, Coverage>();
const withAccount = new WeakMap<Store, Set<string>>();

/**
 * The records with an account: a text of the museum, or the text of islam.museum where it has the words that the
 * museum asks of such a text. A shorter one is a line and not an account.
 */
export function accountIds(store: Store): Set<string> {
  coverageOf(store);
  return withAccount.get(store)!;
}

/** `own` gives the text that the museum wrote for a record; a test gives its own. */
export function coverageOf(store: Store, own: (r: R) => Measure | undefined = ownText): Coverage {
  const hit = known.get(store);
  if (hit) return hit;
  const empty = (): Row => ({ records: 0, pages: 0, below: 0, accounts: 0, im: 0, pictures: 0, words: 0, citations: 0 });
  const accounts = new Set<string>();
  const texts: TextRow[] = [];
  const rowOf = new Map<string, TextRow>();
  for (const r of store.byId.values()) {
    if (!store.schema.classes[r.cls]?.page) continue;
    const text = own(r);
    if (text) {
      const row = { id: r.id, kind: textKind(store, r), ...text };
      texts.push(row);
      rowOf.set(r.id, row);
      accounts.add(r.id);
    } else if (typeof r.x?.summary === 'string' && measure(r.x.summary).words >= TEXT_FLOORS[textKind(store, r)].words) accounts.add(r.id);
  }
  for (const x of introsWritten(store)) texts.push({ id: `list/${x.name}`, kind: 'list', ...measure(frontOf(readFileSync(join(ROOT, LIST_DIR, `${x.name}.md`), 'utf8')).body) });
  const add = (row: Row, r: R) => {
    row.records++;
    if (store.schema.classes[r.cls]?.page && !r.below) row.pages++;
    if (r.below) row.below++;
    if (accounts.has(r.id)) { row.accounts++; if (!rowOf.has(r.id)) row.im++; }
    if (hasThumb(store, r)) row.pictures++;
    row.words += rowOf.get(r.id)?.words ?? 0;
    row.citations += rowOf.get(r.id)?.citations ?? 0;
  };
  const classes: Record<string, Row> = {};
  for (const cls of Object.keys(store.schema.classes)) {
    if (cls === 'media') continue;
    const row = classes[cls] = empty();
    for (const r of store.byClass.get(cls) ?? []) add(row, r);
  }
  const chapters: Record<string, Row> = {};
  for (const c of store.chapters) {
    const row = chapters[c.id] = empty();
    for (const r of store.inChapter.get(c.id) ?? []) add(row, r);
  }
  const loose = chapters[NO_CHAPTER] = empty();
  for (const cls of STORY_CLASSES) for (const r of store.byClass.get(cls) ?? []) if (!r.chapter) add(loose, r);
  const below: Coverage['below'] = { classes: {}, conditions: { label: 0, line: 0, tie: 0, more: 0 } };
  for (const cls of Object.keys(classes)) for (const c of [...store.chapters.map((x) => x.id), NO_CHAPTER]) {
    const n = (store.byClass.get(cls) ?? []).filter((r) => r.below && (r.chapter ?? NO_CHAPTER) === c).length;
    if (n) (below.classes[cls] ??= {})[c] = n;
  }
  for (const r of store.byId.values()) for (const l of r.below ?? []) below.conditions[l]++;
  const out: Coverage = {
    v: 1,
    about: 'Written by the build (site/lib/coverage.ts). accounts: records with a text of the museum, or with a text of islam.museum that has the words of such a text; im: the second kind. below: records without a page of their own. words and citations: the texts of the museum alone. A chapter counts the records that belong to it, and not its own text, which stands under texts.',
    classes, chapters, texts: texts.sort((a, b) => (a.id < b.id ? -1 : 1)), below,
  };
  withAccount.set(store, accounts);
  known.set(store, out);
  return out;
}

/** The text of derived/coverage.json. The build and `npm run coverage` write it, and the check `coverage` compares it. */
export const coverageText = (c: Coverage): string => `${JSON.stringify(c, null, 1)}\n`;

/** The groups of T4: who must have an account, which share of them, and who lacks it. */
export type Share = { name: string; share: number; all: string[]; lack: string[] };
export function shares(store: Store): Share[] {
  const has = accountIds(store);
  const beside = new Set((JSON.parse(readFileSync(join(ROOT, 'schema', 'state-neighbours.json'), 'utf8')) as { neighbours: [string, string][] }).neighbours.map((x) => x[0]));
  const ids = (cls: string, keep: (r: R) => boolean = () => true) => (store.byClass.get(cls) ?? []).filter(keep).map((r) => r.id).sort();
  const imp = (n: number) => STORY_CLASSES.flatMap((cls) => ids(cls, (r) => r.imp === n)).sort();
  const group = (name: string, all: string[], share = 1): Share => ({ name, share, all, lack: all.filter((id) => !has.has(id)) });
  return [
    group('chapters', ids('period')), group('lands', ids('land')), group('regions', ids('place', (r) => r.kind === 'region')),
    group('provinces', ids('place', (r) => r.kind === 'province')), group('prefectures', ids('place', (r) => r.kind === 'prefecture')),
    group('doors', ids('door')), group('listed states', ids('state', (r) => !beside.has(r.id))),
    group('rulers of a Moroccan state', [...rulers(store)].sort()),
    group('cornerstone records (importance 1)', imp(1)), group('major records (importance 2)', imp(2), 0.8),
  ];
}
/** True when a group has its share of accounts. An empty group has nothing to lack; the point about an empty class is another one. */
export const reached = (s: Pick<Share, 'share' | 'all' | 'lack'>): boolean => s.all.length - s.lack.length >= s.share * s.all.length;

/** A chapter that stays under its floor for a written reason, and a text that does (schema/gaps.json). `has` is written by `npm run coverage`. */
export type ChapterGap = { chapter: string; floor: number; has: number; reason: string; searched: string[] };
export type TextGap = { id: string; has: Measure; reason: string; searched: string[] };
export type WrittenGaps = { texts?: TextGap[]; chapters?: ChapterGap[] };
let gapRows: WrittenGaps | undefined;
export const writtenGaps = (): WrittenGaps => (gapRows ??= JSON.parse(readFileSync(join(ROOT, 'schema', 'gaps.json'), 'utf8')) as WrittenGaps);
/** True when the page of a chapter says that the open sources carry fewer records for its time. */
export const sparse = (chapter: string, gaps: WrittenGaps = writtenGaps()): boolean => (gaps.chapters ?? []).some((x) => x.chapter === chapter);

export const COVERAGE_FILE = 'coverage.json';
