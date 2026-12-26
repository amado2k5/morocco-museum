// Where a picture of Wikimedia Commons was made, by the words of its title and its categories.
// The word lists are data: schema/commons-places.json. `home` holds the words for places of the country of the
// museum, `elsewhere` the words for places abroad. Pure functions: the caller reads the file.

export type Places = {
  home: string[]; elsewhere: string[];
  /** A set of the harvest whose category names one place or monument, and that record: `["volubilis", "place/volubilis"]`. */
  sets?: [string, string][];
};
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
  if (Array.isArray(o?.home) && Array.isArray(o?.elsewhere)) {
    for (const w of o.elsewhere) if (o.home.includes(w)) out.push(`"${w}" is in both lists`);
  }
  const seen = new Set<string>();
  for (const row of o?.sets ?? []) {
    const [set, id] = Array.isArray(row) ? row : [];
    if (!Array.isArray(row) || row.length !== 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(set)) || !/^(?:place|monument)\/[a-z0-9-]+$/.test(String(id))) out.push(`"sets": ${JSON.stringify(row)} is not a set and the id of a place or a monument`);
    else if (seen.has(set!)) out.push(`"sets": "${set}" is there twice`);
    seen.add(String(set));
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
