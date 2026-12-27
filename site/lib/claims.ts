// Every figure that the museum states about itself (target T19; decision D77). A template never prints such a figure
// with a number of its own: it names a key, `claim(store, key)` finds the value in the data of this build and marks the
// element with the key, and the build writes every key that a page used to derived/claims.json. The check `claims`
// (tools/check/claims.ts) compares the marked figures of the pages with that file and with the data.
//
//   n:<name>                        the records of a class, or one of the names of COUNTS below
//   page                            a count of what the page itself lists (`here`, `counts`): the build counted it, and the
//                                   file has the counts of each page under its address, in the order of the page
//   holdings                        the objects and the museums that keep them, in words
//   cites:<source id>               the records that cite a source
//   data:<file>                     the records in a file of the open data
//   data:<file>:<source id>         those of them that name a source
//   begun:<class>:<century>         the records of a class that begin in a century (-3 is the 3rd century BCE), `early` before all
//                                   that have a name, or `none` without a date that names one
//   coverage:<class or chapter>:<field>   a figure of derived/coverage.json
import { ACCOUNT_FLOORS, accountFloor, coverageOf, type Row } from './coverage.ts';
import { knowsCentury } from './calendar.ts';
import { centuryOf } from './dates.ts';
import { esc, h, num, raw, type Raw } from './html.ts';
import { holdingsLine } from './holdings.ts';
import { dataFiles } from './licence.ts';
import type { Store } from './store.ts';
import { t } from './strings.ts';
import { layerLines } from './protection.ts';
import { turnTiles } from './turns.ts';
import { writings } from './writings.ts';

const COUNTS: Record<string, (store: Store) => number> = {
  // The records of the data files: the exhibits are texts and are counted with the texts.
  records: (s) => s.byId.size - (s.byClass.get('story')?.length ?? 0),
  texts: (s) => writings(s).length,
  protected: () => layerLines().length,
  chapters: (s) => s.chapters.length,
  'deep-chapters': (s) => s.chapters.filter((c) => c.deep).length,
  lands: (s) => s.lands.length,
  doors: (s) => s.doors.length,
  'web-pages': (s) => (s.byClass.get('source') ?? []).filter((r) => r.kind === 'web-page').length,
  im: (s) => [...s.byId.values()].filter((r) => r.own === 'im').length,
  below: (s) => [...s.byId.values()].filter((r) => r.below).length,
  'turns-drawn': (s) => s.chapters.filter((c) => turnTiles(s, c.id).drawn).length,
};

const citing = new WeakMap<Store, Map<string, number>>();
/** How many records cite a source. One record counts once, also when it cites the source in several places. */
export function citesOfSource(store: Store, id: string): number {
  let uses = citing.get(store);
  if (!uses) {
    uses = new Map();
    for (const r of store.byId.values()) for (const s of new Set(r.src.map((x) => x.id))) uses.set(s, (uses.get(s) ?? 0) + 1);
    citing.set(store, uses);
  }
  return uses.get(id) ?? 0;
}

/** Before this year a century has no name that people use (site/lib/dates.ts). */
const NAMED_FROM = -3000;
const beginnings = new WeakMap<Store, Map<string, Map<string, number>>>();
/** The records of each class by the century in which they begin: "12", "-3", `early`, or `none`. The exhibits are texts and are left out. */
export function begun(store: Store): Map<string, Map<string, number>> {
  let all = beginnings.get(store);
  if (!all) {
    all = new Map();
    for (const [cls, list] of store.byClass) {
      if (cls === 'story' || !list.length) continue;
      const by = new Map<string, number>();
      for (const r of list) {
        const d = r.start;
        const c = d && d.y < NAMED_FROM ? 'early' : knowsCentury(d) ? String(centuryOf(d.y)) : 'none';
        by.set(c, (by.get(c) ?? 0) + 1);
      }
      all.set(cls, by);
    }
    beginnings.set(store, all);
  }
  return all;
}

/** The figure of a key, as a page prints it. An unknown key stops the build. */
export function claimValue(store: Store, key: string): string {
  const [kind, a = '', b = ''] = key.split(':');
  if (key === 'holdings') return holdingsLine(store);
  if (kind === 'n' && Object.hasOwn(COUNTS, a)) return num(COUNTS[a]!(store));
  if (kind === 'n' && store.schema.classes[a]) return num(store.byClass.get(a)?.length ?? 0);
  if (kind === 'cites' && store.byId.has(a)) return num(citesOfSource(store, a));
  if (kind === 'data') {
    const f = dataFiles(store).find((x) => x.name === a);
    const n = b ? f?.credit.find((c) => c.source.id === b)?.records : f?.ids.size;
    if (n !== undefined) return num(n);
  }
  if (kind === 'coverage') {
    const c = coverageOf(store);
    if (b === 'floor' && c.chapters[a]) return num(accountFloor(store.chapters, a));
    const n = (c.classes[a] ?? c.chapters[a])?.[b as keyof Row];
    if (n !== undefined) return num(n);
  }
  if (kind === 'begun' && store.byClass.has(a)) return num(begun(store).get(a)?.get(b) ?? 0);
  if (kind === 'floor' && Object.hasOwn(ACCOUNT_FLOORS, a)) return num(ACCOUNT_FLOORS[a as keyof typeof ACCOUNT_FLOORS]);
  throw new Error(`there is no figure "${key}" (site/lib/claims.ts)`);
}

const used = new WeakMap<Store, Map<string, string>>();
/** One figure of the museum about itself, marked with its key. */
export function claim(store: Store, key: string): Raw {
  const value = claimValue(store, key);
  let map = used.get(store);
  if (!map) used.set(store, map = new Map());
  map.set(key, value);
  return h`<span data-claim="${key}">${value}</span>`;
}

/** An interface string whose places are figures of the museum: `claims(store, 'home.hall.land', 'n:lands', 'n:place')`. */
export function claims(store: Store, name: string, ...keys: string[]): Raw {
  return raw(esc(t(name)).replace(/\{(\d)\}/g, (_m, i: string) => String(claim(store, keys[Number(i)]!))));
}

/** An interface string whose places are pieces that the caller made, each with its marked figures. */
export function filled(name: string, ...parts: Raw[]): Raw {
  return raw(esc(t(name)).replace(/\{(\d)\}/g, (_m, i: string) => String(parts[Number(i)] ?? '')));
}
/**
 * "4 states and dynasties", "1 event": the marked figure of each class with the word of the class, in the singular for one.
 * A class without a record is not named.
 */
export function classCounts(store: Store, ...classes: string[]): Raw[] {
  return classes.map((cls) => [cls, store.byClass.get(cls)?.length ?? 0] as const).filter(([, n]) => n > 0)
    .map(([cls, n]) => h`${claim(store, `n:${cls}`)} ${n === 1 ? store.schema.classes[cls]!.label : store.schema.classes[cls]!.plural}`);
}

/**
 * The key of a count that belongs to one page: how many records it lists. `here` marks it as counted, and the build, when it
 * writes the page, records the figure under the address of the page and leaves the plain key (`recordCounts`). A mark that
 * was typed is not recorded, and the check finds it.
 */
export const PAGE_COUNT = 'page';
const COUNTED = 'page:counted';
export const here = (n: number): Raw => h`<span data-claim="${COUNTED}">${num(n)}</span>`;
/** The page as it is written, and the counts that `here` marked in it, in order. */
export function recordCounts(html: string): { html: string; counted: string[] } {
  const counted: string[] = [];
  const out = html.replace(new RegExp(`<span data-claim="${COUNTED}">([^<]*)</span>`, 'g'), (_m, n: string) => { counted.push(n); return `<span data-claim="${PAGE_COUNT}">${n}</span>`; });
  return { html: out, counted };
}
/** An interface string whose numbers are counts of what the page lists: `counts('cal.count', list.length)`. */
export function counts(name: string, ...args: (number | string)[]): Raw {
  return raw(esc(t(name)).replace(/\{(\d)\}/g, (_m, i: string) => { const a = args[Number(i)] ?? ''; return typeof a === 'number' ? here(a).s : esc(a); }));
}

export const CLAIMS_FILE = 'claims.json';
/** `values`: the figures of the museum by key. `pages`: the counts of each page's own lists, by the file of the page. */
export type Claims = { v: 1; about: string; values: Record<string, string>; pages: Record<string, string[]> };
/** Every figure that a page of this build used, in the order of the keys. */
export function claimsFile(store: Store, pages: ReadonlyMap<string, string[]> = new Map()): Claims {
  return {
    v: 1, about: 'Written by the build (site/lib/claims.ts): each figure that a page of the museum states about the museum, by its key; and the counts of what each page lists, by its file.',
    values: Object.fromEntries([...(used.get(store) ?? [])].sort((a, b) => (a[0] < b[0] ? -1 : 1))),
    pages: Object.fromEntries([...pages].sort((a, b) => (a[0] < b[0] ? -1 : 1))),
  };
}
