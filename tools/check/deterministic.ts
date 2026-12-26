// A build is a function of the commit (target T17, decision D77): two builds give the same files, byte for byte.
//
//   npm run check:deterministic      builds the whole site twice into two folders of the system's scratch place, with
//                                    the files that the build writes to derived/, and compares every file
//
// It costs two builds, so it is a command of its own and no part of `npm run check`; the workflow `validate` runs it. The
// second build runs in another time zone and with another locale, so that a page that asks the machine for either is found.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib.ts';

const MAX_SHOWN = 20;

/** The files of a folder, by their path in it, each with the hash of its bytes. */
export function hashes(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' }).sort()) {
    const full = join(dir, f);
    if (statSync(full).isFile()) out.set(f, createHash('sha256').update(readFileSync(full)).digest('hex'));
  }
  return out;
}

/** The files in which two builds differ, in the order of their names. */
export function differences(a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): string[] {
  const out: string[] = [];
  for (const f of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    if (!b.has(f)) out.push(`${f}: only the first build made it`);
    else if (!a.has(f)) out.push(`${f}: only the second build made it`);
    else if (a.get(f) !== b.get(f)) out.push(`${f}: the bytes differ`);
  }
  return out;
}

/** Where two texts part: the line, and what each says there. */
export function firstDifference(a: string, b: string): string {
  const p = a.split('\n'), q = b.split('\n');
  const i = p.findIndex((line, k) => line !== q[k]);
  const at = i < 0 ? p.length : i;
  const x = p[at] ?? '', y = q[at] ?? '';
  let c = 0;
  while (c < x.length && x[c] === y[c]) c++;
  const cut = (s: string) => JSON.stringify(s.slice(Math.max(0, c - 30), c + 60));
  return `line ${at + 1}: ${cut(x)} and ${cut(y)}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const scratch = mkdtempSync(join(tmpdir(), 'deterministic-'));
  let code = 0;
  try {
    const start = performance.now();
    const build = (name: string, env: Record<string, string>): Map<string, string> => {
      const dir = join(scratch, name);
      const r = spawnSync(process.execPath, [join(ROOT, 'site', 'build.ts'), '--out', join(dir, 'dist'), '--derived', join(dir, 'derived')],
        { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 28 });
      if (r.status !== 0) throw new Error(`the ${name} build failed:\n${r.stderr}`);
      return hashes(dir);
    };
    const first = build('first', { TZ: 'UTC', LANG: 'C' });
    const second = build('second', { TZ: 'Pacific/Kiritimati', LANG: 'fr_FR.UTF-8' });
    const found = differences(first, second);
    if (!first.size) throw new Error('the build made no file');
    for (const line of found.slice(0, MAX_SHOWN)) {
      const f = line.slice(0, line.lastIndexOf(': '));
      const text = /\.(?:html|json|xml|txt|css|js|svg)$/.test(f) && first.has(f) && second.has(f);
      console.log(`DIFFERS  ${line}${text ? `; ${firstDifference(readFileSync(join(scratch, 'first', f), 'utf8'), readFileSync(join(scratch, 'second', f), 'utf8'))}` : ''}`);
    }
    if (found.length > MAX_SHOWN) console.log(`… and ${found.length - MAX_SHOWN} more`);
    const s = Math.round((performance.now() - start) / 100) / 10;
    console.log(found.length ? `\n${found.length} of ${first.size} files differ between two builds of one commit (${s} s).` : `Two builds gave the same ${first.size} files, byte for byte (${s} s).`);
    code = found.length ? 1 : 0;
  } catch (err) {
    console.error((err as Error).message);
    code = 1;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  process.exit(code);
}
