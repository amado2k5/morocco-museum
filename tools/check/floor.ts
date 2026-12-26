// The check `floor` (target T6, decision D77). The rule itself is one function, site/lib/floor.ts, and the generator
// asks the same function. This check reads the built site and holds the two sides of the rule:
//
//   1. a record below the floor has no page, and a record at or above it has one;
//   2. a record below the floor is not lost: it is a row of its parent's page (or of the full list that this page
//      leads to; without a parent, of the list of its class), an entry of the search, and a line of the open data.
//      Its row has an anchor of its own, its old address leads to the page of its parent, and the graph has no node of it;
//   3. no page links to a record below the floor: neither to its own address, which redirects, nor with its name to the
//      page of its parent. Its name stands without a link.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { lacks, rowAnchor, type Lack } from '../../site/lib/floor.ts';
import { load, type R } from '../../site/lib/store.ts';
import { projectData } from '../graph/project.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/** What the check asks the built site. A test gives a small one of its own. */
export interface Built {
  /** True when the build made the page of this address ("/person/x/"). */
  page: (url: string) => boolean;
  /** The ids of the rows without a link on the page of an address and on the lists under it. */
  rows: (url: string) => Set<string>;
  /** "address|label" of every entry of the search. */
  search: Set<string>;
  /** The ids of the open data. */
  data: Set<string>;
  /** True when the page of an address itself (not a list under it) has an element with this id. */
  anchored: (url: string, id: string) => boolean;
  /** Where each address that has no page leads (`_meta/redirects.json`). */
  moved: Record<string, string>;
  /** The nodes of the graph. */
  nodes: Set<string>;
}
export type Low = Pick<R, 'id' | 'cls' | 'label' | 'url'> & { lack: Lack[] };

const WORDS: Record<Lack, string> = { label: 'no English label', line: 'no line of its own, or one that is the raw description of a source', tie: 'no stated tie to Morocco', more: 'nothing to read or to see beyond its name' };

/** The problems. `high` are the ids at or above the floor, `low` the records below it. Pure, for the test. */
export function floorProblems(high: Iterable<string>, low: Low[], built: Built): { file: string; message: string }[] {
  const out: { file: string; message: string }[] = [];
  for (const id of high) if (!built.page(`/${id}/`)) out.push({ file: `dist/${id}/`, message: 'the record is at or above the floor and has no page' });
  for (const r of low) {
    const say = (message: string) => out.push({ file: `dist/${r.id}/`, message: `${message} (below the floor: ${r.lack.map((l) => WORDS[l]).join('; ')})` });
    if (built.page(`/${r.id}/`)) say('the record is below the floor and has a page');
    if (!built.rows(r.url).has(r.id)) say(`the record is no row of ${r.url}, the page of its parent`);
    if (!built.anchored(r.url, rowAnchor(r.id))) say(`${r.url} has no element with the id "${rowAnchor(r.id)}"`);
    if (built.moved[`/${r.id}/`] !== r.url) say(`the address /${r.id}/ does not lead to ${r.url}`);
    if (built.nodes.has(r.id)) say('the record is a node of the graph');
    // Very many objects of one name share one entry, which leads to the list of all of them.
    if (!built.search.has(`/${r.id}/|${r.label}`) && !built.search.has(`named|${r.label}`)) say('the record is no entry of the search');
    if (!built.data.has(r.id)) say('the record is no line of the open data');
  }
  return out;
}

/** The words of a piece of HTML, for the comparison with a name. */
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/**
 * The links of one page that lead a reader to a record without a page. `moved`: the addresses that redirect. `low`: the
 * records below the floor, by the address that their name would lead to. Pure, for the test.
 */
export function lowLinks(file: string, html: string, moved: Record<string, string>, low: Map<string, Pick<Low, 'id' | 'label'>[]>): { file: string; message: string }[] {
  const out = new Map<string, { file: string; message: string }>();
  for (const m of html.matchAll(/<a\b[^>]*?\shref="([^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = m[1]!;
    if (Object.hasOwn(moved, href)) out.set(href, { file, message: `a link leads to ${href}, which has no page and redirects to ${moved[href]}` });
    const here = low.get(href);
    if (!here) continue;
    const said = words(m[2]!);
    for (const r of here) if (said === r.label || said.endsWith(` ${r.label}`)) out.set(r.id, { file, message: `the name of ${r.id}, which is below the floor, is a link to ${href}; print it with \`link\` or \`anchor\` (site/templates/parts.ts)` });
  }
  return [...out.values()];
}

/** "monument 5, person 5": how many records stand below the floor in each class. */
export function countLow(low: Pick<Low, 'cls'>[]): string {
  const by = new Map<string, number>();
  for (const r of low) by.set(r.cls, (by.get(r.cls) ?? 0) + 1);
  return [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, n]) => `${k} ${n}`).join(', ') || 'none';
}

function files(dir: string, ending: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith(ending)).sort().map((f) => join(dir, f));
}

/** The built site in a folder. The search and the open data are read only when a record stands below the floor. */
export function builtSite(dist: string, some: boolean, moved: Record<string, string> = {}, nodes: Set<string> = new Set()): Built {
  const rows = new Map<string, Set<string>>();
  const search = new Set<string>();
  const data = new Set<string>();
  if (some) {
    for (const f of files(join(dist, 'search'), '.json')) {
      if (f.includes(`${join('search', 'text')}`)) continue;
      const { r } = JSON.parse(readFileSync(f, 'utf8')) as { r?: unknown };
      if (Array.isArray(r)) for (const e of r) if (Array.isArray(e)) search.add(`${String(e[0]).startsWith('/collection/named/') ? 'named' : String(e[0])}|${String(e[1])}`);
    }
    for (const f of files(join(dist, 'data'), '.jsonl.gz')) {
      // The file of the texts names a record too, and is not the line of the record.
      if (f.endsWith('texts.jsonl.gz')) continue;
      for (const line of gunzipSync(readFileSync(f)).toString('utf8').split('\n')) if (line) data.add((JSON.parse(line) as { id: string }).id);
    }
  }
  return {
    page: (url) => existsSync(join(dist, url, 'index.html')),
    anchored: (url, id) => { const f = join(dist, url, 'index.html'); return existsSync(f) && readFileSync(f, 'utf8').includes(` id="${id}"`); },
    moved, nodes,
    rows: (url) => {
      let ids = rows.get(url);
      if (!ids) {
        ids = new Set();
        for (const f of files(join(dist, url), 'index.html')) for (const m of readFileSync(f, 'utf8').matchAll(/ data-record="([^"]+)"/g)) ids.add(m[1]!);
        rows.set(url, ids);
      }
      return ids;
    },
    search, data,
  };
}

export const floorCheck: Check = {
  name: 'floor',
  about: 'a page exists exactly for each record at or above the floor; a record below it is a row, a search entry and a line of the data (T6)',
  run(): Problem[] {
    const dist = join(ROOT, 'dist');
    if (!existsSync(join(dist, 'index.html'))) return [{ file: 'dist/', message: 'the site is not built; run `npm run build` first' }];
    const store = load();
    const high: string[] = [];
    const low: Low[] = [];
    const typed: Problem[] = [];
    for (const r of store.byId.values()) {
      if (r.flags?.includes('below-floor')) typed.push({ file: r.id, message: 'the flag "below-floor" stands in the data; the build decides it from the record and its account' });
      if (!store.schema.classes[r.cls]?.page) continue;
      const lack = lacks(store, r);
      if (lack.length) low.push({ id: r.id, cls: r.cls, label: r.label, url: r.url, lack }); else high.push(r.id);
    }
    floorCheck.note = `below the floor: ${countLow(low)}`;
    const moved = (JSON.parse(readFileSync(join(dist, '_meta', 'redirects.json'), 'utf8')) as { map: Record<string, string> }).map;
    const names = new Map<string, Low[]>();
    for (const r of low) {
      // A parent with the same name is named by its own link.
      if ([...store.byId.values()].some((x) => x.url === r.url && !x.below && x.label === r.label)) continue;
      const list = names.get(r.url);
      if (list) list.push(r); else names.set(r.url, [r]);
    }
    return [...typed, ...floorProblems(high, low, builtSite(dist, low.length > 0, moved, new Set(projectData().nodes.map((n) => n.id)))), ...files(dist, '.html').flatMap((f) => lowLinks(f.slice(ROOT.length + 1), readFileSync(f, 'utf8'), moved, names))];
  },
};
