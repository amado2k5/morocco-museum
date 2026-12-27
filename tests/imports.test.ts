// The import by manifest (decision D75): which lines are live, the plan, the lists, and the check `imports`. The tests make
// small harvests of their own. The reader in TypeScript and the one in Python get the same lines and must agree.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { importsFileProblems, licenceProblems, linkProblems, listProblems, noLineProblems, pathsOf, pictureAddressProblems, pictureLineProblems, recordProblems } from '../tools/check/imports.ts';
import { closedSites } from '../tools/ingest/lib/closed.ts';
import { LISTS, mustFile, mustText } from '../tools/ingest/lib/must.ts';
import { importsFile, linksOf, noManifestFor, planOf, readImports, rowOf, STATE, stateProblems, takenOf, writeImports, type Imports, type Link, type State, type Taken } from '../tools/ingest/lib/imports.ts';
import { ledger, liveLine, liveLines, manifestFiles, rawFile, type ManifestLine } from '../tools/ingest/lib/manifest.ts';
import { latestPrintYear, readStatements } from '../tools/ingest/lib/licence.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { importsCheck } from '../tools/check/imports.ts';

const made: string[] = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

const CLOSED = closedSites()[0]![0]!;
let n = 0;
/** A line that is live unless `more` says otherwise. */
const line = (local_path: string, more: Partial<ManifestLine> = {}): ManifestLine =>
  ({ source: 'test', local_path, source_url: 'https://open.example.net/x', sha256: String(++n).padStart(64, '0'), file_size_bytes: 5, timestamp_utc: '2026-12-26T10:00:00Z', ...more });

/** A harvest folder with these files in manifests/; a string is written as it is. */
function harvest(files: Record<string, (ManifestLine | object | string)[]>): string {
  const raw = mkdtempSync(join(tmpdir(), 'harvest-'));
  made.push(raw);
  mkdirSync(join(raw, 'manifests'));
  for (const [name, lines] of Object.entries(files)) writeFileSync(join(raw, 'manifests', name), lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l)) + '\n').join(''));
  return raw;
}

/** What the reader in Python says of the same harvest. */
function inPython(raw: string): { files: string[]; live: Record<string, string>; out: Record<string, string> } {
  const code = "import json, os, sys; sys.path.insert(0, 'tools/ingest/lib'); import manifest as m; live, out = m.ledger(sys.argv[1]); "
    + "print(json.dumps({'files': [os.path.basename(f) for f in m.manifest_files(sys.argv[1])], 'live': {p: l['sha256'] for p, l in live.items()}, 'out': out}))";
  const run = spawnSync('python3', ['-I', '-c', code, raw], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

/** The ledger of a harvest, after a comparison of the two readers. */
function read(raw: string): { live: string[]; out: Record<string, string> } {
  const got = ledger(raw);
  const py = inPython(raw);
  assert.deepEqual(py.files, manifestFiles(raw));
  assert.deepEqual(py.live, Object.fromEntries([...got.live].map(([p, l]) => [p, l.sha256])));
  assert.deepEqual(Object.keys(py.live), [...got.live.keys()], 'in the same order');
  assert.deepEqual(py.out, Object.fromEntries(got.out));
  return { live: [...got.live.keys()], out: Object.fromEntries(got.out) };
}

test('a withdrawn line is never live, whichever way it is withdrawn', () => {
  const raw = harvest({
    'harvest_manifest.jsonl': [line('a/ok'), line('a/flag', { withdrawn: true }), line('a/class', { license_class: 'withdrawn' }), line('a/status', { status: 'withdrawn' }), line('a/listed'), line('a/flag-off', { withdrawn: false })],
    'withdrawn.jsonl': [{ local_path: 'a/listed', reason: 'the host says no' }, { local_path: 'a/only-there' }],
  });
  const { live, out } = read(raw);
  assert.deepEqual(live, ['a/ok', 'a/flag-off']);
  assert.deepEqual(out, { 'a/flag': 'withdrawn', 'a/class': 'withdrawn', 'a/status': 'withdrawn', 'a/listed': 'withdrawn', 'a/only-there': 'withdrawn' });
  assert.throws(() => liveLine('a/listed', raw), /its line is withdrawn/);
});

const at = (hour: number): Partial<ManifestLine> => ({ timestamp_utc: `2026-12-26T${String(hour).padStart(2, '0')}:00:00Z` });

test('the newest line for a path stands, whatever the names of the files', () => {
  const [first, second, third] = [line('a/x'), line('a/x'), line('a/x')];
  const raw = harvest({ 'harvest_manifest-requests.jsonl': [first, line('a/y')], 'harvest_manifest.jsonl': [second, third, line('a/back', { withdrawn: true, ...at(10) }), line('a/back', at(11))] });
  // "-" comes before ".": the big file is read after the answers to the requests.
  assert.deepEqual(manifestFiles(raw), ['harvest_manifest-requests.jsonl', 'harvest_manifest.jsonl']);
  read(raw);
  assert.equal(liveLine('a/x', raw).sha256, third.sha256, 'of lines with one time the one read last');
  assert.equal(liveLines(['a/back'], raw).size, 1, 'a line that came back is live again');
  // A later line that withdraws the file counts too.
  const gone = harvest({ 'harvest_manifest.jsonl': [line('a/x'), line('a/x', { withdrawn: true })] });
  assert.deepEqual(read(gone).live, []);
  // A newer line in a file that is read first stands against an older one in a file that is read later.
  const [older, newest] = [line('a/x', at(9)), line('a/x', at(12))];
  const moved = harvest({ 'harvest_manifest-requests.jsonl': [newest], 'harvest_manifest.jsonl': [older] });
  read(moved);
  assert.equal(liveLine('a/x', moved).sha256, newest.sha256);
});

test('no older line and no name of a file undoes a withdrawal; without an order in time the withdrawal stands', () => {
  const raw = harvest({
    'harvest_manifest-requests.jsonl': [
      line('a/later', { withdrawn: true, ...at(12) }), line('a/same', { withdrawn: true }), line('a/no-time', { withdrawn: true, timestamp_utc: undefined }),
      line('a/half', { withdrawn: true, timestamp_utc: undefined }), line('a/other-half', { withdrawn: true }), line('a/zone', { withdrawn: true, timestamp_utc: '2026-12-26T11:30:00+01:00' }),
    ],
    'harvest_manifest.jsonl': [
      line('a/later', at(9)), line('a/same'), line('a/no-time', { timestamp_utc: undefined }), line('a/half', at(23)),
      line('a/other-half', { timestamp_utc: 'soon' }), line('a/zone', at(10)),
    ],
  });
  assert.deepEqual(read(raw), { live: [], out: Object.fromEntries(['a/later', 'a/same', 'a/no-time', 'a/half', 'a/other-half', 'a/zone'].map((p) => [p, 'withdrawn'])) });
});

test('a withdrawal in another spelling and a closed host in another form are read as what they are', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [
    line('a/1', { withdrawn: 'true' }), line('a/2', { withdrawn: ' True ' }), line('a/3', { status: 'Withdrawn' }), line('a/4', { license_class: 'WITHDRAWN ' }),
    line('a/5', { source_url: `https://${CLOSED}./x` }), line('a/6', { source_url: `HTTPS://Media.${CLOSED.toUpperCase()}/x` }),
    line('a/7', { source_url: `${CLOSED}/x` }), line('a/8', { source_url: `//${CLOSED}/x` }), line('a/9', { source_url: ` https://${CLOSED.replace('.', '%2E')}/x` }),
    line('b/1', { withdrawn: 'false' }), line('b/2', { withdrawn: '' }), line('b/3', { source_url: `https://not-${CLOSED}/x` }), line('b/4', { status: 'open' }),
  ] });
  const { live, out } = read(raw);
  assert.deepEqual(live, ['b/1', 'b/2', 'b/3', 'b/4']);
  assert.deepEqual(Object.values(out), ['withdrawn', 'withdrawn', 'withdrawn', 'withdrawn', 'closed', 'closed', 'closed', 'closed', 'closed']);
});

test('a line without a sha256 or a size is skipped: the file may still be arriving', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [line('a/no-hash', { sha256: undefined }), line('a/empty-hash', { sha256: '' }), line('a/no-size', { file_size_bytes: undefined }), line('a/zero', { file_size_bytes: 0 }), line('a/ok'), '{"source":"test","local_path":"a/half'] });
  const { live, out } = read(raw);
  assert.deepEqual(live, ['a/ok']);
  assert.deepEqual(new Set(Object.values(out)), new Set(['unfinished']));
  assert.equal(ledger(raw).broken, 1);
  assert.throws(() => liveLine('a/zero', raw), /still be arriving/);
  assert.throws(() => liveLine('a/never', raw), /no manifest in .* has a line for it/);
});

test('the classified copy is not read, and neither is a file with another name', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [line('a/x')], 'harvest_manifest.classified.jsonl': [line('a/x', { withdrawn: true }), line('a/old')], 'other.jsonl': [line('a/other')] });
  assert.deepEqual(read(raw).live, ['a/x']);
});

test('a file of a closed host is not live, and neither is what was made from it, by any number of steps', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [
    line('a/closed', { source_url: `https://media.${CLOSED}/1` }),
    line('a/from-closed', { derived_from: 'a/closed' }), line('a/from-host', { made_from: `https://${CLOSED}/1` }),
    line('places/osm/rivers.geojson', { note: 'made from places/osm/overpass.geojson: the ways were joined.' }),
    line('places/osm/overpass.geojson', { withdrawn: true }),
    line('a/open'), line('a/from-open', { derived_from: 'a/open' }), line('a/from-nothing', { derived_from: 'a/never' }),
    line('a/words', { note: 'width/height as the server gives them, and/or empty' }),
    line('a/two-steps', { derived_from: 'a/from-closed' }), line('a/three-steps', { cut_from: 'a/two-steps' }), line('a/two-parents', { derived_from: ['a/open', 'a/two-steps'] }),
    line('a/copy', { copied_from: 'a/three-steps' }), line('a/circle-1', { derived_from: 'a/circle-2' }), line('a/circle-2', { cut_from: 'a/circle-1' }), line('a/self', { derived_from: 'a/self' }),
    line('a/long', { cut_from: 'a/from-open' }),
  ] });
  const { live, out } = read(raw);
  assert.deepEqual(live, ['a/open', 'a/from-open', 'a/words', 'a/long']);
  assert.deepEqual(out, {
    'a/closed': 'closed', 'a/from-closed': 'closed', 'a/from-host': 'closed', 'places/osm/rivers.geojson': 'withdrawn', 'places/osm/overpass.geojson': 'withdrawn', 'a/from-nothing': 'parent',
    'a/two-steps': 'closed', 'a/three-steps': 'closed', 'a/two-parents': 'closed', 'a/copy': 'closed', 'a/circle-1': 'parent', 'a/circle-2': 'parent', 'a/self': 'parent',
  });
});

test('a copy from the folder of another museum is live only when the line there is', () => {
  const home = mkdtempSync(join(tmpdir(), 'museums-'));
  made.push(home);
  const folder = (name: string, ...lines: ManifestLine[]) => { mkdirSync(join(home, name, 'manifests'), { recursive: true }); writeFileSync(join(home, name, 'manifests', 'harvest_manifest.jsonl'), lines.map((l) => JSON.stringify(l) + '\n').join('')); };
  const copies = ['ok', 'gone', 'closed', 'cut', 'absent'];
  folder('one', ...copies.map((x) => line(`b/${x}`, { copied_from: 'two' })), line('b/renamed', { copied_from: 'two/b/ok' }), line('b/no-folder', { copied_from: 'three' }), line('b/up', { copied_from: '../two' }), line('b/round', { copied_from: 'two' }));
  folder('two', line('b/ok'), line('b/gone', { withdrawn: true }), line('b/closed', { source_url: `https://${CLOSED}/1` }), line('b/cut', { derived_from: 'b/gone' }), line('b/round', { copied_from: 'one' }));
  const { live, out } = read(join(home, 'one'));
  assert.deepEqual(live, ['b/ok', 'b/renamed']);
  assert.deepEqual(out, { 'b/gone': 'withdrawn', 'b/closed': 'closed', 'b/cut': 'withdrawn', 'b/absent': 'unfinished', 'b/no-folder': 'unfinished', 'b/up': 'unfinished', 'b/round': 'unfinished' });
  assert.throws(() => liveLine('b/no-folder', join(home, 'one')), /a copy without a line at its origin/);
});

test('a tool gets the path of a live file, or of an input that the list names', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [line('a/x')] });
  assert.equal(rawFile('a/x', raw), join(raw, 'a/x'));
  assert.equal(rawFile(importsFile().bookIndex, raw), join(raw, importsFile().bookIndex));
  assert.throws(() => rawFile('a/y', raw), /D75/);
});

test('the inputs without a manifest line are these and no others', () => {
  assert.deepEqual(importsFile().noManifest.map(([path]) => path), [
    'index/', 'ocr/', 'scripts/countries/', 'books-public-domain/aco/_selection.jsonl', 'existing-museum/morocco-records.jsonl',
    '$MUSEUM_WORK/osm/overpass-admin.json', '$MUSEUM_WORK/wd/more.jsonl.gz', 'images/commons/*.json',
  ]);
  // Each tool named there is a tool, and it reads that input.
  const at: Record<string, string> = { 'library_export.py': 'tools/ingest', 'documents.py': 'tools/library', 'must.ts': 'tools/ingest', 'citelib.py': 'tools/cite', 'im_export.py': 'tools/ingest', 'osm_admin_export.py': 'tools/ingest', 'wikidata-compact.ts': 'tools/ingest', 'commons-media.ts': 'tools/ingest' };
  for (const [path, tools, why] of importsFile().noManifest) {
    assert.ok(why.length > 20, path);
    for (const t of tools) assert.ok(readFileSync(join(ROOT, at[t]!, t), 'utf8').length > 0, t);
  }
  assert.ok(noManifestFor('ocr/a-book'));
  assert.ok(!noManifestFor('ocr'));
  assert.ok(noManifestFor('images/commons/a-set/1.json'));
  assert.ok(!noManifestFor('images/commons/a-set/1.jpg'), 'the picture itself needs its line');
  assert.ok(!noManifestFor('books-public-domain/aco/_selection.jsonl.bak'));
});

test('no tool of the museum opens a manifest itself, or reads a copy of the ground work in this repository', () => {
  const run = spawnSync('git', ['grep', '-n', '-E', "harvest_manifest|scripts/countries|scripts', 'countries|\"scripts\", \"countries\"|catalogue/|sources-raw", '--', 'tools', 'site'], { cwd: ROOT, encoding: 'utf8' });
  const code = run.stdout.split('\n').filter(Boolean).map((l) => { const [file, , ...rest] = l.split(':'); return { file: file!, text: rest.join(':').trim() }; });
  // The words of a comment, a docstring or a note open nothing: only lines with a call or a path in quotes count.
  const opens = code.filter(({ text }) => !/^(?:\/\/|#|\*|\/\*)/.test(text) && /["'`][^"'`]*(?:harvest_manifest|countries|catalogue\/|sources-raw)/.test(text)).map(({ file }) => file);
  assert.deepEqual([...new Set(opens)].sort(), [
    'tools/check/built.ts', // the pattern of the check `shell`: no published file names a path of the harvest (decision D74)
    'tools/check/closed-sites.ts', // the check `closed` reads the copy of the harvest lists in git: it needs no drive (decision D69)
    'tools/check/hygiene.ts', // the size limit of the copies
    'tools/ingest/lib/manifest.py', 'tools/ingest/lib/manifest.ts',
    'tools/ingest/library_export.py', // the lists on the drive
  ]);
});

const IMPORTS: Imports = {
  bookIndex: 'index/x.sqlite', order: ['one', 'two', 'three', 'one'],
  steps: { one: { run: [] }, two: { run: [] }, three: { run: [] } }, tools: { first: 'one', second: 'two' },
  rows: [{ path: 'a/', tool: 'first' }, { path: 'a/deep/', tool: 'second' }, { path: 'b/', waits: 'work order 9' }, { path: 'c/', settled: 'the host is closed' }],
  noManifest: [['index/', ['first'], 'the index']],
  origins: { 'source/met': 'a/met/{loc}.json', 'source/items': 'a/books/{loc}/', 'source/census': 'a/census.xlsx' },
};
const taken = (p: string, h: string, more: Partial<Taken> = {}): Taken => ({ p, h, l: '', c: '', s: '', ...more, t: '2026-12-26T10:00:00Z' });
const live = (...paths: [string, string][]): Map<string, ManifestLine> => new Map(paths.map(([p, h]) => [p, line(p, { sha256: h.padEnd(64, '0') })]));
const h16 = (h: string): string => h.padEnd(16, '0');

test('the plan counts new, changed, gone and unchanged lines for each tool', () => {
  const lines = live(['a/new', '1'], ['a/changed', '2'], ['a/same-1', '3'], ['a/same-2', '4'], ['a/deep/x', '5'], ['b/x', '6'], ['c/x', '7'], ['d/x', '8']);
  const lists = new Map([['first', [taken('a/changed', h16('9')), taken('a/gone', h16('9')), taken('a/same-1', h16('3')), taken('a/same-2', h16('4'))]], ['second', [taken('a/deep/x', h16('5'))]]]);
  const plan = planOf(lines, lists, IMPORTS);
  assert.deepEqual(plan.tools, [
    { tool: 'first', step: 'one', new: ['a/new'], changed: ['a/changed'], gone: ['a/gone'], unchanged: 2 },
    { tool: 'second', step: 'two', new: [], changed: [], gone: [], unchanged: 1 },
  ]);
  assert.deepEqual(plan.noTool, ['d/x']);
  assert.deepEqual(plan.waiting, [{ path: 'b/', what: 'work order 9', files: 1 }]);
  assert.deepEqual(plan.settled, [{ path: 'c/', what: 'the host is closed', files: 1 }]);
  // The tool with something new and every tool after it, in the order of the list.
  assert.deepEqual(plan.steps, ['one', 'two', 'three', 'one']);
  lists.set('first', ['a/changed', 'a/new', 'a/same-1', 'a/same-2'].map((p) => taken(p, lines.get(p)!.sha256!.slice(0, 16))));
  assert.deepEqual(planOf(lines, lists, IMPORTS).steps, []);
  lists.set('second', []);
  assert.deepEqual(planOf(lines, lists, IMPORTS).steps, ['two', 'three', 'one']);
});

test('the same bytes under another licence, class, rights or status are a changed line, and its tool runs again', () => {
  const before: Partial<ManifestLine> = { sha256: '1'.repeat(64), license: 'CC BY 4.0', license_class: 'cc-by', status: 'ok' };
  const lists = new Map([['first', [takenOf(line('a/x', before))]], ['second', []]]);
  const plan = (change: Partial<ManifestLine>) => planOf(new Map([['a/x', line('a/x', { ...before, ...change })]]), lists, IMPORTS);
  assert.deepEqual(plan({}).steps, []);
  assert.deepEqual(plan({ timestamp_utc: '2027-01-01T00:00:00Z' }).tools[0]!.changed, [], 'a new time alone says nothing');
  for (const change of [{ license: 'All rights reserved' }, { license_class: 'read-only' }, { status: 'closed by the holder' }, { rights: 'in copyright' }, { license: undefined }]) {
    assert.deepEqual([plan(change).tools[0]!.changed, plan(change).steps[0]], [['a/x'], 'one'], JSON.stringify(change));
  }
  // A list from before these fields says nothing of the licence: its tools run once more.
  const old = new Map([['first', [{ p: 'a/x', h: '1'.repeat(16), t: '' } as Taken]]]);
  assert.deepEqual(planOf(new Map([['a/x', line('a/x', before)]]), old, IMPORTS).tools[0]!.changed, ['a/x']);
});

test('the plan is printed as a table and as JSON', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [line('wikidata/entities/part-1.jsonl.gz'), line('a/unknown-source.csv'), line('images/commons/x.jpg')] });
  const run = (...args: string[]) => spawnSync(process.execPath, ['tools/ingest/import-plan.ts', ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: raw, MUSEUM_IMPORTS: join(raw, 'none') } });
  const table = run();
  assert.equal(table.status, 0, table.stderr);
  assert.match(table.stdout, /wikidata-compact +places +1 +0 +0 +0\n/);
  assert.match(table.stdout, /^no tool: a\/unknown-source\.csv$/m);
  const json = JSON.parse(run('--json').stdout);
  assert.deepEqual([json.lines.live, json.noTool, json.steps[0]], [3, ['a/unknown-source.csv'], 'places']);
  // Without the drive nothing is compared, and nothing fails.
  const away = spawnSync(process.execPath, ['tools/ingest/import-plan.ts'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: '/nonexistent' } });
  assert.equal(away.status, 0);
  assert.match(away.stdout, /Nothing was compared/);
});

test('a file that was imported and is withdrawn ends the plan with the code 1; a new or changed file does not', () => {
  const path = 'wikidata/entities/part-1.jsonl.gz';
  const run = (raw: string, lists: string) => spawnSync(process.execPath, ['tools/ingest/import-plan.ts'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: raw, MUSEUM_IMPORTS: lists } });
  const first = line(path, { timestamp_utc: '2026-12-26T09:00:00Z' });
  const raw = harvest({ 'harvest_manifest.jsonl': [first] });
  const lists = join(raw, 'lists');
  assert.match(stateProblems(lists, ['wikidata-compact']).join(), /nobody has compared/);
  writeImports('wikidata-compact', [first], lists);
  assert.equal(run(raw, lists).status, 0);
  assert.deepEqual(stateProblems(lists, ['wikidata-compact']), []);
  // Another licence on the same bytes, then the withdrawal: the launch check says so without the drive.
  const manifest = join(raw, 'manifests', 'harvest_manifest.jsonl');
  const hash = () => (JSON.parse(readFileSync(join(lists, STATE), 'utf8')) as State).manifests['harvest_manifest.jsonl'];
  const before = hash();
  writeFileSync(manifest, [first, { ...first, license: 'All rights reserved', timestamp_utc: '2026-12-26T11:00:00Z' }].map((l) => JSON.stringify(l) + '\n').join(''));
  assert.equal(run(raw, lists).status, 0);
  assert.notEqual(hash(), before);
  assert.match(stateProblems(lists, ['wikidata-compact']).join(), /older than the newest manifests: 1 changed/);
  writeFileSync(manifest, [first, { ...first, withdrawn: true, timestamp_utc: '2026-12-26T12:00:00Z' }].map((l) => JSON.stringify(l) + '\n').join(''));
  const gone = run(raw, lists);
  assert.equal(gone.status, 1);
  assert.match(gone.stderr, /^1 imported files are withdrawn or gone/);
  assert.match(stateProblems(lists, ['wikidata-compact']).join(), /1 gone/);
  // A list that was written after the plan has not been compared; a tool that the plan did not know has no answer.
  writeImports('wikidata-compact', [], lists);
  assert.match(stateProblems(lists, ['wikidata-compact']).join(), /is not the one that the last plan compared/);
  assert.match(stateProblems(lists, ['ghost']).join(), /did not know the tool ghost/);
  assert.equal(run(raw, lists).status, 0);
  assert.deepEqual(stateProblems(lists, ['wikidata-compact']), []);
});

test('a record of any class that stands on a file outside every list is a problem', () => {
  const lists = new Map([['first', [taken('a/met/7.json', h16('1')), taken('a/met/7.jpg', h16('2')), taken('a/books/item/x.pdf', h16('3')), taken('a/census.xlsx', h16('4'))]]]);
  const good = [
    { id: 'object/a', src: [{ id: 'source/met', loc: '7' }] }, { id: 'media/a', x: { sha256: '2'.padEnd(64, '0') } }, { id: 'source/a', src: [{ id: 'source/items', loc: 'item' }] },
    { id: 'place/a', src: [{ id: 'source/census', loc: 'code 1' }, { id: 'source/other', loc: 'x' }] }, { id: 'holder/a', src: [{ id: 'source/met' }] },
    { id: 'person/a', src: [{ id: 'source/met', loc: '9' }], prov: { by: 'islam.museum' } },
  ];
  assert.deepEqual(recordProblems(good, lists, IMPORTS), []);
  const says = (...r: Parameters<typeof recordProblems>[0] extends Iterable<infer T> ? T[] : never) => recordProblems(r, lists, IMPORTS).join('\n');
  assert.match(says({ id: 'object/b', src: [{ id: 'source/met', loc: '9' }] }), /^object\/b stands on source\/met 9, and no list of data\/_imports\/ holds a\/met\/9\.json$/);
  assert.match(says({ id: 'media/b', x: { sha256: 'f'.repeat(64) } }), /^media\/b was made from a file with the sha256 f{16}…/);
  assert.match(says({ id: 'source/b', src: [{ id: 'source/items', loc: 'it' }] }), /holds a\/books\/it$/);
  assert.match(recordProblems([{ id: 'place/b', src: [{ id: 'source/census' }] }], new Map(), IMPORTS).join(), /^place\/b stands on source\/census/);
  assert.match(says({ id: 'work/b', x: { vols: [{ f: 'a/none' }] } }), /names a\/none/);
});

test('a record that may be copied while the licence of its manifest line forbids it is a problem', () => {
  const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;
  const HCP = "terms allow reuse of the indicators 'conformément aux dispositions de la licence CC BY 4.0', but forbid other reproduction without prior written permission";
  const lists = new Map([['first', [
    taken('a/census/note.pdf', h16('1'), { l: HCP, c: 'cc-by' }), taken('a/open.pdf', h16('2'), { l: 'CC BY 4.0' }), taken('a/closed.pdf', h16('3'), { l: 'CC BY 4.0', c: 'read-only' }), taken('a/none.pdf', h16('4')),
    taken('books-public-domain/archive-org/item/item.pdf', h16('5'), { l: 'Public domain', c: 'pd' }), taken('books-public-domain/archive-org/nc/nc.pdf', h16('6'), { l: 'CC BY-NC 4.0' }),
    taken('books-public-domain/aco/vol/vol_marcxml.xml', h16('7'), { l: 'CC BY-NC-SA 4.0' }), taken('books-public-domain/aco/vol/vol_hi.pdf', h16('8'), { l: 'Public domain', c: 'pd' }),
  ]]]);
  const says = (lic: string, x: object) => licenceProblems([{ id: 'source/x', lic, x }], lists, classes).join();
  const file = (f: string) => ({ vols: [{ f }] });
  assert.match(says('cc-by', file('a/census/note.pdf')), /^source\/x has the class cc-by, which allows copying, and the manifest line of a\/census\/note\.pdf is read-only/);
  assert.match(says('cc-by', file('a/closed.pdf')), /is read-only/);
  assert.match(says('pd', file('a/none.pdf')), /is unknown/);
  assert.match(says('pd', { ia: ['nc'] }), /is nc/);
  // A book read by OCR names a folder of the index: its item says which lines it stands on. The catalogue data say nothing of the book.
  for (const [lic, x] of [['cc-by', file('a/open.pdf')], ['pd', { ia: ['item'], vols: [{ f: 'ocr/item__item' }] }], ['pd', { aco: ['vol'] }], ['read-only', file('a/census/note.pdf')], ['official-cite', file('a/none.pdf')]] as [string, object][]) {
    assert.equal(says(lic, x), '', JSON.stringify(x));
  }
});

test('a record that may be copied and stands on no line of the manifests is a problem, unless its path is settled with a reason', () => {
  const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;
  const f: Imports = { ...IMPORTS, origins: { ...IMPORTS.origins, 'source/own': 'index/own', 'source/closed': 'c/', 'source/later': 'b/' }, records: { 'source/linked': { path: 'b/' } } };
  const lists = new Map([['first', [taken('books-public-domain/archive-org/item/item.pdf', h16('1')), taken('books-public-domain/aco/vol/vol_marcxml.xml', h16('2')), taken('a/met/7.json', h16('3')), taken('a/x.pdf', h16('4'))]]]);
  const says = (r: object) => noLineProblems([{ id: 'source/x', lic: 'cc-by', ...r }], lists, f, classes).join();
  const file = (p: string) => ({ x: { vols: [{ f: p }] } });
  for (const [r, why] of [
    [{}, /names no file, no item and no path/], [{ src: [{ id: 'source/x' }] }, /names no file/], [file('a/none.pdf'), /no line of the manifests is known for a\/none\.pdf/],
    [{ x: { ia: ['item', 'absent'] } }, /known for the item absent\./], [{ x: { aco: ['vol'] } }, /the item vol/], [file('index/text-of-a-book'), /names no file/],
    [{ id: 'media/x', x: { sha256: 'f'.repeat(64) } }, /sha256 of its file/], [{ id: 'media/x', src: [{ id: 'source/met', loc: '7' }] }, /sha256 of its file/],
    [{ src: [{ id: 'source/met', loc: '8' }] }, /names no file/], [{ src: [{ id: 'source/later' }] }, /names no file/],
    [{ src: [{ id: 'source/own' }] }, /names no file/], [{ src: [{ id: 'source/closed' }] }, /names no file/],
  ] as [object, RegExp][]) assert.match(says(r), why, JSON.stringify(r));
  for (const r of [file('a/x.pdf'), file('c/x.pdf'), { x: { ia: ['item'], vols: [{ f: 'index/text' }] } }, { id: 'media/x', x: { sha256: '4'.padEnd(64, '0') } }, { src: [{ id: 'source/met', loc: '7' }] },
    { id: 'source/linked' }, { lic: 'read-only' }, { lic: undefined }, { prov: { by: 'islam.museum' } }]) assert.equal(says(r), '', JSON.stringify(r));
  // The importer of the library asks the same rule before it writes.
  assert.match(readFileSync(join(ROOT, 'tools/ingest/library.ts'), 'utf8'), /noLineProblems\(recs, [\s\S]*?throw new Error[\s\S]*?writeShards\('source', 'library', recs\)/);
});

test('a record that names no file has a link or a reason of its own, and the class of what it is linked to', () => {
  const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;
  const live = new Map([['b/1', { license: 'CC BY 4.0', license_class: 'cc-by' }], ['b/2', { license: 'CC BY 4.0', license_class: 'cc-by' }], ['bb/1', { license: 'CC0' }]].map(([p, l]) => [p as string, line(p as string, l as Partial<ManifestLine>)]));
  const links = linksOf(live, { 'source/x': { path: 'b/' }, 'source/y': { settled: 'x' }, 'source/z': { path: 'none/' } });
  assert.deepEqual(links, { 'source/x': { path: 'b/', lines: 2, says: [{ l: 'CC BY 4.0', c: 'cc-by' }] } });
  const lists = new Map([['first', [taken('a/x.jpg', h16('1'), { l: 'CC BY-SA 2.0', c: 'cc-by-sa' })]]]);
  const text = (file: string) => (file === 'LICENSE.md' ? '- Data: CC0 1.0.' : '');
  const says = (lic: string, link: object, known: Record<string, Link> = links) => linkProblems([{ id: 'source/x', lic }], lists, known, { ...IMPORTS, records: { 'source/x': link } }, classes, text).join('\n');
  const own = { settled: 'its own work', says: [['LICENSE.md', 'CC0 1.0']] };
  for (const [lic, link] of [['cc-by', { path: 'b/' }], ['cc-by-sa', { path: 'a/x.jpg' }], ['cc0', own], ['cc0', { ...own, settled: undefined, path: 'index/x' }]] as [string, object][]) assert.equal(says(lic, link), '', JSON.stringify(link));
  assert.match(says('cc0', { path: 'b/' }), /has the class cc0, and what it stands on is cc-by: "CC BY 4\.0"/);
  assert.match(says('cc-by', { path: 'a/x.jpg' }), /stands on is cc-by-sa/);
  assert.match(says('cc-by', own), /stands on is cc0/);
  assert.match(says('cc-by', { path: 'b/' }, { 'source/x': { path: 'b/', lines: 1, says: [{ l: 'A licence that nobody knows', c: 'read-only' }] } }), /stands on is read-only/);
  assert.match(says('cc-by', { path: 'b/' }, {}), /no line under b\/ is known/);
  assert.match(says('cc-by', { path: 'b/' }, { 'source/x': { path: 'old/', lines: 1, says: [{ l: 'CC BY 4.0', c: '' }] } }), /no line under b\/ is known/);
  assert.match(says('cc0', { ...own, says: [['LICENSE.md', 'Data: CC0 2.0.']] }), /LICENSE\.md does not say/);
  // A sentence with more words than the name of the licence, and without a signed row, opens nothing.
  assert.match(says('cc0', { ...own, says: [['LICENSE.md', 'Data: CC0 1.0.']] }), /stands on is unknown/);
  assert.match(says('cc0', { settled: 'its own work' }), /no file states its licence/);
  assert.match(says('cc0', { ...own, settled: undefined, path: 'b/' }, {}), /"noManifest" does not say why/);
  for (const bad of [{}, { path: 'b/', settled: 'x' }, { settled: ' ' }]) assert.match(says('cc-by', bad), /only one of them/);
  assert.match(linkProblems([], lists, links, { ...IMPORTS, records: { 'source/x': own as never } }, classes, text).join(), /is no record/);
});

test('the statement of a holder is confirmed by the latest year of print of the record, and by nothing less', () => {
  const all = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;
  const ACO = readStatements().find((r) => r.cls === 'stated-pd' && r.by)!.text;
  const lists = new Map([['first', [taken('a/said.json', h16('1'), { l: ACO, c: 'pd' }), taken('a/closed.json', h16('2'), { l: ACO, c: 'read-only' }), taken('a/nc.json', h16('3'), { l: 'CC BY-NC 4.0', c: 'pd' })]]]);
  const says = (dates: object, f = 'a/said.json') => licenceProblems([{ id: 'source/x', lic: 'pd', x: { vols: [{ f }] }, ...dates }], lists, all).join();
  const year = (y: number, more: object = {}) => ({ y, p: 'year', ...more });
  for (const dates of [{ start: year(1930) }, { start: year(1909), end: year(1930) }, { end: year(1930, { note: 'or earlier' }) }, { start: { y: 1928, p: 'circa', note: 'the catalogue gives 1928 or 1930' } }]) {
    assert.equal(says(dates), '', JSON.stringify(dates));
  }
  for (const dates of [{}, { start: year(1931) }, { start: year(1935), end: year(1920) }, { start: { y: 1920, p: 'circa', note: 'the catalogue gives 1920 or 1935' }, end: year(1925) }, { start: year(1926), end: year(1931) }, { start: year(1896, { note: 'or later' }) }, { start: { y: 1911, p: 'circa' } }, { start: year(1910), end: { y: 1911, p: 'circa' } },
    { start: { y: 1930, p: 'circa', note: 'the catalogue gives 1930 or 1931' } }, { start: { y: 1920, p: 'decade' } }, { start: year(1920, { note: 'a note of another kind' }) }]) {
    assert.match(says(dates), /is stated-pd/, JSON.stringify(dates));
  }
  assert.equal(latestPrintYear({ start: year(1935), end: year(1920) }), 1935, 'the later year of a range, in whatever order it stands');
  // The year confirms the statement of a holder and opens nothing else.
  assert.match(says({ start: year(1900) }, 'a/closed.json'), /is read-only/);
  assert.match(says({ start: year(1900) }, 'a/nc.json'), /is nc/);
});

test('a picture whose manifest line is closed, or stricter than the picture says, is a problem, so no link to it passes', () => {
  const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;
  const says = (lic: string, l: string, c = '') => pictureLineProblems([{ id: 'media/commons-1', lic, x: { sha256: '1'.padEnd(64, '0') } }], new Map([['commons-media', [taken('images/commons/a/1.jpg', h16('1'), { l, c })]]]), classes).join();
  assert.equal(says('cc-by', 'CC BY 4.0', 'cc-by'), '');
  assert.match(says('cc-by-sa', 'CC BY 4.0', 'cc-by'), /has the class cc-by-sa, and the manifest line of .* is cc-by 4\.0/, 'the same class, not only one that asks for less');
  assert.match(says('cc-by', 'All rights reserved'), /^media\/commons-1 has the class cc-by, and the manifest line of images\/commons\/a\/1\.jpg is read-only: "All rights reserved"$/);
  assert.match(says('cc-by', 'CC BY 4.0', 'read-only'), /is read-only/);
  assert.match(says('cc-by', 'No restrictions', 'unknown'), /is no-known-restrictions/);
  assert.match(says('cc-by', 'CC BY-SA 4.0', 'cc-by-sa'), /is cc-by-sa/);
  assert.match(readFileSync(join(ROOT, 'tools/check/imports.ts'), 'utf8'), /\.\.\.pictureLineProblems\(allRecords\(\['media'\]\)/);
});

test('a picture that gives its licence another version than the manifest line or the address is a problem', () => {
  const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;
  const rec = (v: string, licence_url?: string) => ({ id: 'media/commons-1', lic: 'cc-by-sa', facts: [{ k: 'licence', v }], x: { sha256: '1'.padEnd(64, '0'), licence_url } });
  const line = (v: string, l: string) => pictureLineProblems([rec(v)], new Map([['commons-media', [taken('images/commons/a/1.jpg', h16('1'), { l, c: 'cc-by-sa' })]]]), classes).join();
  assert.equal(line('CC BY-SA 3.0', 'CC BY-SA 3.0'), '');
  assert.match(line('CC BY-SA 4.0', 'CC BY-SA 3.0'), /has the class cc-by-sa 4\.0, and the manifest line of .* is cc-by-sa 3\.0/);
  const address = (v: string, url: string) => pictureAddressProblems([rec(v, url)]).join();
  assert.equal(address('CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'), '');
  assert.match(address('CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/3.0/'), /has the class cc-by-sa 2\.0, and the address of its licence is cc-by-sa 3\.0/);
});

test('a picture whose licence address is not open, not known, or of another class than the picture says, is a problem', () => {
  const says = (lic: string, licence_url?: unknown) => pictureAddressProblems([{ id: 'media/commons-1', lic, x: { licence_url } }]).join();
  for (const none of [undefined, '']) assert.equal(says('cc-by', none), '');
  assert.equal(says('cc-by', 'https://creativecommons.org/licenses/by/4.0/'), '');
  assert.match(says('cc-by', 'https://creativecommons.org/licenses/by-nc/4.0'), /^media\/commons-1 has the class cc-by, and the address of its licence is nc: "https:\/\/creativecommons\.org\/licenses\/by-nc\/4\.0"$/);
  assert.match(says('pd', 'https://creativecommons.org/licenses/by-sa/4.0'), /is cc-by-sa/);
  assert.match(says('cc-by', 'https://example.org/terms'), /is unknown/);
  assert.match(readFileSync(join(ROOT, 'tools/check/imports.ts'), 'utf8'), /\.\.\.pictureAddressProblems\(allRecords\(\['media'\]\)/);
});

test('both writers make the same list, sorted by path, and refuse a file of another tool', () => {
  const raw = harvest({ 'harvest_manifest.jsonl': [line('wikidata/entities/part-2.jsonl.gz', { license: 'CC0', license_class: 'cc0', status: 'ok', rights: 'as « stated », ask jane.doe@example.org' }), line('wikidata/entities/part-1.jsonl.gz', { license: 'CC0', rights: null }), line('wikidata/entities/é.gz')] });
  const lines = [...liveLines([''], raw).values()];
  const [ts, py] = [join(raw, 'ts'), join(raw, 'py')];
  assert.equal(writeImports('wikidata-compact', lines, ts), 3);
  const code = "import sys; sys.path.insert(0, 'tools/ingest/lib'); import manifest as m; m.write_imports('wikidata-compact', m.live_lines(raw=sys.argv[1]).values(), sys.argv[2])";
  const run = spawnSync('python3', ['-I', '-c', code, raw, py], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const text = readFileSync(join(ts, 'wikidata-compact.jsonl'), 'utf8');
  assert.equal(readFileSync(join(py, 'wikidata-compact.jsonl'), 'utf8'), text);
  // An address of a person does not go into git with the sentence that holds it, and the check refuses one that did.
  assert.match(text, /as « stated », ask \(e-mail\)"/);
  assert.doesNotMatch(text, /@/);
  assert.match(listProblems(new Map([['first', [taken('a/x', h16('1'), { l: 'ask jane.doe@example.org' })]]]), IMPORTS).map((p) => p.message).join(), /holds an e-mail address/);
  assert.deepEqual(readImports(ts).get('wikidata-compact')!.map((t) => Object.keys(t).join()), ['p,h,l,c,s,t', 'p,h,l,c,s,t', 'p,h,l,c,s,t']);
  assert.throws(() => writeImports('census_export', lines, ts), /does not give it that file/);
  assert.throws(() => writeImports('no-such-tool', lines, ts), /does not name the tool/);
});

test('a record that names a file outside every list is a problem', () => {
  const lists = new Map([['first', [taken('a/books/item/item.pdf', h16('1')), taken('a/Révoil/x.pdf', h16('2'))]]]);
  const rec = (id: string, f: string) => ({ id, x: { vols: [{ v: '1', f }] } });
  const held = [rec('source/a', 'a/books/item'), rec('source/b', 'a/books/item/item.pdf'), rec('source/c', 'index/y'), rec('source/d', 'a/Révoil'.normalize('NFD')), { id: 'source/e' }];
  assert.deepEqual(recordProblems(held, lists, IMPORTS), []);
  assert.deepEqual(recordProblems([rec('source/f', 'a/books/it'), { id: 'source/g', x: { vols: [], other: [{ f: 'a/none' }] } }], lists, IMPORTS),
    ['source/f names a/books/it, which is in no list of data/_imports/', 'source/g names a/none, which is in no list of data/_imports/']);
  assert.deepEqual(pathsOf({ x: { vols: [{ f: 'p' }, {}], other: { f: 'q' } } }), ['p', 'q']);
});

test('a list that holds a file of an excluded source, of another tool or in another form is a problem', () => {
  const says = (tool: string, ...rows: object[]) => listProblems(new Map([[tool, rows as Taken[]]]), IMPORTS).map((p) => p.message).join('\n');
  assert.equal(says('first', taken('a/1', h16('1')), taken('a/2', h16('1'))), '');
  assert.match(says('first', taken('c/1', h16('1'))), /a source that the museum does not take: the host is closed/);
  assert.match(says('first', taken('a/deep/1', h16('1'))), /does not give a\/deep\/1 to the tool first/);
  assert.match(says('first', taken('d/1', h16('1'))), /does not give/);
  assert.match(says('first', taken('a/2', h16('1')), taken('a/1', h16('1'))), /not in the order/);
  assert.match(says('first', taken('a/1', 'short')), /is not \{"p"/);
  assert.match(says('nobody'), /names no tool/);
  // The sources that D63 closed are rows of the real file, so no list can hold them.
  for (const path of ['museums/ans/x.jpg', 'museums/smithsonian/x.jpg', 'museums/wellcome/x.jpg']) assert.match(rowOf(path)?.settled ?? '', /closed/, path);
});

test('schema/imports.json has no fault, and each fault is found', () => {
  const real = importsFile();
  assert.deepEqual(importsFileProblems(real), []);
  const cases: [Partial<Imports>, RegExp][] = [
    [{ order: [...real.order, 'nowhere'] }, /the order names the step nowhere/], [{ order: ['base'] }, /is not in the order/],
    [{ steps: { ...real.steps, base: { run: ['node tools/none.ts'] } } }, /is no tool of this repository/], [{ steps: { ...real.steps, ancient: { run: [] } } }, /names no work order/],
    [{ tools: { ...real.tools, ghost: 'base' } }, /does not run the tool ghost/], [{ rows: [...real.rows, real.rows[0]!] }, /has two rows/],
    [{ rows: [{ path: 'x/' }] }, /must have a tool/], [{ rows: [{ path: 'x/', tool: 'ghost' }] }, /not in "tools"/],
    [{ noManifest: [] }, /the book index .* has no manifest line/], [{ noManifest: [['index/', [], '']] }, /names no tool or no reason/],
  ];
  for (const [change, says] of cases) assert.match(importsFileProblems({ ...real, ...change }).join('\n'), says);
});

test('the lists in git and the records agree', async () => {
  assert.deepEqual(await importsCheck.run(), []);
});

test('import:new runs must.ts and coverage.ts at its end; with nothing new the list of what must not be missed stays as it is', () => {
  // The tools write into schema/ and derived/, so they run in a copy of the repository, on a small harvest and a small work folder.
  const copy = mkdtempSync(join(tmpdir(), 'import-new-'));
  for (const d of ['tools', 'schema', 'data', 'site', 'content', 'docs/engineering']) cpSync(join(ROOT, d), join(copy, d), { recursive: true });
  cpSync(join(ROOT, 'package.json'), join(copy, 'package.json'));
  symlinkSync(realpathSync(join(ROOT, 'node_modules')), join(copy, 'node_modules'));
  mkdirSync(join(copy, 'derived'), { recursive: true });
  const raw = harvest({ 'harvest_manifest.jsonl': [line('a/x')] }), work = join(raw, 'work'), lists = join(raw, 'index', 'must-not-miss');
  mkdirSync(lists, { recursive: true });
  mkdirSync(join(work, 'wd'), { recursive: true });
  mkdirSync(join(work, 'trial'), { recursive: true });
  writeFileSync(join(work, 'trial', 'people-held.jsonl'), '');
  // The corrections of single statements ask for entities that this small work folder does not hold.
  const fixes = join(copy, 'schema', 'record-fixes.json');
  writeFileSync(fixes, JSON.stringify({ ...JSON.parse(readFileSync(fixes, 'utf8')), leftOut: [], within: [] }));
  const file = join(copy, 'schema', 'must.json');
  // Four rivers without a record, each with a row by hand, and Fez, which has its record.
  const keep = mustFile().due.filter((r) => ['Q486636', 'Q2371903', 'Q207053', 'Q52598', 'Q80985'].includes(r[0]!));
  assert.equal(keep.length, 5);
  const text = mustText({ about: mustText.about, due: keep });
  writeFileSync(file, text);
  const put = (rows: string[][]) => { for (const l of LISTS) writeFileSync(join(lists, `${l}.json`), JSON.stringify(rows.filter((r) => r[2] === l).map((r) => ({ id: r[0], en: r[1] })))); };
  put(keep);
  writeFileSync(join(work, 'wd', 'compact.jsonl'), keep.map((r) => JSON.stringify({ q: r[0], en: r[1], nsl: 5, c: { P17: ['Q1028'] } }) + '\n').join(''));
  writeFileSync(join(work, 'wd', 'blocked.json'), JSON.stringify({ dropped: [], tied: [] }));
  // A made-up private list: no test reads the real one, and the build machine has none.
  const hidden = join(raw, 'hidden.json');
  writeFileSync(hidden, JSON.stringify(Array.from({ length: 450 }, (_, i) => `Q${900000000 + i}`)));
  const run = (...args: string[]) => spawnSync(process.execPath, ['tools/ingest/import-new.ts', ...args], { cwd: copy, encoding: 'utf8', env: { ...process.env, MUSEUM_HARD_BLOCK_IDS: hidden, MUSEUM_RAW: raw, MUSEUM_WORK: work, MUSEUM_IMPORTS: join(raw, 'lists') } });
  const nothing = run();
  assert.deepEqual([nothing.status, nothing.stdout.trim()], [0, 'nothing to run'], nothing.stderr);
  for (const _ of [1, 2]) {
    const ran = run('--from', 'measures');
    assert.equal(ran.status, 0, ran.stderr);
    assert.match(ran.stdout, /== measures: node tools\/ingest\/must\.ts\n[\s\S]*== measures: node tools\/check\/coverage\.ts\n[\s\S]*== the plan after the run/);
    assert.match(ran.stdout, /due: no record yet, and a line by hand in schema\/gaps\.json: 4\n/);
    assert.equal(readFileSync(file, 'utf8'), text);
    assert.ok(existsSync(join(copy, 'derived', 'coverage.json')));
  }
  // Without the private list of the hard block the run stops and writes nothing.
  rmSync(hidden);
  const without = run('--from', 'measures');
  assert.notEqual(without.status, 0);
  assert.match(without.stderr, /the private list of the hard block .* is missing/);
  assert.equal(readFileSync(file, 'utf8'), text);
  writeFileSync(hidden, JSON.stringify(Array.from({ length: 450 }, (_, i) => `Q${900000000 + i}`)));
  // An item that would vanish stops the run: it is named, nothing is written, and coverage.ts does not run.
  const more = mustText({ about: mustText.about, due: [...keep, ['Q999999999', 'A vanished item', 'works-top-500', 'P50']] });
  writeFileSync(file, more);
  const gaps = readFileSync(join(copy, 'schema', 'gaps.json'), 'utf8');
  const stopped = run('--from', 'measures');
  assert.equal(stopped.status, 1);
  assert.match(stopped.stderr, /^1 items of schema\/must\.json would leave it[^\n]*\n {2}Q999999999\tA vanished item\tworks-top-500\n/);
  assert.doesNotMatch(stopped.stdout, /coverage\.ts/);
  assert.equal(readFileSync(file, 'utf8'), more);
  assert.equal(readFileSync(join(copy, 'schema', 'gaps.json'), 'utf8'), gaps);
  rmSync(copy, { recursive: true, force: true });
});
