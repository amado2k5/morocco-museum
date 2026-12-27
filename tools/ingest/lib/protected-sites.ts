// The official lists of protected sites (work order 05): the words of a row, and the rule that joins a row to a record.
//
// A row has an Arabic name, a province, a kind of protection, an act and its gazette. It joins a record by its Arabic name inside
// its province, and never by the name alone. A join that needs a reader ("the site of X" for X) is a row of schema/listed-sites.json,
// with the Arabic name of the record as its evidence. A row that joins nothing stands on the page of its province, in Arabic.
export type ListRow = { site: string; province: string; province_from_above?: boolean; kind: 'classified' | 'listed' | 'open'; kind_ar: string; act: string; dates: string[]; gazette: string; year?: string };
export type OfficialList = { file: string; sha256: string; rows: ListRow[] };
export type NameLine = { qid: string; label_ar?: string | null; label_fr?: string | null; label_en?: string | null; lat?: number | null; lon?: number | null; lists: { list: string; revision: number }[] };
/** A hand-read join. `to`: the Wikidata id, or the id of a record without one. `cls` and `kind`: for a record that this tool makes from the names file. */
export type Join = { province: string; site: string; to: string; label: string; ar: string; cls?: 'monument' | 'place'; kind?: string; /** The place that holds it, where the list has an older province. */ in?: string };
export type ListedSites = { about: string; provinces: Record<string, string>; joins: Join[] };

/** An Arabic name without its vowel signs, its lengthening strokes and the forms of one letter that writers exchange. */
export const foldArabic = (s: string): string => s.normalize('NFC').replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[إأآٱ]/g, 'ا')
  .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\([^)]*\)/g, ' ').replace(/[^\u0600-\u06ff0-9A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim();
/** The same text with its lengthening strokes and double spaces gone: the key of a row in schema/listed-sites.json. */
export const rowKey = (province: string, site: string): string => `${province}|${site}`.replace(/\u0640/g, '').replace(/\s+/g, ' ').trim();

/** The kind of act in English, with its number: "dahir", "order no. 2345.16". The lists have Arabic words only, so the English words are the museum's. */
export function actInEnglish(ar: string): string | undefined {
  const no = /رقم\s*([\d.,-]*\d)/.exec(ar)?.[1]?.replace(/,/g, '.');
  const numbered = (word: string): string => (no ? `${word} no. ${no}` : word);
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
export function protectionOf(r: ListRow): { kind: 'classified' | 'listed'; act: string; date: string; gazette?: string } | { why: string } {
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
    if (!j.label?.trim() || !j.ar?.trim()) out.push(`${key}: a join needs the label and the Arabic name of what it joins`);
    if ((j.kind === undefined) !== (j.cls === undefined)) out.push(`${key}: a record to make needs its class and its kind`);
  }
  return out;
}

/** One line of the layer: what the lists say of a record. */
export type ProtectionRow = { id: string; ar: string; kind: 'classified' | 'listed'; act: string; date: string; gazette?: string; s: number };
