// Applies the current rules of tidy() to the records that are already in git, without a new ingest run.
// Use it after a change of tidy(). It rewrites only the lines that change and prints how many.
//
//   node tools/ingest/retidy.ts [--dry-run]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { recordLine } from './lib/jsonl.ts';
import type { Rec } from './lib/types.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const DATA = join(ROOT, 'data');
const dry = process.argv.includes('--dry-run');
let changed = 0, files = 0, theirs = 0;
for (const cls of readdirSync(DATA).sort()) {
  if (cls.startsWith('.')) continue;
  for (const f of readdirSync(join(DATA, cls)).sort()) {
    if (!f.endsWith('.jsonl') || f.startsWith('.')) continue;
    const path = join(DATA, cls, f);
    const lines = readFileSync(path, 'utf8').split('\n');
    let touched = false;
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i]) continue;
      const rec = JSON.parse(lines[i]) as Rec;
      // A record of islam.museum is written by tools/ingest/islam-museum.ts alone (decision D73).
      if (rec.own === 'im') { theirs++; continue; }
      const next = recordLine(rec);
      if (next !== lines[i]) {
        if (changed < 12) console.log(`${cls}/${f}:${i + 1}  ${JSON.parse(next).id}`);
        lines[i] = next; touched = true; changed++;
      }
    }
    if (touched) { files++; if (!dry) writeFileSync(path, lines.join('\n')); }
  }
}
console.log(`${changed} record(s) changed in ${files} file(s)${dry ? ' (dry run: nothing written)' : ''}; ${theirs} record(s) of islam.museum not touched`);
