// No script has a road of its own around the guard (tools/lib/guard.py for the museum, scripts/common.py for the harvest; decisions D69 and D75). The test reads the
// source of every Python and shell file under scripts/ and tools/. A network call passes only when the same function
// (Python) or the lines just before it (shell) ask the guard. A request through guard.open_url, common.fetch or common.open_url is
// no network call of the script: the guard asks itself.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';

/** Files that may call the network without asking, each with its reason. None today. */
const EXCEPT: Record<string, string> = {};

const CALL = /urlopen\(|urlretrieve\(|build_opener\(|OpenerDirector|\brequests\.(?:get|post|put|patch|delete|head|options|request|session|Session)\b|http\.client|\bsocket\.|\bcurl |\bwget |["'](?:curl|wget)["']|\bgit clone |["']git["'], *["']clone["']/;
/** The lines before a shell call in which the question must stand. */
const NEAR = 15;

const blank = (s: string): string => s.replace(/[^\n]/g, '');
const indent = (line: string): number => line.length - line.trimStart().length;

/** The line numbers of the network calls of a source that do not ask the guard. */
function unguarded(file: string, source: string): number[] {
  const python = file.endsWith('.py');
  // Comments and docstrings name the tools; they call nothing.
  const lines = (python ? source.replace(/("""|\'\'\')[\s\S]*?\1/g, blank) : source).split('\n').map((l) => (/^\s*#/.test(l) ? '' : l));
  const bare = /^from common import .*\ballowed\b/m.test(source);
  const asks = bare ? /(?<![\w.])allowed\(|(?:common|guard)\.allowed\(|--may-fetch/ : /\b(?:common|guard)\.allowed\(|--may-fetch/;
  return lines.flatMap((line, i) => {
    if (!CALL.test(line)) return [];
    let body = lines.slice(Math.max(0, i - NEAR), i + 1);
    if (python) {
      let start = i - 1;
      while (start >= 0 && !(/^\s*(async )?def /.test(lines[start]!) && indent(lines[start]!) < indent(line))) start--;
      if (start < 0) return [i + 1];
      let end = start + 1;
      while (end < lines.length && (!lines[end]!.trim() || indent(lines[end]!) > indent(lines[start]!))) end++;
      body = lines.slice(start, end);
    }
    return body.some((l) => asks.test(l)) ? [] : [i + 1];
  });
}

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const full = join(dir, e.name);
  if (e.name.startsWith('.') || e.name === '__pycache__' || e.name === 'pylib') return [];
  return e.isDirectory() ? sources(full) : /\.(py|sh)$/.test(e.name) ? [full] : [];
});

test('the reader of the sources finds a call that does not ask', () => {
  const py = (body: string): number[] => unguarded('x.py', body);
  assert.deepEqual(py('def f(u):\n    return urllib.request.urlopen(u)\n'), [2]);
  assert.deepEqual(py('urllib.request.urlretrieve(u, p)\n'), [1]);
  assert.deepEqual(py('def f(u):\n    requests.get(u)\n'), [2]);
  assert.deepEqual(py('def f(u):\n    subprocess.run(["curl", u])\n'), [2]);
  assert.deepEqual(py('def a(u):\n    common.allowed(u)\n\ndef f(u):\n    urlopen(u)\n'), [5], 'a question of another function does not count');
  assert.deepEqual(py('def f(u):\n    if allowed(robots, u): urlopen(u)\n'), [2], 'a local function of that name is not the guard');
  assert.deepEqual(py('from common import allowed\ndef f(u):\n    if allowed(u): return\n    urlopen(u)\n'), []);
  assert.deepEqual(py('def f(u):\n    if common.allowed(u): return\n    urlopen(u)\n'), []);
  assert.deepEqual(py('def f(u):\n    if guard.allowed(u): return\n    urlopen(u)\n'), []);
  assert.deepEqual(py('M = "harvest_manifest-wikidata-requests.jsonl"\n'), [], 'a file name is not a call of the requests library');
  assert.deepEqual(py('"""fetched with curl straight to disk"""\n# wget would do\nopen_url(r)\n'), []);
  const sh = (body: string): number[] => unguarded('x.sh', body);
  assert.deepEqual(sh('curl -sfL "$url"\n'), [1]);
  assert.deepEqual(sh('# plain curl follows\nwget "$url"\n'), [2]);
  assert.deepEqual(sh('python3 -I c.py --may-fetch "$url" || exit 1\ncurl "$url"\n'), []);
  assert.deepEqual(sh(`python3 -I c.py --may-fetch "$url"\n${':\n'.repeat(NEAR)}curl "$url"\n`), [NEAR + 2]);
});

test('every network call of scripts/ and tools/ passes the guard', () => {
  const files = [...sources(join(ROOT, 'scripts')), ...sources(join(ROOT, 'tools'))];
  assert.ok(files.length > 60);
  const found = files.flatMap((f) => {
    const name = relative(ROOT, f);
    // The two guards themselves: tests/harvest-closed.test.ts holds them.
    if (name === join('scripts', 'common.py') || name === join('tools', 'lib', 'guard.py') || name in EXCEPT) return [];
    return unguarded(name, readFileSync(f, 'utf8')).map((n) => `${name}:${n}`);
  });
  assert.deepEqual(found, []);
});
