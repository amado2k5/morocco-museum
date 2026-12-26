// The small locator map of a record: which mark, at which point, and in which words. The drawing itself is one
// static file, site/static/map-land.svg, made by tools/maps/build_locator.py: the land, the high ground and the
// rivers. It holds no boundary line, and this module adds none. The frame stands in tools/ingest/lib/frame.ts; the
// scale stands here and in the tool, and tests/locator.test.ts compares the two.
import { inFrame, MAP_FRAME } from '../../tools/ingest/lib/frame.ts';
import type { R, Store } from './store.ts';

/** The file of the drawing, and the id of its one group. */
export const MAP_FILE = '/map-land.svg';
export const MAP_GROUP = 'land';
/** Units of the drawing for one degree of longitude and of latitude. */
export const MAP_KX = 43.9;
export const MAP_KY = 50;
export const MAP_W = Math.round((MAP_FRAME.east - MAP_FRAME.west) * MAP_KX);
export const MAP_H = Math.round((MAP_FRAME.north - MAP_FRAME.south) * MAP_KY);

/** The place of a point in the drawing: x grows to the east, y grows to the south. */
export const mapXY = (lat: number, lon: number): [number, number] =>
  [Math.round((lon - MAP_FRAME.west) * MAP_KX), Math.round((MAP_FRAME.north - lat) * MAP_KY)];

/** Kinds that are wider than a mark. One point does not say where they are, so the map draws a ring. */
const WIDE = new Set(['region', 'province', 'prefecture', 'cercle', 'caidat', 'country', 'territory', 'mountain-range', 'river', 'wadi', 'desert', 'plain',
  'plateau', 'valley', 'gorge', 'lagoon', 'lake', 'reservoir', 'dune-field', 'forest', 'oasis', 'palm-grove', 'bay', 'gulf', 'sea', 'ocean', 'strait',
  'peninsula', 'island', 'protected-area']);
/** Records of these classes are not at a point. Where a source gives one all the same, the map says "about here". */
const NO_POINT = new Set(['state', 'topic', 'person', 'work', 'group']);

/** How sure the point is. */
export type SpotMark = 'dot' | 'about';
/** Why the mark is not a plain dot. */
export type SpotNote = 'wide' | 'rough' | 'one-point';
/** The epicentre of an earthquake: `x.epicentre` of the event, the index of its source; `geo` is the point. */
export const epicentreSource = (r: Pick<R, 'cls' | 'kind' | 'geo' | 'x' | 'src'>): R['src'][number] | undefined => {
  const s = (r.x?.epicentre as { s?: unknown } | undefined)?.s;
  return r.cls === 'event' && r.geo && typeof s === 'number' ? r.src[s] : undefined;
};

export interface Spot {
  mark: SpotMark;
  at: [number, number];
  /** The province or prefecture, a record of the museum. Absent on the page of the unit itself and of a region. */
  unit?: R;
  /** True when the standing note on the territory is on the page: the words then say whose unit it is. */
  division: boolean;
  notes: SpotNote[];
  /** The name of the source that gives this point as the epicentre of the earthquake. */
  epicentre?: string;
}

export interface PlaceMap {
  spots: { spot: Spot; found?: R; cert?: string }[];
  /** The point that the link to a larger map opens at. */
  lat: number;
  lon: number;
}

const units = new WeakMap<Store, Map<string, R>>();
/** The record of a province or prefecture, by the key that its places carry. */
function unitOf(store: Store, r: R): R | undefined {
  let map = units.get(store);
  if (!map) {
    map = new Map();
    for (const p of store.byClass.get('place') ?? []) {
      if ((p.kind === 'province' || p.kind === 'prefecture') && typeof p.x?.prov === 'string') map.set(p.x.prov, p);
    }
    units.set(store, map);
  }
  const key = typeof r.x?.prov === 'string' ? r.x.prov : undefined;
  const unit = key ? map.get(key) : undefined;
  return unit && unit !== r ? unit : undefined;
}

/** What the map can say about the position of one record, or null when there is nothing to draw. */
export function spotOf(store: Store, r: R): Spot | null {
  if (!r.geo || r.flags?.includes('doubtful-position')) return null;
  const [lat, lon] = r.geo;
  if (!inFrame(lat, lon)) return null;
  const at = mapXY(lat, lon);
  const division = Boolean(r.flags?.includes('western-sahara'));
  if (NO_POINT.has(r.cls)) return { mark: 'about', at, division, notes: ['one-point'] };
  const quake = epicentreSource(r);
  if (quake) return { mark: 'dot', at, unit: unitOf(store, r), division, notes: [], epicentre: store.byId.get(quake.id)?.label ?? quake.id };
  const notes: SpotNote[] = [];
  if (WIDE.has(r.kind)) notes.push('wide');
  if (r.flags?.includes('rough-position')) notes.push('rough');
  return { mark: notes.length ? 'about' : 'dot', at, unit: unitOf(store, r), division, notes };
}

/**
 * The locator map of a record, or null. An object shows where it was found, not the museum that keeps it: its
 * findspots come first, and its own position only when no findspot has a point. A doubt of the source about the
 * findspot makes the dot a ring.
 */
export function placeMapOf(store: Store, r: R): PlaceMap | null {
  if (r.cls === 'object') {
    const spots: PlaceMap['spots'] = [];
    let first: [number, number] | undefined;
    for (const e of r.rel ?? []) {
      if (e[0] !== 'found_at') continue;
      const x = store.byId.get(e[1]);
      const spot = x && spotOf(store, x);
      if (!x || !spot) continue;
      const cert = typeof e[2]?.cert === 'string' ? e[2].cert : undefined;
      spots.push({ spot: cert && spot.mark === 'dot' ? { ...spot, mark: 'about' } : spot, found: x, cert });
      first ??= x.geo as [number, number];
    }
    if (first) return { spots, lat: first[0], lon: first[1] };
  }
  const spot = spotOf(store, r);
  return spot && r.geo ? { spots: [{ spot }], lat: r.geo[0], lon: r.geo[1] } : null;
}
