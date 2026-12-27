// The points of the atlas: which files the page asks for, what has arrived, and which sentence the page says about it.
// It also makes the words of a point, for the map and for the list. The file has no map in it, so tests/atlas.test.js runs
// it as it is. `get` asks for one address and gives the parsed JSON, or throws. The files are written by site/lib/atlas.ts.

/** From this zoom the files of the lands in view are asked for. Below it the page shows the best-known points. */
export const NEAR = 8;
/** From this zoom every point is shown; from NEAR to here only the records of importance 1 and 2. */
export const CLOSE = 9;

/** From this zoom the villages of a land that keeps them in files of their own are asked for, only those in view. */
export const VILLAGES = 10;

/** Puts words into a sentence: {0}, {1}. */
export const say = (text, ...args) => text.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)]));

/** An element with its attributes and its children. */
export const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
};

/** The most points that the map draws, and the list names, at once. */
export const MOST = 1200;
/** The points of a view that are drawn and listed, and how many wait until the visitor comes closer. */
export const listed = (seen) => ({ drawn: seen.slice(0, MOST), more: Math.max(0, seen.length - MOST) });

const words = (p, S, land) => [el('a', { href: `/${p[2]}/` }, p[3]), ...(p[7] ? [' ', el('bdi', { lang: 'ar', dir: 'rtl' }, p[7])] : []), el('span', { class: 'meta' }, `${S[`g.${p[4]}`]} · ${land.label}`)];
/** A place in Western Sahara carries the line of the standing note that its page shows, on the map and in the list. */
const standing = (p, S) => (p[9] ? [el('p', { class: 'atlas-pop-note' }, el('strong', {}, `${S.noteTitle}. `), S.note)] : []);
/** What a point opens on the map. */
export const popup = (p, S, land) => el('div', { class: 'atlas-pop' }, ...standing(p, S), ...words(p, S, land));
/** The same place in the list under the map. */
export const entry = (p, S, land) => el('li', { class: 'card', 'data-q': land.q }, ...words(p, S, land), ...standing(p, S));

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

const meets = (box, view) => box[0] <= view[2] && box[2] >= view[0] && box[1] <= view[3] && box[3] >= view[1];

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
      return index.files.filter((f) => f.box && (f.id === chosen || zoom >= NEAR) && meets(f.box, view));
    },
    /** The files of villages that a view needs, each with the name of its land: near by, those in view; from far away, those of the land that the visitor chose. */
    villages(view, zoom, chosen = '') {
      return (index?.files ?? []).filter((f) => zoom >= VILLAGES || f.id === chosen).flatMap((f) => (f.parts ?? []).filter((p) => meets(p.box, view)).map((p) => ({ ...p, id: p.file, label: f.label })));
    },
    /** Asks for the files that are not here yet, of lands and of villages. The lands whose file did not come are remembered. */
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
    notice(S, lands, chosen, rivers = true, zoom = VILLAGES) {
      if (!index) return S.noPoints;
      const failed = lands.filter((f) => state.get(f.id) === 'failed');
      if (failed.length) return say(S.noPointsOf, [...new Set(failed.map((f) => f.label))].join(', '));
      const land = chosen && store.land(chosen);
      if (land && land.n === 0) return say(S.emptyLand, land.label);
      if (!rivers) return S.noRivers;
      const waiting = zoom >= CLOSE && zoom < VILLAGES ? lands.filter((f) => f.parts && f.id !== chosen) : [];
      return waiting.length ? say(S.villages, waiting.map((f) => f.label).join(', ')) : '';
    },
  };
  return store;
}
