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
//   4. The units of the census, and the places below them (the fresh review of Set 4). The seat of
//      each unit (OpenStreetMap), and the points of an entity that has several, are in schema/unit-points.json:
//      - of several points of an entity the one nearest to the seat is taken;
//      - a commune lies within SEAT_NEAR_KM of its seat, and not nearer to the seat of another commune;
//      - a region, a province or a prefecture stands at its seat; without a known seat, within WIDE_NEAR_KM of a commune;
//      - a place that is no unit lies within PROVINCE_NEAR_KM of a commune of its province, and is not a second record
//        of a unit: within SAME_PLACE_KM, with the names of the unit, or anywhere in the province with the words of its label;
//      - a commune that holds such a place lies within HOLDER_NEAR_KM of it;
//      - such a place does not show the Arabic name of a unit with another label, unless schema/record-fixes.json (arabic) keeps it.
//
// The frame is a frame for drawing (tools/ingest/lib/frame.ts). It is no border.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { km, SEAT_NEAR_KM } from '../ingest/lib/census.ts';
import { fixesFile } from '../ingest/lib/fixes.ts';
import { inFrame } from '../ingest/lib/frame.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { arabicOfAnother, HOLDER_NEAR_KM, isOwnThing, nearestKm, PROVINCE_NEAR_KM, sameUnit, sameWords, WIDE_NEAR_KM, type NamedPoint, type Point } from '../ingest/lib/unit-rules.ts';
import { isDouar } from './places-complete.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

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

type Placed = Pick<Rec, 'id' | 'kind' | 'label' | 'names' | 'geo' | 'rel' | 'ext' | 'x'>;
const WIDE = new Set(['region', 'province', 'prefecture']);
/** Two points that a source and its copy round in different ways are one point. */
const SLACK_KM = 0.05;
/** The seat of a unit, and the points of its entity when it has several, by the code of the census. */
export type UnitPoints = Record<string, { seat?: Point; points?: Point[] }>;
const unitPoints = (): UnitPoints => (JSON.parse(readFileSync(resolve(ROOT, 'schema', 'unit-points.json'), 'utf8')) as { units: UnitPoints }).units;
/** The problems of the positions of the units of the census, and of the places that are no unit. */
export function unitPositionProblems(recs: Placed[], known: UnitPoints, kept: Map<string, string> = new Map(fixesFile().arabic.map((r) => [r[0]!, r[2]!]))): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  const say = (id: string, message: string) => out.push({ id, message });
  const places = recs.filter((r) => r.id.startsWith('place/'));
  // A douar has a code of the census too, and is no unit: it is a line of the second list, often with the name of its commune.
  const units = places.filter((r) => r.ext?.hcp !== undefined && !isDouar(r));
  const communes = units.filter((r) => r.x?.commune !== undefined);
  const seatOf = (r: Placed) => known[String(r.ext?.hcp)]?.seat;
  // One province (Al Haouz) and twelve arrondissements have no seat in the source; every commune has one.
  for (const r of communes) if (!seatOf(r)) say(r.id, 'schema/unit-points.json has no seat for the commune; run tools/ingest/places.ts again');
  const seats = communes.flatMap((r) => { const seat = seatOf(r); return seat ? [{ id: r.id, seat }] : []; });
  const isCommune = new Set(communes);
  for (const r of units) {
    const seat = seatOf(r);
    if (!r.geo) continue;
    if (WIDE.has(r.kind) && !seat) {
      const holder = (c: Placed) => c.rel?.find((e) => e[0] === 'located_in')?.[1];
      const provinces = new Set(units.filter((p) => holder(p) === r.id).map((p) => p.id));
      const near = nearestKm(r.geo, communes.filter((c) => c.geo && (holder(c) === r.id || provinces.has(holder(c) ?? ''))).map((c) => c.geo!));
      if (near > WIDE_NEAR_KM) say(r.id, `the point of the ${r.kind} lies ${Number.isFinite(near) ? `${Math.round(near)} km` : 'far'} from the nearest of its communes; more than ${WIDE_NEAR_KM} km is the point of something else`);
    }
    if (!seat) continue;
    const own = km(r.geo, seat);
    if (own <= SLACK_KM) continue;
    if (WIDE.has(r.kind)) { say(r.id, `the ${r.kind} stands ${own.toFixed(1)} km from its seat; a wide unit stands at its seat when one is known`); continue; }
    const better = (known[String(r.ext?.hcp)]?.points ?? []).filter((p) => km(p, seat) < own - SLACK_KM).sort((a, b) => km(a, seat) - km(b, seat))[0];
    if (better && r.kind !== 'arrondissement') say(r.id, `the point lies ${own.toFixed(1)} km from the seat of the unit, and its source has another point, ${better.join(', ')}, that lies ${km(better, seat).toFixed(1)} km from it`);
    if (isCommune.has(r)) {
      if (own > SEAT_NEAR_KM) say(r.id, `the point lies ${own.toFixed(1)} km from the seat of the commune; more than ${SEAT_NEAR_KM} km is another place`);
      const other = seats.filter((s) => s.id !== r.id && km(r.geo!, s.seat) < own - SLACK_KM)[0];
      if (other) say(r.id, `the point lies nearer to the seat of ${other.id} (${km(r.geo, other.seat).toFixed(1)} km) than to its own (${own.toFixed(1)} km)`);
    }
  }
  const named: NamedPoint[] = units.filter((r) => r.geo && !WIDE.has(r.kind)).map((r) => ({ id: r.id, geo: r.geo!, names: [r.label, ...(r.names ?? []).filter((n) => n.type !== 'variant').flatMap((n) => (n.tr ? [n.t, n.tr] : [n.t]))] }));
  const small = units.filter((r) => !WIDE.has(r.kind));
  const labelled = small.map((r) => ({ id: r.id, prov: r.x?.prov, labels: [r.label, ...(r.names ?? []).filter((n) => n.type === 'official').map((n) => n.t)] }));
  const arabic = small.flatMap((r) => { const ar = r.names?.find((n) => n.lang === 'ar')?.t; return ar ? [{ id: r.id, label: r.label, ar }] : []; });
  const byId = new Map(communes.map((r) => [r.id, r]));
  for (const r of places) {
    if ((r.ext?.hcp !== undefined && !isDouar(r)) || typeof r.x?.prov !== 'string') continue;
    const own = isOwnThing(r.kind) || isDouar(r);
    const twins = own ? [] : sameWords(r.label, labelled.filter((u) => u.prov === r.x!.prov));
    if (twins.length === 1) say(r.id, `the label "${r.label}" has the words of ${twins[0]!.id}, a unit of the same province: one place has two records`);
    if (!isDouar(r)) for (const n of r.names ?? []) {
      const other = n.lang === 'ar' && kept.get(r.ext?.wikidata ?? '') !== n.t ? arabicOfAnother(n.t, r.label, arabic) : undefined;
      if (other) say(r.id, `the Arabic name ${n.t} is the name of ${other.id}, a unit with another label`);
    }
    if (!r.geo) continue;
    const up = byId.get(r.rel?.find((e) => e[0] === 'located_in')?.[1] ?? '');
    if (up?.geo && km(up.geo, r.geo) > HOLDER_NEAR_KM) say(r.id, `the place lies ${Math.round(km(up.geo, r.geo))} km from ${up.id}, which is said to hold it; more than ${HOLDER_NEAR_KM} km, and the province holds it`);
    const same = own ? undefined : sameUnit([r.label, r.names?.find((n) => n.lang === 'ar')?.t].filter((n): n is string => !!n), r.geo, named);
    if (same) say(r.id, `the place lies ${km(r.geo, same.geo).toFixed(1)} km from ${same.id} and has its name: one place has two records`);
    const near = nearestKm(r.geo, communes.filter((c) => c.geo && c.x?.prov === r.x!.prov).map((c) => c.geo!));
    if (Number.isFinite(near) && near > PROVINCE_NEAR_KM) say(r.id, `the point lies ${Math.round(near)} km from the nearest commune of the province that the record names; more than ${PROVINCE_NEAR_KM} km is the point, or the province, of another place`);
  }
  return out;
}

export const positionsCheck: Check = {
  name: 'positions',
  about: 'every position lies in the frame of the maps, in the right order, unrelated records share no point, a unit lies at its seat or near it, and no place has two records (T9)',
  run(): Problem[] {
    const recs = [...allRecords()];
    return [...positionProblems(recs), ...unitPositionProblems(recs, unitPoints())].map((p) => ({ file: `data/${classOf(p.id)}`, message: `${p.id}: ${p.message}` }));
  },
};
