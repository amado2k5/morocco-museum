// The terms of the open data. The museum's own work on a record is CC0. A record that is made from a dataset
// which asks for credit keeps that duty, and a record from a database under the ODbL stays under the ODbL. So the terms of a
// data file follow from the data sources that its records name: nothing here is written by hand, and a new
// source changes the statement on the day its records arrive.
import { hiddenPictures } from '../../tools/media/lib/withheld.ts';
import type { R, Store } from './store.ts';

/** Sources that give data (a dataset, the open data of a museum). A book or an article that a record cites is not one. */
const DATA_KINDS = new Set(['dataset', 'museum-collection']);

export type Terms = 'cc0' | 'by' | 'by-sa' | 'odbl';
/** The class of a source under the other share-alike licence that the data files have a rule for. */
const BY_SA = 'cc-by-sa';

/** The data sources of a record. */
export function dataSources(store: Store, r: R, own = false): R[] {
  const out: R[] = [];
  // `own`: without the sources of a layer, which is no part of the record in the open data.
  for (const s of own ? r.src.slice(0, r.ownSrc) : r.src) {
    const x = store.byId.get(s.id);
    // The record that describes a source names itself; it is the museum's own text, not data of that source.
    if (x && x !== r && DATA_KINDS.has(x.kind) && !out.includes(x)) out.push(x);
  }
  return out;
}

/** The page of an exact licence. A name that is not here, of a source that gives no address for it, is shown without a link. */
const EXACT_URL: Record<string, string> = {
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 3.0 IGO': 'https://creativecommons.org/licenses/by/3.0/igo/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'ODbL 1.0': 'https://opendatacommons.org/licenses/odbl/1-0/',
};

/** The licence of a source with the page of that licence, for a link. */
export function licenceOf(store: Store, source: R): { label: string; url?: string } | undefined {
  const x = source.x as { terms?: string; terms_url?: string } | undefined;
  // The address that the source itself gives for its licence comes first: the name is the source's own wording.
  if (x?.terms) return { label: x.terms, url: x.terms_url ?? EXACT_URL[x.terms] };
  const cls = source.lic ? store.schema.licences[source.lic] : undefined;
  return cls ? { label: cls.label, url: cls.url } : undefined;
}

/** The licence of a source in words: the exact one where the museum has read it (`x.terms`), else the class. */
export function licenceName(store: Store, source: R): string {
  const exact = (source.x as { terms?: string } | undefined)?.terms;
  return exact ?? (source.lic ? store.schema.licences[source.lic]?.label : undefined) ?? '';
}

/** The terms that a record carries: share-alike (ODbL) before credit (CC BY and the like) before none (CC0). */
export function termsOf(store: Store, r: R): Terms {
  const sources = dataSources(store, r, true);
  const lics = sources.map((s) => (s.lic ? store.schema.licences[s.lic] : undefined));
  // The data files have a rule for two share-alike licences. Another one must not pass as credit only, and a record cannot keep both.
  const other = sources.find((s) => s.lic && s.lic !== 'odbl' && s.lic !== BY_SA && store.schema.licences[s.lic]?.share_alike);
  if (other) throw new Error(`${r.id}: the data source ${other.id} is under a share-alike licence (${other.lic}) that the data files have no rule for`);
  const odbl = sources.find((s) => s.lic === 'odbl'), bySa = sources.find((s) => s.lic === BY_SA);
  if (odbl && bySa) throw new Error(`${r.id}: made from ${odbl.id} (ODbL) and from ${bySa.id} (CC BY-SA): one record cannot keep both licences`);
  if (odbl) return 'odbl';
  if (bySa) return 'by-sa';
  if (lics.some((l) => l?.attribution)) return 'by';
  return 'cc0';
}

export type DataFile = {
  cls: string;
  /** The name of the file under /data/. */
  name: string;
  terms: Terms;
  /** The licence in words: "CC0 1.0", "ODbL 1.0", or the licences of the sources to credit ("CC BY 3.0 and CC BY 4.0"). */
  licence: string;
  ids: Set<string>;
  /** The data sources that ask for credit, with the number of records of this file that name each. */
  credit: { source: R; records: number }[];
};

const filesOf = new WeakMap<Store, DataFile[]>();
const lineOf = new WeakMap<Store, string>();

/**
 * The data files of the museum: for each class one file, a second one for its records under the ODbL, and a third one for those
 * from a source under CC BY-SA. A file
 * with a record that asks for credit has the licences of those sources; the credit list names each source.
 */
export function dataFiles(store: Store): DataFile[] {
  const known = filesOf.get(store);
  if (known) return known;
  const files: DataFile[] = [];
  filesOf.set(store, files);
  const hidden = hiddenPictures(store.byId.values());
  for (const cls of [...store.byClass.keys()].sort()) {
    // A story is a text file of content/, and not a line of data/: the data files do not hold it.
    if (cls === 'story') continue;
    const main: DataFile = { cls, name: `${cls}.jsonl.gz`, terms: 'cc0', licence: 'CC0 1.0', ids: new Set(), credit: [] };
    const odbl: DataFile = { cls, name: `${cls}-odbl.jsonl.gz`, terms: 'odbl', licence: 'ODbL 1.0', ids: new Set(), credit: [] };
    const bySa: DataFile = { cls, name: `${cls}-by-sa.jsonl.gz`, terms: 'by-sa', licence: '', ids: new Set(), credit: [] };
    const count = new Map<DataFile, Map<R, number>>([[main, new Map()], [odbl, new Map()], [bySa, new Map()]]);
    for (const r of store.byClass.get(cls)!) {
      // A picture that no page shows is no line of the open data: the line would give its id, the name of its files and its address.
      if (hidden.has(r.id)) continue;
      const terms = termsOf(store, r);
      const f = terms === 'odbl' ? odbl : terms === 'by-sa' ? bySa : main;
      f.ids.add(r.id);
      if (terms === 'by') main.terms = 'by';
      for (const s of dataSources(store, r, true)) {
        const l = s.lic ? store.schema.licences[s.lic] : undefined;
        if (l?.attribution) count.get(f)!.set(s, (count.get(f)!.get(s) ?? 0) + 1);
      }
    }
    for (const f of [main, odbl, bySa]) {
      f.credit = [...count.get(f)!].map(([source, records]) => ({ source, records })).sort((a, b) => b.records - a.records || (a.source.id < b.source.id ? -1 : 1));
      if (f.terms === 'by') f.licence = [...new Set(f.credit.map((c) => licenceName(store, c.source)))].sort().join(' and ');
      // The records of this file keep the share-alike licence of their source. What asks for credit only is in the credit list.
      if (f.terms === 'by-sa') f.licence = [...new Set(f.credit.filter((c) => c.source.lic === BY_SA).map((c) => licenceName(store, c.source)))].sort().join(' and ');
      if (f.ids.size) files.push(f);
    }
  }
  return files;
}

/** One sentence that is true today: which terms the data files have. */
export function dataTermsLine(store: Store): string {
  const known = lineOf.get(store);
  if (known) return known;
  const line = termsLine(store);
  lineOf.set(store, line);
  return line;
}

/**
 * The sources under the ODbL that the records of these files are made from, the one with the most records first.
 * The museum names them: a sentence that names one database by hand is false on the day a second one arrives.
 */
export const odblSources = (store: Store, files: DataFile[] = dataFiles(store)): R[] => shareAlikeSources('odbl', files);
/** The same for the sources under CC BY-SA. */
export const bySaSources = (store: Store, files: DataFile[] = dataFiles(store)): R[] => shareAlikeSources('by-sa', files);
function shareAlikeSources(terms: 'odbl' | 'by-sa', files: DataFile[]): R[] {
  const records = new Map<R, number>();
  for (const f of files) {
    if (f.terms !== terms) continue;
    for (const c of f.credit) if (c.source.lic === (terms === 'odbl' ? 'odbl' : BY_SA)) records.set(c.source, (records.get(c.source) ?? 0) + c.records);
  }
  return [...records].sort((a, b) => b[1] - a[1] || (a[0].id < b[0].id ? -1 : 1)).map(([source]) => source);
}

/** The names of some sources in a sentence: "A", "A and B", "A and 2 other sources". */
export function sourceNames(sources: R[]): string {
  if (sources.length <= 2) return sources.map((s) => s.label).join(' and ');
  return `${sources[0].label} and ${sources.length - 1} other sources`;
}

function termsLine(store: Store): string {
  const files = dataFiles(store);
  const has = (t: Terms) => files.some((f) => f.terms === t);
  if (!has('by') && !has('odbl') && !has('by-sa')) return 'Data: CC0.';
  return `Data: CC0${has('by') ? '; records from sources that ask for credit are CC BY' : ''}${has('odbl') ? `; records from ${sourceNames(odblSources(store, files))} are ODbL` : ''}${has('by-sa') ? `; records from ${sourceNames(bySaSources(store, files))} are CC BY-SA` : ''}.`;
}
