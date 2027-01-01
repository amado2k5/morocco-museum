// The documents shelf: official documents and open articles that the museum cites as sources with pages (decisions D70, D75).
// `schema/documents.json` is the list. Pure functions, so that the ingest tool, the check and the tests share one
// definition. The books of the library are in library.ts, and tools/library/documents.py reads the files.
import { LOCATOR } from './documents.ts';
import { COPY, normaliseLicence } from './licence.ts';
import { isSlug } from './slug.ts';
import type { Fact, Rec } from './types.ts';

export interface OfficialDocument {
  slug: string;
  label: string;
  /** The kind of the record. An official document is a "document". */
  record?: 'article' | 'official-text' | 'dataset';
  /** What the document is: "report", "resolution". A web page that is nothing else has none. */
  type?: string;
  /** Who issued it; for an article the journal. */
  body: string;
  /** Articles only: the authors, the volume with the pages, the identifier, the XML that says all this. */
  authors?: string[];
  volume?: string;
  doi?: string;
  xml?: string;
  /** The record that the document belongs to. */
  of?: string;
  symbol: string | null;
  /** A day, a month ("2024-12") or a year, as the document gives it. */
  date: string | null;
  /** "last updated" where a web page prints the day of its last change and no date of its own. */
  date_is?: 'last updated';
  /** A PDF: the page that prints the symbol and the date, where the first page does not. */
  printed_on?: number;
  read: string;
  kind: 'pdf' | 'web-page' | 'wikitext' | 'xml' | 'geojson' | 'table';
  /** How a web page is read (tools/library/documents.py). */
  cut?: 'wikisource' | 'mjp-titles' | 'mjp-heads' | 'nature-sections' | 'boe' | 'un-treaty' | 'signed-post' | 'pmb-notice' | 'persee-page';
  /** Wikitext and web pages: the last words of the document in the file, where other matter follows. */
  ends?: string;
  /** The names of the pages, where the document has titles in the place of numbered pages. */
  parts?: string[];
  url: string;
  /** The path below $MUSEUM_RAW. */
  file: string;
  sha256: string;
  pages: number;
  lic: string;
  /** The licence statement of the manifest line, word for word, and the address that the line or the XML gives for it. */
  basis?: string;
  licence_url?: string;
  note?: string;
}

export const SHELF = 'documents';
/** What a record says when the manifest line names no address of the holder's statement. */
export const NO_ADDRESS = '; the manifest line gives no address of the statement of the holder';
const ENDINGS: Record<OfficialDocument['kind'], RegExp> = { pdf: /\.pdf$/, 'web-page': /\.html?$/, wikitext: /\.wikitext$/, xml: /\.xml$/, geojson: /\.geojson$/, table: /\.zip$/ };
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
/** Bodies whose name stands without "the". */
const NO_ARTICLE = new Set(['UN Web TV']);
/** Archives that give an article without the journal that printed it. */
const DEPOSITS = new Set(['Zenodo']);

/** The name of a document in the index and in `x.vols`: the folder of a file named original.*, else the file (`folder_of` in documents.py). */
export function folderOf(file: string): string {
  const at = file.lastIndexOf('/');
  return file.slice(at + 1).startsWith('original.') ? file.slice(0, at) : file;
}

/** A day of the calendar as [year, month, day], or null: 2023-02-30 is none. */
function dayOf(iso: unknown): [number, number, number] | null {
  const m = typeof iso === 'string' ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso) : null;
  if (!m) return null;
  const at = new Date(`${iso as string}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** A day, a month or a year as the parts that it has, or null. */
function dateOf(text: unknown): number[] | null {
  if (typeof text !== 'string') return null;
  if (/^\d{4}$/.test(text)) return [Number(text)];
  return /^\d{4}-\d\d$/.test(text) ? dayOf(`${text}-01`)?.slice(0, 2) ?? null : dayOf(text);
}

function words(iso: string): string {
  const d = dateOf(iso);
  if (!d) throw new Error(`"${iso}" is not a day such as 2024-10-01`);
  return [d[2], d[1] && MONTHS[d[1] - 1], d[0]].filter(Boolean).join(' ');
}

/** The sentence under the title, built from the parts: "Report of the …, S/2024/707, dated 1 October 2024." */
export function sentenceOf(d: OfficialDocument): string {
  if (d.record === 'article') {
    const [first, ...others] = d.authors!;
    const by = others.length > 1 ? `${first} and ${others.length} others` : d.authors!.join(' and ');
    return `Article by ${by}, ${DEPOSITS.has(d.body) ? 'deposited on' : 'published in'} ${d.body}${d.volume ? ` ${d.volume}` : ''}, ${words(d.date!)}.`;
  }
  const what = d.type ? d.type.charAt(0).toUpperCase() + d.type.slice(1) : 'Web page';
  return [
    `${what} of ${NO_ARTICLE.has(d.body) ? '' : 'the '}${d.body}`,
    ...(d.symbol ? [d.symbol] : []),
    ...(d.date ? [`${d.date_is ? `${d.date_is} on` : 'dated'} ${words(d.date)}`] : []),
    ...(d.kind !== 'pdf' ? [`read on ${words(d.read)}`] : []),
  ].join(', ') + '.';
}

export function officialRecord(d: OfficialDocument, by: string): Rec {
  const id = `source/${d.slug}`;
  const facts: Fact[] = [
    ...(d.record === 'article'
      ? [{ k: 'author', v: d.authors!.join(', '), s: 0 }, { k: DEPOSITS.has(d.body) ? 'deposited on' : 'published in', v: `${d.body}${d.volume ? ` ${d.volume}` : ''}`, s: 0 }, { k: 'DOI', v: d.doi!, s: 0 }]
      : [{ k: 'issued by', v: d.body, s: 0 }]),
    ...(d.licence_url ? [{ k: 'licence', v: d.licence_url, s: 0 }] : []),
    ...(d.symbol ? [{ k: 'symbol', v: d.symbol, s: 0 }] : []),
    ...(d.date ? [{ k: d.date_is ?? 'date', v: words(d.date), s: 0 }] : []),
    // A web page is one page for the citation checker, and has no pages for a reader.
    ...(d.kind === 'pdf' ? [{ k: 'pages', v: d.pages, s: 0 }] : []),
    { k: 'read on', v: words(d.read), s: 0 },
    ...(d.note ? [{ k: 'note', v: d.note, s: 0 }] : []),
  ];
  const day = d.date && !d.date_is ? dateOf(d.date) : null;
  return {
    id, kind: d.record ?? 'document', label: d.label, desc: sentenceOf(d),
    ...(day ? { start: { y: day[0]!, ...(day[1] ? { m: day[1] } : {}), ...(day[2] ? { d: day[2] } : {}), p: (['year', 'month', 'day'] as const)[day.length - 1]! } } : {}),
    facts, ...(d.of ? { rel: [['part_of', d.of, { s: 0 }]] as Rec['rel'] } : {}), lic: d.lic, page: d.url,
    x: {
      shelf: SHELF, vols: [{ v: '1', f: folderOf(d.file), ...(d.kind === 'pdf' ? { pdf: true } : {}) }],
      indexed: true, ...(d.kind === 'table' ? { table: true } : { pages: d.pages }), locator: LOCATOR[d.kind === 'table' ? 'table' : d.kind === 'pdf' ? 'pdf' : d.parts ? 'parts' : d.pages > 1 ? 'marks' : 'html'],
      ...(d.basis ? { basis: `harvest manifest: ${d.basis}${d.licence_url ? '' : NO_ADDRESS}` } : {}),
    },
    src: [{ id, url: d.url, at: d.read }], prov: { by, v: 1 }, imp: 3,
  };
}

/** The faults of the list alone. */
export function listProblems(list: OfficialDocument[], licences: Record<string, unknown>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const d of list) {
    const bad = (message: string) => out.push(`${d.slug}: ${message}`);
    if (!isSlug(d.slug)) bad('the slug is not legal');
    if (seen.has(d.slug)) bad('two entries have this slug');
    seen.add(d.slug);
    if (!d.label?.trim()) bad('no label');
    if (!d.body?.trim()) bad('no body: who issued the document?');
    if (!Object.hasOwn(ENDINGS, d.kind)) { bad(`the kind "${d.kind}" is not one of ${Object.keys(ENDINGS).join(', ')}`); continue; }
    if (d.record !== undefined && d.record !== 'article' && d.record !== 'official-text' && d.record !== 'dataset') bad(`the record kind "${String(d.record)}" is not article, official-text or dataset`);
    if (d.record === 'article') {
      if (!d.authors?.length || d.authors.some((a) => !a.trim())) bad('an article names its authors');
      if (!/^10\.\d{4,}\/\S+$/.test(d.doi ?? '')) bad(`"${d.doi}" is not a DOI`);
      if (!d.date) bad('an article has a date');
    } else if (d.authors || d.doi || d.volume || d.xml) bad('authors, doi, volume and xml are for an article');
    if ((d.kind === 'table') !== (d.record === 'dataset')) bad('a dataset is a table, and a table is a dataset');
    if (d.kind === 'pdf' && !d.type?.trim()) bad('a PDF needs a type, for example "report"');
    if (d.symbol === undefined) bad('no symbol: write null when the document has none');
    if (d.date !== null && !dateOf(d.date)) bad(`the date "${d.date}" is not a day such as 2024-10-01: write null when the document prints none`);
    if (d.date_is !== undefined && (d.date_is !== 'last updated' || !d.date)) bad('date_is may only be "last updated", beside a date');
    if (d.printed_on !== undefined && (d.kind !== 'pdf' || !Number.isInteger(d.printed_on) || d.printed_on < 2 || d.printed_on > d.pages || (!d.date && !d.symbol))) bad('`printed_on` is the page of a PDF, after the first, that prints the date or the symbol');
    if (!dayOf(d.read)) bad(`"read" is not a day: ${d.read}`);
    if (!URL.canParse(d.url) || new URL(d.url).protocol !== 'https:') bad(`the address is not an https address: ${d.url}`);
    // A file named original.* lies in a folder with the slug; any other lies where its manifest line says.
    if (!/^[^/]+\/.*[^/]$/.test(d.file) || d.file.split('/').includes('..') || !ENDINGS[d.kind].test(d.file)) bad(`the file is a path of the harvest that ends as a ${d.kind} does, not ${d.file}`);
    else if (folderOf(d.file) !== d.file && !folderOf(d.file).endsWith(`/${d.slug}`)) bad(`the file is in a folder with the slug ${d.slug}, not ${d.file}`);
    if (d.of !== undefined && !/^source\/[a-z0-9-]+$/.test(d.of)) bad(`"of" is the id of a source, not ${d.of}`);
    if ((d.cut !== undefined && d.kind !== 'web-page') || (d.ends !== undefined && ((d.kind !== 'wikitext' && d.kind !== 'web-page') || (d.cut !== undefined && d.cut !== 'signed-post')))) bad('`cut` is for a web page, and `ends` for wikitext, a signed post or an uncut web page');
    if (d.cut === 'signed-post' && (!d.ends || !d.date || d.pages !== 1)) bad('a signed post needs its signature, publication date and one page');
    if (d.parts && d.parts.length !== d.pages) bad(`there are ${d.parts.length} names of pages for ${d.pages} pages`);
    if (!/^[0-9a-f]{64}$/.test(d.sha256 ?? '')) bad('sha256 is not 64 hex digits');
    if (!Number.isInteger(d.pages) || (d.kind === 'table' ? d.pages !== 0 : d.pages < 1) || (d.kind !== 'pdf' && d.kind !== 'xml' && d.kind !== 'table' && !d.cut && d.pages !== 1)) bad(`"pages" is not right: ${d.pages}`);
    if (!Object.hasOwn(licences, d.lic)) bad(`"${d.lic}" is not a licence class`);
    if (d.lic !== 'official-cite' && !d.basis?.trim()) bad('no basis: copy the licence statement of the manifest line');
    if (COPY.has(d.lic) && d.basis?.trim() && !normaliseLicence(d.basis).copy) bad(`the class ${d.lic} allows copying, and the sentence of the manifest line does not: "${d.basis.slice(0, 160)}"`);
    if (d.licence_url !== undefined && !/^https?:\/\/\S+$/.test(d.licence_url)) bad(`the address of the licence is not an address: ${d.licence_url}`);
  }
  return out;
}

/**
 * The entries without a record of their kind, and the records of the shelf without an entry. A document that islam.museum owns
 * is no paper of this shelf: it stands here as it stands there, and the check `im` compares it with the copy.
 */
export function pairProblems(list: Pick<OfficialDocument, 'slug' | 'record'>[], records: Pick<Rec, 'id' | 'kind' | 'x' | 'own'>[]): string[] {
  const entries = new Map(list.map((d) => [`source/${d.slug}`, d.record ?? 'document']));
  const shelf = new Map(records.filter((r) => r.id.startsWith('source/') && ((r.kind === 'document' && r.own !== 'im') || r.x?.shelf === SHELF)).map((r) => [r.id, r.kind]));
  return [
    ...[...entries].filter(([id, kind]) => shelf.get(id) !== kind).map(([id, kind]) => `${id} is in the list and has no record of the kind "${kind}": run tools/ingest/documents.ts`),
    ...[...shelf].filter(([id]) => !entries.has(id)).map(([id, kind]) => `${id} is a record of the kind "${kind}" and is not in schema/documents.json`),
  ];
}
