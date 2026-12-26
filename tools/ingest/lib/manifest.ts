// The one reader of the harvest manifests (decision D75). The ground work writes one line for every file it keeps:
// where the file lies, where it came from, its licence, its sha256. This module says which lines are live, and no
// tool of the museum reads a manifest, or takes a file of the drive, in another way. tools/ingest/lib/manifest.py
// holds the same rules for the tools in Python; tests/imports.test.ts gives both the same lines and compares them.
//
// A line is live when all of this holds:
//   - it is the last line for its `local_path`, in all files manifests/harvest_manifest*.jsonl in the order of their
//     names, without harvest_manifest.classified.jsonl (an older copy of the big file, with classes);
//   - it has a `sha256` and a size above 0 (without them the file may still be arriving);
//   - it is not withdrawn: not by its own words, and its path is not in manifests/withdrawn.jsonl;
//   - the host that gave the file is not closed (schema/closed-sites.json);
//   - the file that it was made from is live by the rules above. This is followed one step.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { closedSite } from './closed.ts';
import { noManifestFor } from './imports.ts';
import { RAW } from './paths.ts';

export type ManifestLine = {
  source: string; source_id?: string; local_path: string; source_url?: string; license?: string; license_class?: string;
  sha256?: string; file_size_bytes?: number; timestamp_utc?: string; kind?: string; credit?: string; title?: string;
  withdrawn?: boolean; status?: string; made_from?: string; derived_from?: string; note?: string;
};

/** Why a path is not live. */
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

/** What a line says it was made from: a path of the harvest or an address, or nothing. `known` tells a path in a note from other words. */
export function parentOf(line: ManifestLine, known: (path: string) => boolean): string | undefined {
  const named = line.derived_from ?? line.made_from;
  if (typeof named === 'string' && named) return named;
  if (typeof line.note !== 'string') return undefined;
  return line.note.split(/[\s"'()<>,;]+/).map((w) => w.replace(/[.:]+$/, '')).find((w) => w.includes('/') && w !== line.local_path && known(w));
}

const read = new Map<string, { stamp: string; ledger: Ledger }>();

/** Every path of the manifests, live or not. A second call reads the files again only when one of them changed. */
export function ledger(raw: string = RAW): Ledger {
  const files = manifestFiles(raw);
  const list = join(raw, 'manifests', 'withdrawn.jsonl');
  const stamp = [...files.map((f) => join(raw, 'manifests', f)), ...(existsSync(list) ? [list] : [])].map((f) => { const s = statSync(f); return `${f}:${s.size}:${s.mtimeMs}`; }).join('|');
  const before = read.get(raw);
  if (before?.stamp === stamp) return before.ledger;

  const got: Ledger = { files, live: new Map(), out: new Map(), closedHosts: new Map(), broken: 0 };
  const broken = () => { got.broken++; };
  const last = new Map<string, ManifestLine>();
  // The last line for a path stands. It also takes the last place, so that the order is the order of the lines that stand.
  for (const f of files) for (const line of linesOf(join(raw, 'manifests', f), broken)) { last.delete(line.local_path); last.set(line.local_path, line); }
  const barred = new Set(existsSync(list) ? linesOf(list, broken).map((l) => l.local_path) : []);

  const own = (line: ManifestLine): Reason | undefined => {
    if (barred.has(line.local_path) || line.withdrawn === true || line.license_class === 'withdrawn' || line.status === 'withdrawn') return 'withdrawn';
    if (!line.sha256 || !(Number(line.file_size_bytes) > 0)) return 'unfinished';
    return line.source_url && closedSite(line.source_url) ? 'closed' : undefined;
  };
  const parentGone = (line: ManifestLine): boolean => {
    const parent = parentOf(line, (path) => last.has(path) || barred.has(path));
    if (!parent) return false;
    if (/^https?:\/\//.test(parent)) return closedSite(parent) !== undefined;
    const from = last.get(parent);
    return !from || own(from) !== undefined;
  };
  for (const [path, line] of last) {
    const why = own(line) ?? (parentGone(line) ? 'parent' : undefined);
    if (!why) { got.live.set(path, line); continue; }
    got.out.set(path, why);
    if (why === 'closed') { const host = closedSite(line.source_url!)![0]!; got.closedHosts.set(host, (got.closedHosts.get(host) ?? 0) + 1); }
  }
  // A path of the list of withdrawn lines that no manifest names any more is withdrawn too.
  for (const path of barred) if (!last.has(path)) got.out.set(path, 'withdrawn');
  read.set(raw, { stamp, ledger: got });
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
  const why = { withdrawn: 'its line is withdrawn', unfinished: 'its line has no sha256 or no size, so the file may still be arriving', closed: 'its host is closed (schema/closed-sites.json)', parent: 'it was made from a file that is not live' };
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
