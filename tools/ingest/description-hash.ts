// Writes the hash of the stored English description (`x.dh`) into every record of data/ that is made from an entity of
// Wikidata, without a new ingest run. A new run writes it itself (writeShards). No other key of a record changes.
//
//   node tools/ingest/description-hash.ts [--dry-run]      reads $MUSEUM_WORK/wd/compact.jsonl
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { entityOf, storedDescriptions, withHash } from './lib/description-hash.ts';
import { inOrder } from './lib/jsonl.ts';
import { DATA } from './lib/paths.ts';
import type { Rec } from './lib/types.ts';

const dry = process.argv.includes('--dry-run');
const files = readdirSync(DATA, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.jsonl')).sort()
  .map((f) => ({ path: join(DATA, f), lines: readFileSync(join(DATA, f), 'utf8').split('\n') }));
const wanted = new Set(files.flatMap((f) => f.lines.filter(Boolean).map((l) => entityOf(JSON.parse(l) as Rec))).filter((q): q is string => q !== undefined));
const stored = storedDescriptions(wanted);
if (!stored) throw new Error('the stored entities of Wikidata are not on this machine ($MUSEUM_WORK/wd/compact.jsonl)');
let changed = 0;
for (const { path, lines } of files) {
  const next = lines.map((l) => {
    if (!l) return l;
    const r = JSON.parse(l) as Rec;
    const w = withHash(r, stored);
    return w === r ? l : inOrder(w);
  });
  const n = next.filter((l, i) => l !== lines[i]).length;
  changed += n;
  if (n && !dry) writeFileSync(path, next.join('\n'));
}
console.log(`${changed} record(s) changed; ${wanted.size} entities, ${wanted.size - stored.size} of them not stored${dry ? ' (dry run: nothing written)' : ''}`);
