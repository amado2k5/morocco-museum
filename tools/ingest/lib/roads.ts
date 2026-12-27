// The rules of the roads (work order 14): the segments of Itiner-e as rows of one Roman route, and the routes of al-Thurayya as
// lines on the pages of the places. No file is read here, so a test can try each rule on its own.
import { sameName } from './census.ts';
import { distanceKm } from './geo.ts';
import type { End, Rec, Src, Stop, Stretch } from './types.ts';

/** The meridian of the frame of the Roman net: a segment that reaches it or lies east of it is left out and counted (rule 7). */
export const EAST = -1.95;
/** A listed place names an end of a segment when it lies this near to it, in kilometres (rule 3). */
export const NEAR_KM = 2;
/** A place of al-Thurayya joins a record nearer than this, when the Arabic name fits too (rule 10). */
export const JOIN_KM = 10;

export interface Segment {
  geometry: { type: string; coordinates: [number, number][] };
  properties: {
    properties: { _id: number; name: string; type: string; lowerDate: number; upperDate: number; segmentCertainty: string; itinerary: string | null; bibliography: string | null; _lengthInKm: number };
    pleiadesPlaces?: { id: number; geometry?: { coordinates: unknown }; properties: { name: string; reprPoint?: [number, number] } }[];
  };
}
export type Why = 'a sea lane' | 'east of 1.95° west' | 'across 1.95° west' | 'the rest of a stretch that crosses 1.95° west';
/** Why a segment is no part of the Roman route, or undefined. */
export function whyOut(f: Segment): Why | undefined {
  const p = f.properties.properties;
  if (f.geometry.type !== 'LineString') throw new Error(`segment ${p._id} is a ${f.geometry.type}: no rule reads it`);
  if (/^sea lane$/i.test(p.type)) return 'a sea lane';
  if (!/^(?:main|secondary) road$/i.test(p.type)) throw new Error(`segment ${p._id} is of the type "${p.type}": no rule says if it is a road`);
  const x = f.geometry.coordinates.map((c) => c[0]);
  return Math.max(...x) < EAST ? undefined : Math.min(...x) >= EAST ? 'east of 1.95° west' : 'across 1.95° west';
}

const keyOf = (f: Segment): string => endsOf(f.properties.properties.name).sort().join('|');
/** The segments of the route, and the reason for each that is left out. A stretch is whole or it is out: a part of one would pass for the whole. */
export function sortOut(list: Segment[]): { used: Segment[]; out: { f: Segment; why: Why }[] } {
  const why = new Map(list.map((f) => [f, whyOut(f)])), cut = new Set(list.filter((f) => why.get(f) && why.get(f) !== 'a sea lane').map(keyOf));
  const reason = (f: Segment): Why | undefined => why.get(f) ?? (cut.has(keyOf(f)) ? 'the rest of a stretch that crosses 1.95° west' : undefined);
  return { used: list.filter((f) => !reason(f)), out: list.flatMap((f) => { const w = reason(f); return w ? [{ f, why: w }] : []; }) };
}

const endsOf = (name: string): [string, string] => {
  const two = name.split('-').map((s) => s.trim());
  if (two.length !== 2 || !two[0] || !two[1]) throw new Error(`the segment "${name}" does not name two ends`);
  return two as [string, string];
};
const point = ([lon, lat]: [number, number]): [number, number] => [Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4];
const same = (a: [number, number], b: [number, number]): boolean => distanceKm([a[1], a[0]], [b[1], b[0]]) < 0.02;

/** True when the segments follow one another from one end to the other, with no fork and none drawn twice. */
export function isChain(lines: [number, number][][]): boolean {
  const left = [...lines], first = left.shift();
  if (!first) return false;
  let a = first[0]!, b = first.at(-1)!;
  while (left.length) {
    const i = left.findIndex((l) => [l[0]!, l.at(-1)!].some((p) => same(p, a) || same(p, b)));
    if (i < 0) return false;
    const [l] = left.splice(i, 1), p = l![0]!, q = l!.at(-1)!;
    if ((same(p, a) && same(q, b)) || (same(p, b) && same(q, a))) return false;
    if (same(p, b)) b = q; else if (same(q, b)) b = p; else if (same(p, a)) a = q; else a = p;
  }
  // A line that comes back to a point where it has been has a fork there: each point where segments meet is met twice at most.
  const ends = lines.flatMap((l) => [l[0]!, l.at(-1)!]);
  return ends.every((p) => ends.filter((q) => same(p, q)).length <= 2);
}

/** "Conjectured", or each word with its length when the segments of a row differ. */
function certainty(list: Segment[]): string {
  const by = new Map<string, number>();
  for (const f of list) { const p = f.properties.properties; by.set(p.segmentCertainty, (by.get(p.segmentCertainty) ?? 0) + p._lengthInKm); }
  return by.size === 1 ? [...by.keys()][0]! : [...by].map(([w, n]) => `${w} (${Math.round(n * 10) / 10} km)`).join(', ');
}

/** The names that Pleiades gives a place: "Zilil/Zilis" has two, and the question mark of "Ad Mercuri?" is no part of the name. */
const namesOf = (name: string): string[] => name.split('/').map((s) => s.replace(/\?/g, '').trim());
export type Near = { name: string; pleiades: string; at: string; km: number; point: [number, number] };
/**
 * The listed place that bears the name of an end and lies within 2 km of the end of a segment that has the name. The name of an end means
 * one place in the whole data set, so one such segment is enough. The places that lie as near and have another name come back beside it.
 */
export function placesOfEnds(list: Segment[]): { joined: Map<string, Near>; other: Near[] } {
  const joined = new Map<string, Near>(), other = new Map<string, Near>();
  for (const f of list) {
    const c = f.geometry.coordinates, names = endsOf(f.properties.properties.name);
    for (const q of f.properties.pleiadesPlaces ?? []) {
      const g = q.geometry?.coordinates, at = Array.isArray(g) && typeof g[0] === 'number' ? (g as [number, number]) : q.properties.reprPoint;
      if (!at) continue;
      const km = Math.min(...[c[0]!, c.at(-1)!].map((e) => distanceKm([e[1], e[0]], [at[1], at[0]])));
      if (km > NEAR_KM) continue;
      const name = names.find((n) => namesOf(q.properties.name).includes(n));
      const into = name ? joined : other, key = name ?? q.properties.name, old = into.get(key);
      if (old && name && old.pleiades !== String(q.id)) throw new Error(`"${name}" is two places of Pleiades: ${old.pleiades} and ${q.id}`);
      if (!old || km < old.km) into.set(key, { name: q.properties.name, pleiades: String(q.id), at: f.properties.properties.name, km, point: [at[1], at[0]] });
    }
  }
  return { joined, other: [...other.values()] };
}

export type Row = { stretch: Stretch; src: Src; segments: number[] };
/**
 * The rows of the Roman route: the segments with the same two ends, in either order, are one, and a line that the source has two times counts
 * once. The length is one number when the segments form a chain, and else one for each segment. A date of 0 says nothing, so another one
 * stops the tool: nobody has read it. `short` names an end that the line does not come near to: the source gives a piece of way that two
 * roads share to one of them only. An end whose place is not sure ("Ad Mercuri?") or not known is never called short.
 */
export function romanRows(list: Segment[], places: Map<string, Near>, recordOf: (end: string) => string | undefined, source: Omit<Src, 'loc'>): Row[] {
  const groups = new Map<string, Segment[]>();
  for (const f of [...list].sort((a, b) => a.properties.properties._id - b.properties.properties._id)) {
    const p = f.properties.properties;
    if (p.lowerDate || p.upperDate) throw new Error(`segment ${p._id} has a date (${p.lowerDate}, ${p.upperDate}): no rule says how to show it`);
    const key = keyOf(f);
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return [...groups.values()].map((g, s) => {
    const first = g[0]!.properties.properties, [a, b] = endsOf(first.name);
    const end = (t: string): End => { const id = recordOf(t); return id ? { t, id } : { t }; };
    const once = [...new Map(g.map((f) => [JSON.stringify(f.geometry.coordinates), f])).values()];
    const lines = once.map((f) => f.geometry.coordinates), km = once.map((f) => f.properties.properties._lengthInKm);
    const short = [a, b].filter((t) => { const p = places.get(t); return p && !p.name.includes('?') && lines.every((l) => l.every(([lon, lat]) => distanceKm([lat, lon], p.point) > NEAR_KM)); });
    const unsure = [a, b].filter((t) => places.get(t)?.name.includes('?'));
    const said = (k: 'itinerary' | 'bibliography'): string => [...new Set(g.map((f) => f.properties.properties[k]?.trim()).filter(Boolean))].join('; ');
    const segments = g.map((f) => f.properties.properties._id), itinerary = said('itinerary'), books = said('bibliography');
    return {
      stretch: { from: end(a), to: end(b), km: (isChain(lines) ? [km.reduce((x, y) => x + y, 0)] : km).map((x) => Math.round(x * 10) / 10), cert: certainty(once), ...(short.length ? { short } : {}), s, line: lines.map((l) => l.map(point)) },
      src: { ...source, loc: `${segments.length === 1 ? 'segment' : 'segments'} ${segments.join(', ')}`, note: [itinerary && `Itinerary: ${itinerary}.`, books ? `Bibliography: ${books}.` : 'The segment has no bibliography.', ...unsure.map((t) => `Pleiades marks the place of ${t} as not sure.`)].filter(Boolean).join(' ') },
      segments,
    };
  });
}

/** A place of al-Thurayya, by its key. */
export type Town = { key: string; en: string; ar: string[]; geo: [number, number] };
export type Way = { from: string; to: string; id: string };
export const isBend = (key: string): boolean => key.startsWith('ROUTPOINT');
/** The record that a place of the gazetteer is: an Arabic name that fits, and less than 10 km. Both must hold. The nearest one counts. */
export function joinTown(t: Town, records: Pick<Rec, 'id' | 'names' | 'geo'>[]): { id: string; km: number } | undefined {
  let best: { id: string; km: number } | undefined;
  for (const r of records) {
    if (!r.geo) continue;
    const km = distanceKm(t.geo, r.geo as [number, number]);
    if (km >= JOIN_KM || (best && best.km <= km)) continue;
    if ((r.names ?? []).some((n) => n.lang === 'ar' && t.ar.some((a) => strictArabic(a) === strictArabic(n.t) && sameName(a, n.t)))) best = { id: r.id, km };
  }
  return best;
}
/** The consonants of an Arabic name: the article, the vowel letters, the hamza and the last ة are left out, and ط is written as ت (طنجة and تنجة are one). */
function strictArabic(s: string): string {
  return s.normalize('NFC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').trim().replace(/^ال/, '').replace(/[ةه]$/, '').replace(/[اأإآٱويىئؤء\s]/g, '').replace(/ط/g, 'ت');
}

/** The places that the gazetteer joins to one: its routes, and through a bend or a fork on to the next named places. A bend is never a stop. */
export function joinedBy(start: string, ways: Way[]): { to: string; ids: string[] }[] {
  const out = new Map<string, string[]>(), seen = new Set([start]), queue: [string, string[]][] = [[start, []]];
  while (queue.length) {
    const [at, ids] = queue.shift()!;
    for (const w of ways) {
      const to = w.from === at ? w.to : w.to === at ? w.from : undefined;
      if (!to || seen.has(to)) continue;
      seen.add(to);
      if (isBend(to)) queue.push([to, [...ids, w.id]]); else out.set(to, [...ids, w.id]);
    }
  }
  return [...out].map(([to, ids]) => ({ to, ids })).sort((a, b) => (a.to < b.to ? -1 : 1));
}

/** A row of schema/routes.json: a road that a reader took from the pages of a book, opened as pictures. */
export type HandRoute = { id: string; kind: string; label: string; desc: string; chapter?: string; stops: { id?: string; t?: string }[]; stretches: { source: string; loc: string }[]; by: string; on: string };
/** What is wrong with the hand-made rows. A stretch without a source is never written, and a page needs two stops with records (rules 1 and 17). */
export function handProblems(rows: HandRoute[]): string[] {
  return rows.flatMap((r, n) => [
    ...(rows.findIndex((x) => x.id === r.id) === n ? [] : [`${r.id}: two rows have this id`]),
    ...(r.by && r.on ? [] : [`${r.id}: no reader and no day`]),
    ...(r.stretches.length === r.stops.length - 1 ? [] : [`${r.id}: ${r.stops.length} stops need ${r.stops.length - 1} stretches`]),
    ...r.stretches.flatMap((x, i) => (x.source && x.loc ? [] : [`${r.id}: stretch ${i + 1} names no source and page`])),
    ...r.stops.flatMap((x, i) => (x.id || x.t ? [] : [`${r.id}: stop ${i + 1} has no record and no name`])),
    ...(r.stops.filter((x) => x.id).length >= 2 ? [] : [`${r.id}: fewer than two stops with a record`]),
  ]);
}
/** The record of a hand-made row. Each stop after the first cites the page that leads to it. */
export function handRecord(r: HandRoute, prov: Rec['prov']): Rec {
  const src: Src[] = [];
  const cite = (id: string, loc: string): number => { const i = src.findIndex((x) => x.id === id && x.loc === loc); return i >= 0 ? i : src.push({ id, loc }) - 1; };
  const at = r.stretches.map((x) => cite(x.source, x.loc));
  const stops: Stop[] = r.stops.map((x, i) => ({ ...(x.id ? { id: x.id } : { t: x.t! }), s: at[Math.max(0, i - 1)]! }));
  return {
    id: r.id, kind: r.kind, label: r.label, desc: r.desc, stops,
    rel: [...(r.chapter ? [['in_period', r.chapter, { s: 0, by: 'text' }] as [string, string, Record<string, unknown>]] : []), ...stops.flatMap((x) => (x.id ? [['passes', x.id, { s: x.s }] as [string, string, Record<string, unknown>]] : []))],
    src, prov, imp: 2,
  } as Rec;
}
