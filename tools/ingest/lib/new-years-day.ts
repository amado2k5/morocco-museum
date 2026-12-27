// 1 January in the stored Wikidata most often stands for "some day of that year": a registry that knows the year of a birth and no
// day writes it so, and so does a form that asks for a day. On 27 December 2026 the museum had 35 dates on that day, where chance gives about
// eight (work order 15, section 8). The year is what is known. The day of the source stands in the note, so nothing is lost.
type DateLike = { y?: number; m?: number; d?: number; p?: string; cal?: string; note?: string; s?: number };

/** From this year on the death of a person with a record is most often told on its day, so 1 January is a day like another. */
const DEATHS_TOLD = 1950;
/** No country kept the Julian calendar in daily life after this year: beside a bare year the word tells nothing. */
const LAST_JULIAN = 1923;
export const NEW_YEARS_NOTE = 'the source gives 1 January';

/** Turns a birth, an old death or the date of a work on 1 January, by Wikidata, into its year. An event keeps its day. Returns how many dates changed. */
export function guardNewYearsDay(rec: Record<string, unknown>): number {
  const cls = String(rec.id ?? '').split('/')[0];
  const src = (rec.src ?? []) as (string | { id?: string })[];
  let changed = 0;
  for (const key of ['start', 'end'] as const) {
    const d = rec[key] as DateLike | undefined;
    if (!d || typeof d.y !== 'number' || !JSON.stringify(src[d.s ?? 0] ?? '').includes('source/wikidata')) continue;
    if (d.cal === 'julian' && d.p === 'year' && d.y > LAST_JULIAN) { delete d.cal; changed++; }
    const unsure = cls === 'work' || (cls === 'person' && (key === 'start' || d.y < DEATHS_TOLD));
    if (!unsure || d.p !== 'day' || d.m !== 1 || d.d !== 1) continue;
    delete d.m; delete d.d;
    d.p = 'year';
    d.note = d.note ? `${d.note}; ${NEW_YEARS_NOTE}` : NEW_YEARS_NOTE;
    changed++;
  }
  return changed;
}
