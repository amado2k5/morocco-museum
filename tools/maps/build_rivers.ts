// The atlas river layer. Read the stored Overpass answer through its live manifest entry.
// Keep the Natural Earth readers for the original layer and its checks.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inFrame } from '../ingest/lib/frame.ts';
import { writeImports } from '../ingest/lib/imports.ts';
import { liveLine, rawFile, type ManifestLine } from '../ingest/lib/manifest.ts';
import { ROOT } from '../ingest/lib/paths.ts';

export const RIVERS_FILE = 'data/_atlas/rivers.json';
const LAYER = 'places/osm/morocco-rivers-overpass.geojson';

type Place = [number, number]; // longitude, latitude
export type River = { name: string; fr?: string; ar?: string; wikidata?: string; kind: string; lines: Place[][] };

/** The lines of a .shp file: for each record its parts, or none for an empty shape. */
export function readShp(b: Buffer): Place[][][] {
  if (b.readInt32BE(0) !== 9994) throw new Error('not a .shp file');
  const out: Place[][][] = [];
  for (let at = 100; at < b.length;) {
    const end = at + 8 + b.readInt32BE(at + 4) * 2, c = at + 8, type = b.readInt32LE(c);
    if (type !== 0 && type !== 3) throw new Error(`a shape of type ${type}: only lines (3) are read`);
    const parts: Place[][] = [];
    if (type === 3) {
      const n = b.readInt32LE(c + 36), points = b.readInt32LE(c + 40), first = c + 44 + n * 4;
      for (let i = 0; i < n; i++) {
        const from = b.readInt32LE(c + 44 + i * 4), to = i + 1 < n ? b.readInt32LE(c + 48 + i * 4) : points;
        parts.push(Array.from({ length: to - from }, (_, k): Place => [b.readDoubleLE(first + (from + k) * 16), b.readDoubleLE(first + (from + k) * 16 + 8)]));
      }
    }
    out.push(parts);
    at = end;
  }
  return out;
}

/** The rows of a .dbf file in UTF-8, each as column and text. A deleted row keeps its place, so rows and shapes stay in step. */
export function readDbf(b: Buffer): Record<string, string>[] {
  const rows = b.readUInt32LE(4), head = b.readUInt16LE(8), size = b.readUInt16LE(10);
  const columns: [string, number][] = [];
  for (let at = 32; b[at] !== 13; at += 32) columns.push([b.toString('latin1', at, at + 11).split('\0')[0]!, b[at + 16]!]);
  return Array.from({ length: rows }, (_, i) => {
    let at = head + i * size + 1;
    return Object.fromEntries(columns.map(([name, wide]) => { const text = b.toString('utf8', at, at + wide).replaceAll('\0', '').trim(); at += wide; return [name, text]; }));
  });
}

/** The parts of a line inside the frame. A line ends at its last point inside. */
export function cut(line: Place[]): Place[][] {
  const out: Place[][] = [];
  let run: Place[] = [];
  for (const p of line) {
    if (inFrame(p[1], p[0])) run.push([Number(p[0].toFixed(4)), Number(p[1].toFixed(4))]);
    else { out.push(run); run = []; }
  }
  return [...out, run].filter((r) => r.length > 1);
}

/** The rivers in the frame that the source names, by name. A centre line of a lake is no river. */
export function riversOf(shapes: Place[][][], rows: Record<string, string>[]): River[] {
  if (shapes.length !== rows.length) throw new Error(`${shapes.length} shapes and ${rows.length} rows`);
  const out = new Map<string, River>();
  rows.forEach((r, i) => {
    const name = r.name_en || r.name;
    const lines = shapes[i]!.flatMap(cut);
    if (!name || !lines.length || !r.featurecla!.startsWith('River')) return;
    const river = out.get(name) ?? { name, ...(r.name_fr ? { fr: r.name_fr } : {}), ...(r.name_ar ? { ar: r.name_ar } : {}), ...(r.wikidataid ? { wikidata: r.wikidataid } : {}), kind: r.featurecla!, lines: [] };
    river.lines.push(...lines);
    out.set(name, river);
  });
  return [...out.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
}

type Way = { properties: { river: string }; geometry: { type: string; coordinates: Place[] } };
type Answer = { type: string; features: Way[] };

// Only join ways whose endpoints agree exactly. A gap in the source remains a gap on the map.
function joined(ways: Place[][]): Place[][] {
  const pending = [...ways];
  const lines: Place[][] = [];
  const same = (a: Place, b: Place) => a[0] === b[0] && a[1] === b[1];
  while (pending.length) {
    let line = pending.pop()!;
    let changed = true;
    while (changed) {
      changed = false;
      for (const [i, way] of pending.entries()) {
        const start = line[0]!, end = line.at(-1)!;
        const head = way[0]!, tail = way.at(-1)!;
        if (same(end, head)) line = [...line, ...way.slice(1)];
        else if (same(end, tail)) line = [...line, ...way.slice(0, -1).reverse()];
        else if (same(start, tail)) line = [...way.slice(0, -1), ...line];
        else if (same(start, head)) line = [...way.slice(1).reverse(), ...line];
        else continue;
        pending.splice(i, 1);
        changed = true;
        break;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Douglas–Peucker in degrees. Keep both endpoints and the bends needed at the overview scale.
const TOLERANCE = 0.014;
function simplify(line: Place[]): Place[] {
  const [x, y] = line[0]!, [u, v] = line.at(-1)!;
  const dx = u - x, dy = v - y, length = dx * dx + dy * dy;
  let farthest = 0, index = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const [lon, lat] = line[i]!;
    const along = length ? Math.max(0, Math.min(1, ((lon - x) * dx + (lat - y) * dy) / length)) : 0;
    const distance = Math.hypot(lon - x - along * dx, lat - y - along * dy);
    if (distance > farthest) { farthest = distance; index = i; }
  }
  if (farthest <= TOLERANCE) return [line[0]!, line.at(-1)!];
  return [...simplify(line.slice(0, index + 1)).slice(0, -1), ...simplify(line.slice(index))];
}

export function overpassRivers(answer: Answer): River[] {
  if (answer.type !== 'FeatureCollection') throw new Error('The source is not a collection of ways');
  const byName = new Map<string, Place[][]>();
  for (const { properties: { river }, geometry } of answer.features) {
    if (!river || geometry.type !== 'LineString' || geometry.coordinates.length < 2 ||
        geometry.coordinates.some(([lon, lat]) => !inFrame(lat, lon))) throw new Error('Invalid river way');
    // The only way under this name is a short stretch labelled Oued Grou.
    if (river === 'Bou Regreg') continue;
    const group = byName.get(river) ?? [];
    group.push(geometry.coordinates);
    byName.set(river, group);
  }
  return [...byName].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([name, ways]) => ({
    name, kind: 'River', lines: joined(ways).flatMap((line) => cut(simplify(line))),
  }));
}

if (import.meta.main) {
  const line = liveLine(LAYER) as ManifestLine & { osm_base: string };
  const body = readFileSync(rawFile(LAYER));
  if (createHash('sha256').update(body).digest('hex') !== line.sha256 || body.length !== line.file_size_bytes)
    throw new Error('The river file does not match its manifest');
  if (line.license_class !== 'odbl' || !line.osm_base) throw new Error('The river layer needs its licence and date');
  const rivers = overpassRivers(JSON.parse(body.toString('utf8')));
  const features = rivers.map(({ name, kind, lines }) => ({ type: 'Feature', properties: { name, kind }, geometry: { type: 'MultiLineString', coordinates: lines } }));
  const from = { source: 'source/openstreetmap', date: line.osm_base, licence: 'ODbL 1.0', credit: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright', tolerance: TOLERANCE };
  const text = JSON.stringify({ type: 'FeatureCollection', from, features }) + '\n';
  if (Buffer.byteLength(text) > 12_000) throw new Error('The river layer exceeds its file budget');
  mkdirSync(dirname(join(ROOT, RIVERS_FILE)), { recursive: true });
  writeFileSync(join(ROOT, RIVERS_FILE), text);
  writeImports('build_rivers', [line]);
  for (const r of rivers) console.log(r.name, r.lines.length, 'lines', r.lines.flat().length, 'points');
  console.log(RIVERS_FILE, Buffer.byteLength(text), 'bytes');
}
