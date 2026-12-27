// The Pleiades ids of the records that the museum has already (work order 07): the rows `joined` of schema/ancient.json.
// The tools of Wikidata write the id into the record. A place of Pleiades with no such row has a record of tools/ingest/ancient.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

let known: Map<string, string> | undefined;
/** The Pleiades id of an entity, for the `ext` of its record: `{}` where a reader joined none. */
export function pleiadesOf(q: string, rows?: string[][]): { pleiades?: string } {
  const map = rows ? new Map(rows.map((r) => [r[1]!, r[0]!]))
    : (known ??= new Map((JSON.parse(readFileSync(join(ROOT, 'schema', 'ancient.json'), 'utf8')) as { joined: string[][] }).joined.map((r) => [r[1]!, r[0]!])));
  const id = map.get(q);
  return id ? { pleiades: id } : {};
}

/** For a joined monument, the chapter of the periods that the ancient gazetteer gives it. */
export function joinedChapter(id: string, rows: string[][]): string | undefined {
  return rows.find(([p]) => p === id)?.[1];
}
