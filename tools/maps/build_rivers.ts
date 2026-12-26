// The rivers of the atlas: the river lines of Natural Earth 1:10m that have a name, cut to the frame of the map
// (docs/engineering/07-maps.md, section 3).
//
//   node tools/maps/build_rivers.ts
//
// It reads two files of the harvest (the shapes and their table), each through its live line in the manifests (decision
// D75), runs on the build machine only, and writes data/_atlas/rivers.json and the list of the two lines, which are in
// git. A file whose hash is not the one of its line stops it. It adds
// no river and no name: what the source does not have is not drawn (schema/gaps.json names the missing ones).
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inFrame } from '../ingest/lib/frame.ts';
import { writeImports } from '../ingest/lib/imports.ts';
import { liveLine, rawFile, type ManifestLine } from '../ingest/lib/manifest.ts';
import { ROOT } from '../ingest/lib/paths.ts';

export const RIVERS_FILE = 'data/_atlas/rivers.json';
const LAYER = 'places/natural-earth-git/10m_physical/ne_10m_rivers_lake_centerlines';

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

if (import.meta.main) {
  const taken: ManifestLine[] = [];
  let commit = '';
  const read = (path: string): Buffer => {
    const line = liveLine(path) as ManifestLine & { commit?: string };
    const body = readFileSync(rawFile(path));
    if (createHash('sha256').update(body).digest('hex') !== line.sha256) throw new Error(`${path} is not the file of the manifest`);
    commit = line.commit ?? '';
    taken.push(line);
    return body;
  };
  const rivers = riversOf(readShp(read(`${LAYER}.shp`)), readDbf(read(`${LAYER}.dbf`)));
  const features = rivers.map((r) => ({ type: 'Feature', properties: { name: r.name, fr: r.fr, ar: r.ar, wikidata: r.wikidata, kind: r.kind }, geometry: { type: 'MultiLineString', coordinates: r.lines } }));
  const from = { source: 'source/natural-earth', layer: 'ne_10m_rivers_lake_centerlines', repository: 'https://github.com/nvkelso/natural-earth-vector', commit };
  const text = `{"type":"FeatureCollection","from":${JSON.stringify(from)},"features":[\n${features.map((f) => JSON.stringify(f)).join(',\n')}\n]}\n`;
  mkdirSync(dirname(join(ROOT, RIVERS_FILE)), { recursive: true });
  writeFileSync(join(ROOT, RIVERS_FILE), text);
  writeImports('build_rivers', taken);
  for (const r of rivers) console.log(`${r.name} (${r.kind}, ${r.wikidata ?? 'no Wikidata id'}): ${r.lines.length} lines, ${r.lines.flat().length} points`);
  console.log(`${RIVERS_FILE}: ${rivers.length} rivers, ${Buffer.byteLength(text)} bytes`);
}
