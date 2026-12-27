// The roads (work order 14): the Roman roads of Tingitana from Itiner-e, the medieval routes of al-Thurayya as lines on the pages of the
// places, and the roads that a reader took from books (schema/routes.json).
//
//   node tools/ingest/roads.ts --list     prints every row, every joined place and everything left out, and writes nothing
//   node tools/ingest/roads.ts            writes data/route/roads-NN.jsonl and derived/thurayya.json
//
// The rules are in lib/roads.ts. A place on a road has its edge in the record of the road (`passes`), because the records of the places
// belong to other tools, which write them anew.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { framed } from './lib/frame.ts';
import { writeImports } from './lib/imports.ts';
import { allRecords, writeShards } from './lib/jsonl.ts';
import { liveLines } from './lib/manifest.ts';
import { RAW, ROOT } from './lib/paths.ts';
import { handProblems, handRecord, isBend, joinedBy, joinTown, placesOfEnds, romanRows, sortOut, type HandRoute, type Segment, type Town, type Way } from './lib/roads.ts';
import type { Rec, Src } from './lib/types.ts';
import { HARVESTED } from './lib/wd.ts';

const PROV = { by: 'ingest/roads', v: 1 };
const LIST = process.argv.includes('--list');
const ITINER = 'datasets/itiner-e/route-segments-morocco.geojson', THURAYYA = 'places/al-thurayya-git/master/';
const json = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const manifest = liveLines([ITINER, `${THURAYYA}routes.json`, `${THURAYYA}places.json`]);
const lineOf = (path: string) => { const l = [...manifest.values()].find((x) => x.local_path === path); if (!l) throw new Error(`${path} has no line in the manifests`); return l; };
const count = (list: string[]): string => [...list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].map(([k, n]) => `${n} ${k}`).join(', ');

const records = [...allRecords(['place', 'monument'])];
const byId = new Map(records.map((r) => [r.id, r]));
const byPleiades = new Map(records.flatMap((r) => [r.ext?.pleiades ?? []].flat().map((p) => [String(p), r.id] as const)));

// 1. The Roman route.
const segments = json<{ features: Segment[] }>(join(RAW, ITINER)).features;
const { used, out } = sortOut(segments);
const { joined, other } = placesOfEnds(used);
const recordOf = (end: string): string | undefined => { const p = joined.get(end); return p && byPleiades.get(p.pleiades); };
const rows = romanRows(used, joined, recordOf, { id: 'source/itiner-e', url: lineOf(ITINER).source_url!, at: HARVESTED });
const passes = [...new Set(rows.flatMap((r) => [r.stretch.from.id, r.stretch.to.id]).filter((x): x is string => !!x))].sort();
const roman: Rec = {
  id: 'route/roman-roads-of-tingitana', kind: 'roman-road', label: 'Roman roads of Tingitana',
  desc: 'Roman roads in northern Morocco and just east of it, stretch by stretch, as the atlas Itiner-e draws them.',
  // The chapter is this museum's own judgment: the source gives no date.
  rel: [['in_period', 'period/roman-tingitana', { s: rows.length, by: 'text' }], ...passes.map((id) => ['passes', id, { s: rows.find((r) => r.stretch.from.id === id || r.stretch.to.id === id)!.stretch.s! }] as [string, string, Record<string, unknown>])],
  stretches: rows.map((r) => r.stretch), src: [...rows.map((r) => r.src), { id: 'source/morocco-museum', loc: 'the chapter of the Roman roads', note: 'The atlas gives no date for these roads. The museum puts them in the chapter of the Roman province.' }], prov: PROV, imp: 2,
} as Rec;

// 2. The roads that a reader took from books.
const hand = json<{ rows: HandRoute[] }>(join(ROOT, 'schema', 'routes.json')).rows, wrong = handProblems(hand);
for (const r of hand) for (const s of r.stops) if (s.id && !byId.has(s.id)) wrong.push(`${r.id}: there is no record ${s.id}`);
if (wrong.length) throw new Error(`schema/routes.json:\n  ${wrong.join('\n  ')}`);
const routes = [roman, ...hand.map((r) => handRecord(r, PROV))];

// 3. The routes of al-Thurayya.
type Feature<P> = { geometry: { coordinates: P }; properties: Record<string, never> };
const towns = new Map(json<{ features: Feature<[number, number]>[] }>(join(RAW, THURAYYA, 'places.json')).features.map((f): [string, Town] => {
  const c = (f.properties as unknown as { cornuData: Record<string, string> }).cornuData, [lon, lat] = f.geometry.coordinates;
  return [c.cornu_URI!, { key: c.cornu_URI!, en: (c.toponym_search || c.toponym_translit!).split(',').map((s) => s.trim()).filter((s, i, l) => s && l.indexOf(s) === i).slice(0, 2).join(' or '), ar: `${c.toponym_arabic ?? ''}،${c.toponym_arabic_other ?? ''}`.split(/[،,]/).map((s) => s.trim()).filter(Boolean), geo: [Number(lat), Number(lon)] }];
}));
const inBox = ([lon, lat]: [number, number]): boolean => !('why' in framed([lat, lon]));
const allWays = json<{ features: Feature<[number, number][]>[] }>(join(RAW, THURAYYA, 'routes.json')).features.map((f) => {
  const p = f.properties as unknown as { sToponym: string; eToponym: string; id: string }, c = f.geometry.coordinates;
  return { from: p.sToponym, to: p.eToponym, id: p.id, ends: [c[0]!, c.at(-1)!].filter(inBox).length };
});
// Units of the administration, quarters and houses are not the medieval town: the commune of Oualili lies around Volubilis and has its name.
const TOWNS = new Set(['city', 'town', 'ancient-city', 'ancient-place', 'archaeological-site', 'village']);
const candidates = records.filter((r) => TOWNS.has(r.kind));
const near = allWays.filter((w) => w.ends > 0), keys = [...new Set(near.flatMap((w) => [w.from, w.to]))].filter((k) => !isBend(k)).sort();
const recordOfTown = new Map(keys.flatMap((k) => { const t = towns.get(k), j = t && joinTown(t, candidates); return j ? [[k, j] as const] : []; }));
const twice = [...recordOfTown].filter(([k, j]) => [...recordOfTown].some(([x, y]) => x !== k && y.id === j.id));
if (twice.length) throw new Error(`two places of al-Thurayya join one record: ${twice.map(([k, j]) => `${k} ${j.id}`).join(', ')}`);
const gazetteer: Src[] = [], medieval: { place: string; to: string; id?: string; s: number }[] = [], shown = new Set<string>();
for (const [key, j] of [...recordOfTown].sort((a, b) => (a[1].id < b[1].id ? -1 : 1))) {
  for (const w of joinedBy(key, allWays as Way[])) {
    const t = towns.get(w.to);
    if (!t) throw new Error(`al-Thurayya has a route to ${w.to} and no place of that key`);
    w.ids.forEach((x) => shown.add(x));
    const id = recordOfTown.get(w.to)?.id;
    if (id === j.id) continue;
    const loc = `${w.ids.length === 1 ? 'route' : 'routes'} ${w.ids.join(', ')}`, at = gazetteer.findIndex((s) => s.loc === loc);
    medieval.push({ place: j.id, to: t.en, ...(id ? { id } : {}), s: at >= 0 ? at : gazetteer.push({ id: 'source/al-thurayya', loc, url: lineOf(`${THURAYYA}routes.json`).source_url!, at: HARVESTED }) - 1 });
  }
}

console.log(`Itiner-e: ${segments.length} segments = ${used.length} used + ${count(out.map((x) => x.why))}`);
console.log(`rows ${rows.length}; by certainty (segments): ${count(used.map((f) => f.properties.properties.segmentCertainty))}; ends with a record: ${passes.length}`);
console.log(`al-Thurayya: ${near.length} routes with an end in the box (${near.filter((w) => w.ends === 2).length} with both); joined places ${recordOfTown.size}; routes shown ${near.filter((w) => shown.has(w.id)).length} of the ${near.length}, and ${allWays.filter((w) => !w.ends && shown.has(w.id)).length} beyond; lines on pages ${medieval.length}`);
if (LIST) {
  for (const [i, r] of rows.entries()) {
    const e = (x: { t: string; id?: string }) => `${x.t}${x.id ? ` [${x.id}]` : ''}`;
    console.log(`  ${i + 1}. ${e(r.stretch.from)} – ${e(r.stretch.to)} | ${r.stretch.km!.join(' + ')} km${r.stretch.short ? `, does not come near ${r.stretch.short.join(' and ')}` : ''} | ${r.stretch.cert} | ${r.src.loc} | ${r.src.note}`);
  }
  for (const [name, p] of joined) console.log(`  end "${name}" = ${p.name} (Pleiades ${p.pleiades}), ${p.km.toFixed(2)} km: ${byPleiades.get(p.pleiades) ?? 'no record, stays in words'}`);
  for (const p of other) console.log(`  near, under another name, not joined: ${p.name} (${byPleiades.get(p.pleiades) ?? 'no record'}), ${p.km.toFixed(2)} km from an end of ${p.at}`);
  for (const { f, why } of out) console.log(`  out: ${f.properties.properties._id} ${f.properties.properties.name}, ${f.properties.properties._lengthInKm.toFixed(1)} km: ${why}`);
  for (const k of keys) { const j = recordOfTown.get(k), t = towns.get(k)!; console.log(`  ${k} ${t.en} ${t.ar.join(', ')}: ${j ? `${j.id}, ${j.km.toFixed(1)} km` : 'no record, stays in words'}`); }
  for (const m of medieval) console.log(`  ${m.place} – ${m.to}${m.id ? ` [${m.id}]` : ''}: ${gazetteer[m.s]!.loc}`);
  for (const w of near) if (!shown.has(w.id)) console.log(`  route not shown, no end with a record: ${w.from} – ${w.to}`);
} else {
  const text = (list: unknown[]): string => list.map((r) => `  ${JSON.stringify(r)}`).join(',\n');
  console.log(`route ${writeShards('route', 'roads', routes)}`);
  writeFileSync(join(ROOT, 'derived', 'thurayya.json'), `{"v": 1, "src": [\n${text(gazetteer)}\n], "rows": [\n${text(medieval)}\n]}\n`);
  writeImports('roads', [...manifest.values()]);
}
