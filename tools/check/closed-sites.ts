// The check `closed`: the museum takes nothing from a site whose robots.txt says no (schema/closed-sites.json,
// tools/ingest/lib/closed.ts). No record, no picture, no source, no holder, no list of the schema and no line of the
// index of the pictures names such a host: not as an address, not as a bare name. A data file with an open licence
// is no exception: the site said no to the program that would fetch it (decision D63).
// A record that is copied from islam.museum (`own: "im"`) is not ours to judge: it is copied read-only.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { closedHolder, closedNamed, closedSite, closedSites, type ClosedRow } from '../ingest/lib/closed.ts';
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

/** A row of schema/api-roads.json: the host, the path prefix, the operator's page for programs, the day. */
export type RoadRow = string[];

/** The faults of the list of the API roads. A road never opens a closed host. */
export function roadProblems(roads: RoadRow[], sites: ClosedRow[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const row of roads) {
    const [host = '', prefix = '', page = '', day = ''] = row;
    const name = `${host}${prefix}`;
    if (row.length !== 4) out.push(`the row ${name} does not have four parts`);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) out.push(`the row ${name} has no host name in small letters`);
    else if (closedSite(`https://${host}/`, sites)) out.push(`the host ${host} is closed (schema/closed-sites.json). An API road never opens a closed host.`);
    if (!prefix.startsWith('/')) out.push(`the path prefix of ${name} does not start with /`);
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(page)) out.push(`the row ${name} has no https address of the policy page`);
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) out.push(`the row ${name} has no date`);
    if (seen.has(name)) out.push(`the road ${name} has two rows`);
    seen.add(name);
  }
  return out;
}

/** The faults of the list of the hosts without a robots.txt of their own: host, reason, day. A row never opens a closed host. */
export function hostProblems(hosts: string[][], sites: ClosedRow[]): string[] {
  return hosts.flatMap((row) => {
    const [host = '', reason = '', day = ''] = row;
    const bad = (message: string): string => `the host ${host} ${message}`;
    return [
      ...(row.length !== 3 ? [bad('has a row without three parts')] : []),
      ...(!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? [bad('is no host name in small letters')] : closedSite(`https://${host}/`, sites) ? [bad('is closed (schema/closed-sites.json), and no row opens it')] : []),
      ...(!reason.trim() ? [bad('has no reason')] : []),
      ...(!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)) ? [bad('has no date')] : []),
    ];
  });
}

/** The records that name a closed host in any of their values, and the pictures that name a closed holder, by its host or by its name (`holders`). */
export function closedRecords(recs: Iterable<{ id: string; own?: string }>, sites: ClosedRow[]): string[] {
  const out: string[] = [];
  for (const r of recs) {
    if (r.own === 'im') continue;
    for (const row of closedNamed(JSON.stringify(r), sites)) out.push(`${r.id} names ${row[0]}, whose robots.txt says no (${row[1]}). The museum takes nothing from that host: take the record out, or take its material from a holder that allows it.`);
    const holder = r.id.startsWith('media/') ? closedHolder(r) : undefined;
    if (holder) out.push(`${r.id} names ${holder[1]}, whose pictures the museum takes from nobody (schema/closed-sites.json, "holders"): take the record out`);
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

/** The lists of the schema, the harvest lists and the index of the pictures: a file that names a closed host, other than the list of the closed sites. */
export function closedFiles(files: [string, string][], sites: ClosedRow[]): Problem[] {
  return files.flatMap(([file, text]) => closedNamed(text, sites).map((row) => ({ file, message: `the file names ${row[0]}, whose robots.txt says no (${row[1]})` })));
}

export const closedCheck: Check = {
  name: 'closed',
  about: 'no record, source, holder, list of the schema or picture of the museum comes from a site whose robots.txt says no (schema/closed-sites.json), no picture names a closed holder, no harvest list asks for it, and no API road opens one (schema/api-roads.json)',
  run: (): Problem[] => {
    const sites = closedSites();
    const { sources } = JSON.parse(readFileSync(join(ROOT, 'schema/sources.json'), 'utf8')) as { sources: Source[] };
    const { roads, hosts } = JSON.parse(readFileSync(join(ROOT, 'schema/api-roads.json'), 'utf8')) as { roads: RoadRow[]; hosts: string[][] };
    const lists = [...filesUnder(join(ROOT, 'schema')), ...filesUnder(join(ROOT, 'derived')), ...filesUnder(join(ROOT, 'scripts', 'countries'))]
      .filter((f) => /\.(json|jsonl|txt)$/.test(f) && relative(ROOT, f) !== join('schema', 'closed-sites.json'))
      .map((f): [string, string] => [relative(ROOT, f), readFileSync(f, 'utf8')]);
    return [
      ...closedProblems(sources, sites).map((message) => ({ file: 'schema/sources.json', message })),
      ...roadProblems(roads, sites).map((message) => ({ file: 'schema/api-roads.json', message })),
      ...hostProblems(hosts, sites).map((message) => ({ file: 'schema/api-roads.json', message })),
      ...closedRecords(allRecords(), sites).map((message) => ({ file: 'data', message })),
      ...closedFiles(lists, sites),
    ];
  },
};
