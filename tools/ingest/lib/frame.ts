// The frame of the museum's maps, in degrees, and the one parallel that the tools know of.
//
// The frame holds every place of the fourteen lands, from the Strait in the north to the Oued Eddahab in the south
// and from the ocean to the eastern steppe. It is a frame for drawing and for finding swapped coordinates. It is no
// border, and no tool reads it as one.
export const MAP_FRAME = { west: -17.6, east: -0.6, south: 20.4, north: 36.6 } as const;

/** True when the point lies in the frame of the maps. */
export const inFrame = (lat: number, lon: number): boolean =>
  lat >= MAP_FRAME.south && lat <= MAP_FRAME.north && lon >= MAP_FRAME.west && lon <= MAP_FRAME.east;

/**
 * A position as [latitude, longitude], or the reason why the museum does not keep it. `swapped`: the point lies
 * outside the frame, and the same two numbers in the other order lie inside it: a source wrote longitude first.
 * The tool stops on such a point, because a guess about the order must be made by a person.
 */
export function framed(point: [number, number] | undefined): { geo: [number, number] } | { why: 'none' | 'outside' | 'swapped' } {
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return { why: 'none' };
  const [lat, lon] = point;
  if (inFrame(lat, lon)) return { geo: [lat, lon] };
  return { why: inFrame(lon, lat) ? 'swapped' : 'outside' };
}

/**
 * The northern limit of Western Sahara in degrees of latitude (27°40′ north). A record of a place that the stored
 * sources put south of it carries the flag `western-sahara`, so its page carries the standing note. The flag is a
 * switch for the note and states nothing about the status of the ground. The sourced note itself names the limit
 * with its source (docs/engineering/plan.md, the open items of the writing sets).
 */
export const TERRITORY_NORTH = 27 + 40 / 60;
/** True when a point lies south of the parallel, inside the frame of the maps. */
export const flaggedByPoint = (geo: [number, number]): boolean => geo[0] < TERRITORY_NORTH && inFrame(geo[0], geo[1]);
/** The flag that puts the standing note on the page of a record. */
export const TERRITORY_FLAG = 'western-sahara';

/**
 * A wide unit is not its point. A province can have its point north of the parallel and a commune south of it:
 * Assa-Zag with Mahbes, Tarfaya with Daoura and El Hagounia. So a place that holds a place with the flag takes the
 * flag too, to any depth: the province, and the region above it. The page then carries the standing note and names
 * the part (site/templates/territory.ts). Returns the ids of the records that took the flag here.
 */
export function flagHolders(recs: { id: string; flags?: string[]; rel?: [string, string, unknown?][] }[], flag: string = TERRITORY_FLAG): string[] {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const took: string[] = [];
  for (const r of recs.filter((x) => x.flags?.includes(flag))) {
    const seen = new Set([r.id]);
    let above = [r];
    while (above.length) {
      const next: typeof above = [];
      for (const low of above) for (const [name, to] of low.rel ?? []) {
        const holder = name === 'located_in' ? byId.get(to) : undefined;
        if (!holder || seen.has(holder.id)) continue;
        seen.add(holder.id);
        next.push(holder);
        if (!holder.flags?.includes(flag)) { holder.flags = [...(holder.flags ?? []), flag].sort(); took.push(holder.id); }
      }
      above = next;
    }
  }
  return took.sort();
}
