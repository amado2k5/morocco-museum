// Two kinds of tie to the country of the museum stand here. The first half: the one line that says what a person from another country has to do with the country of the museum (schema/ties.json).
// Without it the page of a Roman emperor, or of a scholar of Mecca who had studied in Fez, does not say why the museum has it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { country } from './country.ts';
import { ROOT } from './paths.ts';
import { abroadIn, stateFile } from './states.ts';
import type { Fact, Rec, Src } from './types.ts';

export type TiesFile = {
  about: string;
  offices: { offices: string[]; years: [number, number]; tie: string; src: Src }[];
  books: { im?: string; wikidata?: string; label: string; tie: string; src: Src; says: string }[];
  im: { im: string; label: string; tie: string; says: string }[];
  /** Wikidata id, label of the stored Wikidata, the clause. */
  entities?: string[][];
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
//   c  the maker is a person of the museum, by the Wikidata address that the source gives; or the ruler or the state in
//      whose name a coin was struck is a record of the museum, by the same address
//   d  the object is a picture, and its title names the country or a place of the museum
//   e  every place field is empty, and the holder gives the culture as a word of `culture` (schema/ties.json) and no more
//
// An object without an answer is left out and counted. The line of a tie is the statement of the holder, in its words
// and with its doubt ("probably", "or", "attributed"): the museum adds no certainty.

export type TieLetter = 'a' | 'b' | 'c' | 'd' | 'e';
export type ObjectTie = {
  letter: TieLetter;
  tie: string;
  /** An edge to a place of the museum that the words name, with the doubt of the source. */
  edge?: { p: 'made_in' | 'found_at' | 'related_to' | 'depicts'; id: string; cert?: string };
  /** The tie as a part of a sentence ("attributed to Fez, Morocco"), where it can be one. */
  where?: string;
  /** Rule b: the state. Rule c: the maker, or the ruler or the state that issued the coin. */
  of?: string;
};
export type ObjectTies = { capital: { word: string; why: string }[]; /** Rule e: the word for the culture of the country. */ culture: { word: string; why: string }[]; never: { word: string; why: string }[]; out: { key: string; label: string; why: string }[];
  /** An old spelling that the title of a holder brings: the word, the place, the holder's record as its source. `places.ts` gives it to the place as a variant name. */
  spelled?: { word: string; place: string; src: { id: string; loc: string; url: string }; why: string }[];
  /** A work whose title names a place that the work does not show: the tie stands, and there is no edge. */
  shows_none?: { key: string; label: string; why: string }[];
  /** A fact from the longer text of the holder, in the museum's words: `says` must stand in that text. With `place`, the thing was made there. */
  notes?: { key: string; label: string; k: string; v: string; says: string; place?: string }[] };

/** The fields that the rules read, under the names of the source shapes. */
export type TieFields = {
  /** The name of the holder, for the line of rule e. */
  holder?: string;
  /** The short name of the holder, for the lines of the other rules: "The Met". */
  called?: string;
  /** The words before the place: "Made in", "Attributed to", "From". */
  placeType?: string;
  country?: string; region?: string; subregion?: string; locale?: string; locus?: string; excavation?: string;
  city?: string; state?: string; county?: string;
  culture?: string; dynasty?: string; period?: string; reign?: string;
  /** Wikidata ids of the makers. */
  makers?: string[];
  /**
   * The rulers and the states in whose name a coin was struck, by their Wikidata ids: the field of the holder for the
   * authority, and never the person whom the coin shows. `doubt` is the word of the holder: "possibly".
   */
  issuers?: { q: string; doubt?: string }[];
  /** Where the coin was struck, in the words of the holder: "Caesarea (Iol)". It is a part of the line and makes no edge. */
  mint?: string;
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
  private issuing = new Map<string, { id: string; label: string }>();
  private capital: Set<string>;
  private never: Set<string>;
  private cultures: Set<string>;

  constructor(records: Iterable<Pick<Rec, 'id' | 'kind' | 'label' | 'names' | 'ext'>>, file: ObjectTies = tiesFile().objects) {
    this.capital = new Set(file.capital.map((x) => fold(x.word).toLowerCase()));
    this.never = new Set(file.never.map((x) => fold(x.word).toLowerCase()));
    this.cultures = new Set(file.culture.map((x) => x.word));
    const own = country().name;
    this.names.push({ words: own, label: own }, { words: 'Western Sahara', label: 'Western Sahara' });
    const abroad = abroadIn(stateFile()).ids;
    for (const r of records) {
      const cls = r.id.slice(0, r.id.indexOf('/'));
      // A power abroad ties nothing, and the state of today is the country, whose name stands in the list already.
      if (abroad.has(r.id) || (cls === 'state' && r.ext?.wikidata === country().wikidata)) continue;
      if ((cls === 'person' || cls === 'state') && r.ext?.wikidata) this.issuing.set(r.ext.wikidata, { id: r.id, label: r.label });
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
    const hits = this.names.filter((n) => {
      const w = fold(n.words);
      const l = w.toLowerCase();
      if (!l || this.never.has(l)) return false;
      if (!this.capital.has(l)) return low.includes(` ${l} `);
      return t.includes(` ${w} `) || t.includes(` ${w.toUpperCase()} `);
    });
    // "Fez-Meknes" is a region and neither of its towns: a name inside the longer name of a unit, a land or a state does not count.
    const wide = hits.filter((n) => !n.id).map((n) => ` ${fold(n.words).toLowerCase()} `);
    return hits.filter((n) => {
      const w = ` ${fold(n.words).toLowerCase()} `;
      const longer = wide.filter((x) => x !== w && x.includes(w));
      return !longer.length || longer.reduce((s, x) => s.replaceAll(x, ' | '), low).includes(w);
    });
  }

  stateIn(text: string | undefined): { id: string; house: string } | undefined {
    const low = ` ${fold(text ?? '').toLowerCase()} `;
    return this.states.find((s) => low.includes(` ${fold(s.words).toLowerCase()} `));
  }

  /** The whole field is the word: "Spanish or Moroccan (?)" and "possibly Moroccan" are a doubt and no tie. */
  culture(text: string | undefined): string | undefined { const t = line(text); return this.cultures.has(t) ? t : undefined; }

  /** The text holds the word for the culture of the country, alone or beside another. */
  namesCulture(text: string): boolean { const t = ` ${fold(text).toLowerCase()} `; return [...this.cultures].some((w) => t.includes(` ${fold(w).toLowerCase()} `)); }

  person(q: string): { id: string; label: string } | undefined { return this.people.get(q); }

  /** The ruler or the state of the museum with this Wikidata id. */
  issuer(q: string): { id: string; label: string } | undefined { return this.issuing.get(q); }
}

const DOUBT = /^(probably|possibly|perhaps)\s+/i;
const PICTURE = /\b(?:paintings?|drawings?|prints?|photographs?|watercolou?rs?)\b/i;
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const line = (s: string | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

/** A name inside a text of the holder, in the spelling of the museum: "Sale" gives "Salé" where the place is that record. */
function ownSpelling(text: string, place: Named): string {
  if (fold(text).toLowerCase() === fold(place.words).toLowerCase()) return place.label;
  const parts = text.split(/(\s*,\s*)/);
  return parts.map((x) => (fold(x).toLowerCase() === fold(place.words).toLowerCase() ? place.label : x)).join('');
}

/**
 * The tie of an object, or undefined. The line is the statement of the holder, in its words and with its doubt; the
 * museum adds no certainty. A field of the country that names only other countries is not outvoted by the name of a
 * small place: a town can have the name of a town elsewhere.
 */
export function objectTie(o: TieFields, names: TieNames): ObjectTie | undefined {
  const holder = o.called ?? o.holder ?? 'The holder';
  const inside = holder.replace(/^The /, 'the ');
  const fields = [o.excavation, o.locus, o.locale, o.city, o.county, o.state, o.subregion, o.region, o.country].map(line);
  const own = names.in(o.country).some((n) => !n.id);
  const found = line(o.country) && !own ? [] : fields.flatMap((f) => names.in(f));
  if (found.length) {
    const place = fields.some((f) => /\bor\b/i.test(f)) ? undefined : found.find((n) => n.id);
    const parts: { text: string; doubt?: string }[] = [];
    for (const f of fields) {
      const doubt = DOUBT.exec(f)?.[1]?.toLowerCase();
      const bare = f.replace(DOUBT, '').replace(/^(?=(?:Mosque|Tomb|Palace|Madrasa|Medersa) of )/, 'the ');
      const text = place ? ownSpelling(bare, place) : bare;
      if (text && !parts.some((x) => x.text.toLowerCase() === text.toLowerCase())) parts.push({ text, ...(doubt ? { doubt } : {}) });
    }
    const type = line(o.placeType);
    const attributed = /\battributed to$/i.test(type);
    const origin = /\b(?:country|place) of origin$/i.test(type);
    const made = attributed || origin || /\bmade(?: in)?$/i.test(type);
    const depicted = /\bdepicted$/i.test(type);
    const dug = /\b(?:found|excavated)\b/i.test(type) || Boolean(line(o.excavation));
    const typeDoubt = DOUBT.exec(`${type} `)?.[1]?.toLowerCase();
    // A doubt stands at the part that it is about: "Morocco, probably Fez". A doubt about the whole goes to the verb.
    const whole = parts.at(-1)!.doubt;
    const said = (x: { text: string; doubt?: string }) => (x.doubt ? `${x.doubt} ${x.text}` : x.text);
    const where = parts.some((x) => x.doubt) ? [...parts].reverse().map(said).join(', ') : parts.map((x) => x.text).join(', ');
    const after = whole ? [...parts].reverse().map((x, i) => (i ? said(x) : x.text)).join(', ') : where;
    const verb = (past: string, prep: string) => cap(`${typeDoubt ? `${typeDoubt} ` : ''}${past}${whole ? `, ${whole},` : ''} ${prep} ${after}`);
    const what = parts.length === 1 && line(o.country) ? 'country' : 'place';
    // The culture is a part of the statement when it names another people than the country, or doubts.
    const culture = line(o.culture);
    const differs = own && culture !== '' && (!names.namesCulture(culture) || DOUBT.test(culture));
    const cultureWords = DOUBT.test(culture) ? culture[0]!.toLowerCase() + culture.slice(1) : culture;
    const phrase = attributed ? verb('attributed', 'to') : dug ? verb('found', 'at') : made && !origin ? verb('made', 'in') : undefined;
    const tie = phrase ? `${phrase}${differs ? `; ${inside} gives its culture as ${cultureWords}` : ''}`
      : depicted ? `${holder} gives the place that it shows as ${where}`
      : differs ? `${holder} gives its ${what} as ${where} and its culture as ${cultureWords}`
        : origin ? `${holder} gives its ${what} of origin as ${where}`
          : /\bfrom$/i.test(type) ? `${holder} gives its place as ${typeDoubt ? `${typeDoubt} ` : ''}from ${where}` : `${holder} gives its ${what} as ${where}`;
    // "From" and a field with no word before it do not say what the place is to the object: the edge says only that.
    const p = made ? 'made_in' as const : dug ? 'found_at' as const : depicted ? 'depicts' as const : 'related_to' as const;
    const doubt = [...new Set([typeDoubt, ...parts.map((x) => x.doubt)])].filter(Boolean);
    const cert = [...doubt, attributed ? 'attributed' : ''].filter(Boolean).join(', ');
    return {
      letter: 'a', tie, ...(phrase && !dug && !differs ? { where: phrase[0]!.toLowerCase() + phrase.slice(1) } : {}),
      ...(place ? { edge: { p, id: place.id!, ...(cert ? { cert } : {}) } } : {}),
    };
  }
  for (const k of ['culture', 'dynasty', 'period', 'reign'] as const) {
    const s = names.stateIn(o[k]);
    if (s) return { letter: 'b', tie: `${holder} gives its ${k} as ${line(o[k])}`, of: s.id };
  }
  for (const q of o.makers ?? []) {
    const m = names.person(q);
    if (m) return { letter: 'c', tie: `Made by ${m.label}`, of: m.id };
  }
  for (const { q, doubt } of o.issuers ?? []) {
    const m = names.issuer(q);
    if (!m) continue;
    const who = m.id.startsWith('state/') ? `the ${m.label.replace(/^The /, '')}` : m.label;
    return { letter: 'c', tie: `Issued${line(doubt) ? `, ${line(doubt).toLowerCase()},` : ''} by ${who}${line(o.mint) ? `; struck at ${line(o.mint)}` : ''}`, of: m.id };
  }
  if (PICTURE.test(`${o.classification ?? ''} ${o.name ?? ''}`)) {
    const said = names.in(o.title);
    const shown = said.some((n) => n.label === country().name) ? said : said.filter((n) => !n.small);
    if (shown.length) {
      const place = shown.find((n) => n.id) ?? shown.find((n) => n.label !== country().name);
      // The title names it; whether the picture shows it is not said. The country stands here only when the title names it too.
      const all = [...new Set([place?.label, shown.some((n) => n.label === country().name) ? country().name : undefined].filter(Boolean))];
      return { letter: 'd', tie: `Its title names ${all.join(', ')}`, ...(place?.id ? { edge: { p: 'depicts', id: place.id } } : {}) };
    }
  }
  // The holder names no place at all: the tie says whose word it is, and there is no edge.
  const culture = fields.some(Boolean) ? undefined : names.culture(o.culture);
  if (culture && o.holder) return { letter: 'e', tie: `${o.holder} gives its culture as ${culture}` };
  return undefined;
}

/** The reason why a work shows nothing of the place that its title names (an abstract print): it gets no edge to the place. */
export function showsNone(key: string, title: string, f: ObjectTies = tiesFile().objects): string | undefined {
  const row = f.shows_none?.find((x) => x.key === key);
  if (row && row.label !== title) throw new Error(`schema/ties.json expects the title "${row.label}" for ${key}; the source has "${title}"`);
  return row?.why;
}

/** The notes on one object, from the longer text of its holder. A note whose words the text no longer has stops the tool. */
export function notesOn(key: string, title: string, text: string, f: ObjectTies = tiesFile().objects): { k: string; v: string; place?: string }[] {
  return (f.notes ?? []).filter((x) => x.key === key).map((x) => {
    if (x.label !== title) throw new Error(`schema/ties.json (notes) expects the title "${x.label}" for ${key}; the source has "${title}"`);
    if (!text.includes(x.says)) throw new Error(`schema/ties.json (notes): the text of ${key} does not say "${x.says}"`);
    return { k: x.k, v: x.v, ...(x.place ? { place: x.place } : {}) };
  });
}

/** The reason why the list takes an object out although a rule gives it a tie. A title that changed stops the run. */
export function objectOut(key: string, title: string, f: ObjectTies = tiesFile().objects): string | undefined {
  const row = f.out.find((x) => x.key === key);
  if (row && row.label !== title) throw new Error(`schema/ties.json expects the title "${row.label}" for ${key}; the source has "${title}"`);
  return row?.why;
}
