// A tool that can ask the network says what it is, and what it would do, without asking anybody. Each one runs here under a
// guard that ends the run at the first socket, name lookup or child process.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/check/lib.ts';

const GUARD = `
import os, runpy, sys
def watch(event, args):
    if event.startswith('socket.') and event != 'socket.gethostname' or event in ('subprocess.Popen', 'os.system', 'os.posix_spawn', 'os.exec'):
        print('NETWORK', event, file=sys.stderr, flush=True)
        os._exit(97)
sys.addaudithook(watch)
sys.argv = sys.argv[1:]
sys.path.insert(0, os.path.dirname(os.path.abspath(sys.argv[0])))
runpy.run_path(sys.argv[0], run_name='__main__')
`;
const FETCHERS = ['tools/fonts/fetch-text.py', 'tools/ingest/osm_admin_fetch.py', 'tools/cite/fetch-cited.py'];
const work = mkdtempSync(join(tmpdir(), 'fetchers-'));
const guarded = (script: string, ...args: string[]) => spawnSync('python3', ['-I', '-c', GUARD, script, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60_000, env: { ...process.env, MUSEUM_WORK: work, MUSEUM_RAW: '/nonexistent' } });

test('the guard ends a script at its first request', () => {
  for (const [name, code] of [['a.py', "import socket\nsocket.create_connection(('127.0.0.1', 9))"], ['b.py', "import urllib.request\nurllib.request.urlopen('http://127.0.0.1:9/')"], ['c.py', "import subprocess\nsubprocess.run(['true'])"]] as const) {
    writeFileSync(join(work, name), code);
    const run = guarded(join(work, name));
    assert.equal(run.status, 97, run.stderr);
    assert.match(run.stderr, /^NETWORK /m);
  }
});

test('--help of every tool that fetches asks nobody', () => {
  // A new tool under tools/ that opens an address belongs on this list.
  const asks = execFileSync('git', ['ls-files', '-z', 'tools/*.py'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean)
    .filter((f) => f !== 'tools/lib/guard.py' && /urlopen\(|\bopen_url\(|\bcommon\.fetch\(|\brequests\.(?:get|post)\(/.test(readFileSync(join(ROOT, f), 'utf8')));
  assert.deepEqual(asks.sort(), [...FETCHERS].sort());
  for (const f of FETCHERS) {
    const run = guarded(f, '--help');
    assert.equal(run.status, 0, `${f}: ${run.stderr}`);
    assert.match(run.stdout, /^usage: /, f);
  }
});

test('the typefaces and the units of OpenStreetMap are asked for only with --fetch', () => {
  const fonts = guarded('tools/fonts/fetch-text.py');
  assert.equal(fonts.status, 0, fonts.stderr);
  assert.match(fonts.stdout, /files are there/);
  const units = guarded('tools/ingest/osm_admin_fetch.py');
  assert.equal(units.status, 1, units.stderr);
  assert.match(units.stderr, /is not there\. Use --fetch/);
  // Half of the switch is refused, and so is a word that the tool does not know.
  for (const [f, arg] of [['tools/fonts/fetch-text.py', '--print-hashes'], ['tools/ingest/osm_admin_fetch.py', '--again'], ['tools/fonts/fetch-text.py', '--hlep']] as const) assert.equal(guarded(f, arg).status, 2, `${f} ${arg}`);
});
