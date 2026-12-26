// The check `coverage` (targets T3 to T5, decision D77), and the tool that keeps the figures of schema/gaps.json.
//
//   npm run coverage      measures the museum, writes derived/coverage.json, and writes `has` and `floor` again in the
//                         rows `texts` and `chapters` of schema/gaps.json. No person and no agent writes these fields.
//   node tools/check/run.ts coverage   the check by itself; it also prints the words, the citations and the sources of each
//                         text beside the floor of its kind.
//
// The file derived/coverage.json, which the build writes and git does not hold, is what the records say today: a record, an
// account or a picture that changed after the build is found.
//
// A text that exists meets the floor of its kind, or a row says why not. A chapter may stay under its floor of records
// with an account only with a row; without one it is no fault, because the museum is being filled: it is a point of
// the launch check (tools/check/launch.ts), as the shares of target T4 are.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { accountFloor, COVERAGE_FILE, coverageOf, coverageText, TEXT_FLOORS, under, type ChapterGap, type Coverage, type Measure, type TextGap, type TextKind, type TextRow, type WrittenGaps } from '../../site/lib/coverage.ts';
import { load } from '../../site/lib/store.ts';
import { gapsText } from '../ingest/lib/gaps.ts';
import { liveLines } from '../ingest/lib/manifest.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

const FILE = 'schema/gaps.json';
/** A row names this many places, or more, where the writer looked for more. */
export const SEARCHED = 3;
/** The reason has this many words, or more: fewer say that there is no more, and not why. */
export const REASON_WORDS = 12;
type Chapters = { id: string; n: number; deep?: boolean }[];
const same = (a: Partial<Measure> | undefined, b: Measure): boolean => a?.words === b.words && a?.citations === b.citations && a?.sources === b.sources;
const TOOL = 'run `npm run coverage`, which writes it';

/** An address of the web in its one form, or null: the same page with and without its last slash is one place. */
function addressOf(x: string): string | null {
  if (!/^https?:\/\//i.test(x) || /\s/.test(x)) return null;
  try {
    const u = new URL(x);
    return /^[^.]+(?:\.[^.]+)+$/.test(u.hostname) ? `${u.hostname}${u.pathname.replace(/\/+$/, '')}${u.search}` : null;
  } catch { return null; }
}
/** The faults of the reason and of the places that were searched. `known`: a source of the museum, or a name of the manifests. */
function whyFaults(row: { reason?: unknown; searched?: unknown }, known: (place: string) => boolean): string[] {
  const out: string[] = [];
  const reason = typeof row.reason === 'string' ? row.reason.trim() : '';
  const words = reason.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (words < REASON_WORDS || !/[.!?]$/.test(reason)) out.push(`"reason" is a sentence of ${REASON_WORDS} words or more that says why there is no more; it has ${words}`);
  const places = new Set<string>();
  for (const x of Array.isArray(row.searched) ? row.searched as unknown[] : []) {
    const place = typeof x === 'string' ? x.trim() : '';
    const address = addressOf(place);
    if (address === null && !known(place)) out.push(`"searched" names ${JSON.stringify(x)}, which is no source of the museum (source/…), no name of the manifests and no address`);
    else places.add(address ?? place);
  }
  if (places.size < SEARCHED) out.push(`"searched" names ${places.size} place(s) where more was looked for; it names ${SEARCHED} or more`);
  return out;
}

/** What a row may name as searched: the records of the class source, and the harvests with a live line in the manifests (decision D75). */
export function searchable(sources: Iterable<string>, harvests: Iterable<unknown>): (place: string) => boolean {
  const names = new Set(sources);
  for (const x of harvests) if (typeof x === 'string' && x) names.add(x);
  return (place) => names.has(place);
}

/** The faults of the texts and of the rows. Pure, for the test. */
export function coverageProblems(coverage: Pick<Coverage, 'texts' | 'chapters'>, gaps: WrittenGaps, chapters: Chapters, known: (place: string) => boolean): Problem[] {
  const out: Problem[] = [];
  const say = (file: string, message: string) => { out.push({ file, message }); };
  // One reason for two rows is a reason for neither: a row says what is true of its own subject.
  const reasons = new Map<string, string>();
  const ownReason = (at: string, reason: unknown) => {
    const key = String(reason ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
    const other = reasons.get(key);
    if (key && other) say(FILE, `${at}: the reason is that of ${other}, word for word`);
    else reasons.set(key, at);
  };
  const rows = new Map<string, TextGap>();
  for (const r of gaps.texts ?? []) {
    if (rows.has(r.id)) say(FILE, `texts: two rows for ${r.id}`);
    rows.set(r.id, r);
    for (const m of whyFaults(r, known)) say(FILE, `texts, ${r.id}: ${m}`);
    ownReason(`texts, ${r.id}`, r.reason);
  }
  for (const x of coverage.texts) {
    const lacks = under(x.kind, x);
    const row = rows.get(x.id);
    rows.delete(x.id);
    if (lacks.length && !row) say(`content/en/${x.id}.md`, `the text is under the floor of its kind (${x.kind}): ${lacks.join(', ')}. Write more from the sources, or give it a row in "texts" of ${FILE} with the reason`);
    if (!row) continue;
    if (!lacks.length) say(FILE, `texts, ${x.id}: the text meets the floor of its kind now; take the row out`);
    else if (!same(row.has, x)) say(FILE, `texts, ${x.id}: "has" is not what the text has (${x.words} words, ${x.citations} citations, ${x.sources} sources); ${TOOL}`);
  }
  for (const id of rows.keys()) say(FILE, `texts, ${id}: there is no such text`);
  const seen = new Set<string>();
  for (const r of gaps.chapters ?? []) {
    const at = `chapters, ${r.chapter}`;
    if (seen.has(r.chapter)) say(FILE, `${at}: two rows`);
    seen.add(r.chapter);
    if (!chapters.some((c) => c.id === r.chapter)) { say(FILE, `${at}: there is no such chapter`); continue; }
    for (const m of whyFaults(r, known)) say(FILE, `${at}: ${m}`);
    ownReason(at, r.reason);
    const has = coverage.chapters[r.chapter]?.accounts ?? 0;
    const floor = accountFloor(chapters, r.chapter);
    if (has >= floor) say(FILE, `${at}: the chapter has ${has} records with an account and its floor is ${floor}; take the row out`);
    else if (r.has !== has || r.floor !== floor) say(FILE, `${at}: "has" is ${has} and "floor" is ${floor}; ${TOOL}`);
  }
  return out;
}

/** The rows with the figures of today. The reason, the places and every other row stay as they are. */
export function rewritten<T extends WrittenGaps>(gaps: T, coverage: Pick<Coverage, 'texts' | 'chapters'>, chapters: Chapters): T {
  const text = new Map(coverage.texts.map((x) => [x.id, x]));
  return {
    ...gaps,
    ...(gaps.texts ? { texts: gaps.texts.map((r) => { const x = text.get(r.id); return x ? { ...r, has: { words: x.words, citations: x.citations, sources: x.sources } } : r; }) } : {}),
    ...(gaps.chapters ? { chapters: gaps.chapters.map((r): ChapterGap => (chapters.some((c) => c.id === r.chapter)
      ? { ...r, floor: accountFloor(chapters, r.chapter), has: coverage.chapters[r.chapter]?.accounts ?? 0 } : r)) } : {}),
  };
}

/** The measured file against the records of today. `text` is undefined when there is no file. Pure, for the test. */
export function measureProblems(text: string | undefined, now: Coverage): Problem[] {
  const file = `derived/${COVERAGE_FILE}`;
  if (text === undefined) return [{ file, message: 'the file is missing; run `npm run build`' }];
  return text === coverageText(now) ? [] : [{ file, message: 'the file is not the measure of the records of today; run `npm run build`' }];
}

/** The spread of the texts: what each one has beside the floor of its kind, kind by kind, the shortest text first. Pure, for the test. */
export function spreadLines(texts: readonly TextRow[]): string[] {
  const out: string[] = [];
  const of = (m: Measure, floor: Measure): string => (['words', 'citations', 'sources'] as const).map((k) => `${m[k]} ${k}${floor[k] ? ` (floor ${floor[k]})` : ''}`).join(', ');
  for (const [kind, floor] of Object.entries(TEXT_FLOORS) as [TextKind, Measure][]) {
    const mine = texts.filter((x) => x.kind === kind).sort((a, b) => a.words - b.words || (a.id < b.id ? -1 : 1));
    if (!mine.length) continue;
    out.push(`${kind}: ${mine.length} text(s), ${mine[0]!.words} to ${mine.at(-1)!.words} words`);
    for (const x of mine) out.push(`  ${x.id}: ${of(x, floor)}${under(kind, x).length ? '; UNDER THE FLOOR' : ''}`);
  }
  return out;
}

export const coverageCheck: Check = {
  name: 'coverage',
  about: 'derived/coverage.json is the measure of the records of today; every text meets the floor of its kind, or a row of schema/gaps.json says why not, with the figures of the tool (T3 to T5)',
  run(): Problem[] {
    const store = load();
    const coverage = coverageOf(store);
    coverageCheck.note = `${coverage.texts.length} texts measured`;
    coverageCheck.lines = spreadLines(coverage.texts);
    const file = join(ROOT, 'derived', COVERAGE_FILE);
    return [...measureProblems(existsSync(file) ? readFileSync(file, 'utf8') : undefined, coverage), ...coverageProblems(coverage, JSON.parse(readFileSync(join(ROOT, FILE), 'utf8')) as WrittenGaps, store.chapters,
      searchable((store.byClass.get('source') ?? []).map((r) => r.id), [...liveLines([''], ROOT).values()].map((l) => l.source)))];
  },
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const store = load();
  const coverage = coverageOf(store);
  mkdirSync(join(ROOT, 'derived'), { recursive: true });
  writeFileSync(join(ROOT, 'derived', COVERAGE_FILE), coverageText(coverage));
  const before = readFileSync(join(ROOT, FILE), 'utf8');
  const after = gapsText(rewritten(JSON.parse(before) as WrittenGaps, coverage, store.chapters));
  if (after !== before) writeFileSync(join(ROOT, FILE), after);
  console.log(`derived/${COVERAGE_FILE}: ${coverage.texts.length} texts; ${FILE}: ${after === before ? 'the figures are those of today' : 'the figures are written again'}`);
}
