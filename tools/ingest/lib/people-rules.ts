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
  /** Citizenship of the country, and a place on a must-not-miss list. */ citizen: boolean; listed: boolean;
};

/** The rules that bring a person in. Citizenship alone brings in nobody who is not on a list. */
export function branchesOf(t: PersonTies): Branch[] {
  const by: Branch[] = [];
  for (const b of ['office', 'author', 'born', 'died', 'buried', 'active', 'member'] as const) if (t[b]) by.push(b);
  if (!by.length && t.citizen && t.listed) by.push('listed citizen');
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

/** The one reason for which a tied person has no record, or nothing. `read` is the opening of the article: read and clean, read with a hit, or none. */
export function heldBack(p: { label?: string; age: Age; read: 'clean' | 'hit' | 'none'; publicLife: boolean }): string | undefined {
  if (!p.label) return 'no English label';
  if (p.read === 'hit') return 'a word of the text must be read by hand first';
  if (p.age !== 'old' && p.read === 'none') return 'modern or undated, and no second text on the person was read';
  // A living person is kept with a public office, a published work, or a record in sport or the arts (frames.md, frame 7).
  if ((p.age === 'alive?' || p.age === 'undated') && !p.publicLife) return 'may be alive, with no public office, work or record in sport or the arts';
  return undefined;
}
