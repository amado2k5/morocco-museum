// The number of the source of a date. A record with two sources or more says which one gave each date (the check `sources`).
import type { DateV, Src } from './types.ts';

/**
 * The dates that the statements of the entity `q` give, each with the number of the row of `q` in the sources of the record. A date that
 * a row of schema/record-fixes.json gave has its number already and keeps it. A record with one source needs no number.
 * The row is found by its identifier; a record without it stops the tool, because nobody then knows where the date is from.
 */
export function datesOfEntity(src: readonly Src[], q: string, start: DateV | undefined, end?: DateV): { start?: DateV; end?: DateV } {
  const from = (d: DateV): DateV => {
    if (d.s !== undefined || src.length < 2) return d;
    const s = src.findIndex((x) => x.id === 'source/wikidata' && x.loc === q);
    if (s < 0) throw new Error(`the sources of the record have no row for ${q}, which gives its date`);
    return { ...d, s };
  };
  return { ...(start ? { start: from(start) } : {}), ...(end ? { end: from(end) } : {}) };
}
