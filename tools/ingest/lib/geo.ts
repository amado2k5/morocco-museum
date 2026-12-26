// Where a place is: its region and its province or prefecture.
//
// The geometry comes from schema/geo/ (see the README there for sources and licences). Every function that
// computes is pure: it takes the geometry as an argument. `loadDivisions` reads the files once.
//
// Coordinates: the files hold [longitude, latitude] pairs (GeoJSON order). The functions of this module take
// latitude first, then longitude, as the gazetteer and the records do. The order is named at every place where
// the two meet, and tests/geo.test.ts asks two known places in each direction.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

/** The folder of the geometry files in git. */
export const GEO_FOLDER = join(ROOT, 'schema', 'geo');

/** A place farther than this from every province is outside the list for `locate`. */
export const SNAP_LIMIT_KM = 5;
/** Kilometres per degree of latitude (mean radius of the Earth 6371.0088 km). */
const KM_PER_DEGREE = (Math.PI / 180) * 6371.0088;

export type Position = [number, number]; // [longitude, latitude]
export type Ring = Position[]; // closed: the last position repeats the first
export type Polygon = Ring[]; // the outer ring, then the holes

export interface Box {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface Part {
  box: Box;
  rings: Polygon;
}

/** A region: the first level of the administrative list. */
export interface Region {
  id: string;
  name: string;
  nameAr?: string;
}

/** A province or a prefecture: the second level, with its outline. */
export interface Province {
  id: string;
  region: string;
  name: string;
  box: Box;
  parts: Part[];
}

export interface Divisions {
  regions: Region[];
  provinces: Province[];
}

export interface Location {
  /** The key of the region. */
  region: string;
  /** The key of the province or prefecture. */
  province: string;
  /** True when the place is outside every province and was moved to the nearest one. */
  snapped: boolean;
  /** Distance to the province in kilometres: 0 when the place is inside. */
  offsetKm: number;
}

interface Feature {
  properties: Record<string, unknown>;
  geometry: { type: string; coordinates: unknown };
}

interface Collection {
  features: Feature[];
}

// ---------------------------------------------------------------------------------------------------------
// Small geometry functions
// ---------------------------------------------------------------------------------------------------------

export function boxOf(ring: Ring): Box {
  const box: Box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
  for (const [lon, lat] of ring) {
    if (lon < box.west) box.west = lon;
    if (lon > box.east) box.east = lon;
    if (lat < box.south) box.south = lat;
    if (lat > box.north) box.north = lat;
  }
  return box;
}

function joinBoxes(boxes: Box[]): Box {
  return {
    west: Math.min(...boxes.map((b) => b.west)),
    south: Math.min(...boxes.map((b) => b.south)),
    east: Math.max(...boxes.map((b) => b.east)),
    north: Math.max(...boxes.map((b) => b.north)),
  };
}

/** True when the position is in the box made larger by `margin` degrees of latitude on every side. */
export function inBox(lat: number, lon: number, box: Box, margin = 0): boolean {
  const lonMargin = margin === 0 ? 0 : margin / Math.max(0.01, Math.cos((lat * Math.PI) / 180));
  return (
    lat >= box.south - margin && lat <= box.north + margin && lon >= box.west - lonMargin && lon <= box.east + lonMargin
  );
}

/** Ray casting: count the edges of the ring that a ray from the position to the east crosses. */
export function inRing(lat: number, lon: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** True when the position is inside the outer ring and outside every hole. */
export function inPolygon(lat: number, lon: number, polygon: Polygon): boolean {
  if (polygon.length === 0 || !inRing(lat, lon, polygon[0]!)) return false;
  for (let i = 1; i < polygon.length; i++) if (inRing(lat, lon, polygon[i]!)) return false;
  return true;
}

/** The nearest point of a line to a place, measured on a flat plane that touches the Earth at the place. */
export interface Nearest {
  km: number; // distance from the place
  segment: number; // index of the first point of the nearest segment
  along: number; // 0 to 1: position of the nearest point on that segment
}

export function nearestOnLine(lat: number, lon: number, line: Position[]): Nearest {
  const kx = KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
  const ky = KM_PER_DEGREE;
  let best: Nearest = { km: Infinity, segment: 0, along: 0 };
  let ax = (line[0]![0] - lon) * kx;
  let ay = (line[0]![1] - lat) * ky;
  if (line.length === 1) return { km: Math.hypot(ax, ay), segment: 0, along: 0 };
  for (let i = 0; i + 1 < line.length; i++) {
    const bx = (line[i + 1]![0] - lon) * kx;
    const by = (line[i + 1]![1] - lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const length2 = dx * dx + dy * dy;
    const along = length2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / length2));
    const km = Math.hypot(ax + along * dx, ay + along * dy);
    if (km < best.km) best = { km, segment: i, along };
    ax = bx;
    ay = by;
  }
  return best;
}

// ---------------------------------------------------------------------------------------------------------
// Divisions
// ---------------------------------------------------------------------------------------------------------

function polygonsOf(geometry: Feature['geometry']): Polygon[] {
  if (geometry.type === 'Polygon') return [geometry.coordinates as Polygon];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates as Polygon[];
  throw new Error(`a division must be a Polygon or a MultiPolygon, not ${geometry.type}`);
}

function text(properties: Record<string, unknown>, key: string): string {
  const value = properties[key];
  if (typeof value !== 'string' || value === '') throw new Error(`a division has no "${key}"`);
  return value;
}

/** Build the divisions from the two parsed GeoJSON files. */
export function parseDivisions(regions: Collection, provinces: Collection): Divisions {
  const known = new Set<string>();
  const out: Divisions = { regions: [], provinces: [] };
  for (const feature of regions.features) {
    const id = text(feature.properties, 'id');
    known.add(id);
    const nameAr = feature.properties['name_ar'];
    out.regions.push({ id, name: text(feature.properties, 'name'), ...(typeof nameAr === 'string' && nameAr ? { nameAr } : {}) });
  }
  for (const feature of provinces.features) {
    const id = text(feature.properties, 'id');
    const region = text(feature.properties, 'region');
    if (!known.has(region)) throw new Error(`province ${id} names the unknown region ${region}`);
    const parts = polygonsOf(feature.geometry).map((rings) => ({ box: boxOf(rings[0]!), rings }));
    out.provinces.push({ id, region, name: text(feature.properties, 'name'), box: joinBoxes(parts.map((part) => part.box)), parts });
  }
  return out;
}

const loaded = new Map<string, unknown>();

function readOnce<T>(key: string, read: () => T): T {
  if (!loaded.has(key)) loaded.set(key, read());
  return loaded.get(key) as T;
}

function readJson(path: string): Collection {
  return JSON.parse(readFileSync(path, 'utf8')) as Collection;
}

/** Read schema/geo/regions.json and schema/geo/provinces.json. A second call returns the same object. */
export function loadDivisions(folder: string = GEO_FOLDER, provincesFile = 'provinces.json'): Divisions {
  return readOnce(`divisions ${folder} ${provincesFile}`, () =>
    parseDivisions(readJson(join(folder, 'regions.json')), readJson(join(folder, provincesFile))),
  );
}

/**
 * The region and the province of a place, or null when the place is more than 5 km outside every province.
 * A place outside every province but within 5 km of one (a harbour, an island, a point on the shore) gets the
 * nearest province, and `snapped` is true. The function says where a point lies among the outlines of the source
 * and nothing else: it is no statement about a border, and a point near a land border must be checked against
 * what its source states (the places tool does that).
 */
export function locate(lat: number, lon: number, divisions: Divisions = loadDivisions()): Location | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  for (const province of divisions.provinces) {
    if (!inBox(lat, lon, province.box)) continue;
    for (const part of province.parts) {
      if (inBox(lat, lon, part.box) && inPolygon(lat, lon, part.rings)) {
        return { region: province.region, province: province.id, snapped: false, offsetKm: 0 };
      }
    }
  }
  const margin = SNAP_LIMIT_KM / KM_PER_DEGREE;
  let best: { province: Province; km: number } | null = null;
  for (const province of divisions.provinces) {
    if (!inBox(lat, lon, province.box, margin)) continue;
    for (const part of province.parts) {
      if (!inBox(lat, lon, part.box, margin)) continue;
      // The place is outside every province, so the nearest point is on an outer ring.
      const km = nearestOnLine(lat, lon, part.rings[0]!).km;
      if (km <= SNAP_LIMIT_KM && (best === null || km < best.km)) best = { province, km };
    }
  }
  if (best === null) return null;
  return { region: best.province.region, province: best.province.id, snapped: true, offsetKm: Math.round(best.km * 100) / 100 };
}

/**
 * The point of a place among the coordinates that Wikidata states for it (P625). A pair of whole degrees
 * ([30, 30]) is a placeholder, not a position. A point that holds for one part only (the qualifier "applies to
 * part", P518: the source or the mouth of a river) comes after a point of the whole; then a point inside the
 * country comes before one outside.
 */
export function pointOf(values: unknown[], inside: (lat: number, lon: number) => boolean): [number, number] | undefined {
  const all: { p: [number, number]; part: boolean }[] = [];
  for (const x of values) {
    const with_ = !Array.isArray(x) && typeof x === 'object' && x !== null ? x as { v?: unknown; q?: Record<string, unknown> } : undefined;
    const p = with_ ? with_.v : x;
    if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== 'number' || typeof p[1] !== 'number') continue;
    if (Number.isInteger(p[0]) && Number.isInteger(p[1])) continue;
    all.push({ p: [p[0], p[1]], part: Boolean(with_?.q?.P518) });
  }
  const first = (list: typeof all) => (list.find(({ p }) => inside(p[0], p[1])) ?? list[0])?.p;
  return first(all.filter((x) => !x.part)) ?? first(all);
}

/**
 * How far a point is from a province: 0 inside it, else the distance in km to the nearest point of its outer
 * rings. Infinity when the list has no province with this key. It measures how far a point is from the province
 * that a source states for the place.
 */
export function kmToProvince(lat: number, lon: number, province: string, divisions: Divisions = loadDivisions()): number {
  let best = Infinity;
  for (const d of divisions.provinces) {
    if (d.id !== province) continue;
    for (const part of d.parts) {
      if (inBox(lat, lon, part.box) && inPolygon(lat, lon, part.rings)) return 0;
      const km = nearestOnLine(lat, lon, part.rings[0]!).km;
      if (km < best) best = km;
    }
  }
  return best;
}

/** The distance between two points in kilometres, on a sphere. Both points are [latitude, longitude]. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
}
