// The douars of the census (rule set 3 of the places) and their join to the stored Wikidata. Pure functions.
//
// The list of the census is the spine: each of its lines is a row on the page of its commune. A douar has a record only when
// one entity is joined to its line by two witnesses, the commune and the name. The source mostly puts a douar into a
// fraction and the fraction into a commune, so the commune is looked for in two steps. Where two lines of one commune share
// a name, a third witness decides: the fraction, else the count of people. Nothing is guessed: a line or an entity that
// still cannot be told apart joins nothing.
import { CENSUS_YEAR, foldArabic, namesOf, populations, type Douar } from './census.ts';
import { tidy } from './jsonl.ts';
import type { WdEntity } from './wd.ts';

export type DouarJoin = { row: Douar; e: WdEntity; by: 'name' | 'name and fraction' | 'name and count' };
export type DouarReport = Record<string, number>;

/** The communes that an entity reaches in one step or in two, each with the fraction that led to it. `communeOf`: the code of the census of an entity that is a commune. */
export function communesOf(q: string, parents: ReadonlyMap<string, string[]>, communeOf: ReadonlyMap<string, string>): Map<string, string | undefined> {
  const out = new Map<string, string | undefined>();
  for (const p of parents.get(q) ?? []) {
    const code = communeOf.get(p);
    if (code) { out.set(code, undefined); continue; }
    for (const g of parents.get(p) ?? []) { const c = communeOf.get(g); if (c && !out.has(c)) out.set(c, p); }
  }
  return out;
}

export function joinDouars(rows: Iterable<Douar>, entities: Iterable<WdEntity>, parents: ReadonlyMap<string, string[]>, communeOf: ReadonlyMap<string, string>, fractionNames: (q: string) => Set<string> | undefined): { joined: Map<string, DouarJoin>; report: DouarReport } {
  const report: DouarReport = {};
  const bump = (why: string) => { report[why] = (report[why] ?? 0) + 1; };
  const byName = new Map<string, Douar[]>();
  for (const r of rows) { const k = `${r.commune}|${foldArabic(r.ar)}`; byName.set(k, [...(byName.get(k) ?? []), r]); }
  const found = new Map<string, DouarJoin[]>();
  for (const e of entities) {
    const reach = communesOf(e.q, parents, communeOf);
    if (reach.size === 0) { bump('an entity of a douar that reaches no commune of the census'); continue; }
    const hits = new Map<string, { row: Douar; fraction?: string }>();
    for (const [code, fraction] of reach) for (const name of namesOf(e).arabic) for (const row of byName.get(`${code}|${name}`) ?? []) hits.set(row.code, { row, ...(fraction ? { fraction } : {}) });
    if (hits.size === 0) { bump('an entity of a douar whose commune has no line of its name'); continue; }
    let left = [...hits.values()], by: DouarJoin['by'] = 'name';
    if (left.length > 1) {
      const same = left.filter((h) => h.fraction !== undefined && fractionNames(h.fraction)?.has(foldArabic(h.row.fraction_ar)));
      if (same.length === 1) { left = same; by = 'name and fraction'; }
      else {
        const counts = new Set(populations(e).map((p) => p.n));
        const counted = left.filter((h) => counts.has(h.row.population));
        if (counted.length === 1) { left = counted; by = 'name and count'; }
      }
    }
    if (left.length > 1) { bump('an entity of a douar whose name stands on several lines of its commune: joined to none'); continue; }
    const row = left[0]!.row;
    // The entity gives a count for the year of the census, and it is the count of another line: the two do not agree on what the place is.
    const counts = populations(e).filter((p) => p.year === CENSUS_YEAR);
    if (counts.length && !counts.some((p) => p.n === row.population)) { bump('an entity of a douar that gives another count for the year of the census: joined to none'); continue; }
    found.set(row.code, [...(found.get(row.code) ?? []), { row, e, by }]);
  }
  const joined = new Map<string, DouarJoin>();
  for (const [code, list] of found) {
    if (list.length > 1) { bump('a line of the census that several entities claim: joined to none'); continue; }
    joined.set(code, list[0]!);
    bump(`a line of the census joined by: commune, ${list[0]!.by}`);
  }
  return { joined, report };
}

/** The name as the census prints it, without a bracket that has no partner: one line of the list opens one and never closes it. */
export const printedName = (name: string): string => {
  const t = tidy(name);
  return (t.match(/\(/g)?.length ?? 0) === (t.match(/\)/g)?.length ?? 0) ? t : t.replace(/[()]/g, ' ').replace(/ +/g, ' ').trim();
};

export type VillageRow = { name: string; ar?: string; id?: string; in?: string; people: number; at: string };
/**
 * The rows of derived/villages/<commune>.json (site/lib/derived.ts), in the order of the census. A douar with a record is named as its
 * record is, with its id and with the name of the census beside it. Two lines of one name in two fractions say which fraction each is in.
 */
export function villageRowsOf(list: Douar[], year: number, record: (code: string) => { id: string; label: string } | undefined): VillageRow[] {
  const same = Map.groupBy(list, (d) => printedName(d.ar));
  return list.map((d) => {
    const r = record(d.code), name = printedName(d.ar);
    const apart = new Set(same.get(name)!.map((x) => x.fraction_ar)).size > 1;
    return { name: r?.label ?? name, ...(r ? { ar: name, id: r.id } : {}), ...(apart && d.fraction_ar ? { in: printedName(d.fraction_ar) } : {}), people: d.population, at: String(year) };
  });
}
