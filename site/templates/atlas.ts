// The atlas: the map of every place and monument with a point, on the museum's own drawing of the land
// (tools/maps/build_basemap.py). Without scripts the page is the list of the fourteen lands and of the regions, each
// with a small still map and its link. Design: docs/engineering/07-maps.md, section 3; decision D68.
import { GROUPS, pointOf } from '../lib/atlas.ts';
import { STILL_FILE, STILL_H, STILL_W, stillXY } from '../lib/atlas-frame.ts';
import { claims, counts } from '../lib/claims.ts';
import { h, num, type Raw } from '../lib/html.ts';
import { MAP_FILE, MAP_GROUP, MAP_H, MAP_W, mapXY } from '../lib/locator.ts';
import type { Out } from '../lib/out.ts';
import { overlaySwitches, type Overlay } from '../lib/overlays.ts';
import { byName, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { inFrame } from '../../tools/ingest/lib/frame.ts';
import { crumbs } from './parts.ts';
import { page } from './shell.ts';

export const ATLAS_URL = '/land/atlas/';
/**
 * The archives of the land, one for each theme. The last part of a name is the edition: a name never means other
 * bytes (tools/deploy/publish-tiles.mjs), so a new drawing has a new edition here and in derived/tiles/tiles.json.
 */
export const TILES = { light: '/tiles/limewash-proof-4.pmtiles', dark: '/tiles/night-proof-4.pmtiles' } as const;

/** The address of the atlas at one point: zoom, latitude, longitude. */
export const atlasAt = (lat: number, lon: number, zoom = 10): string => `${ATLAS_URL}?at=${zoom}/${lat.toFixed(4)}/${lon.toFixed(4)}`;

/** The kinds of ground of the drawing, as tools/maps/styles.json names them. */
export const GROUND = ['bare', 'scrub', 'crops', 'forest', 'built', 'water'] as const;

/** The words of the script. They are in the page, so the script holds no text of the interface. */
export function atlasStrings(): Record<string, string> {
  const keys = ['noRivers', 'noPoints', 'noPointsOf', 'emptyLand', 'villages', 'count', 'countZoom', 'countMost', 'listMore', 'zoomIn', 'zoomOut', 'close', ...GROUPS.map((g) => `g.${g}`)];
  return { ...Object.fromEntries(keys.map((k) => [k, t(`atlas.${k}`)])), noteTitle: t('territory.title'), note: t('territory.rule'), lineFailed: t('atlas.lines.failed') };
}

/** The shape of each group, the same as the script draws on the map: a colour is never the only sign. */
const SHAPES: Record<(typeof GROUPS)[number], Raw> = {
  s: h`<circle cx="8" cy="8" r="5"/>`, c: h`<circle class="open" cx="8" cy="8" r="4"/>`, a: h`<path d="M8 2l6 11H2z"/>`,
  m: h`<path d="M8 1l7 7-7 7-7-7z"/>`, n: h`<path d="M3 3h10v10H3z"/>`,
};

const shape = (g: (typeof GROUPS)[number]): Raw => h`<svg class="atlas-shape" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${SHAPES[g]}</svg>`;

/** A small still map with one dot for each town and commune, in the shared drawing of the locator. No line is added. */
function dotMap(places: R[], label: string): Raw {
  const at = [...new Set(places.filter((p) => p.geo && inFrame(p.geo[0], p.geo[1]) && !p.flags?.includes('doubtful-position')).map((p) => mapXY(p.geo![0], p.geo![1]).join(' ')))];
  return h`<svg viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${t('atlas.card.alt', label)}"><use href="${MAP_FILE}#${MAP_GROUP}"/><path class="atlas-dots" d="${at.map((p) => `M${p}h0`).join('')}"/></svg>`;
}

const INHABITED = new Set(['commune', 'city', 'town', 'arrondissement']);

/** The lands and the regions, each with its map, its link and its number of towns and communes. */
function cards(store: Store): { lands: Raw; regions: Raw; n: number } {
  const places = (store.byClass.get('place') ?? []).filter((p) => INHABITED.has(p.kind));
  const regions = (store.byClass.get('place') ?? []).filter((p) => p.kind === 'region').sort(byName);
  const card = (url: string, label: string, mine: R[], quarter?: string) =>
    h`<li class="pm"${quarter ? h` data-q="${quarter}"` : ''}>${dotMap(mine, label)}<a href="${url}">${quarter ? h`<span class="tile"></span>` : ''}${label}</a><span class="meta">${counts('atlas.card.n', mine.length)}</span></li>`;
  return {
    n: store.lands.length + regions.length,
    lands: h`<ul class="atlas-cards">${store.lands.map((l) => card(`/${l.id}/`, l.label, places.filter((p) => p.land === l.id), l.quarter))}</ul>`,
    regions: regions.length ? h`<section aria-labelledby="h-atlas-regions"><h2 id="h-atlas-regions">${t('atlas.regions')}</h2><p>${t('atlas.regions.lede')}</p><ul class="atlas-cards">${
      regions.map((r) => card(r.url, r.label, places.filter((p) => p.x?.region !== undefined && p.x.region === r.x?.region)))}</ul></section>` : h``,
  };
}

/** The whole frame as a still picture, with the best-known places as dots in the colour of the family of their land. */
function stillMap(store: Store): Raw {
  const lands = store.lands.map((l) => l.id);
  const dots = new Map<string, Set<string>>();
  for (const r of [...(store.byClass.get('place') ?? []), ...(store.byClass.get('monument') ?? [])]) {
    const p = pointOf(r, lands);
    if (!p || p[5] > 2) continue;
    const q = store.lands[p[8]]!.quarter;
    dots.set(q, (dots.get(q) ?? new Set()).add(stillXY(p[0], p[1]).map(Math.round).join(' ')));
  }
  return h`<div class="pm atlas-still"><svg viewBox="0 0 ${STILL_W} ${STILL_H}" role="img" aria-label="${t('atlas.stillLabel')}"><use href="${STILL_FILE}#${MAP_GROUP}"/>${
    [...dots].sort().map(([q, at]) => h`<path class="atlas-dots" data-q="${q}" d="${[...at].map((p) => `M${p}h0`).join('')}"/>`)}</svg></div>`;
}

export function atlasBody(store: Store, points: number, overlays: Overlay[]): Raw {
  const still = cards(store);
  const slug = (id: string) => id.slice(id.indexOf('/') + 1);
  return h`<div class="hall hall-land atlas-page">${crumbs([['/land/', t('nav.land')]])}<header class="hall-head"><div><h1>${t('atlas.title')}</h1><p class="lede">${counts('atlas.lede', points)}</p></div></header>
<div class="atlas" id="atlas" data-land="${STILL_FILE}" data-index="/atlas/index.json" data-tiles-light="${TILES.light}" data-tiles-dark="${TILES.dark}" data-strings="${JSON.stringify(atlasStrings())}">
<div class="atlas-grid"><div class="atlas-controls"><div class="atlas-tools" role="group" aria-label="${t('atlas.tools')}"><p class="atlas-goto"><label for="atlas-land">${t('atlas.goto')}</label> <select id="atlas-land" autocomplete="off"><option value="">${t('atlas.goto.all')}</option>${
    store.lands.map((l) => h`<option value="${slug(l.id)}">${l.label}</option>`)}</select></p>${
    GROUPS.map((g) => h`<label class="atlas-g"><input type="checkbox" autocomplete="off" data-g="${g}" checked> ${shape(g)} ${t(`atlas.g.${g}s`)}</label>`)}</div>
${overlaySwitches(overlays)}</div>
<div class="atlas-frame">${stillMap(store)}<div class="atlas-map" id="atlas-map" role="region" aria-label="${t('atlas.mapLabel')}"></div><div class="atlas-notes"><p class="atlas-note" id="atlas-note" role="status"></p><p class="atlas-note" id="atlas-base-note" hidden>${t('atlas.noBase')}</p></div></div>
<div class="atlas-side"><p class="atlas-plain">${counts('atlas.plain', still.n)}</p><details class="atlas-key"><summary>${t('atlas.key')}</summary><p>${t('atlas.key.shape')}</p><ul class="atlas-key-shapes">${GROUPS.map((g) => h`<li>${shape(g)}${t(`atlas.g.${g}s`)}</li>`)}</ul><p>${t('atlas.key.land')}</p><ul>${store.quarters.map((q) => h`<li data-q="${q.id}"><span class="atlas-swatch atlas-swatch-land"></span>${q.label}</li>`)}</ul><p>${t('atlas.key.ground')}</p><ul>${
    GROUND.map((k) => h`<li><span class="atlas-swatch atlas-swatch-${k}"></span>${t(`atlas.ground.${k}`)}</li>`)}<li><span class="atlas-river-key"></span>${t('atlas.rivers')}</li></ul></details>
<p class="atlas-credit">${t('atlas.noLine')}</p><p class="atlas-credit">${t('atlas.credit.relief', store.schema.licences['copernicus-dem']!.credit!)}</p><p class="atlas-credit">${t('atlas.credit.cover')}</p><p class="atlas-credit">${t('atlas.credit')} <a href="/about/licences/#a-maps">${t('atlas.creditMore')}</a></p></div></div>
<section class="atlas-inview" aria-labelledby="h-inview"><h2 id="h-inview">${t('atlas.inView')}</h2><p class="atlas-count" id="atlas-count" aria-live="polite"></p><div id="atlas-list"></div></section>
</div>
<section aria-labelledby="h-atlas-lands"><h2 id="h-atlas-lands">${claims(store, 'atlas.lands', 'n:lands')}</h2><p>${t('atlas.lands.lede')}</p>${still.lands}</section>
${still.regions}
<aside class="notice" aria-labelledby="h-atlas-rule"><h2 id="h-atlas-rule">${t('territory.title')}</h2><p>${t('territory.rule')}</p></aside></div>`;
}

export function atlasPage(store: Store, out: Out, points: number, overlays: Overlay[]): number {
  const head = h`<link rel="stylesheet" href="/assets/vendor/leaflet.css"><link rel="stylesheet" href="/assets/atlas.css">`;
  out.page(ATLAS_URL, page(store, { url: ATLAS_URL, title: t('atlas.title'), hall: 'land', desc: t('atlas.lede', num(points)), layout: 'p-hall', head, scripts: ['/assets/atlas.js'] }, atlasBody(store, points, overlays)));
  return 1;
}
