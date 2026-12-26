// check:deterministic (target T17). A build is a function of the commit. The check builds the site a second time, into a
// folder of its own that it removes again, and compares every file with dist/ by its bytes. It also reads the code of the
// generator for a clock and for chance: two builds in one minute would agree although the page prints the day.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, trackedFiles, type Check, type Problem } from './lib.ts';

/** What tools/deploy/manifest.mjs and the media tools add after the build. */
const AFTER = new Set(['_meta/manifest.json']);
/** The one file that may ask for the day: it does so for a copy of the source without its history, which has no commit to ask. */
const EDITION = 'site/lib/edition.ts';
const VOLATILE = /\bDate\.now\(|\bnew Date\(\s*\)|\bMath\.random\(|\brandomUUID\(|\brandomBytes\(/;

/** The lines of the generator that read a clock or chance. The scripts of the browser (site/scripts/) run on the page of a visitor and may. */
export function volatileLines(file: string, text: string): Problem[] {
  if (!/^site\/.*\.ts$/.test(file) || file.startsWith('site/scripts/') || file === EDITION) return [];
  return text.split('\n').flatMap((line, i) => (VOLATILE.test(line.replace(/\/\/.*$/, '')) ? [{ file, line: i + 1, message: 'the generator reads a clock or chance: two builds of one commit would differ' }] : []));
}

/** The hash of every file below a folder, by its path. */
export function hashes(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of (readdirSync(dir, { recursive: true }) as string[]).sort()) if (statSync(join(dir, f)).isFile()) out.set(f, createHash('sha256').update(readFileSync(join(dir, f))).digest('hex'));
  return out;
}
/** The files in which two builds differ. */
export function differences(first: Map<string, string>, second: Map<string, string>): Problem[] {
  return [...new Set([...first.keys(), ...second.keys()])].filter((f) => !AFTER.has(f) && first.get(f) !== second.get(f)).sort()
    .map((f) => ({ file: `dist/${f}`, message: !first.has(f) ? 'a second build makes this file, and dist/ has it not: build again' : !second.has(f) ? 'a second build does not make this file: build again' : 'a second build writes other bytes' }));
}

export const deterministicCheck: Check = {
  name: 'deterministic',
  about: 'a second build of the same commit writes the same bytes, and the generator reads no clock and no chance',
  run(): Problem[] {
    const lines = trackedFiles().filter((f) => f.startsWith('site/') && f.endsWith('.ts')).flatMap((f) => volatileLines(f, readFileSync(join(ROOT, f), 'utf8')));
    const dist = join(ROOT, 'dist');
    if (!existsSync(join(dist, 'index.html'))) return [...lines, { file: 'dist', message: 'the site is not built; run `npm run build`' }];
    const dir = mkdtempSync(join(tmpdir(), 'museum-build-'));
    try {
      const run = spawnSync(process.execPath, [join(ROOT, 'site', 'build.ts'), '--out', dir], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
      if (run.status !== 0) return [...lines, { file: 'site/build.ts', message: `the second build failed: ${run.stderr.trim().split('\n').slice(-3).join(' ')}` }];
      return [...lines, ...differences(hashes(dist), hashes(dir))];
    } finally { rmSync(dir, { recursive: true, force: true }); }
  },
};
