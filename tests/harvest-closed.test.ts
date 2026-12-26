// The guard of the museum (tools/lib/guard.py, decision D75) and the harvest helper that it was copied from
// (scripts/common.py) refuse a request to a host whose robots.txt says no, before they send anything (decision D63), and
// they read the robots.txt of every other address (D69). Each test asks both, so the copy cannot come apart. No test starts a
// request: a closed host is refused first, an open address is only looked up in the list, and the robots.txt of a
// test is given as text or put into the cache of the module.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';

/** The two guards: the folder and the name of the module. */
const GUARDS = [['tools/lib', 'guard'], ['scripts', 'common']] as const;
type Guard = (typeof GUARDS)[number];
const python = ([dir, module]: Guard, code: string) => spawnSync('python3', ['-I', '-c', `import sys; sys.path.insert(0, '.'); import ${module} as common\n${code}`], { cwd: join(ROOT, dir), encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: '/nonexistent' } });

test('the harvest helper refuses the hosts of the closed list, their subdomains included', () => {
  const run = python(GUARDS[1], `
for url in ['https://numismatics.org/collection/1917.215.2692', 'http://numismatics.org/search/results?q=x', 'https://ids.si.edu/ids/deliveryService?id=x&max=3000', 'https://iiif.wellcomecollection.org/image/x/full/max/0/default.jpg']:
    try:
        common.fetch(url, common.RateLimiter(1000))
        print('SENT', url)
    except PermissionError as e:
        print('refused', str(e).split(' ')[0])
print(common.closed_host('https://smithsonian-open-access.s3-us-west-2.amazonaws.com/metadata/edan/nmah/index.txt'))
print(common.closed_host('https://archive.org/details/x'))
`);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.stdout.trim().split('\n'), ['refused numismatics.org', 'refused numismatics.org', 'refused ids.si.edu', 'refused wellcomecollection.org', 'None', 'None']);
});

/** Runs Python with `ask(url, robots, status)`, and `ROBOTS`, a short file that closes /w/. No request can leave. */
function answers(code: string, guard?: Guard): string[] {
  if (!guard) {
    const [own, copied] = GUARDS.map((g) => answers(code, g));
    assert.deepEqual(own, copied, 'the guard of the museum and the harvest helper answer alike');
    return own!;
  }
  const run = python(guard, `
import urllib.request
def no_network(*a, **k): raise AssertionError('a request was sent')
urllib.request.OpenerDirector.open = no_network
ROBOTS = 'User-agent: *\\nDisallow: /w/\\n'
def ask(url, robots=None, status=None, **more):
    no = common.allowed(url, robots, status, **more)
    print('yes' if no is None else 'no: ' + no)
${code}`);
  assert.equal(run.status, 0, run.stderr);
  return run.stdout.trim().split('\n');
}

test('a closed host is refused also with a row of the API roads', () => {
  const [plain, road] = answers(`
ask('https://numismatics.org/x', '', 200)
common._roads = [['numismatics.org', '/', 'https://numismatics.org/api', '2026-12-26']]
ask('https://numismatics.org./apis/x', '', 200)
`);
  assert.match(plain!, /^no: numismatics\.org says no/);
  assert.match(road!, /^no: numismatics\.org says no/);
});

test('the three API roads pass; the robots.txt judges every other path and host', () => {
  const got = answers(`
ask('https://www.wikidata.org/w/api.php?action=wbgetentities&ids=Q1', ROBOTS)
ask('https://overpass-api.de/api/interpreter', 'User-agent: *\\nDisallow: /\\n')
ask('https://commons.wikimedia.org/w/api.php?action=query', ROBOTS)
ask('https://www.wikidata.org/w/index.php?title=Q1', ROBOTS)
ask('https://www.wikidata.org/wiki/Special:EntityData/Q1.json', ROBOTS)
ask('https://overpass-api.de/api/status', ROBOTS)
ask('https://overpass-api.de/w/x', ROBOTS)
ask('https://wikidata.org/w/api.php', ROBOTS)
ask('https://www.wikidata.org/w/api.php/../index.php', ROBOTS)
ask('https://www.wikidata.org/w/api.php/%2e%2E/index.php', ROBOTS)
`);
  assert.deepEqual(got.map((l) => l.split(':')[0]), ['yes', 'yes', 'yes', 'no', 'yes', 'yes', 'no', 'no', 'no', 'no']);
  assert.match(got[3]!, /closes this address to \*/);
});

test('a robots.txt that names an agent of Claude, or closes all robots but one, refuses', () => {
  const got = answers(`
ask('https://a.example/x', 'User-agent: ClaudeBot\\nDisallow: /\\n')
ask('https://a.example/x', 'User-agent: ClaudeBot\\n\\nDisallow: /\\n')
ask('https://a.example/x', '\\ufeffUser-agent: anthropic-ai\\nDisallow: /\\n')
ask('https://a.example/x', 'User-agent: Googlebot\\nDisallow:\\n\\nUser-agent: *\\nDisallow: /\\n')
ask('https://a.example/x', 'User-agent: islam.museum\\nDisallow: /\\n')
ask('https://a.example/x', 'User-agent: other-name\\nDisallow: /\\n', ua='other-name/1.0 (x)')
ask('https://a.example/x', 'User-agent: other-name\\nDisallow: /\\n')
`);
  assert.match(got[0]!, /closes this address to ClaudeBot$/);
  assert.match(got[1]!, /to ClaudeBot$/);
  assert.match(got[2]!, /to anthropic-ai$/);
  assert.match(got[3]!, /to \*$/);
  assert.match(got[4]!, /to islam\.museum research/);
  assert.match(got[5]!, /to other-name/);
  assert.equal(got[6], 'yes');
});

test('a pattern closes its files and no other address, also on a Python whose parser reads no patterns', () => {
  const got = answers(`
P = 'User-agent: *\\nAllow: /\\nDisallow: /*.osm.pbf$\\nDisallow: /*/raw/\\n'
ask('https://a.example/africa/morocco.osm.pbf', P)
ask('https://a.example/o/r/raw/main/f.csv', P)
ask('https://a.example/africa/morocco.html', P)
ask('https://a.example/africa/morocco.osm.pbf.md5', P)
ask('https://a.example/open/x', 'User-agent: *\\nDisallow: /\\nAllow: /open/\\n')
`);
  // The last address is open by RFC 9309; a parser from before the RFC lets the first rule decide and refuses it.
  assert.deepEqual(got.slice(0, 4).map((l) => l.split(':')[0]), ['no', 'no', 'yes', 'yes']);
});

test('no robots.txt lets the request go; a robots.txt that cannot be read refuses', () => {
  const got = answers(`
ask('https://a.example/x', '', 404)
ask('https://a.example/x', '', 410)
ask('https://a.example/x', '', 403)
ask('https://a.example/x', '', 500)
ask('https://a.example/x', '  \\n<!DOCTYPE html><html></html>', 200)
ask('https://a.example/x', '<HTML>', 200)
common._robots['a.example'] = (None, 'TimeoutError: timed out')
ask('https://a.example/x')
ask('ftp://a.example/x', '', 404)
ask('https:///x', '', 404)
ask('http://[x', '', 404)
ask('https://numismatics%2Eorg/x', '', 404)
`);
  assert.deepEqual(got.slice(0, 2), ['yes', 'yes']);
  assert.ok(got.slice(2).every((l) => l.startsWith('no: ')), got.join('\n'));
  assert.match(got[2]!, /status 403/);
  assert.match(got[3]!, /status 500/);
  assert.match(got[4]!, /cannot be read/);
  assert.match(got[6]!, /timed out/);
});

test('the robots.txt is asked once per host; a redirect asks again before it goes', () => {
  const got = answers(`
asked = []
def robots(site):
    asked.append(site); return (200, ROBOTS)
common._get_robots = robots
for url in ['https://a.example/x', 'http://a.example/y', 'https://b.example/x']:
    ask(url)
print(asked)
handler = common._AskingRedirects(common.allowed)
for to in ['https://numismatics.org/x', 'https://a.example/w/x']:
    try:
        handler.redirect_request(urllib.request.Request('https://a.example/x'), None, 302, 'Found', {}, to)
    except PermissionError:
        print('refused')
try:
    common.open_url(urllib.request.Request('https://a.example/w/x'))
except PermissionError as e:
    print('refused')
`);
  assert.deepEqual(got, ['yes', 'yes', 'yes', "['a.example', 'b.example']", 'refused', 'refused', 'refused']);
  // The helper of the harvest has a second way out, `fetch`, and it asks as well.
  assert.deepEqual(answers(`
common._robots['a.example'] = (200, ROBOTS)
for url in ['https://a.example/w/x', 'https://numismatics.org/x']:
    try:
        common.fetch(url, common.RateLimiter(1000))
    except PermissionError as e:
        print('refused')
`, GUARDS[1]), ['refused', 'refused']);
});

for (const [dir, module] of GUARDS) test(`the command --may-fetch of ${dir}/${module}.py prints yes or no and exits 0 or 1`, () => {
  // Only addresses that are decided without a robots.txt.
  const may = (...args: string[]) => spawnSync('python3', ['-I', join(ROOT, dir, `${module}.py`), ...args], { encoding: 'utf8' });
  const yes = may('--may-fetch', 'https://www.wikidata.org/w/api.php');
  assert.deepEqual([yes.status, yes.stdout], [0, 'yes\n'], yes.stderr);
  const no = may('--may-fetch', 'https://numismatics.org/x');
  assert.equal(no.status, 1, no.stderr);
  assert.match(no.stdout, /^no: numismatics\.org says no/);
  assert.equal(may('--may-fetch', 'ftp://a.example/x').status, 1);
  assert.equal(may().status, 2);
  assert.equal(may('--may-fetch').status, 2);
});

test('open_url asks as fetch does, and robots_txt does not ask a closed host', () => {
  const got = answers(`
common._robots['a.example'] = (200, ROBOTS)
try:
    common.open_url(urllib.request.Request('https://a.example/w/big.zip'))
except PermissionError as e:
    print('refused')
print(common.robots_txt('A.example') == (200, ROBOTS), common.robots_txt('numismatics.org')[0])
`);
  assert.deepEqual(got, ['refused', 'True None']);
});

test('the museum\'s guard refuses the closed hosts through open_url, and lets the host without a robots.txt pass', () => {
  const got = answers(`
for url in ['https://numismatics.org/collection/1917.215.2692', 'https://ids.si.edu/ids/deliveryService?id=x']:
    try:
        common.open_url(urllib.request.Request(url))
        print('SENT', url)
    except PermissionError as e:
        print('refused')
ask('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/960px-X.jpg')
common._robots['x.thumb.wikimedia.org'] = (200, 'User-agent: *\\nDisallow: /\\n')
ask('https://x.thumb.wikimedia.org/a')
common._open_hosts = [['numismatics.org', 'x', '2026-12-26']]
ask('https://numismatics.org/a')
`, GUARDS[0]);
  assert.deepEqual(got.map((l) => l.split(':')[0]), ['refused', 'refused', 'yes', 'no', 'no']);
});
