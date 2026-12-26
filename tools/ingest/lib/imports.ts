// What the museum imports from the harvest, and what it has imported (decision D75). `schema/imports.json` says which
// tool takes which files, in which order the tools run, and what the files are for that no tool takes yet. The lists
// data/_imports/<tool>.jsonl say which lines each tool took when it last ran. tools/ingest/lib/manifest.py writes the
// lists of the tools in Python in the same form.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Ledger, ManifestLine } from './manifest.ts';
import { DATA, ROOT } from './paths.ts';

/** A step of the ingest: the commands that it runs, or the work order that brings its tool. */
export interface Step { run: string[]; waits?: string }
/** The files under a path: the tool that takes them, or why none does. The longest path that fits a file counts. */
export interface Row { path: string; tool?: string; waits?: string; settled?: string }
export interface RecordLink { path?: string; settled?: string; says?: [file: string, sentence: string][] }
export interface Imports {
  bookIndex: string;
  order: string[];
  steps: Record<string, Step>;
  /** The step in which each tool runs that writes a list. */
  tools: Record<string, string>;
  rows: Row[];
  /** The file or the folder of the harvest that a record stands on, by the source that it names. */
  origins: Record<string, string>;
  /** A record that names no file: the path that it describes or why it has none, and where the repository states the licence when no line does. */
  records?: Record<string, RecordLink>;
  /** Inputs that have no manifest line by their nature: the path, the tools that read it, the reason. */
  noManifest: [string, string[], string][];
}

/**
 * A line of a list: the local path, the first 16 signs of the sha256, the licence statement (the sentence, and the
 * `rights` that the archive gives), the licence class, the status, the time of the line.
 */
export interface Taken { p: string; h: string; l: string; c: string; s: string; t: string }
export const TAKEN_KEYS = 'p,h,l,c,s,t';

/** The folder of the lists. MUSEUM_IMPORTS names another one for a run that only tries a tool. */
export const LISTS = process.env.MUSEUM_IMPORTS ?? join(DATA, '_imports');
const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

let file: Imports | undefined;
export function importsFile(): Imports {
  file ??= JSON.parse(readFileSync(join(ROOT, 'schema', 'imports.json'), 'utf8')) as Imports;
  return file;
}

/** The row for a file: the one with the longest path that the file's path starts with. */
export function rowOf(path: string, rows: Row[] = importsFile().rows): Row | undefined {
  let best: Row | undefined;
  for (const r of rows) if (path.startsWith(r.path) && (!best || r.path.length > best.path.length)) best = r;
  return best;
}

/** True for a file of the drive that has no manifest line by its nature. A path with a slash at its end stands for its folder; `folder/*.json` for the files of that type under a folder. */
export function noManifestFor(path: string, list: Imports['noManifest'] = importsFile().noManifest): boolean {
  return list.some(([name]) => {
    const [head, tail] = name.split('*');
    if (tail !== undefined) return path.startsWith(head!) && path.endsWith(tail);
    return name.endsWith('/') ? path.startsWith(name) : path === name;
  });
}

/** An e-mail address in a sentence of a holder: the lists are in git, and an address of a person does not go there. */
export const MAIL = /[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu;

export function takenOf(line: Pick<ManifestLine, 'local_path' | 'sha256' | 'timestamp_utc' | 'license' | 'rights' | 'license_class' | 'status'>): Taken {
  return {
    p: line.local_path, h: (line.sha256 ?? '').slice(0, 16), l: [line.license, line.rights].filter(Boolean).join(' | ').replace(MAIL, '(e-mail)'),
    c: line.license_class ?? '', s: line.status ?? '', t: line.timestamp_utc ?? '',
  };
}

/** True when a line says something else than when it was taken: other bytes, another licence or another status. Its time alone says nothing. */
export const differs = (a: Taken, b: Taken): boolean => a.h !== b.h || a.l !== b.l || a.c !== b.c || a.s !== b.s;

/** Writes the list of a tool: the lines that it took in this run. Call it at the end of the run, after the records are written. */
export function writeImports(tool: string, lines: Iterable<ManifestLine>, dir: string = LISTS): number {
  if (!importsFile().tools[tool]) throw new Error(`schema/imports.json (tools) does not name the tool ${tool}`);
  const all = new Map([...lines].map((l) => [l.local_path, takenOf(l)]));
  for (const p of all.keys()) if (rowOf(p)?.tool !== tool) throw new Error(`${tool} took ${p}, and schema/imports.json (rows) does not give it that file`);
  const text = [...all.values()].sort((a, b) => byCode(a.p, b.p)).map((x) => JSON.stringify(x) + '\n').join('');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${tool}.jsonl`), text);
  console.log(`imports: ${tool} took ${all.size} line(s) of the harvest manifests`);
  return all.size;
}

/** The lists in git, by tool. */
export function readImports(dir: string = LISTS): Map<string, Taken[]> {
  const out = new Map<string, Taken[]>();
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort() : []) {
    out.set(f.slice(0, -6), readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Taken));
  }
  return out;
}

export interface ToolPlan { tool: string; step: string; new: string[]; changed: string[]; gone: string[]; unchanged: number }
export interface Plan {
  tools: ToolPlan[];
  /** The live files that no row names: a new source is the builder's decision. */
  noTool: string[];
  /** The live files that wait for a work order, and those that need no tool, by the path of their row. */
  waiting: { path: string; what: string; files: number }[];
  settled: { path: string; what: string; files: number }[];
  /** The steps that must run, in order. */
  steps: string[];
}

/** Compares the live lines with the lists of what was imported. */
export function planOf(live: Map<string, ManifestLine>, lists: Map<string, Taken[]>, imports: Imports = importsFile()): Plan {
  const owned = new Map<string, Map<string, Taken>>(Object.keys(imports.tools).map((t) => [t, new Map()]));
  const counts = new Map<Row, number>();
  const noTool: string[] = [];
  for (const [path, line] of live) {
    const row = rowOf(path, imports.rows);
    if (!row) noTool.push(path);
    else if (row.tool) owned.get(row.tool)?.set(path, takenOf(line));
    else counts.set(row, (counts.get(row) ?? 0) + 1);
  }
  const tools = Object.entries(imports.tools).map(([tool, step]): ToolPlan => {
    const mine = owned.get(tool)!;
    const had = new Map((lists.get(tool) ?? []).map((t) => [t.p, t]));
    const p: ToolPlan = { tool, step, new: [], changed: [], gone: [], unchanged: 0 };
    for (const [path, now] of mine) {
      if (!had.has(path)) p.new.push(path);
      else if (differs(had.get(path)!, now)) p.changed.push(path);
      else p.unchanged++;
    }
    for (const path of had.keys()) if (!mine.has(path)) p.gone.push(path);
    for (const l of [p.new, p.changed, p.gone]) l.sort(byCode);
    return p;
  }).sort((a, b) => imports.order.indexOf(a.step) - imports.order.indexOf(b.step) || byCode(a.tool, b.tool));
  const starts = tools.filter((t) => t.new.length + t.changed.length + t.gone.length).map((t) => imports.order.indexOf(t.step));
  const part = (key: 'waits' | 'settled') => imports.rows.filter((r) => r[key] && counts.has(r)).map((r) => ({ path: r.path, what: r[key]!, files: counts.get(r)! })).sort((a, b) => byCode(a.path, b.path));
  return { tools, noTool: noTool.sort(byCode), waiting: part('waits'), settled: part('settled'), steps: starts.length ? imports.order.slice(Math.min(...starts)) : [] };
}

/**
 * What the last plan saw, in git beside the lists (data/_imports/_state.json), so that a machine without the drive can
 * say whether the lists are up to date: the hash of each manifest, and for each tool the hash of its list and how many
 * lines were new, changed and gone; and for each record that describes a path, what the lines under it say of the licence.
 */
export interface State { v: 1; manifests: Record<string, string>; tools: Record<string, { list: string; new: number; changed: number; gone: number }>; links?: Record<string, Link> }
/** The live lines under the path of a record (`records`): how many, and each licence sentence with the class of its lines. */
export interface Link { path: string; lines: number; says: { l: string; c: string }[] }
export const STATE = '_state.json';
const hash16 = (file: string): string => (existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16) : '');

export function linksOf(live: Map<string, ManifestLine>, records: Imports['records'] = importsFile().records): Record<string, Link> {
  const out: Record<string, Link> = {};
  for (const [id, { path }] of Object.entries(records ?? {})) {
    if (!path) continue;
    const lines = [...live.values()].filter((l) => (path.endsWith('/') ? l.local_path.startsWith(path) : l.local_path === path)).map(takenOf);
    const says = new Map(lines.map((t) => [`${t.l}\n${t.c}`, { l: t.l, c: t.c }]));
    if (lines.length) out[id] = { path, lines: lines.length, says: [...says].sort(([a], [b]) => byCode(a, b)).map(([, s]) => s) };
  }
  return out;
}

export function writeState(raw: string, got: Pick<Ledger, 'files' | 'live'>, plan: Plan, dir: string = LISTS): State {
  const names = [...got.files, ...(existsSync(join(raw, 'manifests', 'withdrawn.jsonl')) ? ['withdrawn.jsonl'] : [])];
  const state: State = {
    v: 1, manifests: Object.fromEntries(names.map((f) => [f, hash16(join(raw, 'manifests', f))])),
    tools: Object.fromEntries(plan.tools.map((t) => [t.tool, { list: hash16(join(dir, `${t.tool}.jsonl`)), new: t.new.length, changed: t.changed.length, gone: t.gone.length }])),
    links: linksOf(got.live),
  };
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, STATE), JSON.stringify(state, null, 1) + '\n');
  return state;
}

/** Why the lists are not up to date with the newest manifests that the last plan saw. Empty: they are. */
export function stateProblems(dir: string = LISTS, tools: string[] = Object.keys(importsFile().tools)): string[] {
  if (!existsSync(join(dir, STATE))) return ['nobody has compared the lists with the manifests of the harvest: run `npm run import:plan` on the machine with the drive'];
  const state = JSON.parse(readFileSync(join(dir, STATE), 'utf8')) as State;
  return tools.flatMap((tool) => {
    const t = state.tools[tool];
    if (!t) return [`the last plan did not know the tool ${tool}: run \`npm run import:plan\``];
    if (t.list !== hash16(join(dir, `${tool}.jsonl`))) return [`the list of ${tool} is not the one that the last plan compared: run \`npm run import:plan\``];
    const open = (['new', 'changed', 'gone'] as const).filter((k) => t[k]).map((k) => `${t[k]} ${k}`);
    return open.length ? [`the list of ${tool} is older than the newest manifests: ${open.join(', ')}; run \`npm run import:new\``] : [];
  });
}

/** What the last plan saw of the lines under the paths of `records`. */
export const linksIn = (dir: string = LISTS): Record<string, Link> => (existsSync(join(dir, STATE)) ? (JSON.parse(readFileSync(join(dir, STATE), 'utf8')) as State).links ?? {} : {});
