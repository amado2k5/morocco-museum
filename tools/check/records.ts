// Checks of the records in `data/`: their shape, their ids, their sources and the content-safety rule.
// Each check reads the shards line by line; none holds more than the ids and the small tables in memory.
import { forbiddenTies } from '../ingest/lib/living.ts';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { elections } from '../../site/lib/derived.ts';
import { blockedInWork } from '../ingest/lib/blocked-ties.ts';
import { privateIdsIfThere } from '../ingest/lib/private-ids.ts';
import { classFolders, recordLine } from '../ingest/lib/jsonl.ts';
import { listProblems, pairProblems, type OfficialDocument } from '../ingest/lib/official-documents.ts';
import { WORK } from '../ingest/lib/paths.ts';
import { isSlug } from '../ingest/lib/slug.ts';
import { CLASSES, type Rec } from '../ingest/lib/types.ts';
import { readTracked } from './hard-block.ts';
import { ROOT, trackedFiles, read, isText, type Check, type Problem } from './lib.ts';

const DATA = join(ROOT, 'data');
const schema = (name: string) => JSON.parse(readFileSync(join(ROOT, 'schema', name), 'utf8'));

/** Calls `fn` for every line of every shard, with the parsed record (or the parse error). */
function eachLine(fn: (file: string, line: number, text: string, rec: Rec | null, cls: string) => void): void {
  for (const cls of classFolders(DATA)) {
    const dir = join(DATA, cls);
    for (const f of readdirSync(dir).sort()) {
      if (!f.endsWith('.jsonl')) continue;
      const file = `data/${cls}/${f}`;
      const text = readFileSync(join(dir, f), 'utf8');
      let start = 0;
      let n = 0;
      while (start < text.length) {
        let end = text.indexOf('\n', start);
        if (end === -1) end = text.length;
        const line = text.slice(start, end);
        start = end + 1;
        n++;
        if (!line) continue;
        let rec: Rec | null = null;
        try { rec = JSON.parse(line) as Rec; } catch { rec = null; }
        fn(file, n, line, rec, cls);
      }
    }
  }
}

const PRECISIONS = new Set(['day', 'month', 'year', 'circa', 'decade', 'century', 'millennium']);
/**
 * The calendars that a date is stored in (docs/engineering/04-architecture.md, section 4); without a name it is the Gregorian one. A date that a source
 * gives in the Hijri calendar is stored converted, with the words of the source in its note: everything that sorts, compares and prints a year reads it as a year of the common era.
 */
export const CALENDARS: readonly string[] = ['gregorian', 'julian'];
export function dateProblem(d: unknown, name: string): string | null {
  if (d === undefined) return null;
  if (!d || typeof d !== 'object') return `${name} is not a date object`;
  const v = d as Record<string, unknown>;
  if (!Number.isInteger(v.y) || v.y === 0) return `${name}.y must be a whole year and never 0`;
  if (v.m !== undefined && (!Number.isInteger(v.m) || (v.m as number) < 1 || (v.m as number) > 12)) return `${name}.m is not a month`;
  if (v.d !== undefined && (!Number.isInteger(v.d) || (v.d as number) < 1 || (v.d as number) > 31)) return `${name}.d is not a day`;
  if (v.d !== undefined && v.m === undefined) return `${name} has a day and no month`;
  if (v.p !== undefined && !PRECISIONS.has(v.p as string)) return `${name}.p is not a precision`;
  if (v.cal !== undefined && !CALENDARS.includes(v.cal as string)) return `${name}.cal is not ${CALENDARS.join(' or ')}`;
  return null;
}

/**
 * The problems of the flags of one record: a flag that `schema/flags.json` does not list, or a flag on a class
 * that may not carry it. Pure, for the test.
 */
export function flagProblems(rec: Pick<Rec, 'id' | 'flags'>, cls: string, flags: Record<string, { classes: string[] }>): string[] {
  const out: string[] = [];
  for (const f of rec.flags ?? []) {
    if (!flags[f]) out.push(`${rec.id}: the flag "${f}" is not in schema/flags.json`);
    else if (!flags[f].classes.includes(cls)) out.push(`${rec.id}: the flag "${f}" is not a flag of the class ${cls}`);
  }
  return out;
}

/** A hand-listed person of `schema/no-depiction.json`, and what the records say of it. */
export type Listed = { id: string; wikidata?: string; label: string };

/**
 * The problems of the hand list of people who are never shown: an entry whose record does not exist, has another
 * label or another Wikidata id (a wrong identifier looks like a right one), or does not carry the flag. Pure.
 */
export function listedProblems(listed: Listed[], people: Map<string, Pick<Rec, 'label' | 'ext' | 'flags'>>): string[] {
  const out: string[] = [];
  for (const [i, l] of listed.entries()) {
    const rec = people.get(l.id);
    if (!rec) { out.push(`${l.id} is in the hand list and no record has this id`); continue; }
    if (rec.label !== l.label) out.push(`${l.id}: records[${i}].label of the hand list is not the label of the record`);
    if (l.wikidata !== undefined && rec.ext?.wikidata !== l.wikidata) out.push(`${l.id}: the hand list says ${l.wikidata}, the record has ${rec.ext?.wikidata ?? 'no Wikidata id'}`);
    if (!rec.flags?.includes('no-depiction')) out.push(`${l.id} is in the hand list and its record does not carry the flag no-depiction; run the ingest tool of the record again`);
  }
  return out;
}

/**
 * The problems of the hand list by Wikidata id (`entities`): a record of this museum that is made from a listed
 * entity must carry the flag. An entity that no record is made from is no problem: the list is ahead of the ingest.
 * A record of islam.museum gets the flag by the marks of islam.museum, and is held to the same rule here. Pure.
 */
export function entityProblems(entities: { wikidata: string; label: string }[], people: { id: string; ext?: Record<string, string>; flags?: string[] }[]): string[] {
  const byId = new Map(entities.map((e, i) => [e.wikidata, i]));
  const out: string[] = [];
  for (const rec of people) {
    const i = rec.ext?.wikidata === undefined ? undefined : byId.get(rec.ext.wikidata);
    if (i !== undefined && !rec.flags?.includes('no-depiction')) out.push(`${rec.id} is made from ${rec.ext!.wikidata} (entities[${i}]), which the hand list names, and does not carry the flag no-depiction; run the ingest tool of the record again`);
  }
  return out;
}

/**
 * A person whose own label or line says that they are a prophet or a Companion must carry the flag `no-depiction`. The
 * flag comes from statements of the sources, and a change of the ingest once dropped such a statement and the flag
 * with it. A priest of an old god is called a prophet in some translations ("Second Prophet of" a god); he is not meant. Pure.
 */
export function unflaggedProphet(rec: Pick<Rec, 'id' | 'label' | 'desc' | 'flags'>): string | undefined {
  if (rec.flags?.includes('no-depiction')) return undefined;
  const says = `${rec.label}. ${rec.desc ?? ''}`;
  const holy = /(?:^|\. )(?:Islamic |Biblical |Hebrew |Quranic |Qur'anic )?prophets?(?: and| in| of (?:Islam|God|Israel)|,|\.|$)|\bcompanion of (?:the prophet|muhammad)\b|\b(?:biblical|quranic|qur'anic) (?:figure|character|patriarch|matriarch)\b/i;
  return holy.test(says) ? `${rec.id}: its label or its desc speaks of a prophet, a Companion or a figure of scripture and does not carry the flag no-depiction (schema/no-depiction.json)` : undefined;
}

export const schemaCheck: Check = {
  name: 'schema',
  about: 'every record has the shape of the schema; kinds, predicates, licences and flags come from the lists; edges resolve',
  run() {
    const problems: Problem[] = [];
    const kinds = schema('kinds.json').kinds as Record<string, Record<string, string[]>>;
    const flags = schema('flags.json').flags as Record<string, { classes: string[] }>;
    const listed = schema('no-depiction.json').records as Listed[];
    const listedIds = new Set(listed.map((l) => l.id));
    const entities = (schema('no-depiction.json').entities ?? []) as { wikidata: string; label: string }[];
    const entityIds = new Set(entities.map((e) => e.wikidata));
    const ofEntities: { id: string; ext?: Record<string, string>; flags?: string[] }[] = [];
    const listedPeople = new Map<string, Pick<Rec, 'label' | 'ext' | 'flags'>>();
    const predicates = schema('predicates.json').predicates as Record<string, unknown>;
    const licences = schema('licences.json').classes as Record<string, { copy: boolean }>;
    const ids = new Set<string>();
    eachLine((_f, _n, _t, rec) => { if (rec?.id) ids.add(rec.id); });
    let prev = '';
    let prevFile = '';
    eachLine((file, line, text, rec, cls) => {
      const bad = (message: string) => problems.push({ file, line, message });
      if (!rec) return bad('the line is not JSON');
      if (typeof rec.id !== 'string' || !rec.id.startsWith(cls + '/')) return bad(`the id does not belong to the folder ${cls}`);
      if (!(CLASSES as readonly string[]).includes(cls)) return bad(`"${cls}" is not a class`);
      if (file !== prevFile) { prev = ''; prevFile = file; }
      if (rec.id <= prev) bad(`${rec.id}: the shard is not sorted by id`);
      prev = rec.id;
      if (recordLine(rec) !== text) bad(`${rec.id}: the line is not in canonical form (key order, no empty values, NFC)`);
      if (!kinds[cls]?.[rec.kind]) bad(`${rec.id}: the kind "${rec.kind}" is not a kind of ${cls} in schema/kinds.json`);
      if (typeof rec.label !== 'string' || !rec.label.trim()) bad(`${rec.id}: no label`);
      else if (rec.label !== rec.label.trim() || /\s{2,}/.test(rec.label)) bad(`${rec.id}: the label has stray spaces`);
      for (const [name, d] of [['start', rec.start], ['end', rec.end]] as const) {
        const p = dateProblem(d, name);
        if (p) bad(`${rec.id}: ${p}`);
      }
      if (rec.start && rec.end && rec.end.y < rec.start.y) bad(`${rec.id}: the end is before the start`);
      if (rec.geo !== undefined) {
        const g = rec.geo;
        if (!Array.isArray(g) || g.length !== 2 || !(Math.abs(g[0]) <= 90) || !(Math.abs(g[1]) <= 180)) bad(`${rec.id}: geo is not [latitude, longitude]`);
      }
      for (const n of rec.names ?? []) {
        if (!n.t || !n.lang) bad(`${rec.id}: a name has no text or no language tag`);
        else if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(n.lang)) bad(`${rec.id}: names[${rec.names!.indexOf(n)}].lang is not a language tag`);
      }
      for (const e of rec.rel ?? []) {
        if (!Array.isArray(e) || typeof e[0] !== 'string' || typeof e[1] !== 'string') { bad(`${rec.id}: an edge is not [predicate, target, qualifiers]`); continue; }
        if (!predicates[e[0]]) bad(`${rec.id}: the predicate "${e[0]}" is not in schema/predicates.json`);
        if (!ids.has(e[1])) bad(`${rec.id}: the edge ${e[0]} points to ${e[1]}, which does not exist`);
        if (e[1] === rec.id) bad(`${rec.id}: an edge points to the record itself`);
      }
      for (const m of rec.img ?? []) if (!ids.has(m)) bad(`${rec.id}: the picture ${m} does not exist`);
      if (rec.imp !== undefined && ![1, 2, 3].includes(rec.imp)) bad(`${rec.id}: imp must be 1, 2 or 3`);
      if (!rec.prov || typeof rec.prov.by !== 'string' || !Number.isInteger(rec.prov.v)) bad(`${rec.id}: no provenance (prov.by, prov.v)`);
      if (rec.lic !== undefined && !licences[rec.lic]) bad(`${rec.id}: "${rec.lic}" is not a licence class`);
      if (cls === 'media') {
        if (!rec.lic || !licences[rec.lic]?.copy) bad(`${rec.id}: a media record needs a licence class that allows copying`);
        if (!rec.credit) bad(`${rec.id}: a media record needs a credit`);
        if (!rec.page || !/^https?:\/\//.test(rec.page)) bad(`${rec.id}: a media record needs the address of its original`);
      }
      if (rec.own !== undefined && rec.own !== 'im') bad(`${rec.id}: own may only be "im"`);
      for (const message of flagProblems(rec, cls, flags)) bad(message);
      if (cls === 'person') { const holy = unflaggedProphet(rec); if (holy) bad(holy); }
      for (const tie of forbiddenTies(rec)) bad(`${rec.id} may be living and has the tie "${tie}" to a movement of schema/living.json`);
      if (listedIds.has(rec.id)) listedPeople.set(rec.id, { label: rec.label, ext: rec.ext, flags: rec.flags });
      if (rec.ext?.wikidata && entityIds.has(rec.ext.wikidata)) ofEntities.push({ id: rec.id, ext: rec.ext, flags: rec.flags });
    });
    for (const message of listedProblems(listed, listedPeople)) problems.push({ file: 'schema/no-depiction.json', message });
    for (const message of entityProblems(entities, ofEntities)) problems.push({ file: 'schema/no-depiction.json', message });
    return problems;
  },
};

export const idsCheck: Check = {
  name: 'ids',
  about: 'ids are legal on every file system and unique without regard to case; aliases do not collide with an id or with each other',
  run() {
    const problems: Problem[] = [];
    const seen = new Map<string, string>();
    const aliases: [string, string, string, number][] = [];
    eachLine((file, line, _t, rec) => {
      if (!rec?.id) return;
      const slug = rec.id.slice(rec.id.indexOf('/') + 1);
      if (!isSlug(slug)) problems.push({ file, line, message: `${rec.id}: the slug is not legal (a–z, 0–9, hyphens, at most 96 characters, no reserved name)` });
      const key = rec.id.toLowerCase();
      const first = seen.get(key);
      if (first) problems.push({ file, line, message: `${rec.id} appears twice (first in ${first})` });
      else seen.set(key, file);
      for (const a of rec.aliases ?? []) aliases.push([a, rec.id, file, line]);
    });
    const holder = new Map<string, string>();
    for (const [a, id, file, line] of aliases) {
      const key = a.toLowerCase();
      if (seen.has(key)) problems.push({ file, line, message: `${id}: the alias ${a} is the id of another record` });
      const other = holder.get(key);
      if (other) problems.push({ file, line, message: `${id}: the alias ${a} is also an alias of ${other}; an old address leads to one page` });
      else holder.set(key, id);
    }
    return problems;
  },
};

/** derived/elections.json is written by hand: each row has its source, the place in it and the source's words, and the source exists. */
export function electionProblems(root: string, sources: ReadonlySet<string>): Problem[] {
  const file = 'derived/elections.json';
  try {
    return (elections(root)?.rows ?? []).flatMap((r, i) => (sources.has(r.source) ? [] : [{ file, message: `row ${i + 1}: the source ${r.source} does not exist` }]));
  } catch (e) { return [{ file, message: (e as Error).message.replace(`${file}: `, '') }]; }
}

/**
 * The statements of one record that do not say where they come from. A name, a fact, an edge, a stop and a date may leave out
 * the number of its source only when the record has exactly one: with two or more, a page would credit the first one for a
 * statement that nobody traced. Pure.
 */
export function sourceFaults(rec: Rec, known: ReadonlySet<string>): string[] {
  if (!Array.isArray(rec.src) || rec.src.length === 0) return [`${rec.id}: no source`];
  // A message goes to a public log: it says the place of a statement in the record, and never repeats its words.
  const out = rec.src.flatMap((s, i) => (known.has(s.id) ? [] : [`${rec.id}: src[${i}] is no source of the museum`]));
  const n = rec.src.length;
  const look = (s: unknown, what: string) => {
    if (s === undefined) { if (n > 1) out.push(`${rec.id}: ${what} names no source, and the record has ${n}: say which one (s)`); return; }
    if (!Number.isInteger(s) || (s as number) < 0 || (s as number) >= n) out.push(`${rec.id}: ${what} points to source ${s}, and the record has ${n}`);
  };
  for (const k of ['names', 'facts', 'stops'] as const) (rec[k] ?? []).forEach((x: { s?: unknown }, i: number) => look(x.s, `${k}[${i}]`));
  (rec.rel ?? []).forEach((x, i) => look(x[2]?.s, `rel[${i}]`));
  // A stretch always names its source: a net of roads is drawn from more than one book.
  (rec.stretches ?? []).forEach((x, i) => { if (x.s === undefined) out.push(`${rec.id}: stretches[${i}] names no source`); else look(x.s, `stretches[${i}]`); });
  if (rec.start) look(rec.start.s, 'start');
  if (rec.end) look(rec.end.s, 'end');
  return out;
}

export const sourcesCheck: Check = {
  name: 'sources',
  about: 'every record has a source that exists; with two sources or more, every name, fact, edge, stop and date says which one it comes from; the official documents and their list (schema/documents.json) agree; every vote of derived/elections.json has its source, the place in it and its words',
  run() {
    const problems: Problem[] = [];
    const sources = new Set<string>();
    const records: Pick<Rec, 'id' | 'kind' | 'x'>[] = [];
    eachLine((_f, _n, _t, rec, cls) => { if (cls === 'source' && rec?.id) { sources.add(rec.id); records.push({ id: rec.id, kind: rec.kind, x: rec.x }); } });
    const documents = schema('documents.json').documents as OfficialDocument[];
    for (const message of [...listProblems(documents, schema('licences.json').classes), ...pairProblems(documents, records)]) problems.push({ file: 'schema/documents.json', message });
    problems.push(...electionProblems(ROOT, sources));
    eachLine((file, line, _t, rec) => {
      if (!rec?.id) return;
      for (const message of sourceFaults(rec, sources)) problems.push({ file, line, message });
    });
    return problems;
  },
};

/** Where an id can stand for an entity of the museum: the lists, the records and what is made from them. */
export const LISTS_OF_IDS = ['index/', 'schema/', 'data/', 'derived/'];
/** The one place that may hold an id of the hard block: the list `leave_out` itself, which has ids and no name. */
const LEAVE_OUT = 'schema/record-fixes.json';
/**
 * The hard block reaches further than words: an id that a reader left out, and an id or a name that the ingest drops
 * because a statement ties it to a listed organisation (tools/ingest/lib/blocked-ties.ts), stands in no tracked list.
 * The message gives the place and never the id or the name.
 */
export function leftOutProblems(files: Iterable<[file: string, text: string]>, ids: Iterable<string>, names: Iterable<string> = []): Problem[] {
  const blocked = new Set(ids), said = [...names].filter((n) => n.length > 5);
  const problems: Problem[] = [];
  for (const [file, whole] of files) {
    const text = file === LEAVE_OUT ? whole.replace(/"leave_out": \[[^{}]*?\n  \]/, (list) => list.replace(/[^\n]/g, '')) : whole;
    text.split('\n').forEach((line, i) => {
      if ((line.match(/\bQ\d+\b/g) ?? []).some((q) => blocked.has(q)) || said.some((n) => line.includes(n))) problems.push({ file, line: i + 1, message: 'the hard block: the line holds an entity that the museum names nowhere; remove the row' });
    });
  }
  return problems;
}

/** The ids are held against every list and record; the names, which are words, against the lists alone. */
export function idProblems(ids: string[], names: string[] = [], files = trackedFiles().filter((f) => LISTS_OF_IDS.some((d) => f.startsWith(d)) && isText(f))): Problem[] {
  const texts = files.map((f): [string, string] => [f, read(f).toString('utf8')]);
  const isList = (f: string) => f.startsWith('index/') || f.startsWith('schema/');
  return [...leftOutProblems(texts.filter(([f]) => isList(f)), ids, names), ...leftOutProblems(texts.filter(([f]) => !isList(f)), ids)];
}

export const safetyCheck: Check = {
  name: 'safety',
  about: 'no tracked file that is text, and no file name, names a listed organisation, and no tracked list holds an entity that the hard block leaves out (the content-safety rule)',
  run() {
    const { problems, note } = readTracked();
    this.note = note;
    // Without the work folder the ids of the readers are known; with it, every id that the ingest drops; on the Mac of the ingest the private list too.
    const ids = blockedInWork(WORK, (schema('record-fixes.json') as { leave_out: string[][] }).leave_out.map((r) => r[0]!));
    problems.push(...idProblems([...ids.ids, ...privateIdsIfThere()], ids.names));
    return problems;
  },
};
