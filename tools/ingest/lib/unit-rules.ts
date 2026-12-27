// The rules by which tools/ingest/places.ts turns a unit of the census, and a place below it, into a record: what is
// urban, what a place is called, which name and which point it takes. They stand apart from the tool, so that a test
// can give them a case that the data of today does not show (tests/unit-rules.test.ts; the fresh review of Set 4,
// finding 12). See docs/engineering/05-ingest.md, section 7.
import { agreesWith, foldArabic, foldLatin, km, looseness, sameName, SEAT_NEAR_KM, type Douar, type Unit } from './census.ts';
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
export type Spelled = { id: string; tifinagh: string; ar?: string; label: string; also?: string[] };
const nameKey = (x: Spelled): string => (x.ar ? arabicKey(x.ar) : foldLatin(x.label));
/**
 * One Tifinagh form on two places whose Arabic names differ: each group of places. A place that shows no Arabic name
 * has the name of the place whose label is one of its other names (`also`): Volubilis is called Oualili too.
 */
export function sharedTifinagh(list: Spelled[]): Spelled[][] {
  const by = new Map<string, Spelled[]>();
  for (const x of list) by.set(x.tifinagh, [...(by.get(x.tifinagh) ?? []), x]);
  const keyIn = (g: Spelled[]) => (x: Spelled): string => {
    const named = x.ar ? undefined : g.find((y) => y.ar && (x.also ?? []).some((n) => foldLatin(n) === foldLatin(y.label)));
    return nameKey(named ?? x);
  };
  return [...by.values()].filter((g) => new Set(g.map(keyIn(g))).size > 1);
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

/** A province named after a commune takes that commune’s English spelling. A shared part of
 * a compound name or an ambiguous match gives no reason to change the whole name. */
export function provinceLabel(label: string, arabic: string, communes: { ar: string; label: string }[]): string {
  const name = foldArabic(arabic);
  if (!name) return label;
  const matches = communes.filter(c => foldArabic(c.ar) === name);
  if (matches.length !== 1) return label;
  return label.replace(/^.+ (Province|Prefecture)$/, (_, kind) => `${matches[0]!.label} ${kind}`);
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

/** A point as [latitude, longitude]. */
export type Point = [number, number];
/** A place that is no unit, this near to a unit and with its name, is that unit. */
export const SAME_PLACE_KM = 1;
/** A place that is no unit lies this near to a commune of the province that it names, or its point or its province is wrong. */
export const PROVINCE_NEAR_KM = 25;
/** The point of a region, a province or a prefecture that has no known seat lies this near to one of its communes, or it is the point of something else. */
export const WIDE_NEAR_KM = 30;
/** How far the nearest of the points lies. Infinity when there is none. */
export const nearestKm = (at: Point, points: Iterable<Point>): number => Math.min(Infinity, ...[...points].map((p) => km(at, p)));
/** Of several points of one entity, the one nearest to the seat; without a seat, the first. */
export const pointOf = (points: Point[], seat: Point | undefined): Point | undefined => (seat ? [...points].sort((a, b) => km(a, seat) - km(b, seat))[0] : points[0]);

/**
 * The point of a commune: the point of its entity that lies nearest to its seat, or the seat itself when that point lies
 * more than SEAT_NEAR_KM away, or nearer to the seat of another commune than to its own (`others`).
 */
export function communePoint(points: Point[], seat: Point | undefined, others: Iterable<Point>): { at: 'entity' | 'seat'; geo: Point; why?: 'no point' | 'far' | 'another seat' } | undefined {
  const own = pointOf(points, seat);
  if (!seat) return own && { at: 'entity', geo: own };
  if (!own) return { at: 'seat', geo: seat, why: 'no point' };
  const far = km(own, seat);
  if (far > SEAT_NEAR_KM) return { at: 'seat', geo: seat, why: 'far' };
  if (nearestKm(own, others) < far) return { at: 'seat', geo: seat, why: 'another seat' };
  return { at: 'entity', geo: own };
}
/**
 * The point of a region, a province or a prefecture: its seat. The point of its entity may lie anywhere in it (that of
 * Aousserd Province lies at its far corner, 347 km from Aousserd), so it is taken only when no seat is known.
 */
export function widePoint(points: Point[], seat: Point | undefined): { at: 'entity' | 'seat'; geo: Point; why?: 'wide' } | undefined {
  if (seat) return { at: 'seat', geo: seat, why: 'wide' };
  return points[0] && { at: 'entity', geo: points[0] };
}

/** A unit as a place below it is compared with it. */
export type NamedPoint = { id: string; names: string[]; geo: Point };
/**
 * The unit that a place that is no unit is the same as: within SAME_PLACE_KM, and each of its names agrees with a name
 * of the unit. The nearest one. One name is not enough: أنفا العليا is as near to أنفا as two spellings of one name
 * are, and "Anfa Supérieur" is a quarter of Anfa.
 */
export const sameUnit = (names: string[], at: Point, units: NamedPoint[]): NamedPoint | undefined =>
  units.filter((u) => km(at, u.geo) <= SAME_PLACE_KM && names.length > 0 && names.every((n) => u.names.some((x) => sameName(n, x)))).sort((a, b) => km(at, a.geo) - km(at, b.geo))[0];
/**
 * The words of a label, in one order and each once: without case, accents and apostrophes, and without the Arabic article
 * ("el", "al", "l"). "Oulad Hriz Sahel" and "Sahel Oulad H'Riz" have the same words. Empty when nothing is left.
 */
export const wordsOf = (label: string): string => [...new Set(label.normalize('NFD').replace(/[\u0300-\u036f'’‘ʼʿʾ`]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u))]
  .filter((w) => w && !['el', 'al', 'l'].includes(w)).sort().join(' ');
/** The units with the words of a label. `units` are those of the province of the place. */
export const sameWords = <T extends { labels: string[] }>(label: string, units: T[]): T[] => {
  const words = wordsOf(label);
  return words ? units.filter((u) => u.labels.some((l) => wordsOf(l) === words)) : [];
};
/** A commune that is stated as the holder of a place lies this near to it, or the place is held by the province of the commune. */
export const HOLDER_NEAR_KM = 25;
/**
 * The unit whose Arabic name a place that is no unit carries under another label. The name is the name of the unit, and is
 * not shown on the place.
 */
export const arabicOfAnother = <T extends { label: string; ar: string }>(ar: string, label: string, units: T[]): T | undefined => {
  const same = units.filter((u) => u.ar.normalize('NFC') === ar.normalize('NFC'));
  return same.some((u) => wordsOf(u.label) === wordsOf(label)) ? undefined : same[0];
};
/**
 * An ancient city beside or below a commune of its name is another thing than the commune: Volubilis lies in the
 * commune Oualili, whose Arabic name is the same word, and keeps its own record.
 */
export const isOwnThing = (kind: string): boolean => kind === 'ancient-city';

/**
 * The kind of a place that is no unit, from the kinds that its types give, in the order of schema/wikidata-types.json.
 * "City" and "town" are words of the census (decision D58), so such a type is passed over. An ancient city is one, also
 * when the source calls it a settlement or an archaeological site too; `site` says that the entity has the type
 * "archaeological site" (Q839954).
 */
export function lowerKind(kinds: string[], site = false): string {
  if (kinds.includes('ancient-city')) return 'ancient-city';
  if (site) return 'archaeological-site';
  return kinds.find((k) => k !== 'city' && k !== 'town') ?? 'settlement';
}
