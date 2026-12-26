// A year before the first dated year (FIRST_DATED_YEAR, decision D42) is never exact. Wikidata does not know this: it
// gives the year of a founding legend, and even the day of an early battle, as if they were certain.
import { FIRST_DATED_YEAR } from './chronology.ts';

type DateLike = { y?: number; m?: number; d?: number; p?: string; s?: number };
const EXACT = new Set(['day', 'month', 'year']);

/** A bare year, month or day before the first dated year that comes from Wikidata becomes "about" that year. Returns how many changed. */
export function guardEarlyYears(rec: Record<string, unknown>): number {
  const src = (rec.src ?? []) as (string | { id?: string })[];
  let changed = 0;
  for (const key of ['start', 'end']) {
    const d = rec[key] as DateLike | undefined;
    if (!d || typeof d.y !== 'number' || d.y >= FIRST_DATED_YEAR || !EXACT.has(d.p ?? '')) continue;
    if (!JSON.stringify(src[d.s ?? 0] ?? '').includes('source/wikidata')) continue;
    d.p = 'circa'; delete d.m; delete d.d; changed++;
  }
  return changed;
}
