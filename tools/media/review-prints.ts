// Writes the fingerprint (sha256) of each reviewed picture into its line in schema/media-review/<source>.json, read from the file itself in
// the harvest. A line holds for the bytes that a person looked at: when the file has other bytes, the line is no line until a person looks again.
//   node tools/media/review-prints.ts                 gives a fingerprint to each line that has none, and compares the others
//   node tools/media/review-prints.ts --again <id> …  after a new look at these pictures: their lines take the fingerprint of the file of today
// A fingerprint is never typed by hand. A line whose file is not on this machine stays as it is and is listed.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { REVIEW_DIR, reviewShapeProblems, type ReviewFile } from '../ingest/lib/media-review.ts';
import { RAW } from '../ingest/lib/paths.ts';
import { loadProbe } from './lib/probe.ts';

export type Printed = { written: string[]; same: string[]; missing: string[]; changed: { id: string; why: string }[] };

/**
 * Gives the lines of one file their fingerprints, in place. `bytesOf` is the fingerprint of the file of a picture today, or nothing when it is not
 * on this machine; `recorded` is the one that its media record holds. A line that has no fingerprint yet takes none when the record knows the
 * picture by other bytes: then nobody can say which of the two was looked at.
 */
export function printLines(file: ReviewFile, bytesOf: (id: string) => string | undefined, recorded: (id: string) => string | undefined, again: ReadonlySet<string> = new Set()): Printed {
  const out: Printed = { written: [], same: [], missing: [], changed: [] };
  for (const l of file.pictures ?? []) {
    const now = bytesOf(l.id), known = l.sha256 ?? recorded(l.id);
    if (!now) out.missing.push(l.id);
    else if (l.sha256 === now) out.same.push(l.id);
    else if (known !== undefined && known !== now && !again.has(l.id)) out.changed.push({ id: l.id, why: l.sha256 ? 'the file has changed since its review' : 'the media record knows the picture by other bytes' });
    else { l.sha256 = now; out.written.push(l.id); }
  }
  return out;
}

function main(): void {
  const args = process.argv.slice(2);
  const again = new Set(args.slice(1));
  if (args.length && (args[0] !== '--again' || !again.size)) throw new Error('the tool knows only --again <id> …');
  const probe = loadProbe();
  const recorded = new Map<string, string>();
  for (const r of allRecords(['media'])) if (typeof r.x?.sha256 === 'string') recorded.set(r.id, r.x.sha256);
  const bytesOf = (id: string): string | undefined => {
    const path = probe.get(id.slice('media/'.length).replace('-', '/'))?.path;
    const file = path && join(RAW, path);
    return file && existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : undefined;
  };
  const met = new Set<string>();
  for (const name of readdirSync(REVIEW_DIR).filter((f) => f.endsWith('.json')).sort()) {
    const at = join(REVIEW_DIR, name), text = readFileSync(at, 'utf8');
    const file = JSON.parse(text) as ReviewFile;
    const wrong = reviewShapeProblems(name, file);
    if (wrong.length) throw new Error(wrong.join('\n'));
    for (const l of file.pictures ?? []) met.add(l.id);
    const got = printLines(file, bytesOf, (id) => recorded.get(id), again);
    if (got.written.length) writeFileSync(at, `${JSON.stringify(file, null, 2)}\n`);
    console.log(`${name}: ${file.pictures?.length ?? 0} lines; ${got.written.length} fingerprints written, ${got.same.length} as they were`);
    for (const id of got.missing) console.log(`  its file is not on this machine, the line stays: ${id}`);
    for (const c of got.changed) console.log(`  look again: ${c.id}: ${c.why}`);
  }
  const unknown = [...again].filter((id) => !met.has(id));
  if (unknown.length) throw new Error(`--again names no line of the review: ${unknown.join(', ')}`);
}

if (import.meta.main) main();
