// The harvest helper of this repository (scripts/common.py) refuses a request to a host whose robots.txt says no,
// before it sends anything (decision D63). The test starts no request: a closed host is refused first, and the
// open address of the test is only looked up in the list.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const python = (code: string) => spawnSync('python3', ['-I', '-c', code], { cwd: join(ROOT, 'scripts'), encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: '/nonexistent' } });
const HEAD = "import sys; sys.path.insert(0, '.'); import common\n";

test('the harvest helper refuses the hosts of the closed list, their subdomains included', () => {
  const run = python(`${HEAD}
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
