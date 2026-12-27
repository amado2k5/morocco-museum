// Ancient places (Pleiades, CC BY 3.0) and the Latin inscriptions of Tingitana (Epigraphic Database Heidelberg, CC BY-SA 4.0).
// Work order 07.
//
//   python3 -I tools/ingest/ancient_export.py     first: takes the places in the frame out of the large file
//   node tools/ingest/ancient.ts                  writes data/place/ancient-NN.jsonl and data/object/edh-NN.jsonl
//   node tools/ingest/ancient.ts --list           also prints every place that is kept and every inscription
//
// What may not be guessed stands in schema/ancient.json. A place that the museum has already gets no second record: the tools of
// Wikidata write its Pleiades id into it (tools/ingest/lib/pleiades.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { becomes, corpusNumber, csvRows, datesOf, doubted, isRomanCity, kmWords, labelOf, leftOut, literatureOf, modernPlace, oldNames, peopleOf, roughKm, sizeOf, word, type PleiadesPlace, type TypeRow, type Words, erased, periodsOf } from './lib/ancient.ts';
import { chapterForYear } from './lib/chronology.ts';
import { fixesFile } from './lib/fixes.ts';
import { distanceKm } from './lib/geo.ts';
import { writeImports } from './lib/imports.ts';
import { allRecords, writeShards } from './lib/jsonl.ts';
import { liveLines } from './lib/manifest.ts';
import { RAW, ROOT, WORK } from './lib/paths.ts';
import { Registry } from './lib/registry.ts';
import { findBlocked } from '../safety/blocked.ts';
import { slugify } from './lib/slug.ts';
import type { Fact, Rec, Rel, Src } from './lib/types.ts';
import { best, HARVESTED, val, wdEntities, type WdEntity } from './lib/wd.ts';

const BY = 'ingest/ancient';
const PROV = { by: BY, v: 1 };
const PLEIADES = 'source/pleiades', EDH = 'source/epigraphic-database-heidelberg', WIKIDATA = 'source/wikidata';
const FOLDER = 'places/pleiades/', TABLE = 'datasets/edh/edh_data_text.csv';
const LIST = process.argv.includes('--list');
const json = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
type Hand = {
  types: Record<string, TypeRow>; joined: string[][]; joinedPeriods: string[][]; entities: string[][]; modern: string[][]; apart: string[][]; east: string[][]; held: string[][];
  /** An own fact from the words of the source: the key, the fact, the value, the words that carry it. It stands in the place of a fact that the tool reads under the same name; an empty value takes that one away. */
  notes: [string, string, string, string][];
  found: [string, string, string | null, string][]; holders: Record<string, [string, string]>;
};
const hand = json<Hand>(join(ROOT, 'schema', 'ancient.json'));
const words = json<{ inscription: Words }>(join(ROOT, 'schema', 'values.json')).inscription;
const { files, places } = json<{ files: { path: string; sha256: string }[]; places: PleiadesPlace[] }>(join(WORK, 'ancient', 'pleiades.json'));
const byPleiades = new Map(places.map((p) => [p.id, p]));

const lines = liveLines([FOLDER, TABLE]);
for (const f of files) if (lines.get(f.path)?.sha256 !== f.sha256) throw new Error(`${f.path} is not the file of the manifest: run ancient_export.py again`);
const table = lines.get(TABLE);
if (!table) throw new Error(`the manifest has no live line for ${TABLE}`);

const recs = [...allRecords()].filter((r) => r.prov.by !== BY);
const byId = new Map(recs.map((r) => [r.id, r]));
const byQ = new Map(recs.flatMap((r) => (r.ext?.wikidata ? [[r.ext.wikidata, r] as const] : [])));
const seats = recs.filter((r) => r.id.startsWith('place/') && r.x?.commune && r.geo);
const registry = Registry.load((r) => r.prov.by === BY, { remember: true });
const stop = (what: string): never => { throw new Error(what); };

// 1. The entities of Wikidata that carry an id of Pleiades. Each of them in the frame is joined, taken, or refused with a reason.
const noted = new Map<string, [string, string, string, string][]>(), usedNotes = new Set<string>();
for (const r of hand.notes) noted.set(r[0], [...(noted.get(r[0]) ?? []), r]);
/** The facts with the notes of schema/ancient.json; `source` holds everything that the source says, and the words of each note must stand in it. */
const withNotes = (key: string, facts: Fact[], source: string): Fact[] => {
  usedNotes.add(key);
  for (const [, k, v, says] of noted.get(key) ?? []) {
    if (!source.includes(says)) stop(`schema/ancient.json (notes): ${key}: the source does not say "${says}"`);
    facts = facts.filter((f) => f.k !== k);
    if (v) facts.push({ k, v, s: 0 });
  }
  return facts;
};
const joined = new Map(hand.joined.map(([p, , id]) => [p!, id!]));
const entityOf = new Map(hand.entities.map(([p, q]) => [p!, q!]));
const refused = new Set([...hand.apart, ...hand.modern].map(([p, q]) => `${p} ${q}`));
const entities = new Map<string, WdEntity>();
let against = 0;
for (const e of wdEntities()) for (const p of best(e, 'P1584').map((x) => val<string>(x))) {
  if (!byPleiades.has(p)) continue;
  against++;
  if (entityOf.get(p) === e.q) { entities.set(p, e); if (byQ.has(e.q)) stop(`schema/ancient.json (entities): the museum has ${byQ.get(e.q)!.id} for ${e.q} by now: join ${p} to it`); continue; }
  const rec = byQ.get(e.q);
  if (!rec || refused.has(`${p} ${e.q}`)) continue;
  if (joined.get(p) === rec.id) continue;
  const kind = becomes(byPleiades.get(p)!.types, hand.types);
  if (typeof kind === 'object' && 'word' in kind) stop(`${e.q} (${rec.id}) carries the id ${p} (${byPleiades.get(p)!.title}), and schema/ancient.json does not say what the two are to each other`);
}
for (const [p, q, id] of hand.joined) {
  const place = byPleiades.get(p!) ?? stop(`schema/ancient.json (joined): Pleiades has no ${p} in the frame`), rec = byId.get(id!) ?? stop(`schema/ancient.json (joined): no record ${id}`);
  if (rec.ext?.wikidata !== q) stop(`schema/ancient.json (joined): ${id} is not ${q}`);
  if (!rec.geo || distanceKm(rec.geo as [number, number], place.geo) > 5) stop(`schema/ancient.json (joined): the point of ${id} and that of ${p} lie more than 5 km apart`);
}
for (const [p, chapter, periods] of hand.joinedPeriods) {
  const place = byPleiades.get(p!);
  const id = joined.get(p!);
  if (!place || !id || periodsOf(place) !== periods) throw new Error(`schema/ancient.json (joinedPeriods): check the place and periods of ${p}`);
  const record = byId.get(id);
  if (!record?.rel?.some(([pred, target, meta]) => pred === 'in_period' && target === chapter && typeof meta?.s === 'number' && record.src[meta.s]?.id === PLEIADES && record.src[meta.s]?.loc === p)) {
    stop(`schema/ancient.json (joinedPeriods): ${id} needs the sourced chapter ${chapter}; run wikidata.ts first`);
  }
}
for (const [p, q] of hand.entities) if (!entities.has(p!)) stop(`schema/ancient.json (entities): the stored ${q} does not carry the id ${p}`);

// 2. The places.
const east = new Map(hand.east.map(([p, , why]) => [p!, why!])), held = new Map(hand.held.map(([p, , why]) => [p!, why!]));
const out: Rec[] = [], recordOf = new Map(joined), labels = new Set(recs.filter((r) => r.id.startsWith('place/')).map((r) => r.label));
const count: Record<string, number> = {}, gone: string[] = [], leads: Record<string, string[]> = {};
const bump = (k: string) => { count[k] = (count[k] ?? 0) + 1; };
const wdSrc = (e: WdEntity): Src => ({ id: WIKIDATA, loc: e.q, url: `https://www.wikidata.org/wiki/${e.q}`, at: HARVESTED });
const kept: { p: PleiadesPlace; word: string; fact: string; near: Rec; km: number }[] = [];
for (const p of places) {
  const kind = becomes(p.types, hand.types);
  if (kind === 'out') { bump('another type: no record'); continue; }
  if ('lead' in kind) { bump(`lead for the ${kind.lead}`); (leads[kind.lead] ??= []).push(`${p.title} (${p.id})`); continue; }
  if (joined.has(p.id)) { bump('joined to a record of the museum'); continue; }
  const [near, km] = seats.map((r) => [r, distanceKm(p.geo, r.geo as [number, number])] as const).reduce((a, b) => (b[1] < a[1] ? b : a));
  const why = held.get(p.id) ?? leftOut(p.geo, km, p.id, east);
  if (why) { bump(held.has(p.id) ? 'waits' : 'built place, left out'); gone.push(`${p.title} (${p.id}): ${why}`); continue; }
  bump('near a commune: a record');
  kept.push({ p, ...kind, near, km });
}
// Several unnamed places can lie near one site: the number in Pleiades tells them apart.
const times = new Map<string, number>();
for (const { p, word: w } of kept) { const l = labelOf(p, w).label; times.set(l, (times.get(l) ?? 0) + 1); }
for (const { p, word: w, fact, near, km } of kept) {
  const { label: bare, doubt } = labelOf(p, w), city = isRomanCity(p);
  const label = times.get(bare)! > 1 ? `${bare} (Pleiades ${p.id})` : labels.has(bare) ? `${bare} (ancient ${city ? 'city' : w})` : bare;
  const e = entities.get(p.id), src: Src[] = [{ id: PLEIADES, loc: p.id, url: `https://pleiades.stoa.org/places/${p.id}`, at: HARVESTED }];
  if (e) src.push(wdSrc(e));
  const whole = p.at.map((x) => recordOf.get(x)).find((x) => x);
  const rel: Rel[] = [['near', near.id, { s: 0, km: Math.round(km * 10) / 10 }]];
  if (whole) rel.unshift(['part_of', whole, { s: 0 }]);
  let facts: Fact[] = [{ k: 'type', v: fact, s: 0 }];
  const periods = periodsOf(p);
  if (periods) facts.push({ k: 'periods', v: periods, s: 0 });
  if (doubt) facts.push({ k: 'name', v: 'the source is not sure of the ancient name', s: 0 });
  const today = modernPlace(p);
  if (today) facts.push({ k: 'place today', v: today, s: 0 });
  facts = withNotes(p.id, facts, `${p.description}\n${p.details}`);
  const names = oldNames(p, label).map((n) => ({ ...n, s: 0 }));
  if (e?.ar) names.unshift({ t: e.ar.replace(/\s*\([^)]*\)$/, ''), lang: 'ar', s: 1 });
  const id = registry.mint('place', [slugify(bare), slugify(`${bare} ancient ${w}`)], [`pleiades:${p.id}`]);
  recordOf.set(p.id, id);
  const rough = p.precision !== 'precise';
  const line = whole ? `Ancient ${w} at ${byId.get(whole)!.label}.` : `Ancient ${city ? 'city' : w}, ${rough ? roughKm(km) : kmWords(km)} from ${near.label}.`;
  out.push({
    id, kind: city ? 'ancient-city' : 'ancient-place', label, ...(names.length ? { names } : {}), desc: line, geo: p.geo.map((x) => Math.round(x * 1e5) / 1e5) as [number, number], geop: 'approx', rel, facts,
    ext: { pleiades: p.id, ...(e ? { wikidata: e.q } : {}) }, src, prov: PROV, imp: 3, ...(rough ? { flags: ['rough-position'] } : {}),
  });
}

// 3. The inscriptions.
const repaired = new Map(fixesFile().pleiadesOf.filter((r) => r[0]!.startsWith('edh:')).map((r) => [r[0]!.slice(4), r]));
const found = new Map(hand.found.map((r) => [r[0], r])), read = new Set<string>(), usedFix = new Set<string>();
const rows = csvRows(readFileSync(join(RAW, TABLE), 'utf8'));
const own = new Map(out.map((r) => [r.id, r]));
const placeRecord = (id: string): Rec => own.get(id) ?? byId.get(id) ?? stop(`there is no record ${id}`);
const objects: Rec[] = [], noPlace: string[] = [];
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const article = (s: string): string => (/^[aeiou]/.test(s) ? `an ${s}` : `a ${s}`);
const numbered = new Map<string, number>();
for (const r of rows) { const n = corpusNumber(literatureOf(r.literatur!)); if (n) numbered.set(n, (numbered.get(n) ?? 0) + 1); }
for (const r of rows) {
  const hd = r.hd_nr!;
  let to: string | undefined;
  const byHand = found.get(hd);
  if (byHand) {
    if (byHand[1] !== r.fo_modern) stop(`schema/ancient.json (found): ${hd} was found at "${r.fo_modern}", and the row says "${byHand[1]}"`);
    read.add(hd);
    to = byHand[2]?.startsWith('pleiades:') ? recordOf.get(byHand[2].slice(9)) ?? stop(`schema/ancient.json (found): ${hd}: ${byHand[2]} has no record`) : byHand[2] ?? undefined;
  } else {
    const fix = repaired.get(r.pl_ancient_loc1!);
    if (fix) { usedFix.add(fix[0]!); if (!r.fo_antik!.startsWith(fix[1]!)) stop(`${hd}: the ancient name is "${r.fo_antik}", and the repair is for ${fix[1]}`); }
    to = recordOf.get(fix ? fix[2]! : r.pl_ancient_loc1!) ?? stop(`${hd} was found at ${r.fo_antik} / ${r.fo_modern} (Pleiades ${r.pl_ancient_loc1 || 'none'}), which has no record: read it, and give it a row in schema/ancient.json (found)`);
  }
  const near = /, bei\b/.test(`${r.fo_antik} ${r.fo_modern}`), unsure = /\?/.test(`${r.fo_antik}${byHand ? '' : r.fo_modern}`);
  const type = word(words, 'type', r.i_gattung!), support = word(words, 'support', r.denkmaltyp!), material = word(words, 'material', r.material!), spot = word(words, 'spot', r.fundstelle!), keeps = word(words, 'kept', r.aufbewahrung!);
  const literature = literatureOf(r.literatur!), number = corpusNumber(literature) ?? stop(`${hd} has no number of a corpus: ${r.literatur}`);
  const place = to ? placeRecord(to) : undefined, title = place?.label.replace(/ \(ancient [^)]*\)$/, '');
  // A type with a question mark is no part of the title: the fact says it with its doubt.
  const what = type && !type.doubt ? cap(type.word) : 'Inscription', abroad = r.land !== 'ma';
  const named = place ? `${near ? 'near ' : ''}${title}` : abroad ? 'Septem' : 'Morocco';
  if (!place) noPlace.push(`${hd} "${r.fo_antik}" / "${r.fo_modern}": ${byHand![3]}`);
  const tie = abroad ? 'From Septem, a town of the Roman province of Mauretania Tingitana' : `Found ${place && !near ? 'at' : near && place ? '' : 'in'} ${named}${unsure && place ? ', as the source supposes' : noted.get(hd)?.some((x) => x[1] === 'on the place') ? ', as the source gives the country' : ''}`.replace(/\s+/g, ' ');
  const holder = hand.holders[r.aufbewahrung!]?.[0];
  if (holder && !byId.has(holder)) stop(`schema/ancient.json (holders): no record ${holder}`);
  const { start, end } = datesOf(r);
  const rel: Rel[] = [];
  if (to) rel.push(['found_at', to, { s: 0, ...(unsure ? { cert: 'uncertain' } : near ? { cert: 'near this place' } : {}) }]);
  if (holder) rel.push(['held_by', holder, { s: 0 }]);
  const chapter = start ? chapterForYear(Math.round((start.y + end!.y) / 2)) : undefined;
  if (chapter) rel.push(['in_period', chapter.id, { s: 0, by: 'date' }]);
  const lang = r.nl_text === 'G' ? 'grc' : 'la';
  const facts: Fact[] = ([['text', r.btext!], ['reading', r.atext!]] as const).filter(([, v]) => !findBlocked(v).length).map(([k, v]) => ({ k, v: erased(v), s: 0, lang }));
  const say = (k: string, v: string | undefined, l?: string) => { if (v) facts.push({ k, v, s: 0, ...(l ? { lang: l } : {}) }); };
  say('type', type && doubted(type)); say('carrier', support && doubted(support)); say('material', material && doubted(material)); say('size', sizeOf(r));
  say('ancient place', r.fo_antik!.replace(/^(.*), bei(\??)$/, 'near $1$2').replace(/^(.*) - (.*), inter$/, 'between $1 and $2'));
  say('found at', [r.fo_modern!.replace(/\bTanger\b/, 'Tangier').replace(/^(.*), bei$/, 'near $1').replace(/^(.*) - (.*), zwischen$/, 'between $1 and $2'), spot && doubted(spot)].filter(Boolean).join(', '));
  say('kept at', keeps && doubted(keeps));
  say('people named', peopleOf(r).join('; '), 'la');
  say('literature', literature.join('; '));
  // The corpus of Morocco has one number for two stones once: the number of the other corpus tells them apart.
  const second = numbered.get(number)! > 1 ? literature.find((x) => x.startsWith('AE ') && /, S?\d/.test(x)) : undefined;
  const label = `${what} from ${named} (${number}${second ? `; ${second}` : ''})`;
  const id = registry.mint('object', [slugify(`inscription from ${named} ${number}`)], [`edh:${hd}`]);
  const on = support && !support.doubt ? ` on ${article(support.word)}${material && !material.doubt ? ` of ${material.word}` : ''}` : material && !material.doubt ? ` in ${material.word}` : '';
  objects.push({
    id, kind: 'inscription', label, desc: `${lang === 'grc' ? 'Greek' : 'Latin'} ${what === 'Inscription' ? 'inscription' : what[0]!.toLowerCase() + what.slice(1)}${on}, ${tie[0]!.toLowerCase()}${tie.slice(1)}.`, tie,
    ...(start ? { start, end } : {}), rel, facts: withNotes(hd, facts, `${r.kommentar} ${r.koordinaten1}`), ext: { edh: hd }, x: { titled: 'museum' },
    src: [{ id: EDH, loc: hd, url: `https://edh.ub.uni-heidelberg.de/edh/inschrift/${hd}`, at: HARVESTED }], prov: PROV, imp: 3,
  });
}
for (const k of noted.keys()) if (!usedNotes.has(k)) stop(`schema/ancient.json (notes): ${k} makes no record`);
for (const id of found.keys()) if (!read.has(id)) stop(`schema/ancient.json (found): the source has no ${id}`);
for (const r of repaired.values()) if (!usedFix.has(r[0]!)) stop(`schema/record-fixes.json (pleiadesOf): no inscription carries ${r[0]}`);
if (rows.length !== objects.length) stop('an inscription is missing');

writeShards('place', 'ancient', out);
writeShards('object', 'edh', objects);
writeImports('ancient', [...files.map((f) => lines.get(f.path)!), table]);

// 4. The report.
console.log(`${places.length} places in the frame; ${against} of them carry an entity of Wikidata`);
for (const [k, n] of Object.entries(count).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${k}`);
if (Object.values(count).reduce((a, b) => a + b, 0) !== places.length) stop('the counts do not add up');
console.log(`built places that make no record:\n${gone.map((x) => `  ${x}`).join('\n')}`);
for (const [k, l] of Object.entries(leads)) console.log(`leads for the ${k}: ${l.join('; ')}`);
const at = Map.groupBy(objects, (o) => o.rel!.find((x) => x[0] === 'found_at')?.[1] ?? '(no place)');
console.log(`${objects.length} inscriptions: ${objects.filter((o) => o.start).length} with a date, ${objects.length - noPlace.length} with a place`);
for (const [k, l] of [...at].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${String(l.length).padStart(4)}  ${k}`);
console.log(`without a place:\n${noPlace.map((x) => `  ${x}`).join('\n')}`);
if (LIST) { for (const r of out) console.log(`${r.id} | ${r.label} | ${r.desc} | ${r.facts!.map((f) => `${f.k}: ${f.v}`).join('; ')} | ${(r.names ?? []).map((n) => n.t).join(', ')}`); for (const o of objects) console.log(`${o.id} | ${o.label} | ${o.desc} | ${o.facts!.map((f) => `${f.k}: ${f.v}`).join(' ¦ ')}`); }
