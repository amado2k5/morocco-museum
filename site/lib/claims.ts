// Every figure that the museum states about itself (target T19; decision D77). A template never prints such a figure
// with a number of its own: it names a key, `claim(store, key)` finds the value in the data of this build and marks the
// element with the key, and the build writes every key that a page used to derived/claims.json. The check `claims`
// (tools/check/claims.ts) compares the marked figures of the pages with that file and with the data.
//
//   n:<name>                        the records of a class, or one of the names of COUNTS below
//   page                            a count of what the page itself lists (`here`, `counts`): the build counted it
//   holdings                        the objects and the museums that keep them, in words
//   cites:<source id>               the records that cite a source
//   data:<file>                     the records in a file of the open data
//   data:<file>:<source id>         those of them that name a source
//   coverage:<class or chapter>:<field>   a figure of derived/coverage.json
import { ACCOUNT_FLOORS, accountFloor, coverageOf, type Row } from './coverage.ts';
import { esc, h, num, raw, type Raw } from './html.ts';
import { holdingsLine } from './holdings.ts';
import { dataFiles } from './licence.ts';
import type { Store } from './store.ts';
import { t } from './strings.ts';
import { turnTiles } from './turns.ts';
import { writings } from './writings.ts';

const COUNTS: Record<string, (store: Store) => number> = {
  // The records of the data files: the exhibits are texts and are counted with the texts.
  records: (s) => s.byId.size - (s.byClass.get('story')?.length ?? 0),
  texts: (s) => writings(s).length,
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

/** The key of a count that belongs to one page: how many records it lists. The build counted it, and no file repeats it. */
export const PAGE_COUNT = 'page';
export const here = (n: number): Raw => h`<span data-claim="${PAGE_COUNT}">${num(n)}</span>`;
/** An interface string whose numbers are counts of what the page lists: `counts('cal.count', list.length)`. */
export function counts(name: string, ...args: (number | string)[]): Raw {
  return raw(esc(t(name)).replace(/\{(\d)\}/g, (_m, i: string) => { const a = args[Number(i)] ?? ''; return typeof a === 'number' ? here(a).s : esc(a); }));
}

export const CLAIMS_FILE = 'claims.json';
export type Claims = { v: 1; about: string; values: Record<string, string> };
/** Every figure that a page of this build used, in the order of the keys. */
export function claimsFile(store: Store): Claims {
  return {
    v: 1, about: 'Written by the build (site/lib/claims.ts): each figure that a page of the museum states about the museum, by its key.',
    values: Object.fromEntries([...(used.get(store) ?? [])].sort((a, b) => (a[0] < b[0] ? -1 : 1))),
  };
}
