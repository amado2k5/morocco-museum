// Runs every object ingest tool, one after the other.
//   node tools/ingest/objects/run.ts        all sources
//   node tools/ingest/objects/run.ts met    some sources
// Each tool is a program of its own, so each starts with the records that the tools before it wrote.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// One tool for each holder, and only holders whose hosts allow the harvest (decisions D63 and D71).
export const SOURCES: string[] = ['met', 'aic', 'cleveland', 'mia', 'princeton', 'nga', 'berlin', 'walters'];

function main(): void {
  const asked = process.argv.slice(2);
  const unknown = asked.filter((s) => !SOURCES.includes(s));
  if (unknown.length) {
    console.error(`Unknown source: ${unknown.join(', ')}. Sources: ${SOURCES.join(', ')}.`);
    process.exit(2);
  }
  let failed = 0;
  for (const s of asked.length ? SOURCES.filter((x) => asked.includes(x)) : SOURCES) {
    const r = spawnSync(process.execPath, [join(import.meta.dirname, `${s}.ts`)], { stdio: 'inherit' });
    if (r.status !== 0) { failed++; console.error(`${s}: the tool ended with status ${r.status}`); }
  }
  process.exit(failed ? 1 : 0);
}

if (import.meta.main) main();
