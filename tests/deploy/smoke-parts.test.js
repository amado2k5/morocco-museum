// The parts that the smoke test of a deploy asks for (tools/deploy/smoke-parts.mjs): the atlas with its land, the
// media of every family, the texts, and the graph service. A small whole museum is served by the local server, which
// runs the Worker's own code; the graph service is the graph Worker's own code over a stand-in database. Then one
// part after the other is taken away, and each time the test must be red and say in words what is missing.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { stem, wordUrl } from '../../site/scripts/search-text.js';
import { ATLAS_PAGE, GRAPH_QUESTION, GRAPH_RECORD, HEARTBEAT_HOURS, MEDIA_KINDS, PARTS, TEXTS_WORD, familyOf, loadParts, mediaParts, missingPartFiles, partChecks, partFiles } from '../../tools/deploy/smoke-parts.mjs';
import { main as smokeMain } from '../../tools/deploy/smoke.mjs';
import { listen } from '../../tools/dev/serve.mjs';
import { Neo4jClient, splitStatements } from '../../tools/graph/neo4j.ts';
import { project } from '../../tools/graph/project.ts';
import { sync } from '../../tools/graph/sync.ts';
import { allRecords } from '../../tools/ingest/lib/jsonl.ts';
import { handleRequest, heartbeat, forgetRevision } from '../../workers/graph/src/service.js';
import * as S from '../../workers/graph/src/statements.js';
import { FakeNeo4j } from '../graph-fake.ts';
import { bytesOf, makeFixture, sha256, siteFiles } from './helpers.js';

const ROOT = new URL('../../', import.meta.url);
const box = (brand, size, seed) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`, 'latin1'), bytesOf(size - 12, seed)]);
const LAND = {
  'limewash.pmtiles': Buffer.concat([Buffer.from('PMTiles\x03', 'latin1'), bytesOf(60_000, 1)]),
  'night.pmtiles': Buffer.concat([Buffer.from('PMTiles\x03', 'latin1'), bytesOf(50_000, 2)]),
};
const MEDIA = {
  'met/1-960.avif': bytesOf(4096, 5), 'met/2-960.avif': bytesOf(3000, 6), 'cards/1-960.avif': bytesOf(2000, 7), 'film/f-320.avif': bytesOf(900, 8),
  'film/f.mp4': box('isom', 80_000, 3), 'sound/s.m4a': box('M4A ', 30_000, 4), 'models/m.glb': Buffer.concat([Buffer.from('glTF', 'latin1'), bytesOf(5000, 9)]),
};
const PACK_OF = (k) => (k.startsWith('met/') ? 'pack-0001.tar' : k.startsWith('cards/') ? 'share-0001.tar' : 'av-0001.tar');
// PAGE-FAMILY: the pack families of this museum's media, as tools/media/pack.ts names them in derived/media/packs.json.
const FAMILIES = ['pack', 'share'];
/** The invented museum of these tests holds every kind of media, so that the code for each kind is proved. */
const ALL_KINDS = ['model', 'film', 'sound'];
/** The word of the smoke test as the texts file it, and the file that holds it. */
const WORD = stem(TEXTS_WORD.toLowerCase());
const WORD_FILE = wordUrl(WORD).slice(1);

/** The files of a small whole museum: the site of the other tests, an atlas and texts. */
function wholeSite() {
  const page = (title, body) => `<!doctype html>\n<html lang="en"><head><title>${title}</title></head><body>${body}</body></html>\n`;
  return {
    ...siteFiles(),
    [`${ATLAS_PAGE.slice(1)}index.html`]: page('The atlas', '<div id="atlas" data-index="/atlas/index.json" data-tiles-light="/tiles/limewash.pmtiles" data-tiles-dark="/tiles/night.pmtiles"></div>'),
    'atlas/index.json': JSON.stringify({ v: 2, points: 2, top: '/atlas/top.json', files: [{ id: 'gharb', file: '/atlas/gharb.json', n: 1 }] }),
    'atlas/top.json': '[[30.42,-9.6,"place/agadir","Agadir","s",1,60,""]]',
    'atlas/gharb.json': '[[35.19,-6.15,"place/larache","Larache","s",1,60,""]]',
    'search/text/index.json': JSON.stringify({ v: 1, n: 2, per: 16, pages: 2, avg: 6, len: [6, 6], page: [0, 1] }),
    [WORD_FILE]: JSON.stringify({ v: 1, w: { [WORD]: [1, 2] } }),
    'search/text/p/0.json': JSON.stringify({ v: 1, p: [['/place/larache/', 'Larache', 'Larache', '', 'Larache stands on the left bank of its river.'], ['/place/agadir/#the-mountains', 'Agadir', 'Agadir', 'The mountains', 'The High Atlas ends at the Souss plain here.']] }),
  };
}

/** The graph Worker's own code on this machine, over a stand-in database. */
async function graphService(t, { secrets = true } = {}) {
  const fake = new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
  // The stand-in id of an instance: the Worker refuses an address that does not begin with its GRAPH_INSTANCE. The
  // name of the museum is the stamp that the sync below writes: the heartbeat writes only under its own stamp.
  const uri = 'neo4j+s://0a1b2c3d.graph.local.test';
  const env = { MUSEUM: 'smoke-parts', ENVIRONMENT: 'test', GRAPH_INSTANCE: '0a1b2c3d', ALLOWED_ORIGINS: 'localhost', CACHE_SECONDS: '0', ...(secrets ? { NEO4J_URI: uri, NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database } : {}) };
  const server = createServer(async (req, res) => {
    forgetRevision();
    const answer = await handleRequest(new Request(`http://127.0.0.1${req.url}`, { method: req.method }), env, {}, { fetch: fake.fetch, cache: null });
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => server.close(done)));
  // Three invented records around the record of the fixed question, loaded by the real sync.
  const load = async () => {
    const record = (id, kind, label, rel = []) => ({ id, kind, label, imp: 1, src: [{ id: 'source/test-notes' }], prov: { by: 'test/fixture', v: 1 }, rel });
    const want = project([
      record(GRAPH_RECORD, 'chapter', 'The Almoravids', [['follows', 'period/zenata-emirates'], ['rose_in', 'land/draa']]),
      record('period/zenata-emirates', 'chapter', 'The Zenata emirates'), record('land/draa', 'land', 'The Draa'),
    ]);
    const client = new Neo4jClient({ uri, username: fake.username, password: fake.password, database: fake.database }, { fetch: fake.fetch, sleep: async () => {} });
    await sync(client, want, {
      dryRun: false, allowLargeDelete: true, minNodes: 1, batch: 500, page: 500, commit: '0'.repeat(40), at: () => new Date().toISOString(), stamp: 'smoke-parts',
      schema: splitStatements(readFileSync(new URL('tools/graph/schema.cypher', ROOT), 'utf8')), log: () => {},
    });
  };
  return { fake, env, load, origin: `http://127.0.0.1:${server.address().port}`, beat: (now) => heartbeat(env, { fetch: fake.fetch, now }) };
}

/** The small whole museum on a server, with its lists. `without` leaves files out of the build, the media or the land. */
async function museum(t, { without = [], graph = null, build = wholeSite() } = {}) {
  const left = (files) => Object.fromEntries(Object.entries(files).filter(([path]) => !without.includes(path)));
  const fx = await makeFixture({ files: left(build), media: left(MEDIA), tiles: left(LAND) });
  t.after(fx.remove);
  const index = join(fx.root, 'derived-media');
  await mkdir(index);
  const lines = Object.entries(MEDIA).map(([k, bytes]) => `${JSON.stringify({ k, h: sha256(bytes), n: bytes.length, p: PACK_OF(k) })}\n`);
  await writeFile(join(index, 'files-00.jsonl'), lines.slice(0, 3).join(''));
  await writeFile(join(index, 'files-av00.jsonl'), lines.slice(3).join(''));
  // The index of the media always has its list of packs (tools/media/pack.ts writes both), and a deploy looks for it.
  const packs = [...new Set(Object.keys(MEDIA).map(PACK_OF))].sort().map((name) => ({ name, sha256: sha256(Buffer.from(name)), bytes: 1024 }));
  await writeFile(join(index, 'packs.json'), `${JSON.stringify({ v: 1, packs })}\n`);
  const tiles = join(fx.root, 'tiles.json');
  await writeFile(tiles, JSON.stringify({ v: 1, archives: Object.entries(LAND).map(([name, bytes]) => ({ name, sha256: sha256(bytes), bytes: bytes.length })) }));
  const site = await listen({ dist: fx.dist, media: fx.media, tiles: fx.tiles, graph });
  t.after(site.close);
  const summary = join(fx.root, 'summary.md');
  const run = async (options = []) => {
    const out = [];
    const code = await smokeMain(['--origin', site.origin, '--dist', fx.dist, '--media-index', index, '--tiles', tiles, '--parts', PARTS.join(','), ...options], { env: { GITHUB_STEP_SUMMARY: summary }, log: (line) => out.push(line), mediaKinds: ALL_KINDS });
    return { code, text: out.join('\n'), failures: out.filter((line) => line.startsWith('FAIL')), warnings: out.filter((line) => line.startsWith('::warning::')), summary: existsSync(summary) ? await readFile(summary, 'utf8') : '' };
  };
  return { ...fx, index, tilesList: tiles, origin: site.origin, run };
}

test('a whole museum passes, with every part asked for', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  await graph.beat();
  const site = await museum(t, { graph: graph.origin });
  const { code, text, warnings, summary } = await site.run();
  assert.equal(code, 0, text);
  assert.deepEqual(warnings, []);
  for (const name of [
    'the atlas: its page answers and names the land under it', 'the atlas: its index /atlas/index.json answers and lists places', 'the atlas: its index is the one of this build',
    'the atlas: the points of /atlas/top.json', 'the atlas: the points of /atlas/gharb.json',
    'the land under the atlas: the first part of /tiles/limewash.pmtiles', 'the land under the atlas: the last part of /tiles/night.pmtiles',
    'a picture of the family "pack": /media/met/2-960.avif', 'a picture of the family "share": /media/cards/1-960.avif', 'a picture of the family "av": /media/film/f-320.avif',
    'a 3D model: /media/models/m.glb', 'a film: the first part of /media/film/f.mp4', 'a film: the last part of /media/film/f.mp4', 'a sound: the first part of /media/sound/s.m4a',
    'the texts: their index /search/text/index.json answers', `the texts: a search for "${TEXTS_WORD}" finds passages`, 'the texts: the passage found is in /search/text/p/0.json and its page answers',
    'the graph service: /api/graph/health is answered by the graph Worker', `the graph service: a fixed question is answered (${GRAPH_QUESTION})`,
  ]) assert.ok(text.includes(`ok    ${name}`), `missing check: ${name}\n${text}`);
  assert.match(summary, /Passed: all \d+ checks\./);
});

test('one missing part makes the test red, and the sentence says what is missing', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  await graph.beat();
  const cases = [
    [['night.pmtiles'], /the land under the atlas: the first part of \/tiles\/night\.pmtiles {2}\(it is not in the bucket: run the workflow "Media"/, 2],
    [[`${ATLAS_PAGE.slice(1)}index.html`], /the atlas: its page answers and names the land under it {2}\(HTTP 404\)/, 1],
    [['atlas/index.json'], /its index \/atlas\/index\.json answers and lists places {2}\(HTTP 404, not a JSON file: the atlas would show no place\)/, 1],
    [['atlas/gharb.json'], /the points of \/atlas\/gharb\.json {2}\(HTTP 404/, 1],
    [['cards/1-960.avif'], /a picture of the family "share": \/media\/cards\/1-960\.avif {2}\(it is not in the bucket: run the workflow "Media"/, 1, 'media-sample'],
    [['models/m.glb'], /a 3D model: \/media\/models\/m\.glb {2}\(it is not in the bucket/, 1, 'media-sample'],
    [['film/f.mp4'], /a film: the first part of \/media\/film\/f\.mp4 {2}\(it is not in the bucket/, 2, 'media-sample'],
    [['search/text/index.json'], /the texts: their index .* the search in the texts would find nothing/, 1],
    [[WORD_FILE], /the texts: a search for "Atlas" finds passages {2}\(no passage was found/, 1],
    [['search/text/p/0.json'], /the texts: the passage found is in \/search\/text\/p\/0\.json/, 1],
  ];
  for (const [without, pattern, count, also] of cases) {
    const site = await museum(t, { without, graph: graph.origin });
    const { code, text, failures, summary } = await site.run();
    assert.equal(code, 1, `${without} is missing and the test passed\n${text}`);
    const own = also === 'media-sample' ? failures.filter((line) => !/^FAIL {2}(\/media\/|a range request for \/media\/)/.test(line)) : failures;
    assert.equal(own.length, count, `${without}:\n${failures.join('\n')}`);
    assert.match(own.join('\n'), pattern);
    assert.match(summary, /\*\*Failed: \d+ of \d+ checks\.\*\*/);
  }
});

test('a file that is there and is not the right one is red too', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  const site = await museum(t, { graph: graph.origin });
  // The land is another archive; the model has other bytes; the film is not a film.
  await writeFile(join(site.tiles, 'limewash.pmtiles'), LAND['night.pmtiles']);
  await writeFile(join(site.media, 'models/m.glb'), Buffer.concat([Buffer.from('glTF', 'latin1'), bytesOf(5000, 1)]));
  await writeFile(join(site.media, 'film/f.mp4'), bytesOf(80_000, 1));
  const { failures } = await site.run();
  const text = failures.join('\n');
  assert.match(text, /the first part of \/tiles\/limewash\.pmtiles {2}\(content-range bytes 0-16383\/50008 \(the file of the list has 60008 bytes\)/);
  assert.match(text, /a 3D model: .*its bytes are not the ones that the media index gives/);
  assert.match(text, /a film: the first part of .*the file does not begin as a file of its kind does/);
});

test('an empty or a resting database is a warning; a graph Worker with no connection, or none, is red', async (t) => {
  // Empty: the site passes, and the warning names the workflow to start.
  const empty = await graphService(t);
  const first = await (await museum(t, { graph: empty.origin })).run();
  assert.equal(first.code, 0, first.text);
  assert.equal(first.warnings.length, 1);
  assert.match(first.warnings[0], /THE GRAPH DATABASE IS EMPTY.*every other page is complete\. Start the workflow "Neo4j sync" on main/);
  assert.match(first.summary, /> \[!WARNING\]\n> THE GRAPH DATABASE IS EMPTY/);
  // A sync is at work, or one broke off.
  const loading = await graphService(t);
  await loading.load();
  loading.fake.meta.set('sync', { ...loading.fake.meta.get('sync'), loading: 'f'.repeat(16) });
  const during = await (await museum(t, { graph: loading.origin })).run();
  assert.equal(during.code, 0, during.text);
  assert.equal(during.warnings.length, 1, during.text);
  assert.match(during.warnings[0], /THE GRAPH DATABASE IS BEING LOADED, or a load broke off.*start it again on main/);
  // Paused: no answer, an answer with no result, or an error of the database.
  for (const failure of [{ kind: 'network', code: 'ENOTFOUND' }, { kind: 'status', status: 503 }, { kind: 'status', status: 404 }, { kind: 'neo4j', code: 'Neo.TransientError.General.DatabaseUnavailable', message: 'x', status: 503 }]) {
    const paused = await graphService(t);
    await paused.load();
    for (let i = 0; i < 4; i++) paused.fake.failures.push(failure);
    const run = await (await museum(t, { graph: paused.origin })).run();
    assert.equal(run.code, 0, run.text);
    assert.equal(run.warnings.length, 1, run.text);
    assert.match(run.warnings[0], /THE GRAPH DATABASE IS RESTING \("The graph database [^"]+"\).*press the resume button/);
  }
  // The graph Worker did not get its secrets.
  const bare = await graphService(t, { secrets: false });
  const unset = await (await museum(t, { graph: bare.origin })).run();
  assert.equal(unset.code, 1);
  assert.match(unset.failures.join('\n'), /one of the secrets NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE is missing from it/);
  // The secrets are of another instance.
  const wrong = await graphService(t);
  wrong.env.NEO4J_PASSWORD = 'another';
  const refused = await (await museum(t, { graph: wrong.origin })).run();
  assert.equal(refused.code, 1);
  assert.match(refused.failures.join('\n'), /the database refused the name or the password/);
  assert.doesNotMatch(refused.text, /another/);
  // The address is of another instance: the Worker asks it nothing, and the deploy is red, not a warning.
  const foreign = await graphService(t);
  await foreign.load();
  foreign.env.NEO4J_URI = 'neo4j+s://ffff0000.graph.local.test';
  const calls = foreign.fake.calls.length;
  const elsewhere = await (await museum(t, { graph: foreign.origin })).run();
  assert.equal(elsewhere.code, 1);
  assert.match(elsewhere.failures.join('\n'), /the secret NEO4J_URI does not name the instance of this museum, whose id is GRAPH_INSTANCE/);
  assert.equal(elsewhere.warnings.length, 0, 'a wrong instance is never taken for a resting database');
  assert.doesNotMatch(elsewhere.text, /ffff0000|graph\.local\.test/);
  assert.equal(foreign.fake.calls.length, calls, 'no request went to the other instance');
  // The site Worker has no binding.
  const none = await (await museum(t)).run();
  assert.equal(none.code, 1);
  assert.match(none.failures.join('\n'), /the site Worker has no binding to the graph Worker/);
});

test('an old heartbeat is a warning', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  await graph.beat(() => Date.now() - (HEARTBEAT_HOURS + 1) * 3_600_000);
  const { code, warnings } = await (await museum(t, { graph: graph.origin })).run();
  assert.equal(code, 0);
  assert.match(warnings.join('\n'), /The last heartbeat of the graph database is of .*Neo4j keep awake/);
});

test('the parts are asked for by name, and only when they are asked for', async (t) => {
  const site = await museum(t, { without: ['night.pmtiles', 'film/f.mp4'] });
  const calls = [];
  const none = await partChecks({ parts: [], get: async (path) => { calls.push(path); }, ...(await loadParts({ parts: [], tilesList: '/nowhere', mediaIndex: '/nowhere' })) });
  assert.deepEqual([none.checks, none.warnings, calls], [[], [], []]);
  for (const parts of ['atlas,film', 'graph,', 'Atlas']) await assert.rejects(smokeMain(['--origin', site.origin, '--parts', parts], { env: {}, log: () => {} }), (error) => error.usage === true && /the parts are atlas, media, texts, graph/.test(error.message), parts);
  assert.equal(familyOf('pack-0007.tar'), 'pack');
  assert.equal(familyOf('share-0001.tar'), 'share');
});

test('before a deploy publishes, a file that the smoke test will read and that is not there is named, with the tool that writes it', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'museum-part-files-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const index = join(dir, 'derived', 'media');
  const list = join(dir, 'derived', 'tiles', 'tiles.json');
  const every = ['--files-only', '--media-index', index, '--tiles', list, '--parts', PARTS.join(',')];
  const run = async (argv, env = {}) => {
    const lines = [];
    let asked = 0;
    const code = await smokeMain(argv, { env, log: (line) => lines.push(line), fetch: async () => { asked += 1; throw new Error('no host is asked'); } });
    assert.equal(asked, 0, 'a host was asked');
    return { code, lines };
  };
  // Nothing is there, as in a commit before the media set and the maps set: both files are named, and the run is red.
  const summary = join(dir, 'summary.md');
  const none = await run(every, { GITHUB_STEP_SUMMARY: summary });
  assert.equal(none.code, 1);
  assert.deepEqual(none.lines, [
    `::error::The list of the tile archives is not in the commit (${list} is missing), and the smoke test reads it for the part "atlas". tools/maps/tile-list.mjs writes it: run that tool, commit what it wrote, then start this workflow again.`,
    `::error::The index of the media packs is not in the commit (${join(index, 'packs.json')} is missing), and the smoke test reads it for the part "media". tools/media/pack.ts writes it: run that tool, commit what it wrote, then start this workflow again.`,
  ]);
  assert.match(await readFile(summary, 'utf8'), /\*\*Nothing was published\.\*\* The list of the tile archives is not in the commit \(.*tiles\.json is missing\).* The index of the media packs is not in the commit \(.*packs\.json is missing\)/);
  // The tools that the sentences name are tools of the repository.
  for (const { tool } of partFiles({ parts: PARTS, tilesList: list, mediaIndex: index })) assert.ok(existsSync(new URL(tool, ROOT)), tool);
  // The smoke test itself says the same words, should it ever be started without the files: not a bare ENOENT.
  await assert.rejects(loadParts({ parts: ['media'], tilesList: list, mediaIndex: index }), /^Error: The index of the media packs is not in the commit \(.*packs\.json is missing\), and the smoke test reads it for the part "media"\. tools\/media\/pack\.ts writes it/);
  await assert.rejects(loadParts({ parts: ['atlas'], tilesList: list, mediaIndex: index }), /^Error: The list of the tile archives is not in the commit \(.*tiles\.json is missing\).*tools\/maps\/tile-list\.mjs writes it/);
  // The folder of the index alone is not the index.
  await mkdir(index, { recursive: true });
  await writeFile(join(index, 'files-00.jsonl'), '');
  assert.equal((await run(every)).code, 1);
  assert.equal((await run(['--files-only', '--media-index', index, '--tiles', list, '--parts', 'media'])).lines.length, 1);
  // The index is there and the list is not: the list alone is named. A part that is not asked for needs no file.
  await writeFile(join(index, 'packs.json'), '{"v":1,"packs":[]}\n');
  const half = await run(every);
  assert.equal(half.code, 1);
  assert.equal(half.lines.length, 1);
  assert.match(half.lines[0], /^::error::The list of the tile archives is not in the commit \(.*tiles\.json is missing\)/);
  assert.deepEqual(await run(['--files-only', '--media-index', index, '--tiles', list, '--parts', 'media,texts,graph']), { code: 0, lines: ['The commit holds every file that the smoke test reads for the parts media, texts, graph.'] });
  assert.equal((await run(['--files-only', '--tiles', list, '--media-index', index])).code, 0, 'no part, no file');
  // Both are there.
  await mkdir(join(dir, 'derived', 'tiles'), { recursive: true });
  await writeFile(list, '{"v":1,"archives":[]}\n');
  assert.deepEqual(await run(every), { code: 0, lines: [`The commit holds every file that the smoke test reads for the parts ${PARTS.join(', ')}.`] });
  assert.deepEqual(missingPartFiles({ parts: PARTS, tilesList: list, mediaIndex: index }), []);
  // The parts that read no file are "texts" and "graph".
  assert.deepEqual(partFiles({ parts: PARTS, tilesList: 'a', mediaIndex: 'b' }).map((f) => [f.part, f.file]), [['atlas', 'a'], ['media', join('b', 'packs.json')]]);
  // Without other words the tool looks where the deploy workflows look: derived/media and derived/tiles/tiles.json.
  const usual = await run(['--files-only', '--parts', PARTS.join(',')]);
  const there = (file) => existsSync(new URL(file, ROOT));
  assert.equal(usual.code, there('derived/media/packs.json') && there('derived/tiles/tiles.json') ? 0 : 1);
  assert.equal(usual.lines.some((line) => line.includes('(derived/media/packs.json is missing)')), !there('derived/media/packs.json'));
  assert.equal(usual.lines.some((line) => line.includes('(derived/tiles/tiles.json is missing)')), !there('derived/tiles/tiles.json'));
  // An option of the real test has no meaning here, and a wrong part is refused as always.
  await assert.rejects(run(['--files-only', '--origin', 'http://127.0.0.1:1']), (error) => error.usage === true && /--files-only asks no host/.test(error.message));
  await assert.rejects(run(['--files-only', '--parts', 'media,films']), (error) => error.usage === true && /--parts names "films"/.test(error.message));
});

test('the fixed question names a chapter of the schema, and the atlas is asked for at its address', () => {
  const chapters = JSON.parse(readFileSync(new URL('schema/periods.json', ROOT), 'utf8')).chapters.map((chapter) => chapter.id);
  assert.ok(chapters.includes(GRAPH_RECORD), `${GRAPH_RECORD} is not a chapter of schema/periods.json`);
  assert.equal(GRAPH_QUESTION, `/api/graph/neighbours?id=${GRAPH_RECORD}&limit=5`);
  assert.equal(ATLAS_PAGE, '/land/atlas/');
  // The museum holds pictures only (decision D71).
  assert.deepEqual([...MEDIA_KINDS], []);
  // The record of the fixed question is a record of the museum.
  assert.ok([...allRecords([GRAPH_RECORD.slice(0, GRAPH_RECORD.indexOf('/'))])].some((r) => r.id === GRAPH_RECORD), `${GRAPH_RECORD} is not in data/`);
});

// The media come with the media set. Until their index is in git this test waits; from then on the index must
// hold what a deploy asks for.
const NO_MEDIA = existsSync(new URL('derived/media', ROOT)) ? false : 'derived/media is not in git yet: the media set writes the index of the packs';

test('the media index in git holds what a deploy asks for, or the launch check says what it lacks', { skip: NO_MEDIA }, async () => {
  const media = await mediaParts(new URL('derived/media', ROOT).pathname);
  // The index has the main packs, and it names no family that the tools do not know.
  const families = media.pictures.map((p) => p.family);
  assert.ok(families.includes('pack'), 'the media index lists no picture of the main packs');
  assert.deepEqual(families.filter((f) => !FAMILIES.includes(f)), []);
  // A kind that a deploy asks for is in the index, or it is a point of the launch check: it is never lost.
  const { launchPoints, MEDIA_PACKS, DEPLOY_FAMILIES, pictureFamilies } = await import('../../tools/check/launch.ts');
  const points = launchPoints(null).filter((p) => p.file === MEDIA_PACKS).map((p) => p.message);
  // The same holds for a family of pictures. A whole museum has a picture of each: `deepEqual(families, FAMILIES)`.
  // Until then each family that the index lacks is a point of the launch check.
  assert.deepEqual(Object.keys(DEPLOY_FAMILIES), FAMILIES);
  assert.deepEqual([...pictureFamilies()].sort(), families);
  for (const family of FAMILIES) {
    if (!families.includes(family)) assert.ok(points.some((m) => m.startsWith(`the index of the media lists no picture of the family "${family}" `)), `the media index lists no picture of the family "${family}", and the launch check does not say so`);
  }
  const ending = { model: /\.glb$/, film: /\.mp4$/, sound: /\.m4a$/ };
  for (const kind of MEDIA_KINDS) {
    if (media[kind]) assert.match(media[kind].k, ending[kind]);
    else assert.ok(points.some((m) => m.startsWith(`the index of the media lists no ${kind} `)), `the media index lists no ${kind}, and the launch check does not say so`);
  }
});

test('an index that lacks a kind of media is found', async () => {
  // An index with no film: the media are not whole, and the test says so.
  const dir = await mkdtemp(join(tmpdir(), 'museum-index-'));
  try {
    await writeFile(join(dir, 'files-00.jsonl'), `${JSON.stringify({ k: 'met/1-960.avif', h: 'a'.repeat(64), n: 1, p: 'pack-0001.tar' })}\n`);
    const few = await mediaParts(dir);
    const { checks } = await partChecks({ parts: ['media'], get: async () => new Response('x', { headers: { 'content-type': 'image/avif' } }), media: few, kinds: ALL_KINDS });
    assert.deepEqual(checks.filter((c) => !c.ok && c.name.startsWith('media:')).map((c) => c.name), ['media: the index lists a 3D model', 'media: the index lists a film', 'media: the index lists a sound']);
    // A museum of pictures only does not ask for them.
    const usual = await partChecks({ parts: ['media'], get: async () => new Response('x', { headers: { 'content-type': 'image/avif' } }), media: few });
    assert.deepEqual(usual.checks.filter((c) => !c.ok && c.name.startsWith('media:')), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
