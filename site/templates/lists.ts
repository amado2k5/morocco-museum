// Lists of records, cut into pages of at most 100 rows, and the A–Z index of a class.
import { h, num, type Raw } from '../lib/html.ts';
import type { Out } from '../lib/out.ts';
import { byName, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { introOf } from '../lib/intros.ts';
import { cards, crumbs, pager, PER_PAGE } from './parts.ts';
import { sourceItems } from './source-items.ts';
import { page } from './shell.ts';

export type ListOpts = {
  /** The address of the first page; later pages are `<base>2/`, `<base>3/`. */
  base: string;
  title: string;
  /** The title of the page in a tab and in a search engine, when the heading alone is also the heading of another page. */
  full?: string;
  intro?: Raw | string;
  items: R[];
  crumbs: [string, string][];
  hall?: string;
  chapter?: string;
  land?: string;
  pic?: boolean;
  /** The record whose list this is: its name is not repeated beside each row. */
  from?: string;
  /** The rows of the records below the floor that have no parent but this list. They stand at the foot of the first page. */
  rows?: Raw | '';
  /** The doubt of the source about a connection, by the id of the row. */
  cert?: Map<string, string>;
  /** True for a list by Arabic name: the Arabic name is the link of each row. */
  ar?: boolean;
  /** The number of rows of a page, when it is not PER_PAGE; and the list of a page, when it is not the common one. */
  per?: number;
  body?: (slice: R[]) => Raw;
  /** Extra content above the list on the first page. */
  top?: Raw;
};

/**
 * What a list page says when the museum has nothing for it yet: one plain sentence. Such a page prints no count
 * (a bare "0" says nothing to a reader), no list and no landmark with nothing in it.
 */
export const emptyList = (): Raw => h`<p class="list-none">${t('door.empty')}</p>`;

/** Writes the pages of one list. Returns the number of pages written. */
export function listPages(store: Store, out: Out, o: ListOpts): number {
  const per = o.per ?? PER_PAGE;
  const pages = Math.max(1, Math.ceil(o.items.length / per));
  const intro = introOf(o.base);
  for (let p = 1; p <= pages; p++) {
    const slice = o.items.slice((p - 1) * per, p * per);
    const url = p === 1 ? o.base : `${o.base}${p}/`;
    const body = h`<div class="list-page">${crumbs(o.crumbs)}
<header class="list-head"><h1>${o.title}</h1>${o.items.length ? h`<p class="list-count">${num(o.items.length)}${pages > 1 ? h` · ${`page ${p} of ${pages}`}` : ''}</p>` : ''}${
      p === 1 && o.intro ? h`<p class="lede">${o.intro}</p>` : ''}</header>
${p === 1 && intro ? intro.text : ''}
${p === 1 && o.top ? o.top : ''}
${slice.length ? o.body ? o.body(slice) : cards(store, slice, { pic: o.pic, ar: o.ar, from: o.from, cert: o.cert }) : emptyList()}
${pager(o.base, p, pages)}${p === 1 ? o.rows ?? '' : ''}${p === 1 && intro ? intro.sources((notes) => sourceItems(store, notes)) : ''}</div>`;
    out.page(url, page(store, {
      url, title: pages > 1 ? `${o.full ?? o.title}, page ${p}` : o.full ?? o.title, hall: o.hall, chapter: o.chapter, land: o.land,
      desc: typeof o.intro === 'string' ? o.intro : undefined, layout: 'p-list',
    }, body));
  }
  return pages;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

function letterOf(r: R): string {
  const c = r.sort.charAt(0);
  if (c >= 'a' && c <= 'z') return c;
  return '0-9';
}

/** The records of a list by the first letter of their names, and the row of the letters. */
export function byLetter(o: Pick<ListOpts, 'base' | 'items'>): { letters: string[]; groups: Map<string, R[]>; nav: Raw | '' } {
  const groups = new Map<string, R[]>();
  for (const r of o.items) {
    const l = letterOf(r);
    const g = groups.get(l);
    if (g) g.push(r); else groups.set(l, [r]);
  }
  const letters = [...LETTERS, '0-9'].filter((l) => groups.has(l));
  // A list with no record has no letter: the page then prints no landmark of letters, and says that the list is empty.
  const nav: Raw | '' = letters.length ? h`<nav class="az" aria-label="By first letter"><ul>${letters.map((l) =>
    h`<li><a href="${o.base}${l}/">${l.toUpperCase()}<span class="count"> ${num(groups.get(l)!.length)}</span></a></li>`)}</ul></nav>` : '';
  return { letters, groups, nav };
}

/** One list for each first letter. Returns the number of pages. */
export function letterPages(store: Store, out: Out, o: ListOpts): number {
  const { letters, groups, nav } = byLetter(o);
  let pages = 0;
  for (const l of letters) {
    pages += listPages(store, out, {
      ...o, base: `${o.base}${l}/`, title: `${o.title}: ${l.toUpperCase()}`, full: undefined, intro: undefined, rows: undefined, top: nav || undefined,
      items: groups.get(l)!.slice().sort(byName), crumbs: [...o.crumbs, [o.base, o.title]],
    });
  }
  return pages;
}

/**
 * The A–Z index of a list: a first page with the letters and the most important records, then one list per
 * letter. This is how a visitor without JavaScript finds a record by name.
 */
export function azIndex(store: Store, out: Out, o: ListOpts & { featured?: R[] }): number {
  const { nav } = byLetter(o);
  const intro = introOf(o.base);
  const featured = o.featured ?? o.items.filter((r) => r.imp === 1).slice(0, PER_PAGE);
  const body = h`<div class="list-page">${crumbs(o.crumbs)}
<header class="list-head"><h1>${o.title}</h1>${o.items.length ? h`<p class="list-count">${num(o.items.length)}</p>` : ''}${o.intro ? h`<p class="lede">${o.intro}</p>` : ''}</header>
${intro?.text ?? ''}${o.top ?? ''}
${nav || emptyList()}
${featured.length ? h`<h2>Start here</h2>${cards(store, featured, { pic: o.pic })}` : ''}${o.rows ?? ''}${intro ? intro.sources((notes) => sourceItems(store, notes)) : ''}</div>`;
  out.page(o.base, page(store, { url: o.base, title: o.full ?? o.title, hall: o.hall, chapter: o.chapter, land: o.land,
    desc: typeof o.intro === 'string' ? o.intro : undefined, layout: 'p-list' }, body));
  return 1 + letterPages(store, out, o);
}
