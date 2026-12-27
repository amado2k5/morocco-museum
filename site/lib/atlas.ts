// The points of the atlas: which records are points, in which group, and in which file. There is one file for each of
// the fourteen lands, so a phone never loads every place at once, and one small file with the best-known points of
// all the lands for the first view. Design: docs/engineering/07-maps.md, section 3.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { inFrame, MAP_FRAME } from '../../tools/ingest/lib/frame.ts';
import { STILL_FILE, stillLand } from './atlas-frame.ts';
import type { Out } from './out.ts';
import type { R, Store } from './store.ts';

/** The groups that the visitor can switch on and off: settlements, communes, ancient places, monuments, natural places. */
export const GROUPS = ['s', 'c', 'a', 'm', 'n'] as const;
export type Group = (typeof GROUPS)[number];

const SETTLED = new Set(['city', 'town', 'village', 'hamlet', 'douar', 'ksar', 'kasbah', 'quarter', 'medina', 'mellah', 'settlement']);
const UNITS = new Set(['commune', 'arrondissement']);
const ANCIENT = new Set(['ancient-place', 'ancient-city', 'former-settlement', 'site', 'archaeological-site']);
/** Areas and lines, not points: one point does not say where they are. Their records are reached through the lists. */
const AREAS = new Set(['region', 'province', 'prefecture', 'cercle', 'caidat', 'country', 'territory', 'desert', 'mountain-range', 'river', 'wadi', 'plain',
  'plateau', 'gulf', 'sea', 'ocean']);

export function groupOf(r: Pick<R, 'cls' | 'kind'>): Group | null {
  if (r.cls === 'monument') return 'm';
  if (r.cls !== 'place' || AREAS.has(r.kind)) return null;
  return SETTLED.has(r.kind) ? 's' : UNITS.has(r.kind) ? 'c' : ANCIENT.has(r.kind) ? 'a' : 'n';
}

/**
 * Which name the map writes first, 0 to 99. The importance of the record decides (from 66, from 33, from 0); inside a
 * step it is how well a place is known: its inhabitants, and the records of the museum that lead to it, each worth
 * 200 inhabitants. So an ancient city with many records and no inhabitants stands beside the large towns.
 */
export function rankOf(r: Pick<R, 'imp' | 'facts' | 'inb'>): number {
  const people = Math.max(0, ...(r.facts ?? []).filter((f) => f.k === 'population').map((f) => Number(f.v) || 0));
  const known = Math.min(32, Math.round(4 * Math.log10(1 + people + 200 * (r.inb?.length ?? 0))));
  return (r.imp === 1 ? 66 : r.imp === 2 ? 33 : 0) + known;
}

/**
 * A point of the atlas: latitude, longitude, the address without its slashes, the label, the group, the importance,
 * the rank of its name, the Arabic name or "", the order of its land in the index (from 0), and 1 when the page of
 * the record carries the standing note on Western Sahara.
 */
export type Point = [number, number, string, string, Group, number, number, string, number, 0 | 1];

const round = (n: number) => Math.round(n * 1e4) / 1e4;

/** The point of a record, or null: no position, a position in doubt, an area, no land, or outside the frame of the maps. */
export function pointOf(r: R, lands: string[]): Point | null {
  const g = groupOf(r);
  const land = lands.indexOf(r.land ?? '');
  if (!g || land < 0 || !r.geo || !r.url || r.flags?.includes('doubtful-position')) return null;
  const [lat, lon] = r.geo;
  if (!inFrame(lat, lon)) return null;
  return [round(lat), round(lon), r.url.replace(/^\/|\/$/g, ''), r.label, g, r.imp ?? 3, rankOf(r),
    r.names?.find((n) => n.lang === 'ar')?.t ?? '', land, r.flags?.includes('western-sahara') ? 1 : 0];
}

/** Some villages of a land in a file of their own. */
export type Part = { file: string; n: number; box: [number, number, number, number] };
/** The kinds of places that wait in the parts of a land whose file is too large for a phone; so do its lesser monuments. */
const SMALL = new Set(['douar', 'village', 'hamlet']);
/** The most bytes of one file of points. A land above it gives its villages and its lesser monuments to parts, by area. */
export const FILE_MOST = 24_000;
const boxOf = (list: Point[]): [number, number, number, number] => {
  const lats = list.map((p) => p[0]), lons = list.map((p) => p[1]);
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
};
/** Halves a list across its longer side until each part is small enough. */
export function partsOf(list: Point[], most = FILE_MOST): Point[][] {
  if (list.length < 2 || Buffer.byteLength(JSON.stringify(list)) <= most) return list.length ? [list] : [];
  const [w, s, e, n] = boxOf(list);
  const by = e - w > n - s ? 1 : 0;
  const sorted = [...list].sort((a, b) => a[by] - b[by] || (a[2] < b[2] ? -1 : 1));
  const half = sorted.length >> 1;
  return [...partsOf(sorted.slice(0, half), most), ...partsOf(sorted.slice(half), most)];
}

/** The entry of one land in the index. `n` counts all its points. `parts`: its villages, when they do not fit in its own file. A land with no point has no box, and the page says in words that it has none. */
export type LandFile = { id: string; label: string; q: string; n: number; box: [number, number, number, number] | null; file: string; parts?: Part[] };

const slugOf = (id: string) => id.slice(id.indexOf('/') + 1);

/**
 * Writes /atlas/index.json, /atlas/top.json (the records of importance 1 and 2, for the first view) and
 * /atlas/rivers.json (the lines of tools/maps/build_rivers.ts, as they are in git), /atlas/land.svg (the still picture
 * of the whole frame) and
 * /atlas/<land>.json for each land (its points; the script of the page loads it when the land is near). A land with very
 * many villages keeps them in /atlas/<land>-villages-<n>.json, by area, and the script asks for those in view from a nearer zoom.
 * Returns counts for the build report.
 */
export function emitAtlas(store: Store, out: Out): { points: number; files: number; largest: number } {
  const lands = store.lands.map((l) => l.id);
  const byLand: Point[][] = lands.map(() => []);
  const villages = new Set<Point>();
  const all = [...(store.byClass.get('place') ?? []), ...(store.byClass.get('monument') ?? [])]
    .sort((a, b) => (a.imp ?? 3) - (b.imp ?? 3) || (a.id < b.id ? -1 : 1));
  for (const r of all) { const p = pointOf(r, lands); if (p) { byLand[p[8]]!.push(p); if (p[5] === 3 && (SMALL.has(r.kind) || r.cls === 'monument')) villages.add(p); } }
  const points = byLand.flat();
  let largest = 0;
  const write = (path: string, list: Point[]) => {
    const body = JSON.stringify(list);
    largest = Math.max(largest, Buffer.byteLength(body));
    out.write(path, body);
  };
  let extra = 0;
  const files: LandFile[] = store.lands.map((l, i) => {
    const list = byLand[i]!;
    const wide = Buffer.byteLength(JSON.stringify(list)) > FILE_MOST;
    const small = (p: Point): boolean => wide && villages.has(p);
    const parts = partsOf(list.filter(small)).map((points, k): Part => {
      const path = `atlas/${slugOf(l.id)}-villages-${k + 1}.json`;
      write(path, points);
      extra++;
      return { file: `/${path}`, n: points.length, box: boxOf(points) };
    });
    write(`atlas/${slugOf(l.id)}.json`, list.filter((p) => !small(p)));
    return { id: slugOf(l.id), label: l.label, q: l.quarter, n: list.length, box: list.length ? boxOf(list) : null, file: `/atlas/${slugOf(l.id)}.json`, ...(parts.length ? { parts } : {}) };
  });
  out.write('atlas/rivers.json', readFileSync(join(ROOT, 'data', '_atlas', 'rivers.json'), 'utf8'));
  out.write(STILL_FILE.slice(1), stillLand(readFileSync(join(ROOT, 'site', 'static', 'map-land.svg'), 'utf8')));
  write('atlas/top.json', points.filter((p) => p[5] <= 2));
  out.write('atlas/index.json', `${JSON.stringify({
    v: 1, frame: [MAP_FRAME.west, MAP_FRAME.south, MAP_FRAME.east, MAP_FRAME.north], points: points.length, top: '/atlas/top.json', rivers: '/atlas/rivers.json', files,
  })}\n`);
  return { points: points.length, files: files.length + extra + 4, largest };
}
