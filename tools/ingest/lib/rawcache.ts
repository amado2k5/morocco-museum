// Reads a harvested folder of JSON files (one object in each file) through a work file.
// The LaCie is exFAT and slow with many small files: 13,817 Met records took 186 seconds to read on
// 23 December 2026. So each file is read once, reduced to the fields that the ingest uses, and kept in
// `$MUSEUM_WORK/objects/raw/<name>.jsonl` with the hash that the manifest gave for it. A later run reads only the files
// that are new or have another hash (decision D75); set MUSEUM_FRESH=1 to read everything again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { readJsonl } from './jsonl.ts';
import { rawFile } from './manifest.ts';
import { WORK } from './paths.ts';

export type Loaded<T> = { items: { file: string; data: T }[]; read: number; cached: number; unreadable: string[] };

/**
 * These JSON files of the harvest, reduced by `slim`: each path below $MUSEUM_RAW with the hash of its manifest line. The
 * caller names the files from the live lines, so nothing is listed here. `name` names the work file. Files that do
 * not parse are left out and reported.
 */
export function loadJsonFiles<T>(name: string, hashes: ReadonlyMap<string, string>, slim: (raw: any) => T, version = 1): Loaded<T> {
  const cacheDir = join(WORK, 'objects', 'raw');
  const cacheFile = join(cacheDir, `${name}.v${version}.jsonl`);
  const files = [...hashes.keys()].sort();
  const cache = new Map<string, { h?: string; d: T }>();
  if (existsSync(cacheFile) && !process.env.MUSEUM_FRESH) {
    for (const row of readJsonl<{ f: string; h?: string; d: T }>(cacheFile)) cache.set(row.f, row);
  }
  const items: { file: string; data: T }[] = [];
  const rows: { f: string; h: string; d: T }[] = [];
  const unreadable: string[] = [];
  let read = 0;
  let cached = 0;
  for (const path of files) {
    const f = basename(path);
    const h = hashes.get(path)!;
    const kept = cache.get(f);
    let data = kept?.h === h ? kept.d : undefined;
    if (data === undefined) {
      try {
        const text = readFileSync(rawFile(path), 'utf8');
        if (!text.trim()) { unreadable.push(f); continue; }
        data = slim(JSON.parse(text));
        read++;
      } catch { unreadable.push(f); continue; }
    } else cached++;
    items.push({ file: f, data });
    rows.push({ f, h, d: data });
  }
  if (read > 0 || cached !== cache.size) {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cacheFile, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  return { items, read, cached, unreadable };
}

/** Parses RFC 4180 text (quoted fields, doubled quotes, line breaks inside quotes) into rows of fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let i = 0;
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** CSV text as objects keyed by the header row. */
export function csvObjects(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  const head = rows.shift() ?? [];
  return rows.filter((r) => r.length > 1 || r[0] !== '').map((r) => {
    const o: Record<string, string> = {};
    head.forEach((h, i) => { o[h] = r[i] ?? ''; });
    return o;
  });
}
