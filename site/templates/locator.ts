// The locator map on the page of a record: the land, the high ground, the rivers and the mark of the record. It is
// an SVG that names one shared drawing, so it needs no script and takes few bytes. The words under it say the same
// as the picture. The drawing has no boundary line (site/lib/locator.ts).
import { h, join as joinParts, raw, type Raw } from '../lib/html.ts';
import { inFrame } from '../../tools/ingest/lib/frame.ts';
import { MAP_FILE, MAP_GROUP, MAP_H, MAP_W, mapXY, type PlaceMap } from '../lib/locator.ts';
import { t } from '../lib/strings.ts';
import { atlasAt } from './atlas.ts';

/** Where one spot is, without a full stop: "In Fez Prefecture". */
export function whereWords(m: PlaceMap['spots'][number]): string {
  const { spot, found, cert } = m;
  // A unit of the administrative division is named as that on a page that carries the standing note.
  const unit = spot.unit ? (spot.division ? t('pm.unit.division', spot.unit.label) : spot.unit.label) : '';
  if (spot.epicentre) return unit ? t('pm.epicentreIn', unit, spot.epicentre) : t('pm.epicentre', spot.epicentre);
  if (found) {
    const name = cert ? `${found.label} (${t('rec.cert', cert)})` : found.label;
    return unit ? t('pm.foundIn', name, unit) : t('pm.found', name);
  }
  if (spot.mark === 'about') return unit ? t('pm.aboutIn', unit) : t('pm.about');
  return unit ? t('pm.in', unit) : t('pm.point');
}

/** All the words of the map: the places, then what the marks mean where a mark is not a plain dot. */
export function mapWords(map: PlaceMap): string {
  const list = map.spots.map(whereWords);
  const notes = new Set(map.spots.flatMap((m) => m.spot.notes).map((n) => t(`pm.note.${n}`)));
  // "near" is a word about the place, not a doubt.
  if (map.spots.some((m) => m.cert && m.cert !== 'near')) notes.add(t('pm.note.cert'));
  const first = list.length > 1 ? `${t('pm.several', list.length)} ${list.join('. ')}` : list[0]!;
  return [`${first}.`, ...notes].join(' ');
}

/** The links to larger maps: the museum's own atlas, and a map of another maker, whose words say so. */
export function mapLinks(lat: number, lon: number): Raw {
  return joinParts([
    h`<a href="${atlasAt(lat, lon)}">${t('atlas.open')}</a>`,
    h`<a class="ext" href="https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${lon}#map=12/${lat}/${lon}" rel="external">${t('pm.openMap')}</a>`,
  ], raw(' · '));
}

/** The figure of a record's map. */
export function placeMap(map: PlaceMap): Raw {
  const words = mapWords(map);
  const marks = map.spots.map(({ spot }) => {
    const [x, y] = spot.at;
    return spot.mark === 'dot' ? h`<circle class="pm-dot" cx="${x}" cy="${y}" r="12"/>` : h`<circle class="pm-ring" cx="${x}" cy="${y}" r="22"/>`;
  });
  return h`<figure class="pm"><svg viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${t('pm.alt', words)}"><use href="${MAP_FILE}#${MAP_GROUP}"/>${marks}</svg>
<figcaption><p>${words}</p><p>${mapLinks(map.lat, map.lon)}</p><p class="credit"><a href="/about/licences/#a-maps">${t('pm.credit')}</a></p></figcaption></figure>`;
}

/** The width of a map with several marks, and half the height of a mark, in units of the marks. */
const WIDE = 360;
const TAG = 12;
/** One numbered mark of a map with several: the number is that of its row in the list beside the map. */
export type Mark = { n: number; at: readonly [number, number] };

/** "1–3, 5": the numbers of the rows that share one mark. */
export function runs(numbers: number[]): string {
  const out: [number, number][] = [];
  for (const n of [...new Set(numbers)].sort((a, b) => a - b)) { const last = out.at(-1); if (last && n === last[1] + 1) last[1] = n; else out.push([n, n]); }
  return out.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`)).join(', ');
}

/** The part of the drawing that holds all points with room around them, in the shape of the whole drawing. */
function windowOf(points: [number, number][]): { x: number; y: number; w: number; h: number } {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // At least a fifth of the drawing: from nearer the coarse drawing says nothing.
  const k = Math.min(1, Math.max(0.2, ((x1 - x0) * 1.35) / MAP_W, ((y1 - y0) * 1.35) / MAP_H));
  const [w, hgt] = [Math.round(MAP_W * k), Math.round(MAP_H * k)];
  const within = (mid: number, size: number, all: number) => Math.round(Math.max(0, Math.min(all - size, mid - size / 2)));
  return { x: within((x0 + x1) / 2, w, MAP_W), y: within((y0 + y1) / 2, hgt, MAP_H), w, h: hgt };
}

/**
 * A map with several marks, each with the number of its row in the list beside it; marks that would cover each other are one
 * mark with their numbers. `lines` are ways between points: lines of a route, never a border. A point outside the
 * drawing has no mark. `words` say what the map shows. Nothing is returned when no point lies in the drawing.
 */
export function marksMap(marks: Mark[], words: string, lines: (readonly [number, number])[][] = []): Raw | '' {
  const shown = marks.filter((m) => inFrame(m.at[0], m.at[1]));
  if (!shown.length) return '';
  const points = shown.map((m) => mapXY(m.at[0], m.at[1]));
  const drawn = lines.map((l) => l.filter((p) => inFrame(p[0], p[1])).map((p) => mapXY(p[0], p[1]))).filter((l) => l.length > 1);
  const { x, y, w, h: hgt } = windowOf([...points, ...drawn.flat()]);
  // The marks are drawn in units of their own, WIDE to the width of the map, so that a number keeps its size whatever
  // part of the drawing is shown: it is 12 pixels high or more on the smallest phone.
  const unit = WIDE / w;
  const high = Math.round(hgt * unit);
  const one = (v: number) => Math.round(v * 10) / 10;
  const put = (p: [number, number]): [number, number] => [one((p[0] - x) * unit), one((p[1] - y) * unit)];
  const groups: { at: [number, number]; n: number[] }[] = [];
  shown.forEach((m, i) => {
    const p = put(points[i]!);
    const near = groups.find((g) => Math.hypot(g.at[0] - p[0], g.at[1] - p[1]) < 1.7 * TAG);
    if (near) near.n.push(m.n); else groups.push({ at: p, n: [m.n] });
  });
  const ways = drawn.map((l) => h`<polyline class="pm-way" points="${l.map((p) => put(p).join(',')).join(' ')}"/>`);
  // A mark that would cover another moves down until it is free, and a line leads from it to its point.
  const placed: { x: number; y: number; half: number }[] = [];
  const spots = groups.sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]).map((g) => {
    const label = runs(g.n);
    // A mark of several rows is as wide as its numbers, and stays inside the map.
    const half = one(Math.max(TAG, label.length * 4 + 6));
    const cx = one(Math.max(half + 2, Math.min(WIDE - half - 2, g.at[0])));
    let cy = g.at[1];
    for (const o of placed) if (Math.abs(o.x - cx) < o.half + half + 2 && Math.abs(o.y - cy) < 2 * TAG + 2) cy = one(o.y + 2 * TAG + 3);
    placed.push({ x: cx, y: cy, half });
    const lead = cy === g.at[1] ? '' : h`<path class="pm-lead" d="M${g.at[0]} ${g.at[1]}L${cx} ${cy}"/>`;
    return h`${lead}<rect class="pm-tag" x="${one(cx - half)}" y="${one(cy - TAG)}" width="${2 * half}" height="${2 * TAG}" rx="${TAG}"/><text class="pm-no" x="${cx}" y="${one(cy + 5.4)}" font-size="15.5">${label}</text>`;
  });
  return h`<figure class="pm pm-many"><svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="${t('pm.alt', words)}"><svg width="${WIDE}" height="${high}" viewBox="${x} ${y} ${w} ${hgt}"><use href="${MAP_FILE}#${MAP_GROUP}"/></svg>${ways}${spots}</svg>
<figcaption><p>${words}</p><p class="credit"><a href="/about/licences/#a-maps">${t('pm.credit')}</a></p></figcaption></figure>`;
}

/** A map with one dot for each point and no number: the examples of a door, where the list under it is long. */
export function dotsMap(points: (readonly [number, number])[], words: string): Raw | '' {
  const at = points.filter((p) => inFrame(p[0], p[1])).map((p) => mapXY(p[0], p[1])).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  if (!at.length) return '';
  const { x, y, w, h: hgt } = windowOf(at);
  const unit = WIDE / w;
  const high = Math.round(hgt * unit);
  const one = (v: number) => Math.round(v * 10) / 10;
  return h`<figure class="pm pm-many"><svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="${t('pm.alt', words)}"><svg width="${WIDE}" height="${high}" viewBox="${x} ${y} ${w} ${hgt}"><use href="${MAP_FILE}#${MAP_GROUP}"/></svg>${at.map((p) => h`<circle class="pm-tag" cx="${one((p[0] - x) * unit)}" cy="${one((p[1] - y) * unit)}" r="6"/>`)}</svg>
<figcaption><p>${words}</p><p class="credit"><a href="/about/licences/#a-maps">${t('pm.credit')}</a></p></figcaption></figure>`;
}

/**
 * A map of a net of ways: the ways as lines, and the places on them as dots with their names. A name stands beside its dot where it
 * covers no other name and no dot; one that finds no room is left out, because the list under the map has every name.
 */
export function netMap(places: { at: readonly [number, number]; name: string }[], words: string, lines: (readonly [number, number])[][]): Raw | '' {
  const drawn = lines.map((l) => l.filter((p) => inFrame(p[0], p[1])).map((p) => mapXY(p[0], p[1]))).filter((l) => l.length > 1);
  const shown = places.filter((p) => inFrame(p.at[0], p.at[1])).map((p) => ({ name: p.name, at: mapXY(p.at[0], p.at[1]) }));
  if (!drawn.length && !shown.length) return '';
  const { x, y, w, h: hgt } = windowOf([...drawn.flat(), ...shown.map((p) => p.at)]);
  const unit = WIDE / w, high = Math.round(hgt * unit);
  const one = (v: number) => Math.round(v * 10) / 10;
  const put = (p: [number, number]): [number, number] => [one((p[0] - x) * unit), one((p[1] - y) * unit)];
  const dots = shown.map((p) => ({ name: p.name, at: put(p.at) })).sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  type Box = [number, number, number, number];
  const taken: Box[] = dots.map(({ at: [a, b] }) => [a - 5, b - 5, a + 5, b + 5]);
  const names = dots.flatMap(({ name, at: [a, b] }) => {
    const long = name.length * 7 + 2;
    for (const [left, base] of [[a - 8 - long, b + 4], [a + 8, b + 4], [a - long / 2, b - 9], [a - long / 2, b + 19]] as const) {
      const box: Box = [left, base - 11, left + long, base + 3];
      if (box[0] < 2 || box[2] > WIDE - 2 || box[1] < 2 || box[3] > high - 2) continue;
      if (taken.some((o) => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3])) continue;
      taken.push(box);
      return [h`<text class="pm-name" x="${one(left + long / 2)}" y="${one(base)}" font-size="13">${name}</text>`];
    }
    return [];
  });
  return h`<figure class="pm pm-many pm-net"><svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="${t('pm.alt', words)}"><svg width="${WIDE}" height="${high}" viewBox="${x} ${y} ${w} ${hgt}"><use href="${MAP_FILE}#${MAP_GROUP}"/></svg>${drawn.map((l) => h`<polyline class="pm-way" points="${l.map((p) => put(p).join(',')).join(' ')}"/>`)}${dots.map(({ at }) => h`<circle class="pm-tag" cx="${at[0]}" cy="${at[1]}" r="4"/>`)}${names}</svg>
<figcaption><p>${words}</p><p class="credit"><a href="/about/licences/#a-maps">${t('pm.credit')}</a></p></figcaption></figure>`;
}
