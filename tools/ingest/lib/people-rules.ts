// Work order 04: which people of the stored Wikidata have a record (19-source-shapes.md, section 3, "Person"), as rules
// without a file or a network. A ruler and the author of a listed work come in by their own rules (wikidata.ts).
import type { DateV } from './types.ts';

/** The ways in, in the order in which a person is counted: the first one that holds names the rule that brought the record. */
export const BRANCHES = ['office', 'author', 'born', 'died', 'buried', 'active', 'member', 'listed citizen'] as const;
export type Branch = typeof BRANCHES[number];

/** What the statements of a person say, already read against the records of the museum. */
export type PersonTies = {
  /** An office of a state of the list, within the life. */ office: boolean;
  /** The author of a work of the museum. */ author: boolean;
  /** The place of the statement is a place or a monument of the museum. "Active" is the work location (P937); residence is no tie. */
  born: boolean; died: boolean; buried: boolean; active: boolean;
  /** A member of a group of the museum. */ member: boolean;
  /** Citizenship of the country, a place on a must-not-miss list, and a second text that names the country: the list was made by links, and the
   *  source gives the citizenship to people whom nothing else ties to it. */
  citizen: boolean; listed: boolean; named: boolean;
};

/** The rules that bring a person in. Citizenship alone brings in nobody who is not on a list. */
export function branchesOf(t: PersonTies): Branch[] {
  const by: Branch[] = [];
  for (const b of ['office', 'author', 'born', 'died', 'buried', 'active', 'member'] as const) if (t[b]) by.push(b);
  if (!by.length && t.citizen && t.listed && t.named) by.push('listed citizen');
  return by;
}

/** People who died after this year, may be alive, or have no date are read in a second text before they get a record. */
export const MODERN = 1900;
/** Nobody born before this year died after 1900 in any number that matters: a person of 1840 without a death date is dead. */
const LONGEST = 100;
export type Age = 'old' | 'modern' | 'alive?' | 'undated';

/** How near to our time a life is. A year to the decade or the century counts by its last year. */
export function ageOf(start: DateV | undefined, end: DateV | undefined, thisYear: number): Age {
  const latest = (d: DateV): number => d.y + (d.p === 'century' ? 99 : d.p === 'decade' ? 9 : 0);
  if (end) return latest(end) <= MODERN ? 'old' : 'modern';
  if (!start) return 'undated';
  if (latest(start) + LONGEST <= MODERN) return 'old';
  return latest(start) + LONGEST + 10 < thisYear ? 'modern' : 'alive?';
}

/** True for a person who may be alive and is under 18, or can be. */
export const isMinor = (start: DateV | undefined, end: DateV | undefined, thisYear: number): boolean => !end && start !== undefined && start.y >= thisYear - 18;

/** The one reason for which a tied person has no record, or nothing. `does`: an office or a work is stated. `read` is the opening of the article: read and clean, read with a hit, or none. */
export function heldBack(p: { label?: string; age: Age; read: 'clean' | 'hit' | 'none'; publicLife: boolean; does: boolean; minor: boolean }): string | undefined {
  if (!p.label) return 'no English label';
  if (p.read === 'hit') return 'a word of the text must be read by hand first';
  if (p.age !== 'old' && p.read === 'none') return 'modern or undated, and no second text on the person was read';
  if (p.minor) return 'may be under 18';
  // Known by a place and two dates alone, a person of our time is a victim, a relative or a private person (frame 7).
  if (p.age === 'modern' && !p.does) return 'modern, and the source states no office and no work';
  // A living person is kept with a public office, a published work, or a record in sport or the arts (frames.md, frame 7).
  if ((p.age === 'alive?' || p.age === 'undated') && !p.publicLife) return 'may be alive, with no public office, work or record in sport or the arts';
  return undefined;
}

// The words of a record -------------------------------------------------------------------------------------------------

const listed = (w: string[]): string => (w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0] ?? '');
const sentence = (s: string): string => `${s[0]!.toUpperCase()}${s.slice(1)}.`;
/** A year that a line can say: an exact one, written with "about" where the source is not sure. */
const inYear = (d: DateV | undefined): string => (!d || d.note || !(d.p === undefined || ['day', 'month', 'year', 'circa'].includes(d.p)) || d.y < 0 ? '' : ` ${d.p === 'circa' ? 'about' : 'in'} ${d.y}`);

export type Held = { office: string; from?: number; to?: number };
export type Told = {
  /** The offices of a state of the museum, and the work: the values that a reader has read (schema/values.json). */
  offices: Held[]; work: string[];
  /** Offices of another country that a line can say by themselves (`saysWhere`): they stand before the work. */ abroad?: Held[];
  /** The labels of the places of the life. */
  born?: string; died?: string; buried?: string; active?: string;
  start?: DateV; end?: DateV;
  /** The person may be living: the line says the office or the work, and nothing of the life. */ living: boolean;
};

/** "1995 to 1997", "from 1995", "in 1995". */
const yearsHeld = (h: Held): string => (h.from !== undefined && h.to !== undefined ? (h.from === h.to ? ` in ${h.from}` : ` from ${h.from} to ${h.to}`) : h.from !== undefined ? ` from ${h.from}` : h.to !== undefined ? ` until ${h.to}` : '');

/** True when an office names its state: "sultan of Morocco" for the Kingdom of Morocco, "Almohad caliph" for the Almohad Caliphate. */
export const namesTheState = (office: string, state: string): boolean =>
  (state.toLowerCase().match(/\p{L}{5,}/gu) ?? []).some((w) => !/^(?:kingdom|dynasty|emirate|sultanate|caliphate|confederation|republic|state|empire)$/.test(w) && office.toLowerCase().includes(w.slice(0, 6)));

/** An office of a party, an academy or a society, and not of a state. */
const OF_A_BODY = /\b(?:Union|International|Federation|Confederation|Academy|Acad[eè]mi[ae]|Association|Society|Club|Party|Forces|League|Foundation|Institute|University)\b/;
const SEAT = /^(?:member|deputy|senator|substitute member)\b|^Knesset member$/i;

/** At most two offices, or `most`, each with all its years. A seat in a parliament comes after an office of one person. */
export function lineOfOffices(list: Held[], most = 2): string {
  const by = new Map<string, Held[]>();
  // "Prime Minister" and "prime Minister" are one office.
  const written = new Map<string, string>();
  for (const h of list) { const key = h.office.toLowerCase(); if (!written.has(key)) written.set(key, h.office); by.set(written.get(key)!, [...(by.get(written.get(key)!) ?? []), h]); }
  // The head of a state or a government first, then a minister, any other office of one person, an ambassador, a seat.
  const seat = (o: string): number => (SEAT.test(o) ? 4 : /\bambassador\b/i.test(o) ? 3 : !OF_A_BODY.test(o) && /^(?:sultan|king|queen|emir|amir|caliph|emperor|regent|prime minister|head of government|president of (?!the (?:house|senate|chamber)))\b/i.test(o) ? 0 : /\bminister\b/i.test(o) ? 1 : 2);
  // Three terms that follow each other are one span: "from 2007 to 2021".
  for (const [o, held] of by) by.set(o, held.sort((a, b) => (a.from ?? a.to ?? 0) - (b.from ?? b.to ?? 0)).reduce<Held[]>((l, h) => {
    const last = l.at(-1);
    // A term inside the span before it says nothing more.
    if (last?.to !== undefined && h.from !== undefined && h.from < last.to && (h.to === undefined || h.to <= last.to)) return l;
    if (last?.to !== undefined && last.to === h.from) { l[l.length - 1] = { office: o, ...(last.from !== undefined ? { from: last.from } : {}), ...(h.to !== undefined ? { to: h.to } : {}) }; return l; }
    return [...l, h];
  }, []));
  return sentence([...by].sort((a, b) => seat(a[0]) - seat(b[0])).slice(0, most).map(([office, held]) => {
    const years = [...new Set(held.filter((h) => h.from !== undefined || h.to !== undefined).sort((a, b) => (a.from ?? a.to!) - (b.from ?? b.to!)).map(yearsHeld))];
    // The source gives many a seat no end: "from 2016" would say that the person sits there today.
    if (SEAT.test(office) && held.at(-1)!.from !== undefined && held.at(-1)!.to === undefined) return `${office}, a seat taken in ${listed([...new Set(held.map((h) => h.from ?? h.to!))].map(String))}`;
    return `${office}${listed(years.map((y) => y.trim())).replace(/^(?=.)/, ' ')}`;
  }).join('; '));
}

/**
 * The line under the name, from the statements alone: "Finance Minister of Morocco from 1977 to 1979.", "Historian and poet, died
 * in Fez in 1368." It names no people and no faith, and it praises nobody. Nothing to say: no line, and then no page.
 */
export function lineOfPerson(t: Told): string | undefined {
  if (t.offices.length) return lineOfOffices(t.offices);
  const work = t.abroad?.length ? lineOfOffices(t.abroad, 1).slice(0, -1) : listed([...new Set(t.work)].slice(0, 3));
  if (t.living) return work ? sentence(work) : undefined;
  // The place of the death or of the grave says more of a grown life than the place of the birth.
  const where = t.died ? `died in ${t.died}${inYear(t.end)}` : t.buried ? `buried in ${t.buried}` : t.active ? `worked in ${t.active}` : t.born ? `born in ${t.born}${inYear(t.start)}` : '';
  const life = !work && t.born && t.died ? `born in ${t.born}${inYear(t.start)}, ${where}` : where;
  const line = [work, life].filter(Boolean).join(', ');
  return line ? sentence(line) : undefined;
}

/**
 * The line where the source happens to have the same words as its description: "Association football player." The museum copies no description of
 * Wikidata (target T7), so the line says the tie too.
 */
export const lineOfItsOwn = (line: string, theirs: string | undefined, tie: string, work?: string): string => {
  const bare = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[.?!\s]+$/u, '').replace(/\s+/g, ' ').trim();
  if (theirs === undefined || bare(theirs) !== bare(line)) return line;
  // The tie can be the same office: then the work stands beside it.
  if (bare(tie) === bare(line)) return work ? `${work.charAt(0).toUpperCase()}${work.slice(1)}, ${line}` : line;
  return `${line.replace(/\.$/, '')}, ${tie.charAt(0).toLowerCase()}${tie.slice(1)}`;
};

/** The word of caution in the first sentence of an article, or nothing. The person's own name does not count: Jihad is a first name. */
export function cautionIn(text: string, label: string, patterns: RegExp[]): string | undefined {
  const first = (text.split(/(?<=[\p{L}\p{N})]{2}\.)\s/u)[0] ?? '').slice(0, 400);
  const names = new Set(label.toLowerCase().match(/\p{L}+/gu) ?? []);
  const said = first.replace(/\p{L}+/gu, (w) => (names.has(w.toLowerCase()) ? '' : w));
  for (const p of patterns) { const m = p.exec(said); if (m) return m[0]; }
  return undefined;
}

/**
 * The word of a charge, an arrest or a trial anywhere in the opening of an article. A person who may be living and is known for that has no page (frame 7), and
 * the first sentence often says "journalist" where the second tells of the prison. The one who judges it reads the text and writes a row in `keep`.
 */
export function chargeIn(texts: string[], pattern: RegExp): string | undefined {
  for (const t of texts) { const m = pattern.exec(t); if (m) return m[0]; }
  return undefined;
}

/**
 * True for an office that names its country or its house: "King of Portugal", "member of the French National Assembly", "Knesset member". "president" alone says
 * nothing. An office of the Sahrawi Republic stays a fact with its source and does not head a line: the matter is contested (frames.md, frame 2).
 */
export const saysWhere = (office: string): boolean => /\p{L}[\p{L}-]* .*\p{Lu}|^Knesset member$/u.test(office) && !/Sahrawi|High Commissioner/.test(office) && !OF_A_BODY.test(office);

/** What the page of a person who may be living leaves out: the day and the month of the birth. */
export const yearOnly = (d: DateV | undefined): DateV | undefined => (d && (d.p === 'day' || d.p === 'month') ? { y: d.y, p: 'year', ...(d.cal ? { cal: d.cal } : {}), ...(d.s !== undefined ? { s: d.s } : {}) } : d);

/**
 * True for an office that a state gives or that is held for it. "ambassador of Japan to Morocco" has Morocco as its jurisdiction in the source
 * too, and is an office of Japan.
 */
export const officeOfTheState = (label: string): boolean => !/\b(?:to|in) (?:Morocco|Marocco|Northern Africa)$/i.test(label);
