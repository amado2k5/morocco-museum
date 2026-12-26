#!/usr/bin/env node
// Proves the whole path of the museum on this machine, from the build to a visitor's request, with stand-ins for the
// bucket and for the graph database. Nothing here calls Cloudflare, R2 or Neo4j, and nothing is written outside this
// process.
//
//   node tools/dev/prove-path.mjs [--dist dist] [--media <folder>] [--sample 20] [--nodes 25000] [--record <id>]
//
//   --dist     the build (npm run build)
//   --media    a folder that stands for morocco/media/ (tools/media writes it under $MUSEUM_WORK/media); with it the
//              pictures of the pages are asked for too
//   --sample   how many pages the smoke test compares with the built files
//   --nodes    how many nodes the stand-in database loads (tools/dev/graph-local.mjs)
//   --record   the record of step 8 (the record of the smoke test without the option), as class/slug
//
// The steps, each with the tool that a deploy uses for it:
//   1. the build is read as the publisher reads it (tools/deploy/publish.mjs, loadBuild)
//   2. the publisher plans against an empty stand-in bucket and writes nothing (--plan-only)
//   3. the publisher runs: every file is written, and no key is outside morocco/
//   4. the publisher runs again on the same build: it has nothing to write
//   5. the records are projected, synchronised into a stand-in database, and the graph Worker's code answers
//      (tools/dev/graph-local.mjs)
//   6. the site Worker's code serves what the publisher wrote, with the graph service behind /api/graph/
//   7. the smoke test of a deploy passes against it (tools/deploy/smoke.mjs), with the parts "texts" and "graph"
//   8. a record with an edge is asked for through the site: the page, and its neighbours from the graph service
//
// The stand-in bucket and the stand-in database are those of the tests. The real Workers runtime is not started
// here: tests/workers/site-workerd.test.js does that, with the same Worker code.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeS3, testStore } from '../../tests/deploy/helpers.js';
import { isMain, parseArgs } from '../deploy/lib/args.mjs';
import { environment } from '../deploy/lib/environments.mjs';
import { loadBuild, publish } from '../deploy/publish.mjs';
import { GRAPH_QUESTION, GRAPH_RECORD } from '../deploy/smoke-parts.mjs';
import { smoke } from '../deploy/smoke.mjs';
import { memoryBucket } from './bucket.mjs';
import { listen } from './serve.mjs';

const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)));
/** The folder of this museum in the bucket. Every key that the publisher writes must begin with it. */
const FOLDER = 'morocco/';
const count = (n) => n.toLocaleString('en-GB');

/** Every file under `dir`, as a path with forward slashes from `dir`. */
function filesUnder(dir) {
  const out = [];
  const walk = (at) => {
    for (const name of readdirSync(at).sort()) {
      if (name.startsWith('._')) continue;
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(dir, path).split(sep).join('/'));
    }
  };
  walk(dir);
  return out;
}

/** A port of this machine that nothing listens on. */
function freePort() {
  return new Promise((done, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
}

/** Starts the graph service of this machine and resolves when it answers. Returns { origin, loaded, stop }. */
function startGraph(port, nodes, waitMs) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(ROOT, 'tools/dev/graph-local.mjs'), '--port', String(port), '--nodes', String(nodes)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    let loaded = '';
    const stop = () => new Promise((ended) => { if (child.exitCode !== null) ended(); else { child.once('exit', () => ended()); child.kill(); } });
    const timer = setTimeout(() => { stop(); fail(new Error(`the graph service of this machine did not answer in ${waitMs / 1000} s; it said: ${said.trim().slice(-400)}`)); }, waitMs);
    child.stderr.on('data', (chunk) => { said += chunk; });
    child.stdout.on('data', (chunk) => {
      said += chunk;
      loaded = /Loaded [^\n]*/.exec(said)?.[0] ?? loaded;
      if (said.includes('/api/graph/health')) { clearTimeout(timer); done({ origin: `http://127.0.0.1:${port}`, loaded, stop }); }
    });
    child.once('exit', (code) => { clearTimeout(timer); fail(new Error(`the graph service of this machine ended with code ${code}: ${said.trim().slice(-400)}`)); });
  });
}

/**
 * Runs the steps. `log` gets one line a step. Returns { ok, steps: [{ n, name, ok, detail }] }; a step that fails
 * ends the run, because every later step stands on it.
 */
export async function provePath({ dist = 'dist', media = null, sample = 20, nodes = 25_000, record = GRAPH_RECORD, graphWaitMs = 600_000, log = console.log } = {}) {
  const steps = [];
  const step = (name, ok, detail) => {
    steps.push({ n: steps.length + 1, name, ok, detail });
    log(`${ok ? 'ok  ' : 'FAIL'}  ${steps.length}. ${name}: ${detail}`);
    if (!ok) throw Object.assign(new Error(name), { proved: false });
  };
  const closers = [];
  try {
    // 1. The build, as the publisher reads it.
    const build = await loadBuild(dist);
    const paths = Object.keys(build.files);
    const pages = paths.filter((p) => p.endsWith('.html'));
    step('the build', paths.length > 0 && pages.length > 0, `${count(paths.length)} files, ${count(pages.length)} of them pages, from ${resolve(dist)}`);

    // 2. The plan against an empty bucket. The stand-in counts every request, so "nothing was written" is counted.
    const target = environment('uat');
    const s3 = fakeS3({ buckets: [target.bucket] });
    const store = testStore(s3, { bucket: target.bucket });
    const quiet = () => {};
    const run = (options) => publish({
      store, dir: dist, environmentName: target.name, maxWrites: paths.length + 100, commit: '0'.repeat(40), time: '2026-01-01T00:00:00.000Z',
      sameKeySpacingMs: 0, pause: async () => {}, log: quiet, ...options,
    });
    const planned = await run({ planOnly: true });
    step('the publisher plans and writes nothing', planned.published === false && s3.objects.size === 0 && planned.plan.writes.length >= paths.length,
      `${count(planned.plan.writes.length)} writes and ${count(planned.plan.deletes.length)} deletes planned; ${count(s3.objects.size)} objects in the bucket after the plan${planned.refused.length ? `; a real run would be refused: ${planned.refused.join('; ')}` : ''}`);

    // 3. The real run. Every key is in this museum's folder.
    const first = await run({ planOnly: false, id: 'prove-path-first' });
    const keys = [...s3.objects.keys()].map((id) => id.slice(target.bucket.length + 1));
    const outside = keys.filter((key) => !key.startsWith(FOLDER));
    const foreign = [...s3.objects.keys()].filter((id) => !id.startsWith(`${target.bucket}/`));
    step('the publisher writes the build', first.published === true && outside.length === 0 && foreign.length === 0 && keys.length >= paths.length,
      `${count(keys.length)} objects in ${target.bucket}, every key under ${FOLDER}${outside.length ? `; OUTSIDE: ${outside.slice(0, 3).join(', ')}` : ''}${foreign.length ? `; in another bucket: ${foreign.slice(0, 3).join(', ')}` : ''}`);

    // 4. The same build again: no file of the site is written a second time.
    const second = await run({ planOnly: true });
    const again = second.plan.writes.filter((w) => !String(w.key ?? w.path ?? '').includes('_meta/'));
    step('the publisher has nothing more to write', again.length === 0 && second.plan.deletes.length === 0,
      `${count(again.length)} files of the site to write and ${count(second.plan.deletes.length)} to delete on a second run`);

    // 5. The graph: the projection, the sync into the stand-in database, the graph Worker's code.
    const graph = await startGraph(await freePort(), nodes, graphWaitMs);
    closers.push(graph.stop);
    step('the graph service of this machine', graph.loaded !== '', graph.loaded || 'it answered and did not say what it loaded');

    // 6. The site Worker's code over what the publisher wrote (and the pictures, where a folder is given).
    const objects = new Map(keys.map((key) => [key, s3.objects.get(`${target.bucket}/${key}`).bytes]));
    const pictures = media && existsSync(media) ? filesUnder(media) : [];
    for (const path of pictures) objects.set(`${FOLDER}media/${path}`, readFileSync(join(media, path)));
    const site = await listen({ bucket: memoryBucket(objects), robots: 'noindex', graph: graph.origin });
    closers.push(site.close);
    const home = await fetch(`${site.origin}/`);
    const homeText = await home.text();
    step('the site Worker serves what was published', home.status === 200 && homeText.includes('<main'),
      `GET / answers ${home.status} with ${count(homeText.length)} characters, at ${site.origin}${pictures.length ? `; ${count(pictures.length)} media files stand in for ${FOLDER}media/` : '; no media folder was given'}`);

    // 7. The smoke test of a deploy.
    const result = await smoke({ origin: site.origin, robots: 'noindex', dist, sample, parts: ['texts', 'graph'], log: quiet });
    const failed = result.checks.filter((c) => !c.ok);
    step('the smoke test of a deploy', result.ok, failed.length ? failed.slice(0, 5).map((c) => `${c.name} (${c.detail})`).join('; ') : `all ${result.checks.length} checks pass${result.warnings.length ? `; warnings: ${result.warnings.join('; ')}` : ''}`);

    // 8. One record through the site: its page, and its links from the graph service behind the site.
    if (!/^[a-z]+\/[a-z0-9-]+$/.test(record)) throw new Error(`--record must be a record id as class/slug, not "${record}"`);
    const question = record === GRAPH_RECORD ? GRAPH_QUESTION : `/api/graph/neighbours?id=${record}&limit=5`;
    const page = await fetch(`${site.origin}/${record}/`);
    const answer = await fetch(`${site.origin}${question}`);
    const body = answer.headers.get('content-type')?.includes('json') ? await answer.json() : null;
    const edges = body?.counts?.edges ?? 0;
    step('a record and its links', page.status === 200 && answer.status === 200 && body?.record?.id === record && edges > 0,
      `GET /${record}/ answers ${page.status}; ${question} answers ${answer.status} for "${body?.record?.label ?? body?.error?.message ?? 'no record'}" with ${count(edges)} links`);

    // Pictures, where there are any: the first picture that a page names must come from the bucket.
    if (pictures.length) {
      const picture = pictures.find((p) => /\.(avif|webp|jpg)$/.test(p));
      const got = await fetch(`${site.origin}/media/${picture}`);
      const bytes = Buffer.from(await got.arrayBuffer());
      step('a picture from the bucket', got.status === 200 && bytes.length === statSync(join(media, picture)).size, `GET /media/${picture} answers ${got.status} with ${count(bytes.length)} bytes`);
    }
    return { ok: true, steps };
  } catch (error) {
    if (error.proved !== false) { steps.push({ n: steps.length + 1, name: 'the run', ok: false, detail: error.message }); log(`FAIL  ${steps.length}. the run: ${error.message}`); }
    return { ok: false, steps };
  } finally {
    for (const close of closers.reverse()) await close().catch(() => {});
  }
}

const USAGE = 'usage: node tools/dev/prove-path.mjs [--dist dist] [--media <folder>] [--sample 20] [--nodes 25000] [--record <class/slug>]';

if (isMain(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2), { values: ['dist', 'media', 'sample', 'nodes', 'record'], flags: [] });
    const { ok, steps } = await provePath({
      dist: options.dist ?? 'dist', media: options.media ?? null,
      sample: Number(options.sample ?? 20), nodes: Number(options.nodes ?? 25_000), record: options.record ?? GRAPH_RECORD,
    });
    console.log(ok ? `The path holds: ${steps.length} steps, from the build to a visitor's request.` : '::error::The path is broken at the step marked FAIL.');
    process.exit(ok ? 0 : 1);
  } catch (error) {
    console.error(`${error.message}\n${USAGE}`);
    process.exit(2);
  }
}
