// The well-known subjects of the country (schema/gaps.json): each is a record of the museum, or a written reason says why it is not.
//
// An entity whose type is in no table is left out without a word. In this way a museum can lack the money of its country,
// a weapon that every book shows, or a figure that every child knows. Two things stop that. The ingest stops when the stored
// copy holds a subject of the country that many languages write about, with no class and no reason. The check `gaps`
// (tools/check/gaps.ts) fails when a subject of the list has lost its record.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { belongFile } from './belong.ts';
import { ROOT } from './paths.ts';
import { ids, type WdEntity } from './wd.ts';

export type HolderGap = { holder: string; name: string; has: { rows: number; tied: number; pictures: number }; reason: string };
export type Gaps = {
  about: string;
  /** The Wikidata id, the name, and the record. A fourth field says why the record does not carry the Wikidata id. */
  subjects: string[][];
  /** The Wikidata id (or `<holder>:<number>` for an object without one), the name, and the reason why the museum has no record of it. A fourth field is the mark of the check `residue`. */
  left: string[][];
  /** The texts under the floor of their kind and the chapters under theirs, each with its reason (site/lib/coverage.ts). `npm run coverage` writes their figures. */
  texts?: unknown[];
  chapters?: unknown[];
  /** The holders of the harvest that give the museum no object. `tools/ingest/objects/holder-gap.ts` writes `has`. */
  holders?: HolderGap[];
  /** The number of an article at its archive, its title, and the reason why it is not on the documents shelf. No link: the row says what is left out. */
  articles?: string[][];
  /** The province, the Arabic name of a site of the official lists of protected sites, and the reason why it is no record. `tools/ingest/lists.ts` writes the rows. */
  sites?: string[][];
  /** The folder of a set of research data on the harvest drive, its title, and the reason why the museum does not use it. No link. */
  datasets?: string[][];
};
const oneLine = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(oneLine).join(', ')}]`;
  if (typeof v === 'object' && v !== null) return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${oneLine(x)}`).join(', ')} }`;
  return JSON.stringify(v);
};
/** The file in its own form: one row on one line, so that a change of a row is a change of a line. */
export function gapsText(gaps: object): string {
  return `{\n${Object.entries(gaps).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && v.length ? `[\n${v.map((r) => `    ${oneLine(r)}`).join(',\n')}\n  ]` : oneLine(v)}`).join(',\n')}\n}\n`;
}
export const gapsFile = (): Gaps => JSON.parse(readFileSync(join(ROOT, 'schema', 'gaps.json'), 'utf8'));

/** Articles in this many languages, or more: many people know the subject. */
export const WELL_KNOWN = 20;
/** The country and what the source calls it in other times: the list `country` of schema/belong.json. */
const homeIds = (): Set<string> => new Set(belongFile().country.map((r) => r[0]!));
/** The country, the country of origin, the culture, the seat: what the source says of a subject of the country. */
const TIES = ['P17', 'P495', 'P2596', 'P159'];
/** `home` are the Wikidata ids of the country; without it the list of schema/belong.json is read. */
export const isWellKnown = (e: WdEntity, home: { has(q: string): boolean } = homeIds()): boolean =>
  e.nsl >= WELL_KNOWN && TIES.some((p) => ids(e, p).some((q) => home.has(q)));

/** The well-known subjects that no table gives a class, and that the list does not know. */
export function gapReader(gaps: Pick<Gaps, 'left'>, home: { has(q: string): boolean } = homeIds()): { meet: (e: WdEntity) => void; unknown: () => string[] } {
  const left = new Set(gaps.left.map((r) => r[0]!));
  const news: string[] = [];
  return {
    meet: (e) => { if (isWellKnown(e, home) && !left.has(e.q)) news.push(`${e.q} ${e.en ?? ''} (${e.nsl} languages): ${e.den ?? ''}`); },
    unknown: () => news,
  };
}

/** What a record of today is to a Wikidata id: the id that it carries, or the ids that a table joins to it. */
export type RecordKeys = { ids: Set<string>; byWikidata: Map<string, string>; joined: Map<string, string>; /** `met:141587` → the object with this number of its holder. */ byNumber?: Map<string, string>; /** The numbers of the articles on the documents shelf (`PMC3016289`). */ shelf?: Set<string>; /** The folders of research data that schema/imports.json uses or keeps for a page (`zenodo/medafricarbon`). */ data?: Set<string>; /** The folders of research data that schema/imports.json calls settled. */ settledData?: Set<string> };

// The must lists name subjects by Wikidata id. A record read from a book can
// stand for the same subject through the reader's evidence in gaps.subjects.
export function subjectReader(keys: RecordKeys, gaps: Pick<Gaps, 'subjects'>) {
  const subjects = new Map<string, string>();
  for (const [q, , id, why] of gaps.subjects) {
    if (q && id && keys.ids.has(id) && why?.trim()) subjects.set(q, id);
  }
  return (q: string): string | undefined => keys.byWikidata.get(q) ?? keys.joined.get(q) ?? subjects.get(q);
}

/** The problems of the list. Pure, for the test. */
export function gapProblems(gaps: Gaps, recs: RecordKeys): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const [i, r] of [...gaps.subjects, ...gaps.left].entries()) {
    const [q, name] = r;
    if (!(i < gaps.subjects.length ? /^Q\d+$/ : /^(?:Q\d+|[a-z]+:\d+)$/).test(q ?? '') || !name?.trim()) out.push(`${r.join(' | ')}: a row has a Wikidata id and a name`);
    if (seen.has(q!)) out.push(`${q} ${name}: two rows`);
    seen.add(q!);
  }
  for (const [q, name, id, why] of gaps.subjects) {
    if (!recs.ids.has(id ?? '')) { out.push(`${q} ${name}: there is no record ${id}. A well-known subject keeps its record; when it must go, write the reason in "left"`); continue; }
    if (recs.byWikidata.get(q!) !== id && recs.joined.get(q!) !== id && !why?.trim()) out.push(`${q} ${name}: the record ${id} does not carry this Wikidata id, and no table joins the two`);
  }
  for (const [q, name, why] of gaps.left) {
    if ((why ?? '').trim().length < 12) out.push(`${q} ${name}: no reason`);
    const id = recs.byWikidata.get(q!) ?? recs.joined.get(q!) ?? recs.byNumber?.get(q!);
    if (id) out.push(`${q} ${name}: the list says that it is left out, and ${id} is its record`);
  }
  const articles = new Set<string>();
  for (const [id, title, why] of gaps.articles ?? []) {
    if (!/^PMC\d+$/.test(id ?? '') || !title?.trim()) out.push(`${id} | ${title}: a row of an article has its number and its title`);
    if (articles.has(id!)) out.push(`${id}: two rows`);
    articles.add(id!);
    if ((why ?? '').trim().length < 12) out.push(`${id} ${title}: no reason`);
    if (/https?:|www\./.test(`${title} ${why}`)) out.push(`${id}: a row of an article that is left out carries no link`);
    if (recs.shelf?.has(id!)) out.push(`${id}: the list says that the article is left out, and it is on the documents shelf`);
  }
  for (const [province, name, why] of gaps.sites ?? []) {
    if (!recs.ids.has(province ?? '') || !name?.trim()) out.push(`${province} | ${name}: a row of a protected site has its province and its name`);
    if ((why ?? '').trim().length < 12) out.push(`${province} ${name}: no reason`);
  }
  const datasets = new Set<string>();
  for (const [path, title, why] of gaps.datasets ?? []) {
    if (!/^[a-z]+\/[a-z0-9-]+$/.test(path ?? '') || !title?.trim()) out.push(`${path} | ${title}: a row of research data has its folder and its title`);
    if (datasets.has(path!)) out.push(`${path}: two rows`);
    datasets.add(path!);
    if ((why ?? '').trim().length < 12) out.push(`${path} ${title}: no reason`);
    if (/https?:|www\./.test(`${title} ${why}`)) out.push(`${path}: a row of research data that is not used carries no link`);
    if (recs.data?.has(path!)) out.push(`${path}: the list says that the data are not used, and schema/imports.json names a use of them`);
  }
  // Each set has its own row in both lists, so that a new folder is never settled without a reason.
  for (const path of recs.settledData ?? []) if (!datasets.has(path)) out.push(`${path}: schema/imports.json calls the data settled, and no row of \`datasets\` gives the reason`);
  if (recs.settledData) for (const path of datasets) if (!recs.settledData.has(path) && !recs.data?.has(path)) out.push(`${path}: a row of \`datasets\` whose folder has no settled row in schema/imports.json`);
  const holders = new Set<string>();
  for (const h of gaps.holders ?? []) {
    if (!/^[a-z][a-z0-9-]*$/.test(h.holder ?? '') || !h.name?.trim()) out.push(`${h.holder} | ${h.name}: a row of a holder has its key and its name`);
    if (holders.has(h.holder)) out.push(`${h.holder}: two rows`);
    holders.add(h.holder);
    if ((h.reason ?? '').trim().length < 12) out.push(`${h.holder} ${h.name}: no reason`);
    if (![h.has?.rows, h.has?.tied, h.has?.pictures].every((n) => Number.isInteger(n) && n >= 0) || !h.has.rows) out.push(`${h.holder}: the figures are missing. Run node tools/ingest/objects/holder-gap.ts --write`);
    else if (h.has.tied) out.push(`${h.holder}: ${h.has.tied} of its rows are tied, so the holder is no gap: it needs a tool of its own`);
    if ([...(recs.byNumber?.keys() ?? [])].some((k) => k.startsWith(`${h.holder}:`))) out.push(`${h.holder}: the list says that the holder gives no object, and the museum has one of it`);
  }
  return out;
}
