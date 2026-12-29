// The guards that keep the deploy tools inside the museum's own folder of its own two buckets, and the agreement
// between the tools' table of environments and the Worker's configuration files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isMain, parseArgs, wholeNumber } from '../../tools/deploy/lib/args.mjs';
import { BUCKETS, ENVIRONMENTS, MEDIA_RELEASE, PRODUCTION_ORIGIN, REPOSITORY, environment } from '../../tools/deploy/lib/environments.mjs';
import { assertBucket, assertKey } from '../../tools/deploy/lib/guard.mjs';
import { PREFIX } from '../../workers/site/src/route.js';
import { fakeS3, testStore } from './helpers.js';

const OUTSIDE = [
  'site/index.html', 'morocco', 'morocco/', 'Morocco/site/index.html', 'moroccan/site/x', 'school/index.html', 'search/index.json',
  '/morocco/site/index.html', 'morocco/../school/index.html', 'morocco/site/../../school/x', 'morocco/./site/x', 'morocco//site/x',
  'morocco/site/', 'morocco/site/a b.html', 'morocco/site/%2e%2e/x', 'morocco/site/.env', 'morocco/site/a\\b', 'morocco/site/a?b',
  'morocco/site/a\nb', '', null, undefined, 7, `morocco/site/${'a'.repeat(1000)}`, 'morocco/other/x.json', 'morocco/x.json',
  'morocco/site', 'morocco/_meta/.hidden', 'morocco/media/.well-known/../x',
];

test('a key outside morocco/ is refused', () => {
  for (const key of OUTSIDE) assert.throws(() => assertKey(key), /refusing to touch/, JSON.stringify(key));
});

/**
 * The folder of a sister museum in the same two buckets. Nothing of this museum may ever touch it. Its name is the
 * first part of the sister's host, and the site configuration holds that host: this file does not spell the folder
 * out, because the check `residue` refuses the folder of another museum on every line, a marked line included.
 */
const SISTER = JSON.parse(readFileSync(new URL('../../site/config/site.json', import.meta.url), 'utf8')).sisters
  .map((sister) => new URL(sister.url).hostname).find((host) => /^[a-z]+\.islam\.museum$/.test(host));
const FOREIGN = `${SISTER.split('.')[0]}/`;
/** Keys that are plain and whole in a sister museum's folder, and keys at the root of the bucket. */
const NOT_OURS = [
  ...['site/index.html', 'site/assets/site.css', 'media/met/1-960.avif', 'tiles/land.pmtiles', '_meta/manifest.json', '_meta/redirects.json', '_meta/deploys/20261224T101500Z-04944d0.json'].map((rest) => `${FOREIGN}${rest}`),
  'index.html', 'manifest.json', '_meta/manifest.json', 'media/a.avif', 'tiles/a.pmtiles', 'school/site/index.html', 'search/index.json',
  `morocco/site/../../${FOREIGN}site/index.html`, `morocco/${FOREIGN}../../${FOREIGN}site/index.html`, `${FOREIGN}morocco/site/index.html`,
];

test('a key in the folder of a sister museum, or at the root of the bucket, is refused', () => {
  // The folder of the sister museum is a real folder name, and it is not this museum's.
  assert.match(FOREIGN, /^[a-z]{3,}\/$/);
  assert.notEqual(FOREIGN, PREFIX);
  for (const key of NOT_OURS) assert.throws(() => assertKey(key), /refusing to touch/, key);
  // The guard's own prefix is this museum's, and the Worker's prefix is the same one.
  assert.equal(PREFIX, 'morocco/');
  assert.throws(() => assertKey(PREFIX), /refusing to touch/);
});

test('the store makes no request for a key of a sister museum or of the root: not a read, a write or a delete', async () => {
  const s3 = fakeS3();
  const held = { [`${FOREIGN}_meta/manifest.json`]: '{"v":1,"files":{}}', [`${FOREIGN}site/index.html`]: 'theirs', 'index.html': 'root' };
  for (const [key, text] of Object.entries(held)) s3.objects.set(`islam-museum-uat/${key}`, { bytes: Buffer.from(text), contentType: 'text/plain', cacheControl: null, etag: '"x"' });
  const store = testStore(s3);
  for (const key of NOT_OURS) {
    await assert.rejects(store.readJson(key), /refusing to touch/, key);
    await assert.rejects(store.writeJson(key, {}), /refusing to touch/, key);
    await assert.rejects(store.uploadFile(key, { file: '/nowhere', size: 1, sha256: 'x' }, { contentType: 'text/plain' }), /refusing to touch/, key);
    await assert.rejects(store.remove(key), /refusing to touch/, key);
  }
  assert.deepEqual(s3.ops, []);
  // What the sister museum holds is as it was.
  for (const [key, text] of Object.entries(held)) assert.equal(s3.objects.get(`islam-museum-uat/${key}`).bytes.toString(), text, key);
  assert.equal(s3.objects.size, 3);
  assert.equal(s3.classA, 0);
});

test('a plain key under morocco/ passes', () => {
  for (const key of ['morocco/site/index.html', 'morocco/site/place/sijilmasa/index.html', 'morocco/media/commons/1-960.avif', 'morocco/tiles/morocco.pmtiles', 'morocco/_meta/manifest.json', 'morocco/_meta/deploys/20261224T101500Z-04944d0.json', 'morocco/site/.well-known/security.txt']) {
    assert.equal(assertKey(key), key);
  }
});

test('only the two buckets of the museum are accepted', () => {
  assert.deepEqual([...BUCKETS].sort(), ['islam-museum-search', 'islam-museum-uat']);
  for (const bucket of BUCKETS) assert.equal(assertBucket(bucket), bucket);
  for (const bucket of ['islam-museum', 'islam-museum-search-2', 'islam-museum-uat/', 'ISLAM-MUSEUM-UAT', '', undefined, null]) assert.throws(() => assertBucket(bucket), /refusing the bucket/, String(bucket));
});

test('the store refuses a key outside morocco/ on every call, before any request', async () => {
  const s3 = fakeS3();
  const store = testStore(s3);
  for (const key of ['school/index.html', 'morocco/../school/x', 'site/index.html']) {
    await assert.rejects(store.readJson(key), /refusing to touch/);
    await assert.rejects(store.writeJson(key, {}), /refusing to touch/);
    await assert.rejects(store.uploadFile(key, { file: '/nowhere', size: 1, sha256: 'x' }, { contentType: 'text/plain' }), /refusing to touch/);
    await assert.rejects(store.remove(key), /refusing to touch/);
  }
  assert.deepEqual(s3.ops, []);
  assert.throws(() => testStore(s3, { bucket: 'islam-museum' }), /refusing the bucket/);
});

test('an environment is production or uat, by exact name', () => {
  assert.equal(environment('production').bucket, 'islam-museum-search');
  assert.equal(environment('uat').bucket, 'islam-museum-uat');
  assert.equal(PRODUCTION_ORIGIN, 'https://morocco.islam.museum');
  assert.equal(REPOSITORY, 'amado2k5/morocco-museum');
  assert.equal(MEDIA_RELEASE, 'media-packs');
  for (const name of ['prod', 'Production', '', 'toString', '__proto__', 'constructor']) assert.throws(() => environment(name), /unknown environment/, name);
});

/** The few values this test needs from a wrangler file, read with plain patterns. */
function wranglerFacts(file) {
  const text = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
  const value = (pattern) => pattern.exec(text)?.[1] ?? null;
  return {
    text,
    name: value(/^name\s*=\s*"([^"]+)"/m),
    main: value(/^main\s*=\s*"([^"]+)"/m),
    date: value(/^compatibility_date\s*=\s*"([^"]+)"/m),
    pattern: value(/pattern\s*=\s*"([^"]+)"/),
    customDomain: /custom_domain\s*=\s*true/.test(text),
    binding: value(/\[\[r2_buckets\]\][^[]*?binding\s*=\s*"([^"]+)"/),
    bucket: value(/\[\[r2_buckets\]\][^[]*?bucket_name\s*=\s*"([^"]+)"/),
    robots: value(/^ROBOTS\s*=\s*"([^"]*)"/m),
    workersDev: value(/^workers_dev\s*=\s*(\w+)/m),
    previewUrls: value(/^preview_urls\s*=\s*(\w+)/m),
  };
}

test('the Worker configuration of each environment says what the tools say', () => {
  for (const env of Object.values(ENVIRONMENTS)) {
    const facts = wranglerFacts(env.config);
    assert.equal(facts.name, env.worker, env.config);
    assert.equal(facts.main, 'src/index.js');
    assert.equal(facts.pattern, env.host);
    assert.equal(facts.customDomain, true);
    assert.equal(facts.binding, 'SITE_BUCKET');
    assert.equal(facts.bucket, env.bucket);
    assert.equal(facts.robots, env.robots);
    assert.match(facts.date, /^\d{4}-\d{2}-\d{2}$/);
    // No second public address: only the custom domain leads to the Worker.
    assert.equal(facts.workersDev, 'false');
    assert.equal(facts.previewUrls, 'false');
    // The IndexNow key is a secret of the Worker, never a plain variable in a file.
    assert.doesNotMatch(facts.text, /INDEXNOW_KEY\s*=/);
    // The files hold no account id and no token.
    assert.doesNotMatch(facts.text, /account_id|api_token|[0-9a-f]{32}/i);
  }
  assert.equal(wranglerFacts(ENVIRONMENTS.production.config).robots, 'allow');
  assert.notEqual(wranglerFacts(ENVIRONMENTS.uat.config).robots, 'allow');
});

test('the preview configuration is the production configuration, open to crawlers, and nothing else', () => {
  const lines = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').split('\n').filter((line) => line.trim() && !line.trim().startsWith('#'));
  const production = lines(ENVIRONMENTS.production.config);
  const preview = lines(ENVIRONMENTS.production.previewConfig);
  assert.equal(preview.length, production.length);
  const differing = production.map((line, i) => [line, preview[i]]).filter(([a, b]) => a !== b);
  // Founder direction, 28 December 2026: crawlers open for Morocco before the launch check passes,
  // so the preview configuration matches production in every line that is not a comment.
  assert.deepEqual(differing, []);
  assert.equal(wranglerFacts(ENVIRONMENTS.production.previewConfig).robots, 'allow');
  // UAT has no preview: it is closed already.
  assert.equal(ENVIRONMENTS.uat.previewConfig, undefined);
  const text = readFileSync(new URL(`../../${ENVIRONMENTS.production.previewConfig}`, import.meta.url), 'utf8');
  assert.match(text.replace(/\n# /g, ' '), /Deployed only by \.github\/workflows\/deploy-preview\.yml[ ,]/);
  const workflow = readFileSync(new URL('../../.github/workflows/deploy-preview.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes(`wrangler deploy --config ${ENVIRONMENTS.production.previewConfig}`));
  // The production configuration file itself is deployed by the production workflow alone.
  assert.ok(!workflow.split('\n').filter((line) => !line.trim().startsWith('#')).join('\n').includes(ENVIRONMENTS.production.config));
});

test('the graph Worker of each environment has no address of its own, and the site Worker of that environment binds it', () => {
  for (const env of Object.values(ENVIRONMENTS)) {
    const graph = wranglerFacts(env.graphConfig);
    assert.equal(graph.name, env.graphWorker, env.graphConfig);
    assert.equal(graph.main, 'src/index.js');
    // Only the site Worker calls it: no route, no workers.dev address, no preview address.
    assert.doesNotMatch(graph.text, /^\s*(routes?|pattern)\s*=|custom_domain/m);
    assert.equal(graph.workersDev, 'false');
    assert.equal(graph.previewUrls, 'false');
    // It reads no bucket, and its connection is never in a file.
    assert.equal(graph.binding, null);
    assert.doesNotMatch(graph.text, /NEO4J_|account_id|api_token|[0-9a-f]{32}/i);
    const site = wranglerFacts(env.config);
    const services = [...site.text.matchAll(/\[\[services\]\]\s*binding\s*=\s*"([^"]+)"\s*service\s*=\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(services, [['GRAPH', env.graphWorker]], env.config);
  }
  assert.notEqual(ENVIRONMENTS.production.graphWorker, ENVIRONMENTS.uat.graphWorker);
});

test('the Workers of this museum carry its name, and the graph Workers count their requests apart from a sister museum', () => {
  const name = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).name;
  assert.equal(name, 'morocco-museum');
  const counters = [];
  for (const env of Object.values(ENVIRONMENTS)) {
    // Four Workers, four names, all of this museum: a deploy can never replace a Worker of a sister museum.
    for (const worker of [env.worker, env.graphWorker]) assert.ok(worker === name || worker.startsWith(`${name}-`), worker);
    const graph = wranglerFacts(env.graphConfig);
    assert.equal(/^MUSEUM\s*=\s*"([^"]+)"/m.exec(graph.text)?.[1], name, env.graphConfig);
    counters.push(/\[\[ratelimits\]\][^[]*?namespace_id\s*=\s*"(\d+)"/.exec(graph.text)?.[1] ?? null);
  }
  assert.equal(new Set([ENVIRONMENTS.production.worker, ENVIRONMENTS.production.graphWorker, ENVIRONMENTS.uat.worker, ENVIRONMENTS.uat.graphWorker]).size, 4);
  // A counter is named by a number inside the Cloudflare account. The sister museum has 7311 and 7312.
  assert.deepEqual(counters, ['7321', '7322']);
});

test('a configuration file names the workflow that deploys it', () => {
  for (const env of Object.values(ENVIRONMENTS)) {
    const workflow = env.name === 'uat' ? 'deploy-uat.yml' : 'deploy.yml';
    for (const file of [env.config, env.graphConfig]) {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
      assert.match(text.replace(/\n# /g, ' '), new RegExp(`Deployed only by \\.github/workflows/${workflow.replace('.', '\\.')}[ ,]`), file);
      // Every workflow that a comment names is there, and the workflow that deploys the file does so.
      for (const [, named] of text.matchAll(/([a-z0-9-]+\.yml)/g)) readFileSync(new URL(`../../.github/workflows/${named}`, import.meta.url));
      assert.ok(readFileSync(new URL(`../../.github/workflows/${workflow}`, import.meta.url), 'utf8').includes(`wrangler deploy --config ${file}`), file);
    }
  }
});

test('a command line with a mistake is refused', () => {
  const spec = { values: ['dist', 'max-writes'], flags: ['plan-only'] };
  assert.deepEqual(parseArgs(['--dist', 'out', '--plan-only'], spec), { dist: 'out', 'plan-only': true });
  assert.deepEqual(parseArgs([], spec), {});
  for (const argv of [['--unknown'], ['--dist'], ['--dist', '--plan-only'], ['stray'], ['--dist', 'a', '--dist', 'b'], ['--plan-only', 'true']]) {
    assert.throws(() => parseArgs(argv, spec), (error) => error.usage === true, argv.join(' '));
  }
  assert.equal(wholeNumber('20000', 'max-writes', { fallback: 1 }), 20000);
  assert.equal(wholeNumber(undefined, 'max-writes', { fallback: 7 }), 7);
  assert.equal(wholeNumber('', 'max-writes', { fallback: 7 }), 7);
  for (const value of ['-1', '1.5', 'ten', '1e3', ' 5']) assert.throws(() => wholeNumber(value, 'max-writes', { fallback: 1 }), /whole number/, value);
  assert.throws(() => wholeNumber('0', 'concurrency', { fallback: 1, min: 1 }), /at least 1/);
  assert.equal(isMain('file:///nowhere/else.mjs'), false);
});
