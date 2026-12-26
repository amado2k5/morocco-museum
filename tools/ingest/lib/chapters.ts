// The records of the twenty-one chapters, from schema/periods.json.
import { CHAPTERS, chapterPrecision, yearText, type BoundarySource } from './chronology.ts';
import { withCareById } from './fixes.ts';
import type { Rec, Src } from './types.ts';

type Chapter = (typeof CHAPTERS)[number];
const PROV = { by: 'ingest/base', v: 1 };
const OWN = 'source/morocco-museum';
const key = (b?: BoundarySource): string | undefined => b?.periodo ?? b?.wikidata;

/**
 * The sources of the two boundary years of a chapter, as sources of the record. Each says in one sentence which
 * year it gives. When one period or one state gives both years, it is one source with one sentence.
 */
function boundaries(c: { shown_start?: string; src: { start?: BoundarySource; end?: BoundarySource } }): Src[] {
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

// The chapters. One whose account tells of painful history has its row in schema/record-fixes.json (`care`).
export const chapterRecords = (chapters: readonly Chapter[] = CHAPTERS): Rec[] => withCareById(chapters.map((c, i) => {
  const src: Src[] = [{ id: OWN, note: 'The cut of the story into chapters is the museum\'s own.' }];
  src.push(...boundaries(c));
  // Each year has the source that schema/periods.json names for it. Where the file names none, the year has none, and the check says so.
  const from = (b?: BoundarySource): { s?: number } => { const s = key(b) === undefined ? -1 : src.findIndex((x) => x.loc === key(b)); return s < 0 ? {} : { s }; };
  const first = c.shown_start ?? (c.start < -10000 ? `about ${(-c.start).toLocaleString('en-US')} years before our era` : yearText(c.start));
  const rec: Rec = {
    id: c.id, kind: 'chapter', label: c.label, desc: c.long,
    start: { y: c.start, p: c.deep ? 'millennium' : chapterPrecision(c.start), ...from(c.src.start) },
    ...(c.end !== null ? { end: { y: c.end, p: c.deep ? 'millennium' : chapterPrecision(c.end), ...from(c.src.end) } } : {}),
    rel: i > 0 ? [['follows', chapters[i - 1]!.id, { s: 0 }]] : [],
    facts: [{ k: 'years', v: `${first} to ${c.end === null ? 'the present' : yearText(c.end)}`, s: 0 }],
    x: { n: c.n, ...(c.deep ? { deep: true } : {}) },
    src, prov: PROV, imp: 1,
  };
  return rec;
}));
