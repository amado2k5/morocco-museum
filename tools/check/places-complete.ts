// The units of the administrative list are complete (target T2).
//
// The list is the legal population of the census of 1 September 2024 (Haut-Commissariat au Plan). Every region,
// province, prefecture, commune and arrondissement of it has a record with the code of the list (`ext.hcp`). This
// check does not keep a second copy of the list. It counts the units, and it uses the arithmetic of the list itself:
// the communes of a province give the count of the province, the provinces of a region give the count of the
// region, the regions give the sum of the whole list, the arrondissements of a city give the city. One commune too few, or a
// commune under the wrong province, breaks a sum.
//
// The list also states the urban people of each province. The communes that the records call urban, and the urban centres
// of the others, must give that sum: so a rural commune that is called a town breaks a sum too (the fresh review of
// Set 4 found 21 of them; the code "in no cercle" is not the word "urban").
//
// Each unit has: a name in Latin letters and a name in Arabic letters, a position inside the frame of the maps, the
// unit above it, and (below the region) a land of the museum. The lines of a page for the
// chapters come from the land, and stand there only when the land has a record in some chapter; this check does not ask that.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { douarLabelAgrees, sameName } from '../ingest/lib/census.ts';
import { fixesFile } from '../ingest/lib/fixes.ts';
import { inFrame } from '../ingest/lib/frame.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { beginsWithUnitWord, carriesUnitWord, sharedTifinagh } from '../ingest/lib/unit-rules.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/** A douar of the census is a line of the second list, and no unit: its code has 13 digits (decision D7, work order 01). A unit that is called a village is still a fault. */
export const isDouar = (r: Pick<Rec, 'kind' | 'ext'>): boolean => /^\d{13}$/.test(r.ext?.hcp ?? '') && (r.kind === 'douar' || r.kind === 'village');

export type UnitRec = Pick<Rec, 'id' | 'kind' | 'label' | 'names' | 'geo' | 'facts' | 'ext' | 'rel' | 'x'>;
/** What the list holds. The four numbers are those of the published list; the ingest reads them from it and stops when they differ. */
export const LIST_2024 = { year: '2024', regions: 12, provinces: 75, communes: 1503, total: 36_828_330 };
/** The source of a count that the check adds up. */
const CENSUS = 'source/hcp-census-2024';
const COMMUNE_KINDS = new Set(['commune', 'town', 'city']);

/** The count of the list that a record carries: the fact `population` of the year of the list. */
export function listCount(r: UnitRec, year: string): number | undefined {
  const f = r.facts?.find((x) => x.k === 'population' && x.at === year);
  return typeof f?.v === 'number' ? f.v : undefined;
}

/**
 * The problems of the units. `recs` are the place records; `landOfProvince` says which provinces and prefectures
 * (by the Wikidata id in `x.prov`) stand in a land of schema/lands.json.
 */
export function placesCompleteProblems(recs: UnitRec[], landOfProvince: Map<string, string>, list = LIST_2024): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  const say = (id: string, message: string) => out.push({ id, message });
  const units = recs.filter((r) => r.ext?.hcp !== undefined && !isDouar(r));
  const byId = new Map(recs.map((r) => [r.id, r]));
  const byCode = new Map<string, UnitRec>();
  for (const r of units) {
    const code = r.ext!.hcp!;
    if (!/^[1-9]\d*$/.test(code)) say(r.id, `the code "${code}" of the list is not a number`);
    const other = byCode.get(code);
    if (other) say(r.id, `the code ${code} of the list also stands on ${other.id}`);
    else byCode.set(code, r);
  }
  const regions = units.filter((r) => r.kind === 'region');
  const provinces = units.filter((r) => r.kind === 'province' || r.kind === 'prefecture');
  const communes = units.filter((r) => COMMUNE_KINDS.has(r.kind));
  const arrondissements = units.filter((r) => r.kind === 'arrondissement');
  const other = units.filter((r) => !regions.includes(r) && !provinces.includes(r) && !communes.includes(r) && !arrondissements.includes(r));
  for (const r of other) say(r.id, `a record with a code of the list has the kind "${r.kind}"; a unit is a region, a province, a prefecture, a commune (also as a town or a city) or an arrondissement`);
  if (regions.length !== list.regions) say('place', `${regions.length} regions have a record; the list has ${list.regions}`);
  if (provinces.length !== list.provinces) say('place', `${provinces.length} provinces and prefectures have a record; the list has ${list.provinces}`);
  if (communes.length !== list.communes) say('place', `${communes.length} communes have a record; the list has ${list.communes}`);

  // A count of people or of households says its year, on every place: a count of 1994 reads like one of 2024.
  for (const r of recs) for (const f of r.facts ?? []) {
    if ((f.k === 'population' || f.k === 'households') && !/^\d{4}$/.test(String(f.at ?? ''))) say(r.id, `the count "${f.k}" (${String(f.v)}) has no year`);
  }

  // "City" and "town" are words of the census (decision D58). A place of a province that is no unit is neither.
  for (const r of recs) if (r.ext?.hcp === undefined && typeof r.x?.prov === 'string' && (r.kind === 'city' || r.kind === 'town')) say(r.id, `a place that is no unit of the list is called a ${r.kind}; the census decides that word`);

  // Each unit by itself.
  for (const r of units) {
    if (!/\p{Script=Latin}/u.test(r.label)) say(r.id, `the name "${r.label}" has no Latin letters`);
    if (!r.names?.some((n) => n.lang === 'ar' && /\p{Script=Arabic}/u.test(n.t))) say(r.id, 'the record has no name in Arabic letters');
    if (!r.geo) say(r.id, 'the record has no position');
    else if (!inFrame(r.geo[0], r.geo[1])) say(r.id, `the position ${r.geo[0]}, ${r.geo[1]} lies outside the frame of the maps`);
    if (listCount(r, list.year) === undefined) say(r.id, `the record has no count of ${list.year}`);
    const up = r.rel?.find((e) => e[0] === 'located_in')?.[1];
    const above = up ? byId.get(up) : undefined;
    if (r.kind === 'region') { if (up) say(r.id, `a region lies in no other unit; the record says ${up}`); continue; }
    if (!above) { say(r.id, up ? `the unit above, ${up}, has no record` : 'the record does not say which unit it lies in'); continue; }
    const wanted = r.kind === 'arrondissement' ? above.kind === 'city' : COMMUNE_KINDS.has(r.kind) ? above.kind === 'province' || above.kind === 'prefecture' : above.kind === 'region';
    if (!wanted || above.ext?.hcp === undefined) say(r.id, `the unit above is ${up}, a ${above.kind}${above.ext?.hcp === undefined ? ' that is not of the list' : ''}`);
    // The page of a place takes its lines for the chapters from the land of its province.
    const prov = typeof r.x?.prov === 'string' ? r.x.prov : undefined;
    if (!prov || !landOfProvince.has(prov)) say(r.id, `the record is in no land of schema/lands.json (its province is ${prov ?? 'not given'}), so its page has no line for the chapters`);
  }

  // Each douar with a record: its code of 13 digits begins with the code of its commune without the number of the region, so a
  // douar on the page of another commune is found here. It has a position, an Arabic name and the two counts of the list.
  const codes = new Map<string, string>();
  for (const r of recs.filter(isDouar) as Rec[]) {
    const code = r.ext!.hcp!, up = byId.get(r.rel?.find((e) => e[0] === 'located_in')?.[1] ?? '');
    if (codes.has(code)) say(r.id, `the code ${code} of the list also stands on ${codes.get(code)}`);
    codes.set(code, r.id);
    if (!up || !COMMUNE_KINDS.has(up.kind) || up.ext?.hcp === undefined) say(r.id, 'the douar lies in no commune of the list');
    else if (up.ext.hcp.slice(-7) !== code.slice(0, 7)) say(r.id, `the code ${code} is of another commune than ${up.id} (${up.ext.hcp})`);
    if (!/\p{Script=Latin}/u.test(r.label)) say(r.id, `the name "${r.label}" has no Latin letters`);
    if (!r.names?.some((n) => n.lang === 'ar' && /\p{Script=Arabic}/u.test(n.t))) say(r.id, 'the record has no name in Arabic letters');
    if (!r.geo) say(r.id, 'the record has no position');
    if (!r.ext?.wikidata) say(r.id, 'the record has no second source: a douar with the list alone is a row of its commune');
    for (const k of ['population', 'households']) {
      const f = r.facts?.filter((x) => x.k === k) ?? [];
      if (f.length !== 1 || f[0]!.at !== list.year || typeof f[0]!.s !== 'number' || r.src?.[f[0]!.s]?.id !== CENSUS) say(r.id, `the douar needs one count "${k}", that of ${list.year}, with the list of the census as its source`);
    }
  }

  // The sums of the list.
  const sumBelow = new Map<string, number>();
  const countBelow = new Map<string, number>();
  for (const r of [...provinces, ...communes, ...arrondissements]) {
    const up = r.rel?.find((e) => e[0] === 'located_in')?.[1];
    const n = listCount(r, list.year);
    if (!up || n === undefined) continue;
    sumBelow.set(up, (sumBelow.get(up) ?? 0) + n);
    countBelow.set(up, (countBelow.get(up) ?? 0) + 1);
  }
  const total = regions.reduce((a, r) => a + (listCount(r, list.year) ?? 0), 0);
  if (total !== list.total) say('place', `the regions give ${total} people; the census list gives ${list.total}`);
  for (const r of [...regions, ...provinces]) {
    const n = listCount(r, list.year);
    if (n === undefined) continue;
    const below = sumBelow.get(r.id);
    if (below === undefined) say(r.id, `no ${r.kind === 'region' ? 'province or prefecture' : 'commune'} lies in this ${r.kind}`);
    else if (below !== n) say(r.id, `the ${countBelow.get(r.id)} ${r.kind === 'region' ? 'provinces and prefectures' : 'communes'} of this ${r.kind} give ${below} people; the list gives ${n}`);
  }
  // A city with arrondissements: they give the city.
  for (const r of communes) {
    const below = sumBelow.get(r.id), n = listCount(r, list.year);
    if (below !== undefined && n !== undefined && below !== n) say(r.id, `the ${countBelow.get(r.id)} arrondissements of this city give ${below} people; the list gives ${n}`);
  }
  // Urban and rural: the list states the urban people of each province and prefecture. Its urban communes and the urban
  // centres of its rural communes must give that sum, or a rural commune is called urban, or the other way round.
  const urbanBelow = new Map<string, number>();
  for (const r of communes) {
    const up = r.rel?.find((e) => e[0] === 'located_in')?.[1];
    if (r.x?.commune !== 'urban' && r.x?.commune !== 'rural') say(r.id, 'the record does not say in `x.commune` whether the commune is urban or rural');
    if ((r.kind === 'city' || r.kind === 'town') && r.x?.commune !== 'urban') say(r.id, `a rural commune is called a ${r.kind}; only an urban commune is a city or a town`);
    if (!up) continue;
    const centres = (r.facts ?? []).filter((f) => f.k === 'urban centre').map((f) => Number(/, ([\d,]+) people$/.exec(String(f.v))?.[1]?.replace(/,/g, '') ?? NaN));
    if (centres.some((n) => !Number.isFinite(n))) say(r.id, 'an urban centre of the commune has no count of people');
    if (r.x?.commune === 'urban' && centres.length) say(r.id, 'an urban commune has an urban centre of its own; the list gives centres to rural communes only');
    urbanBelow.set(up, (urbanBelow.get(up) ?? 0) + (r.x?.commune === 'urban' ? listCount(r, list.year) ?? 0 : centres.reduce((a, n) => a + n, 0)));
  }
  for (const r of provinces) {
    const stated = r.facts?.find((f) => f.k === 'urban population' && f.at === list.year)?.v;
    if (typeof stated !== 'number') say(r.id, `the record has no urban population of ${list.year}`);
    else if ((urbanBelow.get(r.id) ?? 0) !== stated) say(r.id, `the urban communes and the urban centres of this ${r.kind} give ${urbanBelow.get(r.id) ?? 0} people; the list gives ${stated} urban people`);
  }
  // The count of a unit comes from the list, and from nothing else.
  for (const r of units as Rec[]) {
    const f = r.facts?.find((x) => x.k === 'population' && x.at === list.year);
    for (const k of ['population', 'households']) {
      const n = r.facts?.filter((x) => x.k === k).length ?? 0;
      if (n > 1) say(r.id, `the record has ${n} counts "${k}"; a unit of the list shows one, that of ${list.year}`);
    }
    if (f && (typeof f.s !== 'number' || r.src?.[f.s]?.id !== CENSUS)) say(r.id, `the count of ${list.year} does not name the list of the census as its source`);
  }
  return out;
}

/** A pair of schema/douar-names.json: the label of a village and the name of the census that a reader compared, and whether they are one name. */
export type JudgedPair = { label: string; name: string; same: boolean };
/** The rows of schema/record-fixes.json and of schema/douar-names.json that a name of a place may stand on, by Wikidata id. */
export type ByHand = { tifinagh: Map<string, string>; labels: Map<string, string>; douars: Map<string, JudgedPair> };
const judgedPairs = (): [string, string, string, boolean][] => (JSON.parse(readFileSync(resolve(ROOT, 'schema', 'douar-names.json'), 'utf8')) as { pairs: [string, string, string, boolean][] }).pairs;
export const byHand = (): ByHand => ({ douars: new Map(judgedPairs().map(([q, label, name, same]) => [q, { label, name, same }])), tifinagh: new Map(fixesFile().tifinagh.map((r) => [r[0]!, r[2]!])), labels: new Map(fixesFile().labels.map((r) => [r[0]!, r[2]!])) });

const TIFINAGH = /[\u2d30-\u2d7f]/u;
/**
 * The problems of the names of the places. A Tifinagh form has the tag of its language, begins with no word for a kind
 * of unit, agrees with the Arabic or the French name of the place, and stands on no place with another Arabic name.
 * The label of a unit of the list agrees with one of the two names of the list, or is a label of
 * schema/record-fixes.json; and no label of a commune or an arrondissement carries a word for a unit. A village follows the
 * rule of its tool: the strict comparison, or what a reader said of just this label and this name in schema/douar-names.json.
 */
export function placeNameProblems(recs: UnitRec[], hand: ByHand): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  for (const r of recs) for (const n of r.names ?? []) {
    if (!TIFINAGH.test(n.t)) continue;
    if (n.lang !== 'zgh' && n.lang !== 'tzm') out.push({ id: r.id, message: `the Tifinagh name ${n.t} has the language "${n.lang}"; the museum takes only what its source tags as zgh or tzm` });
    if (beginsWithUnitWord(n.t)) out.push({ id: r.id, message: `the Tifinagh name ${n.t} begins with a word for a kind of unit` });
    const names = (r.names ?? []).filter((x) => x.lang === 'ar' || x.lang === 'fr').flatMap((x) => (x.tr ? [x.t, x.tr] : [x.t]));
    if (!r.ext?.hcp) names.push(r.label);
    if (hand.tifinagh.get(r.ext?.wikidata ?? '') !== n.t && !names.some((x) => sameName(n.t, x))) out.push({ id: r.id, message: `the consonants of the Tifinagh name ${n.t} agree with no name of the place (${names.join(', ')})` });
  }
  for (const r of recs) {
    if (r.ext?.hcp === undefined) continue;
    const wide = r.kind === 'region' || r.kind === 'province' || r.kind === 'prefecture';
    const label = wide ? r.label.replace(/ (Province|Prefecture)$/, '') : r.label;
    if (!wide && carriesUnitWord(label)) out.push({ id: r.id, message: `the label "${label}" carries a word that says what or where the unit is` });
    const names = (r.names ?? []).filter((x) => x.s === 0 && !TIFINAGH.test(x.t)).flatMap((x) => (x.tr ? [x.t, x.tr] : [x.t]));
    const pair = isDouar(r) ? hand.douars.get(r.ext.wikidata ?? '') : undefined;
    const judged = pair && pair.label === label && names.includes(pair.name) ? pair.same : undefined;
    const agrees = (x: string): boolean => (isDouar(r) ? judged ?? douarLabelAgrees(label, x) : sameName(label, x));
    if (hand.labels.get(r.ext.wikidata ?? '') !== r.label && !names.some(agrees)) out.push({ id: r.id, message: `the label "${r.label}" agrees with no name of the list (${names.join(', ')}); take the name of the list, or write a row in schema/record-fixes.json (labels)` });
  }
  const spelled = recs.flatMap((r) => (r.names ?? []).filter((n) => TIFINAGH.test(n.t)).map((n) => ({ id: r.id, tifinagh: n.t, ar: r.names!.find((x) => x.lang === 'ar')?.t, label: r.label, also: r.names!.filter((x) => x.lang !== 'ar').map((x) => x.t) })));
  for (const g of sharedTifinagh(spelled)) out.push({ id: g[0]!.id, message: `one Tifinagh name, ${g[0]!.tifinagh}, stands on places with other Arabic names: ${g.map((x) => `${x.id} (${x.ar ?? 'none'})`).join(', ')}` });
  return out;
}

/** The land of each province and prefecture of schema/lands.json, by its Wikidata id. */
export function landsOfProvinces(): Map<string, string> {
  const lands = (JSON.parse(readFileSync(resolve(ROOT, 'schema', 'lands.json'), 'utf8')) as { lands: { id: string; provinces: { wikidata: string }[] }[] }).lands;
  return new Map(lands.flatMap((l) => l.provinces.map((p) => [p.wikidata, l.id] as [string, string])));
}

export const placesCompleteCheck: Check = {
  name: 'places-complete',
  about: 'every region, province, prefecture and commune of the census list has a record with both names, a position, its unit above and a land; the sums of the list hold, the urban people of each province among them; a count says its year; a label and a Tifinagh name agree with the names of the list (T2)',
  run(): Problem[] {
    const recs = [...allRecords(['place'])];
    return [...placesCompleteProblems(recs, landsOfProvinces()), ...placeNameProblems(recs, byHand())].map((p) => ({ file: 'data/place', message: `${p.id}: ${p.message}` }));
  },
};
