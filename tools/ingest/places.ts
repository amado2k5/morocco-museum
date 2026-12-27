// The places of the museum. Rule sets 2 and 3.
//
//   node tools/ingest/places.ts [--land <slug>]... [--give-up <id>]...
//
// The spine is the official list of the census of 1 September 2024 (lib/census.ts): the twelve regions, the
// provinces and prefectures, the 1,503 communes and the arrondissements of the six divided cities have a record
// because the list names them. The stored Wikidata gives such a record its English name, its position and its names
// in other scripts, when an entity is joined to the unit by two witnesses. The boundary of the
// unit in OpenStreetMap, which carries the code of the census, is a third witness: it names the seat of the unit.
// Below the communes the tool keeps the places of the stored Wikidata as in rule set 1: cities and towns, the old
// cities and the quarters. Without `--land` it reads every land.
// A douar of the census is a row on the page of its commune (derived/villages/). It has a record only with an entity, an
// English label and a position (lib/douars.ts; work order 01).
// See docs/engineering/05-ingest.md, sections 6 and 7.
//
// Reads $MUSEUM_WORK/wd/compact.jsonl (tools/ingest/wikidata-compact.ts), $MUSEUM_WORK/census/units-2024.jsonl
// and douars-2024.jsonl
// (tools/ingest/census_export.py), $MUSEUM_WORK/osm/admin-units.jsonl (tools/ingest/osm_admin_export.py) and
// schema/lands.json.
// Writes data/place/census-units-NN.jsonl, wikidata-places-NN.jsonl and census-douars-NN.jsonl, and derived/villages/. Needs no network.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CENSUS_SOURCE, CENSUS_URL, CENSUS_YEAR, censusDouars, censusUnits, douarLabelAgrees, foldArabic, joinUnit, km, nameAgrees, namesOf, nameWithin, osmUnits, populations, readsAs, SEAT_NEAR_KM, seatNames, sumProblems, type OsmUnit, type Unit } from './lib/census.ts';
import { joinDouars, villageRowsOf } from './lib/douars.ts';
import { fixesFile, withCare } from './lib/fixes.ts';
import { tiesFile } from './lib/ties.ts';
import { flagHolders, framed, TERRITORY_FLAG, TERRITORY_NORTH } from './lib/frame.ts';
import { writeShards } from './lib/jsonl.ts';
import { ROOT } from './lib/paths.ts';
import { placeLabel, unitName } from './lib/place-label.ts';
import { pleiadesOf } from './lib/pleiades.ts';
import { Registry } from './lib/registry.ts';
import { slugify } from './lib/slug.ts';
import type { Fact, Name, Rec, Rel, Src } from './lib/types.ts';
import { communeKind, arabicOfAnother, communePoint, communesWithDouars, giveUpTifinagh, HOLDER_NEAR_KM, isOwnThing, isRural, lowerKind, nearestKm, PROVINCE_NEAR_KM, provinceLabel, sameUnit, sameWords, tifinaghForms, tifinaghOf, unitLabel, unitLine, urbanSumProblems, widePoint, type NamedPoint, type Point } from './lib/unit-rules.ts';
import { best, classify, HARVESTED, ids, placeKinds, quals, val, wdEntities, type WdEntity } from './lib/wd.ts';

const PROV = { by: 'ingest/places', v: 3 };
const UNITS = 'census-units';
const SOURCE = 'wikidata-places';
const DOUARS = 'census-douars';
const DOUAR = 'Q23925393', FRACTION = 'Q28912853';
// The types of the units. Each id is in schema/wikidata-types.json with the label that was read back.
const REGION = 'Q845643', PROVINCE = 'Q15629582', PREFECTURE = 'Q15623950';
const COMMUNE = new Set(['Q2989400', 'Q3327862', 'Q17318027']);
/** The kinds that this rule set keeps below a province. */
const KEPT = new Set(['commune', 'city', 'town', 'ancient-city', 'archaeological-site', 'quarter', 'settlement', 'former-settlement', 'oasis', 'medina', 'mellah', 'kasbah', 'ksar', 'arrondissement']);
/** A place whose name says what it is. The types of the source say only "settlement" or "neighborhood" of such a place. */
const NAMED_KIND: [RegExp, string][] = [[/^Medina of /, 'medina'], [/^Mellah of /, 'mellah'], [/^Kasbah of /, 'kasbah']];

type LandRow = { id: string; provinces: { wikidata: string; label: string }[] };
const lands = (JSON.parse(readFileSync(join(ROOT, 'schema', 'lands.json'), 'utf8')) as { lands: LandRow[] }).lands;
const wanted = new Set<string>();
/**
 * Ids of the run before that are given up: the record gets a new id from its label, or is no longer written. Only for
 * an id that no published version has. An id of the published version is permanent: it needs a row in
 * schema/former.json, and the check `addresses` finds its loss.
 */
const givenUp = new Set<string>();
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--land' && process.argv[i + 1]) wanted.add(`land/${process.argv[++i]}`);
  else if (process.argv[i] === '--give-up' && process.argv[i + 1]) givenUp.add(process.argv[++i]!);
  else throw new Error(`Unknown argument ${process.argv[i]}. Use: --land <slug> (once for each land), or no argument for every land; --give-up <id> for an address that no published version has.`);
}
for (const id of wanted) if (!lands.some((l) => l.id === id)) throw new Error(`schema/lands.json has no land ${id}`);
if (wanted.size === 0) for (const l of lands) wanted.add(l.id);

/** The land of each province and prefecture, by the Wikidata id of the unit. */
const landOf = new Map<string, string>();
const listed = new Map<string, string>();
for (const l of lands) for (const p of l.provinces) {
  if (landOf.has(p.wikidata)) throw new Error(`schema/lands.json: ${p.wikidata} (${p.label}) stands in two lands`);
  landOf.set(p.wikidata, l.id);
  listed.set(p.wikidata, p.label);
}

// 1. Read the entities that are places, and every unit.
type Place = { e: WdEntity; kind: string; parents: string[] };
const places = new Map<string, Place>();
/** The parents of today: a statement with an end date names a unit of an older division. */
const parentsOf = (e: WdEntity): string[] => (e.c.P131 ?? []).filter((x) => !quals(x).P582).map((x) => val<unknown>(x)).filter((v): v is string => typeof v === 'string');
/** The parents of every entity, a place or not: a douar lies in a fraction, which is no place of the museum, and the fraction in a commune. */
const parents = new Map<string, string[]>();
const douarEntities: WdEntity[] = [];
const fractions = new Map<string, WdEntity>();
for (const e of wdEntities()) {
  const up = parentsOf(e);
  if (up.length) parents.set(e.q, up);
  if (ids(e, 'P31').includes(DOUAR)) douarEntities.push(e);
  if (ids(e, 'P31').includes(FRACTION)) fractions.set(e.q, e);
  const c = classify(e);
  if (!c || c === 'skip' || c.cls !== 'place') continue;
  places.set(e.q, { e, kind: c.kind, parents: up });
}
const typed = (p: Place, t: string) => ids(p.e, 'P31').includes(t);
const regions = [...places.values()].filter((p) => typed(p, REGION));
const provinces = [...places.values()].filter((p) => typed(p, PROVINCE) || typed(p, PREFECTURE));
if (regions.length !== 12) throw new Error(`The stored Wikidata has ${regions.length} regions of Morocco; the museum expects 12.`);
if (provinces.length !== 75) throw new Error(`The stored Wikidata has ${provinces.length} provinces and prefectures; the museum expects 75.`);
const regionIds = new Set(regions.map((p) => p.e.q));
for (const p of provinces) {
  const label = listed.get(p.e.q);
  if (label === undefined) throw new Error(`${p.e.q} (${p.e.en}) is a province or prefecture in no land of schema/lands.json`);
  if (label !== p.e.en) throw new Error(`schema/lands.json calls ${p.e.q} "${label}"; the stored Wikidata calls it "${p.e.en}"`);
}
for (const [q, label] of listed) if (!provinces.some((p) => p.e.q === q)) throw new Error(`schema/lands.json lists ${q} (${label}); the stored Wikidata has no such province or prefecture`);

/** Every province that the parents of today lead to. The source puts some communes under two provinces. */
function provincesOf(q: string, depth = 0, seen = new Set<string>(), out = new Set<string>()): Set<string> {
  if (landOf.has(q)) { out.add(q); return out; }
  if (depth > 6 || seen.has(q)) return out;
  seen.add(q);
  for (const p of parents.get(q) ?? []) provincesOf(p, depth + 1, seen, out);
  return out;
}
function regionOf(p: Place): string {
  const found = p.parents.filter((x) => regionIds.has(x));
  if (found.length !== 1) throw new Error(`${p.e.q} (${p.e.en}) has ${found.length} regions of today among its parents`);
  return found[0]!;
}

const left: Record<string, number> = {};
const bump = (why: string) => { left[why] = (left[why] ?? 0) + 1; };

// 2. The list of the census, and its join to the entities.
const units = censusUnits();
const unitBy = new Map(units.map((u) => [u.code, u]));
const whole = units.filter((u) => u.kind === 'region').reduce((a, u) => a + u.population, 0);
const wrongSums = sumProblems(units, whole);
if (wrongSums.length) throw new Error(`The list of the census does not add up:\n  ${wrongSums.join('\n  ')}`);
// Urban or rural: the list of the douars of the rural communes decides, and the urban people that the list states for
// each province prove the reading.
const douars = [...censusDouars()];
const withDouars = communesWithDouars(douars);
const rural = (u: Unit): boolean => isRural(u, (code) => unitBy.get(code)?.kind, withDouars);
const wrongUrban = urbanSumProblems(units, withDouars);
if (wrongUrban.length) throw new Error(`The urban people of the list do not add up:\n  ${wrongUrban.join('\n  ')}`);
const provinceUnitOf = (u: Unit): Unit => { let at = u; while (at.kind !== 'province' && at.kind !== 'prefecture') at = unitBy.get(at.parent!)!; return at; };

// The units of OpenStreetMap that carry the code of a unit of the census, and are of its level.
const osm = osmUnits();
const osmWith = (u: Unit): OsmUnit[] => osm.get(u.code)?.filter((o) => o.kinds.includes(u.kind)) ?? [];

const entityOf = new Map<string, WdEntity>();
const joinedBy = new Map<string, string>();
const unitOfEntity = new Map<string, string>();
function take(u: Unit, candidates: WdEntity[], rank?: (e: WdEntity) => number): void {
  let got = joinUnit(u, candidates, rank);
  let by = 'q' in got ? got.by : '';
  if (!('q' in got) && u.kind !== 'region' && u.kind !== 'province' && u.kind !== 'prefecture') {
    // The source puts some entities straight into the region, with no province. Among those of the region of the unit,
    // an entity is taken only when both the name and the count agree.
    const region = entityOf.get(provinceUnitOf(u).parent!)!.q;
    const wide = joinUnit(u, (inRegionOnly.get(region) ?? []).filter((e) => !unitOfEntity.has(e.q)));
    if ('q' in wide && wide.by === 'name and count') { got = wide; by = 'name and count, in the region'; }
  }
  if (!('q' in got)) {
    // No entity in the unit above has the name or the count: the source does not say in which province the entity
    // lies. The unit of OpenStreetMap with the code of the census names an entity. It is taken when it is a place of
    // the stored copy and has the name of the unit: the code is one witness, the name the other.
    const named = osmWith(u).map((o) => (o.wikidata ? places.get(o.wikidata)?.e : undefined)).filter((e): e is WdEntity => !!e && !unitOfEntity.has(e.q));
    const second = joinUnit(u, named);
    if ('q' in second && second.by !== 'count') { got = second; by = `code, ${second.by}`; }
    else bump(`${u.kind} of the census with no entity: ${got.why}`);
  }
  if (!('q' in got)) { console.log(`  no entity: ${u.kind} ${u.code} ${u.fr} (${u.ar})`); return; }
  const other = unitOfEntity.get(got.q);
  if (other) throw new Error(`${got.q} (${places.get(got.q)!.e.en}) is joined to two units of the census: ${other} and ${u.code} (${u.fr}).`);
  unitOfEntity.set(got.q, u.code);
  entityOf.set(u.code, places.get(got.q)!.e);
  joinedBy.set(u.code, by);
  bump(`${u.kind} of the census joined by: ${by}`);
}
for (const u of units.filter((x) => x.kind === 'region')) take(u, regions.map((p) => p.e));
for (const u of units.filter((x) => x.kind === 'province' || x.kind === 'prefecture')) {
  const region = entityOf.get(u.parent!)?.q;
  take(u, provinces.filter((p) => regionOf(p) === region).map((p) => p.e));
}
for (const u of units) if ((u.kind === 'region' || u.kind === 'province' || u.kind === 'prefecture') && !entityOf.has(u.code)) throw new Error(`${u.kind} ${u.code} (${u.fr}) of the census is joined to no entity`);
/** The places that lie in each province, by any way through their parents; and those that the source puts into a region and into no province. */
const inProvince = new Map<string, WdEntity[]>();
const inRegionOnly = new Map<string, WdEntity[]>();
for (const p of places.values()) {
  if (regionIds.has(p.e.q) || landOf.has(p.e.q)) continue;
  const provs = provincesOf(p.e.q);
  for (const prov of provs) inProvince.set(prov, [...(inProvince.get(prov) ?? []), p.e]);
  if (provs.size === 0) for (const r of p.parents) if (regionIds.has(r)) inRegionOnly.set(r, [...(inRegionOnly.get(r) ?? []), p.e]);
}
// A commune before a village of the same name; with the same kind, the one that has a position.
const communeRank = (e: WdEntity): number => (ids(e, 'P31').some((t) => COMMUNE.has(t)) ? 2 : 0) + (e.c.P625 ? 1 : 0);
for (const u of units.filter((x) => x.kind === 'commune')) take(u, inProvince.get(entityOf.get(provinceUnitOf(u).code)!.q) ?? [], communeRank);
// An arrondissement: an entity of its name in the province of its city, which is not the entity of a commune.
for (const u of units.filter((x) => x.kind === 'arrondissement')) {
  take(u, (inProvince.get(entityOf.get(provinceUnitOf(u).code)!.q) ?? []).filter((e) => !unitOfEntity.has(e.q)), (e) => (e.c.P625 ? 1 : 0));
}

// The unit of OpenStreetMap of each unit of the census. The code alone joins nothing. A second witness must agree:
// the name (also as a part of a longer name: "Sahel" in "Khemis Sahel", the market day before the name), the count
// of 2024, the entity that the unit of OpenStreetMap names, or the place (its seat lies near the point of the entity).
const osmOf = new Map<string, OsmUnit>();
for (const u of units) {
  if (u.kind === 'cercle' || u.kind === 'centre' || u.kind === 'prefecture-of-arrondissements') continue;
  const found = osmWith(u);
  const e = entityOf.get(u.code);
  const point = e ? framed(val<[number, number] | undefined>(best(e, 'P625')[0])) : { why: 'none' as const };
  const agreeing = found.filter((o) => nameAgrees(u, o.names) || nameWithin(u, o.names) || (o.population === u.population && o.populationYear === CENSUS_YEAR)
    || (e !== undefined && o.wikidata === e.q) || (!('why' in point) && o.seat !== undefined && km(point.geo, [o.seat.lat, o.seat.lon]) <= SEAT_NEAR_KM));
  if (agreeing.length === 1) { osmOf.set(u.code, agreeing[0]!); continue; }
  bump(`${u.kind} of the census: ${found.length === 0 ? 'no unit of OpenStreetMap carries its code' : agreeing.length === 0 ? 'the unit of OpenStreetMap with its code agrees in nothing else' : 'several units of OpenStreetMap carry its code'}`);
  console.log(`  OpenStreetMap: ${u.kind} ${u.code} ${u.fr} (${u.ar}): ${found.map((o) => `relation ${o.relation} "${o.name}"`).join('; ') || 'no relation'}`);
}

// A seat that two communes share: the town is the seat of the rural commune around it ("Ain Bni Mathar" of "Bni
// Mathar"). The commune whose seat lies in another commune says so, and the two records are tied.
const seatIn = new Map<string, string>();
{
  const atNode = new Map<number, Unit[]>();
  for (const u of units) {
    const node = u.kind === 'commune' ? osmOf.get(u.code)?.seat?.node : undefined;
    if (node !== undefined) atNode.set(node, [...(atNode.get(node) ?? []), u]);
  }
  for (const [node, list] of atNode) {
    if (list.length < 2) continue;
    const urban = list.filter((u) => !rural(u));
    const named = list.filter((u) => nameAgrees(u, seatNames(osmOf.get(u.code)!.seat!.name ?? '')));
    const host = urban.length === 1 ? urban[0]! : named.length === 1 ? named[0]! : undefined;
    if (!host) { bump('a seat that several communes share, and none of them is its commune by the kind or by the name'); console.log(`  seat node/${node}: ${list.map((u) => `${u.code} ${u.fr}`).join('; ')}`); continue; }
    for (const u of list) if (u !== host) { seatIn.set(u.code, host.code); bump('commune whose seat lies in another commune'); }
  }
}

// 3. Choose the other places, in the lands that the call names.
type Chosen = Place & { prov: string; label: string };
const chosen: Chosen[] = [];
const fixedLabels = new Map(fixesFile().labels.map((r) => [r[0]!, r]));
/** The label that schema/record-fixes.json gives to the entity. */
const handLabel = (e: WdEntity): string | undefined => {
  const fix = fixedLabels.get(e.q);
  if (fix && fix[1] !== e.en) throw new Error(`schema/record-fixes.json (labels) calls ${e.q} "${fix[1]}"; the stored Wikidata calls it "${e.en}"`);
  return fix?.[2];
};
const labelOfUnit = (u: Unit, e: WdEntity | undefined): string => {
  const { label, rule } = unitLabel(e?.en, u, e && handLabel(e));
  bump(`label of a commune or an arrondissement from: ${rule}`);
  if (e?.en && rule !== 'the source') console.log(`  label: ${u.code} "${e.en}" is "${label}" (${rule})`);
  return label;
};
const cleanLabel = (e: WdEntity, prov: string): string => {
  const hand = handLabel(e);
  const unitsOf = [places.get(prov)!.e.en!, places.get(regionOf(places.get(prov)!))!.e.en!];
  const cleaned = hand ? { label: hand, rule: 'by hand' } : placeLabel(e.en!, unitsOf);
  if (cleaned.rule) bump(`label repaired (${cleaned.rule})`);
  return cleaned.label;
};
for (const p of places.values()) {
  if (regionIds.has(p.e.q) || landOf.has(p.e.q) || unitOfEntity.has(p.e.q)) continue;
  const provs = [...provincesOf(p.e.q)], prov = provs[0];
  if (!prov) { bump('no province among the parents'); continue; }
  if (!wanted.has(landOf.get(prov)!)) { bump('in a land that this run does not read'); continue; }
  const types = ids(p.e, 'P31');
  if (types.some((t) => COMMUNE.has(t))) { bump('an entity of a commune that the census does not join: left out'); continue; }
  const named = NAMED_KIND.find(([re]) => re.test(p.e.en ?? ''))?.[1];
  // "City" and "town" are words of the census: a place that is no unit takes its kind from the other types of its entity.
  const low = p.kind === 'city' || p.kind === 'town' || p.kind === 'settlement' ? lowerKind(placeKinds(p.e), types.includes('Q839954')) : p.kind;
  const kind = named && (low === 'settlement' || low === 'quarter') ? named : low;
  if (!KEPT.has(kind) || kind === 'commune' || kind === 'arrondissement') { bump(`kind ${kind}: waits for the next rule set`); continue; }
  if (!p.e.en || !/\p{Script=Latin}/u.test(p.e.en)) { bump(`${kind} with no English name`); continue; }
  if (kind !== p.kind && kind !== named) { bump(`a place that is no unit: ${p.kind} of the source is ${kind}`); console.log(`  kind: ${p.e.q} ${p.e.en}: ${p.kind} of the source is ${kind}`); }
  if (provs.length > 1) { bump('a place that is no unit reaches several provinces: the first was taken'); console.log(`  provinces: ${p.e.q} ${p.e.en}: ${provs.map((q) => places.get(q)!.e.en).join(', ')}`); }
  chosen.push({ ...p, kind, prov, label: cleanLabel(p.e, prov) });
}

// 4. Positions. A place that only the stored Wikidata describes has the point of its entity. A unit of the census has
// two witnesses for its point: the entity, and the seat that OpenStreetMap names for the unit with its code.
type Position = Pick<Rec, 'geo' | 'geop' | 'flags'> & { from?: Src };
/** The unit of OpenStreetMap as a source: its boundary, which carries the code of the census, and the seat that it names. */
const osmSrc = (o: OsmUnit): Src => ({ id: 'source/openstreetmap', loc: `relation/${o.relation}${o.seat ? `, with its seat node/${o.seat.node}` : ''}`, url: `https://www.openstreetmap.org/relation/${o.relation}`, at: HARVESTED });
const flagsOf = (lat: number): Pick<Rec, 'flags'> => (lat < TERRITORY_NORTH ? { flags: [TERRITORY_FLAG] } : {});
/** The points of the entity that lie in the frame of the maps, in the order of the source. */
function pointsOf(e: WdEntity | undefined): Point[] {
  return (e ? best(e, 'P625') : []).flatMap((x) => {
    const own = framed(val<Point | undefined>(x));
    if (!('why' in own)) return [own.geo];
    if (own.why === 'swapped') throw new Error(`${e!.q} (${e!.en}): the position lies outside the frame, and inside it with the two numbers in the other order. Look at the entity.`);
    if (own.why !== 'none') bump('position outside the frame of the maps: not kept');
    return [];
  });
}
const at = (geo: Point): Position => ({ geo, geop: 'approx', ...flagsOf(geo[0]) });
const seatOf = (u: Unit): Point | undefined => {
  const seat = osmOf.get(u.code)?.seat, on = seat ? framed([seat.lat, seat.lon]) : { why: 'none' as const };
  return 'why' in on ? undefined : on.geo;
};
/**
 * The point of each unit of the census (lib/unit-rules.ts). A commune: the point of its entity that lies nearest to its
 * seat, unless that lies far from it, or nearer to the seat of another commune; then the seat. An arrondissement: its own
 * centre in OpenStreetMap first, because the source gives one point to two of them. A region, a province or a
 * prefecture is a wide land, and the point of its entity may be anywhere in it: its seat, when one is known.
 */
const positionOf = new Map<string, Position>();
{
  const seats = units.filter((u) => u.kind === 'commune').flatMap((u) => { const seat = seatOf(u); return seat ? [{ code: u.code, seat }] : []; });
  const put = (u: Unit, got: { at: 'entity' | 'seat'; geo: Point; why?: string } | undefined): void => {
    if (!got) { bump(`${u.kind} of the census with no position`); positionOf.set(u.code, {}); return; }
    if (got.at === 'seat') {
      bump(`${u.kind}: the seat in OpenStreetMap was taken; ${({ 'no point': 'the entity has no point', far: 'the point of the entity lies too far from it', 'another seat': 'the point of the entity lies nearer to the seat of another commune', wide: 'a wide unit stands at its seat', centre: 'an arrondissement has its own centre there' } as Record<string, string>)[got.why!]}`);
      if (got.why === 'another seat') console.log(`  position: ${u.kind} ${u.code} ${u.fr}: ${pointsOf(entityOf.get(u.code)).join(' or ')} (${got.why}), and the seat ${got.geo} was taken`);
    }
    positionOf.set(u.code, { ...at(got.geo), ...(got.at === 'seat' ? { from: osmSrc(osmOf.get(u.code)!) } : {}) });
  };
  for (const u of units.filter((x) => x.kind === 'commune' || x.kind === 'arrondissement')) {
    const points = pointsOf(entityOf.get(u.code)), seat = seatOf(u);
    if (u.kind === 'commune') put(u, communePoint(points, seat, seats.filter((x) => x.code !== u.code).map((x) => x.seat)));
    else put(u, seat ? { at: 'seat', geo: seat, why: 'centre' } : points[0] && { at: 'entity', geo: points[0] });
  }
  for (const u of units.filter((x) => x.kind === 'region' || x.kind === 'province' || x.kind === 'prefecture')) {
    put(u, widePoint(pointsOf(entityOf.get(u.code)), seatOf(u)));
  }
}

// A place that is no unit is tested against the units before it is written. Near a unit and with its name, it is the
// unit, and its names join the names of the unit; so it is with the words of the label of a unit of its province. Far from every commune of the province that it names, its point or its
// province is wrong, and nobody knows which: it is written with neither.
const joinedTo = new Map<string, WdEntity[]>();
const farFrom = new Set<string>();
{
  const near: NamedPoint[] = units.filter((u) => u.kind === 'commune' || u.kind === 'arrondissement').flatMap((u) => {
    const geo = positionOf.get(u.code)!.geo;
    return geo ? [{ id: u.code, names: [u.fr, u.ar, ...(entityOf.get(u.code)?.en ? [entityOf.get(u.code)!.en!] : [])], geo }] : [];
  });
  const inProv = new Map<string, Point[]>();
  for (const n of near) { const q = entityOf.get(provinceUnitOf(unitBy.get(n.id)!).code)!.q; inProv.set(q, [...(inProv.get(q) ?? []), n.geo]); }
  const labelled = units.filter((u) => u.kind === 'commune' || u.kind === 'arrondissement').map((u) => {
    const e = entityOf.get(u.code);
    return { u, prov: entityOf.get(provinceUnitOf(u).code)!.q, labels: [unitLabel(e?.en, u, e && handLabel(e)).label, u.fr] };
  });
  for (const c of [...chosen]) {
    const point = pointsOf(c.e)[0];
    const twins = isOwnThing(c.kind) ? [] : sameWords(c.label, labelled.filter((x) => x.prov === c.prov));
    if (twins.length > 1) { bump('a place that is no unit has the words of several units of its province: kept'); console.log(`  the words of several units: ${c.e.q} ${c.label}: ${twins.map((x) => x.u.fr).join('; ')}`); }
    if (twins.length === 1 && !(point && sameUnit([c.label, c.e.ar].filter((x): x is string => !!x), point, near))) {
      const { u } = twins[0]!, there = positionOf.get(u.code)!.geo;
      joinedTo.set(u.code, [...(joinedTo.get(u.code) ?? []), c.e]);
      chosen.splice(chosen.indexOf(c), 1);
      bump('a place that is no unit has the words of a unit of its province: its names joined the unit');
      console.log(`  the same words: ${c.e.q} ${c.label} (${c.kind}) is the unit ${u.code} ${u.fr}${point && there ? `, ${km(point, there).toFixed(1)} km` : ''}`);
      continue;
    }
    if (!point) continue;
    const same = sameUnit([c.label, c.e.ar].filter((x): x is string => !!x), point, near);
    if (same && !isOwnThing(c.kind)) {
      joinedTo.set(same.id, [...(joinedTo.get(same.id) ?? []), c.e]);
      chosen.splice(chosen.indexOf(c), 1);
      bump('a place that is no unit is the same place as a unit: its names joined the unit');
      console.log(`  the same place: ${c.e.q} ${c.label} (${c.kind}) is the unit ${same.id} ${unitBy.get(same.id)!.fr}, ${km(point, same.geo).toFixed(1)} km`);
      continue;
    }
    if (same) console.log(`  its own record beside a unit of its name: ${c.e.q} ${c.label} (${c.kind}), ${km(point, same.geo).toFixed(1)} km from ${same.id} ${unitBy.get(same.id)!.fr}`);
    const far = nearestKm(point, inProv.get(c.prov) ?? []);
    if (far <= PROVINCE_NEAR_KM) continue;
    farFrom.add(c.e.q);
    bump(`a place that is no unit lies more than ${PROVINCE_NEAR_KM} km from every commune of its province: written with no position and no province in its line`);
    console.log(`  far from its province: ${c.e.q} ${c.label} (${c.kind}): ${point.join(', ')} is ${Math.round(far)} km from the nearest commune of ${places.get(c.prov)!.e.en}`);
  }
}
// The points that the choice was made from, so that the check `positions` can make it again without the work folder. They
// stand beside the records and not in them: a record that takes nothing from OpenStreetMap carries nothing of it.
{
  const rows = units.flatMap((u) => {
    const seat = seatOf(u), points = pointsOf(entityOf.get(u.code));
    return seat || points.length > 1 ? [`  ${JSON.stringify(u.code)}: ${JSON.stringify({ ...(seat ? { seat } : {}), ...(points.length > 1 ? { points } : {}) })}`] : [];
  }).sort();
  const about = 'Written by tools/ingest/places.ts, not by hand. For each unit of the census, by its code: the seat (the node "admin_centre" of its boundary relation in OpenStreetMap), and the points of its entity in Wikidata when it has more than one. The check positions reads it. The seats are from OpenStreetMap, © OpenStreetMap contributors, Open Database License 1.0.';
  writeFileSync(join(ROOT, 'schema', 'unit-points.json'), `{\n "about": ${JSON.stringify(about)},\n "units": {\n${rows.join(',\n')}\n }\n}\n`);
}
const pointFixes = new Map(fixesFile().points.map((r) => [r[0]!, r]));
/** The right point of an entity whose own is wrong, with its source. A row whose old point is no longer the one of the entity stops the tool. */
function fixedPoint(e: WdEntity): Position | undefined {
  const row = pointFixes.get(e.q);
  if (!row) return undefined;
  if (row[1] !== e.en || row[2] !== pointsOf(e)[0]?.join(',')) throw new Error(`schema/record-fixes.json (points): ${e.q} is "${e.en}" at ${pointsOf(e)[0]?.join(',')}, and the row says "${row[1]}" at ${row[2]}`);
  return { ...at(row[3]!.split(',').map(Number) as Point), from: { id: 'source/pleiades', loc: row[4]!, url: `https://pleiades.stoa.org/places/${row[4]}`, at: HARVESTED } };
}
function position(e: WdEntity): Position {
  const fixed = fixedPoint(e);
  if (fixed) return fixed;
  const geo = farFrom.has(e.q) ? undefined : pointsOf(e)[0];
  if (!geo) { bump('no position'); return {}; }
  return at(geo);
}

// 5. Make the records.
const registry = Registry.load((rec) => rec.prov.by === PROV.by, { remember: true, forget: givenUp });
const idOf = new Map<string, string>();
const mint = (key: string, label: string, also?: string, alsoFirst = false): string => {
  const plain = slugify(label), full = also ? [slugify(`${label} ${unitName(also)}`)] : [];
  const id = registry.mint('place', alsoFirst ? [...full, plain] : [plain, ...full], [key]);
  idOf.set(key, id);
  return id;
};
const keyOf = (u: Unit): string => (entityOf.has(u.code) ? `wikidata:${entityOf.get(u.code)!.q}` : `hcp:${u.code}`);
const fold = (s: string): string => slugify(s);

const otherNames = new Map(fixesFile().tifinagh.map((r) => [r[0]!, r]));
/** The Tifinagh name of the entity, with the language that the source gives for it, when it agrees with one of the names of the place. */
function tifinagh(e: WdEntity, of: (string | undefined)[], s: number): Name[] {
  const hand = otherNames.get(e.q);
  if (hand && hand[1] !== e.en) throw new Error(`schema/record-fixes.json (tifinagh) calls ${e.q} "${hand[1]}"; the stored Wikidata calls it "${e.en}"`);
  const forms = tifinaghForms(e);
  if (hand && !forms.some((f) => f.t === hand[2])) throw new Error(`schema/record-fixes.json (tifinagh): ${e.q} "${hand[1]}" has no form ${hand[2]} in the stored file`);
  const got = tifinaghOf(forms, of, hand?.[2]);
  if ('name' in got) return [{ t: got.name.t, lang: got.name.lang, s }];
  if (got.why === 'another name') console.log(`  Tifinagh, not shown: ${e.q} ${e.en}: ${forms.map((f) => `${f.t} (${f.lang}, ${f.from})`).join(', ')}`);
  if (got.why) bump(`Tifinagh name not shown: ${{ signs: 'it has other signs than those of the IRCAM alphabet', 'unit word': 'it begins with a word for a kind of unit', 'another name': 'its consonants agree with no name of the place' }[got.why]}`);
  return [];
}
/** The names of a place that only the stored Wikidata describes. */
function names(e: WdEntity, label: string, withArabic: boolean): Name[] {
  const out: Name[] = [];
  if (e.ar && withArabic) out.push({ t: e.ar, lang: 'ar', s: 0 });
  out.push(...tifinagh(e, [e.ar, e.l?.fr, label], 0));
  if (e.l?.fr && fold(e.l.fr) !== fold(label) && fold(e.l.fr) !== fold(e.en ?? '')) out.push({ t: e.l.fr, lang: 'fr', s: 0 });
  return out;
}
/**
 * The count of people of a place outside the list of the census: the newest count that the source gives with a
 * year. Rule set 1 took the first value, which was the oldest census for 89 places (the fresh review of Set 3). A
 * count with no year is left out: a reader cannot tell a count of 1994 from one of 2024.
 */
function population(e: WdEntity): Fact[] {
  const newest = populations(e)[0];
  if (newest) return [{ k: 'population', v: newest.n, at: String(newest.year), s: 0 }];
  if ((e.c.P1082 ?? []).length) bump('a count of people with no year: left out');
  return [];
}
const imp = (e: WdEntity | undefined, least: 2 | 3): 1 | 2 | 3 => (!e ? least : e.nsl >= 80 ? 1 : e.nsl >= 25 ? 2 : least);
const wdSrc = (e: WdEntity): Src => ({ id: 'source/wikidata', loc: e.q, url: `https://www.wikidata.org/wiki/${e.q}`, at: HARVESTED });
const ext = (e: WdEntity) => {
  const geonames = val<unknown>(best(e, 'P1566')[0]);
  return { wikidata: e.q, ...(typeof geonames === 'string' ? { geonames } : {}), ...pleiadesOf(e.q) };
};
const count = (n: number): string => n.toLocaleString('en-US');

/**
 * The parts that every record of a unit of the census shares. Source 0 is the list of the census; source 1 is the
 * entity of the stored Wikidata, when one is joined; the last source is that of the position, when it is neither.
 */
function unitParts(u: Unit, label: string, keepFrench = false): Pick<Rec, 'names' | 'facts' | 'ext' | 'src' | 'geo' | 'geop' | 'flags'> & { x: Record<string, unknown>; seat?: Rel } {
  const e = entityOf.get(u.code);
  const src: Src[] = [{ id: CENSUS_SOURCE, loc: `geographic code ${u.code}`, url: CENSUS_URL.units, at: HARVESTED }];
  if (e) src.push(wdSrc(e));
  const pos = positionOf.get(u.code)!;
  const gs = pos.geo ? (pos.from ? src.push(pos.from) - 1 : 1) : undefined;
  // The seat in another commune: the source is the unit of OpenStreetMap, which names the seat.
  const host = seatIn.get(u.code);
  const seat: Rel | undefined = host ? ['seat_at', idOf.get(keyOf(unitBy.get(host)!))!, { s: pos.from ? gs! : src.push(osmSrc(osmOf.get(u.code)!)) - 1 }] : undefined;
  // The Arabic name of the list. The French name of the list stands beside it as its Latin form when it reads the
  // Arabic; "Casablanca" is another name of الدار البيضاء, and no reading of it.
  const out: Name[] = [{ t: u.ar, lang: 'ar', ...(readsAs(u.ar, u.fr) ? { tr: u.fr } : {}), s: 0 }];
  if (e) out.push(...tifinagh(e, [u.ar, u.fr], 1));
  // The French name of the list stands on every record: as the Latin form of the Arabic, or as a name of its own.
  if (keepFrench || fold(u.fr) !== fold(label) || out[0]!.tr === undefined) out.push({ t: u.fr, lang: 'fr', type: 'official', s: 0 });
  if (e?.l?.fr && fold(e.l.fr) !== fold(label) && fold(e.l.fr) !== fold(u.fr)) out.push({ t: e.l.fr, lang: 'fr', s: 1 });
  // One count of people and one of households, both of the list. The older counts of the source are not carried: some are
  // exchanged between two communes, and the page would show them beside a count of the census (schema/gaps.json).
  const facts: Fact[] = [
    { k: 'population', v: u.population, at: String(CENSUS_YEAR), s: 0 },
    { k: 'households', v: u.households, at: String(CENSUS_YEAR), s: 0 },
  ];
  if (u.population_urban !== undefined) facts.push({ k: 'urban population', v: u.population_urban, at: String(CENSUS_YEAR), s: 0 });
  if (u.population_rural !== undefined) facts.push({ k: 'rural population', v: u.population_rural, at: String(CENSUS_YEAR), s: 0 });
  if (u.note === 'local-administration') facts.push({ k: 'note', v: `The census of ${CENSUS_YEAR} marks this count with a star: the figures were collected from the local administration.`, s: 0 });
  // The names of a place that is this unit, and that the source has as an entity of its own.
  for (const other of joinedTo.get(u.code) ?? []) {
    const s = src.length, before = out.length;
    const has = (t: string) => out.some((n) => fold(n.t) === fold(t) || fold(n.tr ?? '') === fold(t) || (n.lang === 'ar' && foldArabic(n.t) === foldArabic(t)));
    if (other.en && !has(other.en) && fold(other.en) !== fold(label)) out.push({ t: other.en, lang: 'en', type: 'variant', s });
    if (other.ar && !out.some((n) => foldArabic(n.t) === foldArabic(other.ar!))) out.push({ t: other.ar, lang: 'ar', type: 'variant', s });
    if (other.l?.fr && !has(other.l.fr) && fold(other.l.fr) !== fold(label)) out.push({ t: other.l.fr, lang: 'fr', type: 'variant', s });
    if (out.length > before) src.push(wdSrc(other));
  }
  const { from: _from, ...geo } = pos;
  return {
    names: out, facts, ext: { ...(e ? ext(e) : {}), hcp: u.code, ...(osmOf.has(u.code) ? { osm: `relation/${osmOf.get(u.code)!.relation}` } : {}) }, src, ...geo,
    x: { ...(gs !== undefined ? { gs } : {}), ...(joinedBy.has(u.code) ? { join: joinedBy.get(u.code) } : {}) },
    ...(seat ? { seat } : {}),
  };
}

const unitRecs: Rec[] = [];
for (const u of units.filter((x) => x.kind === 'region')) {
  const e = entityOf.get(u.code)!;
  const parts = unitParts(u, e.en!);
  unitRecs.push({
    id: mint(keyOf(u), e.en!), kind: 'region', label: e.en!, ...parts,
    desc: unitLine.region(),
    x: { ...parts.x, region: e.q }, prov: PROV, imp: imp(e, 2),
  });
}
for (const u of units.filter((x) => x.kind === 'province' || x.kind === 'prefecture')) {
  const e = entityOf.get(u.code)!;
  const { label: original } = placeLabel(e.en!, [], true);
  const namesakes = units.filter(c => c.kind === 'commune' && provinceUnitOf(c) === u).map(c => {
    const entity = entityOf.get(c.code);
    return { ar: c.ar, label: unitLabel(entity?.en, c, entity && handLabel(entity)).label };
  });
  const label = provinceLabel(original, u.ar, namesakes);
  if (label !== original) console.log(`  unit: ${u.code} "${original}" takes the name "${label}"`);
  const region = entityOf.get(u.parent!)!;
  const parts = unitParts(u, unitName(label), label !== original);
  unitRecs.push({
    id: mint(keyOf(u), label), kind: u.kind, label, ...parts,
    desc: unitLine.province(u.kind as 'province' | 'prefecture', region.en!),
    rel: [['located_in', idOf.get(`wikidata:${region.q}`)!, { s: 0 }]],
    x: { ...parts.x, prov: e.q, region: region.q }, prov: PROV, imp: imp(e, 2),
  });
}

// Communes, arrondissements and the other places share the names of the addresses. Larger places first, so that the
// city takes the plain name and a commune of the same name takes the name with its province.
/** `named`: the address names the unit above first (an arrondissement "Médina" of Tangier is `medina-tangier`). */
type Below = { key: string; nsl: number; q: number; label: string; province: string; named?: boolean; make: (id: string) => Rec };
const below: Below[] = [];
const labelOf = new Map(unitRecs.map((r) => [r.id, r.label]));
const provinceRecord = (u: Unit): { id: string; label: string; q: string; region: string } => {
  const p = provinceUnitOf(u);
  const e = entityOf.get(p.code)!;
  return { id: idOf.get(`wikidata:${e.q}`)!, label: placeLabel(e.en!, [], true).label, q: e.q, region: entityOf.get(p.parent!)!.q };
};
const partsOf = (code: string, kind: Unit['kind']): Unit[] => units.filter((x) => x.kind === kind && x.parent === code);
for (const u of units.filter((x) => x.kind === 'commune')) {
  const e = entityOf.get(u.code);
  const prov = provinceRecord(u);
  const cercle = unitBy.get(u.parent!)!.kind === 'cercle' ? unitBy.get(u.parent!)! : undefined;
  // The kind is the museum's word, and the census decides it. The types of the source are not asked: they call places
  // of a thousand people cities.
  const kind = communeKind(u, rural(u));
  const label = labelOfUnit(u, e);
  const desc = unitLine.commune(kind, prov.label, rural(u), cercle?.fr);
  below.push({
    key: keyOf(u), nsl: e?.nsl ?? 0, q: e ? Number(e.q.slice(1)) : Number(u.code), label, province: prov.label,
    make: (id) => {
      const { seat, ...parts } = unitParts(u, label);
      const facts = [...parts.facts!];
      if (cercle) facts.push({ k: 'cercle', v: cercle.fr, s: 0 });
      for (const c of partsOf(u.code, 'centre')) facts.push({ k: 'urban centre', v: `${c.fr}, ${count(c.population)} people`, at: String(CENSUS_YEAR), s: 0 });
      return {
        id, kind, label, ...parts, facts, desc, rel: [['located_in', prov.id, { s: 0 }], ...(seat ? [seat] : [])],
        x: { ...parts.x, prov: prov.q, region: prov.region, commune: rural(u) ? 'rural' : 'urban' }, prov: PROV, imp: imp(e, 3),
      };
    },
  });
  labelOf.set(keyOf(u), kind === 'commune' ? `the commune of ${label}` : label);
}
for (const u of units.filter((x) => x.kind === 'arrondissement')) {
  const e = entityOf.get(u.code);
  const prov = provinceRecord(u);
  const group = unitBy.get(u.parent!)!.kind === 'prefecture-of-arrondissements' ? unitBy.get(u.parent!)! : undefined;
  const city = group ? unitBy.get(group.parent!)! : unitBy.get(u.parent!)!;
  const label = labelOfUnit(u, e);
  below.push({
    key: keyOf(u), nsl: e?.nsl ?? 0, q: e ? Number(e.q.slice(1)) : Number(u.code), label, province: labelOf.get(keyOf(city))!,
    // The name of an arrondissement is often the name of a quarter, of a gate or of a person. Its address says which city it is of, unless its name does.
    named: !fold(label).includes(fold(labelOf.get(keyOf(city))!)) && !fold(label).includes(fold(city.fr)),
    make: (id) => {
      const parts = unitParts(u, label);
      const facts = [...parts.facts!];
      if (group) facts.push({ k: 'prefecture of arrondissements', v: group.fr, s: 0 });
      return {
        id, kind: 'arrondissement', label, ...parts, facts, desc: unitLine.arrondissement(labelOf.get(keyOf(city))!),
        rel: [['located_in', idOf.get(keyOf(city))!, { s: 0 }]],
        x: { ...parts.x, prov: prov.q, region: prov.region }, prov: PROV, imp: imp(e, 3),
      };
    },
  });
  labelOf.set(keyOf(u), label);
}
// Two entities with one name in one province, among the places that only Wikidata describes: both keep their records.
// An Arabic name that two of them share in one province is shown on neither, because one of the two labels is wrong. An
// Arabic name of a unit with another label is the name of the unit, and is not shown on the place.
const unitNames = units.filter((u) => u.kind === 'commune' || u.kind === 'arrondissement').map((u) => ({ label: labelOf.get(keyOf(u))!.replace(/^the commune of /, ''), ar: u.ar }));
const keptArabic = new Map(fixesFile().arabic.map((r) => [r[0]!, r]));
const arabicStays = (c: Chosen): boolean => {
  const hand = keptArabic.get(c.e.q);
  if (hand) {
    if (hand[1] !== c.e.en || hand[2] !== c.e.ar) throw new Error(`schema/record-fixes.json (arabic) calls ${c.e.q} "${hand[1]}" ${hand[2]}; the stored Wikidata calls it "${c.e.en}" ${c.e.ar}`);
    return true;
  }
  if (!c.e.ar || arOf.get(`${c.prov}|${c.e.ar}`)!.length > 1) return false;
  const other = arabicOfAnother(c.e.ar, c.label, unitNames);
  if (other) { bump('an Arabic name of a place that is no unit is the name of a unit with another label: not shown'); console.log(`  Arabic, not shown: ${c.e.q} ${c.label}: ${c.e.ar} is the name of ${other.label}`); }
  return !other;
};
/** The unit that holds a place, when the source states a commune: its province, when the commune lies far from the place. */
const holderOf = (c: Chosen): string => {
  // A region is no answer: the province that the place reaches says more.
  const q = c.parents.find((x) => !regionIds.has(x) && idOf.has(`wikidata:${x}`));
  if (!q) return idOf.get(`wikidata:${c.prov}`)!;
  const u = unitBy.get(unitOfEntity.get(q) ?? ''), point = pointsOf(c.e)[0], there = u && positionOf.get(u.code)!.geo;
  if (u?.kind === 'commune' && point && there && km(point, there) > HOLDER_NEAR_KM && !farFrom.has(c.e.q)) {
    bump(`a place that is no unit lies more than ${HOLDER_NEAR_KM} km from the commune that is stated to hold it: the province holds it`);
    console.log(`  held by the province: ${c.e.q} ${c.label}: ${Math.round(km(point, there))} km from ${u.fr}`);
    return idOf.get(keyOf(provinceUnitOf(u)))!;
  }
  return idOf.get(`wikidata:${q}`)!;
};
const arOf = new Map<string, Chosen[]>();
for (const c of chosen) if (c.e.ar) { const k = `${c.prov}|${c.e.ar}`; arOf.set(k, [...(arOf.get(k) ?? []), c]); }
const KINDS = (JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')) as { kinds: { place: Record<string, [string, string]> } }).kinds.place;
for (const c of chosen) {
  const key = `wikidata:${c.e.q}`;
  below.push({
    key, nsl: c.e.nsl, q: Number(c.e.q.slice(1)), label: c.label, province: places.get(c.prov)!.e.en!,
    make: (id) => {
      // The place that holds this one: the nearest parent with a record, else the province.
      const up = holderOf(c);
      const rel: Rel[] = [['located_in', up, { s: 0 }]];
      const { from, ...geo } = position(c.e);
      return {
        id, kind: c.kind, label: c.label, names: names(c.e, c.label, arabicStays(c)),
        desc: unitLine.lower(KINDS[c.kind]![0], farFrom.has(c.e.q) ? undefined : labelOf.get(up)!, geo.flags?.includes(TERRITORY_FLAG) ? labelOf.get(idOf.get(`wikidata:${c.prov}`)!) : undefined),
        ...geo, rel, facts: c.kind === 'ancient-city' || c.kind === 'archaeological-site' ? [] : population(c.e), ext: ext(c.e),
        x: { prov: c.prov, region: regionOf(places.get(c.prov)!), ...(from ? { gs: 1 } : {}) },
        src: [wdSrc(c.e), ...(from ? [from] : [])], prov: PROV, imp: imp(c.e, 3),
      };
    },
  });
  labelOf.set(key, c.label);
}
below.sort((a, b) => b.nsl - a.nsl || a.q - b.q);
for (const b of below) mint(b.key, b.label, b.province, b.named);
// What lies in a place that is a unit lies in the unit.
for (const [code, list] of joinedTo) for (const e of list) idOf.set(`wikidata:${e.q}`, idOf.get(keyOf(unitBy.get(code)!))!);
// A label is found by the id of its record too: the line of a quarter names the place that holds it.
for (const [key, id] of idOf) if (labelOf.has(key)) labelOf.set(id, labelOf.get(key)!);
const otherRecs: Rec[] = [];
for (const b of below) (b.key.startsWith('hcp:') || unitOfEntity.has(b.key.slice('wikidata:'.length)) ? unitRecs : otherRecs).push(b.make(idOf.get(b.key)!));

// 6. The douars. Every line of the census is a row of its commune. The ids are given last, so that a douar takes no
// address from a place that is a unit or a quarter.
const communes = new Map(units.filter((u) => u.kind === 'commune').map((u) => [u.code, u]));
for (const d of douars) if (!communes.has(d.commune)) throw new Error(`the douar ${d.code} of the census names the commune ${d.commune}, which the list of the units does not have`);
const communeOfEntity = new Map([...communes.keys()].flatMap((code) => { const e = entityOf.get(code); return e ? [[e.q, code] as [string, string]] : []; }));
const { joined: douarOf, report: douarReport } = joinDouars(douars, douarEntities, parents, communeOfEntity, (q) => { const f = fractions.get(q); return f && namesOf(f).arabic; });
for (const [why, n] of Object.entries(douarReport)) left[why] = n;
const douarRecs: Rec[] = [];
/** The record of a line of the census: its own, or one that its entity has already. */
const douarLabel = new Map<string, { id: string; label: string }>();
/** Pairs of a label and a name of the census that a reader judged: [Wikidata id, label, name of the census, same]. */
const judged = new Map((JSON.parse(readFileSync(join(ROOT, 'schema', 'douar-names.json'), 'utf8')) as { pairs: [string, string, string, boolean][] }).pairs.map((p) => [p[0], p]));
{
  type Own = { code: string; e: WdEntity; label: string; geo: Point };
  const own: Own[] = [];
  for (const [code, { row, e }] of douarOf) {
    const u = communes.get(row.commune)!, has = idOf.get(`wikidata:${e.q}`);
    if (has) { bump('a douar of the census whose entity has a record of another kind'); if (labelOf.has(has)) douarLabel.set(code, { id: has, label: labelOf.get(has)! }); continue; }
    const seat = positionOf.get(u.code)!.geo, points = pointsOf(e);
    const geo = seat ? [...points].sort((a, b) => km(a, seat) - km(b, seat))[0] : points[0];
    if (!geo) { bump('a douar with an entity and no position: a row'); continue; }
    if (!e.en || !/\p{Script=Latin}/u.test(e.en)) { bump('a douar with a position and no English label: a row'); continue; }
    if (seat && km(geo, seat) > HOLDER_NEAR_KM) {
      bump(`a douar whose point lies more than ${HOLDER_NEAR_KM} km from the seat of its commune: a row`);
      console.log(`  douar, far: ${e.q} ${e.en} (${row.ar}): ${Math.round(km(geo, seat))} km from ${u.fr}`);
      continue;
    }
    const hand = judged.get(e.q);
    judged.delete(e.q);
    if (hand && (hand[1] !== (handLabel(e) ?? e.en) || hand[2] !== row.ar)) throw new Error(`schema/douar-names.json judges ${e.q} as "${hand[1]}" and ${hand[2]}; today it is "${handLabel(e) ?? e.en}" and ${row.ar}`);
    if (!(hand ? hand[3] : douarLabelAgrees(handLabel(e) ?? e.en, row.ar))) {
      bump('a douar whose English label is another name than that of the census: a row');
      console.log(`  douar, another name: ${e.q} ${e.en} (${row.ar}, ${u.fr})`);
      continue;
    }
    own.push({ code, e, label: cleanLabel(e, entityOf.get(provinceUnitOf(u).code)!.q), geo });
  }
  if (judged.size) throw new Error(`schema/douar-names.json judges ${[...judged.keys()].join(', ')}, and no douar asks: take the rows out`);
  own.sort((a, b) => b.e.nsl - a.e.nsl || Number(a.e.q.slice(1)) - Number(b.e.q.slice(1)));
  for (const { code, e, label, geo } of own) {
    const row = douarOf.get(code)!.row, u = communes.get(row.commune)!, prov = provinceRecord(u);
    const commune = idOf.get(keyOf(u))!, holder = labelOf.get(commune)!;
    const kind = places.get(e.q)?.kind === 'village' ? 'village' : 'douar';
    // A douar often has the name of its commune: then the province tells it apart.
    const near = holder.replace(/^the commune of /, '');
    const id = mint(`wikidata:${e.q}`, label, near === label ? labelOf.get(idOf.get(keyOf(provinceUnitOf(u)))!)! : near);
    douarLabel.set(code, { id, label });
    douarRecs.push({
      id, kind, label,
      names: [{ t: row.ar, lang: 'ar', s: 0 }, ...tifinagh(e, [row.ar, e.l?.fr, label], 1)],
      desc: unitLine.lower(kind, holder), ...at(geo), rel: [['located_in', commune, { s: 0 }]],
      facts: [{ k: 'population', v: row.population, at: String(CENSUS_YEAR), s: 0 }, { k: 'households', v: row.households, at: String(CENSUS_YEAR), s: 0 }],
      ext: { ...ext(e), hcp: code }, x: { gs: 1, prov: prov.q, region: prov.region },
      src: [{ id: CENSUS_SOURCE, loc: `geographic code ${code}`, url: CENSUS_URL.douars, at: HARVESTED }, wdSrc(e)], prov: PROV, imp: imp(e, 3),
    });
  }
}

// One Tifinagh form on two places with other Arabic names is wrong on one of them at least.
const isTifinagh = (n: Name): boolean => /[\u2d30-\u2d7f]/u.test(n.t);
{
  const all = new Map([...unitRecs, ...otherRecs, ...douarRecs].map((r) => [r.id, r]));
  // The Arabic name of the source, also where the record does not show it (it is the name of a unit with another label).
  const arabicOf = (r: Rec): string | undefined => r.names!.find((x) => x.lang === 'ar')?.t ?? places.get(r.ext?.wikidata ?? '')?.e.ar;
  const spelled = [...all.values()].flatMap((r) => (r.names ?? []).filter(isTifinagh).map((n) => ({ id: r.id, tifinagh: n.t, ar: arabicOf(r), label: r.label })));
  for (const id of giveUpTifinagh(spelled)) {
    const r = all.get(id)!;
    console.log(`  Tifinagh, not shown: ${id}: ${r.names!.find(isTifinagh)!.t} is the name of another place too`);
    bump('Tifinagh name not shown: it is the name of another place');
    r.names = r.names!.filter((n) => !isTifinagh(n));
  }
  for (const r of all.values()) {
    const n = r.names?.find(isTifinagh);
    if (!n) continue;
    const e = places.get(r.ext!.wikidata!)!.e;
    bump(`Tifinagh name shown, from: ${tifinaghForms(e).find((f) => f.t === n.t)!.from === 'label' ? 'the label' : 'a statement (P1705, P1448)'} in ${n.lang}`);
  }
}

// A unit whose point lies north of the parallel of the standing note, with a place south of it: the unit takes the flag.
for (const id of flagHolders([...unitRecs, ...otherRecs, ...douarRecs])) { bump('a unit that holds a place with the flag of the standing note took the flag'); console.log(`  the standing note: ${id} holds a place south of the parallel`); }

// An old spelling that the title of a holder brings ("Tangiers"), with that title as its source (schema/ties.json, `spelled`).
for (const w of tiesFile().objects.spelled ?? []) {
  const r = [...unitRecs, ...otherRecs].find((x) => x.id === w.place);
  if (!r) throw new Error(`schema/ties.json (spelled): there is no place ${w.place} for "${w.word}"`);
  if (r.names?.some((n) => n.t === w.word) || r.label === w.word) throw new Error(`schema/ties.json (spelled): ${w.place} has the name "${w.word}" already`);
  r.names = [...(r.names ?? []), { t: w.word, lang: 'en', type: 'variant', s: r.src.length }];
  r.src.push({ ...w.src, at: '2026-12' });
}

// The care notice of a place whose account tells of painful history (schema/record-fixes.json, `care`).
{
  const rows = new Map((fixesFile().care ?? []).map((r) => [r[0]!, r]));
  for (const list of [unitRecs, otherRecs, douarRecs]) list.forEach((r, i) => { list[i] = withCare(r, rows.get(r.ext?.wikidata ?? '')); });
}

const written = new Set([...unitRecs, ...otherRecs, ...douarRecs].map((r) => r.id));
const lost = registry.lost(written);
if (lost.length) throw new Error(`These ids of the run before are gone, and no record has them as an alias: ${lost.join(', ')}`);
const nUnits = writeShards('place', UNITS, unitRecs);
const nOther = writeShards('place', SOURCE, otherRecs);
const nDouars = writeShards('place', DOUARS, douarRecs);
// The rows of the douars, one file for each commune that has some. The folder is this tool's own: a file of a commune that has none goes.
{
  const dir = join(ROOT, 'derived', 'villages');
  mkdirSync(dir, { recursive: true });
  const rows = new Map<string, typeof douars>();
  for (const d of douars) rows.set(d.commune, [...(rows.get(d.commune) ?? []), d]);
  const files = new Set<string>();
  for (const [code, list] of rows) {
    const commune = idOf.get(keyOf(communes.get(code)!))!, name = `${commune.slice('place/'.length)}.json`;
    files.add(name);
    const src: Src[] = [{ id: CENSUS_SOURCE, loc: `the douars of the commune ${code}`, url: CENSUS_URL.douars, at: HARVESTED }];
    writeFileSync(join(dir, name), `${JSON.stringify({ v: 1, commune, src, rows: villageRowsOf(list, CENSUS_YEAR, (c) => douarLabel.get(c)) })}\n`);
  }
  for (const f of readdirSync(dir)) if (f.endsWith('.json') && !files.has(f)) rmSync(join(dir, f));
  console.log(`douars of the census: ${douars.length} rows in ${files.size} communes, ${nDouars} with a record`);
}
const all = [...unitRecs, ...otherRecs, ...douarRecs];
const kinds = (k: string) => all.filter((r) => r.kind === k).length;
const main = ['region', 'province', 'prefecture', 'city', 'town', 'commune', 'arrondissement'];
console.log(`places written ${nUnits + nOther + nDouars} (${nUnits} units of the census, ${nOther} other places, ${nDouars} douars): ${main.map((k) => `${k} ${kinds(k)}`).join(', ')}, other ${all.length - main.reduce((a, k) => a + kinds(k), 0)}`);
console.log(`units of the census without a position: ${unitRecs.filter((r) => !r.geo).length}; without an entity of the stored Wikidata: ${unitRecs.filter((r) => !r.ext?.wikidata).length}`);
console.log(`lands read below the commune: ${wanted.size === lands.length ? 'all' : [...wanted].join(', ')}`);
for (const [why, k] of Object.entries(left).sort((a, b) => b[1] - a[1])) console.log(`  ${k.toLocaleString('en-US').padStart(7)}  ${why}`);
