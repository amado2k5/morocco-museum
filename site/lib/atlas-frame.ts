// The shape of the atlas: the frame of the maps (tools/ingest/lib/frame.ts, decision D53) in Web Mercator, the
// projection of the map that moves. The box of the map takes its shape from here, and so does the still picture that
// stands in the same box without scripts. No number of the shape is written by hand.
import { MAP_FRAME } from '../../tools/ingest/lib/frame.ts';
import { MAP_GROUP, MAP_KX, MAP_KY, MAP_W } from './locator.ts';

type Frame = { west: number; south: number; east: number; north: number };

const rad = (degrees: number): number => (degrees * Math.PI) / 180;
/** The height of a latitude on the Mercator map, in the unit in which one radian of longitude is 1. */
export const mercator = (lat: number): number => Math.asinh(Math.tan(rad(lat)));

/** The width of a frame divided by its height, on the Mercator map. */
export const frameRatio = (f: Frame = MAP_FRAME): number => rad(f.east - f.west) / (mercator(f.north) - mercator(f.south));

/** The still picture in the units of the drawing of the locator: as wide, and as high as the shape asks. */
export const STILL_W = MAP_W;
export const STILL_H = Math.round((STILL_W / frameRatio()) * 10) / 10;
export const STILL_FILE = '/atlas/land.svg';

/** The place of a point in the still picture. */
export function stillXY(lat: number, lon: number, f: Frame = MAP_FRAME): [number, number] {
  const top = mercator(f.north);
  return [((lon - f.west) / (f.east - f.west)) * STILL_W, ((top - mercator(lat)) / (top - mercator(f.south))) * STILL_H];
}

/** A number of a path, as short as the drawing writes it. */
const short = (n: number): string => String(Math.round(n * 10) / 10).replace(/^(-?)0\./, '$1.');

/** One path of the locator (M x y l dx dy … z) with its latitudes moved to the Mercator map. */
export function toMercator(d: string): string {
  let out = '', x = 0, y = 0; // where the pen is in the drawing of the locator
  let px = 0, py = 0; // where the pen is in the new path, after rounding, so that no error grows along a line
  let command = '';
  const words = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) ?? [];
  for (let i = 0; i < words.length;) {
    if (/[a-zA-Z]/.test(words[i]!)) {
      command = words[i++]!;
      if (!'Mlz'.includes(command)) throw new Error(`the drawing of the locator has the command ${command}, which the atlas does not read`);
      out += command;
      continue;
    }
    const [a, b] = [Number(words[i]), Number(words[i + 1])];
    i += 2;
    [x, y] = command === 'M' ? [a, b] : [x + a, y + b];
    const at = stillXY(MAP_FRAME.north - y / MAP_KY, MAP_FRAME.west + x / MAP_KX).map((n) => Math.round(n * 10) / 10) as [number, number];
    const pair = command === 'M' ? at : [at[0] - px, at[1] - py];
    out += `${/\d$/.test(out) && pair[0]! >= 0 ? ' ' : ''}${short(pair[0]!)}${pair[1]! < 0 ? '' : ' '}${short(pair[1]!)}`;
    [px, py] = at;
  }
  return out;
}

/** The drawing of the locator as the still picture of the atlas. The land is its first path. */
export function stillLand(locator: string): string {
  const paths = [...locator.matchAll(/<path ([^>]*?)\bd="([^"]+)"\/>/g)].map((m) => `<path ${m[1]}d="${toMercator(m[2]!)}"/>`);
  const heights = /Heights: (.*?) \(see/.exec(locator)?.[1];
  if (!heights) throw new Error('the drawing of the locator names no credit for its heights');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STILL_W} ${STILL_H}">
<!-- The land of site/static/map-land.svg in the projection of the atlas (site/lib/atlas-frame.ts). Land and rivers: Natural Earth 1:10m. Heights: ${heights}. No boundary line. -->
<g id="${MAP_GROUP}" stroke-linejoin="round" stroke-linecap="round">
${paths.join('\n')}
</g>
</svg>
`;
}
