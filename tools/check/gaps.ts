// The check `gaps`: every well-known subject of schema/gaps.json is a record of the museum, or has a written reason.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gapProblems, gapsFile, type RecordKeys } from '../ingest/lib/gaps.ts';
import { fixesFile } from '../ingest/lib/fixes.ts';
import { importsFile } from '../ingest/lib/imports.ts';
import { classFolders } from '../ingest/lib/jsonl.ts';
import { typesFile } from '../ingest/lib/leftout.ts';
import { ROOT, type Check } from './lib.ts';

/** The records of today, by their id and by their Wikidata id. */
export function recordKeys(): RecordKeys {
  const keys: RecordKeys = { ids: new Set(), byWikidata: new Map(), joined: new Map(), byNumber: new Map() };
  const data = join(ROOT, 'data');
  for (const cls of classFolders(data)) {
    if (cls === 'media' || cls === 'source') continue;
    for (const f of readdirSync(join(data, cls)).sort()) {
      if (!f.endsWith('.jsonl')) continue;
      for (const line of readFileSync(join(data, cls, f), 'utf8').split('\n')) {
        const id = /^\{"id":"([^"]+)"/.exec(line)?.[1];
        if (!id) continue;
        keys.ids.add(id);
        // An object stands in the list by the number of its holder when it has no Wikidata id.
        if (cls === 'object') for (const [k, v] of Object.entries((JSON.parse(line) as { ext?: Record<string, string> }).ext ?? {})) if (k !== 'wikidata') keys.byNumber!.set(`${k}:${v}`, id);
        // Few lines are read as a whole: only those that hold a Wikidata id of their own.
        const q = line.includes('"wikidata":"Q') ? (JSON.parse(line) as { ext?: { wikidata?: string } }).ext?.wikidata : undefined;
        if (q && !keys.byWikidata.has(q)) keys.byWikidata.set(q, id);
      }
    }
  }
  // Two entities of one subject, and an entity that a record of another source stands for.
  for (const r of typesFile().same ?? []) keys.joined.set(r[0]!, r[2]!);
  for (const r of fixesFile().wikidataOf) keys.joined.set(r[2]!, r[0]!);
  keys.shelf = new Set(readFileSync(join(ROOT, 'schema', 'documents.json'), 'utf8').match(/PMC\d+/g) ?? []);
  // A set of research data that a tool reads, that a page waits for or that a source record describes is used.
  const imports = importsFile();
  const folders = (paths: string[]) => new Set(paths.flatMap((p) => /^datasets\/((?:zenodo|mendeley|huggingface)\/[a-z0-9-]+)\/$/.exec(p)?.[1] ?? []));
  const paths = [...imports.rows.filter((r) => !r.settled).map((r) => r.path), ...Object.values(imports.records ?? {}).map((r) => r.path ?? '')];
  keys.data = folders(paths);
  keys.settledData = folders(imports.rows.filter((r) => r.settled).map((r) => r.path));
  return keys;
}

export const gapsCheck: Check = {
  name: 'gaps',
  about: 'every well-known subject of the list is a record, or has a written reason (schema/gaps.json)',
  run: () => gapProblems(gapsFile(), recordKeys()).map((message) => ({ file: 'schema/gaps.json', message })),
};
