// The check `closed`: the museum takes nothing from a site whose robots.txt says no (schema/closed-sites.json,
// tools/ingest/lib/closed.ts). No record, no picture, no source, no holder, no list of the schema and no line of the
// index of the pictures names such a host: not as an address, not as a bare name. A data file with an open licence
// is no exception: the site said no to the program that would fetch it (decision D63).
// A record that is copied from islam.museum (`own: "im"`) is not ours to judge: it is copied read-only.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { closedNamed, closedSite, closedSites, type ClosedRow } from '../ingest/lib/closed.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

export { closedSite };

interface Source { id: string; url?: string; kind?: string; lic?: string }

/** The faults of the list itself, and the sources of schema/sources.json that are a page of a closed site. */
export function closedProblems(sources: Source[], sites: ClosedRow[]): string[] {
  const out: string[] = [];
  for (const [host, why, day] of sites) if (!host || !why || !/^\d{4}-\d\d-\d\d$/.test(day ?? '')) out.push(`a row without a host, a reason or a day: ${host}`);
  const hosts = sites.map(([h]) => h);
  for (const h of new Set(hosts.filter((x, i) => hosts.indexOf(x) !== i))) out.push(`the host ${h} has two rows`);
  for (const s of sources) {
    const row = s.url ? closedSite(s.url, sites) : undefined;
    if (row) out.push(`${s.id} is a page of ${row[0]}, whose robots.txt says no (${row[1]}). Take another source.`);
  }
  return out;
}

/** The records that name a closed host in any of their values. */
export function closedRecords(recs: Iterable<{ id: string; own?: string }>, sites: ClosedRow[]): string[] {
  const out: string[] = [];
  for (const r of recs) {
    if (r.own === 'im') continue;
    for (const row of closedNamed(JSON.stringify(r), sites)) out.push(`${r.id} names ${row[0]}, whose robots.txt says no (${row[1]}). The museum takes nothing from that host: take the record out, or take its material from a holder that allows it.`);
  }
  return out;
}

/** The files of a folder, and of the folders in it. */
function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => !f.startsWith('.')).flatMap((f) => {
    const full = join(dir, f);
    return statSync(full).isDirectory() ? filesUnder(full) : [full];
  }).sort();
}

/** The lists of the schema and the index of the pictures: a file that names a closed host, other than the list of the closed sites. */
export function closedFiles(files: [string, string][], sites: ClosedRow[]): Problem[] {
  return files.flatMap(([file, text]) => closedNamed(text, sites).map((row) => ({ file, message: `the file names ${row[0]}, whose robots.txt says no (${row[1]})` })));
}

export const closedCheck: Check = {
  name: 'closed',
  about: 'no record, source, holder, list of the schema or picture of the museum comes from a site whose robots.txt says no (schema/closed-sites.json)',
  run: (): Problem[] => {
    const sites = closedSites();
    const { sources } = JSON.parse(readFileSync(join(ROOT, 'schema/sources.json'), 'utf8')) as { sources: Source[] };
    const lists = [...filesUnder(join(ROOT, 'schema')), ...filesUnder(join(ROOT, 'derived'))]
      .filter((f) => /\.(json|jsonl)$/.test(f) && relative(ROOT, f) !== join('schema', 'closed-sites.json'))
      .map((f): [string, string] => [relative(ROOT, f), readFileSync(f, 'utf8')]);
    return [
      ...closedProblems(sources, sites).map((message) => ({ file: 'schema/sources.json', message })),
      ...closedRecords(allRecords(), sites).map((message) => ({ file: 'data', message })),
      ...closedFiles(lists, sites),
    ];
  },
};
