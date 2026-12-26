// The media in the bucket that no page of the build names any more (tools/deploy/hidden-media.mjs).
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { MediaReview } from '../../tools/ingest/lib/media-review.ts';
import { readHiddenRule } from '../../tools/deploy/lib/uploadable.ts';
import { hiddenMedia, main, namedIn } from '../../tools/deploy/hidden-media.mjs';
import { fakeS3, makeFixture, siteFiles, testStore } from './helpers.js';

test('a media file is found in every way that a page may name it', () => {
  const keys = new Set(['met/1-960.avif', 'met/2-960.avif', 'film/f.mp4', 'a/media/x.webp', 'share/c.jpg']);
  const found = (text) => [...namedIn(text, keys)];
  for (const text of ['<img src="/media/met/1-960.avif">', '<img srcset="/media/met/0-1.avif 480w, /media/met/1-960.avif 960w">', '"https:\\/\\/x.org\\/media\\/met\\/1-960.avif"', 'url(/media/met/1-960.avif)',
    '{"p":"met/1-960.avif"}', '?u=%2Fmedia%2Fmet%2F1-960.avif', '../media/met/1-960.avif?v=2', 'https://x.org/media/met/1-960.avif.']) assert.deepEqual(found(text), ['met/1-960.avif'], text);
  assert.deepEqual(found('/media/a/media/x.webp'), ['a/media/x.webp']);
  for (const text of ['', 'met/1-960', '/media/met/11-960.avif', 'xmet/1-960.avif']) assert.deepEqual(found(text), [], text);
});

test('the media that no page names: plain keys and addresses, and nothing is touched', async (t) => {
  const files = siteFiles();
  files['index.html'] = files['index.html'].replace('</body>', '<img src="/media/met/1-960.avif" alt=""></body>');
  assert.match(files['index.html'], /met\/1-960/);
  const fx = await makeFixture({ files });
  t.after(fx.remove);
  const dir = await mkdtemp(join(tmpdir(), 'museum-hidden-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const h = 'a'.repeat(64);
  const index = join(dir, 'media');
  await mkdir(index);
  await writeFile(join(index, 'packs.json'), JSON.stringify({ v: 1, packs: [{ name: 'pack-0001.tar', sha256: h, bytes: 9, files: 1 }] }));
  await writeFile(join(index, 'files-00.jsonl'), `${JSON.stringify({ k: 'met/9-480.avif', h, n: 1, p: 'pack-0001.tar' })}\n`);
  const manifest = { v: 1, files: { 'met/1-960.avif': { h, n: 1 }, 'met/9-480.avif': { h, n: 1 }, 'hidden/7-960.avif': { h, n: 1 } } };
  const s3 = fakeS3();
  s3.objects.set('islam-museum-uat/morocco/_meta/media-manifest.json', { bytes: Buffer.from(JSON.stringify(manifest)), etag: '"x"' });
  const lines = [];
  const [summary, out] = [join(dir, 'summary.md'), join(dir, 'out.tsv')];
  const result = await main(['--environment', 'uat', '--dist', fx.dist, '--index', index, '--min-pages', '1', '--out', out], { env: { GITHUB_STEP_SUMMARY: summary }, log: (line) => lines.push(line), makeStore: (target) => testStore(s3, { bucket: target.bucket }) });
  assert.equal(result.held, 3);
  assert.deepEqual(result.hidden.map((one) => [one.key, one.address, one.listed]), [
    ['morocco/media/hidden/7-960.avif', 'https://uat-morocco.islam.museum/media/hidden/7-960.avif', false],
    ['morocco/media/met/9-480.avif', 'https://uat-morocco.islam.museum/media/met/9-480.avif', true],
  ]);
  // Each key and each address stands on a line of its own, ready to be copied.
  for (const one of result.hidden) for (const line of [one.key, one.address]) assert.ok(lines.includes(line), line);
  assert.match(lines[0], /2 of the 3 media files.*Nothing was deleted.*1 of them is still in the media index/);
  assert.match(await readFile(summary, 'utf8'), /\| `morocco\/media\/hidden\/7-960\.avif` \| https:\/\/uat-morocco/);
  assert.equal((await readFile(out, 'utf8')).split('\n').length, 3);
  // It reads, and makes no request of another kind.
  assert.deepEqual(s3.ops.filter((op) => !['get', 'getText', 'read'].includes(op.op)), []);
  assert.equal(s3.objects.size, 1);

  const ask = (options) => hiddenMedia({ environmentName: 'production', manifest, dist: fx.dist, minPages: 1, ...options });
  assert.equal((await ask()).hidden[0].address, 'https://morocco.islam.museum/media/hidden/7-960.avif');
  assert.deepEqual(await ask({ manifest: null }), { held: 0, hidden: [] });
  // A part of a museum would list living pictures; a run without the number is not trusted either.
  await assert.rejects(ask({ minPages: 1000 }), /fewer than --min-pages \(1000\)/);
  await assert.rejects(ask({ minPages: undefined }), /--min-pages is needed/);
  await assert.rejects(ask({ manifest: { v: 2, files: {} } }), /not a manifest of version 1/);
  await assert.rejects(ask({ manifest: { v: 1, files: { '../../other/site/index.html': { h, n: 1 } } } }), /refusing/);
  await assert.rejects(ask({ dist: index }), /run the build/);
});

test('a file of a hidden picture is on the list also when a page still names it, by the one list that the upload reads', async (t) => {
  const review = MediaReview.load();
  const id = review.lined().find((one) => review.lineOf(one).say === 'hide');
  const base = id.slice('media/'.length).replace('-', '/');
  const files = siteFiles();
  files['index.html'] = files['index.html'].replace('</body>', `<img src="/media/${base}-960.avif" alt=""><img src="/media/test/open-960.avif" alt=""></body>`);
  const fx = await makeFixture({ files });
  t.after(fx.remove);
  const h = 'a'.repeat(64);
  const manifest = join(fx.dist, '..', `manifest-${process.pid}.json`);
  await writeFile(manifest, JSON.stringify({ v: 1, files: Object.fromEntries([`${base}-960.avif`, `share/${base}.jpg`, 'test/open-960.avif', 'test/old-960.avif'].map((k) => [k, { h, n: 1 }])) }));
  t.after(() => rm(manifest, { force: true }));
  const lines = [];
  // The command as the workflow starts it: it reads the rule by itself.
  const { hidden } = await main(['--environment', 'uat', '--dist', fx.dist, '--min-pages', '1', '--manifest', manifest], { env: {}, log: (line) => lines.push(line) });
  const why = readHiddenRule();
  assert.deepEqual(hidden.map((one) => [one.k, one.why, one.named]), [
    [`${base}-960.avif`, why(`${base}-960.avif`), true], [`share/${base}.jpg`, why(`share/${base}.jpg`), undefined], ['test/old-960.avif', undefined, undefined],
  ]);
  assert.match(hidden[0].why, /the list of looks leaves it out/);
  assert.match(lines[0], /2 of them are files of hidden pictures: delete them first\. 1 of these is still named by a page/);
  assert.ok(lines.includes(hidden[0].key) && lines.includes(`${base}-960.avif: ${hidden[0].why}`));
});
