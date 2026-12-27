// The import of islam.museum run whole, on a small made-up copy with a made-up private list: the tool itself, in a folder of
// its own, so that a tool that forgot to ask for the list would be seen. Every person and every id here is made up.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const ROOT = resolve(import.meta.dirname, '..');
const top = mkdtempSync(join(tmpdir(), 'im-run-'));
after(() => rmSync(top, { recursive: true, force: true }));
const museum = join(top, 'museum'), work = join(top, 'work');
const lines = (rows: unknown[]) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
const put = (path: string, text: string) => { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, text); };

const HIDDEN = 'Q900000001';
const im = (id: string, more: object = {}) => ({ id, class: id.split('/')[0]!, _listed: true, label: { en: id.slice(id.indexOf('/') + 1) }, status: { review: 'published' }, summary: { en: 'A made-up text about a made-up thing.' }, ...more });
const inReed = { relations: [{ type: 'born_in', target: 'place/reedtown' }] };
const copy = [
  im('person/one-link', { ...inReed, sources: ['source/good-book'], summary: { en: 'A scribe of the town {cite:good-book p. 3}.' } }),
  im('person/a-draft', { status: { review: 'draft' }, relations: Array.from({ length: 10 }, () => ({ type: 'lived_in', target: 'place/reedtown' })) }),
  im('person/no-link', { relations: [{ type: 'born_in', target: 'place/far' }] }),
  im('person/in-doubt', { relations: [{ type: 'lived_in', target: 'place/reedtown', confidence: 'low' }] }),
  im('person/says-draft', { ...inReed, summary: { en: 'Draft card for a scribe.' } }),
  im('person/a-pair', { ...inReed, external_ids: { wikidata: 'Q900000301' }, roles: ['poet'], born: { edtf: '1300' }, died: { edtf: '1350' }, summary: { en: 'A poet of the town.' } }),
  im('person/zz-hidden', { ...inReed, label: { en: 'Zz Hidden' }, external_ids: { wikidata: HIDDEN }, aliases: ['person/zz-of-old'] }),
  im('person/zz-friend', { ...inReed, summary: { en: 'A friend of [[person/zz-of-old|Zz Hidden]].' } }),
  // A link to such a person goes, and the record stays; a text that names one takes its record with it (readCopy).
  im('person/a-pupil', { relations: [{ type: 'born_in', target: 'place/reedtown' }, { type: 'student_of', target: 'person/zz-hidden' }] }),
  im('concept/a-subject', { relations: [{ type: 'related_to', target: 'place/reedtown' }] }),
  im('passage/a-passage'),
  im('source/good-book', { kind: 'book', _listed: false }),
  im('source/zz-book', { kind: 'book', _listed: false, summary: { en: 'A book by [[person/zz-hidden|Zz Hidden]].' } }),
];
const targets = [
  { id: 'place/reedtown', label: { en: 'Reedtown' }, ext: { wikidata: 'Q900000200' } }, { id: 'place/far', label: { en: 'Farburg' } },
  { id: 'person/zz-hidden', label: { en: 'Zz Hidden' }, ext: { wikidata: HIDDEN } },
];

test('the import run whole: one link is enough, a draft waits, two people stay two, and nothing names a person of the private list', () => {
  for (const d of ['tools', 'schema', 'site']) cpSync(join(ROOT, d), join(museum, d), { recursive: true });
  cpSync(join(ROOT, 'package.json'), join(museum, 'package.json'));
  symlinkSync(join(ROOT, 'node_modules'), join(museum, 'node_modules'));
  // The hand-made lists of the real museum name real records; here they are empty.
  put(join(museum, 'schema', 'im-out.json'), '{"records": []}');
  // The rows by hand name records of the real copy, and a row that finds nothing stops the run.
  const fixes = JSON.parse(readFileSync(join(museum, 'schema', 'record-fixes.json'), 'utf8'));
  put(join(museum, 'schema', 'record-fixes.json'), JSON.stringify({ ...fixes, ties: [], chapters: [], flags: [], wikidataOf: [], onePerson: [], rels: [] }));
  put(join(museum, 'data', 'place', 'a-00.jsonl'), lines([{ id: 'place/reed', kind: 'city', label: 'Reed Town', ext: { wikidata: 'Q900000200' }, src: [{ id: 'source/wikidata' }], prov: { by: 'ingest/places', v: 1 } }]));
  put(join(museum, 'data', 'source', 'base-00.jsonl'), lines(['wikidata', 'islam-museum', 'morocco-museum'].map((x) => ({ id: `source/${x}`, kind: 'dataset', label: x, src: [], prov: { by: 'ingest/base', v: 1 } }))));
  put(join(museum, 'data', 'person', 'wikidata-00.jsonl'), lines([{ id: 'person/pair-of-the-sea', kind: 'person', label: 'A pair', desc: 'Sultan of a land by the sea.', start: { y: 1300, p: 'year' }, end: { y: 1350, p: 'year' }, facts: [{ k: 'occupation', v: 'sultan', s: 0 }], ext: { wikidata: 'Q900000301' }, src: [{ id: 'source/wikidata' }], prov: { by: 'ingest/wikidata', v: 1 } }]));
  put(join(work, 'im', 'records.jsonl'), lines(copy));
  put(join(work, 'im', 'targets.jsonl'), lines(targets));
  put(join(work, 'im', 'meta.json'), JSON.stringify({ commit: 'd61cb85f13d', listed: copy.length }));
  put(join(work, 'wd', 'compact.jsonl'), lines([{ q: 'Q900000301', c: {} }]));
  put(join(work, 'wd', 'blocked.json'), JSON.stringify({ dropped: [], tied: [] }));
  const list = join(top, 'list.json');
  const run = (ids: string[]) => {
    writeFileSync(list, JSON.stringify([...ids, ...Array.from({ length: 450 }, (_, i) => `Q${910000000 + i}`)]));
    return spawnSync(process.execPath, ['tools/ingest/islam-museum.ts', '--list'], { cwd: museum, encoding: 'utf8', env: { ...process.env, MUSEUM_WORK: work, MUSEUM_RAW: join(top, 'raw'), MUSEUM_HARD_BLOCK_IDS: list } });
  };
  const done = run([HIDDEN]);
  assert.equal(done.status, 0, done.stderr);
  const written = readdirSync(join(museum, 'data')).flatMap((c) => { const f = join(museum, 'data', c, 'im-00.jsonl'); return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { id: string; x?: { apart?: string[] } }) : []; });
  assert.deepEqual(written.map((r) => r.id).sort(), ['person/a-pair', 'person/a-pupil', 'person/one-link', 'source/good-book']);
  assert.deepEqual(written.find((r) => r.id === 'person/a-pair')!.x!.apart, ['person/pair-of-the-sea']);
  const report = readFileSync(join(work, 'im', 'report.json'), 'utf8');
  const everything = JSON.stringify(written) + done.stdout + done.stderr + report;
  assert.ok(!/zz[ -]/i.test(everything) && !everything.includes(HIDDEN), 'the records, the log and the report name no such person');
  // Every record of the list is counted once.
  const by = JSON.parse(report).counts as Record<string, Record<string, number>>;
  assert.deepEqual(by['left out: the hard block, by id'], { person: 2 });
  // The test can see the fault: without the list the same run names them.
  const open = run([]);
  assert.equal(open.status, 0, open.stderr);
  assert.match(open.stdout, /zz-hidden/);
});
