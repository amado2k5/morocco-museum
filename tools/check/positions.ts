// Positions (target T9). A point of a record must lie where the place lies:
//
//   1. A position is a latitude and a longitude, in that order. A point that lies outside the frame of the maps
//      while the same two numbers in the other order lie inside it was written longitude first.
//   2. A place, a monument or an event lies inside the frame of the maps, or the record says with the flag
//      `off-map` that it lies outside it (Córdoba, Timbuktu, Cairo). A museum that keeps an object may stand anywhere.
//   3. Records that have nothing to do with each other do not share one identical point. Many villages on one
//      point are the centre of their province, written on each of them by a tool. Three or more records on one
//      point must be tied to each other (one lies in the other, or is part of it); so must two settlements.
//      The unit that holds the others does not tie them: four villages that each lie in a province are not tied
//      to each other because the province stands on the same point. That is the very case of the rule.
//
// The frame is a frame for drawing (tools/ingest/lib/frame.ts). It is no border.
import { inFrame } from '../ingest/lib/frame.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import type { Check, Problem } from './lib.ts';

type Spot = Pick<Rec, 'id' | 'kind' | 'geo' | 'flags' | 'rel'>;
/** Classes whose records lie on the ground that the maps of the museum draw. */
const ON_THE_MAP = new Set(['place', 'monument', 'event']);
/** The flag of a record that lies outside the frame of the maps. */
export const OFF_MAP = 'off-map';
/** One place lies in the other, or is a part of it. */
const TIES = new Set(['located_in', 'part_of', 'capital_of', 'seat_at']);
/** Kinds of a place where people live, and the parts of a city. Two of them are never at one identical point. */
const SETTLEMENTS = new Set(['city', 'town', 'commune', 'arrondissement', 'village', 'douar', 'hamlet', 'ksar', 'settlement', 'ancient-city', 'former-settlement']);

const classOf = (id: string) => id.slice(0, id.indexOf('/'));
/** About 11 metres: two sources that copy one point round it in different ways. */
const key = (geo: [number, number]) => `${geo[0].toFixed(4)},${geo[1].toFixed(4)}`;

/** The problems of the positions of a set of records, each with the id of the record. */
export function positionProblems(recs: Spot[]): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  const at = new Map<string, Spot[]>();
  for (const r of recs) {
    if (!r.geo) continue;
    const [lat, lon] = r.geo;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      out.push({ id: r.id, message: `the position ${JSON.stringify(r.geo)} is not a latitude and a longitude` });
      continue;
    }
    const outside = !inFrame(lat, lon), off = r.flags?.includes(OFF_MAP) ?? false;
    if (outside && !off && inFrame(lon, lat)) {
      out.push({ id: r.id, message: `the position ${lat}, ${lon} has latitude and longitude in the wrong order: the other order lies in the frame of the maps` });
      continue;
    }
    if (!ON_THE_MAP.has(classOf(r.id))) continue;
    if (outside && !off) out.push({ id: r.id, message: `the position ${lat}, ${lon} lies outside the frame of the maps, and the record has no flag "${OFF_MAP}"` });
    if (!outside && off) out.push({ id: r.id, message: `the record has the flag "${OFF_MAP}", and its position ${lat}, ${lon} lies inside the frame of the maps` });
    const list = at.get(key(r.geo));
    if (list) list.push(r); else at.set(key(r.geo), [r]);
  }
  for (const [point, list] of at) {
    if (list.length < 2) continue;
    // A record of the point that two or more others of the point lie in holds them. It stands at its own centre,
    // and it ties nothing: the others are looked at without it.
    const here = new Set(list.map((r) => r.id));
    const held = new Map<string, number>();
    for (const r of list) for (const e of r.rel ?? []) if (TIES.has(e[0]) && here.has(e[1]) && e[1] !== r.id) held.set(e[1], (held.get(e[1]) ?? 0) + 1);
    const holders = new Set([...held].filter(([, n]) => n > 1).map(([id]) => id));
    const rest = list.filter((r) => !holders.has(r.id));
    // The other records of the point that are tied to each other, as groups.
    const group = new Map(rest.map((r) => [r.id, r.id]));
    const find = (id: string): string => { let x = id; while (group.get(x) !== x) x = group.get(x)!; return x; };
    for (const r of rest) for (const e of r.rel ?? []) if (TIES.has(e[0]) && group.has(e[1])) group.set(find(r.id), find(e[1]));
    const roots = new Set(rest.map((r) => find(r.id)));
    if (roots.size < 2) continue;
    const settlements = rest.filter((r) => SETTLEMENTS.has(r.kind ?? ''));
    const apart = new Set(settlements.map((r) => find(r.id))).size > 1;
    if (rest.length < 3 && !apart) continue;
    const ids = rest.map((r) => r.id).sort();
    const holder = [...holders].sort()[0];
    out.push({ id: ids[0]!, message: `${rest.length} records share the point ${point} and are not tied to each other${holder ? ` (the point is also that of ${holder}, which holds them: a tool may have written its centre on each)` : ''}: ${ids.slice(0, 6).join(', ')}${ids.length > 6 ? ', …' : ''}` });
  }
  return out;
}

export const positionsCheck: Check = {
  name: 'positions',
  about: 'every position lies in the frame of the maps, in the right order, and unrelated records share no point (T9)',
  run(): Problem[] {
    const recs = [...allRecords()] as Spot[];
    return positionProblems(recs).map((p) => ({ file: `data/${classOf(p.id)}`, message: `${p.id}: ${p.message}` }));
  },
};
