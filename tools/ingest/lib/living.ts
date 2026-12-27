// The guard of people who may be living. The line under a name comes from Wikidata, where anyone can write it. A review of
// such lines in the sister museum found a football player called "Assassin", a man called a torturer on no other source, and
// people whose faith or sexuality was their headline. Some of these lines can put a person in danger. So the museum does not look
// for bad words: it prints only what it knows to be plain.
//
// 1. The line of a person who may be living is printed only when every word in it stands in `words` of schema/living.json. These are the words that a
//    reader has read and found plain: countries, work, offices, sport. Otherwise the line is made from the occupations of the record.
// 2. An occupation or a genre is written only when it stands in `occupations` or `genres`.
// 3. A tie to a movement whose members can be prosecuted or harmed is not written, as a relation (`movements`) or as the words of a
//    fact (`movement_names`). An office of the state that the person held stays.
// 4. A record that says nothing but a charge or a private matter is left out as a whole (schema/wikidata-types.json, `out`).
//
// A person may be living when the record gives no death, and gives a birth in the year `born_from` or later or no birth at all,
// with nothing that speaks of an older time. The records of islam.museum are not touched: that museum writes its lines itself.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { yearsOfDate } from './chronology.ts';
import { ROOT } from './paths.ts';
import type { DateV } from './types.ts';

type Fact = { k: string; v: unknown };
type Person = { id: string; desc?: string; tie?: string; start?: { y?: number }; end?: unknown; facts?: Fact[]; rel?: [string, string, ...unknown[]][]; prov?: { by?: string } };
/** The table of schema/living.json. */
export type Living = { born_from: number; words: string[]; occupations: string[]; public: string[]; genres: string[]; movements: string[]; movement_names: string[]; lines: Record<string, string> };
/** The table in the form that the guard reads. */
export type Guard = { born_from: number; words: Set<string>; occupations: Set<string>; genres: Set<string>; movements: Set<string>; movement_names: Set<string>; lines: Record<string, string> };

/** Prepares a table for the guard. */
export const guardOf = (t: Living): Guard => ({
  born_from: t.born_from, words: new Set(t.words), occupations: new Set(t.occupations), genres: new Set(t.genres),
  movements: new Set(t.movements), movement_names: new Set(t.movement_names), lines: t.lines,
});
/** The table of the museum. */
export const livingFile = (): Living => JSON.parse(readFileSync(join(ROOT, 'schema', 'living.json'), 'utf8')) as Living;
const REAL = guardOf(livingFile());
const { chapters } = JSON.parse(readFileSync(join(ROOT, 'schema', 'periods.json'), 'utf8')) as { chapters: { id: string; end?: number | null }[] };
/** The chapters that were over before anybody who lives now was born. */
const OVER = new Set(chapters.filter((c) => typeof c.end === 'number' && c.end < 1900).map((c) => c.id));

/** Words that speak of a time long ago, in a record without a year of birth. */
const LONG_AGO = /(?<![\p{L}\d])(?:ancient|(?:pre|proto)-?dynastic|dynast\p{L}*|viziers?|w[aā]li|prophet|messiah-like|saint|martyr|anchorite|century|BCE|CE|AD ?\d+|Ottoman|Mamluk|Fatimid|Abbasid|Umayyad|Ayyubid|Alid|Timurid|Ptolem\p{L}*|Seleucid|Achaemenid|Macedon\p{L}*|Neoplatonist|mythology|Muhammad|satrap|kings?|consort|High Priest|Sultan)(?![\p{L}\d])/iu;
const OLD_YEAR = /\b(?:1[0-8]\d\d|[1-9]\d\d)\b/;
const wordsOf = (s: string): string[] => s.toLowerCase().match(/[\p{L}][\p{L}\p{N}_'’-]*/gu) ?? [];

/** `t` is the table of the guard; without it the table of the museum is read. The same holds for the functions below. */
export function mayBeLiving(r: Person, t: Guard = REAL): boolean {
  if (!r.id.startsWith('person/') || r.prov?.by !== 'ingest/wikidata' || r.end) return false;
  const y = r.start?.y;
  if (y !== undefined) return y >= t.born_from;
  const chapters = (r.rel ?? []).filter((x) => x[0] === 'in_period').map((x) => x[1]);
  if (chapters.length && chapters.every((c) => OVER.has(c))) return false;
  const said = [r.desc ?? '', ...(r.facts ?? []).filter((f) => ['occupation', 'title', 'office'].includes(f.k)).map((f) => String(f.v))].join(' ');
  return !LONG_AGO.test(said) && !OLD_YEAR.test(r.desc ?? '');
}

/**
 * True for a person whose picture a reader must judge first (order 11, rule 9: no living private person is shown). It asks more than
 * `mayBeLiving`: a record of any source without a death date, whose birth can be after 1900 or is not known. A sultan of an unknown year counts too,
 * because no date says that he is dead; the line of the reader settles it.
 */
export function livingForPictures(r: { id: string; start?: DateV; end?: unknown }): boolean {
  return r.id.startsWith('person/') && !r.end && (typeof r.start?.y !== 'number' || yearsOfDate(r.start)[1] > 1900);
}

/** True when a reader has read every word of the line and found it plain. */
export const plainLine = (line: string, t: Guard = REAL): boolean => line.length <= 100 && wordsOf(line).every((w) => t.words.has(w));

/**
 * True for a line that says only what the record itself states: its occupations, its offices and its tie. Every one of these values was read
 * by a reader (schema/values.json; an occupation must stand in `occupations` too), or is the label of a place of the museum. What is left of the line
 * without them must be plain, as in rule 1.
 */
export function ownLine(line: string, r: Pick<Person, 'facts' | 'tie'>, t: Guard = REAL): boolean {
  const own = [...(r.facts ?? []).filter((f) => f.k === 'office' || (f.k === 'occupation' && t.occupations.has(String(f.v)))).map((f) => String(f.v)), r.tie ?? ''];
  const known = new Set([...own.flatMap(wordsOf), 'from', 'to', 'in', 'and', 'the', 'until', 'of', 'a', 'seat', 'taken']);
  return wordsOf(line).every((w) => known.has(w) || t.words.has(w));
}

/** "Actor, singer and poet": at most three occupations, in the order of the record. */
export function lineOfWork(occupations: string[]): string | undefined {
  const seen = [...new Set(occupations)].slice(0, 3);
  if (!seen.length) return undefined;
  const text = seen.length === 1 ? seen[0]! : `${seen.slice(0, -1).join(', ')} and ${seen.at(-1)}`;
  return text[0]!.toUpperCase() + text.slice(1);
}

/** The ties of a person who may be living that are not written: the relation or the fact, as words. The data check asks the same. */
export function forbiddenTies(r: Person, t: Guard = REAL): string[] {
  if (!mayBeLiving(r, t)) return [];
  return [...(r.rel ?? []).filter((x) => t.movements.has(x[1])).map((x) => `${x[0]} ${x[1]}`),
    ...(r.facts ?? []).filter((f) => t.movement_names.has(String(f.v))).map((f) => `${f.k}: ${String(f.v)}`)];
}

/** Applies the four rules above to a record, in place. */
export function guardLiving(rec: Record<string, unknown>, t: Guard = REAL): void {
  const r = rec as unknown as Person;
  if (typeof r.id !== 'string' || !mayBeLiving(r, t)) return;
  if (r.facts) r.facts = r.facts.filter((f) => (f.k !== 'occupation' || t.occupations.has(String(f.v))) && (f.k !== 'genre' || t.genres.has(String(f.v))) && !t.movement_names.has(String(f.v)));
  if (r.rel) r.rel = r.rel.filter((x) => !t.movements.has(x[1]));
  if (t.lines[r.id]) { r.desc = t.lines[r.id]; return; }
  if (r.desc !== undefined && !plainLine(r.desc, t) && !ownLine(r.desc, r, t)) {
    const line = lineOfWork((r.facts ?? []).filter((f) => f.k === 'occupation').map((f) => String(f.v)));
    if (line) r.desc = `${line}.`; else delete r.desc;
  }
  if (r.facts && !r.facts.length) delete r.facts;
  if (r.rel && !r.rel.length) delete r.rel;
}
