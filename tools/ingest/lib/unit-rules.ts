// The rules by which tools/ingest/places.ts turns a unit of the census, and a place below it, into a record: what is
// urban, what a place is called, which name and which point it takes. They stand apart from the tool, so that a test
// can give them a case that the data of today does not show (tests/unit-rules.test.ts; the fresh review of Set 4,
// finding 12). See docs/engineering/05-ingest.md, section 7.
import { agreesWith, foldArabic, foldLatin, looseness, sameName, type Douar, type Unit } from './census.ts';
import { placeLabel } from './place-label.ts';
import { isIrcam } from './tifinagh.ts';
import { val, type WdEntity } from './wd.ts';

/** The count of 2024 from which the museum calls an urban commune a city (decision D58). */
export const CITY_FROM = 50_000;

/** The communes that have a douar in the list of the douars of the rural communes. */
export const communesWithDouars = (douars: Iterable<Pick<Douar, 'commune'>>): Set<string> => new Set([...douars].map((d) => d.commune));

/**
 * Whether a commune is rural. The census decides it, by its list of the douars of the rural communes: a commune that
 * has a douar there is rural. The code "01" says only "in no cercle", and 21 rural communes lie in no cercle. A
 * commune of a cercle is rural too, also when the list has no douar of it: three communes of the south, whose counts
 * the local administration gave, have none, and the list counts their people as rural.
 */
export function isRural(u: Pick<Unit, 'code' | 'parent'>, kindOf: (code: string) => Unit['kind'] | undefined, withDouars: Set<string>): boolean {
  return withDouars.has(u.code) || (u.parent !== null && kindOf(u.parent) === 'cercle');
}

/**
 * The museum's word for a commune. A city: an urban commune with CITY_FROM people or more, or one that is divided into
 * arrondissements. A town: another urban commune. Each other commune is a commune, and so is one whose count the
 * census did not collect itself: the museum does not call a place a town on that count.
 */
export function communeKind(u: Pick<Unit, 'population' | 'divided' | 'note'>, rural: boolean): 'city' | 'town' | 'commune' {
  if (u.divided) return 'city';
  if (rural || u.note === 'local-administration') return 'commune';
  return u.population >= CITY_FROM ? 'city' : 'town';
}

/**
 * The sum that the list itself states for the urban people of a province or prefecture (`population_urban`): its
 * urban communes, and the urban centres of its rural communes. Returns the units where the reading of urban and rural
 * does not give it.
 */
export function urbanSumProblems(units: Unit[], withDouars: Set<string>): string[] {
  const by = new Map(units.map((u) => [u.code, u]));
  const kindOf = (code: string) => by.get(code)?.kind;
  const sum = new Map<string, number>();
  for (const u of units) {
    if (u.kind !== 'centre' && (u.kind !== 'commune' || isRural(u, kindOf, withDouars))) continue;
    let at: Unit | undefined = u;
    while (at && at.kind !== 'province' && at.kind !== 'prefecture') at = at.parent ? by.get(at.parent) : undefined;
    if (at) sum.set(at.code, (sum.get(at.code) ?? 0) + u.population);
  }
  return units.filter((u) => u.kind === 'province' || u.kind === 'prefecture').flatMap((u) => {
    const got = sum.get(u.code) ?? 0;
    return got === u.population_urban ? [] : [`the urban communes and the urban centres of ${u.fr} (${u.code}) give ${got} people; the list says ${u.population_urban}`];
  });
}

/** The tags of a language that a Tifinagh name of the museum can have: the source's own tag is kept. */
export const TIFINAGH_TAGS = ['zgh', 'tzm'] as const;
export type Tifinagh = { t: string; lang: 'zgh' | 'tzm'; from: 'label' | 'statement' };
const hasTifinagh = (t: string | undefined): t is string => !!t && /[\u2d30-\u2d7f]/u.test(t);
/**
 * The three words for a kind of unit that the source puts before a name. The source uses one of them for prefectures
 * and for 48 provinces alike, so a form that begins with one is not shown, and it is not cut either: the museum does
 * not shorten the form of a source.
 */
const UNIT_WORD = /^(ⵜⴰⵎⵏⴱⴰⴹⵜ|ⵜⴰⵙⴳⴰ|ⵜⴰⵎⵏⴰⴹⵜ)(?=\s|$)/u;
export const beginsWithUnitWord = (t: string): boolean => UNIT_WORD.test(t.trim());

/**
 * Every Tifinagh form that the entity gives with the tag `zgh` or `tzm`: the label, then the native and the official
 * name (P1705, P1448), those in Standard Moroccan Tamazight first.
 */
export function tifinaghForms(e: WdEntity): Tifinagh[] {
  const out: Tifinagh[] = [];
  const add = (t: string | undefined, lang: string | undefined, from: Tifinagh['from']) => {
    if (hasTifinagh(t) && (lang === 'zgh' || lang === 'tzm') && !out.some((x) => x.t === t)) out.push({ t: t.trim().replace(/\s+/g, ' '), lang, from });
  };
  for (const lang of TIFINAGH_TAGS) add(e.l?.[lang], lang, 'label');
  const stated = ['P1705', 'P1448'].flatMap((p) => (e.c[p] ?? []).map((x) => val<{ mt?: string; l?: string } | undefined>(x)));
  for (const lang of TIFINAGH_TAGS) for (const x of stated) if (x?.l === lang) add(x.mt, lang, 'statement');
  return out;
}
/**
 * The Tifinagh form that stands on a record. The source must give it for this entity, and its consonants must agree
 * with one of the names of the place (the second witness: the source puts "Oued Zem" on three other communes).
 * `byHand` is a form of schema/record-fixes.json (`tifinagh`): a true other name. `why` names what stopped the last form.
 */
export function tifinaghOf(forms: Tifinagh[], names: (string | undefined)[], byHand?: string): { name: Tifinagh } | { why?: 'signs' | 'unit word' | 'another name' } {
  let why: 'signs' | 'unit word' | 'another name' | undefined;
  for (const f of forms) {
    if (!isIrcam(f.t)) { why = 'signs'; continue; }
    if (beginsWithUnitWord(f.t)) { why = 'unit word'; continue; }
    if (f.t === byHand || names.some((n) => n !== undefined && sameName(f.t, n))) return { name: f };
    why = 'another name';
  }
  return { why };
}

/** The Arabic name as two units are compared by it: the article, and the ways to write it, are not counted ("العثامنة", "لعثامنة"). */
export const arabicKey = (ar: string): string => foldArabic(ar).split(' ').map((w) => w.replace(/^ا?ل(?=..)/, '')).join(' ');
/** A place with a Tifinagh form, for the comparison of two places. */
export type Spelled = { id: string; tifinagh: string; ar?: string; label: string };
const nameKey = (x: Spelled): string => (x.ar ? arabicKey(x.ar) : foldLatin(x.label));
/** One Tifinagh form on two places whose Arabic names differ: each group of places. */
export function sharedTifinagh(list: Spelled[]): Spelled[][] {
  const by = new Map<string, Spelled[]>();
  for (const x of list) by.set(x.tifinagh, [...(by.get(x.tifinagh) ?? []), x]);
  return [...by.values()].filter((g) => new Set(g.map(nameKey)).size > 1);
}
/**
 * The places of such groups that must give the form up. It stays only on the places of the one Arabic name that it
 * reads letter for letter, the ayn and the breath counted too; when it reads none of them, or two, all give it up.
 */
export function giveUpTifinagh(list: Spelled[]): string[] {
  return sharedTifinagh(list).flatMap((g) => {
    const exact = g.filter((x) => x.ar !== undefined && looseness(x.tifinagh, x.ar) === 0);
    const keep = new Set(exact.map(nameKey)).size === 1 ? nameKey(exact[0]!) : undefined;
    return g.filter((x) => nameKey(x) !== keep).map((x) => x.id);
  }).sort();
}

/** Words that say what a unit is, or where it lies. No label of a unit below the province carries one. */
const KIND_WORD = /(^|\s)(rural commune|urban commune|commune|municipality|arrondissement|province|prefecture|préfecture|region|région)(?=\s|$)/i;
export const carriesUnitWord = (label: string): boolean => KIND_WORD.test(label) || /[,()]/.test(label);
/**
 * The label of a commune or an arrondissement. The English label of its entity, without the words of the source that
 * say what or where the unit is ("Al-Gharbiyyah Commune", "Imlil, Tadla-Azilal"), when it agrees with the French or
 * the Arabic name of the census; else the French name of the census. The two witnesses of a join prove the entity and
 * not its label: the source calls the commune Bni Chiker "Tangier". `byHand` is a label of schema/record-fixes.json.
 */
export function unitLabel(en: string | undefined, u: Pick<Unit, 'fr' | 'ar'>, byHand?: string): { label: string; rule: 'by hand' | 'the source' | 'the source, without its words for the unit' | 'the census' } {
  if (byHand !== undefined) return { label: byHand, rule: 'by hand' };
  if (!en || !/\p{Script=Latin}/u.test(en)) return { label: u.fr, rule: 'the census' };
  const cleaned = placeLabel(en.replace(/,\s.*$/u, '').replace(/ \([^()]*\)$/, '').replace(/ (?:Province|Préfecture|Prefecture) (?:de |d'|du ).+$/, '')
    .replace(/ (?:(?:rural|urban) )?(?:commune|municipality|arrondissement)$/i, ''), []).label.trim();
  if (!cleaned || carriesUnitWord(cleaned) || !agreesWith(cleaned, u)) return { label: u.fr, rule: 'the census' };
  return { label: cleaned, rule: cleaned === en ? 'the source' : 'the source, without its words for the unit' };
}

/** The owner and the year of the division, in the words of the museum (decision D43). */
export const DIVISION = "Morocco's administrative division of 2015";
/**
 * The line under the name of a unit. It names the owner of the division on every unit, because the line travels
 * without its page, in a card, a search result or a feed, where no standing note stands beside it.
 */
export const unitLine = {
  region: (): string => `Region of ${DIVISION}.`,
  province: (kind: 'province' | 'prefecture', region: string): string => `${kind === 'prefecture' ? 'Prefecture' : 'Province'} of ${DIVISION}, in the region of ${region}.`,
  /** `rural` and `cercle` are used for a commune that is no city and no town. */
  commune: (kind: 'city' | 'town' | 'commune', province: string, rural: boolean, cercle?: string): string =>
    (kind !== 'commune' ? `${kind === 'city' ? 'City' : 'Town'} and commune of ${DIVISION}, in ${province}.`
      : `${rural ? 'Rural commune' : 'Commune'} of ${DIVISION}, in ${cercle ? `the cercle of ${cercle}, ` : ''}${province}.`),
  arrondissement: (city: string): string => `Arrondissement of ${DIVISION}, in the city of ${city}.`,
  /** A place that is no unit. `province` is given for a place with the standing note: its line names the province and the owner of the division. */
  lower: (kind: string, holder: string | undefined, province?: string): string =>
    `${kind.charAt(0).toUpperCase()}${kind.slice(1)}${province ? ` in ${province} of ${DIVISION}` : holder ? ` in ${holder}` : ''}.`,
};
