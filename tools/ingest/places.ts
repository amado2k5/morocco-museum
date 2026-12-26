// The places of the museum, from the stored Wikidata. First rule set: the administrative skeleton (the twelve
// regions, the provinces and the prefectures) for the whole map, and, in the lands that the call names, the communes,
// the cities and towns, the old cities and the quarters. Douars, cercles, mountains and waters come with the
// gazetteer; the report counts what waits. See docs/engineering/05-ingest.md, section 6.
//
//   node tools/ingest/places.ts --land fez-meknes-sais
//
// Reads $MUSEUM_WORK/wd/compact.jsonl (tools/ingest/wikidata-compact.ts makes it) and schema/lands.json.
// Writes data/place/wikidata-places-NN.jsonl. Needs no network.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixesFile } from './lib/fixes.ts';
import { framed, TERRITORY_NORTH } from './lib/frame.ts';
import { writeShards } from './lib/jsonl.ts';
import { ROOT } from './lib/paths.ts';
import { placeLabel, unitName } from './lib/place-label.ts';
import { Registry } from './lib/registry.ts';
import { slugify } from './lib/slug.ts';
import { isIrcam } from './lib/tifinagh.ts';
import type { Fact, Name, Rec, Rel } from './lib/types.ts';
import { best, classify, HARVESTED, ids, quals, val, wdEntities, type WdEntity, type WdTime } from './lib/wd.ts';

const PROV = { by: 'ingest/places', v: 1 };
const SOURCE = 'wikidata-places';
// The types of the units. Each id is in schema/wikidata-types.json with the label that was read back.
const REGION = 'Q845643', PROVINCE = 'Q15629582', PREFECTURE = 'Q15623950';
const COMMUNE = new Set(['Q2989400', 'Q3327862', 'Q17318027']);
const URBAN = 'Q3327862', RURAL = 'Q17318027';
const CITY = new Set(['Q515', 'Q1549591']);
const TOWN = new Set(['Q3957', 'Q7930989']);
/** The kinds that this rule set keeps below a province. */
const KEPT = new Set(['commune', 'city', 'town', 'ancient-city', 'quarter', 'settlement', 'former-settlement', 'oasis', 'medina', 'mellah', 'kasbah']);
/** A place whose name says what it is. The types of the source say only "settlement" or "neighborhood" of such a place. */
const NAMED_KIND: [RegExp, string][] = [[/^Medina of /, 'medina'], [/^Mellah of /, 'mellah'], [/^Kasbah of /, 'kasbah']];

type LandRow = { id: string; provinces: { wikidata: string; label: string }[] };
const lands = (JSON.parse(readFileSync(join(ROOT, 'schema', 'lands.json'), 'utf8')) as { lands: LandRow[] }).lands;
const wanted = new Set<string>();
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--land' && process.argv[i + 1]) wanted.add(`land/${process.argv[++i]}`);
  else throw new Error(`Unknown argument ${process.argv[i]}. Use: --land <slug> (once for each land).`);
}
for (const id of wanted) if (!lands.some((l) => l.id === id)) throw new Error(`schema/lands.json has no land ${id}`);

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
for (const e of wdEntities()) {
  const up = parentsOf(e);
  if (up.length) parents.set(e.q, up);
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

/** The province of a place: the first unit on the way up through its parents of today. */
function provinceOf(q: string, depth = 0, seen = new Set<string>()): string | undefined {
  if (landOf.has(q)) return q;
  if (depth > 6 || seen.has(q)) return undefined;
  seen.add(q);
  for (const p of parents.get(q) ?? []) {
    const found = provinceOf(p, depth + 1, seen);
    if (found) return found;
  }
  return undefined;
}
function regionOf(p: Place): string {
  const found = p.parents.filter((x) => regionIds.has(x));
  if (found.length !== 1) throw new Error(`${p.e.q} (${p.e.en}) has ${found.length} regions of today among its parents`);
  return found[0]!;
}

// 2. Choose the places below the provinces, in the lands that the call names.
const left: Record<string, number> = {};
const bump = (why: string) => { left[why] = (left[why] ?? 0) + 1; };
type Chosen = Place & { prov: string; label: string; unit?: 'rural' | 'urban' | 'commune' };
const chosen: Chosen[] = [];
const fixedLabels = new Map(fixesFile().labels.map((r) => [r[0]!, r]));
for (const p of places.values()) {
  if (regionIds.has(p.e.q) || landOf.has(p.e.q)) continue;
  const prov = provinceOf(p.e.q);
  if (!prov) { bump('no province among the parents'); continue; }
  if (!wanted.has(landOf.get(prov)!)) { bump('in a land that this run does not read'); continue; }
  const types = ids(p.e, 'P31');
  const commune = types.some((t) => COMMUNE.has(t));
  const named = NAMED_KIND.find(([re]) => re.test(p.e.en ?? ''))?.[1];
  const kind = commune ? (types.some((t) => CITY.has(t)) ? 'city' : types.includes(URBAN) || types.some((t) => TOWN.has(t)) ? 'town' : 'commune')
    : named && (p.kind === 'settlement' || p.kind === 'quarter') ? named : p.kind;
  if (!KEPT.has(kind)) { bump(`kind ${kind}: waits for the gazetteer`); continue; }
  if (!p.e.en || !/\p{Script=Latin}/u.test(p.e.en)) { bump(`${kind} with no English name`); continue; }
  const fix = fixedLabels.get(p.e.q);
  if (fix && fix[1] !== p.e.en) throw new Error(`schema/record-fixes.json (labels) calls ${p.e.q} "${fix[1]}"; the stored Wikidata calls it "${p.e.en}"`);
  const units = [places.get(prov)!.e.en!, places.get(regionOf(places.get(prov)!))!.e.en!];
  const cleaned = fix ? { label: fix[2]!, rule: 'by hand' } : placeLabel(p.e.en, units);
  if (cleaned.rule) bump(`label repaired (${cleaned.rule})`);
  chosen.push({ ...p, kind, prov, label: cleaned.label, ...(commune ? { unit: types.includes(RURAL) ? 'rural' : types.includes(URBAN) ? 'urban' : 'commune' } : {}) });
}
// Two entities for one commune: the same name in the same province. The one with more articles stays.
const byName = new Map<string, Chosen[]>();
for (const c of chosen) if (c.unit) { const k = `${c.prov}|${slugify(c.label)}`; byName.set(k, [...(byName.get(k) ?? []), c]); }
const dropped = new Set<string>();
for (const list of byName.values()) {
  if (list.length < 2) continue;
  list.sort((a, b) => b.e.nsl - a.e.nsl || Number(a.e.q.slice(1)) - Number(b.e.q.slice(1)));
  for (const c of list.slice(1)) { dropped.add(c.e.q); bump('a second entity of one commune'); console.log(`  one commune, two entities: ${list[0]!.e.q} "${list[0]!.e.en}" stays, ${c.e.q} "${c.e.en}" is left out`); }
}
// One Arabic name for two communes of one province: one of the two labels is wrong, and the tool cannot say which.
const arOf = new Map<string, Chosen[]>();
for (const c of chosen) if (c.unit && c.e.ar && !dropped.has(c.e.q)) { const k = `${c.prov}|${c.e.ar}`; arOf.set(k, [...(arOf.get(k) ?? []), c]); }
const arDoubt = new Set<string>();
for (const list of arOf.values()) if (list.length > 1) for (const c of list) { arDoubt.add(c.e.q); bump('Arabic name shared by two communes: not shown'); }

// 3. Make the records.
const registry = Registry.load((rec) => rec.prov.by === PROV.by, { remember: true });
const idOf = new Map<string, string>();
const mint = (q: string, label: string, province?: string): string => {
  const id = registry.mint('place', [slugify(label), ...(province ? [slugify(`${label} ${unitName(province)}`)] : [])], [`wikidata:${q}`]);
  idOf.set(q, id);
  return id;
};
const year = (t: unknown): string | undefined => (t && typeof t === 'object' && 't' in t ? String(Number((t as WdTime).t.slice(0, 5))) : undefined);

function names(e: WdEntity, label: string, withArabic: boolean): Name[] {
  const out: Name[] = [];
  if (e.ar && withArabic) out.push({ t: e.ar, lang: 'ar', s: 0 });
  // Tifinagh: the label of the language zgh, else the official name in that language. Only the letters of the
  // IRCAM alphabet are shown, because the Latin form beside them is computed letter by letter.
  const official = [...(e.c.P1705 ?? []), ...(e.c.P1448 ?? [])].map((x) => val<{ mt?: string; l?: string }>(x)).find((x) => x?.l === 'zgh')?.mt;
  const zgh = [e.l?.zgh, official].find((x) => x && /[\u2d30-\u2d7f]/u.test(x));
  if (zgh && isIrcam(zgh)) out.push({ t: zgh, lang: 'zgh', s: 0 });
  else if (zgh) bump('Tifinagh name with other signs: not shown');
  if (e.l?.fr && slugify(e.l.fr) !== slugify(label) && slugify(e.l.fr) !== slugify(e.en ?? '')) out.push({ t: e.l.fr, lang: 'fr', s: 0 });
  return out;
}
function population(e: WdEntity): Fact[] {
  const item = best(e, 'P1082')[0];
  const n = val<unknown>(item);
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return [];
  const at = year(quals(item).P585);
  return [{ k: 'population', v: Math.round(n), ...(at ? { at } : {}), s: 0 }];
}
function position(e: WdEntity): Pick<Rec, 'geo' | 'geop' | 'flags'> {
  const got = framed(val<[number, number] | undefined>(best(e, 'P625')[0]));
  if ('why' in got) {
    if (got.why === 'swapped') throw new Error(`${e.q} (${e.en}): the position lies outside the frame, and inside it with the two numbers in the other order. Look at the entity.`);
    bump(got.why === 'none' ? 'no position' : 'position outside the frame of the maps: not kept');
    return {};
  }
  return { geo: got.geo, geop: 'approx', ...(got.geo[0] < TERRITORY_NORTH ? { flags: ['western-sahara'] } : {}) };
}
const imp = (e: WdEntity, least: 2 | 3): 1 | 2 | 3 => (e.nsl >= 80 ? 1 : e.nsl >= 25 ? 2 : least);
const src = (e: WdEntity) => [{ id: 'source/wikidata', loc: e.q, url: `https://www.wikidata.org/wiki/${e.q}`, at: HARVESTED }];
const ext = (e: WdEntity) => {
  const geonames = val<unknown>(best(e, 'P1566')[0]);
  return { wikidata: e.q, ...(typeof geonames === 'string' ? { geonames } : {}) };
};

const recs: Rec[] = [];
for (const p of regions) {
  const since = year(val(best(p.e, 'P571')[0]));
  recs.push({
    id: mint(p.e.q, p.e.en!), kind: 'region', label: p.e.en!, names: names(p.e, p.e.en!, true),
    desc: `Region of Morocco's administrative division${since ? `, formed in ${since}` : ''}.`,
    ...position(p.e), facts: population(p.e), ext: ext(p.e), x: { region: p.e.q }, src: src(p.e), prov: PROV, imp: imp(p.e, 2),
  });
}
for (const p of provinces) {
  const { label } = placeLabel(p.e.en!, [], true);
  const region = regionOf(p);
  recs.push({
    id: mint(p.e.q, label), kind: typed(p, PREFECTURE) ? 'prefecture' : 'province', label, names: names(p.e, label, true),
    desc: `${typed(p, PREFECTURE) ? 'Prefecture' : 'Province'} of Morocco's administrative division, in the region of ${places.get(region)!.e.en}.`,
    ...position(p.e), rel: [['located_in', idOf.get(region)!, { s: 0 }]], facts: population(p.e), ext: ext(p.e),
    x: { prov: p.e.q, region }, src: src(p.e), prov: PROV, imp: imp(p.e, 2),
  });
}
// Larger places first, so that the city takes the plain name and a commune of the same name takes the name with its province.
const below = chosen.filter((c) => !dropped.has(c.e.q)).sort((a, b) => b.e.nsl - a.e.nsl || Number(a.e.q.slice(1)) - Number(b.e.q.slice(1)));
for (const c of below) mint(c.e.q, c.label, places.get(c.prov)!.e.en!);
const KINDS = (JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')) as { kinds: { place: Record<string, [string, string]> } }).kinds.place;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// How a line names the place that holds another: a rural commune is named as one, because its name is often
// the name of a village or of an ancient town too ("in the commune of Oualili").
const labelOf = new Map(recs.map((r) => [r.id, r.label]));
for (const c of below) labelOf.set(idOf.get(c.e.q)!, c.kind === 'commune' ? `the commune of ${c.label}` : c.label);
for (const c of below) {
  // The place that holds this one: the nearest parent with a record, else the province.
  const up = c.parents.map((q) => idOf.get(q)).find(Boolean) ?? idOf.get(c.prov)!;
  const rel: Rel[] = [['located_in', up, { s: 0 }]];
  // One line from the statements: what the source types the place as, and the place that holds it.
  const word = c.kind === 'commune' ? (c.unit === 'rural' ? 'Rural commune' : 'Commune') : capital(KINDS[c.kind]![0]);
  const what = `${word} in ${labelOf.get(up)}${c.unit && c.kind !== 'commune' ? '; a commune of the administrative division' : ''}.`;
  recs.push({
    id: idOf.get(c.e.q)!, kind: c.kind, label: c.label, names: names(c.e, c.label, !arDoubt.has(c.e.q)), desc: what,
    ...position(c.e), rel, facts: c.kind === 'ancient-city' ? [] : population(c.e), ext: ext(c.e),
    x: { prov: c.prov, region: regionOf(places.get(c.prov)!), ...(c.unit ? { commune: c.unit } : {}) }, src: src(c.e), prov: PROV, imp: imp(c.e, 3),
  });
}

const written = new Set(recs.map((r) => r.id));
const lost = registry.lost(written);
if (lost.length) throw new Error(`These ids of the run before are gone, and no record has them as an alias: ${lost.join(', ')}`);
const n = writeShards('place', SOURCE, recs);
const count = (k: string) => recs.filter((r) => r.kind === k).length;
console.log(`places written ${n}: regions ${count('region')}, provinces ${count('province')}, prefectures ${count('prefecture')}, cities ${count('city')}, towns ${count('town')}, communes ${count('commune')}, other ${n - ['region', 'province', 'prefecture', 'city', 'town', 'commune'].reduce((a, k) => a + count(k), 0)}`);
console.log(`lands read below the province: ${[...wanted].join(', ') || 'none'}`);
for (const [why, k] of Object.entries(left).sort((a, b) => b[1] - a[1])) console.log(`  ${k.toLocaleString('en-US').padStart(7)}  ${why}`);
