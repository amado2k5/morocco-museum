// Shared reading of the compact Wikidata work file and of the harvested labels.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isArabicText, leftOutReader, SAYS_ONLY_A_CONTINENT, withinReader } from './fixes.ts';
import { readJsonl } from './jsonl.ts';
import { liveLines } from './manifest.ts';
import { RAW, ROOT, WORK } from './paths.ts';
import { privateIds } from './private-ids.ts';

export type WdTime = { t: string; p: number; j?: number };
export type WdEntity = {
  q: string; en?: string; ar?: string; den?: string; dar?: string; aen?: string[]; aar?: string[];
  /** The labels in the other languages that the compact file keeps (fr, es, pt, ary, zgh, shi, tzm, rif, kab, he, la). */
  l?: Record<string, string>;
  /** The titles of the articles in English, in Arabic, in Moroccan Arabic (ary) and in French, and the category of Commons. */
  sl: { en?: string; ar?: string; ary?: string; fr?: string; commons?: string }; nsl: number;
  /** The day on which the entity was last changed before the harvest read it. */
  mod?: string;
  c: Record<string, unknown[]>;
};
type Words = Record<string, { value: string } | undefined>;
/**
 * The English and the Arabic label of an entity as Wikidata stores it. Since 2025 a name that is written the same way
 * in many languages stands once, as the label "mul", and the English label is empty: the name of a person, the name
 * of a site. An English label in Arabic letters is an Arabic one. Without any label the title of the English article is
 * the name, less the words in brackets at its end.
 */
export function labelsOf(labels: Words | undefined, enwiki: string | undefined): { en?: string; ar?: string } {
  const latin = [labels?.en?.value, labels?.mul?.value, enwiki?.replace(/ \([^()]*\)$/, '')].find((x) => x && !isArabicText(x));
  const arabic = [labels?.ar?.value, labels?.mul?.value, labels?.en?.value].find((x) => x && isArabicText(x) && !/[A-Za-z]/.test(x));
  return { en: latin ?? labels?.en?.value, ar: labels?.ar?.value ?? arabic };
}

export type WdLabel = { q: string; en?: string; ar?: string; den?: string; P31?: string[]; P279?: string[] };

/**
 * The stored entities, one after the other, as every tool reads them. Four things are taken away: a statement that
 * schema/record-fixes.json names as wrong, an English name in Thai letters, an English description that is written in Arabic letters (it is the
 * Arabic one where that is missing), and a description that says only a kind and a continent ("building in Africa").
 */
export function* wdEntities(): Generator<WdEntity> {
  const leftOut = leftOutReader(), within = withinReader();
  for (const e of readJsonl<WdEntity>(join(WORK, 'wd', 'compact.jsonl'))) {
    leftOut.apply(e);
    within.apply(e);
    // Cyrus the Great has fourteen names in Thai letters in the English field.
    if (e.aen?.some((x) => /\p{Script=Thai}/u.test(x))) e.aen = e.aen.filter((x) => !/\p{Script=Thai}/u.test(x));
    if (e.den && isArabicText(e.den)) { e.dar ??= e.den; delete e.den; }
    else if (e.den && SAYS_ONLY_A_CONTINENT.test(e.den)) delete e.den;
    yield e;
  }
  leftOut.done();
  within.done();
}

/** The entities that are fetched from Wikidata because the harvest does not hold them: the id, the label, the reason. */
export const moreEntities = (): string[][] => (JSON.parse(readFileSync(join(ROOT, 'schema', 'wikidata-more.json'), 'utf8')) as { entities: string[][] }).entities;

/**
 * The entities that no tool names: those that the hard block dropped from the copy, those that a statement ties to one of
 * them (lib/blocked-ties.ts), and those of the private list of the ground work (lib/private-ids.ts), without which no
 * import runs. Whom a reader leaves out goes on that private list: no file of the repository marks an id. Ids only.
 */
export function blockedIds(work = WORK, hidden: () => Set<string> = privateIds): Set<string> {
  const file = join(work, 'wd', 'blocked.json');
  if (!existsSync(file)) throw new Error(`${file} is missing. Run \`node tools/ingest/wikidata-compact.ts\` first: it reads the harvested entities again, with no network.`);
  const { dropped, tied } = JSON.parse(readFileSync(file, 'utf8')) as { dropped: string[]; tied: string[] };
  return new Set([...dropped, ...tied, ...hidden()]);
}

/** The month of the harvest, for the field `at` of a source. */
export const HARVESTED = '2026-12';

/**
 * Stops when the compact file was made before these qualifiers were kept. A tool that reads a statement of rule
 * needs them: without the jurisdiction an "Emir" of a ruling house is no ruler, and without the mark of an
 * approximate date a year would be shown as exact.
 */
export function needQualifiers(wanted: string[]): void {
  const file = join(WORK, 'wd', 'compact.meta.json');
  const have: string[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).quals ?? [] : [];
  const missing = wanted.filter((q) => !have.includes(q));
  if (missing.length) {
    throw new Error(`${join(WORK, 'wd', 'compact.jsonl')} was made without the qualifiers ${missing.join(', ')}. ` +
      'Run `node tools/ingest/wikidata-compact.ts` first: it reads the harvested entities again, with no network.');
  }
}

export function wdLabels(): Map<string, WdLabel> {
  const out = new Map<string, WdLabel>();
  const dir = 'wikidata/labels/';
  const parts = [...liveLines([dir]).keys()].filter((p) => /^part-\d+\.jsonl\.gz$/.test(p.slice(dir.length))).sort();
  if (!parts.length) throw new Error(`the manifests in ${RAW}/manifests have no live line for ${dir}`);
  for (const p of parts) for (const l of readJsonl<WdLabel>(join(RAW, p))) out.set(l.q, l);
  return out;
}

/** The plain value of a claim item: items with qualifiers are `{v, q}`, others are the value itself. */
export function val<T = unknown>(item: unknown): T {
  return (item && typeof item === 'object' && !Array.isArray(item) && 'v' in (item as object)
    ? (item as { v: T }).v : item) as T;
}
export function quals(item: unknown): Record<string, unknown> {
  return (item && typeof item === 'object' && !Array.isArray(item) && 'q' in (item as object)
    ? (item as { q: Record<string, unknown> }).q : {});
}
// The units of the sizes, by the id of the unit in Wikidata. A unit that is not here gives no size: it is counted.
// Each id was found on 25 December 2026 as the unit of quantity statements in the harvested entities
// (wikidata/entities), under properties that fit it: heights and elevations for the lengths, areas for the areas.
// The harvest holds no label of a unit: the names in the comments are those that the sister museum read from the
// Wikidata API (wbgetentities) on 24 December 2026.
const UNITS: Record<string, string> = {
  Q11573: 'm', // metre
  Q174728: 'cm', // centimetre
  Q174789: 'mm', // millimetre
  Q828224: 'km', // kilometre
  Q218593: 'in', // inch
  Q3710: 'ft', // foot
  Q712226: 'km²', // square kilometre
  Q25343: 'm²', // square metre
  Q35852: 'ha', // hectare
  Q232291: 'sq mi', // square mile
};
/**
 * The unit of a quantity as the source states it. `none`: the statement has no unit, or the work file was made
 * before the unit was kept (run `wikidata-compact.ts` again). `unknown`: a unit that the table does not have.
 */
export function unitOf(item: unknown): { u: string } | { why: 'none' | 'unknown' } {
  const q = item && typeof item === 'object' && !Array.isArray(item) ? (item as { u?: string }).u : undefined;
  if (!q) return { why: 'none' };
  return UNITS[q] ? { u: UNITS[q] } : { why: 'unknown' };
}
/** All values of a property that are not marked as "normal beside a preferred one". */
export function best(e: WdEntity, p: string): unknown[] {
  const all = e.c[p] ?? [];
  const pref = all.filter((x) => !(x && typeof x === 'object' && !Array.isArray(x) && (x as { n?: number }).n));
  return pref.length ? pref : all;
}
export function ids(e: WdEntity, p: string): string[] {
  return (e.c[p] ?? []).map((x) => val<unknown>(x)).filter((v): v is string => typeof v === 'string' && /^Q\d+$/.test(v));
}
export function first<T = unknown>(e: WdEntity, p: string): T | undefined {
  const b = best(e, p);
  return b.length ? val<T>(b[0]) : undefined;
}

// The table of schema/wikidata-types.json: which Wikidata type becomes which class and kind.
const TYPES = JSON.parse(readFileSync(join(ROOT, 'schema', 'wikidata-types.json'), 'utf8'));
const TYPE_MAP = new Map<string, [string, string]>(TYPES.map.map((r: string[]) => [r[0], [r[2], r[3]]]));
const TYPE_ORDER: string[] = TYPES.map.map((r: string[]) => r[0]);
const SKIP = new Set<string>(TYPES.skip.map((r: string[]) => r[0]));
// Single entities with a class and a kind of their own: an entity with no type, or with a type that cannot be
// mapped as a whole (`named` in the same file).
// So does an entity that schema/label-records.json lists by hand, once it is fetched in full (schema/wikidata-more.json).
const LISTED = JSON.parse(readFileSync(join(ROOT, 'schema', 'label-records.json'), 'utf8')).records as string[][];
const NAMED = new Map<string, { cls: string; kind: string }>([...LISTED, ...(TYPES.named ?? []) as string[][]].map((r) => [r[0]!, { cls: r[2]!, kind: r[3]! }]));

/** Settlement kinds: the places that people live in, from the region down to the douar. */
export const SETTLEMENT_KINDS = new Set(['region', 'province', 'prefecture', 'cercle', 'caidat', 'commune', 'arrondissement',
  'city', 'town', 'village', 'douar', 'quarter', 'hamlet', 'settlement']);

// "Archaeological site" says that people study the place, and not what stands there. A tomb, a temple or a
// necropolis that people dig has that type and one that says more: the second one gives the kind.
const SAYS_LITTLE = 'archaeological-site';
const SAYS_MORE = new Set(['tomb', 'temple', 'monastery', 'church', 'mosque', 'fortress', 'palace', 'cemetery', 'necropolis', 'mausoleum']);

// "Building" and "monument" say nothing of the use: a cinema that is typed as a building too is a cinema.
const NO_KIND = new Set(['building', 'monument']);

/** True for an entity that the source types as an archaeological site, whatever else it is. */
export const isSite = (e: WdEntity): boolean => ids(e, 'P31').some((t) => TYPE_MAP.get(t)?.[0] === 'monument' && TYPE_MAP.get(t)?.[1] === SAYS_LITTLE);

/** The class and the kind that the table gives to one type. */
export const typeRow = (q: string): { cls: string; kind: string } | undefined => {
  const row = TYPE_MAP.get(q);
  return row && !SKIP.has(q) ? { cls: row[0], kind: row[1] } : undefined;
};

/** The kinds of place that the types of the entity give, in the order of the table. */
export const placeKinds = (e: WdEntity): string[] => {
  const types = ids(e, 'P31');
  return [...new Set(TYPE_ORDER.filter((t) => types.includes(t) && TYPE_MAP.get(t)![0] === 'place').map((t) => TYPE_MAP.get(t)![1]))];
};

/** The class and kind of an entity, `'skip'` when one of its types is left out on purpose, or null. */
export function classify(e: WdEntity): { cls: string; kind: string } | 'skip' | null {
  const named = NAMED.get(e.q);
  if (named) return { ...named };
  const types = ids(e, 'P31');
  if (types.some((t) => SKIP.has(t))) return 'skip';
  const t = TYPE_ORDER.find((x) => types.includes(x));
  if (!t) return null;
  const [cls, kind] = TYPE_MAP.get(t)!;
  if (cls === 'monument' && kind === SAYS_LITTLE) {
    const exact = TYPE_ORDER.find((x) => types.includes(x) && TYPE_MAP.get(x)![0] === 'monument' && SAYS_MORE.has(TYPE_MAP.get(x)![1]));
    if (exact) return { cls, kind: TYPE_MAP.get(exact)![1] };
  }
  if (cls === 'monument' && NO_KIND.has(kind)) {
    const exact = TYPE_ORDER.find((x) => types.includes(x) && TYPE_MAP.get(x)![0] === 'monument' && !NO_KIND.has(TYPE_MAP.get(x)![1]) && TYPE_MAP.get(x)![1] !== SAYS_LITTLE);
    if (exact) return { cls, kind: TYPE_MAP.get(exact)![1] };
  }
  return { cls, kind };
}
