// The land under the atlas: the list in git, the tool that brings the archives to the bucket, and the way from the
// bucket through the site Worker to a visitor's map. The bucket is an S3 held in memory.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { MULTIPART_BYTES } from '../../tools/deploy/lib/store.mjs';
import { DEFAULT_MAX_WRITES } from '../../tools/deploy/publish.mjs';
import { TILES_LIST, TILES_MANIFEST_KEY, formatTilePlan, loadTileList, main, makeTilePlan, parseTileList, publishTiles, tileKey, tileRefusals } from '../../tools/deploy/publish-tiles.mjs';
import { memoryBucket } from '../../tools/dev/bucket.mjs';
import { tileList } from '../../tools/maps/tile-list.mjs';
import worker from '../../workers/site/src/index.js';
import { bytesOf, fakeS3, jsonOf, sha256, testStore } from './helpers.js';

const B = 'islam-museum-uat';
const ROOT = new URL('../../', import.meta.url);
const quiet = { log: () => {} };
const archive = (size, seed) => Buffer.concat([Buffer.from('PMTiles\x03', 'latin1'), bytesOf(size - 8, seed)]);
const LAND = { 'limewash.pmtiles': archive(70_000, 1), 'night.pmtiles': archive(90_000, 2) };

/** The archives in a folder, as the release holds them, and the list that the tool writes from that folder. */
async function fixture(t, land = LAND) {
  const root = await mkdtemp(join(tmpdir(), 'museum-tiles-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const release = join(root, 'release');
  await mkdir(release);
  for (const [name, bytes] of Object.entries(land)) await writeFile(join(release, name), bytes);
  const list = await tileList(release);
  const file = join(root, 'tiles.json');
  await writeFile(file, JSON.stringify(list));
  const downloads = [];
  const download = async (a, to) => {
    downloads.push(a.name);
    await copyFile(join(release, a.name), to);
  };
  return { root, release, file, archives: parseTileList(list), download, downloads };
}

// The land under the atlas is drawn in the maps set. Until its list is in git this test waits; from then on the
// list and the pages must agree.
const NO_LAND = existsSync(new URL(TILES_LIST, ROOT)) ? false : `${TILES_LIST} is not in git yet: the maps set draws the land and writes the list`;

test('the list in git names exactly the archives that the pages ask for', { skip: NO_LAND }, async () => {
  const archives = await loadTileList(new URL(TILES_LIST, ROOT).pathname);
  // Every template and every script of the site: the atlas, and any small map that reads the same archives.
  const sources = [];
  for (const dir of ['site/templates/', 'site/scripts/']) {
    for (const name of (await readdir(new URL(dir, ROOT))).filter((n) => /\.(?:ts|js)$/.test(n)).sort()) sources.push(await readFile(new URL(dir + name, ROOT), 'utf8'));
  }
  const asked = new Set([...sources.join('\n').matchAll(/\/tiles\/([a-z0-9][a-z0-9-]*\.pmtiles)/g)].map((m) => m[1]));
  assert.ok(asked.size > 0, 'no template and no script asks for an archive of the land');
  assert.deepEqual(archives.map((a) => a.name), [...asked].sort());
  // One request writes one archive: each costs one Class A operation. GitHub takes assets of up to 2 GiB.
  for (const a of archives) assert.ok(a.bytes > 1_000_000 && a.bytes <= MULTIPART_BYTES, `${a.name}: ${a.bytes} bytes`);
});

test('a list with a mistake is refused', () => {
  const good = { name: 'land.pmtiles', sha256: 'a'.repeat(64), bytes: 10 };
  assert.deepEqual(parseTileList({ v: 1, archives: [good] }), [good]);
  for (const value of [null, {}, { v: 2, archives: [good] }, { v: 1, archives: [] }, { v: 1, archives: 'x' }]) assert.throws(() => parseTileList(value), /is not \{"v":1/, JSON.stringify(value));
  for (const change of [{ sha256: 'xyz' }, { bytes: 0 }, { bytes: 1.5 }]) assert.throws(() => parseTileList({ v: 1, archives: [{ ...good, ...change }] }), /an archive is/, JSON.stringify(change));
  for (const name of ['../site/index.html', 'a/b.pmtiles', 'Land.pmtiles', 'land.mbtiles', '.pmtiles', 'land.pmtiles/', '', null]) assert.throws(() => parseTileList({ v: 1, archives: [{ ...good, name }] }), /refusing/, String(name));
  assert.throws(() => parseTileList({ v: 1, archives: [good, good] }), /names land\.pmtiles twice/);
  assert.equal(tileKey('limewash.pmtiles'), 'morocco/tiles/limewash.pmtiles');
});

test('the list tool refuses a file that is not a PMTiles archive', async (t) => {
  const fx = await fixture(t);
  await writeFile(join(fx.release, 'broken.pmtiles'), 'not an archive');
  await assert.rejects(tileList(fx.release), /broken\.pmtiles is not a PMTiles archive of version 3/);
});

test('the first run uploads both archives, checked, and saves the manifest last; the second run writes nothing', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const plan = makeTilePlan({ archives: fx.archives });
  assert.equal(plan.classA, 3);
  const result = await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
  assert.equal(result.published, true);
  assert.deepEqual(s3.ops.filter((op) => op.op === 'put').map((op) => op.key), ['morocco/tiles/limewash.pmtiles', 'morocco/tiles/night.pmtiles', TILES_MANIFEST_KEY]);
  assert.equal(s3.classA, plan.classA);
  for (const [name, bytes] of Object.entries(LAND)) {
    const kept = s3.objects.get(`${B}/morocco/tiles/${name}`);
    assert.ok(kept.bytes.equals(bytes), name);
    assert.equal(kept.contentType, 'application/vnd.pmtiles');
    assert.deepEqual(jsonOf(s3, TILES_MANIFEST_KEY).files[name], { h: sha256(bytes), n: bytes.length });
  }
  s3.ops.length = 0;
  fx.downloads.length = 0;
  await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
  assert.deepEqual(fx.downloads, []);
  assert.deepEqual(s3.ops.map((op) => op.op), ['get']);
});

test('through the site Worker: the type of an archive, its first part, its last part, and a year in the browser', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
  const bucket = memoryBucket(new Map([...s3.objects].map(([key, value]) => [key.slice(B.length + 1), value.bytes])));
  const ask = (path, range) => worker.fetch(new Request(`https://uat-morocco.islam.museum${path}`, { headers: { range } }), { SITE_BUCKET: bucket, ROBOTS: 'noindex' }, { waitUntil() {} });
  for (const [name, bytes] of Object.entries(LAND)) {
    const first = await ask(`/tiles/${name}`, 'bytes=0-16383');
    assert.equal(first.status, 206);
    assert.equal(first.headers.get('content-type'), 'application/vnd.pmtiles');
    assert.equal(first.headers.get('content-range'), `bytes 0-16383/${bytes.length}`);
    assert.match(first.headers.get('cache-control'), /max-age=31536000, immutable/);
    assert.ok(Buffer.from(await first.arrayBuffer()).equals(bytes.subarray(0, 16384)));
    const last = await ask(`/tiles/${name}`, `bytes=${bytes.length - 500}-${bytes.length - 1}`);
    assert.equal(last.status, 206);
    assert.ok(Buffer.from(await last.arrayBuffer()).equals(bytes.subarray(-500)));
  }
});

test('an archive with other bytes under the same name is refused: it needs a new name', async (t) => {
  const old = await fixture(t);
  const s3 = fakeS3();
  await publishTiles({ store: testStore(s3), archives: old.archives, download: old.download, ...quiet });
  const next = await fixture(t, { ...LAND, 'night.pmtiles': archive(90_000, 9) });
  const lines = [];
  const plan = await publishTiles({ store: testStore(s3), archives: next.archives, download: next.download, planOnly: true, log: (line) => lines.push(line) });
  assert.equal(plan.refused.length, 1);
  assert.match(lines.join('\n'), /night\.pmtiles +0\.09 MB +CHANGED under the same name[^]*A real run would be REFUSED: night\.pmtiles is in the bucket with other bytes/);
  s3.ops.length = 0;
  await assert.rejects(publishTiles({ store: testStore(s3), archives: next.archives, download: next.download, ...quiet }), /refused: night\.pmtiles .* give the new archive a new name/);
  assert.deepEqual(s3.ops.map((op) => op.op), ['get']);
  // With a new name it is uploaded, and the old archive stays for the pages that still ask for it.
  const named = await fixture(t, { 'limewash.pmtiles': LAND['limewash.pmtiles'], 'night-2.pmtiles': archive(90_000, 9) });
  const result = await publishTiles({ store: testStore(s3), archives: named.archives, download: named.download, ...quiet });
  assert.deepEqual(named.downloads, ['night-2.pmtiles']);
  assert.deepEqual(result.plan.extra, ['night.pmtiles']);
  assert.ok(s3.objects.has(`${B}/morocco/tiles/night.pmtiles`) && s3.objects.has(`${B}/morocco/tiles/night-2.pmtiles`));
  assert.deepEqual(tileRefusals(result.plan), []);
});

test('an archive that the bucket holds and its manifest does not name is never overwritten', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const run = (more = {}) => publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet, ...more });
  await run();
  const manifest = s3.objects.get(`${B}/${TILES_MANIFEST_KEY}`);
  const at = `${B}/morocco/tiles/night.pmtiles`;
  const right = s3.objects.get(at);
  // The manifest is lost, or names one archive only, and the other one has other bytes: nothing is downloaded, nothing written.
  const one = { ...JSON.parse(manifest.bytes.toString()) };
  one.files = { 'limewash.pmtiles': one.files['limewash.pmtiles'] };
  for (const left of [null, { bytes: Buffer.from(JSON.stringify(one)) }]) {
    if (left) s3.objects.set(`${B}/${TILES_MANIFEST_KEY}`, left); else s3.objects.delete(`${B}/${TILES_MANIFEST_KEY}`);
    s3.objects.set(at, { ...right, bytes: archive(90_000, 9) });
    s3.ops.length = 0;
    fx.downloads.length = 0;
    await assert.rejects(run(), /refused: night\.pmtiles is in the bucket with other bytes.* a new name/);
    assert.ok(s3.ops.every((op) => op.op === 'get'));
    assert.deepEqual(fx.downloads, []);
    assert.ok(s3.objects.get(at).bytes.equals(archive(90_000, 9)));
  }
  // With the right bytes in place both are taken into the manifest, and nothing is sent again.
  s3.objects.set(at, right);
  s3.objects.delete(`${B}/${TILES_MANIFEST_KEY}`);
  s3.ops.length = 0;
  assert.equal((await run()).published, true);
  assert.deepEqual(fx.downloads, []);
  assert.deepEqual(s3.ops.filter((op) => op.op !== 'get').map((op) => [op.op, op.key]), [['put', TILES_MANIFEST_KEY]]);
  assert.deepEqual(jsonOf(s3, TILES_MANIFEST_KEY).files, JSON.parse(manifest.bytes.toString()).files);
});

test('a release asset that is not the one of the list is not uploaded', async (t) => {
  for (const bytes of [LAND['night.pmtiles'].subarray(0, 50_000), archive(90_000, 4)]) {
    const fx = await fixture(t);
    await writeFile(join(fx.release, 'night.pmtiles'), bytes);
    const s3 = fakeS3();
    await assert.rejects(publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet }), /night\.pmtiles in the release is not the archive that the list describes.*1 of 2 archives were uploaded/);
    assert.ok(!s3.objects.has(`${B}/morocco/tiles/night.pmtiles`));
    // The archive that arrived is recorded; the next run sends only the other one.
    assert.deepEqual(Object.keys(jsonOf(s3, TILES_MANIFEST_KEY).files), ['limewash.pmtiles']);
    await writeFile(join(fx.release, 'night.pmtiles'), LAND['night.pmtiles']);
    fx.downloads.length = 0;
    await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
    assert.deepEqual(fx.downloads, ['night.pmtiles']);
    assert.equal(Object.keys(jsonOf(s3, TILES_MANIFEST_KEY).files).length, 2);
  }
});

test('the check before a deploy, and a plan: nothing is downloaded and nothing is written', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const run = (options) => publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, environmentName: 'uat', ...quiet, ...options });
  await assert.rejects(run({ requireComplete: true }), /limewash\.pmtiles is missing; night\.pmtiles is missing\).*run the Media workflow for uat first/);
  await run({ planOnly: true });
  assert.ok(s3.ops.every((op) => op.op === 'get') && s3.objects.size === 0 && fx.downloads.length === 0);
  await run({});
  s3.ops.length = 0;
  await run({ requireComplete: true });
  assert.deepEqual(s3.ops.map((op) => op.op), ['get']);
  // The archive changed in the list and not in the bucket: the check says so too.
  const next = await fixture(t, { ...LAND, 'night.pmtiles': archive(90_000, 9) });
  await assert.rejects(run({ archives: next.archives, requireComplete: true }), /night\.pmtiles is in the bucket with other bytes/);
  assert.match(formatTilePlan(makeTilePlan({ archives: fx.archives }), { environmentName: 'uat', bucket: B }).join('\n'), /to upload: 2 of 2 archives, 0\.15 MB\n {2}Class A operations: 3/);
});

test('an upload that needs more writes than its limit is refused before anything is downloaded', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const lines = [];
  const run = (options) => publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet, ...options });
  await assert.rejects(run({ maxWrites: 2 }), /refused: this upload needs 3 Class A operations, more than max_writes \(2\).*max_writes of at least 3/);
  assert.ok(s3.ops.every((op) => op.op === 'get') && s3.objects.size === 0 && fx.downloads.length === 0);
  const plan = await run({ maxWrites: 2, planOnly: true, log: (line) => lines.push(line) });
  assert.equal(plan.refused.length, 1);
  assert.match(lines.join('\n'), /A real run would be REFUSED: this upload needs 3 Class A operations/);
  const makeStore = (target) => testStore(s3, { bucket: target.bucket });
  const line = (...more) => main(['--environment', 'uat', '--list', fx.file, ...more], { env: {}, log: () => {}, makeStore, download: fx.download });
  await assert.rejects(line('--max-writes', '2'), /more than max_writes \(2\)/);
  await assert.rejects(line('--max-writes', 'many'), (error) => error.usage === true);
  assert.equal(s3.objects.size, 0);
  // The check before a deploy writes nothing, so no limit stops it: it names what is missing.
  await assert.rejects(line('--require-complete', '--max-writes', '2'), /limewash\.pmtiles is missing; night\.pmtiles is missing\)/);
  assert.equal((await line('--max-writes', '3')).published, true);
  // Without the option the limit is the one of the other publishers.
  assert.deepEqual(tileRefusals({ changed: [], classA: DEFAULT_MAX_WRITES }), []);
  assert.equal(tileRefusals({ changed: [], classA: DEFAULT_MAX_WRITES + 1 }).length, 1);
});

test('the command line goes to the bucket of the environment, and leaves no file behind', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const makeStore = (target) => testStore(s3, { bucket: target.bucket });
  const result = await main(['--environment', 'production', '--list', fx.file], { env: {}, log: () => {}, makeStore, download: fx.download });
  assert.equal(result.published, true);
  assert.deepEqual([...s3.objects.keys()].sort(), ['islam-museum-search/morocco/_meta/tiles-manifest.json', 'islam-museum-search/morocco/tiles/limewash.pmtiles', 'islam-museum-search/morocco/tiles/night.pmtiles']);
  for (const argv of [[], ['--environment', 'staging'], ['--environment', 'uat', '--delete']]) await assert.rejects(main(argv, { env: {}, log: () => {}, makeStore, download: fx.download }), (error) => error.usage === true, argv.join(' '));
  const work = await mkdtemp(join(tmpdir(), 'museum-tiles-work-'));
  t.after(() => rm(work, { recursive: true, force: true }));
  await publishTiles({ store: testStore(fakeS3()), archives: fx.archives, download: fx.download, workDir: work, ...quiet });
  assert.deepEqual(await readdir(work), []);
});
