// The check `ties` (decision D72): every person, object, monument, event, work and group that does not lie in a place of the
// museum says in one clause what ties it to Morocco.
import { isLocated, NEEDS_TIE } from '../ingest/lib/im.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import type { Check, Problem } from './lib.ts';

const clsOf = (id: string): string => id.slice(0, id.indexOf('/'));

/** The records that must say their tie and do not. */
export function tieProblems(recs: Iterable<Pick<Rec, 'id' | 'rel' | 'tie'>>): Problem[] {
  const out: Problem[] = [];
  for (const r of recs) {
    if (!NEEDS_TIE.has(clsOf(r.id)) && clsOf(r.id) !== 'monument') continue;
    if (r.tie !== undefined && !/^\S.*\S$/s.test(r.tie)) out.push({ file: r.id, message: `the clause of the tie is "${r.tie}"` });
    if (!r.tie && !isLocated(r as Rec)) out.push({ file: r.id, message: 'the record lies in no place of the museum, and does not say what ties it to Morocco (`tie`)' });
  }
  return out;
}

export const tiesCheck: Check = {
  name: 'ties',
  about: 'every person, object, monument, event, work and group outside the places of the museum says what ties it to Morocco',
  run: () => tieProblems(allRecords()),
};
