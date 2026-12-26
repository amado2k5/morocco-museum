// Where a picture of Wikimedia Commons was made, by the words of its title and its categories.
// The word lists are data: schema/commons-places.json. `home` holds the words for places of the country of the
// museum, `elsewhere` the words for places abroad. Pure functions: the caller reads the file.

import { commonsName, type Owner } from './pictures.ts';

export type Places = {
  home: string[]; elsewhere: string[];
  /** A set of the harvest whose category on Commons names one record of the museum: [set, record id]. A person confirmed each row. */
  sets?: [string, string][];
  /** A category (`cat`) or a picture file (`file`) of Commons that several records state, and the one record that it belongs to, with who read it and the day. */
  owners?: Owner[];
};
/** A set that names a time, a subject or a sensitive matter: its pictures come in by a statement about the file, never by the set. */
const NO_TIE = /^(?:morocco-\d+s?|historical-images-.*|cities-of-.*|maps-of-.*|.*-in-(?:art|morocco)|hubert-lyautey|french-conquest|rif-republic|tirailleurs-marocains|moroccan-black-guard)$/;
export type PlaceClass = 'home' | 'elsewhere' | 'both' | 'neither';

/**
 * One pattern for a list of words: whole words, any capitals, `*` at the end for further letters, a space also a hyphen.
 * A list with no word finds nothing.
 */
export function wordPattern(words: string[]): RegExp {
  if (!words.length) return /(?!)/u;
  const one = (w: string): string => {
    const open = w.endsWith('*');
    const body = (open ? w.slice(0, -1) : w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+');
    return open ? `${body}\\p{L}*` : body;
  };
  // The longest word first, so that "ksar el kebir" is found before a shorter word that begins like it.
  const all = [...words].sort((a, b) => b.length - a.length).map(one).join('|');
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${all})(?![\\p{L}\\p{N}])`, 'iu');
}

/** The problems of the word lists themselves. */
export function placesProblems(p: unknown): string[] {
  const out: string[] = [];
  const o = p as Partial<Places> | null;
  for (const k of ['home', 'elsewhere'] as const) {
    const list = o?.[k];
    if (!Array.isArray(list) || !list.length) { out.push(`"${k}" is not a list of words`); continue; }
    const seen = new Set<string>();
    for (const w of list) {
      if (typeof w !== 'string' || !w.trim() || w !== w.trim().toLowerCase()) out.push(`"${k}": "${String(w)}" is not a word in small letters`);
      else if (w.replace(/\*$/, '').length < 3) out.push(`"${k}": "${w}" is shorter than three letters`);
      else if (seen.has(w)) out.push(`"${k}": "${w}" is there twice`);
      seen.add(w);
    }
  }
  if (o?.sets !== undefined && !Array.isArray(o.sets)) out.push('"sets" is not a list of rows');
  const named = new Set<string>();
  for (const row of Array.isArray(o?.sets) ? o.sets : []) {
    const [set, id] = Array.isArray(row) ? row : [];
    if (!Array.isArray(row) || row.length !== 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(set ?? '') || !/^(?:place|monument)\/[a-z0-9-]+$/.test(id ?? '')) { out.push(`"sets": ${JSON.stringify(row)} is not a set and the id of a place or a monument`); continue; }
    if (NO_TIE.test(set!)) out.push(`"sets": "${set}" names a time or a subject, and ties nothing`);
    if (named.has(set!)) out.push(`"sets": "${set}" is there twice; a set names one record`);
    named.add(set!);
  }
  if (o?.owners !== undefined && !Array.isArray(o.owners)) out.push('"owners" is not a list of rows');
  const owned = new Set<string>();
  for (const row of (Array.isArray(o?.owners) ? o.owners : []) as Partial<Owner>[]) {
    const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && v === v.trim();
    const what = row?.cat !== undefined ? 'cat' : 'file';
    if (Object.keys(row ?? {}).sort().join() !== [what, 'id', 'read', 'at'].sort().join() || !text(row[what]) || !text(row.read) || !/^[a-z]+\/[a-z0-9-]+$/.test(row.id ?? '') || !/^\d{4}-\d\d-\d\d$/.test(row.at ?? '')) {
      out.push(`"owners": ${JSON.stringify(row)} is not a category (cat) or a file (file), a record (id), who read it (read) and the day (at)`); continue;
    }
    const key = `${what} ${commonsName(row[what]!)}`;
    if (owned.has(key)) out.push(`"owners": "${row[what]}" is there twice; it belongs to one record`);
    owned.add(key);
  }
  if (Array.isArray(o?.home) && Array.isArray(o?.elsewhere)) {
    for (const w of o.elsewhere) if (o.home.includes(w)) out.push(`"${w}" is in both lists`);
  }
  return out;
}

/** The record that a set of the harvest shows, where the list names one. */
export const recordOfSet = (p: Places, set: string): string | undefined => p.sets?.find((r) => r[0] === set)?.[1];

/** A reader of place words: give it the title and the categories of a picture. */
export function placeReader(p: Places): (texts: string[]) => { cls: PlaceClass; home?: string; elsewhere?: string } {
  const home = wordPattern(p.home);
  const elsewhere = wordPattern(p.elsewhere);
  return (texts) => {
    const t = texts.join(' | ');
    const h = home.exec(t)?.[0];
    const o = elsewhere.exec(t)?.[0];
    return { cls: h && o ? 'both' : h ? 'home' : o ? 'elsewhere' : 'neither', ...(h ? { home: h } : {}), ...(o ? { elsewhere: o } : {}) };
  };
}

/** The sets of `tying` that hold each picture, by its page id. `paths` are the live files of the harvest. */
export function tiedSets(paths: Iterable<string>, tying: string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const p of paths) {
    const m = /^images\/commons\/([^/]+)\/(\d+)\.[^./]+$/.exec(p);
    if (!m || m[2] === undefined || p.endsWith('.json') || !tying.includes(m[1]!)) continue;
    out.set(m[2], [...new Set([...(out.get(m[2]) ?? []), m[1]!])].sort());
  }
  return out;
}
