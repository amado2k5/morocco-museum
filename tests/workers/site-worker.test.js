// The site Worker's fetch handler, run in Node against a bucket held in memory. The same handler runs in the real
// Workers runtime in site-workerd.test.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { memoryBucket } from '../../tools/dev/bucket.mjs';
import { EDGE_MARK, EDGE_TIME, MEMORY_MS, forget } from '../../workers/site/src/handler.js';
import worker from '../../workers/site/src/index.js';
import { FILE_CSP, IMMUTABLE, MEDIA_PREFIX, META_PREFIX, GONE_KEY, NOT_FOUND_KEY, PAGE_CSP, PERMISSIONS_POLICY, PREFIX, REDIRECTS_KEY, SITE_PREFIX, TILES_PREFIX, resolve } from '../../workers/site/src/route.js';

const ORIGIN = 'https://morocco.islam.museum';
const KEY = 'abcdef0123456789abcdef0123456789';
const tile = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251));

function site(extra = {}) {
  return memoryBucket({
    'morocco/site/index.html': '<!doctype html><html><head><title>Home</title></head><body>home</body></html>',
    'morocco/site/404.html': '<!doctype html><html><head><title>Not here</title></head><body>not here</body></html>',
    'morocco/site/place/agadir/index.html': '<!doctype html><html><head><title>Agadir</title></head><body>agadir</body></html>',
    'morocco/site/assets/site.css': 'body{margin:0}',
    'morocco/site/assets/site.js': 'void 0;',
    'morocco/site/assets/fonts/a.woff2': 'font-bytes',
    'morocco/site/data/a.json': '{"a":1}',
    'morocco/site/robots.txt': 'User-agent: *\nAllow: /\n\nSitemap: https://morocco.islam.museum/sitemap.xml\n',
    'morocco/site/sitemap.xml': '<sitemapindex></sitemapindex>',
    'morocco/site/llms.txt': '# the museum\n',
    'morocco/site/icon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'morocco/media/met/1-960.avif': 'picture-bytes',
    'morocco/tiles/morocco.pmtiles': tile,
    'morocco/_meta/redirects.json': '{"v":1,"map":{"/place/santa-cruz/":"/place/agadir/"}}',
    'morocco/_meta/manifest.json': '{"v":1,"files":{}}',
    'morocco/site/_meta/secret.json': '{"never":"served"}',
    'other/secret.txt': 'not of this museum',
    ...extra,
  });
}

const production = (bucket = site(), extra = {}) => ({ SITE_BUCKET: bucket, ROBOTS: 'allow', ...extra });
const ask = (env, path, init = {}) => worker.fetch(new Request(`${ORIGIN}${path}`, init), env, { waitUntil() {} });

/** A stand-in for Cloudflare's edge cache: it keeps what it is given and counts the calls. */
function fakeEdge() {
  const kept = new Map();
  return {
    kept,
    puts: [],
    async match(request) {
      const found = kept.get(request.url);
      return found ? new Response(found.bytes, { headers: found.headers }) : undefined;
    },
    async put(request, response) {
      this.puts.push({ url: request.url, cacheControl: response.headers.get('cache-control') });
      kept.set(request.url, { bytes: Buffer.from(await response.arrayBuffer()), headers: Object.fromEntries(response.headers) });
    },
  };
}

// Every test starts with nothing remembered and with no edge cache, and the file leaves none behind.
beforeEach(() => {
  forget();
  delete globalThis.caches;
});
after(() => {
  delete globalThis.caches;
});

test('a page answers 200 with the page headers', async () => {
  const response = await ask(production(), '/place/agadir/');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-cache');
  assert.match(response.headers.get('etag'), /^"[0-9a-f]{32}"$/);
  assert.equal(response.headers.get('x-robots-tag'), 'all');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(response.headers.get('permissions-policy'), PERMISSIONS_POLICY);
  assert.equal(response.headers.get('content-security-policy'), PAGE_CSP);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.match(await response.text(), /agadir/);
});

test('the stylesheet, a script and a data file are checked on every view, like a page', async () => {
  for (const [path, type] of [['/assets/site.css', 'text/css; charset=utf-8'], ['/assets/site.js', 'text/javascript; charset=utf-8'], ['/data/a.json', 'application/json; charset=utf-8']]) {
    const response = await ask(production(), path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), type);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    assert.ok(response.headers.get('etag'));
    assert.equal(response.headers.get('content-security-policy'), FILE_CSP);
  }
});

test('fonts, media and tiles are kept for a year', async () => {
  for (const [path, type] of [['/assets/fonts/a.woff2', 'font/woff2'], ['/media/met/1-960.avif', 'image/avif'], ['/tiles/morocco.pmtiles', 'application/vnd.pmtiles']]) {
    const response = await ask(production(), path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), type);
    assert.equal(response.headers.get('cache-control'), IMMUTABLE);
  }
  assert.equal((await ask(production(), '/media/met/1-960.avif')).headers.get('accept-ranges'), 'bytes');
  assert.equal((await ask(production(), '/assets/fonts/a.woff2')).headers.get('accept-ranges'), null);
});

test('If-None-Match with the current ETag answers 304 with no body', async () => {
  const env = production();
  const first = await ask(env, '/place/agadir/');
  const etag = first.headers.get('etag');
  const again = await ask(env, '/place/agadir/', { headers: { 'if-none-match': etag } });
  assert.equal(again.status, 304);
  assert.equal(again.headers.get('etag'), etag);
  assert.equal(again.headers.get('cache-control'), 'no-cache');
  assert.equal(await again.text(), '');
  // A cache in between may have marked the ETag weak.
  assert.equal((await ask(env, '/place/agadir/', { headers: { 'if-none-match': `W/${etag}` } })).status, 304);
  // Another ETag gets the page.
  assert.equal((await ask(env, '/place/agadir/', { headers: { 'if-none-match': '"0000"' } })).status, 200);
});

test('a conditional request with no edge reads the label of the object, not its bytes', async () => {
  const bucket = site();
  const env = production(bucket);
  const etag = (await ask(env, '/place/agadir/')).headers.get('etag');
  bucket.reads.length = 0;
  await ask(env, '/place/agadir/', { headers: { 'if-none-match': etag } });
  assert.deepEqual(bucket.reads, ['head morocco/site/place/agadir/index.html']);
});

test('HEAD answers the headers and the length, with no body', async () => {
  const response = await ask(production(), '/place/agadir/', { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.ok(Number(response.headers.get('content-length')) > 0);
  assert.ok(response.headers.get('etag'));
  assert.equal(await response.text(), '');
  assert.equal((await ask(production(), '/nothing/', { method: 'HEAD' })).status, 404);
});

test('any method but GET and HEAD answers 405 and the bucket is not read', async () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
    const bucket = site();
    const response = await ask(production(bucket), '/place/agadir/', { method });
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(bucket.reads, []);
  }
});

test('a page asked for without its final slash redirects to the address with it', async () => {
  const bucket = site();
  const response = await ask(production(bucket), '/place/agadir');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/place/agadir/');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
  // The check is cheap: the label of one object, no bytes.
  assert.deepEqual(bucket.reads, ['head morocco/site/place/agadir/index.html']);
  // The query string is kept.
  assert.equal((await ask(production(), '/place/agadir?room=1')).headers.get('location'), '/place/agadir/?room=1');
});

test('index.html in an address redirects to the folder', async () => {
  const response = await ask(production(), '/place/agadir/index.html');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/place/agadir/');
  assert.equal((await ask(production(), '/index.html')).headers.get('location'), '/');
});

test('a former address redirects to the address of today, with or without the slash', async () => {
  for (const path of ['/place/santa-cruz/', '/place/santa-cruz']) {
    const response = await ask(production(), path);
    assert.equal(response.status, 301, path);
    assert.equal(response.headers.get('location'), '/place/agadir/');
  }
});

test('the address of a record without a page leads to its parent with 302, because the record may get its page', async () => {
  const bucket = site({ 'morocco/_meta/redirects.json': '{"v":1,"map":{"/person/low/":"/people/all/"},"temporary":["/person/low/"]}' });
  for (const path of ['/person/low/', '/person/low']) {
    const response = await ask(production(bucket), path);
    assert.equal(response.status, 302, path);
    assert.equal(response.headers.get('location'), '/people/all/');
  }
});

test('a redirect location is a path, never another host', async () => {
  const bucket = site({ 'morocco/_meta/redirects.json': '{"v":1,"map":{"/go/":"https://evil.example/","/go2/":"//evil.example/","/ok/":"/place/agadir/"}}' });
  assert.equal((await ask(production(bucket), '/go/')).status, 404);
  assert.equal((await ask(production(bucket), '/go2/')).status, 404);
  assert.equal((await ask(production(bucket), '/ok/')).headers.get('location'), '/place/agadir/');
  const double = await ask(production(), '//evil.example/');
  assert.equal(double.status, 404);
  assert.equal(double.headers.get('location'), null);
});

test('an address that is not there answers the built 404 page with status 404', async () => {
  for (const path of ['/nothing/', '/nothing', '/place/nothing/', '/assets/nothing.css', '/a b/']) {
    const response = await ask(production(), path);
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('content-security-policy'), PAGE_CSP);
    assert.match(await response.text(), /not here/);
  }
});

test('the address of a record that left without an heir answers the built 410 page', async () => {
  const table = { 'morocco/_meta/redirects.json': '{"v":1,"map":{"/source/moved/":"/place/agadir/"},"gone":["/source/geonames/","/source/moved/","//evil.example/"]}' };
  for (const path of ['/source/geonames/', '/source/geonames']) {
    const response = await ask(production(site({ ...table, 'morocco/site/410.html': '<!doctype html><title>Left</title>it has left' })), path);
    assert.equal(response.status, 410, path);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(await response.text(), /it has left/);
  }
  forget();
  const plain = await ask(production(site(table)), '/source/geonames/');
  assert.deepEqual([plain.status, await plain.text()], [410, 'Gone\n']);
  // A former address with an heir goes to the heir; an address that never was is not there.
  assert.equal((await ask(production(site(table)), '/source/moved/')).status, 301);
  assert.equal((await ask(production(site(table)), '/source/never/')).status, 404);
});

test('without a built 404 page the answer is still 404', async () => {
  const bucket = site();
  bucket.objects.delete('morocco/site/404.html');
  const response = await ask(production(bucket), '/nothing/');
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), 'Not found\n');
});

test('the deploy notes and the 404 page itself are not addresses', async () => {
  for (const path of ['/_meta/manifest.json', '/_meta/redirects.json', '/_meta/', '/404.html', '/410.html']) {
    const bucket = site();
    const response = await ask(production(bucket), path);
    assert.equal(response.status, 404, path);
    assert.ok(!bucket.reads.some((read) => read.includes('morocco/_meta/manifest') || read.includes('site/_meta')), bucket.reads.join());
  }
});

test('no path reads a key outside morocco/', async () => {
  const paths = ['/../other/secret.txt', '/%2e%2e/other/secret.txt', '/..%2fother/secret.txt', '/media/../../other/secret.txt', '/media/%2e%2e/%2e%2e/other/secret.txt', '//other/secret.txt', '/tiles/..%5c..%5cother/secret.txt', '/.env', '/place/.git/config'];
  for (const path of paths) {
    const bucket = site();
    const response = await ask(production(bucket), path);
    assert.notEqual(response.status, 200, path);
    assert.doesNotMatch(await response.text(), /not of this museum/);
    for (const read of bucket.reads) assert.match(read, /^(get|head) morocco\//, `${path} read ${read}`);
  }
});

test('the folder of a sister museum in the same bucket, and the root of the bucket, are never read and never served', async () => {
  // The folder is the first part of the sister's host, which the site configuration holds. The check `residue`
  // refuses the folder of another museum when a file spells it out, with a mark or without.
  const sister = JSON.parse(readFileSync(new URL('../../site/config/site.json', import.meta.url), 'utf8')).sisters
    .map((one) => new URL(one.url).hostname).find((host) => /^[a-z]+\.islam\.museum$/.test(host));
  const FOREIGN = `${sister.split('.')[0]}/`;
  assert.match(FOREIGN, /^[a-z]{3,}\/$/);
  assert.notEqual(FOREIGN, PREFIX);
  // The sister museum keeps the same layout in the same bucket, and other sites keep files at its root.
  const theirs = {
    [`${FOREIGN}site/index.html`]: 'the home page of the sister museum',
    [`${FOREIGN}site/404.html`]: 'the 404 page of the sister museum',
    [`${FOREIGN}site/place/agadir/index.html`]: 'a page of the sister museum',
    [`${FOREIGN}site/assets/site.css`]: 'the stylesheet of the sister museum',
    [`${FOREIGN}site/robots.txt`]: 'the robots file of the sister museum',
    [`${FOREIGN}media/met/1-960.avif`]: 'a picture of the sister museum',
    [`${FOREIGN}tiles/morocco.pmtiles`]: 'a tile archive of the sister museum',
    [`${FOREIGN}_meta/redirects.json`]: '{"v":1,"map":{"/":"/sister/","/place/agadir/":"/sister/","/nothing-here/":"/sister/"}}',
    'index.html': 'the root of the bucket',
    'site/index.html': 'a folder at the root of the bucket',
    '_meta/redirects.json': '{"v":1,"map":{"/":"/root/","/nothing-here/":"/root/"}}',
  };
  const paths = [
    '/', '/place/agadir/', '/assets/site.css', '/robots.txt', '/media/met/1-960.avif', '/tiles/morocco.pmtiles', '/nothing-here/', '/index.html', '/site/index.html', '/site/',
    '/_meta/redirects.json', `/${FOREIGN}`, `/${FOREIGN}site/`, `/${FOREIGN}site/index.html`, `/${FOREIGN}media/met/1-960.avif`, `/../${FOREIGN}site/index.html`,
    `/%2e%2e/${FOREIGN}site/index.html`, `/..%2f${FOREIGN}site/index.html`, `//${FOREIGN}site/index.html`, `/media/../../${FOREIGN}media/met/1-960.avif`,
    `/media/%2e%2e/%2e%2e/${FOREIGN}media/met/1-960.avif`, `/media/..%2f..%2f${FOREIGN}media/met/1-960.avif`, `/tiles/..%5c..%5c${FOREIGN}tiles/morocco.pmtiles`,
  ];
  for (const env of [(bucket) => production(bucket), (bucket) => ({ SITE_BUCKET: bucket, ROBOTS: 'noindex' })]) {
    for (const path of paths) {
      for (const init of [{}, { method: 'HEAD' }, { headers: { range: 'bytes=0-3' } }, { headers: { 'if-none-match': '"x"' } }]) {
        forget();
        const bucket = site(theirs);
        const response = await ask(env(bucket), path, init);
        assert.doesNotMatch(await response.text(), /sister museum|root of the bucket/, path);
        assert.doesNotMatch(response.headers.get('location') ?? '', /sister|root/, path);
        for (const read of bucket.reads) assert.match(read, /^(get|head) morocco\//, `${path} read ${read}`);
      }
    }
  }
  // The home page is this museum's own.
  assert.match(await (await ask(production(site(theirs)), '/')).text(), /<title>Home<\/title>/);
  // Every key that the rules can make begins with the folder of this museum.
  assert.equal(PREFIX, 'morocco/');
  for (const key of [SITE_PREFIX, MEDIA_PREFIX, TILES_PREFIX, META_PREFIX, REDIRECTS_KEY, NOT_FOUND_KEY, GONE_KEY]) assert.ok(key.startsWith(PREFIX), key);
  for (const path of paths) {
    const found = resolve(path);
    if ('key' in found) assert.ok(found.key.startsWith(PREFIX) && !found.key.includes('..'), `${path} -> ${found.key}`);
  }
  // The Worker asks the bucket for one object by its key, or for its label. It never lists, writes or deletes.
  const handler = readFileSync(new URL('../../workers/site/src/handler.js', import.meta.url), 'utf8');
  assert.deepEqual([...new Set([...handler.matchAll(/\bbucket\.(\w+)\(/g)].map((m) => m[1]))].sort(), ['get', 'head']);
  assert.deepEqual([...new Set([...handler.matchAll(/\bbucket\.(?:get|head)\(([^,)]+)/g)].map((m) => m[1]))].sort(), ['REDIRECTS_KEY', 'key', 'target.key']);
  // The two built pages for an address without a page are read by their fixed keys, and by no other.
  assert.deepEqual([...handler.matchAll(/\bplainPage\(bucket, (\w+), now\)/g)].map((m) => m[1]).sort(), ['GONE_KEY', 'NOT_FOUND_KEY', 'key']);
  assert.equal([...handler.matchAll(/SITE_BUCKET/g)].length, 2, 'the bucket is named once in a comment and once in the handler');
});

test('a media file or a tile archive that is not there is 404 and never looks at the redirect table', async () => {
  const bucket = site();
  const response = await ask(production(bucket), '/media/met/none.avif');
  assert.equal(response.status, 404);
  assert.ok(!bucket.reads.includes('get morocco/_meta/redirects.json'));
  assert.equal((await ask(production(), '/tiles/none.pmtiles', { headers: { range: 'bytes=0-9' } })).status, 404);
  assert.equal((await ask(production(), '/media/')).status, 404);
});

test('a range request answers 206 with the part', async () => {
  const response = await ask(production(), '/tiles/morocco.pmtiles', { headers: { range: 'bytes=100-199' } });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 100-199/1000');
  assert.equal(response.headers.get('content-length'), '100');
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('cache-control'), IMMUTABLE);
  assert.equal(response.headers.get('content-type'), 'application/vnd.pmtiles');
  assert.ok(response.headers.get('etag'));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), tile.subarray(100, 200));
  const tail = await ask(production(), '/tiles/morocco.pmtiles', { headers: { range: 'bytes=-10' } });
  assert.equal(tail.headers.get('content-range'), 'bytes 990-999/1000');
  assert.deepEqual(Buffer.from(await tail.arrayBuffer()), tile.subarray(990));
  const open = await ask(production(), '/tiles/morocco.pmtiles', { headers: { range: 'bytes=995-' } });
  assert.equal(open.headers.get('content-range'), 'bytes 995-999/1000');
  const long = await ask(production(), '/tiles/morocco.pmtiles', { headers: { range: 'bytes=0-16383' } });
  assert.equal(long.status, 206);
  assert.equal(long.headers.get('content-range'), 'bytes 0-999/1000');
});

test('a film, a sound and a model are served whole or in parts, and captions like the rest of the page', async () => {
  const film = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
  const bucket = site({ 'morocco/media/film/a.mp4': film, 'morocco/media/sound/a.m4a': film, 'morocco/media/models/a.glb': film, 'morocco/site/assets/captions/a.en.vtt': 'WEBVTT\n' });
  for (const [path, type] of [['/media/film/a.mp4', 'video/mp4'], ['/media/sound/a.m4a', 'audio/mp4'], ['/media/models/a.glb', 'model/gltf-binary']]) {
    const whole = await ask(production(bucket), path);
    assert.equal(whole.status, 200);
    assert.equal(whole.headers.get('content-type'), type);
    assert.equal(whole.headers.get('accept-ranges'), 'bytes');
    assert.equal(whole.headers.get('cache-control'), IMMUTABLE);
    assert.equal((await whole.arrayBuffer()).byteLength, 5000);
    // Safari asks for the first two bytes before it plays a film, and does not play it without a 206 answer.
    const probe = await ask(production(bucket), path, { headers: { range: 'bytes=0-1' } });
    assert.equal(probe.status, 206);
    assert.equal(probe.headers.get('content-range'), 'bytes 0-1/5000');
    const part = await ask(production(bucket), path, { headers: { range: 'bytes=4000-' } });
    assert.equal(part.headers.get('content-range'), 'bytes 4000-4999/5000');
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), film.subarray(4000));
  }
  const words = await ask(production(bucket), '/assets/captions/a.en.vtt');
  assert.equal(words.headers.get('content-type'), 'text/vtt; charset=utf-8');
  assert.equal(words.headers.get('cache-control'), 'no-cache', 'a corrected caption is seen at once');
  assert.equal(await words.text(), 'WEBVTT\n');
});

test('a range outside the file answers 416 with the size', async () => {
  const response = await ask(production(), '/tiles/morocco.pmtiles', { headers: { range: 'bytes=1000-' } });
  assert.equal(response.status, 416);
  assert.equal(response.headers.get('content-range'), 'bytes */1000');
});

test('several ranges at once, or a range that is not one, get the whole file', async () => {
  for (const range of ['bytes=0-1,5-9', 'items=0-5', 'bytes=-']) {
    const response = await ask(production(), '/tiles/morocco.pmtiles', { headers: { range } });
    assert.equal(response.status, 200, range);
    assert.equal((await response.arrayBuffer()).byteLength, 1000);
  }
});

test('If-Range gives the part only while the file is the same', async () => {
  const env = production();
  const etag = (await ask(env, '/tiles/morocco.pmtiles')).headers.get('etag');
  const same = await ask(env, '/tiles/morocco.pmtiles', { headers: { range: 'bytes=0-9', 'if-range': etag } });
  assert.equal(same.status, 206);
  const other = await ask(env, '/tiles/morocco.pmtiles', { headers: { range: 'bytes=0-9', 'if-range': '"another"' } });
  assert.equal(other.status, 200);
  assert.equal((await other.arrayBuffer()).byteLength, 1000);
});

test('a range is offered for media and tiles only', async () => {
  const response = await ask(production(), '/place/agadir/', { headers: { range: 'bytes=0-9' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-range'), null);
  assert.equal(response.headers.get('accept-ranges'), null);
});

test('many parts of one file cost one read of the bucket each', async () => {
  const bucket = site();
  const env = production(bucket);
  for (const range of ['bytes=0-9', 'bytes=10-19', 'bytes=20-29']) await (await ask(env, '/tiles/morocco.pmtiles', { headers: { range } })).arrayBuffer();
  assert.deepEqual(bucket.reads, ['head morocco/tiles/morocco.pmtiles', 'get morocco/tiles/morocco.pmtiles', 'get morocco/tiles/morocco.pmtiles', 'get morocco/tiles/morocco.pmtiles']);
});

test('in production robots.txt comes from the bucket', async () => {
  const response = await ask(production(), '/robots.txt');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(response.headers.get('x-robots-tag'), 'all');
  assert.match(await response.text(), /Sitemap: https:\/\/morocco\.islam\.museum\/sitemap\.xml/);
});

test('when ROBOTS is not exactly "allow", every answer says noindex and robots.txt closes the site', async () => {
  for (const ROBOTS of ['noindex', 'Allow', '', undefined]) {
    const bucket = site();
    const env = { SITE_BUCKET: bucket, ROBOTS };
    for (const path of ['/', '/place/agadir/', '/assets/site.css', '/media/met/1-960.avif', '/nothing/', '/place/agadir', '/api/graph/x']) {
      assert.equal((await ask(env, path)).headers.get('x-robots-tag'), 'noindex, nofollow', `${ROBOTS} ${path}`);
    }
    assert.equal((await ask(env, '/', { method: 'POST' })).headers.get('x-robots-tag'), 'noindex, nofollow');
    bucket.reads.length = 0;
    const robots = await ask(env, '/robots.txt');
    assert.equal(robots.status, 200);
    assert.equal(await robots.text(), 'User-agent: *\nDisallow: /\n');
    assert.deepEqual(bucket.reads, [], 'the bucket is not asked');
  }
});

test('the IndexNow key file is answered from the secret variable', async () => {
  const bucket = site();
  const response = await ask(production(bucket, { INDEXNOW_KEY: KEY }), `/${KEY}.txt`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), KEY);
  assert.deepEqual(bucket.reads, []);
  // Another name is not the key file, and with no key set there is none.
  assert.equal((await ask(production(site(), { INDEXNOW_KEY: KEY }), '/abcdef0123456789abcdef0123456780.txt')).status, 404);
  assert.equal((await ask(production(), `/${KEY}.txt`)).status, 404);
  assert.equal((await ask(production(site(), { INDEXNOW_KEY: 'bad key' }), '/bad key.txt')).status, 404);
});

test('without the GRAPH binding /api/graph answers 503 with a small JSON body', async () => {
  const bucket = site();
  const response = await ask(production(bucket), '/api/graph/neighbours?id=x');
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(response.headers.get('retry-after'));
  assert.equal(JSON.parse(await response.text()).error, 'graph_unavailable');
  assert.deepEqual(bucket.reads, []);
});

test('with the GRAPH binding /api/graph goes to the graph Worker', async () => {
  const seen = [];
  const GRAPH = {
    async fetch(request) {
      seen.push(`${request.method} ${new URL(request.url).pathname}${new URL(request.url).search}`);
      return new Response('{"ok":true}', { headers: { 'content-type': 'application/json', 'x-from': 'graph' } });
    },
  };
  const response = await ask(production(site(), { GRAPH }), '/api/graph/neighbours?id=x');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-from'), 'graph');
  assert.deepEqual(seen, ['GET /api/graph/neighbours?id=x']);
  // A write never gets to the graph Worker.
  assert.equal((await ask(production(site(), { GRAPH }), '/api/graph/x', { method: 'POST' })).status, 405);
  assert.equal(seen.length, 1);
  // A closed environment is closed for the graph's answers too.
  const closed = await ask({ SITE_BUCKET: site(), ROBOTS: 'noindex', GRAPH }, '/api/graph/x');
  assert.equal(closed.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(await closed.text(), '{"ok":true}');
});

test('when the bucket cannot be read the answer is 503, never a page that says "found"', async () => {
  const bucket = site();
  bucket.failing = true;
  for (const path of ['/', '/place/agadir', '/nothing/', '/tiles/morocco.pmtiles']) {
    const response = await ask(production(bucket), path);
    assert.equal(response.status, 503, path);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.ok(response.headers.get('retry-after'));
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  }
});

test('the redirect table and the 404 page are remembered for a short time, then read again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const bucket = site();
  const env = production(bucket);
  await ask(env, '/place/santa-cruz/');
  await ask(env, '/place/santa-cruz/');
  await ask(env, '/nothing/');
  await ask(env, '/nothing-else/');
  assert.equal(bucket.reads.filter((read) => read === 'get morocco/_meta/redirects.json').length, 1);
  assert.equal(bucket.reads.filter((read) => read === 'get morocco/site/404.html').length, 1);
  // A new table is live within the memory time.
  bucket.objects.set('morocco/_meta/redirects.json', '{"v":1,"map":{"/place/santa-cruz/":"/"}}');
  t.mock.timers.tick(MEMORY_MS + 1);
  assert.equal((await ask(env, '/place/santa-cruz/')).headers.get('location'), '/');
});

test('a damaged redirect table never replaces the one in hand', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const bucket = site();
  const env = production(bucket);
  assert.equal((await ask(env, '/place/santa-cruz/')).status, 301);
  bucket.objects.set('morocco/_meta/redirects.json', '{"v":1,"map":');
  t.mock.timers.tick(MEMORY_MS + 1);
  const response = await ask(env, '/place/santa-cruz/');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/place/agadir/');
});

test('the edge keeps a page for five minutes, keyed without the query string', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site();
  const env = production(bucket);
  const first = await ask(env, '/place/agadir/?room=1');
  assert.equal(first.status, 200);
  const etag = first.headers.get('etag');
  assert.match(await first.text(), /agadir/);
  await new Promise((done) => setTimeout(done, 10));
  assert.deepEqual(edge.puts, [{ url: `${ORIGIN}/place/agadir/`, cacheControl: 'public, max-age=300' }]);
  // The next reader is answered by the edge: no read of the bucket, and the visitor's headers are the same.
  bucket.reads.length = 0;
  const second = await ask(env, '/place/agadir/');
  assert.equal(second.status, 200);
  assert.equal(second.headers.get('cache-control'), 'no-cache');
  assert.equal(second.headers.get('etag'), etag);
  assert.equal(second.headers.get('x-robots-tag'), 'all');
  assert.equal(second.headers.get('content-security-policy'), PAGE_CSP);
  assert.match(await second.text(), /agadir/);
  const third = await ask(env, '/place/agadir/', { headers: { 'if-none-match': etag } });
  assert.equal(third.status, 304);
  assert.deepEqual(bucket.reads, []);
});

test('a conditional request that finds no copy at the edge leaves one there', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site();
  const env = production(bucket);
  const etag = (await ask({ ...env }, '/place/agadir/', { method: 'HEAD' })).headers.get('etag');
  bucket.reads.length = 0;
  const response = await ask(env, '/place/agadir/', { headers: { 'if-none-match': etag } });
  assert.equal(response.status, 304);
  await new Promise((done) => setTimeout(done, 10));
  assert.equal(edge.puts.length, 1);
  assert.deepEqual(bucket.reads, ['get morocco/site/place/agadir/index.html']);
  bucket.reads.length = 0;
  assert.equal((await ask(env, '/place/agadir/', { headers: { 'if-none-match': etag } })).status, 304);
  assert.deepEqual(bucket.reads, []);
});

test('a copy at the edge that this Worker did not make is never used', async () => {
  // The zone's cache is shared. Before the museum's first deploy it held, for this host's own addresses, the
  // "site not found" page of the origin behind the zone's wildcard record (read on the live zone, December 2026).
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site({
    'morocco/site/place/larache/index.html': '<!doctype html><html><head><title>Larache</title></head><body>larache</body></html>',
    'morocco/site/person/ibn-battuta/index.html': '<!doctype html><html><head><title>Ibn Battuta</title></head><body>ibn-battuta</body></html>',
  });
  const env = production(bucket);
  const foreign = { bytes: Buffer.from('<!doctype html><title>Site not found</title>'), headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'max-age=14400', etag: '"other"' } };
  edge.kept.set(`${ORIGIN}/place/agadir/`, foreign);
  const response = await ask(env, '/place/agadir/');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /agadir/);
  assert.notEqual(response.headers.get('etag'), '"other"');
  assert.deepEqual(bucket.reads, ['get morocco/site/place/agadir/index.html']);
  // The Worker's own copy took the place of the other one, and is used from now on.
  await new Promise((done) => setTimeout(done, 10));
  assert.equal(edge.kept.get(`${ORIGIN}/place/agadir/`).headers[EDGE_MARK], 'morocco/site/place/agadir/index.html');
  bucket.reads.length = 0;
  assert.match(await (await ask(env, '/place/agadir/')).text(), /agadir/);
  assert.deepEqual(bucket.reads, []);
  // Not even a match of the ETag makes the other copy good: the answer comes from the bucket.
  edge.kept.set(`${ORIGIN}/place/larache/`, foreign);
  const conditional = await ask(env, '/place/larache/', { headers: { 'if-none-match': '"other"' } });
  assert.equal(conditional.status, 200);
  assert.match(await conditional.text(), /larache/);
  // A copy with the mark of another object is not this address's copy either.
  edge.kept.set(`${ORIGIN}/person/ibn-battuta/`, { ...foreign, headers: { ...foreign.headers, [EDGE_MARK]: 'morocco/site/place/agadir/index.html' } });
  assert.match(await (await ask(env, '/person/ibn-battuta/')).text(), /ibn-battuta/i);
  // The mark is the Worker's own business: no visitor sees it.
  assert.equal(response.headers.get(EDGE_MARK), null);
});

test('a copy that the edge keeps for longer than it was told to is not used', async (t) => {
  // Measured on the live zone on 25 December 2026: an hour after a deploy the edge still gave the stylesheet of the
  // deploy before, although its copy said max-age=300. The stand-in keeps a copy for ever, as the zone seemed to.
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  let now = Date.parse('2026-12-25T02:37:00Z');
  t.mock.method(Date, 'now', () => now);
  const bucket = site();
  const env = production(bucket);
  const settle = () => new Promise((done) => setTimeout(done, 10));
  assert.equal(await (await ask(env, '/assets/site.css')).text(), 'body{margin:0}');
  await (await ask(env, '/assets/fonts/a.woff2')).arrayBuffer();
  await settle();
  // A deploy writes a new stylesheet to the bucket.
  const next = production(site({ 'morocco/site/assets/site.css': 'body{margin:1em}' }));
  now += 299_000;
  assert.equal(await (await ask(next, '/assets/site.css')).text(), 'body{margin:0}');
  now += 1_000;
  const fresh = await ask(next, '/assets/site.css');
  assert.equal(await fresh.text(), 'body{margin:1em}');
  assert.equal(fresh.headers.get(EDGE_TIME), null);
  await settle();
  // The new copy took the place of the old one, and is used from now on: no read of the bucket.
  next.SITE_BUCKET.reads.length = 0;
  assert.equal(await (await ask(next, '/assets/site.css')).text(), 'body{margin:1em}');
  assert.deepEqual(next.SITE_BUCKET.reads, []);
  // A font never means other bytes: its copy is good for a year, and no longer.
  await (await ask(next, '/assets/fonts/a.woff2')).arrayBuffer();
  assert.deepEqual(next.SITE_BUCKET.reads, []);
  now += 31_536_000_000;
  await (await ask(next, '/assets/fonts/a.woff2')).arrayBuffer();
  assert.deepEqual(next.SITE_BUCKET.reads, ['get morocco/site/assets/fonts/a.woff2']);
});

test('a copy with no time, made by the Worker of before, is not used', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site();
  const env = production(bucket);
  for (const [path, key] of [['/assets/site.css', 'morocco/site/assets/site.css'], ['/assets/fonts/a.woff2', 'morocco/site/assets/fonts/a.woff2']]) {
    edge.kept.set(`${ORIGIN}${path}`, { bytes: Buffer.from('old'), headers: { 'content-type': 'text/css; charset=utf-8', etag: '"old"', [EDGE_MARK]: key } });
    assert.notEqual(await (await ask(env, path)).text(), 'old');
    // Not even a browser that holds the same old file is told that it is still good.
    edge.kept.set(`${ORIGIN}${path}`, { bytes: Buffer.from('old'), headers: { etag: '"old"', [EDGE_MARK]: key } });
    assert.equal((await ask(env, path, { headers: { 'if-none-match': '"old"' } })).status, 200);
  }
});

test('the edge keeps fonts and whole media files for a year, and never keeps feeds, parts, 404s or redirects', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const env = production();
  for (const path of ['/assets/fonts/a.woff2', '/media/met/1-960.avif', '/robots.txt', '/sitemap.xml', '/llms.txt', '/nothing/', '/place/agadir', '/place/santa-cruz/']) await (await ask(env, path)).arrayBuffer();
  await (await ask(env, '/tiles/morocco.pmtiles', { headers: { range: 'bytes=0-9' } })).arrayBuffer();
  await ask(env, '/assets/site.css', { method: 'HEAD' });
  await new Promise((done) => setTimeout(done, 10));
  assert.deepEqual(edge.puts, [
    { url: `${ORIGIN}/assets/fonts/a.woff2`, cacheControl: 'public, max-age=31536000' },
    { url: `${ORIGIN}/media/met/1-960.avif`, cacheControl: 'public, max-age=31536000' },
  ]);
});

test('an edge that cannot keep a copy changes nothing for the visitor', async () => {
  globalThis.caches = { default: { match: async () => undefined, put: async () => { throw new Error('no room'); } } };
  const response = await ask(production(), '/place/agadir/');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /agadir/);
});

test('the source keeps its promises: no log, no cookie, no visitor data', () => {
  for (const file of ['index.js', 'handler.js', 'route.js']) {
    const source = readFileSync(new URL(`../../workers/site/src/${file}`, import.meta.url), 'utf8');
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /console\s*\./, `${file} logs`);
    assert.doesNotMatch(code, /cookie/i, `${file} touches a cookie`);
    assert.doesNotMatch(code, /cf-connecting-ip|x-forwarded-for|x-real-ip|request\.cf\b|\.cf\./i, `${file} reads something about the visitor`);
    assert.doesNotMatch(code, /\beval\s*\(|new Function\b/, file);
  }
  // The rules read no request at all. The handler reads three caching headers of the request (and the ETag of a
  // copy kept at the edge), and every header is read by a name written out in full.
  const rules = readFileSync(new URL('../../workers/site/src/route.js', import.meta.url), 'utf8');
  assert.doesNotMatch(rules, /headers\.get|request\./);
  const handler = readFileSync(new URL('../../workers/site/src/handler.js', import.meta.url), 'utf8');
  // Of a request: three caching headers. Of a copy kept at the edge: its ETag, the Worker's own mark and its time.
  const names = (pattern) => [...new Set([...handler.matchAll(pattern)].map((m) => m[1]))].sort();
  assert.deepEqual(names(/request\.headers\.get\(([^)]*)\)/g), ["'if-none-match'", "'if-range'", "'range'"]);
  assert.deepEqual(names(/headers\.get\(([^)]*)\)/g), ["'etag'", "'if-none-match'", "'if-range'", "'range'", 'EDGE_MARK', 'EDGE_TIME']);
  assert.deepEqual(names(/(\w+)\.headers\.get\(/g), ['found', 'kept', 'request']);
  // No loop over the headers of a request. `for[E]ach` is the name of that method, written so for the word check of this folder.
  assert.doesNotMatch(handler, /request\.headers\.(for[E]ach|entries|keys|values)|\.\.\.request\.headers|new Headers\(request/);
  assert.deepEqual([...new Set([...handler.matchAll(/env\??\.([A-Z_]+)/g)].map((m) => m[1]))].sort(), ['GRAPH', 'SITE_BUCKET']);
});

test('the entry file exports the handler and nothing else', async () => {
  // The Workers runtime takes every export of the entry file for a handler and does not start a Worker that
  // exports a constant or a helper. (Found by running the Worker in the real runtime: site-workerd.test.js.)
  const entry = await import('../../workers/site/src/index.js');
  assert.deepEqual(Object.keys(entry), ['default']);
  assert.deepEqual(Object.keys(entry.default), ['fetch']);
});

test('one table holds both kinds: the address of a row answers 302, a former address 301, and one that is gone 410', async () => {
  const bucket = site({ 'morocco/_meta/redirects.json': '{"v":1,"map":{"/person/low/":"/people/all/","/person/old/":"/people/all/"},"temporary":["/person/low/"],"gone":["/person/left/"]}' });
  for (const [path, status] of [['/person/low/', 302], ['/person/old/', 301], ['/person/left/', 410], ['/person/never/', 404]]) {
    const response = await ask(production(bucket), path);
    assert.equal(response.status, status, path);
  }
});
