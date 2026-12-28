// The official lists of protected sites (work order 05): the words of a row, and the rule that joins a row to a record.
//
// A row has an Arabic name, a province, a kind of protection, an act and its gazette. It joins a record by its Arabic name inside
// its province, and never by the name alone. A join that needs a reader ("the site of X" for X) is a row of schema/listed-sites.json,
// with the Arabic name of the record as its evidence. A row that joins nothing stands on the page of its province, in Arabic.
export type ListRow = { site: string; province: string; province_from_above?: boolean; kind: 'classified' | 'listed' | 'open'; kind_ar: string; act: string; dates: string[]; gazette: string; year?: string };
export type OfficialList = { file: string; sha256: string; rows: ListRow[] };
export type NameLine = { qid: string; label_ar?: string | null; label_fr?: string | null; label_en?: string | null; lat?: number | null; lon?: number | null; lists: { list: string; revision: number }[] };
/** A hand-read join. `to`: the Wikidata id, or the id of a record without one. `cls` and `kind`: for a record that this tool makes from the names file. */
export type Join = { province: string; site: string; to: string; from?: string; label: string; ar: string; cls?: 'monument' | 'place'; kind?: string; /** The place that holds it, where the list has an older province. */ in?: string; /** Where the record has no Arabic name: the reason for the join. */ none?: string };
export type ListedSites = { about: string; provinces: Record<string, string>; joins: Join[]; housed?: [string, string, string][] };

/** An Arabic name without its vowel signs, its lengthening strokes and the forms of one letter that writers exchange. */
export const foldArabic = (s: string): string => s.normalize('NFC').replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[إأآٱ]/g, 'ا')
  .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\([^)]*\)/g, ' ').replace(/[^\u0600-\u06ff0-9A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim();
/** The same text with its lengthening strokes and double spaces gone: the key of a row in schema/listed-sites.json. */
export const rowKey = (province: string, site: string): string => `${province}|${site}`.replace(/\u0640/g, '').replace(/\s+/g, ' ').trim();

/**
 * The number of an act in three parts: section, year, number ("2-97-452"). The lists were typed from right to left, so many cells
 * have it turned round ("452-97-2"), and some without the word for "number". A year in it that is not the year of the act, or the
 * year before, is a slip of the list: the number is left out (`null`). `undefined`: the act has no number of this form.
 */
export function numberInOrder(ar: string): string | null | undefined {
  const m = /(\d+)\s*-\s*(\d{2})\s*-\s*(\d+)/.exec(ar);
  if (!m) return undefined;
  const [first, year, last] = [m[1]!, m[2]!, m[3]!];
  const said = [...ar.matchAll(/(?:19|20)\d{2}/g)].map((x) => Number(x[0]) % 100);
  if (said.length && !said.some((y) => y === Number(year) || (y + 99) % 100 === Number(year))) return null;
  return last.length === 1 && first.length > 1 ? `${last}-${year}-${first}` : `${first}-${year}-${last}`;
}

/** The kind of act in English, with its number: "dahir", "order no. 2345.16". The lists have Arabic words only, so the English words are the museum's. */
export function actInEnglish(ar: string): string | undefined {
  const no = /رقم\s*([\d.,-]*\d)/.exec(ar)?.[1]?.replace(/,/g, '.');
  const long = numberInOrder(ar);
  const numbered = (word: string): string => (long === null ? word : long ?? no ? `${word} no. ${long ?? no}` : word);
  if (/^\s*ج\s*[.\s]/.test(ar)) return no ? `the act in the Bulletin officiel no. ${no}` : undefined;
  if (/^\s*ظهير/.test(ar)) return 'dahir';
  if (/^\s*قرار وزيري/.test(ar)) return numbered('vizirial order');
  if (/^\s*مرسوم/.test(ar)) return numbered('decree');
  if (/^\s*قرار/.test(ar)) return numbered('order');
  if (/^\s*قانون/.test(ar)) return numbered('law');
  return undefined;
}
/** The number of the gazette, the first where the cell has several. */
export const gazetteNumber = (ar: string): string | undefined => /رقم\s*(\d+)/.exec(ar)?.[1];

/** A row as the pages have it, or the reason why it is not one. A site whose procedure is open is not protected and is not called so. */
export type Said = { kind: 'classified' | 'listed'; act: string; date: string; gazette?: string };
/** Every act of a row, in the order of the list. Most rows have one; "dahir of 1914, dahir of 1944" are two. An act that only opens an inquiry is none. */
export function protectionsOf(r: ListRow): Said[] | { why: string } {
  const one = protectionOf(r);
  if ('why' in one) return one;
  const parts = r.act.split(/(?=(?:ظهير|قرار وزيري|مرسوم|(?<!\p{L})قرار)\s+(?:بتاريخ|رقم))/u).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return [one];
  // "decree no. 2-56-400 of the year 1956" has a year and no day.
  const year = (x: string): string | undefined => (/بتاريخ/.test(x) ? undefined : /سنة\s*(\d{4})/.exec(x)?.[1]);
  const dated = parts.filter((x) => !year(x));
  if (dated.length !== r.dates.length) throw new Error(`${r.site}: ${parts.length} acts and ${r.dates.length} dates. Read the row: ${r.act}`);
  const papers = [...r.gazette.matchAll(/رقم\s*(\d+)/g)].map((m) => m[1]!);
  let next = 0;
  return parts.flatMap((x, i) => {
    const date = year(x) ?? r.dates[next++]!;
    if (/[جح]راء\s+(?:ال)?بح[ثت]/.test(x)) return [];
    const act = actInEnglish(x), gazette = papers.length === parts.length ? papers[i] : i === 0 ? papers[0] : undefined;
    return act ? [{ kind: one.kind, act, date, ...(gazette ? { gazette } : {}) }] : [];
  });
}
export function protectionOf(r: ListRow): Said | { why: string } {
  if (r.kind === 'open') return { why: 'open' };
  const act = actInEnglish(r.act);
  if (!act || !r.dates[0]) return { why: 'no act or no date that can be read' };
  const gazette = gazetteNumber(r.gazette);
  return { kind: r.kind, act, date: r.dates[0], ...(gazette ? { gazette } : {}) };
}

/** What a row can join: a record by its Arabic names, with the province that holds it. */
export type Target = { id: string; province?: string; names: string[] };
export class SiteIndex {
  private byName = new Map<string, Set<string>>();
  constructor(targets: Iterable<Target>) {
    for (const t of targets) if (t.province) for (const n of t.names) {
      const key = `${t.province}|${foldArabic(n)}`;
      this.byName.set(key, (this.byName.get(key) ?? new Set()).add(t.id));
    }
  }
  /** The records of the province with this Arabic name. One is a join; more than one is for a reader. */
  find(province: string, site: string): string[] { return [...(this.byName.get(`${province}|${foldArabic(site)}`) ?? [])].sort(); }
}

/** "Liste des monuments d'El Jadida" is the town "El Jadida". */
export const townOfList = (list: string): string | undefined => /^Liste des monuments (?:de la |du |des |de |d['’])(.+)$/.exec(list)?.[1];
/** The lines of the names file with the Arabic name of the row, in a town of its province. A name alone is no join. */
export const inNamesFile = (lines: Iterable<NameLine>, r: { site: string }, province: string, provinceOfTown: (town: string) => string | undefined): NameLine[] =>
  [...lines].filter((l) => l.label_ar && foldArabic(l.label_ar) === foldArabic(r.site) && l.lists.some((x) => { const t = townOfList(x.list); return t !== undefined && provinceOfTown(t) === province; }));

export function listedSitesProblems(v: ListedSites): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const j of v.joins) {
    const key = rowKey(j.province, j.site);
    if (seen.has(key)) out.push(`${key}: two rows`);
    seen.add(key);
    if (!/^(?:Q\d+|(?:place|monument)\/[a-z0-9-]+)$/.test(j.to)) out.push(`${key}: "${j.to}" is no Wikidata id and no record`);
    if (!j.label?.trim() || (!j.ar?.trim() && !j.none?.trim())) out.push(`${key}: a join needs the label and the Arabic name of what it joins, or says why there is none`);
    if (j.from !== undefined && (!/^Q\d+$/.test(j.from) || !/^Q\d+$/.test(j.to) || j.from === j.to || !j.cls)) {
      out.push(`${key}: an earlier id needs two distinct Wikidata ids and a record to make`);
    }
    if ((j.kind === undefined) !== (j.cls === undefined)) out.push(`${key}: a record to make needs its class and its kind`);
  }
  return out;
}

/** One line of the layer: what the lists say of a record. */
export type ProtectionRow = { id: string; ar: string; kind: 'classified' | 'listed'; act: string; date: string; gazette?: string; s: number };
