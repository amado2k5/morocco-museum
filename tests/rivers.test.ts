// The rivers of the atlas (tools/maps/build_rivers.ts): the reader of the shapes and of their table, the cut to the
// frame, and the file in git.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { inFrame } from '../tools/ingest/lib/frame.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { cut, readDbf, readShp, RIVERS_FILE, riversOf, overpassRivers } from '../tools/maps/build_rivers.ts';

/** A small .shp: each shape is a list of lines, or null for an empty shape. */
function shp(shapes: ([number, number][][] | null)[]): Buffer {
  const head = Buffer.alloc(100);
  head.writeInt32BE(9994, 0);
  return Buffer.concat([head, ...shapes.map((lines, i) => {
    const points = lines?.flat() ?? [];
    const body = Buffer.alloc(lines ? 44 + lines.length * 4 + points.length * 16 : 4);
    if (lines) {
      body.writeInt32LE(3, 0); body.writeInt32LE(lines.length, 36); body.writeInt32LE(points.length, 40);
      let from = 0;
      lines.forEach((l, k) => { body.writeInt32LE(from, 44 + k * 4); from += l.length; });
      points.forEach(([x, y], k) => { body.writeDoubleLE(x, 44 + lines.length * 4 + k * 16); body.writeDoubleLE(y, 52 + lines.length * 4 + k * 16); });
    }
    const top = Buffer.alloc(8);
    top.writeInt32BE(i + 1, 0); top.writeInt32BE(body.length / 2, 4);
    return Buffer.concat([top, body]);
  })]);
}
function dbf(columns: string[], rows: string[][]): Buffer {
  const wide = 24, head = Buffer.alloc(32 + columns.length * 32 + 1);
  head.writeUInt32LE(rows.length, 4); head.writeUInt16LE(head.length, 8); head.writeUInt16LE(1 + columns.length * wide, 10);
  columns.forEach((c, i) => { head.write(`${c}\0`, 32 + i * 32, 'latin1'); head[32 + i * 32 + 16] = wide; });
  head[head.length - 1] = 13;
  return Buffer.concat([head, ...rows.map((r) => Buffer.concat([Buffer.from(' '), ...r.map((v) => { const b = Buffer.alloc(wide, 32); b.write(v, 'utf8'); return b; })]))]);
}

test('the reader gives each shape its parts and each row its words, and they stay in step', () => {
  const lines: [number, number][][] = [[[-5, 34], [-5.5, 34.2]], [[-6, 34], [-6.1, 34], [-6.2, 34]]];
  assert.deepEqual(readShp(shp([lines, null, [lines[0]!]])), [lines, [], [lines[0]]]);
  assert.deepEqual(readDbf(dbf(['name', 'name_ar'], [['Sebou', 'سبو'], ['', '']])), [{ name: 'Sebou', name_ar: 'سبو' }, { name: '', name_ar: '' }]);
  assert.throws(() => readShp(Buffer.alloc(120)), /not a \.shp file/);
});

test('only a named river inside the frame is taken, and a line that leaves the frame ends there', () => {
  assert.deepEqual(cut([[-5, 34], [-5, 35], [-5, 40], [-5, 36], [-5, 35.5]]), [[[-5, 34], [-5, 35]], [[-5, 36], [-5, 35.5]]]);
  const inside: [number, number][][] = [[[-5, 34], [-5, 35]]], outside: [number, number][][] = [[[10, 50], [11, 50]]];
  const row = (name_en: string, featurecla = 'River') => ({ name: '', name_en, featurecla });
  assert.deepEqual(riversOf([inside, inside, outside, inside, inside], [row('A'), row(''), row('B'), row('C', 'Lake Centerline'), row('A')]).map((r) => [r.name, r.lines.length]), [['A', 2]]);
  assert.throws(() => riversOf([inside], []), /1 shapes and 0 rows/);
});

test('the atlas joins only touching ways of the same river and leaves out the short Bou Regreg line', () => {
  const way = (river: string, coordinates: [number, number][]) => ({ properties: { river }, geometry: { type: 'LineString', coordinates } });
  const features = [
    way('Ziz', [[-4, 32], [-4, 31.5]]),
    way('Ziz', [[-4, 31], [-4, 31.5]]),
    way('Ziz', [[-4, 30.9], [-4, 30.8]]),
    way('Bou Regreg', [[-6, 34], [-6.1, 34]]),
  ];
  const rivers = overpassRivers({ type: 'FeatureCollection', features });
  assert.deepEqual(rivers.map((r) => r.name), ['Ziz']);
  assert.equal(rivers[0]!.lines.length, 2);
  assert.deepEqual(rivers[0]!.lines.flat().map((p) => p[1]).sort(), [30.8, 30.9, 31, 32]);
  assert.throws(() => overpassRivers({ type: 'FeatureCollection', features: [way('Ziz', [[32, -4], [31, -4]])] }), /Invalid river way/);
});

test('the river layer names its source, licence and date, and fits the first view', () => {
  const text = readFileSync(join(ROOT, RIVERS_FILE), 'utf8');
  assert.ok(Buffer.byteLength(text) <= 12_000, `${Buffer.byteLength(text)} bytes`);
  const file = JSON.parse(text) as { from: { source: string; date: string; licence: string; credit: string }; features: { properties: { name: string; kind: string }; geometry: { type: string; coordinates: [number, number][][] } }[] };
  assert.equal(file.from.source, 'source/openstreetmap');
  assert.equal(file.from.licence, 'ODbL 1.0');
  assert.equal(file.from.credit, '© OpenStreetMap contributors');
  assert.ok(Number.isFinite(Date.parse(file.from.date)));
  assert.deepEqual(file.features.map((f) => f.properties.name), ['Draa', 'Loukkos', 'Moulouya', 'Oum Er-Rbia', 'Sebou', 'Sous', 'Tensift', 'Ziz']);
  for (const f of file.features) for (const [lon, lat] of f.geometry.coordinates.flat()) assert.ok(inFrame(lat, lon));
  const left = (JSON.parse(readFileSync(join(ROOT, 'schema', 'gaps.json'), 'utf8')) as { left: string[][] }).left;
  assert.match(left.find((r) => r[1] === 'Bou Regreg')?.[2] ?? '', /Oued Grou/);
});
