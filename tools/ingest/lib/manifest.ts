// The one reader of the harvest manifests (decision D75). The ground work writes one line for every file it keeps:
// where the file lies, where it came from, its licence, its sha256. This module says which lines are live, and no
// tool of the museum reads a manifest, or takes a file of the drive, in another way. tools/ingest/lib/manifest.py
// holds the same rules for the tools in Python; tests/imports.test.ts gives both the same lines and compares them.
//
// A line is live when all of this holds:
//   - it is the newest line for its `local_path` by its own time (`timestamp_utc`), in all files
//     manifests/harvest_manifest*.jsonl, without harvest_manifest.classified.jsonl (an older copy of the big file, with
//     classes). Of two lines with the same time, or where one has no time, the one that withdraws the file stands; else
//     the one that is read last. So no older line, and no name of a file, brings a withdrawn file back;
//   - it has a `sha256` and a size above 0 (without them the file may still be arriving);
//   - it is not withdrawn: not by its own words, and its path is not in manifests/withdrawn.jsonl;
//   - the host that gave the file is not closed (schema/closed-sites.json);
//   - every file that it was made, cut or copied from is live by these rules, step by step up to the first one. A chain
//     that runs in a circle is not live. `copied_from` can name the folder of another museum beside the harvest: the
//     line for the file in the manifests of that folder decides, and without such a line the file is "unfinished".
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { closedSite } from './closed.ts';
import { noManifestFor } from './imports.ts';
import { RAW } from './paths.ts';

export type ManifestLine = {
  source: string; source_id?: string; local_path: string; source_url?: string; license?: string; license_class?: string;
  sha256?: string; file_size_bytes?: number; timestamp_utc?: string; kind?: string; credit?: string; title?: string;
  withdrawn?: boolean | string; status?: string; rights?: string | null; note?: string;
  made_from?: string | string[]; derived_from?: string | string[]; cut_from?: string | string[]; copied_from?: string | string[];
};

/** Why a path is not live. A file that was made from another has the reason of that one; "parent": that one has no line, or the chain runs in a circle. */
export type Reason = 'withdrawn' | 'unfinished' | 'closed' | 'parent';

export interface Ledger {
  /** The files that were read, in the order in which they were read. */
  files: string[];
  live: Map<string, ManifestLine>;
  /** The paths that are not live, each with the first reason that holds. */
  out: Map<string, Reason>;
  /** Paths that a closed host gave, by the host of schema/closed-sites.json. */
  closedHosts: Map<string, number>;
  /** Lines that are no JSON: the last line of a file that a job is still writing. */
  broken: number;
}

const OLD_COPY = 'harvest_manifest.classified.jsonl';
const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The manifest files of a harvest folder, in the order in which their lines count. */
export function manifestFiles(raw: string = RAW): string[] {
  const dir = join(raw, 'manifests');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^harvest_manifest.*\.jsonl$/.test(f) && f !== OLD_COPY).sort(byCode);
}

/** The lines of a file that a job may still be writing: a line that is no JSON is counted and left out. */
function linesOf(file: string, broken: () => void): ManifestLine[] {
  const out: ManifestLine[] = [];
  for (const text of readFileSync(file, 'utf8').split('\n')) {
    if (!text.trim()) continue;
    let line: ManifestLine | null = null;
    try { line = JSON.parse(text) as ManifestLine; } catch { /* half a line */ }
    if (line && typeof line === 'object' && typeof line.local_path === 'string' && line.local_path) out.push(line);
    else broken();
  }
  return out;
}

const flat = (v: unknown): string => String(v ?? '').trim().toLowerCase();
/** True when a line says itself that its file is withdrawn: `withdrawn: true` (also as a word), or the class or the status "withdrawn". */
export function withdrawnLine(line: ManifestLine): boolean {
  return ['true', 'yes', '1'].includes(flat(line.withdrawn)) || flat(line.license_class) === 'withdrawn' || flat(line.status) === 'withdrawn';
}

/** The line of the two that stands: the newest by its time. Without an order in time, the one that withdraws; else the one read last. */
export function newer(before: ManifestLine, after: ManifestLine): ManifestLine {
  const [a, b] = [before, after].map((l) => Date.parse(l.timestamp_utc ?? ''));
  if (!Number.isNaN(a!) && !Number.isNaN(b!) && a !== b) return a! > b! ? before : after;
  return withdrawnLine(before) && !withdrawnLine(after) ? before : after;
}

const NAMED = ['derived_from', 'made_from', 'cut_from'] as const;
const list = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim());

/** What a line says it was made from: paths of the harvest or addresses. `known` tells a path in a note from other words. */
export function parentsOf(line: ManifestLine, known: (path: string) => boolean): string[] {
  const named = NAMED.flatMap((k) => list(line[k]));
  if (named.length || typeof line.note !== 'string') return named;
  const said = line.note.split(/[\s"'()<>,;]+/).map((w) => w.replace(/[.:]+$/, '')).find((w) => w.includes('/') && w !== line.local_path && known(w));
  return said ? [said] : [];
}

/** The lines of one harvest folder before the question which are live. */
interface Table { files: string[]; stamp: string; lines: Map<string, ManifestLine>; barred: Set<string>; broken: number }
const tables = new Map<string, Table>();

function table(raw: string): Table {
  const at = resolve(raw);
  const files = manifestFiles(at);
  const withdrawn = join(at, 'manifests', 'withdrawn.jsonl');
  const stamp = [...files.map((f) => join(at, 'manifests', f)), ...(existsSync(withdrawn) ? [withdrawn] : [])].map((f) => { const s = statSync(f); return `${f}:${s.size}:${s.mtimeMs}`; }).join('|');
  const before = tables.get(at);
  if (before?.stamp === stamp) return before;
  const got: Table = { files, stamp, lines: new Map(), barred: new Set(), broken: 0 };
  const broken = () => { got.broken++; };
  // The line that stands also takes the last place, so that the order is the order in which the lines were read.
  for (const f of files) {
    for (const line of linesOf(join(at, 'manifests', f), broken)) {
      const old = got.lines.get(line.local_path);
      const stands = old ? newer(old, line) : line;
      if (stands === old) continue;
      got.lines.delete(line.local_path);
      got.lines.set(line.local_path, stands);
    }
  }
  if (existsSync(withdrawn)) for (const l of linesOf(withdrawn, broken)) got.barred.add(l.local_path);
  tables.set(at, got);
  return got;
}

/** The folders that one ledger asks, each read once: a drive is slow to say again and again that nothing changed. */
type Asked = Map<string, Table>;
/** Why the file of a path is not live, or undefined. `trail` holds the files on the way here: a chain that comes back to one of them is a circle. */
function reasonFor(asked: Asked, at: string, path: string, trail: ReadonlySet<string> = new Set()): Reason | undefined {
  if (!asked.has(at)) asked.set(at, table(at));
  const { lines, barred, files } = asked.get(at)!;
  const line = lines.get(path);
  if (barred.has(path) || (line && withdrawnLine(line))) return 'withdrawn';
  if (!line) return files.length ? 'parent' : 'unfinished';
  if (!line.sha256 || !(Number(line.file_size_bytes) > 0)) return 'unfinished';
  if (line.source_url && closedSite(line.source_url)) return 'closed';
  const key = `${at}\0${path}`;
  if (trail.has(key)) return 'parent';
  const way = new Set(trail).add(key);
  const known = (p: string): boolean => lines.has(p) || barred.has(p);
  const from = (parent: string): Reason | undefined => {
    if (/^https?:\/\//i.test(parent)) return closedSite(parent) ? 'closed' : undefined;
    return reasonFor(asked, at, parent, way);
  };
  for (const parent of parentsOf(line, known)) { const why = from(parent); if (why) return why; }
  for (const source of list(line.copied_from)) {
    if (/^https?:\/\//i.test(source) || known(source)) { const why = from(source); if (why) return why; continue; }
    // The folder of another museum, alone or with the path of the file in it.
    const [folder, ...rest] = source.split('/').filter(Boolean);
    const other = folder && folder !== '..' && folder !== '.' ? join(dirname(at), folder) : undefined;
    const why = other ? reasonFor(asked, other, rest.join('/') || path, way) : 'unfinished';
    if (why) return why === 'parent' ? 'unfinished' : why;
  }
  return undefined;
}

const read = new Map<string, { of: Table; ledger: Ledger }>();

/** Every path of the manifests, live or not. A second call reads the files again only when one of them changed. */
export function ledger(raw: string = RAW): Ledger {
  const of = table(raw);
  const before = read.get(raw);
  if (before?.of === of) return before.ledger;
  const got: Ledger = { files: of.files, live: new Map(), out: new Map(), closedHosts: new Map(), broken: of.broken };
  const at = resolve(raw);
  const asked: Asked = new Map([[at, of]]);
  for (const [path, line] of of.lines) {
    const why = reasonFor(asked, at, path);
    if (!why) { got.live.set(path, line); continue; }
    got.out.set(path, why);
    const host = why === 'closed' && line.source_url ? closedSite(line.source_url)?.[0] : undefined;
    if (host) got.closedHosts.set(host, (got.closedHosts.get(host) ?? 0) + 1);
  }
  // A path of the list of withdrawn lines that no manifest names any more is withdrawn too.
  for (const path of of.barred) if (!of.lines.has(path)) got.out.set(path, 'withdrawn');
  read.set(raw, { of, ledger: got });
  return got;
}

/** The live lines by local path, for the paths that start with one of the given prefixes; all of them when none is given. */
export function liveLines(prefixes: string[] = [''], raw: string = RAW): Map<string, ManifestLine> {
  const { live } = ledger(raw);
  if (prefixes.includes('')) return new Map(live);
  return new Map([...live].filter(([path]) => prefixes.some((p) => path.startsWith(p))));
}

/** The line of a file that a tool needs. It throws when the file has no live line: nothing is taken without one. */
export function liveLine(path: string, raw: string = RAW): ManifestLine {
  const { live, out } = ledger(raw);
  const line = live.get(path);
  if (line) return line;
  const why = { withdrawn: 'its line is withdrawn, or the line of the file that it was made from', unfinished: 'it has no sha256 or no size, or is a copy without a line at its origin, so the file may still be arriving', closed: 'its host, or the host of the file that it was made from, is closed (schema/closed-sites.json)', parent: 'it was made from a file that has no line, or from itself' };
  const reason = out.get(path);
  throw new Error(`${path} is not taken: ${reason ? why[reason] : `no manifest in ${join(raw, 'manifests')} has a line for it`} (decision D75)`);
}

/** The full path of a file of the harvest that has a live line, or that schema/imports.json (`noManifest`) names. */
export function rawFile(path: string, raw: string = RAW): string {
  if (!noManifestFor(path)) liveLine(path, raw);
  return join(raw, path);
}

/** The month of the harvest ("2026-12") from the earliest line, for the `at` of a source reference. */
export function harvestMonth(lines: Iterable<ManifestLine>): string | undefined {
  let min: string | undefined;
  for (const l of lines) if (l.timestamp_utc && (!min || l.timestamp_utc < min)) min = l.timestamp_utc;
  return min?.slice(0, 7);
}
