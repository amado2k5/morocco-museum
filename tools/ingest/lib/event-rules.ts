// The rules of an event of the stored Wikidata that its statements alone do not settle (decision D72, section 6b of
// docs/engineering/05-ingest.md): which date is the date of the event, where it took place when no record of the
// museum holds the place, whether it is a part of a war, which flags come from the war, who stood on the other side,
// and whether the page needs the care notice. Every function here is pure.
import { isExactDate } from './chronology.ts';
import { dateOf } from './rule.ts';
import type { DateV } from './types.ts';
import { best, ids, quals, val, type WdEntity } from './wd.ts';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** The first and the last day that a date can mean, as numbers that compare. */
const bounds = (d: DateV): [number, number] => [d.y * 10000 + (d.m ?? 1) * 100 + (d.d ?? 1), d.y * 10000 + (d.m ?? 12) * 100 + (d.d ?? 31)];

/** The day that a description names ("a battle on August 23, 1908", "on 30 October 1340"), or nothing. */
export function dayInWords(text: string | undefined): { y: number; m: number; d: number } | undefined {
  const names = MONTHS.join('|');
  const a = new RegExp(`\\b(${names}) (\\d{1,2}),? (\\d{3,4})\\b`, 'i').exec(text ?? ''), b = new RegExp(`\\b(\\d{1,2}) (${names}),? (\\d{3,4})\\b`, 'i').exec(text ?? '');
  const [day, month, y] = a ? [a[2], a[1], a[3]] : b ? [b[1], b[2], b[3]] : [];
  return day && month && y ? { y: Number(y), m: MONTHS.indexOf(month.toLowerCase()) + 1, d: Number(day) } : undefined;
}

/**
 * The dates of an event, and what was left out.
 * - A first date that applies to a part of the event only (P518) is not the date of the event, where the source gives a
 *   point in time (P585). The same holds for a span that the point in time lies outside by a month
 *   or more: the second siege of a town carried the days of the first.
 * - Where the description names another day than the statement, nobody knows which of the two is wrong: the day is left
 *   out, and with another month the month too.
 */
export function datesOfEvent(e: WdEntity, about: Set<string>): { start?: DateV; end?: DateV; left: string[] } {
  const left: string[] = [];
  const point = dateOf(e, about, 'P585');
  let start = dateOf(e, about, 'P580'), end = dateOf(e, about, 'P582');
  if (point && start) {
    const part = quals(best(e, 'P580')[0]).P518 !== undefined;
    const [a, b] = bounds(point);
    const month = (n: number) => Math.floor(n / 100);
    if (part || month(b) < month(bounds(start)[0]) || month(a) > month(bounds(end ?? start)[1])) {
      left.push(part ? 'dates of a part of the event: the point in time stands' : 'a span that the point in time lies outside: the point in time stands');
      start = undefined; end = undefined;
    }
  }
  start ??= point ?? dateOf(e, about, 'P577');
  const said = dayInWords(e.den);
  if (said && start?.p === 'day' && start.y === said.y) {
    const day = said.m * 100 + said.d, from = start.m! * 100 + start.d!, to = end?.p === 'day' && end.y === start.y ? end.m! * 100 + end.d! : from;
    if (day < from || day > to) {
      const { d: _d, m, ...rest } = start;
      start = said.m === m ? { ...rest, m, p: 'month' } : { ...rest, p: 'year' };
      end = undefined;
      left.push('a day that the description of the source contradicts: the day is left out');
    }
  }
  return { ...(start ? { start } : {}), ...(end ? { end } : {}), left };
}

type Dated = { start?: DateV; end?: DateV };
/** Whether an event can be a part of another one: its years lie in the years of the whole, where both are known to the year. */
export function insideWhole(part: Dated, whole: Dated): boolean {
  if (!isExactDate(part.start) || !isExactDate(whole.start)) return true;
  const last = isExactDate(whole.end) ? whole.end.y : undefined;
  return part.start.y >= whole.start.y && (last === undefined || (isExactDate(part.end) ? part.end.y : part.start.y) <= last);
}

/** The ids that have a flag, and with them every event that is a part of one of them, at any depth. */
export function inherited(own: Iterable<string>, partOf: Map<string, string[]>): Set<string> {
  const out = new Set(own);
  for (let more = true; more;) {
    more = false;
    for (const [id, wholes] of partOf) if (!out.has(id) && wholes.some((w) => out.has(w))) { out.add(id); more = true; }
  }
  return out;
}

/** The kinds of event whose page needs the care notice by the kind alone. An earthquake needs it when the source counts dead. */
const CARE_OF_KIND: Record<string, string> = { famine: 'famine', epidemic: 'epidemic' };
export const MASSACRE = 'Q3199915';
/** The kinds of the care notice (docs/editorial/frames.md, frame 4): by the type of the event, and by a row of schema/record-fixes.json. */
export function careOfEvent(e: WdEntity, kind: string, row?: string[]): string[] {
  const dead = (e.c.P1120 ?? []).some((x) => Number(val<unknown>(x)) > 0);
  return [...new Set([
    ...(CARE_OF_KIND[kind] ? [CARE_OF_KIND[kind]!] : []), ...(kind === 'earthquake' && dead ? ['earthquake'] : []),
    ...(ids(e, 'P31').includes(MASSACRE) ? ['violence'] : []), ...(row?.[2]?.split(',').map((k) => k.trim()) ?? []),
  ])];
}

/** What a participant of the source is: a person, a party (a state, a house, a movement, an army), or unknown, because the copy has no type of it. */
export type Sort = 'person' | 'party' | 'unknown';
/**
 * The parties among the participants of an event, in the order of the source. A person with a name is a party: a leader can
 * stand for a whole side, and a page that left the leader out would name one side alone. Where the list holds a person, the source
 * lists the people who took part: then a participant with no known type, and a person with no name, are left out, and the
 * page says nothing of them. `blocked` is the hard block, by the id and by the name.
 */
export function partiesAmong(list: string[], sortOf: (q: string) => Sort, nameOf: (q: string) => string | undefined, blocked: (q: string, name: string | undefined) => boolean): { parties: string[]; untold: string[]; barred: number } {
  const people = list.some((q) => sortOf(q) === 'person');
  const open = list.filter((q) => !blocked(q, nameOf(q)));
  const told = (q: string) => (sortOf(q) === 'person' ? nameOf(q) !== undefined : sortOf(q) === 'party' || !people);
  return { parties: open.filter(told), untold: open.filter((q) => !told(q)), barred: list.length - open.length };
}

/**
 * The parties of an event on contested ground: all of them, or none. One side named and the other not named takes a side. `absent` says that
 * the source of the event names nobody of one side of the war: Algeria and Morocco stand at the first battle of Amgala, and no Sahrawi party.
 */
export const allOrNone = <T>(matter: boolean, named: T[], unnamed: number, absent = false): T[] => (matter && (unnamed || absent) ? [] : named);

/** Where an event took place, when the museum has no record of the place: the name, the state of today, and whether the source marks the place as uncertain. */
export type Elsewhere = { name: string; country?: string; near?: true };
/**
 * The first place of the source (P276) that has a name. The state of today stands beside it when the source gives one
 * state only; `held` are the places whose state the museum names only with the sentences of its note (frame 3).
 */
export function elsewhere(e: WdEntity, nameOf: (q: string) => string | undefined, statesOf: (q: string) => string[], held: Set<string> = new Set()): Elsewhere | undefined {
  for (const item of best(e, 'P276')) {
    const q = val<unknown>(item);
    const name = typeof q === 'string' ? nameOf(q) : undefined;
    if (typeof q !== 'string' || !name) continue;
    const own = statesOf(q), states = [...new Set(own.length ? own : statesOf(e.q))];
    return { name, ...(states.length === 1 && !held.has(q) ? { country: states[0]! } : {}), ...(quals(item).P1480 !== undefined ? { near: true as const } : {}) };
  }
  return undefined;
}
