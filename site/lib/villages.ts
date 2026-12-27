// The villages that are a row on the page of their commune and have no record (derived/villages/): the anchor of each row, and
// the entry that the search holds for it. A visitor who types the name of a small douar comes to its row (work order 01, rule 2).
import { villagesOf } from './derived.ts';
import type { R, Store } from './store.ts';

/** The anchor of a row by its place in the file. The class stands in it, so that the search knows what the result is (`classOf`). */
export const villageAnchor = (i: number): string => `row-place-list-${i + 1}`;

/** One entry for each row that no record of the commune stands for. `within`: the units that hold the commune, and the commune. */
export function villageEntries(store: Store): R[] {
  const out: R[] = [];
  for (const c of [...(store.byClass.get('place') ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const file = c.x?.commune ? villagesOf(c.id) : undefined;
    if (!file) continue;
    const said = new Set(c.inb.filter((e) => e[0] === 'located_in').map((e) => store.byId.get(e[1])?.label));
    file.rows.forEach((row, i) => {
      if (said.has(row.name)) return;
      const names = row.ar && row.ar !== row.name ? [{ t: row.ar, lang: 'ar', s: 0 }] : [];
      out.push({ id: `${c.id}#${i + 1}`, cls: 'place', kind: 'douar', label: row.name, names, url: `${c.url}#${villageAnchor(i)}`, within: [...(c.within ?? []), c.id], imp: 3, src: [], inb: [] } as unknown as R);
    });
  }
  return out;
}
