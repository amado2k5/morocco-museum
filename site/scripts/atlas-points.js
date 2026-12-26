// The points of the atlas: which files the page asks for, what has arrived, and which sentence the page says about it.
// The file has no page and no map in it, so tests/atlas.test.js runs it as it is. `get` asks for one address and
// gives the parsed JSON, or throws. The files are written by site/lib/atlas.ts.

/** From this zoom the files of the lands in view are asked for. Below it the page shows the best-known points. */
export const NEAR = 8;
/** From this zoom every point is shown; from NEAR to here only the records of importance 1 and 2. */
export const CLOSE = 9;

/** Puts words into a sentence: {0}, {1}. */
export const say = (text, ...args) => text.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)]));

/**
 * The land of the still picture (/atlas/land.svg, site/lib/atlas-frame.ts) as rings of [latitude, longitude]. The land is
 * the first path; its points are "M x y l dx dy … z" in the units of the picture, on the Mercator map.
 */
export function landRings(svg, [w, s, e, n]) {
  const [, wide, high] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
  const up = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
  const at = (x, y) => [(Math.atan(Math.sinh(up(n) - (y / high) * (up(n) - up(s)))) * 180) / Math.PI, w + (x / wide) * (e - w)];
  return / d="([^"]+)"/.exec(svg)[1].split('M').slice(1).map((part) => {
    const v = part.match(/-?\d*\.?\d+/g).map(Number);
    let [x, y] = v;
    const ring = [at(x, y)];
    for (let i = 2; i < v.length; i += 2) ring.push(at(x += v[i], y += v[i + 1]));
    return ring;
  });
}

export function pointStore(get, indexUrl) {
  const points = new Map();
  // The state of the file of each land: absent (never asked), 'asked', 'here' or 'failed'. A failed file is asked for again.
  const state = new Map();
  let index = null;
  const add = (list) => { for (const p of list) if (!points.has(p[2])) points.set(p[2], p); };
  const store = {
    points,
    get index() { return index; },
    land: (id) => index?.files.find((f) => f.id === id),
    /** The index and the best-known points. Gives false when one of the two did not come. */
    async open() {
      try {
        const found = await get(indexUrl);
        add(await get(found.top));
        index = found;
      } catch { index = null; }
      return index !== null;
    },
    /**
     * The lands whose files the page needs for a view: [west, south, east, north]. Far away that is the land that the
     * visitor chose, or none; nearer it is every land in view.
     */
    near(view, zoom, chosen = '') {
      if (!index) return [];
      return index.files.filter((f) => f.box && (f.id === chosen || zoom >= NEAR) && f.box[0] <= view[2] && f.box[2] >= view[0] && f.box[1] <= view[3] && f.box[3] >= view[1]);
    },
    /** Asks for the files that are not here yet. The lands whose file did not come are remembered. */
    async want(lands) {
      await Promise.all(lands.filter((f) => f.n > 0 && !['asked', 'here'].includes(state.get(f.id))).map(async (f) => {
        state.set(f.id, 'asked');
        try { add(await get(f.file)); state.set(f.id, 'here'); } catch { state.set(f.id, 'failed'); }
      }));
    },
    /** The points that the page shows in a view, the best known first. The land that the visitor chose shows all of its points. */
    seen(view, zoom, groups, chosen = '') {
      const most = zoom >= CLOSE ? 3 : 2;
      const mine = index?.files.findIndex((f) => f.id === chosen) ?? -1;
      return [...points.values()]
        .filter((p) => (p[5] <= most || p[8] === mine) && groups.has(p[4]) && p[0] >= view[1] && p[0] <= view[3] && p[1] >= view[0] && p[1] <= view[2])
        .sort((a, b) => b[6] - a[6] || (a[3] < b[3] ? -1 : 1));
    },
    /** The sentence about the points, or "" when all is well. `chosen` is the land that the visitor asked for. */
    notice(S, lands, chosen, rivers = true) {
      if (!index) return S.noPoints;
      const failed = lands.filter((f) => state.get(f.id) === 'failed');
      if (failed.length) return say(S.noPointsOf, failed.map((f) => f.label).join(', '));
      const land = chosen && store.land(chosen);
      return land && land.n === 0 ? say(S.emptyLand, land.label) : rivers ? '' : S.noRivers;
    },
  };
  return store;
}
