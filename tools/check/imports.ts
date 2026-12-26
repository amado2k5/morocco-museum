// check:imports (decision D75). The museum takes a file of the harvest only through a live line of the manifests, and
// data/_imports/ says which lines each tool took. This check needs no drive. It fails when a record names a file that no
// list holds, when a list holds a file that the tool may not take, and when schema/imports.json contradicts itself.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importsFile, noManifestFor, readImports, rowOf, TAKEN_KEYS, type Imports, type Taken } from '../ingest/lib/imports.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { DATA } from '../ingest/lib/paths.ts';
import type { Problem } from './lib.ts';
import { ROOT, type Check } from './lib.ts';

const NAME = 'schema/imports.json';

/** The faults of schema/imports.json itself. */
export function importsFileProblems(f: Imports): string[] {
  const out: string[] = [];
  for (const s of f.order) if (!f.steps[s]) out.push(`the order names the step ${s}, which is not in "steps"`);
  for (const [s, step] of Object.entries(f.steps)) {
    if (!f.order.includes(s)) out.push(`the step ${s} is not in the order`);
    if (!step.run.length && !step.waits) out.push(`the step ${s} has no command and names no work order that brings one`);
    for (const c of step.run) {
      const script = c.split(' ').find((w) => w.startsWith('tools/'));
      if (!script || !existsSync(join(ROOT, script))) out.push(`the step ${s} runs "${c}", which is no tool of this repository`);
    }
  }
  for (const [tool, step] of Object.entries(f.tools)) {
    if (!f.steps[step]?.run.some((c) => new RegExp(`/${tool}\\.(?:ts|py)\\b`).test(c))) out.push(`the step ${step} does not run the tool ${tool}`);
  }
  const seen = new Set<string>();
  for (const r of f.rows) {
    if ([r.tool, r.waits, r.settled].filter(Boolean).length !== 1) out.push(`the row ${r.path} must have a tool, or what it waits for, or why it is settled, and only one of them`);
    if (r.tool && !f.tools[r.tool]) out.push(`the row ${r.path} names the tool ${r.tool}, which is not in "tools"`);
    if (seen.has(r.path)) out.push(`the path ${r.path} has two rows`);
    seen.add(r.path);
  }
  for (const [path, tools, why] of f.noManifest) if (!tools?.length || !why?.trim()) out.push(`${path} in "noManifest" names no tool or no reason`);
  if (!noManifestFor(f.bookIndex, f.noManifest)) out.push(`the book index ${f.bookIndex} has no manifest line, and "noManifest" does not name it`);
  return out;
}

/** The faults of the lists: a line that is not in the form, or a file that the tool may not take. */
export function listProblems(lists: Map<string, Taken[]>, f: Imports): Problem[] {
  const out: Problem[] = [];
  for (const [tool, taken] of lists) {
    const file = `data/_imports/${tool}.jsonl`;
    if (!f.tools[tool]) { out.push({ file, message: `${NAME} names no tool ${tool}` }); continue; }
    taken.forEach((t, i) => {
      const at = (message: string) => out.push({ file, line: i + 1, message });
      if (Object.keys(t).join() !== TAKEN_KEYS || [t.l, t.c, t.s].some((x) => typeof x !== 'string') || !t.p || !/^[0-9a-f]{16}$/.test(t.h) || (t.t !== '' && Number.isNaN(Date.parse(t.t)))) at('is not {"p": path, "h": 16 signs of the sha256, "l": licence, "c": class, "s": status, "t": time}');
      if (i && !(taken[i - 1]!.p < t.p)) at(`${t.p} is not in the order of the paths, or stands twice`);
      const row = rowOf(t.p ?? '', f.rows);
      if (row?.settled) at(`${t.p} is of a source that the museum does not take: ${row.settled}`);
      else if (row?.tool !== tool) at(`${NAME} does not give ${t.p} to the tool ${tool}`);
    });
  }
  return out;
}

/** The files and folders of the harvest that a record names: the volumes of a source, its other scans, the file of a document. */
export function pathsOf(rec: { x?: unknown }): string[] {
  const x = rec.x as { vols?: { f?: string }[]; other?: unknown } | undefined;
  const found = [...(x?.vols ?? []).map((v) => v.f)];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') for (const [k, w] of Object.entries(v)) { if (k === 'f' && typeof w === 'string') found.push(w); else walk(w); }
  };
  walk(x?.other);
  return found.filter((f): f is string => typeof f === 'string' && f !== '');
}

/** The records that name a file which no list holds. A folder is held when a file in it is. */
export function recordProblems(recs: Iterable<{ id: string; x?: unknown }>, lists: Map<string, Taken[]>, f: Imports): string[] {
  const held = new Set<string>();
  // One form of the letters for both: the file system of a Mac writes an accent as a sign of its own.
  for (const t of [...lists.values()].flat()) for (let p = t.p.normalize('NFC'); p.includes('/'); p = p.slice(0, p.lastIndexOf('/'))) held.add(p);
  const out: string[] = [];
  for (const r of recs) {
    for (const path of pathsOf(r)) {
      if (!held.has(path.normalize('NFC').replace(/\/$/, '')) && !noManifestFor(path, f.noManifest)) out.push(`${r.id} names ${path}, which is in no list of data/_imports/`);
    }
  }
  return out;
}

export const importsCheck: Check = {
  name: 'imports',
  about: 'every file of the harvest that a record names was taken through a live line of the manifests (data/_imports/), and no list holds a file of a source that the museum does not take',
  run(): Problem[] {
    const f = importsFile();
    const lists = readImports(join(DATA, '_imports'));
    return [
      ...importsFileProblems(JSON.parse(readFileSync(join(ROOT, NAME), 'utf8')) as Imports).map((message) => ({ file: NAME, message })),
      ...Object.keys(f.tools).filter((t) => !lists.has(t)).map((t) => ({ file: `data/_imports/${t}.jsonl`, message: 'the list is missing: the tool has not run since decision D75' })),
      ...listProblems(lists, f),
      ...recordProblems(allRecords(['source']), lists, f).map((message) => ({ file: 'data/source', message })),
    ];
  },
};
