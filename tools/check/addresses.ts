// The check `addresses`: no address of the published version is lost. An id of the museum is permanent, because it is an
// address on the web (docs/engineering/02-concept-and-journeys.md, section 4b). A record that leaves gives its id to another record as an
// alias, or stands in schema/former.json with the record that took its place or the reason why it is gone.
//
// The records are one half. The other half are the pages that are no record: the landing pages, the first page of each list, the crossings,
// the centuries, years and days, the pages about the museum. Their addresses stand in site/addresses.lock, one on a line. The check
// `locked` compares the file with the build, and `npm run addresses:lock` writes it, so a pull request shows every address that comes or goes.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { classFolders } from '../ingest/lib/jsonl.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/** The published version: the main branch as GitHub has it. A workflow names another commit here. */
const BASE = process.env.MUSEUM_BASE_REF || 'origin/main';

const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

/** The ids and the aliases that stand in the lines of a shard. */
export function idsOf(text: string): { ids: string[]; aliases: string[] } {
  const ids: string[] = [];
  const aliases: string[] = [];
  for (const line of text.split('\n')) {
    const id = /^\{"id":"([^"]+)"/.exec(line)?.[1];
    if (!id) continue;
    ids.push(id);
    // Few records have former ids: only their lines are read as a whole.
    if (line.includes('"aliases":[')) aliases.push(...((JSON.parse(line) as { aliases?: string[] }).aliases ?? []));
  }
  return { ids, aliases };
}

/** `pages`: the address of a page that is no record and is no longer built, and the page that took its place. */
export type Former = { former: Record<string, string>; gone: Record<string, string>; pages?: Record<string, string> };

/** The list of former addresses (schema/former.json). */
export function loadFormer(): Former {
  const f = join(ROOT, 'schema', 'former.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as Former : { former: {}, gone: {} };
}

/** The addresses of the old version that lead nowhere today. */
export function lostIds(before: Iterable<string>, today: Set<string>, list: Former): string[] {
  return [...new Set(before)].filter((id) => !today.has(id) && !today.has(list.former[id] ?? '') && !list.gone[id]?.trim()).sort();
}

/** The ids of today, and the lines of the published version that hold an id that is lost. Null: the version is not in this clone. */
export function compare(base = BASE): { today: Set<string>; lost: { file: string; id: string; line: string }[] } | null {
  try { git('rev-parse', '--verify', '--quiet', `${base}^{commit}`); } catch { return null; }
  const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'classes.json'), 'utf8')).classes as Record<string, { page?: boolean }>;
  const list = loadFormer();
  const today = new Set<string>();
  for (const cls of classFolders()) {
    for (const f of readdirSync(join(ROOT, 'data', cls))) {
      if (!f.endsWith('.jsonl')) continue;
      const { ids, aliases } = idsOf(readFileSync(join(ROOT, 'data', cls, f), 'utf8'));
      for (const id of [...ids, ...aliases]) today.add(id);
    }
  }
  const lost: { file: string; id: string; line: string }[] = [];
  // Only the shards that differ from the published version can have lost an id.
  const changed = git('diff', '--name-only', '--no-renames', '-z', base, '--', 'data').split('\0').filter((f) => f.endsWith('.jsonl') && classes[f.split('/')[1]]?.page !== false);
  for (const file of changed) {
    let old = '';
    // A shard that is new has no older version.
    try { old = git('show', `${base}:${file}`); } catch { continue; }
    const { ids, aliases } = idsOf(old);
    const missing = new Set(lostIds([...ids, ...aliases], today, list));
    if (!missing.size) continue;
    for (const line of old.split('\n')) {
      if (!line) continue;
      const one = idsOf(line);
      for (const id of [...one.ids, ...one.aliases]) if (missing.has(id)) lost.push({ file, id, line });
    }
  }
  return { today, lost };
}

export function addressProblems(base = BASE): Problem[] {
  const list = loadFormer();
  const file = 'schema/former.json';
  const problems: Problem[] = [];
  const got = compare(base);
  if (!got) return [{ file: 'data/', message: `the published version "${base}" is not in this clone; run: git fetch origin main:refs/remotes/origin/main` }];
  for (const { file: f, id } of got.lost) problems.push({ file: f, message: `the address /${id}/ of the published version leads nowhere; run "node tools/ingest/former.ts", or write the reason in ${file}` });
  for (const [from, to] of Object.entries(list.former)) {
    if (got.today.has(from)) problems.push({ file, message: `${from} is a living id, and is also listed as a former one` });
    if (!got.today.has(to)) problems.push({ file, message: `${from} leads to ${to}, which is no record` });
  }
  // The published version may be older than the list of the pages that are no record.
  let published = '';
  try { published = git('show', `${base}:${LOCK}`); } catch { /* no list there */ }
  for (const a of lockLeft(published, readLock() ?? '')) problems.push({ file: LOCK, message: `the address ${a} of the published version has left the file: an address is permanent, so put the line back` });
  // The address of a story is the name of its file.
  for (const f of git('diff', '--name-only', '--no-renames', '--diff-filter=D', '-z', base, '--', 'content/en/story').split('\0').filter((x) => x.endsWith('.md'))) {
    const id = `story/${f.split('/').pop()!.replace(/\.md$/, '')}`;
    if (!list.gone[id]?.trim() && !list.former[id]) problems.push({ file: f, message: `the story ${id} of the published version is gone; write the reason in ${file}` });
  }
  return problems;
}

export const LOCK = 'site/addresses.lock';
export const readLock = (): string | undefined => { const f = join(ROOT, LOCK); return existsSync(f) ? readFileSync(f, 'utf8') : undefined; };
export const lockLines = (text: string): string[] => text.split('\n').filter(Boolean);
/** The text of the file for a list of addresses: sorted, each once. */
export const lockText = (addresses: Iterable<string>): string => [...new Set(addresses)].sort().map((a) => `${a}\n`).join('');

/** The addresses of the published file that today's file has lost. */
export const lockLeft = (published: string, today: string): string[] => { const now = new Set(lockLines(today)); return lockLines(published).filter((a) => !now.has(a)); };

/** What is wrong with the file itself, which needs no build. */
export function lockFormFaults(text: string | undefined): string[] {
  if (text === undefined || !text.trim()) return ['there is no list of the addresses of the pages that are no record: build the museum and run "npm run addresses:lock"'];
  const wrong = lockLines(text).filter((a) => !/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(a));
  if (wrong.length) return wrong.map((a) => `"${a}" is no address: one address on a line, from "/" to "/"`);
  return text === lockText(lockLines(text)) ? [] : ['the addresses are not sorted, or one stands there twice; run "npm run addresses:lock"'];
}

/** The classes whose records have an address of their own, `/<class>/<slug>/`. The other half of this check holds those. */
export const pageClasses = (): Set<string> => new Set(Object.entries(JSON.parse(readFileSync(join(ROOT, 'schema', 'classes.json'), 'utf8')).classes as Record<string, { page?: boolean }>)
  .filter(([, c]) => c.page !== false).map(([cls]) => cls));

/**
 * The addresses to hold: every page that is not the page of a record, less the later pages of a list (`/people/groups/2/`), which come and
 * go with the number of its records. A later page has a number of 2 or more, the page before it exists, and it links back to that page.
 */
export function ownAddresses(pages: readonly string[], classes: ReadonlySet<string>, linksBack: (url: string, before: string) => boolean): { addresses: string[]; later: number } {
  const all = new Set(pages);
  let later = 0;
  const addresses = pages.filter((url) => {
    const cls = /^\/([a-z-]+)\/[^/]+\/$/.exec(url)?.[1];
    if (cls && classes.has(cls)) return false;
    const [, base, n] = /^(.*\/)([1-9]\d*)\/$/.exec(url) ?? [];
    if (!base || Number(n) < 2) return true;
    const before = Number(n) === 2 ? base : `${base}${Number(n) - 1}/`;
    if (!all.has(base) || !all.has(before) || !linksBack(url, before)) return true;
    later++;
    return false;
  }).sort();
  return { addresses, later };
}
export const linkBack = (html: string, before: string): boolean => new RegExp(`<a rel="prev"[^>]* href="${before}"`).test(html);

/** The addresses of the file that lead nowhere, and the pages that the file does not name yet. */
export function lockFaults(locked: readonly string[], own: readonly string[], pages: ReadonlySet<string>, redirects: Readonly<Record<string, string>>): string[] {
  const known = new Set(locked);
  return [
    ...locked.filter((a) => !pages.has(a) && !Object.hasOwn(redirects, a)).map((a) => `the address ${a} is not in the build and leads nowhere: an address is permanent, so name the page that took its place under "pages" in schema/former.json`),
    ...own.filter((a) => !known.has(a)).map((a) => `the page ${a} is not in the file; run "npm run addresses:lock"`),
  ];
}

/** Writes the file from the build in dist/, and says what came and what went. An address that leads nowhere stays in the file. */
export function writeLock(print: (line: string) => void = console.log, dist = join(ROOT, 'dist')): number {
  if (!existsSync(join(dist, '_meta', 'redirects.json'))) { print('The site is not built; run "npm run build" first.'); return 2; }
  const pages: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(join(dist, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}${e.name}/`);
      else if (e.name === 'index.html') pages.push(`/${dir}`);
    }
  };
  walk('');
  const redirects = (JSON.parse(readFileSync(join(dist, '_meta', 'redirects.json'), 'utf8')) as { map: Record<string, string> }).map;
  const { addresses } = ownAddresses(pages, pageClasses(), (url, before) => linkBack(readFileSync(join(dist, url, 'index.html'), 'utf8'), before));
  const now = new Set(addresses);
  const before = lockLines(readLock() ?? '');
  const built = new Set(pages);
  const lost = before.filter((a) => !built.has(a) && !Object.hasOwn(redirects, a));
  for (const a of addresses) if (!before.includes(a)) print(`+ ${a}`);
  for (const a of before) if (!now.has(a) && Object.hasOwn(redirects, a)) print(`= ${a} (leads to ${redirects[a]})`);
  // No line leaves the file: a former address stays too, so that its redirect is never lost.
  const kept = before.filter((a) => built.has(a) || Object.hasOwn(redirects, a));
  writeFileSync(join(ROOT, LOCK), lockText([...addresses, ...kept, ...lost]));
  for (const a of lost) print(`${a} leads nowhere now and stays in the file: name the page that took its place under "pages" in schema/former.json`);
  print(`${LOCK}: ${new Set([...addresses, ...kept, ...lost]).size} addresses`);
  return lost.length ? 1 : 0;
}

export const addressesCheck: Check = { name: 'addresses', about: 'every address of the published version still leads to a page', run: () => [...addressProblems(), ...lockFormFaults(readLock()).map((message) => ({ file: LOCK, message }))] };

if (import.meta.main) process.exitCode = writeLock();
