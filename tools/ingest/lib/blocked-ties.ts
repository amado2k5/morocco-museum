// The hard block reaches further than the words of an entity (docs/content-safety.md). A person whose own name and
// description are clean can be a member, a founder or a leader of an organisation that the patterns of
// tools/safety/blocked.ts match. This module reads the statements while wikidata-compact.ts reads the harvest, and gives
// the ids of such entities. It gives ids and nothing else: no tool prints a name of them.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findBlocked } from '../../safety/blocked.ts';
import { ids, typeRow, val, type WdEntity } from './wd.ts';

type Raw = { id: string; labels?: Record<string, { value: string }>; descriptions?: Record<string, { value: string }>; aliases?: Record<string, { value: string }[]>; sitelinks?: Record<string, { title: string }>; claims?: Record<string, { rank?: string; mainsnak: { datavalue?: { value?: unknown } } }[]> };

/** On the member: member of, allegiance, military branch, affiliation, party, employer. */
export const OF = ['P463', 'P945', 'P241', 'P1416', 'P102', 'P108'];
/** On the organisation: founded by, chairperson, director, leader, board member. */
export const BY = ['P112', 'P488', 'P1037', 'P169', 'P3320'];

const targets = (e: Raw, props: string[]): string[] => props.flatMap((p) => (e.claims?.[p] ?? []).filter((c) => c.rank !== 'deprecated').flatMap((c) => {
  const id = (c.mainsnak.datavalue?.value as { id?: string } | undefined)?.id;
  return typeof id === 'string' ? [id] : [];
}));
/** The languages that the museum keeps. A name in another language is on no page, and the list is not held against it: a Catalan spelling of an old battle met the name of a group of today. */
const KEPT = ['en', 'mul', 'ar', 'fr', 'zgh'];
/** Every word that the entity has in the languages of the museum: labels, descriptions, other names and the titles of its articles. */
export const wordsOfEntity = (e: Raw): string => KEPT.flatMap((l) => [
  e.labels?.[l]?.value, e.descriptions?.[l]?.value, ...(e.aliases?.[l] ?? []).map((x) => x.value), e.sitelinks?.[`${l}wiki`]?.title,
]).filter(Boolean).join(' \n ');

/** The year from which an entity belongs to the present for the hard block. The list is about organisations of today and never removes history. */
export const PRESENT = 1900;
const DATES = ['P571', 'P576', 'P580', 'P582', 'P585', 'P577', 'P1249', 'P1317'];
/** The first year of an entity: of a person the last sign of life (the death, else the birth), of anything else the first of its dates. */
function yearOf(times: (p: string) => string[], human: boolean): number | undefined {
  const years = (props: string[]) => props.flatMap(times).map((t) => Number(/^[+-]\d+/.exec(t)?.[0])).filter((y) => Number.isFinite(y) && y !== 0);
  const all = human ? (years(['P570']).length ? years(['P570']) : years(['P569'])) : years(DATES);
  return all.length ? (human ? Math.max(...all) : Math.min(...all)) : undefined;
}
/** True for history: a first date before 1900, or no date and the type of a state, a dynasty or a historical country. */
const past = (year: number | undefined, types: string[]): boolean => (year !== undefined ? year < PRESENT : types.some((t) => typeRow(t)?.cls === 'state'));
const HUMAN = 'Q5';
const yearOfRaw = (e: Raw): number | undefined => yearOf((p) => (e.claims?.[p] ?? []).flatMap((c) => { const t = (c.mainsnak.datavalue?.value as { time?: string } | undefined)?.time; return t && c.rank !== 'deprecated' ? [t] : []; }), targets(e, ['P31']).includes(HUMAN));
export const isPastRaw = (e: Raw): boolean => past(yearOfRaw(e), targets(e, ['P31']));
/** The same question to an entity of the compact copy. */
export const isPast = (e: Pick<WdEntity, 'q' | 'c'>): boolean => {
  const types = ids(e as WdEntity, 'P31');
  return past(yearOf((p) => (e.c[p] ?? []).flatMap((x) => { const t = val<{ t?: string } | undefined>(x)?.t; return t ? [t] : []; }), types.includes(HUMAN)), types);
};
/**
 * The last look at a finished record, as a whole. History is never dropped by a pattern: a name of it that meets the list is left out alone
 * (`cut` counts them), and when its other words meet the list the run stops, so that a person looks. A record of the present that names an entry is no record.
 */
export function lastLook<T extends { names?: { t: string }[] }>(rec: T, q: string, history: boolean): { rec: T | undefined; cut: number } {
  const names = history ? rec.names?.filter((n) => !findBlocked(n.t).length) : rec.names;
  const cut = (rec.names?.length ?? 0) - (names?.length ?? 0);
  const left = cut ? { ...rec, names } : rec;
  if (!findBlocked(JSON.stringify(left)).length) return { rec: left, cut };
  if (history) throw new Error(`${q}: the record is history, and its words meet the content-safety list. Look at the entity.`);
  return { rec: undefined, cut };
}
/** Whether the words of an entity of the copy stop it. History is never stopped. */
export const stopsByWords = (e: WdEntity, more: (string | undefined)[] = []): boolean => !isPast(e) && findBlocked([...more, e.en, e.ar, e.den, e.dar, ...(e.aen ?? []), ...(e.aar ?? [])].filter(Boolean).join(' \n ')).length > 0;

/** What no tool names: the ids of the readers, and with the work folder the ids and the names that the ingest dropped. */
export function blockedInWork(work: string, leaveOut: string[]): { ids: string[]; names: string[] } {
  const file = join(work, 'wd', 'blocked.json');
  const got = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as { dropped: string[]; tied: string[]; names?: string[] } : { dropped: [], tied: [] };
  return { ids: [...leaveOut, ...got.dropped, ...got.tied], names: got.names ?? [] };
}

/** Why an entity is in the set: its own words, or the property that ties it. `year` is its first year, of a person the last. */
export type Why = { q: string; why: string; year?: number };
export function blockedTies() {
  const words = new Set<string>(), why = new Map<string, string>();
  const of = new Map<string, [string, string[]][]>(), by = new Map<string, [string, string[]][]>();
  const nameOf = new Map<string, string>(), years = new Map<string, number>(), history = new Set<string>();
  const note = (e: Raw) => {
    const n = e.labels?.en?.value ?? e.labels?.mul?.value, y = yearOfRaw(e);
    if (n) nameOf.set(e.id, n);
    if (y !== undefined) years.set(e.id, y);
    if (isPastRaw(e)) { history.add(e.id); return; }
    const a = OF.map((p): [string, string[]] => [p, targets(e, [p])]).filter(([, t]) => t.length), b = BY.map((p): [string, string[]] => [p, targets(e, [p])]).filter(([, t]) => t.length);
    if (a.length) of.set(e.id, a);
    if (b.length) by.set(e.id, b);
  };
  return {
    /** Reads one entity. `blocked` says that its words in the languages of the museum are. True when it is dropped: history never is. */
    read(e: Raw, blocked: boolean): boolean {
      note(e);
      if (!blocked || history.has(e.id)) return false;
      words.add(e.id); why.set(e.id, 'its own words');
      return true;
    },
    /** The ids: one step from a blocked entity, and not further. An organisation of history blocks nobody, and nobody of history is blocked. */
    done(): { dropped: string[]; tied: string[]; names: string[]; why: Why[] } {
      const bad = new Set(words);
      const tie = (q: string, reason: string) => { if (!why.has(q) && !history.has(q)) why.set(q, reason); };
      for (const [id, list] of of) for (const [p, to] of list) if (to.some((q) => bad.has(q))) tie(id, p);
      for (const [id, list] of by) if (bad.has(id)) for (const [p, to] of list) for (const q of to) tie(q, `${p} of an organisation`);
      const all = [...why.keys()].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
      return {
        dropped: all.filter((q) => bad.has(q)), tied: all.filter((q) => !bad.has(q)), names: all.flatMap((q) => nameOf.get(q) ?? []),
        why: all.map((q) => ({ q, why: why.get(q)!, ...(years.has(q) ? { year: years.get(q)! } : {}) })),
      };
    },
  };
}

/** The entities of the set that are dated before 1900. There must be none: the run stops on one. */
export const historyIn = (why: Why[]): Why[] => why.filter((w) => w.year !== undefined && w.year < PRESENT);
