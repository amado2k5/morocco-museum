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

/** The list of the published version. That version may be older than the list. */
function publishedLock(base: string): string {
  try { return git('show', `${base}:${LOCK}`); } catch { return ''; }
}

/** `lock` is the text of today's list of the pages that are no record, and `published` that of the published version; a test gives its own. */
export function addressProblems(base = BASE, lock = readLock(), published?: string): Problem[] {
  const list = loadFormer();
  const file = 'schema/former.json';
  const problems: Problem[] = lockFormFaults(lock).map((message) => ({ file: LOCK, message }));
  const got = compare(base);
  if (!got) return [...problems, { file: 'data/', message: `the published version "${base}" is not in this clone; run: git fetch origin main:refs/remotes/origin/main` }];
  for (const { file: f, id } of got.lost) problems.push({ file: f, message: `the address /${id}/ of the published version leads nowhere; run "node tools/ingest/former.ts", or write the reason in ${file}` });
  for (const [from, to] of Object.entries(list.former)) {
    if (got.today.has(from)) problems.push({ file, message: `${from} is a living id, and is also listed as a former one` });
    if (!got.today.has(to)) problems.push({ file, message: `${from} leads to ${to}, which is no record` });
  }
  for (const a of lockLeft(published ?? publishedLock(base), lock ?? '')) problems.push({ file: LOCK, message: `the address ${a} of the published version has left the file: an address is permanent, so put the line back` });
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

/**
 * The addresses of the records and the stories, `/<class>/<slug>/`: the other half of this check holds those. They are read one by one:
 * `/land/atlas/` has the word of a class in front and is no record.
 */
export function recordPages(): Set<string> {
  const out = new Set<string>();
  for (const cls of classFolders()) {
    for (const f of readdirSync(join(ROOT, 'data', cls)).filter((x) => x.endsWith('.jsonl'))) for (const id of idsOf(readFileSync(join(ROOT, 'data', cls, f), 'utf8')).ids) out.add(`/${id}/`);
  }
  for (const f of readdirSync(join(ROOT, 'content', 'en', 'story')).filter((x) => x.endsWith('.md'))) out.add(`/story/${f.slice(0, -3)}/`);
  return out;
}

/**
 * The addresses to hold: every page that is not the page of a record, less the later pages of a list (`/people/groups/2/`), which come and
 * go with the number of its records. A later page has a number of 2 or more, the page before it exists, and it links back to that page.
 */
export function ownAddresses(pages: readonly string[], records: ReadonlySet<string>, linksBack: (url: string, before: string) => boolean): { addresses: string[]; later: number } {
  const all = new Set(pages);
  let later = 0;
  const addresses = pages.filter((url) => {
    if (records.has(url)) return false;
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

/** The addresses of the pages of a build, and its redirect table; null when there is no build. */
function builtPages(dist: string): { pages: string[]; redirects: Record<string, string> } | null {
  if (!existsSync(join(dist, '_meta', 'redirects.json'))) return null;
  const pages: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(join(dist, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}${e.name}/`);
      else if (e.name === 'index.html') pages.push(`/${dir}`);
    }
  };
  walk('');
  return { pages, redirects: (JSON.parse(readFileSync(join(dist, '_meta', 'redirects.json'), 'utf8')) as { map: Record<string, string> }).map };
}
const ownOf = (dist: string, pages: readonly string[]) => ownAddresses(pages, recordPages(), (url, before) => linkBack(readFileSync(join(dist, url, 'index.html'), 'utf8'), before));
const DIST = join(ROOT, 'dist');

/** What the check `locked` says of a build: the addresses of the list that lead nowhere, and the pages that it does not name. */
export function lockedProblems(dist = DIST, text = readLock() ?? ''): { problems: Problem[]; note?: string } {
  const built = builtPages(dist);
  if (!built) return { problems: [{ file: 'dist/', message: 'the site is not built; run `npm run build` first' }] };
  const own = ownOf(dist, built.pages);
  return {
    problems: lockFaults(lockLines(text), own.addresses, new Set(built.pages), built.redirects).map((message) => ({ file: LOCK, message })),
    note: `${own.addresses.length} addresses; ${own.later} later pages of lists are not held`,
  };
}

/** Writes the file from the build in dist/, and says what came and what went. An address that leads nowhere stays in the file. */
export function writeLock(print: (line: string) => void = console.log, dist = DIST, file = join(ROOT, LOCK)): number {
  const built = builtPages(dist);
  if (!built) { print('The site is not built; run "npm run build" first.'); return 2; }
  const { pages, redirects } = built;
  const { addresses } = ownOf(dist, pages);
  const before = existsSync(file) ? lockLines(readFileSync(file, 'utf8')) : [];
  const have = new Set(before);
  const live = new Set(pages);
  const lost = before.filter((a) => !live.has(a) && !Object.hasOwn(redirects, a));
  for (const a of addresses) if (!have.has(a)) print(`+ ${a}`);
  for (const a of before) if (!live.has(a) && Object.hasOwn(redirects, a)) print(`= ${a} (leads to ${redirects[a]})`);
  // No line leaves the file: a former address stays too, so that its redirect is never lost.
  const all = lockText([...addresses, ...before]);
  writeFileSync(file, all);
  for (const a of lost) print(`${a} leads nowhere now and stays in the file: name the page that took its place under "pages" in schema/former.json`);
  print(`${LOCK}: ${lockLines(all).length} addresses`);
  return lost.length ? 1 : 0;
}

export const addressesCheck: Check = { name: 'addresses', about: 'every address of the published version still leads to a page', run: () => addressProblems() };

if (import.meta.main) process.exitCode = writeLock();
