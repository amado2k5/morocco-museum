// The records that come from the schema files: the twenty-one chapters, the fourteen lands, the eight doors, the
// sources and the holders. Run it first; every other ingest tool points to these records.
//
//   node tools/ingest/base.ts
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chapterRecords } from './lib/chapters.ts';
import { withCareOfSchema } from './lib/fixes.ts';
import { turnRelations } from './lib/turn-relations.ts';
import { turns } from '../../site/lib/turns.ts';
import { writeShards } from './lib/jsonl.ts';
import { classOf } from './lib/types.ts';
import { fromZip, worldBankFacts } from './lib/world-bank.ts';
import { RAW, ROOT } from './lib/paths.ts';
import type { Rec, Src } from './lib/types.ts';

const splitByClass = (recs: Rec[]): [Rec[], Rec[], Rec[]] => [recs.filter((r) => classOf(r.id) === 'period'), recs.filter((r) => classOf(r.id) === 'land'), recs.filter((r) => classOf(r.id) === 'door')];
const read = (name: string) => JSON.parse(readFileSync(join(ROOT, 'schema', name), 'utf8'));
const PROV = { by: 'ingest/base', v: 1 };
const OWN = 'source/morocco-museum';

const chapterRecs: Rec[] = chapterRecords();
// The chapter of today has five figures of the World Bank, from the file of the harvest (work order 06, rule 16).
const BANK = 'modern/world-bank/wdi-morocco-all-indicators.zip';
if (!existsSync(join(RAW, BANK))) throw new Error(`${join(RAW, BANK)} is missing: run this tool with MUSEUM_RAW on the harvest`);
const today = chapterRecs.find((r) => r.id === 'period/morocco-today')!;
const bank = worldBankFacts(fromZip(readFileSync(join(RAW, BANK)), 'API_MAR_'), today.src.length);
today.facts = [...(today.facts ?? []), ...bank.facts];
today.src = [...today.src, ...bank.src];

// What the Turns say of a chapter: where its power rose, where it sat and what it reached, each with its page (schema/turns.json).
// What was held in part is on the tile map alone: an edge would say more than the source.
for (const r of chapterRecs) {
  const said = turnRelations(r.src, turns().get(r.id));
  if (said.rel.length) { r.rel = [...(r.rel ?? []), ...said.rel]; r.src = said.src; }
}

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
    ...(d.ar_source ? [d.ar_source as Src] : d.wikidata ? [{ id: 'source/wikidata', loc: d.wikidata, url: `https://www.wikidata.org/wiki/${d.wikidata}`, ...(d.ar_note ? { note: d.ar_note } : {}) } as Src] : [])],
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
