// The rulers of the country one after the other, laid over the neighbours in time: the page of a sultan leads back to
// the sultan before and on to the sultan after, and not to the people who were born in the years beside his own. The offices of rule and the years
// come from the same table and the same reading as the page /time/rulers/ (schema/rulers.json, calendar.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { editionYear } from './edition.ts';
import { reignsOf, ruleYears, type Item, type RulerRules } from './calendar.ts';

export type Person = Item & { nb?: Partial<Record<string, string>> };
export type Office = { id: string; under?: boolean };

/** The rules of the page of the rulers. `chapters` gives the years of an office that is rule in the years of one chapter. */
export function rulerRules(root: string, chapters: { id: string; start: number; end: number | null }[]): RulerRules {
  const rules = JSON.parse(readFileSync(join(root, 'schema', 'rulers.json'), 'utf8')) as RulerRules;
  for (const o of rules.offices) {
    if (!o.within) continue;
    const c = chapters.find((x) => x.id === o.within);
    if (!c) throw new Error(`schema/rulers.json names the chapter ${o.within} for ${o.id}; there is no such chapter`);
    // A chapter holds its first year and not its last.
    o.years = [c.start, c.end === null ? editionYear() : c.end - 1];
  }
  // The states in the order in which one took the place of the other: the steps lead along this line.
  rules.line = (JSON.parse(readFileSync(join(root, 'schema', 'states.json'), 'utf8')) as { line: string[][] }).line.map((r) => r[0]!);
  return rules;
}

/** Beyond this many years the ruler before is no neighbour. */
const FAR = 50;

/** What the order of the rulers needs of one rule: who, the years, and the number of the dynasty where there is one. */
export type Place = { person: string; a: number; b: number; dynasty?: number };

/**
 * The state in whose line a rule stands. An office of many houses ("Sultan of Morocco") names no state: `lines` of
 * schema/rulers.json says from which year on it belongs to which one. Without a line of states all rules are one line.
 */
export function stateOfRule(office: string, from: number, rules: Pick<RulerRules, 'line' | 'lines'>): string {
  if (!rules.line?.length) return '';
  return (rules.lines ?? []).filter((r) => r[0] === office && r[1] <= from).at(-1)?.[2] ?? office;
}

/** For each ruler, the people whom the source names as the one before in an office of rule. */
export function namedBefore(people: Iterable<Person>, rules: RulerRules): Map<string, Set<string>> {
  const offices = new Set(rules.offices.map((o) => o.id));
  const said = new Map<string, Set<string>>();
  for (const p of people) {
    const before = (p.rel ?? []).filter((e) => e[0] === 'successor_of' && offices.has(String(e[2]?.office ?? ''))).map((e) => e[1]);
    if (before.length) said.set(p.id, new Set(before));
  }
  return said;
}

/**
 * The order of the rulers, on the page of the rulers and in the steps from one ruler to the next: by the first year,
 * then the dynasty, then the last year. Four emperors of the year 238 began in the same year: among those the source
 * itself says who came after whom.
 */
export function inOrder<T>(list: T[], at: (x: T) => Place, said: Map<string, Set<string>>): T[] {
  const sorted = list.map((x) => ({ x, y: at(x) })).sort((p, q) => p.y.a - q.y.a || (p.y.dynasty ?? 99) - (q.y.dynasty ?? 99) || p.y.b - q.y.b || (p.y.person < q.y.person ? -1 : p.y.person > q.y.person ? 1 : 0));
  const out: typeof sorted = [];
  // One whom somebody follows stands after one whom nobody follows: Pupienus comes straight before Gordian III.
  const leads = new Set([...said.values()].flatMap((before) => [...before]));
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j < sorted.length && sorted[j]!.y.a === sorted[i]!.y.a) j++;
    const open = sorted.slice(i, j);
    // The first of the group whom nobody else of the group comes before; in a ring the first one.
    while (open.length) {
      const free = open.filter((p) => !open.some((q) => q !== p && q.y.person !== p.y.person && said.get(p.y.person)?.has(q.y.person)));
      const next = free.find((p) => !leads.has(p.y.person)) ?? free[0] ?? open[0]!;
      open.splice(open.indexOf(next), 1);
      out.push(next);
    }
    i = j;
  }
  return out.map((o) => o.x);
}

/**
 * The ruler before and the ruler after each ruler whose years are known, by the id of the person. The rules stand in
 * one line, in the order of the page of the rulers. The step "Earlier" leads to the ruler of the rule before the
 * first rule of the person; the step "Later" leads to the ruler of the rule after the last rule of the person. So
 * the steps say what the page itself says: a sultan who ruled two times stands in the line two times, and the
 * ruler between his two rules is the one "Later" of the ruler before, not somebody who came years after.
 * (Until Set 3 each person stood in the line once, at the first rule. Then the page of Tashfin ibn Ali said
 * "Succeeded by: Muhammad ben Yaqub" and "Later: Abu Faris Abdul Aziz I" side by side.)
 * The rulers of one state stand together, and the states follow each other: two states can rule side by side, and then
 * the years alone would send a visitor from an Almohad caliph to a Marinid emir and back. From the last ruler of a
 * state the step leads to the first of the next state when that one began to rule later. A state beside the line (the emirate of
 * Nekor, the Republic of the Rif) has a line of its own.
 * A governor under an emperor or a sultan is no neighbour of the emperor: such governors have a line of their own.
 * Where the country had no ruler above the governor for most of these years, as under the caliphs of Damascus and
 * Baghdad, the governors are the line.
 */
export function succession(people: Iterable<Person>, rules: RulerRules, isHouse: (id: string) => boolean, dynastyOf: (house: string) => number | undefined = () => undefined): Map<string, { e?: string; l?: string }> {
  const all = [...people];
  const under = new Set(rules.offices.filter((o) => o.under).map((o) => o.id));
  const list: (Place & { under: boolean; state: string })[] = [];
  for (const p of all) {
    for (const x of reignsOf(p, rules, isHouse)) {
      const y = x.kind === 'office' ? ruleYears(x) : undefined;
      if (y) list.push({ person: p.id, a: y[0], b: y[1], under: under.has(x.officeId ?? ''), state: stateOfRule(x.officeId ?? '', y[0], rules), dynasty: x.house ? dynastyOf(x.house) : undefined });
    }
  }
  const held = new Set<number>();
  for (const r of list) if (!r.under) for (let y = r.a; y <= r.b; y++) held.add(y);
  const alone = (r: Place) => { let n = 0; for (let y = r.a; y <= r.b; y++) if (!held.has(y)) n++; return n * 2 > r.b - r.a + 1; };
  // A governor who also ruled alone stands in the first line only, with all the rules.
  const lineOf = new Map<string, 0 | 1>();
  for (const r of list) if (!(r.under && !alone(r))) lineOf.set(r.person, 0); else if (!lineOf.has(r.person)) lineOf.set(r.person, 1);
  // The last year of all rules of a person: a second reign can reach nearer to the next ruler.
  const last = new Map<string, number>();
  for (const r of list) last.set(r.person, Math.max(last.get(r.person) ?? r.b, r.b));
  const said = namedBefore(all, rules);
  const out = new Map<string, { e?: string; l?: string }>();
  for (const line of [0, 1] as const) {
    const here = list.filter((r) => lineOf.get(r.person) === line);
    const main = rules.line ?? [];
    const states = [...new Set(here.map((r) => r.state))].sort((p, q) => main.indexOf(p) - main.indexOf(q));
    const order = states.flatMap((state) => inOrder(here.filter((r) => r.state === state), (x) => x, said));
    // From one state to the next: both of the line, and the later one began to rule later.
    const joins = (p: (typeof order)[number], q: (typeof order)[number]) => p.state === q.state || (main.includes(p.state) && main.includes(q.state) && p.a <= q.a);
    // Every ruler has an entry, also without a neighbour: nobody who only lived in the same years stands in its place.
    for (const r of order) out.set(r.person, {});
    const [firstAt, lastAt] = [new Map<string, number>(), new Map<string, number>()];
    order.forEach((r, i) => { if (!firstAt.has(r.person)) firstAt.set(r.person, i); lastAt.set(r.person, i); });
    // The nearest rule of another person, before the first rule and after the last rule.
    const other = (from: number, step: 1 | -1, person: string): Place | undefined => {
      for (let i = from + step; i >= 0 && i < order.length; i += step) if (order[i]!.person !== person) return (step === 1 ? joins(order[from]!, order[i]!) : joins(order[i]!, order[from]!)) ? order[i] : undefined;
      return undefined;
    };
    for (const [person, i] of firstAt) {
      const before = other(i, -1, person);
      if (before && order[i]!.a - last.get(before.person)! <= FAR) out.set(person, { ...out.get(person), e: before.person });
    }
    for (const [person, i] of lastAt) {
      const after = other(i, 1, person);
      if (after && after.a - last.get(person)! <= FAR) out.set(person, { ...out.get(person), l: after.person });
    }
  }
  return out;
}
