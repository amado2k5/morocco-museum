// The rules of the first rule set of the Wikidata tool: one state, its rulers, and the monuments of a land that
// belong to the time of that state. Every function here is pure. tools/ingest/wikidata.ts reads the files and
// writes the records; tests/wikidata-slice.test.ts asks these functions with made-up entities.
import { pairedBrackets } from './plain-names.ts';
import { date as dateInWords, year as yearInWords } from '../../../site/lib/dates.ts';
import { stopsByWords } from './blocked-ties.ts';
import { isExactDate, lifeCannotBe, yearsOfDate } from './chronology.ts';
import { framed, TERRITORY_NORTH } from './frame.ts';
import { outsideLife } from './odd-facts.ts';
import { officeStatements, otherYears, type OfficeDates, type OfficeStatement, type RuleFile } from './rule.ts';
import { slugify } from './slug.ts';
import { STATE_WORD, stateInSentence } from './states.ts';
import { isIrcam } from './tifinagh.ts';
import type { DateV, Name, Rec, Rel } from './types.ts';
import { best, quals, val, type WdEntity } from './wd.ts';

/** A row of `jurisdictions` in schema/rulers.json: a record that a statement can name as its jurisdiction (P1001). */
export type Jurisdiction = {
  id: string; wikidata: string; label: string;
  /** The row is the seat of this state, and no state itself. */
  seat_of?: string;
};
/** An office that names no country ("sultan"), by its Wikidata id. */
export type GenericOffice = { wikidata: string; label: string };
/** The lists of schema/rulers.json that this rule set reads. */
export type SliceRules = {
  jurisdictions: Jurisdiction[];
  generic_offices: string[];
  generic_office_ids: GenericOffice[];
  ruler_of: string[];
  /** The offices of rule that have a record of their own (`topic/…`): they carry a ruler where no state of the list is named. */
  offices?: { id: string; wikidata: string; label: string }[];
  about_dates: RuleFile['about_dates'];
  /** The entity of the country in all times. A statement that names it ("Amir" of Morocco, 1258) says no state. */
  country?: string;
};
/** The first and the last year of a state, or of the time that a date can mean. */
export type Years = [first: number, last: number];

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const listed = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// ---------------------------------------------------------------------------------------------------------------
// The lists of schema/rulers.json.

/**
 * What is wrong with the lists, in words. The tool stops on any line. `labelOf` gives the English label of the
 * stored Wikidata. `recordOf` gives the record that carries a Wikidata id. `fixed` are the rows of
 * schema/record-fixes.json (`labels`): only there may a record have another label than its source.
 */
export function rulesProblems(rules: SliceRules, labelOf: (q: string) => string | undefined,
  recordOf: (q: string) => { id: string; label: string } | undefined, fixed: string[][] = []): string[] {
  const out: string[] = [];
  const says = (q: string) => `the stored Wikidata ${labelOf(q) === undefined ? 'has no such entity' : `calls it "${labelOf(q)}"`}`;
  const twice = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);
  for (const q of twice([...rules.generic_office_ids.map((o) => o.wikidata), ...rules.jurisdictions.map((j) => j.wikidata)])) out.push(`schema/rulers.json names ${q} twice`);
  for (const o of rules.generic_office_ids) {
    if (labelOf(o.wikidata) !== o.label) out.push(`schema/rulers.json (generic_office_ids) calls ${o.wikidata} "${o.label}"; ${says(o.wikidata)}`);
    if (!rules.generic_offices.includes(o.label)) out.push(`schema/rulers.json: "${o.label}" (${o.wikidata}) is not in generic_offices`);
  }
  for (const word of rules.generic_offices) if (!rules.generic_office_ids.some((o) => o.label === word)) out.push(`schema/rulers.json: the generic office "${word}" has no row in generic_office_ids`);
  for (const j of rules.jurisdictions) {
    const fix = fixed.find((row) => row[0] === j.wikidata);
    if (fix && fix[2] !== j.label) out.push(`schema/record-fixes.json (labels) gives ${j.wikidata} the label "${fix[2]}"; schema/rulers.json says "${j.label}"`);
    const source = fix ? fix[1] : j.label;
    if (labelOf(j.wikidata) !== source) out.push(`schema/${fix ? 'record-fixes.json (labels)' : 'rulers.json (jurisdictions)'} calls ${j.wikidata} "${source}"; ${says(j.wikidata)}`);
    const rec = recordOf(j.wikidata);
    if (!rec) out.push(`schema/rulers.json (jurisdictions): no record carries ${j.wikidata} (${j.label})`);
    else if (rec.id !== j.id || rec.label !== j.label) out.push(`schema/rulers.json (jurisdictions) expects ${j.id} "${j.label}" for ${j.wikidata}; the record is ${rec.id} "${rec.label}"`);
    const state = j.seat_of ?? j.id;
    if (j.seat_of && !rules.jurisdictions.some((x) => x.id === j.seat_of && !x.seat_of)) out.push(`schema/rulers.json (jurisdictions): ${j.id} is the seat of ${j.seat_of}, which is no listed state`);
    if (!rules.ruler_of.includes(state)) out.push(`schema/rulers.json: a statement that names ${j.wikidata} is rule over ${state}, which ruler_of does not list`);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Statements of rule.

/**
 * The state that a statement is a statement of rule over, or nothing. The office must be a listed generic office,
 * and the statement must name a listed jurisdiction. Where the jurisdiction is the seat of a state ("sultan of
 * Fez"), the statement counts only when it gives a year and every year of it lies inside the years of that state:
 * the same town was the seat of other states before and after.
 *
 * Two more readings:
 * - A statement that names no jurisdiction ("sultan of Morocco") is rule over the state of the person's house
 *   (`houses`, P53), where the source has one entity for the house and the state, and the years stand in or close beside its own.
 * - A statement that names a state and lies wholly outside its years, by more than a man's rule, is no rule over it:
 *   a sultan of 1465 whom the source ties to the Idrisid state was a man of that family.
 */
export function ruleOver(st: OfficeStatement, rules: SliceRules, yearsOf: (state: string) => Years | undefined, houses: string[] = []): string | undefined {
  const of = st.of === rules.country ? undefined : st.of;
  if (!rules.generic_office_ids.some((o) => o.wikidata === st.office)) return undefined;
  const j = rules.jurisdictions.find((x) => (of === undefined ? !x.seat_of && houses.includes(x.wikidata) : x.wikidata === of));
  if (!j) return undefined;
  const said = [st.from, st.to, st.at].filter((y): y is number => y !== undefined);
  if (!j.seat_of && of !== undefined) {
    const own = yearsOf(j.id);
    return own && said.length && (Math.max(...said) < own[0] - BESIDE || Math.min(...said) > own[1] + BESIDE) ? undefined : j.id;
  }
  const over = j.seat_of ?? j.id;
  const span = yearsOf(over);
  // A date to the decade or coarser is no year. It cannot say that the statement lies inside the years.
  if (!span || !said.length || st.fromd || st.tod || st.atd) return undefined;
  // The first leaders of a house stand a few years before the first year of its state.
  const near = j.seat_of ? 0 : BESIDE;
  return said.every((y) => y >= span[0] - near && y <= span[1] + near) ? over : undefined;
}

/** The years beside a state in which a statement that names it still counts: the source can date the founding later than the first of the house. */
const BESIDE = 25;

/** One statement of rule: the statement of the office, and the state that it is rule over; or the record of the office (`topic/…`), where no state of the list is named. */
export type Rule = OfficeStatement & { over: string };

const DATE_KEYS = ['from', 'to', 'fromd', 'tod', 'at', 'atd'] as const;
const dated = (s: OfficeDates): boolean => DATE_KEYS.some((k) => s[k] !== undefined);
/** The first year of a statement, for an order. A statement with no year comes last. */
const firstYear = (s: OfficeDates): number => s.from ?? s.at ?? s.to ?? Infinity;

/**
 * One rule from two statements of the source: an open statement ("sultan from 1259") and the next statement of the
 * same office over the same state, which begins later and has an end ("sultan from 1269 to 1286"). The source says
 * that the rule began in the first year and that it ended in the last year, and it names no end between them. So
 * the page says "from 1259 to 1286" and not "from 1259 and from 1269 to 1286", which reads as two rules. A third
 * statement between the two keeps them apart. The result is in the order of time.
 *
 * The other way round, a statement that lies inside a rule of the same person over the same state ("909 to 913 and
 * from 910"; "sultan from 1603 to 1627" and "sultan of Morocco from 1608 to 1627") says nothing more, and goes.
 */
export function joinOpenRules<T extends OfficeDates & { over: string; office: string }>(list: T[]): { rules: T[]; joined: number } {
  const order = [...list].sort((a, b) => firstYear(a) - firstYear(b));
  const out: T[] = [];
  let joined = 0;
  for (const r of order) {
    const before = out[out.length - 1];
    const open = before && before.over === r.over && before.office === r.office
      && before.from !== undefined && before.to === undefined && before.at === undefined
      && r.from !== undefined && r.to !== undefined && r.from > before.from;
    const inside = before && before.over === r.over && r.from !== undefined && before.from !== undefined && before.to !== undefined
      && r.from >= before.from && (r.to ?? r.from) <= before.to;
    if (inside) { joined++; continue; }
    if (open) {
      const { fromd: _fromd, ...rest } = r;
      out[out.length - 1] = { ...rest, from: before.from, ...(before.fromd !== undefined ? { fromd: before.fromd } : {}) } as T;
      joined++;
    } else out.push(r);
  }
  return joined ? { rules: out, joined } : { rules: list, joined: 0 };
}

/**
 * The statements of rule of a person, in the order of the source. Two are left out as repeats: a statement with no
 * date where another one over the same state has a date, and a second statement over the same state with the same
 * first year.
 */
export function rulesOf(e: WdEntity, rules: SliceRules, yearsOf: (state: string) => Years | undefined): Rule[] {
  const about = new Set(rules.about_dates.values.map((v) => v.wikidata));
  const all: Rule[] = [];
  const houses = (e.c.P53 ?? []).map((h) => val<unknown>(h)).filter((h): h is string => typeof h === 'string');
  for (const st of officeStatements(e, about)) {
    const over = ruleOver(st, rules, yearsOf, houses) ?? rules.offices?.find((o) => o.wikidata === st.office)?.id;
    if (over) all.push({ ...st, over });
  }
  const seen = new Set<string>();
  return all.filter((r) => {
    if (!dated(r) && all.some((o) => o.over === r.over && dated(o))) return false;
    const key = `${r.over}|${r.from ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * The statements of rule that the dates of the life allow, by the rule that the museum has for an office: a rule
 * whose first year lies before the birth, or more than a year after the death, speaks of a namesake and goes; a
 * last year more than a year after the death goes, and the statement stays. `left` says what went.
 */
export function rulesInLife(rules: Rule[], start: DateV | undefined, end: DateV | undefined): { rules: Rule[]; left: string[] } {
  const left: string[] = [];
  const kept: Rule[] = [];
  for (const r of rules) {
    const why = outsideLife(['held_office', r.over, { from: r.from, to: r.to }], start, end);
    if (why === 'statement') { left.push('a rule that begins outside the life of the person: the statement is left out'); continue; }
    if (why === 'end') {
      left.push('a rule that ends after the death of the person: the last year is left out');
      const { to: _to, tod: _tod, ...rest } = r;
      kept.push(rest);
    } else kept.push(r);
  }
  return { rules: kept, left };
}

/**
 * The chapter of a ruler: the chapter of the state, where the person ruled one state and every year of the rule lies
 * in the years of that chapter. Two chapters overlap where two states did. The first Marinid amir ruled while the
 * Almohads held Marrakesh, and he belongs to the chapter of the Marinids.
 */
export function chapterOfRuler(rules: Rule[], chapterOf: (state: string) => { id: string; start: number; end: number | null } | undefined): string | undefined {
  const over = new Set(rules.map((r) => r.over));
  const c = over.size === 1 ? chapterOf([...over][0]!) : undefined;
  if (!c) return undefined;
  const said = rules.flatMap((r) => [r.from, r.to, r.at]).filter((y): y is number => y !== undefined);
  return said.every((y) => y >= c.start && (c.end === null || y <= c.end)) ? c.id : undefined;
}

/** The relation "ruler of" of one statement, or "held office" where the office has the record, with its years as the source gives them. */
export function rulerOf(r: Rule): Rel {
  const qual: Record<string, unknown> = { s: 0 };
  for (const k of DATE_KEYS) if (r[k] !== undefined) qual[k] = r[k];
  if (r.circa) qual.circa = true;
  return [isOffice(r.over) ? 'held_office' : 'ruler_of', r.over, qual];
}

/** True for the record of an office, which stands in a rule where no state of the list is named. */
export const isOffice = (over: string): boolean => over.startsWith('topic/');

/** The years of one statement in words: "1286 to 1307", "in 1386", "from 1259", "until 1307". Empty with no year. */
function yearsInWords(s: OfficeDates, long: boolean): string {
  const y = (n: number) => `${s.circa ? 'about ' : ''}${yearInWords(n)}`;
  if (s.from !== undefined && s.to !== undefined) return s.from === s.to ? `in ${y(s.from)}` : `${long ? 'from ' : ''}${y(s.from)} to ${y(s.to)}`;
  if (s.from !== undefined) return `from ${y(s.from)}`;
  if (s.to !== undefined) return `until ${y(s.to)}`;
  return s.at !== undefined ? `in ${y(s.at)}` : '';
}

/**
 * The words for the house of a state before the word of an office: "Marinid" for the "Marinid Sultanate". Nothing
 * where the label does not end in the word of its kind: then the line names the whole state.
 */
export function houseWord(state: string, kindWord: string): string | undefined {
  const end = ` ${kindWord}`;
  return state.toLowerCase().endsWith(end.toLowerCase()) && state.length > end.length ? state.slice(0, -end.length) : undefined;
}

/** A statement of rule with the words that a line needs: the label of the state, the word of its kind, the label of the office. */
export type WordedRule = Rule & { /** The label of the state, or of the record of the office. */ stateLabel: string; kindWord: string; officeWord: string; /** The years of the state, for the line of a ruler whose own years nobody gives. */ stateYears?: Years };

/** "Sultan of Morocco" for an office with a record of its own; "Marinid sultan", or "Sultan of the Kingdom of Fez" (a king is "King of Mauretania") for a state whose label does not end in the word of its kind. */
function who(w: WordedRule): string {
  if (isOffice(w.over)) return w.stateLabel;
  const house = houseWord(w.stateLabel, w.kindWord);
  // "Sultan of Morocco" keeps the capital of the country: only the first letter of the office is made small.
  const office = w.officeWord[0]!.toLowerCase() + w.officeWord.slice(1);
  return house ? `${house} ${office}` : `${capital(office)}${office.includes(' of ') ? ', of' : ' of'} ${office === 'king' && w.stateLabel.startsWith('Kingdom of ') ? w.stateLabel.slice('Kingdom of '.length) : stateInSentence(w.stateLabel)}`;
}

/** The statements of one office over one state, in the order of time. */
function groups(list: WordedRule[]): WordedRule[][] {
  const out = new Map<string, WordedRule[]>();
  for (const r of [...list].sort((a, b) => firstYear(a) - firstYear(b))) {
    const k = `${r.over}|${r.office}`;
    out.set(k, [...(out.get(k) ?? []), r]);
  }
  return [...out.values()];
}

/**
 * The line that says what ties a ruler to the country: "Marinid sultan, ruled 1286 to 1307." It is built from the
 * statements of rule and from nothing else.
 */
export function tieOfRuler(list: WordedRule[]): string {
  const parts = groups(list).map((g) => {
    // "ruled from 1259 and from 1269 to 1286": beside an open rule, a span is written with "from" as well.
    const open = g.some((s) => s.from !== undefined && s.to === undefined);
    const years = g.map((s) => yearsInWords(s, open)).filter(Boolean);
    return `${who(g[0]!)}${years.length ? `, ruled ${listed(years)}` : ''}`;
  });
  return parts.length ? `${capital(parts.join('; '))}.` : '';
}

/**
 * The line under the name of a ruler: "Marinid sultan from 1286 to 1307, after Abu Yusuf Yaqub." `before` is the
 * label of the one who ruled before, where the statement names that person and the person is a record. It is said
 * only for a person with one statement of rule: with two, the words would not say which rule it belongs to.
 */
export function lineOfRuler(list: WordedRule[], before?: string): string {
  const parts = groups(list).map((g) => {
    const years = g.map((s) => yearsInWords(s, true)).filter(Boolean);
    // "Amir of the Emirate of Sijilmassa (758 CE to 1055)": with no year of the rule, the years of the state say the time.
    const span = years.length ? undefined : g[0]!.stateYears;
    return `${who(g[0]!)}${years.length ? `${who(g[0]!).includes(', ') ? ',' : ''} ${listed(years)}` : span ? ` (${yearInWords(span[0])} to ${yearInWords(span[1])})` : ''}`;
  });
  if (!parts.length) return '';
  return `${capital(parts.join('; '))}${before && list.length === 1 ? `, after ${before}` : ''}.`;
}

// ---------------------------------------------------------------------------------------------------------------
// Dates.

export { yearsOfDate };

/** The years of error that "about" allows, as the check of the lives counts them. */
const ABOUT = 15;
const reach = (d: DateV): Years => (d.p === 'circa' ? [d.y - ABOUT, d.y + ABOUT] : yearsOfDate(d));

/**
 * The two dates of a life as the record keeps them, and the reason where a date was left out. Nothing is repaired
 * by a guess:
 * - two exact dates more than 130 years apart belong to no one, and nobody knows which is wrong: both go;
 * - a death that cannot lie in or after the time of the birth: both go;
 * - "born in the 13th century" is stored as the year 1300, and "died in 1260" seems to come before it. The two do
 *   not contradict. A record cannot hold an end before its start, so the sharper date stays and the other goes.
 */
export function lifeDates(born: DateV | undefined, died: DateV | undefined): { start?: DateV; end?: DateV; left?: string } {
  const wrong = lifeCannotBe(born, died);
  if (wrong === 'both') return { left: 'a life of more than 130 years: both dates left out' };
  if (wrong === 'start') return { ...(died ? { end: died } : {}), left: 'a birth in a year of two digits: left out' };
  if (!born || !died || died.y >= born.y) return { ...(born ? { start: born } : {}), ...(died ? { end: died } : {}) };
  const [b, d] = [reach(born), reach(died)];
  const width = (y: Years) => y[1] - y[0];
  if (d[1] < b[0] || width(b) === width(d)) return { left: 'a death before the birth: both dates left out' };
  return width(b) < width(d)
    ? { start: born, left: 'a death stored before the birth, and the two can meet: the sharper date stays, the death goes' }
    : { end: died, left: 'a death stored before the birth, and the two can meet: the sharper date stays, the birth goes' };
}

/** Whether a date lies in the years of a state. `inside` only when every year that the date can mean does. */
export function inTheYears(d: DateV | undefined, span: Years): 'inside' | 'outside' | 'reaches outside' | 'none' {
  if (!d) return 'none';
  const [a, b] = yearsOfDate(d);
  if (a >= span[0] && b <= span[1]) return 'inside';
  return b < span[0] || a > span[1] ? 'outside' : 'reaches outside';
}

/** The rules that bring a monument, in the order in which the first one counts. */
export const MONUMENT_RULES = ['state', 'list', 'dated', 'founder', 'article', 'place alone'] as const;
export type MonumentRule = (typeof MONUMENT_RULES)[number];
/** The rule of a monument that belongs to no listed state and stands in a place of the museum. */
export const monumentRule = (m: { dated: boolean; founder: boolean; articles: number }): MonumentRule =>
  m.dated ? 'dated' : m.founder ? 'founder' : m.articles > 0 ? 'article' : 'place alone';

/** What ties a monument to a ruler who is a record. */
export type RulerTies = {
  /** A ruler commissioned, founded, designed or made it. */
  by: boolean;
  /** It bears the name of a ruler. */
  named: boolean;
};

export type OfTheTime = { keep: true; start?: DateV; left?: string } | { keep: false; why: string };

/**
 * Whether a monument belongs to the time of a state, and the date that its record keeps.
 * - A date inside the years of the state: yes.
 * - A ruler of the state commissioned or founded it: yes. A date that lies wholly outside the years contradicts
 *   that statement. Nobody knows which of the two is wrong, so the date is left out and the founder stays.
 * - It bears the name of a ruler: yes, unless its date lies wholly outside the years. A school of today can bear
 *   the name of a sultan.
 */
export function ofTheTime(date: DateV | undefined, ties: RulerTies, span: Years): OfTheTime {
  const at = inTheYears(date, span);
  if (at === 'inside') return { keep: true, start: date };
  if (ties.by) {
    return at === 'outside'
      ? { keep: true, left: 'a date outside the years of the state, and a ruler of the state as founder: the date is left out' }
      : { keep: true, ...(date ? { start: date } : {}) };
  }
  if (ties.named && at !== 'outside') return { keep: true, ...(date ? { start: date } : {}) };
  return {
    keep: false,
    why: at === 'none' ? 'no date and no ruler among its founders' : at === 'outside' ? 'a date outside the years of the state'
      : 'a date to the decade or the century that reaches outside the years of the state',
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Where a thing lies.

/** The units that hold an entity today (P131). A statement with an end date names a unit of an older division. */
export const parentsOfToday = (e: WdEntity): string[] =>
  (e.c.P131 ?? []).filter((x) => !quals(x).P582).map((x) => val<unknown>(x)).filter((v): v is string => typeof v === 'string' && /^Q\d+$/.test(v));

/**
 * The nearest entity above `q` that `goal` accepts: a parent first, then a parent of a parent, at most `depth` steps
 * up. A parent that is no goal is passed through: a quarter with no record lies in a city that has one.
 */
export function nearestAbove(q: string, parents: (q: string) => string[], goal: (q: string) => boolean, depth = 6): string | undefined {
  const seen = new Set([q]);
  let level = parents(q);
  for (let i = 0; i < depth && level.length; i++) {
    const hit = level.find(goal);
    if (hit) return hit;
    const next: string[] = [];
    for (const p of level) {
      if (seen.has(p)) continue;
      seen.add(p);
      next.push(...parents(p));
    }
    level = next;
  }
  return undefined;
}

/**
 * The position of an entity as [latitude, longitude], or the reason why the record has none. A point that lies
 * outside the frame of the maps, and inside it with the two numbers in the other order, stops the tool: a person
 * must look at the entity.
 */
export function positionOf(e: WdEntity): Pick<Rec, 'geo' | 'geop' | 'flags'> | { why: 'none' | 'outside' } {
  const got = framed(val<[number, number] | undefined>(best(e, 'P625')[0]));
  if ('why' in got) {
    if (got.why === 'swapped') throw new Error(`${e.q} (${e.en}): the position lies outside the frame, and inside it with the two numbers in the other order. Look at the entity.`);
    return { why: got.why };
  }
  return { geo: got.geo, geop: 'approx', ...(got.geo[0] < TERRITORY_NORTH ? { flags: ['western-sahara'] } : {}) };
}

// ---------------------------------------------------------------------------------------------------------------
// Names, ids and lines.

/**
 * The names of an entity beside its label: Arabic; Tifinagh only when every letter is in the IRCAM alphabet,
 * because the Latin form beside it is computed letter by letter; French when it is spelled otherwise than the label.
 * `odd` says that a Tifinagh name with other signs was not taken.
 */
export function namesOf(e: WdEntity, label: string, langs: ('ar' | 'zgh' | 'fr')[] = ['ar', 'zgh', 'fr']): { names: Name[]; odd?: true } {
  const names: Name[] = [];
  let odd: true | undefined;
  if (langs.includes('ar') && e.ar) names.push({ t: pairedBrackets(e.ar), lang: 'ar', s: 0 });
  const zgh = langs.includes('zgh') && e.l?.zgh && /[\u2d30-\u2d7f]/u.test(e.l.zgh) ? e.l.zgh : undefined;
  if (zgh && isIrcam(zgh)) names.push({ t: zgh, lang: 'zgh', s: 0 });
  else if (zgh) odd = true;
  const fr = langs.includes('fr') ? e.l?.fr : undefined;
  if (fr && slugify(fr) !== slugify(label) && slugify(fr) !== slugify(e.en ?? '')) names.push({ t: fr, lang: 'fr', s: 0 });
  return { names, ...(odd ? { odd } : {}) };
}

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const ARABIC_ORDINAL: [RegExp, number][] = [[/ال[أا]ول/, 1], [/الثاني/, 2], [/الثالث/, 3], [/الرابع/, 4], [/الخامس/, 5], [/السادس/, 6],
  [/السابع/, 7], [/الثامن/, 8], [/التاسع/, 9], [/العاشر/, 10]];
/**
 * True when the English label and the Arabic name of a ruler both carry a number, and the two differ: "Uthman III"
 * beside "عثمان الثاني", which is "Uthman the second". Two traditions count the rulers of one name in two ways.
 * The museum does not show the two side by side, and it does not choose a number for the Arabic name.
 */
export function numberDiffers(en: string, ar: string | undefined): boolean {
  const roman = [...en.matchAll(/(?<![\p{L}\d])(?:VIII|VII|VI|IV|IX|III|II|I|V|X)(?![\p{L}\d])/gu)].at(-1)?.[0];
  const arabic = ARABIC_ORDINAL.find(([re]) => re.test(ar ?? ''))?.[1];
  return roman !== undefined && arabic !== undefined && ROMAN[roman] !== arabic;
}

/**
 * The slugs to try for a record, the best first: the label, then the label with each of `more` behind it (the place
 * of a monument; the house of a ruler, then the first year of the rule). A word that the slug has already is not
 * added again, and a slug never carries a Wikidata number. The registry adds a counter only when all are taken.
 */
export function slugsOf(label: string, more: string[] = []): string[] {
  const base = slugify(label);
  if (!base) return [];
  const have = new Set(base.split('-'));
  const out = [base];
  for (const m of more) {
    const add = slugify(m).split('-').filter((w) => w && !have.has(w));
    if (add.length) out.push(`${base}-${[...new Set(add)].join('-')}`);
  }
  return [...new Set(out)].filter((s) => !/(?:^|-)q\d+(?:-|$)/.test(s));
}

/** The kinds of monument that people found; the others are built. The words are the two that the lines use. */
const FOUNDED = new Set(['madrasa', 'mosque', 'zawiya', 'synagogue', 'church', 'basilica', 'monastery', 'hospital', 'library',
  'school', 'ribat', 'shrine', 'souk', 'cemetery', 'necropolis', 'garden', 'park', 'medina', 'mellah']);

/** The year of a date for a line: "in 1350", "about 1350", "in the 1340s", "in the 14th century". A day gives its year. */
function when(d: DateV): string {
  if (d.p === 'circa') return dateInWords(d);
  return d.p === 'decade' || d.p === 'century' || d.p === 'millennium' ? `in ${dateInWords(d)}` : `in ${yearInWords(d.y)}`;
}

/**
 * The line under the name of a monument, from its statements: "Madrasa in Fez, founded in 1350." Without a date
 * the line names the rulers who founded or commissioned it. A date with a note is not put in the line: the source
 * gives another year too, and the page prints the date with that note. `kindWord` is the word of schema/kinds.json.
 */
export function lineOfMonument(kind: string, kindWord: string, place: string | undefined, start: DateV | undefined,
  by: { founded?: string[]; commissioned?: string[] } = {}): string {
  const verb = FOUNDED.has(kind) ? 'founded' : 'built';
  const what = `${capital(kindWord)}${place ? ` in ${place}` : ''}`;
  if (start && !start.note) return `${what}, ${verb} ${when(start)}.`;
  // The first founder and the ruler who built what stands there can be two people: the line names both.
  const later = (by.commissioned ?? []).filter((x) => !by.founded?.includes(x));
  if (by.founded?.length) return `${what}, founded by ${listed(by.founded)}${later.length ? `, commissioned by ${listed(later)}` : ''}.`;
  if (by.commissioned?.length) return `${what}, commissioned by ${listed(by.commissioned)}.`;
  return `${what}.`;
}

/**
 * The line under the name of a state: "Sultanate, 1215 to 1465; a seat of the state was Fez." The source names a
 * seat and gives no years for it. "Its seat was Fez" beside the years of the state says that Fez was the seat from
 * the first year, and the Marinids took Fez in 1248: so the line says "a seat", which claims no year.
 */
export function lineOfState(kindWord: string, start: DateV | undefined, end: DateV | undefined, seats: string[], today = false): string {
  const exact = isExactDate(start) && isExactDate(end);
  const years = exact ? `, ${yearInWords(start.y)} to ${yearInWords(end.y)}` : isExactDate(start) && !end ? `, from ${yearInWords(start.y)}` : '';
  const seat = seats.length > 1 ? `; seats of the state ${today ? 'are' : 'were'} ${listed(seats)}` : seats.length ? `; a seat of the state ${today ? 'is' : 'was'} ${seats[0]}` : '';
  return `${capital(kindWord)}${years}${seat}.`;
}

// ---------------------------------------------------------------------------------------------------------------
// Rule set 2: events, groups and works. What brings a record in, its line and its tie (decision D72).

/** An office whose own name names the state ("President of the Republic of the Rif"): schema/rulers.json, `state_offices`. */
export type StateOffice = { wikidata: string; label: string; word: string; over: string };
/** The statements of such an office, as statements of rule over its state. */
export function stateRulesOf(e: WdEntity, offices: StateOffice[], about: Set<string>): Rule[] {
  return officeStatements(e, about).flatMap((st) => {
    const o = offices.find((x) => x.wikidata === st.office);
    return o ? [{ ...st, over: o.over }] : [];
  });
}

/** The kinds of event that have a record. Every other kind is counted and left out. */
export const EVENT_KINDS = new Set(['battle', 'siege', 'war', 'treaty', 'revolt', 'congress', 'earthquake', 'epidemic', 'famine', 'law']);
/** The kinds of group that have a record. A club, a ministry or a university is a group of the present; a party has a rule of its own. */
export const GROUP_KINDS = new Set(['tribe', 'confederation', 'people', 'order', 'brotherhood', 'religious-community', 'community', 'family']);

/**
 * The class and kind that a type gives through the types above it ("subclass of", P279), as far as the stored copy
 * holds them. `known` is the table of the types. At most four steps up, the nearest first.
 */
export function kindAbove(types: string[], above: (q: string) => string[], known: (q: string) => { cls: string; kind: string } | undefined): { cls: string; kind: string } | undefined {
  const seen = new Set<string>();
  let level = types;
  for (let i = 0; i < 5 && level.length; i++) {
    for (const q of level) { const hit = known(q); if (hit) return hit; }
    const next: string[] = [];
    for (const q of level) if (!seen.has(q)) { seen.add(q); next.push(...above(q)); }
    level = next;
  }
  return undefined;
}

export type Verdict = { keep: true } | { keep: false; why: string };
/**
 * Whether an event has a record. The statements must tie it: a place of the museum where it took place, a state of
 * the museum that took part, or a row of schema/ties.json. A power abroad that ruled a part of this ground for a time (a row of
 * `others` with its years) is no such state: France fought at sea and in Chad too. "Country: Morocco" is no tie: a thousand things that
 * have it are no event of the history of the country.
 */
export function keepEvent(kind: string, ties: { places: number; states: number; row: boolean }): Verdict {
  if (!EVENT_KINDS.has(kind)) return { keep: false, why: `event of the kind ${kind}: no record in this rule set` };
  if (ties.places || ties.states || ties.row) return { keep: true };
  return { keep: false, why: 'event with no place and no state of the museum: no tie' };
}
/** A party that was founded before this year, the year of the independence of Morocco, is a group of history. */
export const PARTY_BEFORE = 1956;
/** The latest year that a date can mean: the last of a decade or a century, "about 1934" as its decade, and a later year that its note names. */
const latestYear = (d: DateV): number => Math.max(yearsOfDate(d.p === 'circa' ? { ...d, p: 'decade' } : d)[1], ...(d.note?.match(/\b\d{4}\b/g) ?? []).map(Number));
/**
 * Whether a group has a record: a people of history with a seat, an origin or a home in a place of the museum. A
 * political party comes in by its founding date in the source and by nothing else; its country is its tie, because a party is one of a
 * country. `here` says that the source gives the country of the museum, or that a row of schema/ties.json ties the party.
 * The safety list is asked before every other rule, so no group comes in without it.
 */
export function keepGroup(e: WdEntity, kind: string, places: number, party: { founded?: DateV; here?: boolean } = {}): Verdict {
  if (stopsByWords(e)) return { keep: false, why: 'skip: content-safety (the words of the entity)' };
  if (kind === 'political-party') {
    if (party.founded === undefined) return { keep: false, why: 'party with no founding year in the source: no record' };
    if (latestYear(party.founded) >= PARTY_BEFORE) return { keep: false, why: `party founded in ${PARTY_BEFORE} or later, or at a date that can mean it: a group of the present, no record` };
    return places || party.here ? { keep: true } : { keep: false, why: 'party that no statement places in the country of the museum: no tie' };
  }
  if (!GROUP_KINDS.has(kind)) return { keep: false, why: `group of the kind ${kind}: a group of the present, no record` };
  return places ? { keep: true } : { keep: false, why: 'group with no seat, origin or home in a place of the museum: no tie' };
}
/** Whether a written work has a record: its author is a person of the museum, or its subject is a record. */
export function keepWork(authors: number, subjects: number): Verdict {
  return authors || subjects ? { keep: true } : { keep: false, why: 'work whose author and subject are no records: no tie' };
}

/** A place in a line: a town is a point ("at Annual"), and a province or a region is a land ("in Midelt Province"). */
export type LinePlace = { label: string; wide?: boolean; near?: boolean };
const LAID = new Set(['earthquake', 'epidemic', 'famine', 'revolt', 'congress', 'law']);
const whereOf = (kind: string, places: LinePlace[]): string => {
  if (!places.length) return '';
  return `${places.some((p) => p.near) ? 'at or near' : LAID.has(kind) || places.some((p) => p.wide) ? 'in' : 'at'} ${listed(places.map((p) => p.label))}`;
};
/** A date whose note names another year is not put in a line: the page prints it with the note. Another month of the same year is no doubt about the year. */
const doubtful = (d: DateV): boolean => d.note !== undefined && (!otherYears(d.note).length || otherYears(d.note).some((y) => y !== Math.abs(d.y)));
const span = (start: DateV | undefined, end: DateV | undefined): string => {
  if (!start || doubtful(start)) return '';
  const y = (d: DateV) => (d.p === 'circa' || d.p === 'decade' || d.p === 'century' ? dateInWords(d) : yearInWords(d.y));
  if (end && !doubtful(end) && end.y !== start.y && isExactDate(start) && isExactDate(end)) return `${y(start)} to ${y(end)}`;
  return `${start.p === 'decade' || start.p === 'century' ? 'the ' : ''}${y(start).replace(/^the /, '')}`;
};
/** A name inside a sentence: a state takes the article, by its record or by the word that its name has. */
export type Party = { id?: string; label: string };
const inSentence = (p: Party): string => (!/^(?:person|event)\//.test(p.id ?? '') && STATE_WORD.test(p.label) ? stateInSentence(p.label) : p.label.replace(/^The (?=\p{Lu})/u, 'the '));

/** So many parties stand in the line of an event by name. */
const MOST_PARTIES = 5;

/**
 * The line under the name of an event, from its statements: "Battle of 1437 at Tangier.", "Battle of 1921 at X,
 * between A and B." The word "between" needs two sides (`sides`); a list of two participants says that both took part. Two are named only when the source names two and both have a name: with one of
 * three missing, "between" would be wrong. `parties` are all that the source names. `sides` are the two sides of a war, from a page
 * that was read (schema/record-fixes.json, `parties`). `open` says that the source gives a first year and no last one: "War from 1121".
 */
export function lineOfEvent(kind: string, kindWord: string, start: DateV | undefined, end: DateV | undefined, places: LinePlace[], parties: (Party | undefined)[], sides?: Party[][] | 'opposed' | 'allied', open = false): string {
  // A law is known by its day.
  const when = kind === 'law' && start && !doubtful(start) ? dateInWords(start) : span(start, end), where = whereOf(kind, places);
  const known = parties.filter((p): p is Party => p !== undefined);
  const both = parties.length === 2 && known.length === 2;
  const between = Array.isArray(sides) && sides.length === 2 ? `, between ${listed(sides[0]!.map(inSentence))} on one side and ${listed(sides[1]!.map(inSentence))} on the other`
    : both && sides === 'opposed' ? `, between ${inSentence(known[0]!)} and ${inSentence(known[1]!)}`
      : both ? `; ${inSentence(known[0]!)} and ${inSentence(known[1]!)} took part${sides === 'allied' ? '; the source names no other party' : ''}` : '';
  const states = known.filter((p) => p.id?.startsWith('state/'));
  // Whom the source names stands here in full, and "others" says that there were more: the Sand War is no war of Morocco and France alone.
  const shown = known.slice(0, MOST_PARTIES).map(inSentence);
  const told = !between && !where && states.length ? `; ${listed(shown.length < parties.length ? [...shown, 'others'] : shown)} took part` : '';
  const signed = kind === 'treaty' && where ? `, signed ${where.replace(/^in /, 'in ')}` : where ? ` ${where}` : '';
  return `${capital(kindWord)}${when ? ` ${open ? 'from' : 'of'} ${when}` : ''}${signed}${between}${told}.`;
}

/** The clause that ties an event outside the places of the museum: the states of the museum that took part. */
export function tieOfEvent(parties: (Party | undefined)[]): string | undefined {
  const states = parties.filter((p): p is Party => p?.id?.startsWith('state/') === true);
  return states.length ? `${capital(listed(states.map(inSentence)))} took part.` : undefined;
}

/** The places of a line without those that hold another one of them: "in Al Haouz Province", and not also in its region. */
export function innermost<T extends { id: string }>(places: T[], heldBy: (id: string) => string[]): T[] {
  const above = new Set<string>();
  const climb = (id: string, depth: number) => { if (depth < 8) for (const up of heldBy(id)) if (!above.has(up)) { above.add(up); climb(up, depth + 1); } };
  for (const p of places) climb(p.id, 0);
  return places.filter((p) => !above.has(p.id));
}

/** The parties that the source names by a number only, because the stored copy has no name of them. */
export const unnamedParties = (n: number): string => `${n === 1 ? 'one more party' : `${n} more parties`}, for which the museum's copy of the source has no name`;

/** The title that a work gives itself (P1476), where it says more than the label. Only a title in Latin letters: the Arabic one stands with the names. */
export function titlesOf(e: Pick<WdEntity, 'en' | 'c'>): string[] {
  const list = ((e.c as Record<string, unknown[]>).P1476 ?? []) as { mt?: string; l?: string }[];
  return [...new Set(list.flatMap((x) => (x.l === 'en' && x.mt && x.mt !== e.en ? [x.mt] : [])))];
}

/** What a statement says of the place of a group, in the order in which the line prefers it. */
export const GROUP_PLACES: [property: string, words: string][] = [['P740', 'founded in'], ['P159', 'seated in'], ['P276', 'in'], ['P131', 'in']];
/** "Order, founded in Tamegroute." or "Tribe in Safi." */
export function lineOfGroup(kindWord: string, words: string, places: string[]): string {
  return `${capital(kindWord)}${words === 'in' ? ' ' : ', '}${words} ${listed(places)}.`;
}
/** "Political party of Morocco, founded in 1943; seated in Rabat." The date has the precision of the source; one with another year beside it is left to the page. */
export function lineOfParty(kindWord: string, of: string, start: DateV, seats: string[]): string {
  return `${capital(kindWord)} of ${of}${doubtful(start) ? '' : `, founded ${when(start)}`}${seats.length ? `; seated in ${listed(seats)}` : ''}.`;
}
/** The line and the tie of the house of a state: "Ruling house of the Marinid Sultanate, 1215 to 1465." */
export function lineOfHouse(state: string, years: Years | undefined): string {
  return `Ruling house of the ${state}${years ? `, ${yearInWords(years[0])} to ${yearInWords(years[1])}` : ''}.`;
}

/** "Written work of 1326, by Ibn Abi Zar." */
export function lineOfWork(kindWord: string, start: DateV | undefined, authors: string[], subjects: string[]): string {
  const when = span(start, undefined);
  return `${capital(kindWord)}${when ? ` of ${when}` : ''}${authors.length ? `, by ${listed(authors)}` : subjects.length ? `, about ${listed(subjects)}` : ''}.`;
}

const TITLE_NOISE = new Set(['the', 'of', 'and', 'al', 'el', 'bi', 'fi', 'ibn', 'abi', 'wa']);
const titleWords = (s: string): string[] => slugify(s).split('-').filter((w) => w.length > 2 && !TITLE_NOISE.has(w));
/**
 * Whether a book of the library is an edition of a work: its title names the work by a word group that the work bears,
 * and it names the author. A title that is spelled in the way of its own century counts through the other names of the
 * work and through `spellings`, the forms that a person has read in the catalogue ("Kartas").
 */
export function isEdition(title: string, names: string[], authors: string[], spellings: string[] = []): boolean {
  const have = new Set(slugify(title, 1000).split('-'));
  const byAuthor = authors.some((a) => { const w = titleWords(a); return w.length > 0 && w.every((x) => have.has(x)); });
  const byName = names.some((n) => { const w = titleWords(n); return w.length > 0 && w.length <= 4 && w.every((x) => have.has(x)); });
  return byAuthor && (byName || spellings.some((s) => have.has(slugify(s))));
}
