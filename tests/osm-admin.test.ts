// The administrative units of OpenStreetMap: the answer of the Overpass API (tools/ingest/osm_admin_fetch.py) and the
// lines that tools/ingest/osm_admin_export.py makes of it (decision D64). The answers are written here; no test
// starts a request.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { osmUnits } from '../tools/ingest/lib/census.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const python = (work: string, ...args: string[]) => spawnSync('python3', ['-I', ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MUSEUM_WORK: work, MUSEUM_RAW: '/nonexistent' } });
const exporter = (work: string) => python(work, 'tools/ingest/osm_admin_export.py');
/** A work folder with this answer in it. */
function workWith(answer?: unknown): string {
  const work = mkdtempSync(join(tmpdir(), 'osm-admin-'));
  mkdirSync(join(work, 'osm'));
  if (answer !== undefined) writeFileSync(join(work, 'osm', 'overpass-admin.json'), JSON.stringify(answer));
  return work;
}
const unitsFile = (work: string) => join(work, 'osm', 'admin-units.jsonl');

const OSM3S = { timestamp_osm_base: '2026-12-26T00:00:00Z' };
const boundary = (ref: string, level: string, more: Record<string, string> = {}) => ({ boundary: 'administrative', admin_level: level, 'ref:MA:HCP': ref, ...more });
const ELEMENTS = [
  { type: 'relation', id: 21, tags: boundary('10.071.', '5', { name: 'Province', 'name:zgh': 'Latin letters', 'name:ber': 'ⵜⴰⵙⴳⴰ' }), members: [{ type: 'way', ref: 1, role: 'outer' }] },
  {
    type: 'relation', id: 11, tags: boundary('01.051.01.05.', '8', { name: 'Imzouren إمزورن', 'name:fr': 'Imzouren', 'name:ar': 'إمزورن', wikidata: 'Q900040', population: '33852', 'population:date': '2014', source: 'x' }),
    // The label stands first in the relation; the seat is still the administrative centre.
    members: [{ type: 'node', ref: 6, role: 'label' }, { type: 'way', ref: 5, role: 'admin_centre' }, { type: 'node', ref: 5, role: 'admin_centre' }],
  },
  { type: 'relation', id: 12, tags: boundary('01.051.01.07.', '8'), members: [{ type: 'node', ref: 6, role: 'label' }] },
  { type: 'relation', id: 13, tags: boundary('01.051.01.09.', '8'), members: [{ type: 'node', ref: 99, role: 'admin_centre' }] },
  { type: 'relation', id: 14, tags: { boundary: 'administrative', admin_level: '8' }, members: [] },
  { type: 'relation', id: 15, tags: { boundary: 'health', admin_level: '8', 'ref:MA:HCP': '01.' }, members: [] },
  { type: 'node', id: 5, lat: 35.1444447, lon: -3.8505554, tags: { name: 'Imzouren', place: 'town', wikidata: 'Q1' } },
  { type: 'node', id: 6, lat: 35, lon: -4 },
];

test('the exporter writes one sorted line for each unit with a code, with its names and its seat', () => {
  const work = workWith({ osm3s: OSM3S, elements: ELEMENTS });
  const run = exporter(work);
  assert.equal(run.status, 0, run.stderr);
  const text = readFileSync(unitsFile(work), 'utf8');
  assert.deepEqual(text.trim().split('\n').map((l) => JSON.parse(l) as unknown), [
    { code: '10071', ref: '10.071.', relation: 21, level: '5', name: 'Province', tifinagh: 'ⵜⴰⵙⴳⴰ' },
    {
      code: '10510105', ref: '01.051.01.05.', relation: 11, level: '8', name: 'Imzouren إمزورن', fr: 'Imzouren', ar: 'إمزورن', wikidata: 'Q900040', population: '33852', population_date: '2014',
      seat: { node: 5, role: 'admin_centre', lat: 35.144445, lon: -3.850555, name: 'Imzouren', place: 'town', wikidata: 'Q1' },
    },
    { code: '10510107', ref: '01.051.01.07.', relation: 12, level: '8', seat: { node: 6, role: 'label', lat: 35, lon: -4 } },
    { code: '10510109', ref: '01.051.01.09.', relation: 13, level: '8' },
  ]);
  assert.match(text, /^\{"code": "10071", "level": "5", /, 'the keys of a line stand in the order of the alphabet');
  const report = JSON.parse(readFileSync(join(work, 'osm', 'report.json'), 'utf8')) as Record<string, unknown>;
  assert.deepEqual(report, { with_code: 4, by_level: { 5: 1, 8: 3 }, with_seat: 2, osm_base: OSM3S.timestamp_osm_base });
  // The reader of the places takes the file as it is.
  assert.equal(osmUnits(unitsFile(work)).get('10510105')![0]!.seat?.node, 5);
});

test('the exporter stops, and writes nothing, when the answer is missing, broken off or empty', () => {
  for (const [answer, says] of [
    [undefined, /osm_admin_fetch\.py/],
    [{ osm3s: OSM3S, elements: ELEMENTS, remark: 'runtime error: Query timed out' }, /not complete: runtime error/],
    [{ osm3s: OSM3S, elements: [] }, /holds no unit with a code/],
  ] as const) {
    const work = workWith(answer), run = exporter(work);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, says);
    assert.equal(existsSync(unitsFile(work)), false);
  }
});

test('the fetch step keeps an answer only when it is whole, and does not ask again when it has one', () => {
  const check = python('/nonexistent', '-c', `
import json, sys
sys.path.insert(0, 'tools/ingest')
import osm_admin_fetch as f
base = {'timestamp_osm_base': '2026-12-26T00:00:00Z'}
unit = [{'type': 'relation', 'id': 1}]
for body in ['<html>', json.dumps({'osm3s': base, 'elements': unit, 'remark': 'timed out'}), json.dumps({'elements': unit}), json.dumps({'osm3s': base, 'elements': []}), json.dumps({'osm3s': base, 'elements': unit})]:
    print(f.problem(body.encode()))
`);
  assert.equal(check.status, 0, check.stderr);
  const lines = check.stdout.trim().split('\n');
  assert.equal(lines.length, 5);
  for (const [i, says] of [/not JSON/, /broke the query off: timed out/, /time of its data/, /no relation/, /^None$/].entries()) assert.match(lines[i]!, says);
  const work = workWith({ osm3s: OSM3S, elements: ELEMENTS }), again = python(work, 'tools/ingest/osm_admin_fetch.py');
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /is there\. Use --fetch --again/);
});
