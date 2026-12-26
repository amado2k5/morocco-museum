// The rules of the first rule set of the Wikidata tool: one state, its rulers, and the monuments of a land that
// belong to the time of that state. Every function here is pure. tools/ingest/wikidata.ts reads the files and
// writes the records; tests/wikidata-slice.test.ts asks these functions with made-up entities.
import { date as dateInWords, year as yearInWords } from '../../../site/lib/dates.ts';
import { isExactDate, lifeCannotBe } from './chronology.ts';
import { framed, TERRITORY_NORTH } from './frame.ts';
import { outsideLife } from './odd-facts.ts';
import { officeStatements, type OfficeDates, type OfficeStatement, type RuleFile } from './rule.ts';
import { slugify } from './slug.ts';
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
  about_dates: RuleFile['about_dates'];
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
 */
export function ruleOver(st: OfficeStatement, rules: SliceRules, yearsOf: (state: string) => Years | undefined): string | undefined {
  if (!rules.generic_office_ids.some((o) => o.wikidata === st.office)) return undefined;
  const j = st.of === undefined ? undefined : rules.jurisdictions.find((x) => x.wikidata === st.of);
  if (!j) return undefined;
  if (!j.seat_of) return j.id;
  const span = yearsOf(j.seat_of);
  const said = [st.from, st.to, st.at].filter((y): y is number => y !== undefined);
  // A date to the decade or coarser is no year. It cannot say that the statement lies inside the years.
  if (!span || !said.length || st.fromd || st.tod || st.atd) return undefined;
  return said.every((y) => y >= span[0] && y <= span[1]) ? j.seat_of : undefined;
}

/** One statement of rule: the statement of the office, and the state that it is rule over. */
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
  for (const st of officeStatements(e, about)) {
    const over = ruleOver(st, rules, yearsOf);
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

/** The relation "ruler of" of one statement, with its years as the source gives them. */
export function rulerOf(r: Rule): Rel {
  const qual: Record<string, unknown> = { s: 0 };
  for (const k of DATE_KEYS) if (r[k] !== undefined) qual[k] = r[k];
  if (r.circa) qual.circa = true;
  return ['ruler_of', r.over, qual];
}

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
export type WordedRule = Rule & { stateLabel: string; kindWord: string; officeWord: string };

/** "Marinid sultan", or "Sultan of the Kingdom of Fez" for a state whose label does not end in the word of its kind. */
function who(w: WordedRule): string {
  const house = houseWord(w.stateLabel, w.kindWord);
  return house ? `${house} ${w.officeWord.toLowerCase()}` : `${capital(w.officeWord.toLowerCase())} of the ${w.stateLabel}`;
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
    return `${who(g[0]!)}${years.length ? `, ruled ${years.join(' and ')}` : ''}`;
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
    return `${who(g[0]!)}${years.length ? ` ${years.join(' and ')}` : ''}`;
  });
  if (!parts.length) return '';
  return `${capital(parts.join('; '))}${before && list.length === 1 ? `, after ${before}` : ''}.`;
}

// ---------------------------------------------------------------------------------------------------------------
// Dates.

/**
 * The first and the last year that a date can mean. A date to the decade is its ten years, a date to the century
 * its hundred years: the source stores "the 14th century" as one year, and that year is not the date.
 */
export function yearsOfDate(d: DateV): Years {
  const width = d.p === 'decade' ? 10 : d.p === 'century' ? 100 : d.p === 'millennium' ? 1000 : 0;
  if (!width) return [d.y, d.y];
  // The decade "1340s" holds 1340 to 1349. The 14th century holds 1301 to 1400.
  if (width === 10) {
    const a = Math.floor(Math.abs(d.y) / 10) * 10;
    return d.y < 0 ? [-(a + 9), -a] : [a, a + 9];
  }
  const n = Math.ceil(Math.abs(d.y) / width);
  return d.y < 0 ? [-n * width, -((n - 1) * width + 1)] : [(n - 1) * width + 1, n * width];
}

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
  if (langs.includes('ar') && e.ar) names.push({ t: e.ar, lang: 'ar', s: 0 });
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
  if (by.founded?.length) return `${what}, founded by ${listed(by.founded)}.`;
  if (by.commissioned?.length) return `${what}, commissioned by ${listed(by.commissioned)}.`;
  return `${what}.`;
}

/** The line under the name of a state: "Sultanate, 1215 to 1465; its seat was Fez." */
export function lineOfState(kindWord: string, start: DateV | undefined, end: DateV | undefined, seats: string[]): string {
  const exact = isExactDate(start) && isExactDate(end);
  const years = exact ? `, ${yearInWords(start.y)} to ${yearInWords(end.y)}` : '';
  return `${capital(kindWord)}${years}${seats.length ? `; its seat was ${listed(seats)}` : ''}.`;
}
