// The official list of the administrative units, as the census of 1 September 2024 names them (Haut-Commissariat au
// Plan), and its join to the stored Wikidata. tools/ingest/census_export.py reads the two published lists into the
// work folder; this file reads the result. See docs/engineering/05-ingest.md, section 7.
//
// The list is the spine of the places: a region, a province, a prefecture, a commune and an arrondissement has a
// record because the list names it. The stored Wikidata gives the record its position, its English name, its names
// in other scripts, when an entity is joined to the unit. A join needs two witnesses: the unit
// above (the entity lies in the joined province) and the name, or the unit above and the count of 2024, which
// Wikidata states for most communes with the date of the census. A name alone, or a count alone, joins nothing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonl } from './jsonl.ts';
import { WORK } from './paths.ts';
import { quals, val, type WdEntity, type WdTime } from './wd.ts';

export type UnitKind = 'region' | 'province' | 'prefecture' | 'prefecture-of-arrondissements' | 'cercle' | 'commune' | 'arrondissement' | 'centre';
export type Unit = {
  /** The geographic code of the list. It begins with the code of the region (1 to 12). */
  code: string; kind: UnitKind;
  /** The name in French and in Arabic, without the word that says what the unit is. */
  fr: string; ar: string;
  moroccans: number; foreigners: number; population: number; households: number;
  /** The code of the unit above: the region of a province; the cercle of a rural commune and the province of an urban one; the commune of an arrondissement or of an urban centre. */
  parent: string | null;
  /** A commune that is divided into arrondissements. */
  divided?: boolean;
  /** `local-administration`: the list marks the unit with a star: "Données recueillies auprès de l'Administration locale". */
  note?: string;
  population_urban?: number; population_rural?: number;
};
export type Douar = {
  code: string; commune: string; kind: 'grouped' | 'split' | 'scattered';
  ar: string; fraction_ar: string; commune_ar: string; cercle_ar: string; province_ar: string; region_ar: string;
  households: number; population: number;
};

/** The year of the census, and the day that its counts stand for. */
export const CENSUS_YEAR = 2024;
export const CENSUS_FILE = join(WORK, 'census', 'units-2024.jsonl');
export const DOUAR_FILE = join(WORK, 'census', 'douars-2024.jsonl');
/** The source record of the list, and the address of each published file. */
export const CENSUS_SOURCE = 'source/hcp-census-2024';
export const CENSUS_URL = { units: 'https://www.hcp.ma/file/242341/', douars: 'https://www.hcp.ma/file/245768/' };
export const OSM_FILE = join(WORK, 'osm', 'admin-units.jsonl');
/**
 * How far the point of a commune's entity may lie from the seat of the commune and still be the point of the
 * record. Most entities lie on the seat itself; a commune is seldom wider than this.
 */
export const SEAT_NEAR_KM = 10;

export function censusUnits(file: string = CENSUS_FILE): Unit[] {
  if (!existsSync(file)) throw new Error(`${file} is not there. Run \`python3 -I tools/ingest/census_export.py\` first: it reads the lists of the census from the harvest drive.`);
  return [...readJsonl<Unit>(file)];
}

/** The douars of the rural communes, as the second list of the census names them. */
export function censusDouars(file: string = DOUAR_FILE): Iterable<Douar> {
  if (!existsSync(file)) throw new Error(`${file} is not there. Run \`python3 -I tools/ingest/census_export.py\` first: it reads the lists of the census from the harvest drive.`);
  return readJsonl<Douar>(file);
}

/** A unit of OpenStreetMap that carries a code of the census (tools/ingest/osm_admin_export.py). */
export type OsmUnit = {
  code: string; relation: number; name: string;
  /** The kinds of unit of the census that a relation of this level can be. */
  kinds: UnitKind[];
  names: { latin: Set<string>; arabic: Set<string> };
  wikidata?: string; population?: number; populationYear?: number; tifinagh?: string;
  seat?: { node: number; lat: number; lon: number; name?: string; place?: string };
};
/** The levels of OpenStreetMap, and the units of the census that each can be. */
export const OSM_LEVELS: Record<string, UnitKind[]> = {
  '4': ['region'], '5': ['province', 'prefecture'], '6': ['cercle'], '8': ['commune'], '9': ['prefecture-of-arrondissements'], '10': ['arrondissement'],
};
type OsmLine = { code: string; relation: number; level: string; name?: string; fr?: string; ar?: string; en?: string; wikidata?: string; population?: string; population_date?: string; tifinagh?: string; seat?: OsmUnit['seat'] };
/** The units of OpenStreetMap by their code. One code can stand on two relations of different levels. */
export function osmUnits(file: string = OSM_FILE): Map<string, OsmUnit[]> {
  if (!existsSync(file)) throw new Error(`${file} is not there. Run \`python3 -I tools/ingest/osm_admin_export.py\` first: it reads the answer of the Overpass API that tools/ingest/osm_admin_fetch.py keeps in the work folder.`);
  const out = new Map<string, OsmUnit[]>();
  for (const l of readJsonl<OsmLine>(file)) {
    const kinds = OSM_LEVELS[l.level];
    if (!kinds) continue;
    const latin = new Set<string>(), arabic = new Set<string>();
    for (const n of [l.fr, l.en]) if (n) { latin.add(foldLatin(n)); latin.add(bare(foldLatin(n))); }
    if (l.ar) { arabic.add(foldArabic(l.ar)); arabic.add(bareArabic(foldArabic(l.ar))); }
    const n = l.population !== undefined && /^\d+$/.test(l.population) ? Number(l.population) : undefined;
    const year = l.population_date !== undefined && /^\d{4}/.test(l.population_date) ? Number(l.population_date.slice(0, 4)) : undefined;
    const unit: OsmUnit = {
      code: l.code, relation: l.relation, name: l.name ?? l.fr ?? l.ar ?? '', kinds, names: { latin, arabic },
      ...(l.wikidata && /^Q\d+$/.test(l.wikidata) ? { wikidata: l.wikidata } : {}), ...(n !== undefined ? { population: n } : {}), ...(year !== undefined ? { populationYear: year } : {}),
      ...(l.tifinagh ? { tifinagh: l.tifinagh } : {}), ...(l.seat ? { seat: l.seat } : {}),
    };
    out.set(l.code, [...(out.get(l.code) ?? []), unit]);
  }
  return out;
}
/** The names of a seat. OpenStreetMap writes them in one line, in three scripts: "Driouch ⴷⵔⵉⵡⴻⵛ الدريوش". */
export function seatNames(name: string): { latin: Set<string>; arabic: Set<string> } {
  const latin = foldLatin(name.replace(/[^\p{Script=Latin}\p{M}'’ -]+/gu, ' ')), arabic = foldArabic(name.replace(/[^\p{Script=Arabic}\p{M} -]+/gu, ' '));
  return { latin: new Set(latin ? [latin, bare(latin)] : []), arabic: new Set(arabic ? [arabic, bareArabic(arabic)] : []) };
}
/** The distance between two points on the ground, in kilometres. */
export function km(a: [number, number], b: [number, number]): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** A name in Latin letters as the join compares it: no accents, no signs, small letters, one space between words. */
export function foldLatin(text: string): string {
  // "d'Al Fida" is "d al fida": the article of French stands apart. "M'diq" is "mdiq": the sign is part of the name.
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/(^|[^a-z])([dl])[’'`ʼʻ]/g, '$1$2 ').replace(/[’'`ʼʻ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
/**
 * A name in Arabic letters as the join compares it: no vowel signs and no lengthening stroke; the forms of alif, of
 * the final ya and of the ta marbuta are one letter each; the three letters that Moroccan lists write for "g" are
 * the kaf that other lists write.
 */
export function foldArabic(text: string): string {
  return text.normalize('NFC').replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ڭگݣ]/g, 'ك')
    .replace(/[^\p{Script=Arabic}0-9]+/gu, ' ').trim();
}
// The words that say what a unit is. A list writes "Fès Prefecture", "préfecture de Fès", "عمالة فاس": the name is "Fès".
const UNIT_WORDS_LATIN = /\b(province|prefecture|region|commune|municipality|municipalite|arrondissement|cercle|urban|rural|rurale|urbaine|de|d|du|des|of|la|le|l)\b/g;
// The Arabic words are written as foldArabic leaves them (the ta marbuta is a ha, the alif has no hamza).
const UNIT_WORDS_ARABIC = /(^|\s)(جهه|عماله|اقليم|دائره|جماعه|مقاطعه|مقاطعات|الجماعه|القرويه|الحضريه|بلديه)(?=\s|$)/g;
function bare(folded: string): string { return folded.replace(UNIT_WORDS_LATIN, ' ').replace(/\s+/g, ' ').trim(); }
function bareArabic(folded: string): string { return folded.replace(UNIT_WORDS_ARABIC, ' ').replace(/\s+/g, ' ').trim(); }

type Text = { mt?: string; l?: string };
/** Every name that the entity has, folded: the labels, the other names, the official and the native names. */
export function namesOf(e: WdEntity): { latin: Set<string>; arabic: Set<string> } {
  const latin = new Set<string>(), arabic = new Set<string>();
  const add = (t: string | undefined) => {
    if (!t) return;
    if (/\p{Script=Arabic}/u.test(t)) { const f = foldArabic(t); if (f) { arabic.add(f); const b = bareArabic(f); if (b) arabic.add(b); } }
    else if (/\p{Script=Latin}/u.test(t)) { const f = foldLatin(t); if (f) { latin.add(f); const b = bare(f); if (b) latin.add(b); } }
  };
  add(e.en); add(e.ar);
  for (const t of [...(e.aen ?? []), ...(e.aar ?? []), ...Object.values(e.l ?? {}), e.sl.en, e.sl.fr, e.sl.ar]) add(t?.replace(/ \([^()]*\)$/, ''));
  for (const p of ['P1448', 'P1705']) for (const x of e.c[p] ?? []) add(val<Text>(x)?.mt);
  return { latin, arabic };
}
/** True when one name of the entity is the French or the Arabic name of the unit. */
export function nameAgrees(u: Pick<Unit, 'fr' | 'ar'>, names: { latin: Set<string>; arabic: Set<string> }): boolean {
  const fr = foldLatin(u.fr), ar = foldArabic(u.ar);
  return names.latin.has(fr) || names.latin.has(bare(fr)) || names.arabic.has(ar) || names.arabic.has(bareArabic(ar));
}
/**
 * True when the name of the unit is a run of whole words inside a longer name, or a longer name inside it. This is a
 * weak witness. It is used only beside the code of the census, which is a strong one.
 */
export function nameWithin(u: Pick<Unit, 'fr' | 'ar'>, names: { latin: Set<string>; arabic: Set<string> }): boolean {
  const inside = (a: string, b: string): boolean => a.length >= 4 && b.length > a.length && ` ${b} `.includes(` ${a} `);
  const fr = bare(foldLatin(u.fr)), ar = bareArabic(foldArabic(u.ar));
  return [...names.latin].some((n) => inside(fr, n) || inside(n, fr)) || [...names.arabic].some((n) => inside(ar, n) || inside(n, ar));
}
// The consonants of a name, in classes so wide that the many ways of writing Moroccan names in Latin letters fall
// together: b, f, t (also d), s (also z, sh), k (also q, g, j, gh, kh), l, r, m, n. The vowels, the semivowels, the
// breath (h) and the ayn are not counted: lists write them or leave them out.
const ARABIC_CLASS: Record<string, string> = {
  ب: 'b', پ: 'b', ف: 'f', ڤ: 'f', ت: 't', ط: 't', ث: 't', د: 't', ض: 't', ذ: 't', ظ: 't', س: 's', ص: 's', ز: 's', ش: 's',
  ك: 'k', ق: 'k', ج: 'k', غ: 'k', خ: 'k', ڭ: 'k', گ: 'k', ݣ: 'k', ل: 'l', ر: 'r', م: 'm', ن: 'n',
};
function arabicSkeleton(text: string): string {
  // The article is left out: Latin forms write it, join it to the next letter ("Essaouira") or drop it.
  return text.normalize('NFC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').split(/[^\p{Script=Arabic}]+/u)
    .map((w) => [...w.replace(/^ال/, '')].map((c) => ARABIC_CLASS[c] ?? '').join('').replace(/(.)\1+/g, '$1')).join('');
}
function latinSkeleton(text: string): string {
  // A letter that is written two times is one consonant; the same letter at the end of one word and at the start of
  // the next is two.
  return foldLatin(text).split(' ').filter((w) => !/^(el|al|l|la|le|les|es|ed|er|ez|et|en|ech|as|ad|ar|az|at|an|ach)$/.test(w))
    .map((w) => w.replace(/tch|ch|sh/g, 's').replace(/kh|gh|dj/g, 'k').replace(/th|dh/g, 't').replace(/ph/g, 'f')
      .replace(/[^a-z]/g, '').replace(/[aeiouyhw]/g, '')
      .replace(/[pb]/g, 'b').replace(/[vf]/g, 'f').replace(/[dt]/g, 't').replace(/[szcx]/g, 's').replace(/[kqgj]/g, 'k').replace(/(.)\1+/g, '$1')).join('');
}
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
/**
 * True when a name in Latin letters can be read as the Latin form of a name in Arabic letters: their consonants agree,
 * but for one, or for one in four. "Talilit" reads تليليت. "Casablanca" does not read الدار البيضاء: it is another name of the city,
 * and the museum does not show it as the reading of the Arabic.
 */
export function readsAs(arabic: string, latin: string): boolean {
  const a = arabicSkeleton(arabic), b = latinSkeleton(latin);
  if (!a || !b) return false;
  // One consonant may always differ: the article joined to the name ("Larache", العرائش), a letter that French
  // writes in another way ("Rhafsai", غفساي).
  return distance(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) / 4));
}
// The letters of Tifinagh in the same classes. The vowels, the semivowels, the breath and the ayn are not counted.
const TIFINAGH_CLASS: Record<string, string> = {
  ⴱ: 'b', ⴼ: 'f', ⵜ: 't', ⵟ: 't', ⴷ: 't', ⴹ: 't', ⵙ: 's', ⵚ: 's', ⵣ: 's', ⵥ: 's', ⵛ: 's',
  ⴽ: 'k', ⴳ: 'k', ⵇ: 'k', ⵊ: 'k', ⵖ: 'k', ⵅ: 'k', ⵍ: 'l', ⵔ: 'r', ⵕ: 'r', ⵎ: 'm', ⵏ: 'n',
};
function tifinaghSkeleton(text: string): string {
  return text.split(/[^\u2d30-\u2d7f]+/u).map((w) => [...w].map((c) => TIFINAGH_CLASS[c] ?? '').join('').replace(/(.)\1+/g, '$1')).join('');
}
const skeleton = (text: string): string => (/[\u2d30-\u2d7f]/u.test(text) ? tifinaghSkeleton(text) : /\p{Script=Arabic}/u.test(text) ? arabicSkeleton(text) : latinSkeleton(text));
/**
 * True when two names, each in Arabic, Latin or Tifinagh letters, can be one name: the comparison of `readsAs`, for
 * any two of the three scripts. It is as loose as `readsAs`: it shows that a name is another one, and never proves
 * that two names are the same.
 */
export function sameName(a: string, b: string): boolean {
  if (/\p{Script=Latin}/u.test(a) && /\p{Script=Latin}/u.test(b) && foldLatin(a) === foldLatin(b)) return true;
  const x = skeleton(a), y = skeleton(b);
  return !!x && !!y && distance(x, y) <= Math.max(1, Math.floor(Math.max(x.length, y.length) / 4));
}
// The words that a name of a place often begins with. Two names that begin with two of them are two names: "Sidi Youssef" is not أيت يوسف.
const FIRST: [RegExp, RegExp][] = [[/^a[iï]th?$/i, /^[اأآٱ]يت$/u], [/^(?:oul[ae]d|awlad|wlad)$/i, /^[اأ]?ولاد$/u], [/^(?:b[eé]ni|bni)$/i, /^بني$/u], [/^sidi$/i, /^سيدي$/u],
  [/^a[iï]n$/i, /^عين$/u], [/^bab$/i, /^باب$/u], [/^dar$/i, /^دار$/u]];
/** The consonants of a name for a strict comparison: a letter two times running is one, and with `bare` an article that is written into the word is left out. */
const strict = (words: string[], bare: boolean): string => words.map((w) => { const k = skeleton(w); return bare && k.length > 1 ? k.replace(/^l/, '') : k; }).join('').replace(/(.)\1+/g, '$1');
/**
 * True when the label of a douar can stand for the name that the census prints: the two have the same consonants, or some words
 * of the longer one, side by side, have just those of the whole shorter one ("Douar Righa", ريغة). `sameName` is too loose here: it
 * lets one consonant differ, and most names of villages have two or three. A pair that a reader judged stands in schema/douar-names.json.
 */
export function douarLabelAgrees(label: string, name: string): boolean {
  const words = (t: string): string[] => t.split(/[\s-]+/).filter(Boolean);
  const [a, b] = [words(label), words(name)];
  const first = (w: string | undefined, side: 0 | 1): number => (w ? FIRST.findIndex((x) => x[side].test(w.normalize('NFC').replace(/[\u064b-\u065f]/g, ''))) : -1);
  const [x, y] = [first(a[0], 0), first(b[0], 1)];
  if (x >= 0 && y >= 0 && x !== y) return false;
  for (const l of [false, true]) for (const r of [false, true]) {
    const [p, q] = [strict(a, l), strict(b, r)];
    if (p && p === q) return true;
  }
  const runs = (long: string[], short: string[]): boolean => {
    const whole = strict(short, false);
    if (whole.length < 2) return false;
    for (let i = 0; i < long.length; i++) for (let j = i + 1; j <= long.length; j++) if (strict(long.slice(i, j), false) === whole) return true;
    return false;
  };
  return runs(a, b) || runs(b, a);
}
/** True when a name agrees with the French or with the Arabic name of a unit. */
export const agreesWith = (name: string, u: Pick<Unit, 'fr' | 'ar'>): boolean => sameName(name, u.fr) || sameName(name, u.ar);

// The same classes with the ayn and the breath: they tell عياد and داود apart, which the wide classes do not.
const BREATH: Record<string, string> = { ع: 'ʿ', ⵄ: 'ʿ', ح: 'h', ه: 'h', ⵃ: 'h', ⵀ: 'h' };
const fine = (text: string): string => text.normalize('NFC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').split(/[^\p{Script=Arabic}\u2d30-\u2d7f]+/u)
  .map((w) => [...w.replace(/^ال/, '')].map((c) => BREATH[c] ?? ARABIC_CLASS[c] ?? TIFINAGH_CLASS[c] ?? '').join('').replace(/(.)\1+/g, '$1')).join('');
/** How many letters part a Tifinagh form from an Arabic one, the ayn and the breath counted. 0: the one reads the other. */
export const looseness = (tifinagh: string, arabic: string): number => distance(fine(tifinagh), fine(arabic));

/** The count of people that the entity states for a year (P1082 with the date P585), or undefined. */
export function populationIn(e: WdEntity, year: number): number | undefined {
  for (const x of e.c.P1082 ?? []) {
    const at = quals(x).P585 as WdTime | undefined;
    const n = val<unknown>(x);
    if (at && Number(at.t.slice(0, 5)) === year && typeof n === 'number' && Number.isFinite(n)) return Math.round(n);
  }
  return undefined;
}
/** Every count that the entity states with a year, the newest first, one for each year. */
export function populations(e: WdEntity): { year: number; n: number }[] {
  const out = new Map<number, number>();
  for (const x of e.c.P1082 ?? []) {
    const at = quals(x).P585 as WdTime | undefined;
    const n = val<unknown>(x);
    const year = at ? Number(at.t.slice(0, 5)) : NaN;
    if (Number.isInteger(year) && typeof n === 'number' && Number.isFinite(n) && n > 0 && !out.has(year)) out.set(year, Math.round(n));
  }
  return [...out].map(([year, n]) => ({ year, n })).sort((a, b) => b.year - a.year);
}
export type Joined = { q: string; by: 'name and count' | 'name' | 'count' };
export type NotJoined = { why: 'no entity in the unit above has the name or the count' | 'several entities have the name' | 'several entities have the count' };
/**
 * The entity of a unit among the entities that lie in the unit above it. `better` puts the entities of the right
 * kind first (a commune before a village of the same name); among entities of the same rank the one with more
 * articles stays, as before.
 */
export function joinUnit(u: Unit, candidates: WdEntity[], rank: (e: WdEntity) => number = () => 0): Joined | NotJoined {
  const named = candidates.filter((e) => nameAgrees(u, namesOf(e)));
  const counted = candidates.filter((e) => populationIn(e, CENSUS_YEAR) === u.population);
  const both = named.filter((e) => counted.includes(e));
  const pick = (list: WdEntity[]): WdEntity | undefined => {
    if (list.length === 1) return list[0];
    const top = Math.max(...list.map(rank));
    const best = list.filter((e) => rank(e) === top);
    return best.length === 1 ? best[0] : undefined;
  };
  if (both.length) { const e = pick(both) ?? [...both].sort((a, b) => b.nsl - a.nsl || Number(a.q.slice(1)) - Number(b.q.slice(1)))[0]!; return { q: e.q, by: 'name and count' }; }
  if (named.length) { const e = pick(named); return e ? { q: e.q, by: 'name' } : { why: 'several entities have the name' }; }
  if (counted.length) { const e = pick(counted); return e ? { q: e.q, by: 'count' } : { why: 'several entities have the count' }; }
  return { why: 'no entity in the unit above has the name or the count' };
}

/** The sums that the list must keep: the units below give the unit above. Returns the problems. */
export function sumProblems(units: Pick<Unit, 'code' | 'kind' | 'parent' | 'population' | 'fr'>[], whole: number): string[] {
  const out: string[] = [];
  const by = new Map(units.map((u) => [u.code, u]));
  const provinceOf = (u: Pick<Unit, 'code' | 'kind' | 'parent'>): string | undefined => {
    let at: typeof u | undefined = u;
    while (at && at.kind !== 'province' && at.kind !== 'prefecture') at = at.parent ? by.get(at.parent) : undefined;
    return at?.code;
  };
  const regions = units.filter((u) => u.kind === 'region');
  const total = regions.reduce((a, u) => a + u.population, 0);
  if (total !== whole) out.push(`the regions give ${total}; the census list gives ${whole}`);
  const below = new Map<string, number>();
  for (const u of units) {
    const up = u.kind === 'province' || u.kind === 'prefecture' ? u.parent : u.kind === 'commune' ? provinceOf(u) : undefined;
    if (up) below.set(up, (below.get(up) ?? 0) + u.population);
  }
  for (const u of units) {
    if (u.kind !== 'region' && u.kind !== 'province' && u.kind !== 'prefecture') continue;
    if (below.get(u.code) !== u.population) out.push(`the units of ${u.fr} (${u.code}) give ${below.get(u.code) ?? 0}; the list says ${u.population}`);
  }
  return out;
}
