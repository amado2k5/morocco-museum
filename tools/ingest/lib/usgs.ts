// The facts of an earthquake, from its file in the catalogue of the USGS (work order 06, rule 15).
import type { Fact, Rec, Src } from './types.ts';

export interface QuakeFile { geometry?: { coordinates?: number[] }; properties?: { mag?: number; magType?: string; time?: number; url?: string } }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const known = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** What the file says: the point, the strength with its scale, the depth and the moment in universal time. A file without one of them stops the tool. */
export function quakeOf(file: QuakeFile, name: string): { geo: [number, number]; facts: Omit<Fact, 's'>[]; url: string; day: string } {
  const [lon, lat, depth] = file.geometry?.coordinates ?? [];
  const { mag, magType, time, url } = file.properties ?? {};
  if (!known(lon) || !known(lat) || !known(depth) || !known(mag) || !magType || !known(time) || !url) throw new Error(`${name}: the file has no point, depth, strength, scale, time or address`);
  const at = new Date(time);
  const two = (n: number) => String(n).padStart(2, '0');
  // The day of Morocco's own clock is not in the file, so the page says which clock the time is of.
  const moment = `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}, ${two(at.getUTCHours())}:${two(at.getUTCMinutes())} universal time`;
  return {
    geo: [lat, lon], url, day: at.toISOString().slice(0, 10),
    facts: [{ k: 'strength', v: `${mag} on the moment magnitude scale (${magType[0]!.toUpperCase()}${magType.slice(1)})` }, { k: 'depth', v: depth, u: 'km' }, { k: 'time', v: moment }],
  };
}

/** The record with the epicentre, the facts and the source of the catalogue. The page draws the point as the epicentre (`x.epicentre`). */
export function withQuake(rec: Rec, file: QuakeFile, source: string): Rec {
  const quake = quakeOf(file, source);
  const day = rec.start && [rec.start.y, rec.start.m, rec.start.d].map((n, i) => String(n ?? 0).padStart(i ? 2 : 4, '0')).join('-');
  if (day !== quake.day) throw new Error(`${rec.id}: the record says ${day}, and the file of ${source} says ${quake.day}`);
  const s = rec.src.length;
  // The record has two sources now, so its day says whose it is: the first one's.
  const own = (d: Rec['start']) => (d && d.s === undefined ? { ...d, s: 0 } : d);
  const src: Src = { id: source, url: quake.url };
  return { ...rec, start: own(rec.start), ...(rec.end ? { end: own(rec.end) } : {}), geo: quake.geo, facts: [...(rec.facts ?? []), ...quake.facts.map((f) => ({ ...f, s }))], x: { ...rec.x, epicentre: { s } }, src: [...rec.src, src] };
}
