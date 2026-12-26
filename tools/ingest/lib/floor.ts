// The floor of a page (docs/engineering/18-page-types.md, section 2; target T6; decision D72). A record of a class that
// gets pages has a page only when three things hold: it has a name and a line of its own; it has a stated tie to Morocco;
// and it has something to read or to see beyond its name. Below the floor a record is a row on the page of its parent and
// an entry of the search, and no node of the graph.
//
// The floor is worked out from the records and the accounts each time. No tool writes it into the data: an account, a
// picture or one more link lifts a record without a run of the ingest. The build, the search, the graph and the checks
// `floor` and `coverage` all ask here.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';
import { readLinks, LINK_CLASSES, type Link } from './pictures.ts';
import { country } from './country.ts';
import type { Rec } from './types.ts';

/**
 * The classes that the floor holds for. A state is not among them: each is a row that was chosen by hand
 * (schema/states.json), and the plan asks an account of each. The page of a source, a holder, a chapter, a land, a
 * door or a story is not the page of a found record.
 */
export const FLOOR_CLASSES = ['person', 'place', 'object', 'monument', 'event', 'work', 'group', 'topic', 'route'];
/** The three conditions, by the number that they have in the document. */
export type Condition = 'line' | 'tie' | 'matter';
/** What the floor reads of a record. */
export type Low = Pick<Rec, 'id' | 'label'> & Partial<Rec>;
export type FloorInput = {
  /** The text of the museum's own account of a record, or undefined. */
  account?: (id: string) => string | undefined;
};

const clsOf = (id: string): string => id.slice(0, id.indexOf('/'));
/** The text of content/en/<class>/<slug>.md. */
export function accountOf(id: string): string | undefined {
  const f = join(ROOT, 'content', 'en', `${id}.md`);
  return existsSync(f) ? readFileSync(f, 'utf8') : undefined;
}

const LATIN = /^[^\p{L}]*\p{Script=Latin}/u;
/**
 * The label is in English. A tool that has no English name writes `x.labelLang`, the language of the label. The one
 * exception is a monument whose only name in Latin letters is French: that name stands in `names` too, tagged `fr`.
 */
export function hasLabel(r: Low): boolean {
  if (!LATIN.test(r.label ?? '')) return false;
  const lang = r.x?.labelLang;
  if (lang === undefined || lang === 'en') return true;
  return clsOf(r.id) === 'monument' && lang === 'fr' && Boolean(r.names?.some((n) => n.lang === 'fr' && n.t === r.label));
}

/** The source of a line that is the raw text of a source: the description of Wikidata (check `ledes`, target T7). */
const RAW = new Set(['source/wikidata']);
/**
 * The record opens with words that are written, and not with the raw description of a source: its own line; or the clause
 * of its tie, which a rule builds from a statement; or a text of islam.museum, where that museum gave the record no line.
 */
export function hasLine(r: Low, account?: string): boolean {
  const at = typeof r.x?.ds === 'number' ? r.x.ds : undefined;
  if (r.desc && !(at !== undefined && RAW.has(r.src?.[at]?.id ?? ''))) return true;
  return Boolean(r.tie || account || (r.own === 'im' && typeof r.x?.summary === 'string' && r.x.summary));
}

/** A chapter that was worked out from the date alone says when a thing was, and not why it is in the museum. */
const byDate = (e: [string, string, Record<string, unknown>?]): boolean => e[0] === 'in_period' && e[2]?.by === 'date';
/** The record itself states a tie: a clause, a place, a state, a land or a chapter; or, for a subject of the museum's own list, the country. */
export function statesTie(r: Low): boolean {
  if (r.tie) return true;
  if (['place', 'state'].includes(clsOf(r.id))) return true;
  if (clsOf(r.id) === 'topic' && r.facts?.some((f) => f.k === 'country' && f.v === country().name)) return true;
  return (r.rel ?? []).some((e) => ['place', 'state', 'land', 'period'].includes(clsOf(e[1])) && !byDate(e));
}

/** The records that an account links to: `](/class/slug/)`. */
const LINKED = /\]\(\/([a-z]+\/[^)/#?]+)\/?(?:[#?][^)]*)?\)/g;
/** Predicates that sort a record and say nothing to read: the land. A chapter counts when a source or a state gives it. */
const SORTS = new Set(['in_land']);
/** Records of these classes that point to a record add nothing to it here: a story is a text about it, a picture is one. */
const NO_LINK = new Set(['story', 'media']);

/** The inbound links of every record. */
export function inboundOf(records: Iterable<Low>): Map<string, [string, string][]> {
  const into = new Map<string, [string, string][]>();
  for (const r of records) for (const e of r.rel ?? []) {
    if (NO_LINK.has(clsOf(r.id))) continue;
    const l = into.get(e[1]);
    if (l) l.push([e[0], r.id]); else into.set(e[1], [[e[0], r.id]]);
  }
  return into;
}

/** The facts and links of different kinds: each key of a fact, each kind of link in each direction, the date and the position. */
export function kindsOf(r: Low, has: (id: string) => boolean, into: [string, string][] = []): Set<string> {
  const kinds = new Set<string>();
  for (const f of r.facts ?? []) if (f.k !== 'note') kinds.add(`fact ${f.k}`);
  for (const e of r.rel ?? []) if (!SORTS.has(e[0]) && !byDate(e) && has(e[1])) kinds.add(`link ${e[0]}`);
  for (const [name] of into) if (!SORTS.has(name)) kinds.add(`link to it ${name}`);
  if (r.start || r.end) kinds.add('date');
  if (r.geo) kinds.add('position');
  return kinds;
}

/** The conditions that a record does not meet. An empty list: the record has a page. */
export function missing(r: Low, get: (id: string) => Low | undefined, into: [string, string][], account?: string): Condition[] {
  const out: Condition[] = [];
  if (!hasLabel(r) || !hasLine(r, account)) out.push('line');
  const near = [...(r.rel ?? []).filter((e) => !byDate(e)).map((e) => e[1]), ...into.map((e) => e[1]), ...(account ? [...account.matchAll(LINKED)].map((m) => m[1]!) : [])];
  if (!statesTie(r) && !near.some((id) => { const x = get(id); return x !== undefined && clsOf(id) !== 'source' && statesTie(x); })) out.push('tie');
  const text = account ?? (typeof r.x?.summary === 'string' ? r.x.summary : '');
  if (!text && !r.img?.length && !(clsOf(r.id) === 'place' && r.geo) && kindsOf(r, (id) => get(id) !== undefined, into).size < 3) out.push('matter');
  return out;
}

/** The records below the floor, with the conditions that each lacks. */
export function belowFloor(byId: ReadonlyMap<string, Low>, input: FloorInput = {}): Map<string, Condition[]> {
  const account = input.account ?? accountOf;
  const into = inboundOf(byId.values());
  const low = new Map<string, Condition[]>();
  for (const r of byId.values()) {
    if (!FLOOR_CLASSES.includes(clsOf(r.id))) continue;
    const lacks = missing(r, (id) => byId.get(id), into.get(r.id) ?? [], account(r.id));
    if (lacks.length) low.set(r.id, lacks);
  }
  return low;
}

/** The records of data/ with the pictures of the link files, for a tool that does not load the site. */
export function withPictures(records: Iterable<Rec>, links: Link[] = readLinks()): Map<string, Rec> {
  const byId = new Map<string, Rec>();
  for (const r of records) byId.set(r.id, r);
  for (const l of links) {
    const r = byId.get(l.id);
    if (r && LINK_CLASSES.includes(clsOf(r.id)) && l.img.some((m) => byId.has(m))) byId.set(r.id, { ...r, img: [...(r.img ?? []), ...l.img.filter((m) => byId.has(m))] });
  }
  return byId;
}

/** The links that name the parent of a record, the nearest first. */
const PARENT = ['located_in', 'occurred_at', 'founded_in', 'seat_at', 'found_at', 'signed_at', 'part_of', 'house_of', 'had_participant', 'party_to', 'written_by', 'born_in', 'buried_in', 'died_in', 'ruler_of', 'under_state'];
/**
 * The record on whose page a record below the floor is a row: the place, the state or the person that it is tied to, else
 * its chapter. Undefined: the list of its class. A parent has a page itself.
 */
export function parentOf(r: Low, hasPage: (id: string) => boolean): string | undefined {
  for (const name of PARENT) for (const e of r.rel ?? []) if (e[0] === name && ['place', 'state', 'person', 'monument'].includes(clsOf(e[1])) && hasPage(e[1])) return e[1];
  return (r.rel ?? []).find((e) => e[0] === 'in_period' && hasPage(e[1]))?.[1];
}
/** The anchor of the row of a record on the page of its parent. */
export const rowAnchor = (id: string): string => `row-${id.replace('/', '-')}`;
