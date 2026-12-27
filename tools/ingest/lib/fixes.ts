// The repairs of single records (schema/record-fixes.json), each with its evidence.
//
// A fault that many records share is repaired by a rule in the ingest tools. What is left is a statement of the
// stored Wikidata that a source of the museum shows to be wrong, a label that takes a side in a dispute of today, two
// records of two sources that are one thing, and a date that only a book gives. Every row names its entity and the
// label that the stored file has. A row that finds nothing stops the run: a repair that no longer applies must be
// looked at, and not carried along (lesson `identifiers-from-tools`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';
import type { DateV, Rec, Src } from './types.ts';

export type PartiesRow = { wikidata: string; label: string; sides: [string, string][][]; src: Src; says: string };
/** `in`: only in the events that are part of this one. */
export type PartyOfRow = { wikidata: string; label: string; in?: string; pred: string; target: string; src: Src; says: string };

export type FixFile = {
  about: string;
  /** Wikidata id, label, property or 'desc', value in the stored file, evidence. */
  leftOut: string[][];
  /** Wikidata id, label, the unit that the source names (P131), the unit that holds it, the label of that unit, evidence: a thing whose point lies far from its unit. */
  within?: string[][];
  /** Wikidata id, label of the source, label of the record, reason. */
  labels: string[][];
  /** Wikidata id, label of the source, the words that a statement with this value prints, reason. */
  words: string[][];
  /** The two sides of a war, from a page that was read, where its entity names no party: a record, or a Wikidata id with its label. */
  parties: PartiesRow[];
  /** The record of the museum that a party without a record is, or is tied to. */
  partyOf: PartyOfRow[];
  /** Two parties that stood on one side: the id and the label of each, reason. */
  oneSide: string[][];
  /** Wikidata id, label, description of the source, description of the record, evidence. */
  descs: string[][];
  /** Dates that the stored Wikidata does not have, or has wrong (then `leftOut` names the wrong one), from a book; or the right date for a record of islam.museum (`im`), or `null` where that record has the date of a namesake. */
  dates: { wikidata?: string; im?: string; label: string; start?: DateV | null; end?: DateV | null; src: Src; says: string }[];
  /** Wikidata id (or the id of a record that has none), label, the kinds of the care notice (docs/editorial/frames.md, frame 4), reason; the record, where the entity has two. */
  care?: string[][];
  /** Wikidata id and label of an event, Wikidata id and label of the region that its statement names, the land of the museum, reason. */
  eventIn?: string[][];
  /** Relations that the stored Wikidata does not have, from a page of a book. `target` is a Wikidata id or a record. */
  rels: { wikidata: string; label: string; pred: string; target: string; targetLabel: string; alone?: boolean; src: Src; says: string }[];
  /** Names that the stored Wikidata does not have, from a page of a book or from another language of Wikidata: the owner of a numbered tomb. */
  names: { wikidata: string; label: string; name: string; src: Src; says: string }[];
  /** Another year (or, with `day`, another day of the same year) for a date of a record of islam.museum (`im`) or of Wikidata: it stands in the note of the date. */
  notes: { im?: string; wikidata?: string; label: string; at: 'start' | 'end'; year: number; day?: string; note: string; src: Src; says: string }[];
  /** Id at islam.museum (or "*" for every record), words of the text there, words here, reason, and a source that goes with the words. */
  texts: string[][];
  /** Id at islam.museum, label there, Wikidata id, label there, evidence; and the id that islam.museum gives, where Wikidata has two entities for the person. */
  wikidataOf: string[][];
  /** Id at islam.museum, label there, id at islam.museum of the record that stays, evidence: two records there for one thing. */
  imSame: string[][];
  /** Id at islam.museum, Wikidata id, label there, evidence: one person, though the years of life of the two differ widely. */
  onePerson: string[][];
  /** A point of the stored Wikidata that is wrong: the id, the label, the point there, the right point (latitude, longitude), the id of the place in Pleiades that has it, evidence. */
  points: string[][];
  /** Wikidata id, label, Pleiades id, title there, evidence. */
  pleiadesOf: string[][];
  /** Wikidata id, label, a Tifinagh form of the source that is a true other name of the place, evidence. */
  tifinagh: string[][];
  arabic: string[][];
  /** A place of islam.museum that names no identifier: its id and label there, the record here, evidence. */
  imPlaces: string[][];
  /** What this museum adds to a record of islam.museum where the rule reads the links wrongly: the id there, the label there, the line of the tie, the reason. */
  ties: string[][];
  /** The same for the chapter: the id there, the label there, the chapter, the reason. */
  chapters: string[][];
  /** The same for a flag of schema/flags.json: the id there, the label there, the flag, the reason. The care notice stands with its kinds: "care: violence, famine". */
  flags: string[][];
  /** Former id, id today. */
  former: string[][];
};

/** The record with the kinds of the care notice that its row of `care` names, beside those that it has. A fifth value is the one record that takes them, where an entity has two (a state and its house). */
export function withCare(rec: Rec, row: string[] | undefined): Rec {
  const more = row?.[2]?.split(',').map((k) => k.trim()).filter(Boolean) ?? [];
  if (!more.length || (row![4] && row![4] !== rec.id)) return rec;
  const had = Array.isArray(rec.x?.care) ? rec.x.care as string[] : [];
  return { ...rec, flags: [...new Set([...(rec.flags ?? []), 'care'])], x: { ...rec.x, care: [...new Set([...had, ...more])] } };
}

/** True for a row of `care` that names a record by its id, because the record has no Wikidata id (a chapter). */
export const isRecordRow = (row: string[]): boolean => row[0]!.includes('/');
/** The records with the care notice of the rows that name them by id. A row that finds no record, or another label, stops the run. */
export function withCareById(recs: Rec[], rows: string[][] = fixesFile().care ?? []): Rec[] {
  const byId = new Map(rows.filter(isRecordRow).map((r) => [r[0]!, r]));
  const at = new Map(recs.map((r) => [r.id, r]));
  for (const [id, row] of byId) {
    const rec = at.get(id);
    if (!rec) throw new Error(`schema/record-fixes.json (care): no record is ${id} "${row[1]}"`);
    if (rec.label !== row[1]) throw new Error(`schema/record-fixes.json (care) calls ${id} "${row[1]}"; the record is "${rec.label}"`);
    if (rec.ext?.wikidata) throw new Error(`schema/record-fixes.json (care): ${id} has the Wikidata id ${rec.ext.wikidata}; the row names that id`);
  }
  return recs.map((r) => withCare(r, byId.get(r.id)));
}

/** The rows by id for the records of these classes: each tool takes the rows of the classes that it writes. */
export const careRowsOf = (classes: readonly string[], rows: string[][] = fixesFile().care ?? []): string[][] => rows.filter((r) => isRecordRow(r) && classes.includes(r[0]!.split('/')[0]!));

/** The same for the records of the schema files: the chapters and the lands by their id, and a door that has a Wikidata id by that id. */
export function withCareOfSchema(recs: Rec[], rows: string[][] = fixesFile().care ?? []): Rec[] {
  const byEntity = new Map(rows.filter((r) => !isRecordRow(r)).map((r) => [r[0]!, r]));
  // The Wikidata and object tools check the rows of the records they write.
  return withCareById(recs, rows.filter((r) => !r[0]!.startsWith('group/') && !r[0]!.startsWith('object/'))).map((r) => withCare(r, r.ext?.wikidata ? byEntity.get(r.ext.wikidata) : undefined));
}

let file: FixFile | undefined;
export function fixesFile(): FixFile {
  return file ??= JSON.parse(readFileSync(join(ROOT, 'schema', 'record-fixes.json'), 'utf8')) as FixFile;
}

type Entity = { ar?: string; aar?: string[]; aen?: string[]; q: string; en?: string; den?: string; dar?: string; c: Record<string, unknown[]> };

const plain = (item: unknown): unknown => {
  const v = item && typeof item === 'object' && !Array.isArray(item) && 'v' in item ? (item as { v: unknown }).v : item;
  if (Array.isArray(v)) return v.join(',');
  return v && typeof v === 'object' && 't' in v ? (v as { t: string }).t : v;
};
const count = (text: string, re: RegExp): number => (text.match(re) ?? []).length;

/** True for a description that is written in Arabic letters: the English field of the source sometimes holds one. */
export const isArabicText = (text: string): boolean => count(text, /\p{Script=Arabic}/gu) > count(text, /\p{Script=Latin}/gu);

/**
 * The first sentence of the other record's description, when it says more than the one that the record has: none at all, or
 * a few words with no name of its own ("Temple", "Archaeological site in Morocco"). "An ancient place, cited: BAtlas …" says nothing.
 */
export function betterLine(own: string | undefined, other: string | undefined): string | undefined {
  if (!other || /^An ancient place, cited/.test(other)) return undefined;
  const line = other.split(/(?<=[\p{L}\d]\.)\s+(?=\p{Lu})/u)[0]!.trim();
  return (own ?? '').split(/\s+/).filter(Boolean).length <= 5 && line.split(/\s+/).length > 5 ? line : undefined;
}

/** A description that says only what kind of thing it is and on which continent: "building in Africa". */
export const SAYS_ONLY_A_CONTINENT = /^[\p{L} -]{2,40} in (?:north |northern |north-?east(?:ern)? )?africa$/iu;

/** Whether a statement has a qualifier with one value: an entity, or a time as the stored file writes it. */
function qualifierIs(x: unknown, prop: string, value: string): boolean {
  const q = (x as { q?: Record<string, unknown> } | null)?.q?.[prop];
  return q !== undefined && !Array.isArray(q) && (typeof q === 'object' && q !== null ? (q as { t?: string }).t : q) === value;
}

/**
 * The relations that a page of a book gives to an entity (`rels`). `of` gives those of one entity, `done` stops the run
 * when a row found no entity.
 */
export function relReader(rows: FixFile['rels'] = fixesFile().rels) {
  const used = new Set<FixFile['rels'][number]>();
  return {
    of(e: { q: string; en?: string }): FixFile['rels'] {
      return rows.filter((r) => r.wikidata === e.q).map((r) => {
        if (r.label !== e.en) throw new Error(`schema/record-fixes.json (rels) calls ${e.q} "${r.label}"; the stored file has "${e.en}"`);
        used.add(r);
        return r;
      });
    },
    done(): void {
      for (const r of rows) if (!used.has(r)) throw new Error(`schema/record-fixes.json (rels): no record that takes a relation is ${r.wikidata} "${r.label}"`);
    },
  };
}

/** Puts a thing in the unit that holds it (`within`). `apply` runs over every entity; `done` stops the run when a row found nothing. */
export function withinReader(rows: string[][] = fixesFile().within ?? []) {
  const byQ = new Map(rows.map((r) => [r[0]!, r])), holders = new Map(rows.map((r) => [r[3]!, r[4]!]));
  const used = new Set<string>(), read = new Set<string>();
  return {
    apply(e: Entity): void {
      if (holders.has(e.q)) {
        if (e.en !== holders.get(e.q)) throw new Error(`schema/record-fixes.json (within) calls ${e.q} "${holders.get(e.q)}"; the stored file has "${e.en}"`);
        read.add(e.q);
      }
      const row = byQ.get(e.q);
      if (!row) return;
      if (e.en !== row[1]) throw new Error(`schema/record-fixes.json (within) expects the label "${row[1]}" for ${e.q}; the stored file has "${e.en}"`);
      if (!(e.c.P131 ?? []).some((x) => plain(x) === row[2])) return;
      e.c.P131 = [row[3]!];
      used.add(e.q);
    },
    done(): void {
      for (const r of rows) {
        if (!used.has(r[0]!)) throw new Error(`schema/record-fixes.json (within): ${r[0]} "${r[1]}" does not stand in ${r[2]} in the stored file`);
        if (!read.has(r[3]!)) throw new Error(`schema/record-fixes.json (within): the stored file has no entity ${r[3]} (${r[4]})`);
      }
    },
  };
}

/**
 * The statements that no tool reads. `apply` changes an entity as it is read; `done` stops the run when a row found
 * nothing. The label of the row must be the label of the stored file.
 */
export function leftOutReader(rows: string[][] = fixesFile().leftOut) {
  const byQ = new Map<string, string[][]>();
  for (const r of rows) byQ.set(r[0]!, [...(byQ.get(r[0]!) ?? []), r]);
  const used = new Set<string[]>();
  return {
    apply(e: Entity): void {
      for (const row of byQ.get(e.q) ?? []) {
        const [q, label, prop, value] = row as [string, string, string, string];
        if (e.en !== label) throw new Error(`schema/record-fixes.json (leftOut) expects the label "${label}" for ${q}; the stored file has "${e.en}"`);
        if (prop === 'desc') {
          if (e.den !== value) continue;
          delete e.den;
        } else if (prop === 'name') {
          // A name of somebody else among the names of the entity.
          const all = () => [e.ar, ...(e.aar ?? []), ...(e.aen ?? [])].filter((x) => x !== undefined).length;
          const before = all();
          if (e.ar === value) delete e.ar;
          if (e.aar) e.aar = e.aar.filter((x) => x !== value);
          if (e.aen) e.aen = e.aen.filter((x) => x !== value);
          if (all() === before) continue;
        } else if (prop.includes('/')) {
          // One qualifier of a statement ("P39/P1366"): the statement stays, and says no longer who came after.
          const [of, qualifier] = prop.split('/') as [string, string];
          const holds = (e.c[of] ?? []).filter((x) => qualifierIs(x, qualifier, value));
          if (!holds.length) continue;
          for (const x of holds) delete (x as { q: Record<string, unknown> }).q[qualifier];
        } else {
          const all = e.c[prop] ?? [];
          // "Q43292 P580=+1358-00-00" names one of several statements with the same value.
          const [alone, only] = value.split(' ') as [string, string | undefined];
          const [p, v] = only?.split('=') ?? [];
          const rest = all.filter((x) => (p && v ? plain(x) !== alone || !qualifierIs(x, p, v) : plain(x) !== value));
          if (rest.length === all.length) continue;
          if (rest.length) e.c[prop] = rest; else delete e.c[prop];
        }
        used.add(row);
      }
    },
    done(): void {
      for (const row of rows) if (!used.has(row)) throw new Error(`schema/record-fixes.json (leftOut): ${row[0]} "${row[1]}" has no ${row[2]} with the value "${row[3]}" in the stored file`);
    },
  };
}

/**
 * The words of islam.museum that this museum does not say in its own voice (`texts`). `apply` changes the English
 * label, the English summary and the state of a building today; `done` stops the run when a row found nothing.
 */
export function textReader(rows: string[][] = fixesFile().texts) {
  const used = new Map<string[], string[]>();
  return {
    apply(id: string, text: string): string {
      for (const row of rows) {
        const [who, from, to] = row as [string, string, string];
        if ((who !== '*' && who !== id) || !text.includes(from)) continue;
        text = text.split(from).join(to);
        used.set(row, [...new Set([...(used.get(row) ?? []), id])]);
      }
      return text;
    },
    done(): Map<string[], string[]> {
      for (const row of rows) if (!used.has(row)) throw new Error(`schema/record-fixes.json (texts): no text of ${row[0] === '*' ? 'islam.museum' : row[0]} has the words "${row[1]}"`);
      return used;
    },
  };
}

/** Places of islam.museum without an identifier, each with the record of this museum that a person found for it. */
export const imPlacesOfFixes = (rows: string[][] = fixesFile().imPlaces ?? []): Map<string, string> => new Map(rows.map((r) => [r[0]!, r[2]!]));

/**
 * The tie, the chapter and the flags that a person decided for a record of islam.museum. `of` gives them for one record;
 * `done` stops the run when a row found no record.
 */
export function addedReader(file: Pick<FixFile, 'ties' | 'chapters' | 'flags'> = fixesFile()) {
  const used = new Set<string[]>();
  const rowsOf = (list: 'ties' | 'chapters' | 'flags', id: string, label: string): string[] => file[list].filter((r) => r[0] === id).map((r) => {
    if (r[1] !== label) throw new Error(`schema/record-fixes.json (${list}) calls ${id} "${r[1]}"; islam.museum has "${label}"`);
    used.add(r);
    return r[2]!;
  });
  return {
    of(id: string, label: string): { tie?: string; chapter?: string; flags: string[] } {
      const [tie, chapter] = [rowsOf('ties', id, label)[0], rowsOf('chapters', id, label)[0]];
      return { ...(tie ? { tie } : {}), ...(chapter ? { chapter } : {}), flags: rowsOf('flags', id, label) };
    },
    done(): void {
      for (const list of ['ties', 'chapters', 'flags'] as const) for (const r of file[list]) if (!used.has(r)) throw new Error(`schema/record-fixes.json (${list}): no record of islam.museum that stands here is ${r[0]} "${r[1]}"`);
    },
  };
}

/**
 * The records of islam.museum that a person joined with an entity of Wikidata: `wikidataOf`, where islam.museum names no
 * entity, and `onePerson`, where it names the entity and the years differ too widely for the rule. `of` gives the
 * entity of one record; `partner` reads the label of the entity back; `done` stops the run when a row was not used.
 */
export function pairReader(file: Pick<FixFile, 'wikidataOf' | 'onePerson'> = fixesFile()) {
  const rows = [...file.wikidataOf.map((r) => ({ list: 'wikidataOf', im: r[0]!, imLabel: r[1]!, q: r[2]!, label: r[3]!, theirs: r[5] })),
    ...file.onePerson.map((r) => ({ list: 'onePerson', im: r[0]!, imLabel: undefined, q: r[1]!, label: r[2]!, theirs: undefined }))];
  const by = new Map(rows.map((r) => [r.im, r]));
  if (by.size !== rows.length) throw new Error('schema/record-fixes.json (wikidataOf, onePerson) names one record of islam.museum twice');
  if (new Set(rows.map((r) => r.q)).size !== rows.length) throw new Error('schema/record-fixes.json (wikidataOf, onePerson) names one entity twice');
  const used = new Set<string>();
  return {
    of: (im: string): string | undefined => by.get(im)?.q,
    /** The record of the entity among those of its class. The row must fit what both sides say. */
    partner(im: { id: string; label: string; wikidata?: string }, others: Rec[]): Rec | undefined {
      const row = by.get(im.id);
      if (!row) return undefined;
      const at = `schema/record-fixes.json (${row.list}): ${im.id}`;
      if (row.imLabel !== undefined && row.imLabel !== im.label) throw new Error(`${at} is "${im.label}" at islam.museum, and "${row.imLabel}" in the row`);
      if (row.list === 'wikidataOf' && im.wikidata !== row.theirs) throw new Error(`${at} has the Wikidata id ${im.wikidata ?? '(none)'} at islam.museum now, and ${row.theirs ?? '(none)'} in the row: look at it again`);
      if (row.list === 'onePerson' && im.wikidata !== row.q) throw new Error(`${at} has the Wikidata id ${im.wikidata ?? '(none)'} at islam.museum, and ${row.q} in the row`);
      const other = others.find((r) => r.ext?.wikidata === row.q);
      if (!other) throw new Error(`${at} is ${row.q} "${row.label}", and no record of another tool has that id. Run tools/ingest/wikidata.ts first.`);
      if (other.label !== row.label) throw new Error(`${at} is ${row.q} "${row.label}"; the record of that id is "${other.label}"`);
      used.add(im.id);
      return other;
    },
    done(): void {
      for (const r of rows) if (!used.has(r.im)) throw new Error(`schema/record-fixes.json (${r.list}): ${r.im} is no record that stands here`);
    },
  };
}

/** The ids that a join took away, and the id that each leads to. */
export function formerTable(rows: string[][] = fixesFile().former): Map<string, string> {
  const to = new Map<string, string>();
  for (const [was, now] of rows as [string, string][]) {
    if (to.has(was)) throw new Error(`schema/record-fixes.json (former) names ${was} twice`);
    if (was === now) throw new Error(`schema/record-fixes.json (former): ${was} leads to itself`);
    to.set(was, now);
  }
  for (const [was, now] of to) if (to.has(now)) throw new Error(`schema/record-fixes.json (former): ${was} leads to ${now}, and that is a former id too`);
  return to;
}

let former: Map<string, string> | undefined;
export const formerIdsOfFixes = (): Map<string, string> => former ??= formerTable();

/** The aliases of a record with the former ids that lead to it. */
export function withFormer(id: string, aliases: string[] | undefined, table: Map<string, string> = formerIdsOfFixes()): string[] | undefined {
  const more: string[] = [];
  for (const [was, now] of table) if (now === id) more.push(was);
  // An address leads to one page: a row that sends it to another record takes it from this one.
  const kept = aliases?.filter((x) => (table.get(x) ?? id) === id);
  if (!more.length) return kept?.length === aliases?.length ? aliases : kept?.length ? kept : undefined;
  return [...new Set([...(kept ?? []), ...more])].sort();
}
