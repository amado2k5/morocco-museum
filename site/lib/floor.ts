// The floor of a page (target T6; decisions D72 and D77). One function says
// whether a record has a page. The generator asks it (store.ts gives each record without a page the address of its
// parent), and so do the graph, the coverage and the check `floor`: nobody decides it a second time.
//
// A record of a class that gets pages has a page only when all three hold:
//   1. label: a label in English; and
//      line:  a line of its own, which is not the raw description of a source. The clause of its tie, an account and a
//             text of islam.museum count as the line (decision D72);
//   2. tie:   a stated tie to Morocco: a place, a state or a chapter, or a link to a record that has one;
//   3. more:  an account, or a picture, or three or more sourced facts or links of different kinds, or, for a
//             place, a position.
// One exception: the only Latin name of many monuments is French ("Borj de l'Étoile"). Such a name, tagged `fr` in
// the names of the record, passes for the label of a monument.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { country } from '../../tools/ingest/lib/country.ts';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { CLASS_INDEX } from './class-index.ts';
import type { R, Store } from './store.ts';

/**
 * The classes that stand outside the floor. The museum itself defines the chapters, the lands and the doors, and it
 * writes the stories. A source has a page because every citation leads to it: without the page nobody could check
 * the citation. Target T6 names neither. A state is a row that was chosen by hand (schema/states.json), and the plan asks
 * an account of each (decision D72, item 4).
 */
export const ALWAYS = ['period', 'land', 'door', 'story', 'source', 'state'];
export type Lack = 'label' | 'line' | 'tie' | 'more';
/** How many different kinds of facts and links stand for an account or a picture. */
export const KINDS = 3;

type Look = Pick<Store, 'byId'>;
/** The path of the account of a record, whether it is written or not. */
export const accountFile = (r: Pick<R, 'id'>): string => `content/en/${r.id}.md`;
const written = (r: Pick<R, 'id'>): boolean => existsSync(join(ROOT, accountFile(r)));

/** Classes whose label is made of words, and not only of a proper name: a title in another language is no English label. */
const TITLED = ['monument', 'object', 'event', 'work', 'topic', 'group', 'route', 'state'];
/**
 * The label: Latin letters, and for a thing with a title not a title that the record gives in another language
 * only. The name of a place or a person ("Casablanca") is the same word in English and in French.
 */
export function hasEnglishLabel(r: Pick<R, 'cls' | 'label' | 'names' | 'x'>): boolean {
  // A tool that found no English name writes the language of the label (`x.labelLang`).
  const said = r.x?.labelLang;
  if (said !== undefined && said !== 'en' && !(r.cls === 'monument' && said === 'fr' && (r.names ?? []).some((n) => n.lang === 'fr' && n.t === r.label))) return false;
  if (!/\p{Script=Latin}/u.test(r.label) || /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(r.label)) return false;
  if (!TITLED.includes(r.cls)) return true;
  const tags = (r.names ?? []).filter((n) => n.t === r.label).map((n) => n.lang);
  // The Latin form of a name in another script is how English writes the name.
  if (!tags.length || tags.some((x) => x === 'en' || x.startsWith('en-') || x === 'mul' || /-Latn$/i.test(x))) return true;
  if ((r.names ?? []).some((n) => n.tr === r.label)) return true;
  return r.cls === 'monument' && tags.includes('fr');
}

/**
 * The record opens with words that are written: a line of its own, which is not copied from a source (the line of a record of
 * islam.museum is a line that a museum wrote); or, where it has none, the clause of its tie, an account, or a text of
 * islam.museum. A raw description is a fault whatever stands beside it.
 */
export function hasLine(r: Pick<R, 'id' | 'desc' | 'x' | 'src' | 'tie' | 'own'>, has: (r: R) => boolean = written): boolean {
  if (r.desc?.trim()) {
    const from = typeof r.x?.ds === 'number' ? r.src[r.x.ds]?.id : undefined;
    return from === undefined || from === 'source/islam-museum' || from === 'source/morocco-museum';
  }
  return Boolean(r.tie?.trim()) || has(r as R) || (r.own === 'im' && typeof r.x?.summary === 'string' && r.x.summary.trim() !== '');
}

/**
 * The tie that the record states itself: the line of the tie, or an edge to a place, a state, a land or a chapter of
 * the museum. A chapter that the museum only worked out from a year (`by: "date"`) is no tie: every thing of the
 * world has a year. A subject is chosen by hand (schema/topics.json), so for it the country is a tie, with its source (decision D72).
 */
function ownTie(store: Look, r: R): boolean {
  if (r.cls === 'topic' && r.facts?.some((f) => f.k === 'country' && f.v === country().name && typeof f.s === 'number' && Boolean(r.src[f.s]))) return true;
  if (r.cls === 'place' || r.cls === 'state' || (typeof r.tie === 'string' && r.tie.trim())) return true;
  return (r.rel ?? []).some((e) => {
    const x = store.byId.get(e[1]);
    if (!x) return false;
    return x.cls === 'place' || x.cls === 'state' || x.cls === 'land' || (x.cls === 'period' && e[2]?.by !== 'date');
  });
}
export function hasTie(store: Look, r: R): boolean {
  if (ownTie(store, r)) return true;
  for (const id of [...(r.rel ?? []).map((e) => e[1]), ...(r.inb ?? []).map((e) => e[1])]) {
    const x = store.byId.get(id);
    if (x && !['media', 'source', 'period'].includes(x.cls) && ownTie(store, x)) return true;
  }
  return false;
}

/**
 * A chapter that a tool gave by a rule (`by`): from a date, a founder, a state or the name. It says nothing that the
 * record does not say already. `by: "source"` is no rule: a source names the chapter. A land only sorts a record.
 */
const ruled = (name: string, q?: Record<string, unknown>): boolean => name === 'in_land' || (name === 'in_period' && q?.by !== undefined && q.by !== 'source');

/**
 * The different kinds of sourced facts and links of a record, for the third condition. A fact or a link that names no
 * source does not count. A tie counts once, whichever of the two records states it. The source of a tie that comes in is
 * one of the other record.
 */
export function kindsOf(store: Look, r: R): Set<string> {
  const kinds = new Set<string>();
  const named = (x: Pick<R, 'src'> | undefined, s: unknown) => typeof s === 'number' && Boolean(x?.src[s]);
  const sourced = (s: unknown) => named(r, s);
  // A date has no place for its source in most records. It counts when one statement with a source gives it: the date itself,
  // the only source of the record, or the chapter that a tool worked out from the date of a source (`by: "date"`, with `s`).
  // Where the chapter rests on the museum's own cut of the story, no source of the date is named.
  const given = (r.rel ?? []).some((e) => e[0] === 'in_period' && e[2]?.by === 'date' && sourced(e[2]?.s) && r.src[e[2]!.s as number]!.id !== 'source/morocco-museum');
  const dated = (d: R['start']) => Boolean(d) && (d!.s === undefined ? r.src.length === 1 || given : sourced(d!.s));
  if (dated(r.start) || dated(r.end)) kinds.add('date');
  for (const f of r.facts ?? []) if (f.k !== 'note' && sourced(f.s)) kinds.add(`fact:${f.k}`);
  for (const e of r.rel ?? []) if (!ruled(e[0], e[2]) && sourced(e[2]?.s)) kinds.add(`link:${e[0]}`);
  for (const e of r.inb ?? []) if (!ruled(e[0], e[2]) && named(store.byId.get(e[1]), e[2]?.s)) kinds.add(`link:${e[0]}`);
  return kinds;
}

/** Something to read or to see beyond the name. `has` says whether the account of a record is written; a test gives its own. */
export function hasMore(store: Look, r: R, has: (r: R) => boolean = written): boolean {
  if (r.cls === 'place' && r.geo) return true;
  // A road is read along its way: two places with a record on it, each named by a source (work order 14, rule 17). Nothing else makes a page of it.
  if (r.cls === 'route') return new Set((r.rel ?? []).filter((e) => e[0] === 'passes' && typeof e[2]?.s === 'number' && r.src[e[2]!.s as number] && store.byId.has(e[1])).map((e) => e[1])).size >= 2;
  if (has(r) || (typeof r.x?.summary === 'string' && r.x.summary.trim() !== '' && r.x.summary !== r.desc)) return true;
  if (!r.flags?.includes('no-depiction') && (r.img ?? []).some((id) => { const m = store.byId.get(id); return Boolean(m?.file) && !m!.flags?.includes('prophet-depiction'); })) return true;
  return kindsOf(store, r).size >= KINDS;
}

/** What a record lacks for a page of its own. An empty list: it has a page. */
export function lacks(store: Look, r: R, has?: (r: R) => boolean): Lack[] {
  if (ALWAYS.includes(r.cls)) return [];
  const out: Lack[] = [];
  if (!hasEnglishLabel(r)) out.push('label');
  if (!hasLine(r, has)) out.push('line');
  if (!hasTie(store, r)) out.push('tie');
  if (!hasMore(store, r, has)) out.push('more');
  return out;
}

/** The classes of a parent; without one of them it is the chapter (decision D72, item 5). */
const PARENTS = ['place', 'state', 'person', 'monument'];
/** The edges that say where a record belongs, the most telling first. Any other edge comes after them. */
const BELONGS = ['located_in', 'occurred_at', 'founded_in', 'seat_at', 'held_by', 'found_at', 'signed_at', 'part_of', 'house_of', 'had_participant', 'party_to', 'member_of', 'written_by', 'made_in', 'born_in', 'buried_in', 'died_in', 'ruler_of', 'under_state'];
/**
 * The record on whose page a record without a page stands as a row: the first record that it points to that
 * is a place, a state, a person or a monument with a page, else its chapter. Undefined: the row is in the list of the class alone.
 */
export function parentOf(store: Look, r: R, predicates: Record<string, unknown>): R | undefined {
  const holder = r.within?.length ? store.byId.get(r.within[r.within.length - 1]!) : undefined;
  if (holder && !holder.below) return holder;
  const at = (p: string) => { const i = BELONGS.indexOf(p); return i < 0 ? BELONGS.length : i; };
  for (const e of [...(r.rel ?? [])].sort((a, b) => at(a[0]) - at(b[0]))) {
    const x = store.byId.get(e[1]);
    if (x && x !== r && !x.below && predicates[e[0]] && PARENTS.includes(x.cls)) return x;
  }
  const chapter = (r.rel ?? []).find((e) => e[0] === 'in_period' && store.byId.get(e[1])?.cls === 'period');
  return chapter && store.byId.get(chapter[1]);
}
/** The anchor of the row of a record on the page of its parent (`rowsSection`, site/templates/parts.ts). */
export const rowAnchor = (id: string): string => `row-${id.replace('/', '-')}`;

/**
 * Applies the floor to a whole store: a record below it gets `below`, with what it lacks, and its address becomes
 * the address of its parent's page, or of the list of its class. So every way to the record leads to its row.
 */
export function applyFloor(store: Pick<Store, 'byId' | 'schema'>, has?: (r: R) => boolean): void {
  const low: R[] = [];
  for (const r of store.byId.values()) {
    if (!store.schema.classes[r.cls]?.page) continue;
    const l = lacks(store, r, has);
    if (l.length) { r.below = l; low.push(r); }
  }
  for (const r of low) {
    const parent = parentOf(store, r, store.schema.predicates);
    if (parent) r.parent = parent.id;
    r.url = parent?.url ?? CLASS_INDEX[r.cls] ?? '/';
  }
}

/** The step to the earlier and the later record passes over a record without a page, to the next one that has a page. */
export function stepOver(byId: ReadonlyMap<string, Pick<R, 'below' | 'nb'>>): void {
  for (const r of byId.values()) {
    if (!r.nb) continue;
    for (const way of ['e', 'l'] as const) {
      const passed = new Set<string>();
      let id = r.nb[way];
      while (id !== undefined && byId.get(id)?.below && !passed.has(id)) { passed.add(id); id = byId.get(id)!.nb?.[way]; }
      if (id === undefined || byId.get(id)?.below) delete r.nb[way]; else r.nb[way] = id;
    }
  }
}
