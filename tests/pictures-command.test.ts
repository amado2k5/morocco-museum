// The two commands of the pictures, run whole: tools/ingest/commons-media.ts and tools/ingest/pictures.ts, in a copy of the repository with a
// small harvest and a few records of its own. The rules have their own tests; here stands what the commands ask of them.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';

type Json = Record<string, any>;
const made: string[] = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

/** A copy of the repository without its pictures of Commons, and a work folder with an empty compact file. */
function copy() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'museum-commands-')));
  made.push(dir);
  const repo = join(dir, 'repo'), work = join(dir, 'work'), raw = join(dir, 'raw');
  for (const part of ['package.json', 'schema', 'site', 'content', 'tools', 'data', 'derived']) cpSync(join(ROOT, part), join(repo, part), { recursive: true, mode: constants.COPYFILE_FICLONE });
  // Each fixture starts before the first linking run.
  rmSync(join(repo, 'derived', 'pictures'), { recursive: true, force: true });
  symlinkSync(realpathSync(join(ROOT, 'node_modules')), join(repo, 'node_modules'));
  const put = (at: string, v: unknown): void => { mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, typeof v === 'string' ? v : JSON.stringify(v)); };
  const lines = (at: string, list: unknown[]): void => put(at, list.map((x) => JSON.stringify(x) + '\n').join(''));
  const edit = (at: string, change: (v: Json) => void): void => { const v = JSON.parse(readFileSync(join(repo, at), 'utf8')) as Json; change(v); put(join(repo, at), v); };
  lines(join(work, 'wd', 'compact.jsonl'), []);
  const run = (tool: string, ...args: string[]) => {
    const r = spawnSync(process.execPath, [join(repo, 'tools', 'ingest', tool), ...args], { encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: raw, MUSEUM_WORK: work } });
    return { ok: r.status === 0, err: r.stderr, out: r.stdout };
  };
  const read = (at: string): any => JSON.parse(readFileSync(at, 'utf8'));
  return { repo, work, raw, put, lines, edit, run, read };
}
type Copy = ReturnType<typeof copy>;

const SRC = [{ id: 'source/wikidata', loc: 'Q1', url: 'https://www.wikidata.org/wiki/Q1', at: '2026-12' }];
const place = (id: string, commonscat: string, more: Json = {}): Json => ({ id: `place/${id}`, kind: 'town', label: 'A Town', desc: 'A town that the test made.', geo: [31, -7], x: { commonscat }, src: SRC, prov: { by: 'test', v: 1 }, ...more });
const media = (n: number, cat: string, more: Json = {}): Json => ({
  id: `media/commons-${n}`, kind: 'image', label: `View ${n}`, desc: 'A view.', facts: [{ k: 'author', v: 'A. Person', s: 0 }], file: { base: `commons/${n}`, w: [400], ow: n, oh: 500, fmt: 'avif' }, lic: 'cc-by',
  page: `https://commons.wikimedia.org/wiki/File:View_${n}.jpg`, src: [{ id: 'source/wikimedia-commons', loc: `File:View ${n}.jpg` }], prov: { by: 'test', v: 1 }, x: { categories: [cat] }, ...more,
});
const line = (id: string, say = 'ok', more: Json = {}): Json => ({ id, shows: 'A view.', say, ...(say === 'ok' ? {} : { why: 'a reason' }), ...more });
const closed = (JSON.parse(readFileSync(join(ROOT, 'schema', 'closed-sites.json'), 'utf8')) as { sites: string[][] }).sites[0]![0]!;

/** A museum with two places and pictures of each kind. */
function museum(c: Copy): void {
  const met = (n: string, more: Json = {}): Json => ({ ...media(900, 'x'), id: `media/met-${n}`, file: { base: `met/${n}`, w: [400], ow: 700, oh: 600, fmt: 'avif' }, lic: 'cc0', ...more });
  c.lines(join(c.repo, 'data', 'place', 'zz-test-00.jsonl'), [
    place('zz-a', 'Zz A', { imp: 1 }), place('zz-b', 'Zz B', { imp: 3 }), place('zz-low', 'Zz Low', { desc: undefined, geo: undefined }), place('zz-hidden', 'Zz Hidden'),
    place('zz-one', 'Zz Shared'), place('zz-two', 'Zz Shared'), place('zz-own', 'Zz Own', { img: ['media/commons-951'] }), place('zz-other', 'Zz Own of another'),
    place('zz-left', 'Zz Both'), place('zz-right', 'Zz Both'),
  ]);
  c.lines(join(c.repo, 'data', 'person', 'zz-test-00.jsonl'), [{ id: 'person/zz-never', kind: 'person', label: 'Someone', desc: 'A person of the test.', flags: ['no-depiction'], ext: { wikidata: 'Q999999999' }, x: { p18: 'First.jpg' }, src: SRC, prov: { by: 'test', v: 1 } }]);
  // The second statement has a lower rank: for a person who is never shown it counts all the same.
  c.lines(join(c.work, 'wd', 'compact.jsonl'), [{ q: 'Q999999999', sl: {}, nsl: 0, c: { P18: ['First.jpg', { v: 'View 940.jpg', n: 1 }] } }]);
  c.lines(join(c.repo, 'data', 'media', 'commons-00.jsonl'), [
    ...[901, 902, 903, 904, 905].map((n) => media(n, 'Zz A')), media(911, 'Zz A', { lic: 'unknown' }), media(912, 'Zz A'), media(913, 'Zz A', { page: `https://${closed}/1` }), media(914, 'Zz A', { src: [{ id: 'source/wikimedia-commons', loc: 'File:Map of the town.jpg' }] }),
    ...[921, 922].map((n) => media(n, 'Zz B')), media(930, 'Zz Low'), media(940, 'Zz Hidden'), media(941, 'Zz Hidden'),
    media(950, 'Zz Shared'), media(951, 'Zz Own of another'),
  ]);
  c.lines(join(c.repo, 'data', 'media', 'zz-test-00.jsonl'), [met('zz1'), met('zz2'), met('zz3', { lic: 'unknown' }), met('zz4', { page: `https://${closed}/1` })]);
  c.edit('schema/media-review/commons.json', (v) => { v.pictures = [901, 902, 903, 904, 905, 911, 913, 914, 921, 922, 930, 940, 941, 950, 951].map((n) => line(`media/commons-${n}`)); });
  c.edit('schema/media-review/met.json', (v) => { v.waits = []; v.pictures = ['zz1', 'zz3', 'zz4'].map((n) => line(`media/met-${n}`)); });
  c.edit('schema/commons-places.json', (v) => { v.owners = [{ cat: 'Zz Shared', id: 'place/zz-two', read: 'a reader', at: '2026-12-26' }]; });
  c.edit('schema/picture-links.json', (v) => {
    v.add = ['zz1', 'zz2', 'zz3', 'zz4'].map((n) => ({ id: 'place/zz-b', img: `media/met-${n}`, why: 'x' }));
    v.not = [{ id: 'place/zz-a', img: 'media/commons-905', why: 'another town' }];
    v.lead = [{ id: 'place/zz-a', img: 'media/commons-902', why: 'the best view' }];
  });
}
const links = (c: Copy): Json => Object.fromEntries(readFileSync(join(c.repo, 'derived', 'pictures', 'place.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Json).map((l) => [l.id, l.img.map((m: string) => m.replace(/^media\/(commons-)?/, ''))]));

test('a real run of the linker: what may not be shown stays out, and what a person decided counts', () => {
  const c = copy();
  museum(c);
  const r = c.run('pictures.ts');
  assert.ok(r.ok, r.err);
  assert.deepEqual(links(c), { 'place/zz-a': ['902', '904', '903'], 'place/zz-b': ['met-zz1', '922', '921'], 'place/zz-hidden': ['941'], 'place/zz-two': ['950'] });
  const report = c.read(join(c.work, 'pictures', 'links.json'));
  const why = Object.fromEntries(report.files.map((f: Json) => [f.img, f.why]));
  assert.match(why['media/commons-911'], /does not allow copying/);
  assert.match(why['media/commons-912'], /no person has looked at it/);
  assert.match(why['media/commons-913'], /its host is closed/);
  assert.match(why['media/met-zz2'], /no person has looked at it/);
  assert.match(why['media/met-zz3'], /does not allow copying/);
  assert.match(why['media/met-zz4'], /its host is closed/);
  const of = (id: string): Json => Object.fromEntries(report.records.find((x: Json) => x.id === id).refused.map((x: Json) => [x.img, x.why]));
  assert.match(of('place/zz-a')['media/commons-914'], /^a map: /);
  assert.equal(of('place/zz-a')['media/commons-905'], 'a person refused this link after a look');
  assert.equal(of('place/zz-a')['media/commons-901'], 'beyond the 3 pictures of a record');
  assert.match(of('place/zz-low')['media/commons-930'], /^the record has no page of its own; it lacks: line, more$/);
  assert.match(of('place/zz-one')['media/commons-950'], /^the category "Zz Shared" belongs to place\/zz-two /);
  assert.equal(of('place/zz-other')['media/commons-951'], 'it stands on place/zz-own, and one file stands on one record');
  assert.deepEqual(report.shared, [{ kind: 'category', name: 'Zz Both', ids: ['place/zz-left', 'place/zz-right'] }]);
  assert.match(r.out, /1 categories and 0 files are stated by several records and tie none of them/);
  assert.ok(report.left.some((x: Json) => x.id === 'media/commons-940' && /never shown/.test(x.why)));

  // The limits: 3 for a record without an option, more only when the caller says so, and so many in all.
  assert.ok(c.run('pictures.ts', '--most', '4').ok);
  assert.deepEqual(links(c)['place/zz-a'], ['902', '904', '903', '901']);
  assert.ok(c.run('pictures.ts', '--most', '1').ok);
  assert.deepEqual(Object.values(links(c)).map((l) => l.length), [1, 1, 1, 1]);
  assert.ok(c.run('pictures.ts', '--total', '4').ok);
  assert.deepEqual(Object.entries(links(c)).map(([id, l]) => [id, l.length]), [['place/zz-a', 3], ['place/zz-b', 1]]);
  assert.ok(c.run('pictures.ts', '--total', '4', '--first', 'place/zz-hidden').ok);
  assert.deepEqual(Object.entries(links(c)).map(([id, l]) => [id, l.length]), [['place/zz-a', 3], ['place/zz-hidden', 1]]);

  // A picture whose file has changed since a person looked at it is no picture of the museum any more.
  c.edit('schema/media-review/commons.json', (v) => { v.pictures[1].sha256 = 'a'.repeat(64); });
  c.lines(join(c.repo, 'data', 'media', 'commons-00.jsonl'), [901, 902].map((n) => media(n, 'Zz A', { x: { categories: ['Zz A'], sha256: 'b'.repeat(64) } })));
  assert.ok(c.run('pictures.ts').ok);
  assert.deepEqual(links(c)['place/zz-a'], ['901']);
  assert.match(c.read(join(c.work, 'pictures', 'links.json')).files.find((f: Json) => f.img === 'media/commons-902').why, /its file has changed since a person looked at it/);
});

test('the linker stops, and says at what', () => {
  const c = copy();
  museum(c);
  const stops = (says: RegExp, ...args: string[]): void => { const r = c.run('pictures.ts', ...args); assert.ok(!r.ok, String(says)); assert.match(r.err, says); assert.ok(!existsSync(join(c.repo, 'derived', 'pictures'))); };
  stops(/commons-candidates-zz-set\.json is not there; run "node tools\/ingest\/commons-media\.ts --list zz-set" first/, '--trial', 'zz-set');
  stops(/--first names no record that may get a picture: place\/zz-gone/, '--first', 'place/zz-a', '--first', 'place/zz-gone');
  const file = 'schema/commons-places.json';
  const before = readFileSync(join(c.repo, file), 'utf8');
  const broken = (change: (v: Json) => void, says: RegExp): void => { c.edit(file, change); stops(says); c.put(join(c.repo, file), before); };
  broken((v) => { v.sets.push(['morocco-1910s', 'place/zz-a']); }, /names a time or a subject, and ties nothing/);
  broken((v) => { v.sets.push(['zz-set', 'place/zz-gone']); }, /the set "zz-set" names place\/zz-gone, which is no record/);
  broken((v) => { v.owners = [{ cat: 'Zz A', id: 'place/zz-a', read: 'a reader', at: '2026-12-26' }]; }, /the category "Zz A" is not shared by two records/);
  // Two pictures of one size may be one picture: without a fingerprint a real run cannot tell.
  c.lines(join(c.repo, 'data', 'media', 'commons-00.jsonl'), [901, 902].map((n) => media(n, 'Zz A', { file: { base: `commons/${n}`, w: [400], ow: 800, oh: 500, fmt: 'avif' } })));
  stops(/2 pictures share their size with another picture and have no fingerprint/);
});

/** A set of the harvest: each picture with its sidecar, its line in the manifest and its line in the probe index. */
function harvest(c: Copy, set: string, files: { n: number; side?: Json | string; manifest?: boolean; path?: string; line?: Json }[]): void {
  const lines: Json[] = [], probe: Json[] = [];
  for (const { n, side = {}, manifest = true, line = {}, path = `images/commons/${set}/${n}.jpg` } of files) {
    c.put(join(c.raw, `images/commons/${set}/${n}.json`), typeof side === 'string' ? side : {
      title: `File:View ${n}.jpg`, pageid: String(n), file_url: `https://upload.wikimedia.org/${n}.jpg`, description_url: `https://commons.wikimedia.org/wiki/File:View_${n}.jpg`,
      license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0', artist: 'A. Person', credit: 'Own work', date: '1990', description: 'A gate in Morocco.', categories: 'Zz A', ...side,
    });
    lines.push({ source: 'commons', local_path: `images/commons/${set}/${n}.jpg`, source_url: `https://upload.wikimedia.org/${n}.jpg`, sha256: n.toString(16).padStart(64, '0'), file_size_bytes: 10, timestamp_utc: '2026-12-26T10:00:00Z', license: 'CC BY 4.0', license_class: 'cc-by', ...line });
    if (!manifest) lines.at(-1)!.sha256 = undefined;
    probe.push({ base: `commons/${n}`, path, source: 'commons', bytes: 10, ow: 800 + (n % 1000), oh: 600, format: 'jpeg' });
  }
  c.lines(join(c.raw, 'manifests', 'harvest_manifest.jsonl'), lines);
  c.lines(join(c.work, 'media-work', 'probe.jsonl'), probe);
}
/** Puts a set among those of the museum, with its count under `looked`. */
function enter(c: Copy, set: string, pictures: number, review: Json[]): void {
  const at = join(c.repo, 'tools', 'ingest', 'commons-media.ts');
  const text = readFileSync(at, 'utf8');
  const sets = /^export const SETS: string\[\] = \[[^\]]*\];/m;
  assert.match(text, sets);
  c.put(at, text.replace(sets, `export const SETS: string[] = ['${set}'];`));
  c.edit('schema/media-review/commons.json', (v) => { v.looked = [{ set, pictures, how: 'x', at: '2026-12-26' }]; v.pictures = review; v.drop = []; });
  c.edit('schema/imports.json', (v) => { v.rows.push({ path: `images/commons/${set}/`, tool: 'commons-media' }); });
}
const WORD = 'zzblocked';
/** A word of the test in the list of the content-safety rule of the copy. */
function blockWord(c: Copy): void {
  const at = join(c.repo, 'tools', 'safety', 'blocked.ts');
  const text = readFileSync(at, 'utf8').replace(/^((?:export )?const LIST\b[^=]*= \[)/m, `$1{ label: 'a word of the test', latin: '${WORD}' },`);
  assert.ok(text.includes(WORD));
  c.put(at, text);
}

test('the media records of a set: each file that stays out has its reason, and a trial and a real run give the same ties', () => {
  const c = copy();
  blockWord(c);
  c.lines(join(c.repo, 'data', 'place', 'zz-test-00.jsonl'), [place('zz-a', 'Zz A')]);
  const person = (n: number): Json => ({ id: `person/zz-${n}`, kind: 'person', label: 'Hassan Zzname', desc: 'A person of the test.', tie: 'Born in Morocco.', end: { y: 1890, p: 'year' }, rel: [['born_in', 'place/zz-a', { s: 0 }], ['died_in', 'place/zz-a', { s: 0 }], ['buried_in', 'place/zz-a', { s: 0 }]], x: { p18: `View ${n}.jpg` }, src: SRC, prov: { by: 'test', v: 1 } });
  c.lines(join(c.repo, 'data', 'person', 'zz-test-00.jsonl'), [...[9002, 9003].map(person)]);
  c.lines(join(c.repo, 'data', 'monument', 'zz-test-00.jsonl'), ['Old view.jpg', 'View 9005.jpg'].map((p18, i) => ({ id: `monument/zz-${i}`, kind: 'mosque', label: `Monument ${i}`, desc: 'A monument of the test.', geo: [31, -7], x: { p18 }, src: SRC, prov: { by: 'test', v: 1 } })));
  rmSync(join(c.repo, 'data', 'media', 'commons-00.jsonl'));
  c.lines(join(c.repo, 'data', 'media', 'commons-00.jsonl'), []);
  harvest(c, 'zz-set', [
    { n: 9001 }, { n: 9002, side: { description: 'Hassan Zzname at a gate in Morocco.', categories: 'Portraits' } }, { n: 9003, side: { categories: 'Portraits' } },
    { n: 9004, side: { categories: 'Views of Lisbon, Portugal', description: 'A gate.' } }, { n: 9005, line: { title: 'File:Old view.jpg' } }, { n: 9006, manifest: false }, { n: 9007, side: { description: `A ${WORD} gate.` } },
    { n: 9008, side: '{ half' }, { n: 9009, path: 'images/commons/zz-other/9009.jpg' }, { n: 9010, side: { license: 'All rights reserved', license_url: '' } }, { n: 9011 },
    { n: 9012, side: { credit: 'Société américaine\nde numismatique' } }, { n: 9013, side: { artist: 'Photo: <a href="https://ids.si.edu/x">museum</a>' } },
    { n: 9014, line: { license: 'All rights reserved', license_class: 'unknown' } }, { n: 9015, side: { license_url: 'https://creativecommons.org/licenses/by-nc/4.0' } },
  ]);
  const print = (n: number): string => n.toString(16).padStart(64, '0');
  const list = c.run('commons-media.ts', '--list', 'zz-set');
  assert.ok(list.ok, list.err);
  const refused = Object.fromEntries((c.read(join(c.work, 'objects', 'commons-refused-zz-set.json')) as Json[]).map((r) => [r.id.slice('media/commons-'.length), r.why]));
  assert.equal(refused['9007'], 'the content-safety rule');
  assert.equal(refused['9008'], 'the sidecar is not JSON');
  assert.equal(refused['9009'], 'kept by another set: zz-other');
  assert.ok(refused['9010']);
  assert.match(refused['9012'], /names the American Numismatic Society, a closed holder/);
  assert.match(refused['9013'], /names the Smithsonian, a closed holder/);
  assert.deepEqual(Object.keys(refused), ['9007', '9008', '9009', '9010', '9012', '9013', '9014', '9015']);
  assert.match(refused['9014'], /the file page says "CC BY 4\.0" \(cc-by\), its address ".*" \(cc-by\) and the manifest line "All rights reserved" \(read-only\)/);
  assert.match(refused['9015'], /its address ".*by-nc\/4\.0" \(nc\) and the manifest line "CC BY 4\.0" \(cc-by\)/);
  assert.deepEqual((c.read(join(c.work, 'objects', 'commons-candidates-zz-set.json')) as Json[]).map((r) => r.id.slice(-4)), ['9001', '9002', '9003', '9004', '9005', '9011']);

  // The trial, before anybody has looked. It writes no link and no fingerprint.
  const prints = join(c.repo, 'derived', 'picture-prints.json');
  const kept = '{"media/commons-1":"0000000000000000"}\n';
  c.put(prints, kept);
  const trial = c.run('pictures.ts', '--trial', 'zz-set');
  assert.ok(trial.ok, trial.err);
  assert.ok(!existsSync(join(c.repo, 'derived', 'pictures')) );
  assert.equal(readFileSync(prints, 'utf8'), kept);
  const ties = (name: string): Json => Object.fromEntries((c.read(join(c.work, 'pictures', name)).records as Json[]).map((r) => [r.id, r.pictures.map((p: Json) => [p.img, p.tie])]));
  const wanted = ties('trial.json');
  assert.deepEqual(wanted['person/zz-9002'].map((p: string[]) => p[0]), ['media/commons-9002'], 'the description of the file names the person');
  assert.deepEqual(wanted['person/zz-9003'], []);
  // The line of the harvest and the file page give two names of one file, and two records state one each.
  const shared = c.read(join(c.work, 'pictures', 'trial.json')).shared as Json[];
  assert.deepEqual(shared, [{ kind: 'file', name: 'View 9005.jpg', ids: ['monument/zz-0', 'monument/zz-1'], names: ['Old view.jpg', 'View 9005.jpg'] }]);
  assert.deepEqual([wanted['monument/zz-0'], wanted['monument/zz-1']], [[], []]);

  // The real run after the look. What the reviewer wrote stands on the page; what the file page says decides the tie as before.
  const looked = [9001, 9002, 9003, 9011].map((n) => line(`media/commons-${n}`, 'ok', { shows: n === 9003 ? 'Hassan Zzname on a chair.' : 'A gate and a wall.', sha256: print(n === 9011 ? 1 : n) }));
  enter(c, 'zz-set', 6, looked);
  const real = c.run('commons-media.ts');
  assert.ok(real.ok, real.err);
  const recs = readFileSync(join(c.repo, 'data', 'media', 'commons-00.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Json);
  assert.deepEqual(recs.map((r) => r.id.slice(-4)), ['9001', '9002', '9003']);
  assert.deepEqual([recs[1]!.desc, recs[1]!.x.said], ['A gate and a wall.', 'Hassan Zzname at a gate in Morocco.']);
  assert.match(real.out, /media\/commons-9005 \| [^\n]*\n/);
  assert.match(real.out, /media\/commons-9011 \| [^\n]* \| the file has changed since its review/);
  const stats = c.read(join(c.work, 'objects', 'commons-stats.json')).stats as Json;
  assert.equal(stats['not of the country (the title or a category names a place elsewhere, and none of the country)'], 1);
  assert.equal(stats['left out by the content-safety rule'], 1);
  assert.equal(stats['no line of the review'], 1);
  assert.equal(stats['the file has changed since its review'], 1);
  const linked = c.run('pictures.ts');
  assert.ok(linked.ok, linked.err);
  const got = ties('links.json');
  for (const id of ['person/zz-9002', 'person/zz-9003']) assert.deepEqual(got[id], wanted[id], id);
  const seen = new Set(recs.map((r) => r.id));
  assert.deepEqual(got['place/zz-a'], wanted['place/zz-a'].filter((p: string[]) => seen.has(p[0]!)));
});

test('a file of the drive that has no live line gives no record', () => {
  const c = copy();
  harvest(c, 'zz-set', [{ n: 9001 }, { n: 9002 }]);
  // The picture that the probe index names lies in a set without a line; its sidecar came with the set that is read.
  const probe = join(c.work, 'media-work', 'probe.jsonl');
  c.put(probe, readFileSync(probe, 'utf8').replace('zz-set/9002.jpg', 'zz-set/9002.png'));
  assert.ok(c.run('commons-media.ts', '--list', 'zz-set').ok);
  assert.deepEqual((c.read(join(c.work, 'objects', 'commons-refused-zz-set.json')) as Json[]).map((r) => [r.id, r.why]), [['media/commons-9002', 'no live line in the harvest manifest']]);
});

test('a person who may be living is marked, and gets a picture only when a line of the review says that a reader judged it', () => {
  const c = copy();
  // This fixture tests the people in its own set, without hand links from the catalogue.
  c.edit('schema/picture-links.json', (v) => { v.add = []; });
  c.lines(join(c.repo, 'data', 'place', 'zz-test-00.jsonl'), [place('zz-a', 'Zz A')]);
  const person = (id: string, p18: string, dates: Json): Json => ({ id: `person/${id}`, kind: 'person', label: 'Hassan Zzname', desc: 'A person of the test.', tie: 'Born in Morocco.', ...dates, rel: [['born_in', 'place/zz-a', { s: 0 }], ['lives_in', 'place/zz-a', { s: 0 }], ['buried_in', 'place/zz-a', { s: 0 }]], x: { p18, commonscat: `Zz ${id}` }, src: SRC, prov: { by: 'test', v: 1 } });
  c.lines(join(c.repo, 'data', 'person', 'zz-test-00.jsonl'), [person('zz-born', 'View 9001.jpg', { start: { y: 1950, p: 'year' } }), person('zz-dead', 'View 9003.jpg', { start: { y: 1950, p: 'year' }, end: { y: 1990, p: 'year' } }), person('zz-unknown', 'View 9002.jpg', {})]);
  rmSync(join(c.repo, 'data', 'media', 'commons-00.jsonl'));
  const side = { description: 'Hassan Zzname at a gate in Morocco.', categories: 'Portraits' };
  harvest(c, 'zz-set', [{ n: 9001, side }, { n: 9002, side }, { n: 9003, side }, { n: 9004, side: { ...side, categories: 'Zz zz-born' } }]);
  const list = c.run('commons-media.ts', '--list', 'zz-set');
  assert.ok(list.ok, list.err);
  assert.deepEqual((c.read(join(c.work, 'objects', 'commons-candidates-zz-set.json')) as Json[]).map((x) => x.living), [['person/zz-born'], ['person/zz-unknown'], undefined, ['person/zz-born']]);
  const rows = (name: string): Json => Object.fromEntries((c.read(join(c.work, 'pictures', name)).records as Json[]).map((x) => [x.id, [x.living, x.pictures.map((p: Json) => p.img), x.refused.map((p: Json) => p.why)]]));
  const trial = c.run('pictures.ts', '--trial', 'zz-set');
  assert.ok(trial.ok, trial.err);
  const why = 'the person may be living, and no line of the review says that a reader judged this picture (`living` in schema/media-review/)';
  assert.deepEqual(rows('trial.json'), { 'person/zz-born': [true, [], [why]], 'person/zz-dead': [undefined, ['media/commons-9003'], []], 'person/zz-unknown': [true, [], [why]] });

  const judged = (id: string): Json => ({ living: { id, by: 'A Reader', at: '2026-12-26', says: 'a minister at a public ceremony' } });
  const print = (n: number): string => n.toString(16).padStart(64, '0');
  enter(c, 'zz-set', 4, [9001, 9002, 9003, 9004].map((n) => line(`media/commons-${n}`, 'ok', { sha256: print(n), ...(n === 9001 ? judged('person/zz-born') : n === 9002 ? judged('person/zz-other') : {}) })));
  assert.ok(c.run('commons-media.ts').ok);
  const real = c.run('pictures.ts');
  assert.ok(real.ok, real.err);
  assert.deepEqual(rows('links.json'), { 'person/zz-born': [true, ['media/commons-9001'], []], 'person/zz-dead': [undefined, ['media/commons-9003'], []], 'person/zz-unknown': [true, [], [why]] });
});

test('the picture of a person who may be living does not reach a place by its category, and the check asks the same', () => {
  const c = copy();
  c.lines(join(c.repo, 'data', 'place', 'zz-test-00.jsonl'), [place('zz-a', 'Zz A')]);
  c.lines(join(c.repo, 'data', 'person', 'zz-test-00.jsonl'), [{ id: 'person/zz-born', kind: 'person', label: 'Hassan Zzname', desc: 'A person of the test.', start: { y: 1950, p: 'year' }, x: { p18: 'View 9001.jpg' }, src: SRC, prov: { by: 'test', v: 1 } }]);
  rmSync(join(c.repo, 'data', 'media', 'commons-00.jsonl'));
  // 9002 is a second upload of the bytes of 9001, under a name that no record states.
  const bytes = 'c'.repeat(64);
  harvest(c, 'zz-set', [{ n: 9001, side: { categories: 'Zz A' }, line: { sha256: bytes } }, { n: 9002, side: { categories: 'Zz A' }, line: { sha256: bytes } }, { n: 9003, side: { categories: 'Zz A' } }]);
  assert.ok(c.run('commons-media.ts', '--list', 'zz-set').ok);
  assert.deepEqual((c.read(join(c.work, 'objects', 'commons-candidates-zz-set.json')) as Json[]).map((x) => x.living), [['person/zz-born'], ['person/zz-born'], undefined]);
  assert.ok(c.run('pictures.ts', '--trial', 'zz-set').ok);
  const row = (name: string): Json => (c.read(join(c.work, 'pictures', name)).records as Json[]).find((x) => x.id === 'place/zz-a')!;
  assert.deepEqual(row('trial.json').pictures.map((p: Json) => [p.img, p.living]), [['media/commons-9003', undefined]]);
  assert.deepEqual(row('trial.json').refused.map((p: Json) => [p.img, p.living, /P18\) of person\/zz-born, who may be living/.test(p.why)]), [['media/commons-9001', ['person/zz-born'], true]]);

  const print = (n: number): string => n.toString(16).padStart(64, '0');
  enter(c, 'zz-set', 3, [9001, 9002, 9003].map((n) => line(`media/commons-${n}`, 'ok', { sha256: n === 9003 ? print(n) : bytes })));
  assert.ok(c.run('commons-media.ts').ok);
  assert.ok(c.run('pictures.ts').ok);
  assert.deepEqual(links(c)['place/zz-a'], ['9003'], 'an ordinary line of the review is not enough');
  const asks = (): boolean => /place\/zz-a: has the picture media\/commons-900[12], the picture statement \(P18\) of person\/zz-born/.test(c.run('../check/media.ts').out);
  assert.ok(!asks());
  for (const n of [9001, 9002]) { c.lines(join(c.repo, 'derived', 'pictures', 'place.jsonl'), [{ id: 'place/zz-a', img: [`media/commons-${n}`], by: ['category'] }]); assert.ok(asks(), String(n)); }
  c.edit('schema/media-review/commons.json', (v) => { v.pictures[0].living = { id: 'person/zz-born', by: 'A Reader', at: '2026-12-26', says: 'a crowd at a public ceremony' }; });
  assert.ok(c.run('commons-media.ts').ok);
  assert.ok(c.run('pictures.ts').ok);
  assert.deepEqual([...links(c)['place/zz-a']!].sort(), ['9001', '9003']);
});

test('an object gets the picture that a person gave it, and its own statements tie nothing to it and share nothing', () => {
  const c = copy();
  const first = (cls: string): Json => JSON.parse(readFileSync(join(ROOT, 'data', cls, `${cls === 'object' ? 'met' : 'im'}-00.jsonl`), 'utf8').split('\n')[0]!) as Json;
  // A real object, so that it has a page of its own, with two statements that would tie a place.
  const thing = { ...first('object'), id: 'object/zz-thing', img: undefined, x: { p18: 'View 922.jpg', commonscat: 'Zz B' } };
  c.lines(join(c.repo, 'data', 'object', 'zz-test-00.jsonl'), [thing]);
  c.lines(join(c.repo, 'data', 'place', 'zz-test-00.jsonl'), [place('zz-b', 'Zz B')]);
  c.lines(join(c.repo, 'data', 'media', 'commons-00.jsonl'), [media(921, 'Zz B'), media(922, 'Zz B'), media(960, 'Zz None')]);
  c.edit('schema/media-review/commons.json', (v) => { v.pictures = [921, 922, 960].map((n) => line(`media/commons-${n}`)); });
  c.edit('schema/picture-links.json', (v) => { v.add = [{ id: thing.id, img: 'media/commons-960', why: 'x' }]; });
  const r = c.run('pictures.ts');
  assert.ok(r.ok, r.err);
  assert.deepEqual(JSON.parse(readFileSync(join(c.repo, 'derived', 'pictures', 'object.jsonl'), 'utf8')), { id: thing.id, img: ['media/commons-960'], by: ['hand'] });
  assert.deepEqual(links(c), { 'place/zz-b': ['922', '921'] });
  assert.deepEqual(c.read(join(c.work, 'pictures', 'links.json')).shared, []);
});
