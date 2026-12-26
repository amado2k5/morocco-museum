// The documents shelf: official documents that the museum cites as sources with pages (decision D70).
// `schema/documents.json` is the list. Pure functions, so that the ingest tool, the check and the tests share one
// definition. The books of the library are in library.ts, and tools/library/documents.py reads the files.
import { LOCATOR } from './documents.ts';
import { isSlug } from './slug.ts';
import type { Fact, Rec } from './types.ts';

export interface OfficialDocument {
  slug: string;
  label: string;
  /** What a PDF is: "report", "resolution". A web page has none. */
  type?: string;
  body: string;
  symbol: string | null;
  date: string | null;
  /** "last updated" where a web page prints the day of its last change and no date of its own. */
  date_is?: 'last updated';
  read: string;
  kind: 'pdf' | 'web-page';
  url: string;
  file: string;
  sha256: string;
  pages: number;
  lic: string;
  note?: string;
}

export const SHELF = 'documents';
/** The folder of the shelf on the harvest drive, as tools/library/documents.py names it in the index. */
const FOLDER = 'documents/official';
const FILE = { pdf: 'original.pdf', 'web-page': 'original.html' };
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
/** Bodies whose name stands without "the". */
const NO_ARTICLE = new Set(['UN Web TV']);

/** A day of the calendar as [year, month, day], or null: 2023-02-30 is none. */
function dayOf(iso: unknown): [number, number, number] | null {
  const m = typeof iso === 'string' ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso) : null;
  if (!m) return null;
  const at = new Date(`${iso as string}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function words(iso: string): string {
  const d = dayOf(iso);
  if (!d) throw new Error(`"${iso}" is not a day such as 2024-10-01`);
  return `${d[2]} ${MONTHS[d[1] - 1]} ${d[0]}`;
}

/** The sentence under the title, built from the parts: "Report of the …, S/2024/707, dated 1 October 2024." */
export function sentenceOf(d: OfficialDocument): string {
  const what = d.kind === 'web-page' ? 'Web page' : d.type!.charAt(0).toUpperCase() + d.type!.slice(1);
  return [
    `${what} of ${NO_ARTICLE.has(d.body) ? '' : 'the '}${d.body}`,
    ...(d.symbol ? [d.symbol] : []),
    ...(d.date ? [`${d.date_is ? `${d.date_is} on` : 'dated'} ${words(d.date)}`] : []),
    ...(d.kind === 'web-page' ? [`read on ${words(d.read)}`] : []),
  ].join(', ') + '.';
}

export function officialRecord(d: OfficialDocument, by: string): Rec {
  const id = `source/${d.slug}`;
  const facts: Fact[] = [
    { k: 'issued by', v: d.body, s: 0 },
    ...(d.symbol ? [{ k: 'symbol', v: d.symbol, s: 0 }] : []),
    ...(d.date ? [{ k: d.date_is ?? 'date', v: words(d.date), s: 0 }] : []),
    // A web page is one page for the citation checker, and has no pages for a reader.
    ...(d.kind === 'pdf' ? [{ k: 'pages', v: d.pages, s: 0 }] : []),
    { k: 'read on', v: words(d.read), s: 0 },
    ...(d.note ? [{ k: 'note', v: d.note, s: 0 }] : []),
  ];
  const day = d.date && !d.date_is ? dayOf(d.date) : null;
  return {
    id, kind: 'document', label: d.label, desc: sentenceOf(d),
    ...(day ? { start: { y: day[0], m: day[1], d: day[2], p: 'day' as const } } : {}),
    facts, lic: d.lic, page: d.url,
    x: {
      shelf: SHELF, vols: [{ v: '1', f: `${FOLDER}/${d.slug}`, ...(d.kind === 'pdf' ? { pdf: true } : {}) }],
      indexed: true, pages: d.pages, locator: LOCATOR[d.kind === 'pdf' ? 'pdf' : 'html'],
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
    if (!(d.kind in FILE)) { bad(`the kind "${d.kind}" is not pdf or web-page`); continue; }
    if (d.kind === 'pdf' && !d.type?.trim()) bad('a PDF needs a type, for example "report"');
    if (d.symbol === undefined) bad('no symbol: write null when the document has none');
    if (d.date !== null && !dayOf(d.date)) bad(`the date "${d.date}" is not a day such as 2024-10-01: write null when the document prints none`);
    if (d.date_is !== undefined && (d.date_is !== 'last updated' || !d.date)) bad('date_is may only be "last updated", beside a date');
    if (!dayOf(d.read)) bad(`"read" is not a day: ${d.read}`);
    if (!URL.canParse(d.url) || new URL(d.url).protocol !== 'https:') bad(`the address is not an https address: ${d.url}`);
    if (d.file !== `${d.slug}/${FILE[d.kind]}`) bad(`the file is ${d.slug}/${FILE[d.kind]}, not ${d.file}`);
    if (!/^[0-9a-f]{64}$/.test(d.sha256 ?? '')) bad('sha256 is not 64 hex digits');
    if (!Number.isInteger(d.pages) || d.pages < 1 || (d.kind === 'web-page' && d.pages !== 1)) bad(`"pages" is not right: ${d.pages}`);
    if (!Object.hasOwn(licences, d.lic)) bad(`"${d.lic}" is not a licence class`);
  }
  return out;
}

/** The entries without a record, and the records of the kind "document" without an entry. */
export function pairProblems(list: Pick<OfficialDocument, 'slug'>[], records: Pick<Rec, 'id' | 'kind'>[]): string[] {
  const entries = new Set(list.map((d) => `source/${d.slug}`));
  const documents = new Set(records.filter((r) => r.id.startsWith('source/') && r.kind === 'document').map((r) => r.id));
  return [
    ...[...entries].filter((id) => !documents.has(id)).map((id) => `${id} is in the list and has no record of the kind "document": run tools/ingest/documents.ts`),
    ...[...documents].filter((id) => !entries.has(id)).map((id) => `${id} is a record of the kind "document" and is not in schema/documents.json`),
  ];
}
