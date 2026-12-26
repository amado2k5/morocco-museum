// The hosts whose robots.txt says no (schema/closed-sites.json). The museum takes nothing from them: no page, no
// data file, no picture. One list, read in three places: the reader of the harvest manifest leaves out every file
// that came from such a host, the list of pictures for the media tools does the same, and the check `closed` fails
// when a record, a source, a holder or a list of the schema names one. A host stands for its subdomains.
//
// A robots.txt can say no to all robots, or to one robot by name. The harvest of this museum is run by an AI agent
// (Claude). A site that names ClaudeBot, Claude-Web, Claude-User or anthropic-ai has said no to this harvest, also
// when the harvest sends another name as its user agent (decision D63).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

/** A row of the list: the host, what its robots.txt said, the day it was read. */
export type ClosedRow = string[];

let rows: ClosedRow[] | undefined;
export function closedSites(): ClosedRow[] {
  rows ??= (JSON.parse(readFileSync(join(ROOT, 'schema', 'closed-sites.json'), 'utf8')) as { sites: ClosedRow[] }).sites;
  return rows;
}

/** The host of an address in one form: small letters, no dot at its end ("numismatics.org."), also when the address has no "https:". */
export function hostOf(url: string): string | undefined {
  const text = url.trim();
  for (const form of /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? [text] : [`https://${text.replace(/^\/\//, '')}`]) {
    try { return new URL(form).hostname.toLowerCase().replace(/\.+$/, '') || undefined; } catch { /* no address */ }
  }
  return undefined;
}

/** The row of the site that an address belongs to, or undefined. A host stands for its subdomains. */
export function closedSite(url: string, sites: ClosedRow[] = closedSites()): ClosedRow | undefined {
  const host = hostOf(url);
  if (!host) return undefined;
  return sites.find(([h]) => host === h || host.endsWith(`.${h}`));
}

const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const finders = new WeakMap<ClosedRow[], RegExp>();
/** One expression for all hosts: the host as a whole name, also after a dot (a subdomain), and not as the start of a longer name. */
function finder(sites: ClosedRow[]): RegExp {
  let re = finders.get(sites);
  if (!re) {
    const hosts = sites.map(([h]) => h).filter(Boolean).sort((a, b) => b!.length - a!.length).map((h) => escaped(h!.toLowerCase()));
    re = new RegExp(`(?<![a-z0-9-])(${hosts.join('|') || '(?!)'})(?![a-z0-9-]|\\.[a-z0-9])`, 'g');
    finders.set(sites, re);
  }
  return re;
}

/**
 * The closed sites that a text names: as the host of an address, as a subdomain, or as a bare name
 * ("numismatics.org/collection/x"). "example.com.eg" does not name "example.com".
 */
export function closedNamed(text: string, sites: ClosedRow[] = closedSites()): ClosedRow[] {
  const found = new Set<string>();
  for (const m of text.toLowerCase().matchAll(finder(sites))) found.add(m[1]!);
  return sites.filter(([h]) => found.has(h!.toLowerCase()));
}
