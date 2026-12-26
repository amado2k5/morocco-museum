// The name plate: which names stand on it, and when a name can need two lines on a phone (decision D74).
import type { R, Store } from './store.ts';

type Name = NonNullable<R['names']>[number];
/** The signs of a name as they take room in a line: a mark above or below a letter takes none. */
export const signs = (name: string): number => [...name.replace(/\p{M}/gu, '')].length;

/**
 * The most signs that a name may have and still stand on one line of a plate on a screen of 360 pixels, with a font of the
 * device that is 125% as wide as the web font. Measured on 26 December 2026 with the 2,303 Arabic and the 1,023 Tifinagh names of
 * the records in Chromium: the line has 291 pixels; the widest Arabic name of 20 signs takes 278 and one of 21 takes 314;
 * the widest Tifinagh name of 16 signs takes 280 and one of 17 takes 298.
 */
export const LONGEST_LINE = { ar: 20, tf: 16 } as const;

/**
 * An Arabic form of more signs than this is the title of a book: it is set in the size of the text, and it keeps the room of
 * the lines that it needs with a font of the device that is 125% as wide. Measured on 26 December 2026 with the 178
 * titles of sources of that length in Chromium: the longest one, of 255 signs, takes 6 lines at 390 pixels with the web font, 7
 * with the wide font, and 8 with it at 360 pixels. A line of a phone then holds 34 signs or a little fewer.
 */
export const LONGEST_NAME = 40;
const TITLE_LINE = 34, MOST_LINES = 8;
/** The class that a form needs for its length: "" for one line, "long" for two, "title lines-N" for a title. */
export function lengthClass(script: 'ar' | 'tf', name: string): string {
  const n = signs(name);
  if (script === 'ar' && n > LONGEST_NAME) return `title lines-${Math.min(MOST_LINES, Math.ceil(n / TITLE_LINE))}`;
  return n > LONGEST_LINE[script] ? 'long' : '';
}

/** The Arabic and the Tifinagh form of the plate. A form that no source gives is absent. */
export function plateNames(r: Pick<R, 'names'>): { ar?: Name; tf?: Name } {
  const names = (r.names ?? []).filter((n) => n.type !== 'variant' && n.type !== 'old' && n.type !== 'ancient');
  const ar = names.find((n) => n.lang === 'ar');
  const tf = names.find((n) => /^(zgh|ber|shi|rif|tzm)$/.test(n.lang) && /[\u2d30-\u2d7f]/.test(n.t));
  return { ...(ar ? { ar } : {}), ...(tf ? { tf } : {}) };
}

/**
 * The pages whose plate the browser check measures: the places with the longest English label, the longest Arabic name and the
 * longest Tifinagh name; and of the sources the longest Arabic title for each number of lines, where the room that is kept
 * is the tightest.
 */
export function longestPlates(store: Store): string[] {
  const places = (store.byClass.get('place') ?? []).filter((r) => !r.below);
  const out: string[] = [];
  for (const name of [(r: R) => r.label, (r: R) => plateNames(r).ar?.t ?? '', (r: R) => plateNames(r).tf?.t ?? '']) {
    const best = places.filter((r) => name(r) && !out.includes(r.url)).sort((a, b) => signs(name(b)) - signs(name(a)) || (a.id < b.id ? -1 : 1))[0];
    if (best) out.push(best.url);
  }
  const arabic = (r: R) => signs(plateNames(r).ar?.t ?? '');
  const titles = (store.byClass.get('source') ?? []).filter((r) => !r.below && arabic(r) > LONGEST_NAME).sort((a, b) => arabic(b) - arabic(a) || (a.id < b.id ? -1 : 1));
  const kept = new Set<string>();
  for (const r of titles) { const lines = lengthClass('ar', plateNames(r).ar!.t); if (!kept.has(lines)) { kept.add(lines); out.push(r.url); } }
  return out;
}
