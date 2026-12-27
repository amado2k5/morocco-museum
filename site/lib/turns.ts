// The Turns: for each chapter, where its leading power rose, where it sat and how far it reached, drawn on the
// tile map. The tile map has one square for each land of the museum, set roughly where the land lies. It draws
// no coast and no boundary, so it says which lands a power held and nothing about their edges.
//
// The statements come from schema/turns.json, each with the book and the page that says it. A chapter without
// statements gets a tile map with no mark, and the page says that the museum has not yet drawn it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import type { Src } from '../../tools/ingest/lib/types.ts';
import { h, numberWord, raw, type Raw } from './html.ts';
import type { Land, Store } from './store.ts';
import { t } from './strings.ts';

/** One statement of a Turn: a land or a place, and the source that says it. */
export type TurnMark = { land?: string; place?: string; from?: number; to?: number; s: Src };
export type Turn = {
  chapter: string;
  /** The state records of the power. */
  who?: string[];
  rose?: TurnMark[];
  sat?: TurnMark[];
  reached?: TurnMark[];
  partly?: TurnMark[];
  /** A chapter without one leading power: in deep time the lands where its traces are known, in history the places of its time. */
  sites?: TurnMark[];
  /** What the power held outside the lands of the museum, in words. */
  beyond?: { text: string; s: Src }[];
};

/**
 * A Turn that marks seats of government alone: the chapters since 1912. The zones of two protecting powers and of
 * Tangier are told in words from the treaties, and since 1956 no land is marked, so that no square says whose it is.
 */
export const seatsOnly = (turn: Partial<Turn> | undefined): boolean =>
  Boolean(turn?.sat?.length) && !turn!.rose?.length && !turn!.reached?.length && !turn!.partly?.length && !turn!.sites?.length;

let cache: Map<string, Turn> | undefined;
export function turns(): Map<string, Turn> {
  cache ??= new Map((JSON.parse(readFileSync(join(ROOT, 'schema', 'turns.json'), 'utf8')).turns as Turn[]).map((x) => [x.chapter, x]));
  return cache;
}

/**
 * Since this year the tile map says nothing of Western Sahara: a filled square, a seat or a star would be a verdict on
 * an open question, and an empty square would be one too ("it was not held"). The square of such a land is hatched,
 * "not drawn", with its words in the key and in the text of the map, and the Turn of such a chapter shows the standing
 * note, with the link to the positions side by side.
 */
export const OPEN_SINCE = 1956;
export const openQuestion = (c: { start: number }): boolean => c.start >= OPEN_SINCE;
/** The lands that the map of a chapter does not mark: those of Western Sahara, since 1956. */
export const silentLands = (store: Pick<Store, 'lands'>, c: { start: number }): Set<string> =>
  new Set(openQuestion(c) ? store.lands.filter((l) => l.territory_note).map((l) => l.id) : []);

/**
 * Faults of schema/turns.json against the records: a chapter, a land or a place that is not there; and, in a chapter
 * since 1956, a land or a place of Western Sahara that the map would mark in any way: as held, as a seat, as a rise, or as a site.
 */
export function turnFaults(store: Pick<Store, 'lands' | 'chapters' | 'byId'>, list: Iterable<Turn> = turns().values()): string[] {
  const faults: string[] = [];
  const lands = new Set(store.lands.map((l) => l.id));
  const disputed = new Set(store.lands.filter((l) => l.territory_note).map((l) => l.id));
  for (const turn of list) {
    const chapter = store.chapters.find((c) => c.id === turn.chapter);
    if (!chapter) faults.push(`${turn.chapter} is no chapter`);
    for (const id of turn.who ?? []) if (!store.byId.has(id)) faults.push(`${turn.chapter}: ${id} is not in the museum`);
    for (const b of turn.beyond ?? []) if (!b.text?.trim() || !b.s?.id || !b.s.loc?.trim()) faults.push(`${turn.chapter}, beyond: a statement has no words, no source or no page`);
    for (const key of ['rose', 'sat', 'reached', 'partly', 'sites'] as const) {
      for (const m of turn[key] ?? []) {
        if (m.land && !lands.has(m.land)) faults.push(`${turn.chapter}, ${key}: ${m.land} is no land`);
        if (m.place && !store.byId.has(m.place)) faults.push(`${turn.chapter}, ${key}: ${m.place} is not in the museum`);
        if (!m.land && !m.place) faults.push(`${turn.chapter}, ${key}: a statement names neither a land nor a place`);
        if (!m.s?.id) faults.push(`${turn.chapter}, ${key}: a statement has no source`);
        else if (!m.s.loc?.trim()) faults.push(`${turn.chapter}, ${key}: a statement names ${m.s.id} and no page`);
        if (chapter && openQuestion(chapter)) {
          const place = m.place ? store.byId.get(m.place) : undefined;
          const land = landOf(store, m);
          if ((land && disputed.has(land)) || place?.flags?.includes('western-sahara')) {
            faults.push(`${turn.chapter}, ${key}: ${m.place ?? land} is in Western Sahara; since ${OPEN_SINCE} the map does not mark it (docs/engineering/decisions.md, D77)`);
          }
        }
      }
    }
  }
  return faults;
}

/** The land of a statement: the land it names, or the land of the place it names. */
function landOf(store: Pick<Store, 'byId'>, m: TurnMark): string | undefined {
  return m.land ?? (m.place ? store.byId.get(m.place)?.land : undefined);
}

const CELL = 20, GAP = 3, STEP = CELL + GAP;
const COLS = 5, ROWS = 6;
const quarterOf = (l: Land) => l.quarter;

export type TileOpts = {
  /** Lands that are filled, lands that are half filled, lands that carry the diamond (a seat) and the star (a rise). */
  on?: Set<string>; half?: Set<string>; seat?: Set<string>; rise?: Set<string>;
  /** Lands that the map does not mark, by a rule of the museum: hatched, whatever the other sets say. */
  silent?: Set<string>;
  /** The text that stands for the drawing. */
  label: string;
  cls?: string;
  /** True when words beside the drawing say all that it shows: then the drawing is hidden from a screen reader. */
  decor?: boolean;
};

/**
 * The tile map as an inline drawing. A filled square is a land that was held, a half-filled square a land held in
 * part, a diamond a seat and a star a rise: the shape says it, and the colour of the quarter only repeats it.
 */
export function tileMap(store: Store, o: TileOpts): Raw {
  const parts: string[] = [];
  for (const l of store.lands) {
    const [col, row] = l.tile;
    const x = col * STEP + GAP, y = row * STEP + GAP;
    const cx = x + CELL / 2, cy = y + CELL / 2;
    if (o.silent?.has(l.id)) {
      const half = CELL / 2;
      parts.push(`<g data-q="${quarterOf(l)}"><rect class="silent" x="${x}" y="${y}" width="${CELL}" height="${CELL}"/><path class="hatch" d="M${x} ${y + half}l${half} -${half}M${x} ${y + CELL}l${CELL} -${CELL}M${x + half} ${y + CELL}l${half} -${half}"/></g>`);
      continue;
    }
    const state = o.on?.has(l.id) ? ' class="on"' : '';
    parts.push(`<g data-q="${quarterOf(l)}"><rect${state} x="${x}" y="${y}" width="${CELL}" height="${CELL}"/>`);
    if (!o.on?.has(l.id) && o.half?.has(l.id)) parts.push(`<path class="half" d="M${x} ${y + CELL}L${x + CELL} ${y}v${CELL}z"/>`);
    if (o.rise?.has(l.id)) {
      parts.push(`<rect class="rise" x="${cx - 5.5}" y="${cy - 5.5}" width="11" height="11"/><rect class="rise" x="${cx - 5.5}" y="${cy - 5.5}" width="11" height="11" transform="rotate(45 ${cx} ${cy})"/>`);
    }
    if (o.seat?.has(l.id)) parts.push(`<rect class="seat" x="${cx - 3.5}" y="${cy - 3.5}" width="7" height="7" transform="rotate(45 ${cx} ${cy})"/>`);
    parts.push('</g>');
  }
  const w = COLS * STEP + GAP, ht = ROWS * STEP + GAP;
  const name = o.decor ? raw(' aria-hidden="true"') : h` role="img" aria-label="${o.label}"`;
  return h`<svg class="tm${o.cls ? ' ' + o.cls : ''}" viewBox="0 0 ${w} ${ht}" width="${w}" height="${ht}"${name}>${raw(parts.join(''))}</svg>`;
}

/** The number of the lands, in a word: it is read from the records, never typed. */
const landCount = (store: Pick<Store, 'lands'>): string => numberWord(store.lands.length);

/** The sentence about the lands that the map of a chapter does not mark, in plain words; empty where it marks every land. */
export function silentWords(store: Pick<Store, 'lands'>, c: { start: number }): string {
  const silent = silentLands(store, c);
  return silent.size ? t('turns.silent', store.lands.filter((l) => silent.has(l.id)).map((l) => l.short ?? l.label).join(', ')) : '';
}

/** What the tile map of a chapter shows, and the same in words. */
export function turnTiles(store: Store, chapterId: string, turn: Turn | undefined = turns().get(chapterId)): { opts: TileOpts; drawn: boolean } {
  const c = store.chapters.find((x) => x.id === chapterId)!;
  const names = (ids: Iterable<string>) => [...ids].map((id) => store.lands.find((l) => l.id === id)?.short ?? id).join(', ');
  const lands = (list: TurnMark[] | undefined) => new Set((list ?? []).map((m) => landOf(store, m)).filter((x): x is string => Boolean(x)));
  const silent = silentLands(store, c);
  const unmarked = silent.size ? ` ${silentWords(store, c)}` : '';
  // A map that is not drawn has dashed squares: an empty map of whole squares would say "it held no land".
  if (!turn) return { drawn: false, opts: { cls: 'tm-none', silent, label: `${c.label}: ${t('turns.lands', landCount(store))}. ${t('turn.none')}${unmarked}` } };
  if (turn.sites) {
    const on = lands(turn.sites);
    return { drawn: true, opts: { on, silent, label: `${c.label}. ${t(c.deep ? 'turns.sites.deep' : 'turns.sites.history', names(on))}${unmarked}` } };
  }
  const rise = lands(turn.rose), seat = lands(turn.sat), on = lands(turn.reached), half = lands(turn.partly);
  const words = [`${c.label}.`, rise.size ? `Rose in: ${names(rise)}.` : '', seat.size ? `Sat in: ${names(seat)}.` : '',
    on.size ? `Reached: ${names(on)}.` : '', half.size ? `Reached in part: ${names(half)}.` : ''].filter(Boolean).join(' ');
  return { drawn: true, opts: { on, half, seat, rise, silent, label: `${words}${unmarked}` } };
}

/** The tile map with one land marked: where a land lies among the others. */
export function landTiles(store: Store, landId: string, cls = 'tm-land'): Raw {
  const land = store.lands.find((l) => l.id === landId);
  return tileMap(store, { on: new Set([landId]), cls, label: land ? t('land.tile', land.label, landCount(store)) : t('land.tiles', landCount(store)) });
}
