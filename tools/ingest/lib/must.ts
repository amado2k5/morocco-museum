// The rules of the lists of what the museum must not miss (tools/ingest/must.ts, decision D72).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { belongFile } from './belong.ts';
import { ROOT } from './paths.ts';
import { ids, type WdEntity } from './wd.ts';
/** The one writer of schema/gaps.json, which keeps the rows `texts` and `chapters` too. tools/ingest/must.ts takes it from here. */
export { gapsText } from './gaps.ts';

/** The seven lists of index/must-not-miss/, in the order in which an item of two lists is counted. */
export const LISTS = ['states-and-dynasties', 'rulers-by-state', 'people-top-1500', 'places-top-1000', 'buildings-and-sites-top-800', 'events-top-800', 'works-top-500'];
export type Item = { id: string; en?: string; kind?: string[] };
/** `due`: the Wikidata id, the name, the list, and the property that ties the item to Morocco, or "record". */
export type Must = { about: string; due: string[][] };

/** The id, the name and the kind of each item of a list. The list of the rulers is a table by state. */
export function itemsOf(list: unknown): Item[] {
  const rows = Array.isArray(list) ? list : Object.values(list as Record<string, { rulers: unknown[] }>).flatMap((s) => s.rulers);
  return (rows as { id: string; en?: string; kind?: string[]; occupation?: string[]; position_id?: string }[]).map((r) => {
    const kind = r.kind ?? r.occupation ?? (r.position_id ? [r.position_id] : undefined);
    return { id: r.id, ...(r.en ? { en: r.en } : {}), ...(kind?.length ? { kind } : {}) };
  });
}

/** A statement of these properties names a place, a state or a person that the museum has: the item has a tie. */
const NAMES = ['P19', 'P20', 'P119', 'P551', 'P937', 'P276', 'P131', 'P159', 'P740', 'P840', 'P710', 'P361', 'P50', 'P921', 'P27', 'P17', 'P495', 'P1001', 'P112', 'P84', 'P88'];
/** A statement of these names the country itself. For an event and a work the country alone is no tie: many of them only pass by. */
const COUNTRY = ['P17', 'P27', 'P495'];
const NEEDS_MORE = new Set(['events-top-800', 'works-top-500']);

const BY_LINKS = 'The list was made by links between pages, not by subject.';
const WHY = {
  none: BY_LINKS,
  country: 'The source names the country alone, and for an event or a work that is no tie (decision D72).',
  kind: 'The rules leave this kind of thing out (schema/wikidata-types.json).',
  absent: 'The list was made by links between pages, not by subject; the stored Wikidata has no entity of it, so no tie can be read.',
};
/** The reasons that this tool writes: a row of schema/gaps.json with one of them is its own, and it writes it new each time. */
export const OWN_REASONS: string[] = Object.values(WHY);

/** Whether an item without a record is due. `recordOf` gives the record of a Wikidata id, `cls` what `classify` says of the entity. */
export function verdictOf(e: Pick<WdEntity, 'c' | 'q'> | undefined, list: string, recordOf: (q: string) => string | undefined, cls: { cls: string } | 'skip' | null, home: Set<string> = new Set(belongFile().country.map((r) => r[0]!))): { due: string } | { why: string } {
  if (!e) return { why: WHY.absent };
  const at = NAMES.find((p) => ids(e as WdEntity, p).some((q) => !home.has(q) && recordOf(q)));
  const land = COUNTRY.find((p) => ids(e as WdEntity, p).some((q) => home.has(q)));
  if (!at && !land) return { why: WHY.none };
  if (cls === 'skip') return { why: WHY.kind };
  if (at) return { due: at };
  // Citizenship is no tie of a person (work order 04, rule 2). Whom a second text ties to the country has a record, and never comes here.
  if (list === 'people-top-1500' && cls?.cls === 'person') return { why: WHY.none };
  const thing = NEEDS_MORE.has(list) || (cls !== null && (cls.cls === 'event' || cls.cls === 'work'));
  return thing ? { why: WHY.country } : { due: land! };
}

/** What the tool finds of one item: the property that ties it (or "record"), or why it is not due. */
export type Verdict = { due: string } | { why: string };
/**
 * The due items, the items that need a row of the tool in schema/gaps.json, and the tied items that a row by hand keeps out.
 * A row by hand takes no item off the list (`before`): it can say something else, that the atlas cannot draw a river yet. It
 * also brings none in: a person who wrote why there is no record, before the item was ever on the list, has settled it.
 */
export function sortItems<T extends { id: string }>(items: Iterable<T>, before: ReadonlySet<string>, byHand: ReadonlySet<string>, judge: (x: T) => Verdict): { due: [T, string][]; left: [T, string][]; settled: [T, string][] } {
  const due: [T, string][] = [], left: [T, string][] = [], settled: [T, string][] = [];
  for (const x of items) {
    const v = judge(x);
    if ('due' in v) (v.due === 'record' || before.has(x.id) || !byHand.has(x.id) ? due : settled).push([x, v.due]);
    else if (!byHand.has(x.id)) left.push([x, v.why]);
  }
  return { due, left, settled };
}
/** The rows of the list of before that a run would lose: no longer due, no record, and no row in schema/gaps.json. */
export const lostItems = (before: string[][], due: string[][], gapRows: string[][], recordOf: (q: string) => string | undefined): string[][] => {
  const kept = new Set([...due, ...gapRows].map((r) => r[0]!));
  return before.filter((r) => !kept.has(r[0]!) && !recordOf(r[0]!));
};

export const mustFile = (): Must => JSON.parse(readFileSync(join(ROOT, 'schema', 'must.json'), 'utf8'));
/** The due items that have no record yet. */
export const openItems = (must: Pick<Must, 'due'>, recordOf: (q: string) => string | undefined): string[][] => must.due.filter((r) => !recordOf(r[0]!));

const rows = (list: string[][]): string => list.map((r) => `    ${JSON.stringify(r).replace(/","/g, '", "')}`).join(',\n');
const listOf = (name: string, list: string[][]): string => (list.length ? `  "${name}": [\n${rows(list)}\n  ]` : `  "${name}": []`);
/** The file of the due items, one row to a line. */
export const mustText = Object.assign((m: Must): string => `{\n  "about": ${JSON.stringify(m.about)},\n${listOf('due', m.due)}\n}\n`, {
  about: "What the museum must not miss (target T1 of docs/engineering/plan.md). Written by tools/ingest/must.ts from the seven lists of index/must-not-miss/, never by hand. 'due' are the items with a tie to Morocco by the rules: the Wikidata id, the name in the stored Wikidata, the list, and the property that gives the tie ('record' when the museum has a record already). A due item without a record is an open point of the launch check. The other items have a line with their reason in schema/gaps.json.",
});
