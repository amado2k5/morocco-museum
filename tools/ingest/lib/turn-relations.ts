// The relations that a Turn gives to its chapter: rose_in, seat_at and reached (work order 15).
import type { Turn } from '../../../site/lib/turns.ts';
import type { Rel, Src } from './types.ts';

const EDGES = [['rose', 'rose_in'], ['sat', 'seat_at'], ['reached', 'reached']] as const;

/** The edges of a Turn, and the sources of the chapter with those of the Turn after them; one page is one source. */
export function turnRelations(own: Src[], turn: Turn | undefined): { rel: Rel[]; src: Src[] } {
  const src = [...own];
  const rel: Rel[] = [];
  const at = (s: Src): number => {
    const i = src.findIndex((x) => x.id === s.id && x.loc === s.loc);
    return i >= 0 ? i : src.push({ id: s.id, ...(s.loc ? { loc: s.loc } : {}) }) - 1;
  };
  for (const [key, pred] of EDGES) {
    for (const m of turn?.[key] ?? []) {
      const target = m.place ?? m.land;
      if (!target) throw new Error(`schema/turns.json: ${turn!.chapter}, ${key}: a statement names neither a land nor a place`);
      rel.push([pred, target, { s: at(m.s), ...(m.from !== undefined ? { from: m.from } : {}), ...(m.to !== undefined ? { to: m.to } : {}) }]);
    }
  }
  return { rel, src };
}
