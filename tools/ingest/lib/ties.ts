// Two kinds of tie to the country of the museum stand here. The first half: the one line that says what a person from another country has to do with the country of the museum (schema/ties.json).
// Without it the page of a Roman emperor, or of a scholar of Mecca who had studied in Fez, does not say why the museum has it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { country } from './country.ts';
import { ROOT } from './paths.ts';
import type { Fact, Rec, Src } from './types.ts';

export type TiesFile = {
  about: string;
  offices: { offices: string[]; years: [number, number]; tie: string; src: Src }[];
  books: { im?: string; wikidata?: string; label: string; tie: string; src: Src; says: string }[];
  im: { im: string; label: string; tie: string; says: string }[];
  /** The rules for the things of the collections: `objectTie` below. */
  objects: ObjectTies;
};

/** The key of the fact; the page prints it with a capital: "In Morocco". */
export const TIE = `in ${country().name}`;

let file: TiesFile | undefined;
export const tiesFile = (): TiesFile => (file ??= JSON.parse(readFileSync(join(ROOT, 'schema', 'ties.json'), 'utf8')) as TiesFile);

/** The same letters for a comparison: no vowel marks, no marks of direction, one space. */
const plain = (s: string): string => s.replace(/[\u064b-\u0652\u0670\u0640\u200e\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ');

/**
 * Adds the lines of a record to its facts, first in the list. `own` is the whole record of islam.museum, for a record that
 * comes from there. Returns the rows that were used; a row that no record uses must stop the ingest (`unusedTies`).
 */
export function addTies(rec: { ext?: Rec['ext']; label: string; facts: Fact[]; rel: Rec['rel']; src: Src[]; start?: Rec['start']; end?: Rec['end'] }, key: { im?: string; wikidata?: string; label: string }, own?: unknown, f: TiesFile = tiesFile()): object[] {
  const used: object[] = [];
  const add: Fact[] = [];
  const say = (tie: string, src?: Src) => {
    if (add.some((x) => x.v === tie)) return;
    const s = src ? (rec.src.findIndex((x) => x.id === src.id && x.loc === src.loc) + 1 || rec.src.push({ ...src })) - 1 : 0;
    add.push({ k: TIE, v: tie, s });
  };
  for (const b of f.books) {
    if ((b.im === undefined || b.im !== key.im) && (b.wikidata === undefined || b.wikidata !== key.wikidata)) continue;
    if (b.label !== key.label) throw new Error(`schema/ties.json expects the label "${b.label}" for ${b.im ?? b.wikidata}; the source has "${key.label}"`);
    used.push(b);
    say(b.tie, b.src);
  }
  for (const r of f.im) {
    if (r.im !== key.im) continue;
    if (r.label !== key.label) throw new Error(`schema/ties.json expects the label "${r.label}" for ${r.im}; islam.museum has "${key.label}"`);
    if (!plain(JSON.stringify(own)).includes(plain(r.says))) throw new Error(`schema/ties.json: the record ${r.im} of islam.museum does not hold the words "${r.says}"`);
    used.push(r);
    say(r.tie);
  }
  for (const o of f.offices) {
    const held = [
      ...(rec.rel ?? []).filter((x) => x[0] === 'held_office' && o.offices.includes(x[1])).map((x) => [x[2]?.from ?? x[2]?.at, x[2]?.to ?? x[2]?.at]),
      ...rec.facts.filter((x) => x.k === 'office' && o.offices.includes(String(x.v))).map((x) => (/^(-?\d+)?\/?(-?\d+)?$/.exec(x.at ?? '') ?? []).slice(1).map((y) => (y ? Number(y) : undefined))),
    ] as [number | undefined, number | undefined][];
    // An office with no year: the last fifteen years of the life. Nobody rules in the cradle.
    if (held.some(([a, b]) => {
      const to = b ?? a ?? rec.end?.y;
      const from = a ?? (to === undefined ? undefined : to - 15);
      return from !== undefined && to !== undefined && from < o.years[1] && to > o.years[0];
    })) say(o.tie, o.src);
  }
  rec.facts.unshift(...add);
  return used;
}

// ---------------------------------------------------------------------------------------------------------------
// The tie of an object of a collection (decision D71). Five rules, in this order; the first that answers decides:
//
//   a  a place field names the country, Western Sahara, or a place, a land or a state of the museum
//   b  the culture, the dynasty, the period or the reign names a state of schema/states.json
//   c  the maker is a person of the museum, by the Wikidata address that the source gives
//   d  the object is a picture, and its title names the country or a place of the museum
//   e  every place field is empty, and the holder gives the culture as a word of `culture` (schema/ties.json) and no more
//
// An object without an answer is left out and counted. A tie keeps the doubt of the source ("probably", "or").

export type TieLetter = 'a' | 'b' | 'c' | 'd' | 'e';
export type ObjectTie = {
  letter: TieLetter;
  tie: string;
  /** An edge to a place of the museum that the words name, with the doubt of the source. */
  edge?: { p: 'made_in' | 'found_at' | 'depicts'; id: string; cert?: string };
  /** Rule b: the state. Rule c: the person. */
  of?: string;
};
export type ObjectTies = { capital: { word: string; why: string }[]; /** Rule e: the word for the culture of the country. */ culture: { word: string; why: string }[]; never: { word: string; why: string }[]; out: { key: string; label: string; why: string }[] };

/** The fields that the rules read, under the names of the source shapes. */
export type TieFields = {
  /** The name of the holder, for the line of rule e. */
  holder?: string;
  /** The words before the place: "Made in", "Attributed to", "From". */
  placeType?: string;
  country?: string; region?: string; subregion?: string; locale?: string; locus?: string; excavation?: string;
  city?: string; state?: string; county?: string;
  culture?: string; dynasty?: string; period?: string; reign?: string;
  /** Wikidata ids of the makers. */
  makers?: string[];
  title?: string; classification?: string; name?: string;
};

/** Letters for a comparison: no accents, small, one space for every other sign. */
const fold = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f\u02bb-\u02bf'’‘`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const LATIN = /^[\p{Script=Latin}\p{M}\p{N}\p{P}\p{Zs}]+$/u;
/** The words of an administrative unit around its name: "Rabat Prefecture", "Province de Tétouan". */
const bareUnit = (s: string): string => s.replace(/\s+(?:Prefecture|Province)$/i, '').replace(/^(?:pr[ée]fecture|province)\s+(?:de\s+|d['’]\s*)?/i, '').replace(/^The\s+/, '');
const UNIT_KIND = new Set(['province', 'prefecture', 'region', 'commune']);
/** The kinds whose name alone, in the title of a picture, is a tie. "Berger" is a quarter of a town, a French word and a surname. */
const TOWN_KIND = new Set(['city', 'town', 'ancient-city']);

type Named = { words: string; label: string; id?: string; /** A name that needs the name of the country beside it in a title. */ small?: boolean };

/** The names that the rules look for, from the records of the museum. */
export class TieNames {
  private names: Named[] = [];
  private states: { words: string; id: string; house: string }[] = [];
  private people = new Map<string, { id: string; label: string }>();
  private capital: Set<string>;
  private never: Set<string>;
  private cultures: Set<string>;

  constructor(records: Iterable<Pick<Rec, 'id' | 'kind' | 'label' | 'names' | 'ext'>>, file: ObjectTies = tiesFile().objects) {
    this.capital = new Set(file.capital.map((x) => fold(x.word).toLowerCase()));
    this.never = new Set(file.never.map((x) => fold(x.word).toLowerCase()));
    this.cultures = new Set(file.culture.map((x) => x.word));
    const own = country().name;
    this.names.push({ words: own, label: own }, { words: 'Western Sahara', label: 'Western Sahara' });
    for (const r of records) {
      const cls = r.id.slice(0, r.id.indexOf('/'));
      if (cls === 'person') { if (r.ext?.wikidata) this.people.set(r.ext.wikidata, { id: r.id, label: r.label }); continue; }
      if (cls !== 'place' && cls !== 'land' && cls !== 'state') continue;
      const all = [r.label, ...(r.names ?? []).filter((n) => LATIN.test(n.t) && !n.inf).map((n) => n.t)];
      if (cls === 'state') {
        const house = r.label.replace(/\s+(?:Sultanate|Emirate|Caliphate|Kingdom|dynasty|Empire|state)$/i, '');
        for (const n of new Set([...all, house])) this.states.push({ words: n, id: r.id, house });
      }
      for (const n of new Set(all.map(bareUnit))) {
        // Only a place that is no unit of the administration takes an edge: "Rabat" in a catalogue is the town.
        this.names.push({ words: n, label: bareUnit(r.label), ...(cls === 'place' && !UNIT_KIND.has(r.kind) ? { id: r.id } : {}), ...(cls === 'place' && !TOWN_KIND.has(r.kind) ? { small: true } : {}) });
      }
    }
    // The longest name first, and a name with a record of its own before one without.
    this.names.sort((x, y) => y.words.length - x.words.length || Number(!!y.id) - Number(!!x.id) || ((x.id ?? '') < (y.id ?? '') ? -1 : 1));
  }

  /** The names that a text holds as whole words. The country and Western Sahara have no id. */
  in(text: string | undefined): Named[] {
    if (!text) return [];
    const t = ` ${fold(text)} `;
    const low = t.toLowerCase();
    return this.names.filter((n) => {
      const w = fold(n.words);
      const l = w.toLowerCase();
      if (!l || this.never.has(l)) return false;
      if (!this.capital.has(l)) return low.includes(` ${l} `);
      return t.includes(` ${w} `) || t.includes(` ${w.toUpperCase()} `);
    });
  }

  stateIn(text: string | undefined): { id: string; house: string } | undefined {
    const low = ` ${fold(text ?? '').toLowerCase()} `;
    return this.states.find((s) => low.includes(` ${fold(s.words).toLowerCase()} `));
  }

  /** The whole field is the word: "Spanish or Moroccan (?)" and "possibly Moroccan" are a doubt and no tie. */
  culture(text: string | undefined): string | undefined { const t = line(text); return this.cultures.has(t) ? t : undefined; }

  person(q: string): { id: string; label: string } | undefined { return this.people.get(q); }
}

const DOUBT = /^(probably|possibly|perhaps)\s+/i;
const PICTURE = /\b(?:paintings?|drawings?|prints?|photographs?|watercolou?rs?)\b/i;
const line = (s: string | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * The tie of an object, or undefined. A field of the country that names only other countries is not outvoted by the
 * name of a small place: a town can have the name of a town elsewhere.
 */
export function objectTie(o: TieFields, names: TieNames): ObjectTie | undefined {
  const fields = [o.excavation, o.locus, o.locale, o.city, o.county, o.state, o.subregion, o.region, o.country].map(line);
  const own = names.in(o.country).some((n) => !n.id);
  const found = line(o.country) && !own ? [] : fields.flatMap((f) => names.in(f));
  if (found.length) {
    let doubt = '';
    const words: string[] = [];
    for (const f of fields) {
      const d = DOUBT.exec(f);
      if (d && !doubt) doubt = d[1]!.toLowerCase();
      const w = f.replace(DOUBT, '').replace(/^(?=(?:Mosque|Tomb|Palace|Madrasa|Medersa) of )/, 'the ');
      if (w && !words.some((x) => x.toLowerCase() === w.toLowerCase())) words.push(w);
    }
    const where = words.join(', ');
    const type = line(o.placeType);
    const made = /\b(?:made in|country of origin|attributed to)$/i.test(type);
    const dug = /\b(?:found|excavated)\b/i.test(type) || Boolean(line(o.excavation));
    if (/^(?:probably|possibly|perhaps)\b/i.test(type)) doubt ||= DOUBT.exec(`${type} `)?.[1]?.toLowerCase() ?? '';
    // Without a word of the source on how the place belongs to the thing, the tie claims no more than "from".
    const verb = made ? 'made in' : dug ? 'found at' : 'from';
    const said = `${doubt ? `${doubt} ` : ''}${verb} ${where}${/attributed/i.test(type) ? ', by attribution' : ''}`;
    const place = /\bor\b/i.test(where) ? undefined : found.find((n) => n.id);
    const p = made ? 'made_in' as const : dug || /\bfrom$/i.test(type) ? 'found_at' as const : undefined;
    const cert = [doubt, /attributed/i.test(type) ? 'attributed' : ''].filter(Boolean).join(', ');
    return { letter: 'a', tie: said[0]!.toUpperCase() + said.slice(1), ...(p && place ? { edge: { p, id: place.id!, ...(cert ? { cert } : {}) } } : {}) };
  }
  for (const f of [o.culture, o.dynasty, o.period, o.reign]) {
    const s = names.stateIn(f);
    if (s) return { letter: 'b', tie: `Of the ${s.house} time`, of: s.id };
  }
  for (const q of o.makers ?? []) {
    const m = names.person(q);
    if (m) return { letter: 'c', tie: `Made by ${m.label}`, of: m.id };
  }
  if (PICTURE.test(`${o.classification ?? ''} ${o.name ?? ''}`)) {
    const said = names.in(o.title);
    const shown = said.some((n) => n.label === country().name) ? said : said.filter((n) => !n.small);
    if (shown.length) {
      const place = shown.find((n) => n.id) ?? shown.find((n) => n.label !== country().name);
      const all = [...new Set([place?.label, shown.some((n) => n.label === country().name) || place?.id ? country().name : undefined].filter(Boolean))];
      return { letter: 'd', tie: `Shows ${all.join(', ')}, by its title`, ...(place?.id ? { edge: { p: 'depicts', id: place.id } } : {}) };
    }
  }
  // The holder names no place at all: the tie says whose word it is, and there is no edge.
  const culture = fields.some(Boolean) ? undefined : names.culture(o.culture);
  if (culture && o.holder) return { letter: 'e', tie: `${o.holder} gives its culture as ${culture}` };
  return undefined;
}

/** The reason why the list takes an object out although a rule gives it a tie. A title that changed stops the run. */
export function objectOut(key: string, title: string, f: ObjectTies = tiesFile().objects): string | undefined {
  const row = f.out.find((x) => x.key === key);
  if (row && row.label !== title) throw new Error(`schema/ties.json expects the title "${row.label}" for ${key}; the source has "${title}"`);
  return row?.why;
}
