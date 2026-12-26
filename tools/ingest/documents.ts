// The documents shelf: one source record for each official document of schema/documents.json (decision D70).
//
//   node tools/ingest/documents.ts
//
// It needs no drive: the list holds every value. tools/library/documents.py holds the list against the files and
// builds the index that the citation checker reads. See docs/engineering/10-library-and-citations.md.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeShards } from './lib/jsonl.ts';
import { heldForSafety } from './lib/library.ts';
import { listProblems, officialRecord, type OfficialDocument } from './lib/official-documents.ts';
import { ROOT } from './lib/paths.ts';
import { Registry } from './lib/registry.ts';

const BY = 'ingest/documents';
const read = (name: string) => JSON.parse(readFileSync(join(ROOT, 'schema', name), 'utf8'));
const list = read('documents.json').documents as OfficialDocument[];

const problems = listProblems(list, read('licences.json').classes);
if (problems.length) throw new Error(`schema/documents.json:\n${problems.join('\n')}`);

const registry = Registry.load((rec) => rec.prov.by === BY);
const recs = list.map((d) => officialRecord(d, BY));
for (const rec of recs) {
  if (registry.has(rec.id)) throw new Error(`${rec.id} is already the id of another record: give the document another slug`);
  if (heldForSafety(rec)) throw new Error(`${rec.id} matches the content-safety list (tools/safety/blocked.ts)`);
}
console.log(`documents ${writeShards('source', 'documents', recs)}`);
