// A holder of the harvest that gives the museum no object, and the figures of its row in schema/gaps.json (`holders`).
//   node tools/ingest/objects/holder-gap.ts          prints the figures, and every row that a rule ties
//   node tools/ingest/objects/holder-gap.ts --write  writes the figures into the row
//
// The catalogue is read whole, and the tie of decision D71 is asked of every row (`objectTie`). Nobody types these figures.
// When a row is tied, the holder is no gap: it needs a tool of its own, and the check `gaps` says so. Needs MUSEUM_RAW.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { csvRows } from '../lib/csv.ts';
import { gapsFile, gapsText } from '../lib/gaps.ts';
import { allRecords } from '../lib/jsonl.ts';
import { liveLines } from '../lib/manifest.ts';
import { RAW, ROOT } from '../lib/paths.ts';
import { objectTie, TieNames, type TieFields } from '../lib/ties.ts';
import { CATALOGUE, waltersFields } from './walters.ts';

/** The catalogues that this tool can read. The Walters was a gap until the old spelling "Tangiers" tied one of its rows; its tool is walters.ts. */
const HOLDERS: Record<string, { file: string; fields: (r: Record<string, string>) => TieFields; title: (r: Record<string, string>) => string }> = {
  walters: { file: CATALOGUE, fields: waltersFields, title: (r) => `${r.ObjectID}\t${r.Title}` },
};

function main(): void {
  const gaps = gapsFile();
  const names = new TieNames(allRecords(['place', 'land', 'state', 'person']));
  for (const row of gaps.holders ?? []) {
    const h = HOLDERS[row.holder];
    if (!h) throw new Error(`schema/gaps.json (holders): this tool cannot read the holder ${row.holder}`);
    // The catalogue by its live line, and the pictures: every live line of the holder that is a picture.
    const lines = liveLines([`museums/${row.holder}/`, `images/${row.holder}/`]);
    if (!lines.has(h.file)) throw new Error(`the manifests have no live line for ${h.file}: set MUSEUM_RAW. Nothing was written.`);
    const rows = csvRows(readFileSync(join(RAW, h.file), 'utf8'));
    let tied = 0;
    for (const r of rows) {
      const tie = objectTie(h.fields(r), names);
      if (tie) { tied++; console.log(`  tied by ${tie.letter}: ${h.title(r)}\t${tie.tie}`); }
    }
    row.has = { rows: rows.length, tied, pictures: [...lines.keys()].filter((p) => /\.(?:jpe?g|png|tiff?|webp)$/i.test(p)).length };
    console.log(`${row.name}: ${JSON.stringify(row.has)}`);
  }
  if (process.argv.includes('--write')) writeFileSync(join(ROOT, 'schema', 'gaps.json'), gapsText(gaps));
}

if (import.meta.main) main();
