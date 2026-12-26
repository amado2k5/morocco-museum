// The neighbours of a place: the six nearest places of its own rank or of a higher one, by the distance on the globe
// between the two positions. The build computes them; no record holds them. A region, a province and a prefecture are wide:
// one point does not say what borders them, and no source of the museum lists the borders, so they have no neighbours
// here, and they are not the neighbour of a town.
import type { R, Store } from './store.ts';

const EARTH_KM = 6371;
export const NEIGHBOURS = 6;
const RANK: Record<string, number> = { region: 0, province: 1, prefecture: 1, city: 2, town: 3, commune: 4 };
const OTHER = 5;
export const rankOf = (r: Pick<R, 'kind'>): number => RANK[r.kind] ?? OTHER;
/** True for a unit that one point cannot stand for. */
export const isWide = (r: Pick<R, 'kind'>): boolean => rankOf(r) < 2;

/** The distance between two positions as the crow flies, in kilometres. */
export function km(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

const known = new WeakMap<Store, R[]>();
/** The nearest places of a place, the nearest first; two at one distance stand in the order of their ids. */
export function neighboursOf(store: Store, r: R, most = NEIGHBOURS): { r: R; km: number }[] {
  if (r.cls !== 'place' || !r.geo || isWide(r) || r.flags?.includes('doubtful-position')) return [];
  let all = known.get(store);
  if (!all) known.set(store, all = (store.byClass.get('place') ?? []).filter((x) => x.geo && !x.below && !isWide(x) && !x.flags?.includes('doubtful-position')));
  const at = r.geo as [number, number];
  const rank = rankOf(r);
  // One degree of latitude is 111 km: a place farther than the sixth so far, by latitude alone, cannot be nearer.
  const best: { r: R; km: number }[] = [];
  const before = (a: { r: R; km: number }, b: { r: R; km: number }) => a.km - b.km || (a.r.id < b.r.id ? -1 : 1);
  for (const x of all) {
    if (x === r || rankOf(x) > rank) continue;
    const last = best.length === most ? best[most - 1]!.km : Infinity;
    if (Math.abs(x.geo![0] - at[0]) * 111 > last + 1) continue;
    const d = { r: x, km: km(at, x.geo as [number, number]) };
    if (best.length === most && before(d, best[most - 1]!) > 0) continue;
    best.push(d);
    best.sort(before);
    if (best.length > most) best.pop();
  }
  return best;
}
