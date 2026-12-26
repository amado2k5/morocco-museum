// The checks `ties`, `floor` and `coverage` (decision D72).
//
// `ties`: every person, object, monument, event, work and group that does not lie in a place of the museum says in one
// clause what ties it to Morocco. `floor`: a record has a page when it is above the floor, and only then; below it, the
// page of its parent has its row, its old address leads there, and the graph has no node of it (target T6).
// `coverage`: derived/coverage.json is what the records say today, and the method page prints it (targets T3 to T5;
// what is short of T4 and T5 is a point of the launch check).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load, type R } from '../../site/lib/store.ts';
import { coverageRows } from '../../site/lib/coverage.ts';
import { projectData } from '../graph/project.ts';
import { COVERAGE_FILE, coverageText, measureData } from '../ingest/lib/coverage.ts';
import { rowAnchor } from '../ingest/lib/floor.ts';
import { isLocated, NEEDS_TIE } from '../ingest/lib/im.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

const clsOf = (id: string): string => id.slice(0, id.indexOf('/'));

/** The records that must say their tie and do not. */
export function tieProblems(recs: Iterable<Pick<Rec, 'id' | 'rel' | 'tie'>>): Problem[] {
  const out: Problem[] = [];
  for (const r of recs) {
    if (!NEEDS_TIE.has(clsOf(r.id)) && clsOf(r.id) !== 'monument') continue;
    if (r.tie !== undefined && !/^\S.*\S$/s.test(r.tie)) out.push({ file: r.id, message: `the clause of the tie is "${r.tie}"` });
    if (!r.tie && !isLocated(r as Rec)) out.push({ file: r.id, message: 'the record lies in no place of the museum, and does not say what ties it to Morocco (`tie`)' });
  }
  return out;
}

/** The pages and the rows of the built site against the floor. `page` gives the HTML of an address ("event/x/"), or null. */
export function floorProblems(records: Iterable<Pick<R, 'id' | 'low' | 'parent' | 'url' | 'flags'>>, hasPage: (cls: string) => boolean, page: (address: string) => string | null, redirects: Record<string, string>, nodes: Set<string>): Problem[] {
  const out: Problem[] = [];
  for (const r of records) {
    if (!hasPage(clsOf(r.id))) continue;
    const file = `dist/${r.id}/index.html`;
    const html = page(`${r.id}/`);
    if (r.flags?.includes('below-floor')) out.push({ file: r.id, message: 'the flag "below-floor" stands in the data; the build decides it from the record and its account' });
    if (!r.low) { if (html === null) out.push({ file, message: 'the record is above the floor of a page, and the build made no page of it' }); continue; }
    if (html !== null) out.push({ file, message: `the record is below the floor of a page (${r.low.join(', ')}), and the build made a page of it` });
    const [to, anchor] = r.url.split('#');
    if (anchor !== rowAnchor(r.id) || !page(to!.slice(1))?.includes(` id="${anchor}"`)) out.push({ file: `dist${to}index.html`, message: `the page has no row of ${r.id}, which is below the floor of a page` });
    if (redirects[`/${r.id}/`] !== to) out.push({ file: 'dist/_meta/redirects.json', message: `the address /${r.id}/ does not lead to ${to}` });
    if (nodes.has(r.id)) out.push({ file: r.id, message: 'the record is below the floor of a page and is a node of the graph' });
  }
  return out;
}

export const tiesCheck: Check = {
  name: 'ties',
  about: 'every person, object, monument, event, work and group outside the places of the museum says what ties it to Morocco',
  run: () => tieProblems(allRecords()),
};

const dist = (address: string): string | null => { const f = join(ROOT, 'dist', address, 'index.html'); return existsSync(f) ? readFileSync(f, 'utf8') : null; };

export const floorCheck: Check = {
  name: 'floor',
  about: 'a record has a page when it has a line, a tie and something to read or see, and only then; below that it is a row on the page of its parent',
  run(): Problem[] {
    const file = join(ROOT, 'dist', '_meta', 'redirects.json');
    if (!existsSync(file)) return [{ file: 'dist', message: 'the site is not built; run `npm run build`' }];
    const store = load();
    const redirects = (JSON.parse(readFileSync(file, 'utf8')) as { map: Record<string, string> }).map;
    return floorProblems(store.byId.values(), (cls) => store.schema.classes[cls]?.page === true, dist, redirects, new Set(projectData().nodes.map((n) => n.id)));
  },
};

export const coverageCheck: Check = {
  name: 'coverage',
  about: 'derived/coverage.json is the measure of the records of today, and the method page prints it',
  run(): Problem[] {
    const file = 'derived/coverage.json';
    const now = measureData();
    const text = existsSync(COVERAGE_FILE) ? readFileSync(COVERAGE_FILE, 'utf8') : '';
    if (text !== coverageText(now)) return [{ file, message: text ? 'the file is not the measure of the records of today; run "node tools/ingest/coverage.ts" and build again' : 'the file is missing; run "node tools/ingest/coverage.ts"' }];
    const html = dist('about/method/');
    if (html === null) return [{ file: 'dist/about/method/index.html', message: 'the site is not built; run `npm run build`' }];
    return coverageRows(now).filter((row) => !html.includes(row)).map((row) => ({ file: 'dist/about/method/index.html', message: `the page does not print the row "${row.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}" of ${file}` }));
  },
};
