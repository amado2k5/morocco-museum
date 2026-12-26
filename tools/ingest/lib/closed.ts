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
import { decodeEntities } from '../../safety/normalise.ts';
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

/** A holder whose pictures the museum takes from nobody: its host, its name in a message, and the names that a page may use. */
export type ClosedHolder = [host: string, name: string, names: string[]];
let holders: ClosedHolder[] | undefined;
export function closedHolders(): ClosedHolder[] {
  holders ??= (JSON.parse(readFileSync(join(ROOT, 'schema', 'closed-sites.json'), 'utf8')) as { holders: ClosedHolder[] }).holders;
  return holders;
}

/** The entities of HTML and the codes of an address decoded, again and again until the text stays the same: `&amp;amp;eacute;`, `%252E`. */
function decoded(text: string): string {
  for (let now = text, before = ''; ;) {
    if (now === before) return now;
    before = now;
    // Each step makes the text shorter, so it ends. Bytes that are no letters stay as they are.
    now = decodeEntities(now).replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } });
  }
}
/** Small letters of one form (NFKC and then without accents), and no marks that the eye does not see. */
const folded = (text: string): string => text.normalize('NFKC').normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase();
/**
 * The readings of a text of a file page. The address of a link stands inside the markup, so the text is read with the markup and
 * without it; and a tag may stand between two words or inside one, so it counts as a space and as nothing.
 */
function readable(text: string): string[] {
  const t = decoded(text);
  return [...new Set([t.replace(/<[^>]*>/g, ' '), t.replace(/<[^>]*>/g, ''), t.replace(/[<>]/g, ' ')].map(folded))];
}
const holderFinders = new WeakMap<ClosedHolder[], [ClosedHolder, RegExp][]>();
/** The words of a name stand in their order, with anything but a letter or a digit between them. A longer last word counts: "smithsonienne". */
function holderFinder(list: ClosedHolder[]): [ClosedHolder, RegExp][] {
  let out = holderFinders.get(list);
  if (!out) {
    out = list.map((row) => {
      const names = row[2].map((n) => folded(n).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(escaped).join('[^\\p{L}\\p{N}]+'));
      return [row, new RegExp(`(?<![a-z0-9-])${escaped(row[0])}(?![a-z0-9-]|\\.[a-z0-9])|(?<![\\p{L}\\p{N}])(?:${names.join('|')})`, 'u')];
    });
    holderFinders.set(list, out);
  }
  return out;
}

/** The closed holder that any text of a value names, by a host or by its name. Each text is read alone: two fields are not one name. */
export function closedHolder(value: unknown, list: ClosedHolder[] = closedHolders()): ClosedHolder | undefined {
  if (typeof value === 'string') {
    const texts = readable(value);
    return holderFinder(list).find(([, re]) => texts.some((t) => re.test(t)))?.[0];
  }
  if (!value || typeof value !== 'object') return undefined;
  for (const v of Object.values(value)) { const found = closedHolder(v, list); if (found) return found; }
  return undefined;
}
/** Why a picture of a closed holder is not taken, as one line of a list of refusals. */
export const holderWhy = (h: ClosedHolder): string => `its page names ${h[1]}, a closed holder (schema/closed-sites.json)`;
