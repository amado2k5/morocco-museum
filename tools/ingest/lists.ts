// The official lists of protected sites and of museums (data.gov.ma, under a licence adapted from the ODbL; work order 05).
//
//   python3 -I tools/ingest/lists_export.py     first, on the Mac: opens the files of the ministry
//   node tools/ingest/lists.ts                  writes the four outputs below
//   node tools/ingest/lists.ts --list           also prints every row with what became of it
//
// A row joins a record by its Arabic name inside its province, or by a hand-read row of schema/listed-sites.json. Then:
// - derived/protection.json holds what the lists say of the records. The loader of the site lays it over them (site/lib/store.ts). It is a
//   layer of its own, because the tools before this one write the records anew, and because its licence is the ODbL.
// - data/monument/lists-NN.jsonl and data/place/lists-NN.jsonl hold the joined monuments that no other tool has, from the file of French names (CC0).
// - derived/protected/<province>.json holds the rows that join nothing, and `sites` of schema/gaps.json the reason of each.
// - data/holder/lists-NN.jsonl holds the museums of the ministry's list.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { flaggedByPoint, framed, TERRITORY_FLAG } from './lib/frame.ts';
import { gapsFile, gapsText } from './lib/gaps.ts';
import { distanceKm } from './lib/geo.ts';
import { writeImports } from './lib/imports.ts';
import { allRecords, readJsonl, writeShards } from './lib/jsonl.ts';
import { liveLines } from './lib/manifest.ts';
import { RAW, ROOT, WORK } from './lib/paths.ts';
import { foldArabic, inNamesFile, listedSitesProblems, protectionsOf, rowKey, SiteIndex, townOfList, type ListedSites, type NameLine, type OfficialList, type ProtectionRow } from './lib/protected-sites.ts';
import { Registry } from './lib/registry.ts';
import type { Rec, Src } from './lib/types.ts';
import { slugify } from './lib/slug.ts';
import { HARVESTED } from './lib/wd.ts';
import { lineOfMonument } from './lib/wd-slice.ts';

const BY = 'ingest/lists';
const PROV = { by: BY, v: 1 };
const SITES = 'source/protected-sites-morocco', MUSEUMS = 'source/museums-morocco-list';
const FOLDER = 'modern/data/data-gov-ma/', NAMES = 'modern/data/monument-names-fr.jsonl';
const LIST = process.argv.includes('--list');
const json = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const KINDS = json<{ kinds: Record<string, Record<string, [string, string]>> }>(join(ROOT, 'schema', 'kinds.json')).kinds;

const hand = json<ListedSites>(join(ROOT, 'schema', 'listed-sites.json'));
const wrong = listedSitesProblems(hand);
if (wrong.length) throw new Error(`schema/listed-sites.json:\n  ${wrong.join('\n  ')}`);
const { lists } = json<{ lists: OfficialList[] }>(join(WORK, 'lists', 'protected-sites.json'));
const manifest = liveLines([FOLDER, NAMES]);
const lineOf = new Map([...manifest.values()].map((l) => [l.local_path, l]));
const names = [...readJsonl<NameLine>(join(RAW, NAMES))];
const nameOf = new Map(names.map((n) => [n.qid, n]));

// 1. The records of today, and the province that holds each.
const recs = [...allRecords(['place', 'monument'])].filter((r) => r.prov.by !== BY);
const byId = new Map(recs.map((r) => [r.id, r]));
const byQ = new Map(recs.flatMap((r) => (r.ext?.wikidata ? [[r.ext.wikidata, r] as const] : [])));
const above = (r: Rec): string | undefined => (r.rel ?? []).find((x) => x[0] === 'located_in')?.[1];
const provinceKind = new Set(['province', 'prefecture']);
function provinceOf(id: string | undefined): string | undefined {
  for (let n = 0; id && n < 9; n++) { const r = byId.get(id); if (!r) return undefined; if (provinceKind.has(r.kind)) return id; id = above(r); }
  return undefined;
}
for (const [word, id] of Object.entries(hand.provinces)) if (!provinceKind.has(byId.get(id)?.kind ?? '')) throw new Error(`schema/listed-sites.json: "${word}" leads to ${id}, which is no province`);
// A unit of the administration and a douar are no sites: a row with the name of a commune means the site in it.
const NO_SITE = new Set(['country', 'region', 'province', 'prefecture', 'cercle', 'caidat', 'commune', 'arrondissement', 'city', 'town', 'village', 'douar', 'hamlet', 'quarter', 'settlement']);
const arabic = (r: Rec): string[] => (r.names ?? []).filter((n) => n.lang === 'ar').map((n) => n.t);
const index = new SiteIndex(recs.filter((r) => !NO_SITE.has(r.kind)).map((r) => ({ id: r.id, province: provinceOf(r.id), names: arabic(r) })));
const towns = new Map<string, Rec>();
for (const r of recs) if (['city', 'town', 'commune'].includes(r.kind)) for (const n of [r.label, ...(r.names ?? []).filter((x) => x.lang === 'fr').map((x) => x.t)]) if (!towns.has(n) || r.kind === 'city') towns.set(n, r);
const TOWN: Record<string, string> = { 'Fès': 'Fez', 'Tanger': 'Tangier', 'Meknès': 'Meknes' };
const provinceOfTown = (t: string): string | undefined => provinceOf((towns.get(t) ?? towns.get(TOWN[t] ?? ''))?.id);

// 2. The rows, one by one.
const registry = Registry.load((r) => r.prov.by === BY, { remember: true });
const joins = new Map(hand.joins.map((j) => [rowKey(j.province, j.site), j]));
const used = new Set<string>();
const made = new Map<string, Rec>();
const layer: ProtectionRow[] = [];
const pages = new Map<string, { ar: string; kind: 'classified' | 'listed'; act: string; date: string; s?: number }[]>();
const pageSrc = new Map<string, Src[]>();
const gaps: string[][] = [];
const count: Record<string, number> = {}, byList: Record<string, Record<string, number>> = {};
const srcOfList = (file: string): Src => {
  const line = lineOf.get(FOLDER + file);
  if (!line) throw new Error(`${file} has no line in the manifests`);
  return { id: SITES, loc: file, url: line.source_url!, at: HARVESTED };
};
const layerSrc = lists.map((l) => srcOfList(l.file));
const capital = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

type Near = { r: Rec; km: number };
const nearest = (geo: [number, number], list: Rec[]): Near | undefined => list.reduce<Near | undefined>((best, r) => { const km = distanceKm(geo, r.geo as [number, number]); return !best || km < best.km ? { r, km } : best; }, undefined);
const communes = recs.filter((r) => r.kind === 'commune' && r.geo), townsWithPoint = recs.filter((r) => (r.kind === 'city' || r.kind === 'town') && r.geo);

/** The record of a monument that no other tool has: its names and its point are Wikidata's, by the file of French names. */
function make(q: string, cls: 'monument' | 'place', kind: string, province: string, inside?: string, from?: string): Rec {
  const n = nameOf.get(q) ?? (from ? nameOf.get(from) : undefined);
  if (!n?.label_en) throw new Error(`${q}: no record has it, and the file of French names has no English label`);
  const known = made.get(q);
  if (known) return known;
  const at = framed(typeof n.lat === 'number' && typeof n.lon === 'number' ? [n.lat, n.lon] : undefined);
  const geo = 'why' in at ? undefined : at.geo;
  // A second witness for the province: the commune whose point is the nearest one.
  const witness = geo && nearest(geo, communes);
  if (witness && !inside && provinceOf(witness.r.id) !== province) console.log(`  the point of ${q} ${n.label_en} is nearest to ${witness.r.id} in ${provinceOf(witness.r.id)}, and the list has it in ${province}`);
  // The town that the point lies in the middle of, or the province.
  // A city before a town: the communes of the royal quarters (Al Machouar) are towns to the administration, and lie inside a city.
  const inProvince = townsWithPoint.filter((r) => provinceOf(r.id) === province);
  const city = geo && nearest(geo, inProvince.filter((r) => r.kind === 'city')), near = geo && nearest(geo, inProvince);
  const up = inside ? byId.get(inside) : city && city.km <= 5 ? city.r : near && near.km <= 3 ? near.r : byId.get(province)!;
  if (!up) throw new Error(`schema/listed-sites.json: there is no record ${inside}`);
  const word = KINDS[cls]?.[kind]?.[0];
  if (!word) throw new Error(`${q}: "${kind}" is no kind of the class ${cls}`);
  const keys = [`wikidata:${q}`];
  if (from) keys.push(`wikidata:${from}`);
  const id = registry.mint(cls, [n.label_en, `${n.label_en} ${up.label}`].map((x) => slugify(x)), keys);
  const rec: Rec = {
    id, kind, label: n.label_en,
    names: [...(n.label_ar ? [{ t: n.label_ar, lang: 'ar', s: 0 }] : []), ...(n.label_fr && n.label_fr !== n.label_en ? [{ t: n.label_fr, lang: 'fr', s: 0 }] : [])],
    desc: lineOfMonument(kind, word, up.label, undefined), ...(geo ? { geo, geop: 'approx' } : {}),
    rel: [['located_in', up.id, { s: 0 }]], ext: { wikidata: q },
    src: [{ id: 'source/wikidata', loc: q, url: `https://www.wikidata.org/wiki/${q}`, at: HARVESTED }], prov: PROV, imp: 3, ...(geo && flaggedByPoint(geo) ? { flags: [TERRITORY_FLAG] } : {}),
  } as Rec;
  made.set(q, rec);
  return rec;
}

lists.forEach((list, s) => {
  for (const row of list.rows) {
    const bump = (what: string): void => { count[what] = (count[what] ?? 0) + 1; (byList[list.file] ??= {})[what] = (byList[list.file]![what] ?? 0) + 1; };
    const province = hand.provinces[row.province];
    if (!province) throw new Error(`"${row.province}" is no province of schema/listed-sites.json (${row.site})`);
    const said = protectionsOf(row);
    if ('why' in said) {
      bump(said.why === 'open' ? 'open procedure' : said.why);
      gaps.push([province, row.site, said.why === 'open' ? 'The list says that a procedure is open: the site is not yet protected.' : 'The list gives no act or no date that can be read.']);
      if (LIST) console.log(`${said.why}\t${row.province}\t${row.site}`);
      continue;
    }
    const j = joins.get(rowKey(row.province, row.site));
    let to: Rec | undefined, how = '';
    if (j) {
      used.add(rowKey(row.province, row.site));
      const have = /^Q/.test(j.to) ? byQ.get(j.to) : byId.get(j.to);
      if (!have && !(j.cls && j.kind)) throw new Error(`schema/listed-sites.json: ${j.to} (${j.label}) is no record`);
      to = have ?? make(j.to, j.cls!, j.kind!, province, j.in, j.from);
      if (to.label !== j.label && !(to.names ?? []).some((n) => n.t === j.label)) throw new Error(`schema/listed-sites.json calls ${j.to} "${j.label}"; the record is "${to.label}"`);
      if (j.none && !j.ar) { if (arabic(to).length) throw new Error(`schema/listed-sites.json: ${j.to} (${j.label}) has the Arabic name ${arabic(to).join(', ')} now: name it in the row`); }
      else if (!arabic(to).some((n) => foldArabic(n) === foldArabic(j.ar))) throw new Error(`schema/listed-sites.json: ${j.to} (${j.label}) has no Arabic name "${j.ar}", but ${arabic(to).join(', ') || 'none'}`);
      if (have && provinceOf(to.id) !== undefined && provinceOf(to.id) !== province) console.log(`  another province: ${to.id} lies in ${provinceOf(to.id)}, and the list has it in ${province}`);
      how = have ? 'joined to a record, read by hand' : 'joined through the French names';
    } else {
      const hits = index.find(province, row.site);
      if (hits.length === 1) { to = byId.get(hits[0]!)!; how = 'joined to a record by its name'; }
      else if (hits.length > 1) console.log(`  several records for ${row.province}, ${row.site}: ${hits.join(', ')}`);
      const lines = to ? [] : inNamesFile(names, row, province, provinceOfTown);
      if (lines.length) console.log(`  the file of French names has ${row.province}, ${row.site}: ${lines.map((l) => `${l.qid} ${l.label_en}`).join(', ')}. Write a row in schema/listed-sites.json`);
    }
    if (to) {
      bump(how);
      // One act for one site: a list has some rows twice.
      for (const one of said) if (!layer.some((x) => x.id === to!.id && x.kind === one.kind && x.act === one.act && x.date === one.date)) layer.push({ id: to.id, ar: row.site, ...one, s });
      if (LIST) console.log(`${how}\t${row.province}\t${row.site}\t${to.id}\t${to.label}`);
      continue;
    }
    bump('on the page of its province');
    const src = pageSrc.get(province) ?? [];
    pageSrc.set(province, src);
    let at = src.findIndex((x) => x.loc === list.file);
    if (at < 0) at = src.push(layerSrc[s]!) - 1;
    pages.set(province, [...(pages.get(province) ?? []), ...said.map((one) => ({ ar: row.site.replace(/\u0640/g, ''), kind: one.kind, act: capital(one.act), date: one.date, ...(at ? { s: at } : {}) }))]);
    gaps.push([province, row.site, 'No name in Latin letters in a source.']);
    if (LIST) console.log(`row\t${row.province}\t${row.site}`);
  }
});
for (const key of joins.keys()) if (!used.has(key)) throw new Error(`schema/listed-sites.json: no protected row of the lists is "${key}"`);

// 3. The museums of the ministry's list become holders. A museum stands at its own address, never where its objects come from.
const { rows: museumRows } = json<{ rows: Record<string, string>[] }>(join(WORK, 'lists', 'museums.json'));
const MUSEUM_FILE = 'cartographie-des-musees-au-maroc.xlsx';
const museumUrl = lineOf.get(FOLDER + MUSEUM_FILE)?.source_url;
if (!museumUrl) throw new Error(`${MUSEUM_FILE} has no line in the manifests`);
// A museum whose own name on the list is the name of a historic building stands in it (schema/listed-sites.json, `housed`).
const housed = new Map((hand.housed ?? []).map((r) => [r[0], r]));
for (const [, id, label] of housed.values()) if (byId.get(id)?.label !== label) throw new Error(`schema/listed-sites.json (housed): ${id} is not "${label}"`);
// A row has no key of its own, so the address comes from the name and the town alone: it is the same on every run.
const holderIds = new Set<string>();
const holderId = (label: string, town: string): string => {
  const id = `holder/${slugify(`${label} ${town}`)}`;
  if (holderIds.has(id)) throw new Error(`the list has two museums ${id}`);
  holderIds.add(id);
  return id;
};
const holders: Rec[] = museumRows.slice(1).filter((r) => r.B).map((r) => {
  // The list writes "photographic" once for "photographie", and "Bathā" with a long vowel inside a French name, which would make the whole name a transliteration.
  const label = r.B!.replace(/\s+/g, ' ').replace('photographic', 'photographie').replace('Bathā', 'Batha').trim(), city = r.A!.trim();
  const town = towns.get(city) ?? towns.get(TOWN[city] ?? '');
  if (!town) throw new Error(`the museum ${label}: no town "${city}"`);
  return {
    id: holderId(label, town.label), kind: 'museum', label, names: [{ t: label, lang: 'fr', s: 0 }], desc: `Museum in ${town.label}.`,
    facts: [{ k: 'city', v: town.label, s: 0 }, ...(r.C ? [{ k: 'address', v: r.C.replace(/\s+/g, ' ').trim(), s: 0 }] : [])],
    ...(housed.has(label) ? { rel: [['housed_in', housed.get(label)![1], { s: 0 }]] } : {}),
    src: [{ id: MUSEUMS, loc: label, url: museumUrl, at: HARVESTED }], prov: PROV, imp: 3,
  } as Rec;
});

for (const name of housed.keys()) if (!holders.some((h) => h.label === name)) throw new Error(`schema/listed-sites.json (housed): the list has no museum "${name}"`);

// 4. Write.
const out = [...made.values()];
console.log(`lists: monument ${writeShards('monument', 'lists', out.filter((r) => r.id.startsWith('monument/')))}, place ${writeShards('place', 'lists', out.filter((r) => r.id.startsWith('place/')))}, holder ${writeShards('holder', 'lists', holders)}`);
const rowsText = (rows: unknown[]): string => rows.map((r) => `  ${JSON.stringify(r)}`).join(',\n');
layer.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.date < b.date ? -1 : 1));
writeFileSync(join(ROOT, 'derived', 'protection.json'), `{"v": 1, "src": [\n${rowsText(layerSrc)}\n], "rows": [\n${rowsText(layer)}\n]}\n`);
const dir = join(ROOT, 'derived', 'protected');
mkdirSync(dir, { recursive: true });
for (const f of existsSync(dir) ? readdirSync(dir) : []) if (!pages.has(`place/${f.slice(0, -5)}`)) rmSync(join(dir, f));
for (const [province, rows] of pages) writeFileSync(join(dir, `${province.slice(6)}.json`), `{"v": 1, "province": ${JSON.stringify(province)}, "src": [\n${rowsText(pageSrc.get(province)!)}\n], "rows": [\n${rowsText(rows)}\n]}\n`);
writeFileSync(join(ROOT, 'schema', 'gaps.json'), gapsText({ ...gapsFile(), sites: gaps.sort((a, b) => (a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : 0)) }));
writeImports('lists', [...manifest.values()].filter((l) => l.local_path === NAMES || /\.(?:doc|xlsx)$/.test(l.local_path)));
const total = lists.reduce((n, l) => n + l.rows.length, 0), sum = Object.values(count).reduce((a, b) => a + b, 0);
if (sum !== total) throw new Error(`the lists have ${total} rows, and ${sum} of them have an answer`);
console.log(`rows ${total}: ${Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join('; ')}`);
for (const [f, c] of Object.entries(byList)) console.log(`  ${f}: ${Object.entries(c).map(([k, n]) => `${n} ${k}`).join('; ')}`);
console.log(`provinces with rows ${pages.size}; records with an act ${new Set(layer.map((x) => x.id)).size}; museums ${holders.length}`);
