// The records that come from the schema files: the twenty-one chapters, the fourteen lands, the eight doors, the
// sources and the holders. Run it first; every other ingest tool points to these records.
//
//   node tools/ingest/base.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHAPTERS, chapterPrecision, yearText, type BoundarySource } from './lib/chronology.ts';
import { withCareOfSchema } from './lib/fixes.ts';
import { writeShards } from './lib/jsonl.ts';
import { classOf } from './lib/types.ts';
import { ROOT } from './lib/paths.ts';
import type { Rec, Src } from './lib/types.ts';

const splitByClass = (recs: Rec[]): [Rec[], Rec[], Rec[]] => [recs.filter((r) => classOf(r.id) === 'period'), recs.filter((r) => classOf(r.id) === 'land'), recs.filter((r) => classOf(r.id) === 'door')];
const read = (name: string) => JSON.parse(readFileSync(join(ROOT, 'schema', name), 'utf8'));
const PROV = { by: 'ingest/base', v: 1 };
const OWN = 'source/morocco-museum';

/**
 * The sources of the two boundary years of a chapter, as sources of the record. Each says in one sentence which
 * year it gives. When one period or one state gives both years, it is one source with one sentence.
 */
function boundaries(c: { shown_start?: string; src: { start?: BoundarySource; end?: BoundarySource } }): Src[] {
  const key = (b?: BoundarySource) => b?.periodo ?? b?.wikidata;
  const name = (b: BoundarySource) => `“${b.label}”${b.authority ? ` (${b.authority})` : ''}`;
  const more = (b: BoundarySource) => (b.note ? ` ${b.note}${/[.!?]$/.test(b.note) ? '' : '.'}` : '');
  const src = (b: BoundarySource, note: string): Src[] =>
    (b.periodo ? [{ id: 'source/periodo', loc: b.periodo, url: `http://n2t.net/ark:/99152/${b.periodo}`, note }]
      : b.wikidata ? [{ id: 'source/wikidata', loc: b.wikidata, url: `https://www.wikidata.org/wiki/${b.wikidata}`, note }] : []);
  const { start, end } = c.src;
  if (start && end && key(start) && key(start) === key(end)) {
    return src(start, `The first and the last year of the chapter are those of ${name(start)}.${more(start)}${end.note !== start.note ? more(end) : ''}`);
  }
  // The first chapter shows no first year ("to about 9,000 years ago"): its page must not say that it has one.
  const first = (b: BoundarySource) => (c.shown_start
    ? `The museum gives this chapter no first year. To keep the chapters in order, its record carries the first year of ${name(b)}.${more(b)}`
    : `The first year of the chapter is taken from ${name(b)}.${more(b)}`);
  return [...(start ? src(start, first(start)) : []),
    ...(end ? src(end, `The last year of the chapter is taken from ${name(end)}.${more(end)}`) : [])];
}

// The chapters.
const chapterRecs: Rec[] = CHAPTERS.map((c, i) => {
  const src: Src[] = [{ id: OWN, note: 'The cut of the story into chapters is the museum\'s own.' }];
  src.push(...boundaries(c));
  const first = c.shown_start ?? (c.start < -10000 ? `about ${(-c.start).toLocaleString('en-US')} years before our era` : yearText(c.start));
  const rec: Rec = {
    id: c.id, kind: 'chapter', label: c.label, desc: c.long,
    start: { y: c.start, p: c.deep ? 'millennium' : chapterPrecision(c.start) },
    ...(c.end !== null ? { end: { y: c.end, p: c.deep ? 'millennium' : chapterPrecision(c.end) } } : {}),
    rel: i > 0 ? [['follows', CHAPTERS[i - 1]!.id]] : [],
    facts: [{ k: 'years', v: `${first} to ${c.end === null ? 'the present' : yearText(c.end)}`, s: 0 }],
    x: { n: c.n, ...(c.deep ? { deep: true } : {}) },
    src, prov: PROV, imp: 1,
  };
  return rec;
});

// The lands.
const landFile = read('lands.json') as { lands: any[]; quarters: { id: string; label: string }[] };
const landRecs: Rec[] = landFile.lands.map((l: any) => ({
  id: l.id, kind: 'land', label: l.label, desc: l.note,
  facts: [{ k: 'quarter', v: landFile.quarters.find((q) => q.id === l.quarter)!.label, s: 0 }],
  x: { order: l.order, short: l.short, quarter: l.quarter, provinces: l.provinces.map((p: { wikidata: string }) => p.wikidata) },
  ...(l.territory_note ? { flags: ['western-sahara'] } : {}),
  src: [{ id: OWN, note: 'The lands and their edges are a choice of the museum. A land is a natural and historical region, not an administrative one.' }],
  prov: PROV, imp: 1,
}) satisfies Rec);

// The doors.
const doorRecs: Rec[] = (read('doors.json').doors as any[]).map((d) => ({
  id: d.id, kind: 'door', label: d.label, desc: d.line,
  ...(d.ar ? { names: [{ t: d.ar as string, lang: 'ar', s: 1 }] } : {}),
  ...(d.wikidata ? { ext: { wikidata: d.wikidata as string } } : {}),
  x: { order: d.order, plural: d.plural, kinds: d.kinds },
  src: [{ id: OWN, note: 'The eight doors are a choice of the museum.' },
    ...(d.wikidata ? [{ id: 'source/wikidata', loc: d.wikidata, url: `https://www.wikidata.org/wiki/${d.wikidata}`, ...(d.ar_note ? { note: d.ar_note } : {}) } as Src] : [])],
  prov: PROV, imp: 1,
}) satisfies Rec);

// One whose account tells of painful history has its row in schema/record-fixes.json (`care`).
const [periods, lands, doors] = splitByClass(withCareOfSchema([...chapterRecs, ...landRecs, ...doorRecs]));

// The sources.
const sources: Rec[] = read('sources.json').sources.map((s: any) => ({
  id: s.id, kind: s.kind, label: s.label, desc: s.desc, lic: s.lic, page: s.url,
  facts: [...(s.facts ?? []).map(([k, v]: [string, string | number]) => ({ k, v })), { k: 'publisher', v: s.publisher }],
  // The exact licence, as the source states it, where the museum has read it (schema/sources.json, "terms").
  // `terms_url` is the address that the source gives for it; without one the site links the licences that it knows.
  ...(s.terms ? { x: { terms: s.terms, ...(s.terms_url ? { terms_url: s.terms_url } : {}), ...(s.credit ? { credit: s.credit } : {}) } } : {}),
  src: [{ id: s.id, url: s.url }], prov: PROV, imp: 2,
}) satisfies Rec);

// The holders.
const holders: Rec[] = read('holders.json').holders.map((h: any) => ({
  // The line under the name is a sentence, as on every record: "Museum in New York." A row names the country (`country`)
  // only where its source does, and may say
  // what the holder is (`what`: "Library", "Archive") where it is no museum.
  id: h.id, kind: 'museum', label: h.label, desc: `${h.what ?? 'Museum'} in ${[h.city, h.country].filter(Boolean).join(', ')}.`, page: h.url,
  ...(h.geo ? { geo: h.geo as [number, number] } : {}),
  // What the holder says of its open pictures and records, in plain words (`licence`).
  // The row names the one source of what it says.
  facts: [{ k: 'city', v: h.city, s: 0 }, ...(h.country ? [{ k: 'country', v: h.country as string, s: 0 }] : []), ...(h.licence ? [{ k: 'open access', v: h.licence as string, s: 0 }] : [])],
  // A holder that the stored copy of Wikidata does not have gets no id.
  ...(h.wikidata ? { ext: { wikidata: h.wikidata as string } } : {}),
  src: [{ id: h.source }], prov: PROV, imp: 2,
}) satisfies Rec);

// Records whose source is a book of the library (schema/book-records.json).
const books = new Map<string, Rec[]>();
for (const r of read('book-records.json').records as Omit<Rec, 'prov'>[]) {
  const cls = classOf(r.id);
  books.set(cls, [...(books.get(cls) ?? []), { ...r, prov: PROV }]);
}
for (const [cls, recs] of books) console.log(`${cls} from books ${writeShards(cls, 'books', recs)}`);

console.log(`periods ${writeShards('period', 'schema', periods)}, lands ${writeShards('land', 'schema', lands)}, doors ${writeShards('door', 'schema', doors)}, ` +
  `sources ${writeShards('source', 'schema', sources)}, holders ${writeShards('holder', 'schema', holders)}`);
