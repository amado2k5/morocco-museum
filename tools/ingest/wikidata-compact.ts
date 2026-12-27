// Step 1 of the Wikidata ingest. Reads the harvested Wikibase JSON (the gzipped parts of wikidata/entities and
// wikidata/entities-extra on the LaCie) and writes one compact line per entity to the work folder, with only the
// properties the museum uses. Not in git: it is an intermediate file that the next steps read many times.
//
//   node tools/ingest/wikidata-compact.ts
//
// The groundwork made a compact file of its own (index/wikidata/compact.jsonl.gz). It names statements by English
// words and keeps few qualifiers; the library reads statements by their property id and needs the qualifiers of
// rule, of doubt and of adoption. So this tool reads the harvested entities again, with no network.
//
// Input too: $MUSEUM_WORK/wd/more.jsonl.gz, the entities that the harvest does not hold (`wikidata-more.ts` makes it).
//
// Output: $MUSEUM_WORK/wd/compact.jsonl, $MUSEUM_WORK/wd/types.json (type → count), $MUSEUM_WORK/wd/refs.json
// (every entity id that a kept claim points to and that is not in the dump, with a count), and
// $MUSEUM_WORK/wd/blocked.json (ids, and names for the check `safety` alone: the entities that the hard block dropped, and those that a statement ties to
// one of them; no tool makes a record or a row of them), and $MUSEUM_WORK/wd/compact.meta.json (the qualifiers and the properties that this run kept: the next step reads it and stops when the
// file was made by an older form of this tool).
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findBlocked } from '../safety/blocked.ts';
import { readJsonl } from './lib/jsonl.ts';
import { writeImports } from './lib/imports.ts';
import { liveLines } from './lib/manifest.ts';
import { RAW, WORK } from './lib/paths.ts';
import { blockedTies, historyIn, wordsOfEntity } from './lib/blocked-ties.ts';
import { labelsOf, moreEntities } from './lib/wd.ts';

// Properties kept. The comment gives the Wikidata label.
const WANT = new Set([
  'P31', 'P279', 'P17', 'P131', 'P276', 'P625', 'P706', 'P206', // instance, subclass, country, admin unit, location, coords
  'P569', 'P570', 'P19', 'P20', 'P119', 'P21', 'P27', 'P106', 'P39', 'P97', 'P140', 'P103', 'P1412', // people
  'P22', 'P25', 'P26', 'P40', 'P3373', 'P53', 'P1038', // family
  'P18', 'P94', 'P41', 'P154', 'P242', 'P373', 'P935', // media, Commons
  'P571', 'P576', 'P580', 'P582', 'P585', 'P575', 'P1249', 'P2031', 'P2032', 'P1317', 'P2348', 'P2596', // time
  'P361', 'P527', 'P138', 'P1705', 'P1559', 'P1448', 'P1476', 'P2561', 'P1813', 'P7383', // part of, names
  'P214', 'P646', 'P1566', 'P1584', 'P402', 'P227', 'P244', 'P345', 'P757', // identifiers
  'P1120', 'P945', 'P241', 'P1416', // number of deaths, allegiance, military branch, affiliation
  'P2044', 'P1082', 'P36', 'P1376', 'P150', 'P1435', 'P2046', 'P2048', 'P2043', 'P2049', // geography figures
  'P84', 'P170', 'P112', 'P88', 'P127', 'P195', 'P217', 'P189', 'P180', 'P149', 'P186', 'P608', // monuments, objects
  'P50', 'P57', 'P58', 'P161', 'P162', 'P86', 'P577', 'P136', 'P364', 'P407', 'P495', 'P921', 'P179', // works
  'P1365', 'P1366', 'P155', 'P156', 'P793', 'P710', 'P1344', 'P607', 'P166', 'P69', 'P108', 'P463', 'P102', // links
  'P800', 'P737', 'P1066', 'P802', 'P184', 'P185', 'P551', 'P937', 'P159', 'P740', 'P1001', 'P641', 'P54', 'P856',
]);
// Qualifiers kept on a claim. Where a qualifier has more than one value, the first is kept; of P1480 all are
// kept, as a list, because one statement can carry two marks and either can be the mark of an approximate date.
// P1001 and P1480 are kept for the statements of rule: P1001 names the state or the land that an office is held
// over, and P1480 is the mark of an approximate date (schema/rulers.json, `about_dates`). P1039 and P5102 tell a
// father by adoption and a disputed father from a plain one (lib/kinship.ts).
const QUAL = new Set(['P580', 'P582', 'P585', 'P1545', 'P1365', 'P1366', 'P642', 'P1326', 'P1319', 'P518', 'P2241',
  'P1001', 'P1480', 'P1039', 'P5102']);
const QUAL_ALL = new Set(['P1480']);

type Snak = { snaktype: string; datatype?: string; datavalue?: { type: string; value: any } };

function value(s: Snak): unknown {
  if (s.snaktype !== 'value' || !s.datavalue) return undefined;
  const v = s.datavalue.value;
  switch (s.datavalue.type) {
    case 'wikibase-entityid': return v.id as string;
    case 'time': return { t: (v.time as string).slice(0, 11), p: v.precision as number,
      ...(String(v.calendarmodel).endsWith('Q1985786') ? { j: 1 } : {}) };
    case 'globecoordinate':
      if (v.globe && !String(v.globe).endsWith('Q2')) return undefined; // not on Earth
      return [Math.round(v.latitude * 1e5) / 1e5, Math.round(v.longitude * 1e5) / 1e5];
    case 'monolingualtext': return { mt: clean(v.text as string), l: v.language as string };
    case 'quantity': return Number(v.amount);
    case 'string': return v as string;
    default: return undefined;
  }
}

/**
 * A name without the marks of direction that some editors paste around it (U+202A to U+202E, U+2066 to U+2069,
 * U+200E, U+200F): in the harvest the Arabic names of the provinces carry them. The page sets the direction itself.
 */
export function clean(text: string): string;
export function clean(text: string | undefined): string | undefined;
export function clean(text: string | undefined): string | undefined {
  return text?.replace(/[\u202A-\u202E\u2066-\u2069\u200E\u200F]/g, '').trim();
}

/** The languages whose labels are kept beside English and Arabic: the other languages of Morocco and of its sources. */
const LANGS = ['fr', 'es', 'pt', 'ary', 'zgh', 'shi', 'tzm', 'rif', 'kab', 'he', 'la'];

/** The unit of a quantity as the id of its Wikidata entity ("Q174728"), or undefined for a bare number. */
function unit(s: Snak): string | undefined {
  if (s.snaktype !== 'value' || s.datavalue?.type !== 'quantity') return undefined;
  return /\/(Q\d+)$/.exec(String(s.datavalue.value.unit))?.[1];
}

mkdirSync(join(WORK, 'wd'), { recursive: true });
// The live parts, folder by folder (a part that came by request has a word in its name: part-states-20261227): an entity that stands in two parts is taken from the first (decision D75).
const taken = ['wikidata/entities/', 'wikidata/entities-extra/'].flatMap((dir) => [...liveLines([dir]).values()]
  .filter((l) => /^part-[a-z0-9-]+\.jsonl\.gz$/.test(l.local_path.slice(dir.length))).sort((a, b) => (a.local_path < b.local_path ? -1 : 1)));
if (!taken.length) throw new Error(`the manifests in ${RAW}/manifests have no live line for the entities of Wikidata: set MUSEUM_RAW`);
const out = createWriteStream(join(WORK, 'wd', 'compact.jsonl'));
const more = join(WORK, 'wd', 'more.jsonl.gz');
const wanted = moreEntities();
if (wanted.length && !existsSync(more)) throw new Error(`${more} is missing. Run \`node tools/ingest/wikidata-more.ts\` first: it reads ${wanted.length} entities from the Wikidata API.`);
const parts = [...taken.map((l) => join(RAW, l.local_path)), ...(existsSync(more) ? [more] : [])];
const types = new Map<string, number>();
const refs = new Map<string, number>();
const have = new Set<string>();
const ties = blockedTies();
let n = 0;
let blocked = 0;

for (const part of parts) {
  for (const e of readJsonl<any>(part)) {
    if (!e.id || have.has(e.id)) continue;
    // Some entities have their name only under "mul" (one name for many languages): labelsOf reads it too.
    const both = labelsOf(e.labels, e.sitelinks?.enwiki?.title);
    const en = clean(both.en), ar = clean(both.ar);
    const den = clean(e.descriptions?.en?.value as string | undefined);
    const dar = clean(e.descriptions?.ar?.value as string | undefined);
    const aen = (e.aliases?.en ?? []).map((a: any) => clean(a.value as string));
    const aar = (e.aliases?.ar ?? []).map((a: any) => clean(a.value as string));
    const l: Record<string, string> = {};
    for (const lang of LANGS) { const t = clean(e.labels?.[lang]?.value as string | undefined); if (t) l[lang] = t; }
    // The hard block: an entity of the present that names a listed organisation, in a language that the museum keeps, is not
    // carried into the museum at all. Nothing dated before 1900 is ever dropped (lib/blocked-ties.ts).
    if (ties.read(e, findBlocked([en, ar, den, dar, ...aen, ...aar, wordsOfEntity(e)].filter(Boolean).join(' \n ')).length > 0)) { blocked++; continue; }
    have.add(e.id);
    const c: Record<string, unknown[]> = {};
    for (const [p, claims] of Object.entries<any[]>(e.claims ?? {})) {
      if (!WANT.has(p)) continue;
      const preferred = claims.some((x) => x.rank === 'preferred');
      const vals: unknown[] = [];
      for (const cl of claims) {
        if (cl.rank === 'deprecated') continue;
        const v = value(cl.mainsnak);
        if (v === undefined) continue;
        const q: Record<string, unknown> = {};
        for (const [qp, snaks] of Object.entries<Snak[]>(cl.qualifiers ?? {})) {
          if (!QUAL.has(qp)) continue;
          if (QUAL_ALL.has(qp) && snaks.length > 1) {
            const all = snaks.map(value).filter((x) => x !== undefined);
            if (all.length) q[qp] = all.length === 1 ? all[0] : all;
            continue;
          }
          const qv = value(snaks[0]);
          if (qv !== undefined) q[qp] = qv;
        }
        const hasQ = Object.keys(q).length > 0;
        // A preferred claim comes first; a normal claim beside a preferred one is kept but marked. A size without
        // its unit is no size, so the unit of a quantity stands beside its number (lib/measures.ts reads it).
        const u = unit(cl.mainsnak);
        const item = hasQ || u || (preferred && cl.rank !== 'preferred')
          ? { v, ...(u ? { u } : {}), ...(hasQ ? { q } : {}), ...(preferred && cl.rank !== 'preferred' ? { n: 1 } : {}) }
          : v;
        if (cl.rank === 'preferred') vals.unshift(item); else vals.push(item);
      }
      if (vals.length) c[p] = vals;
    }
    for (const t of (c.P31 ?? []) as any[]) {
      const id = typeof t === 'string' ? t : t.v;
      types.set(id, (types.get(id) ?? 0) + 1);
    }
    const sl = e.sitelinks ?? {};
    const rec = {
      q: e.id, en, ar, den, dar, aen: aen.length ? aen : undefined, aar: aar.length ? aar : undefined,
      l: Object.keys(l).length ? l : undefined,
      sl: { en: sl.enwiki?.title, ar: sl.arwiki?.title, ary: sl.arywiki?.title, fr: sl.frwiki?.title, commons: sl.commonswiki?.title },
      nsl: Object.keys(sl).length, mod: typeof e.modified === 'string' ? e.modified.slice(0, 10) : undefined, c,
    };
    out.write(JSON.stringify(rec) + '\n');
    n++;
  }
}
await new Promise<void>((res) => out.end(res));
for (const [q, label] of wanted) if (!have.has(q!)) throw new Error(`schema/wikidata-more.json lists ${q} (${label}), and it is neither in the harvest nor in ${more}, or the hard block stopped it. Run \`node tools/ingest/wikidata-more.ts\` again.`);

// Second pass over what was written: which entity ids are pointed to but are not in the dump?
for (const rec of readJsonl<any>(join(WORK, 'wd', 'compact.jsonl'))) {
  for (const vals of Object.values<any[]>(rec.c)) {
    for (const item of vals) {
      const v = item && typeof item === 'object' && 'v' in item ? item.v : item;
      if (typeof v === 'string' && /^Q\d+$/.test(v) && !have.has(v)) refs.set(v, (refs.get(v) ?? 0) + 1);
      const q = item && typeof item === 'object' ? item.q : undefined;
      if (q) for (const qv of Object.values<any>(q).flat()) {
        if (typeof qv === 'string' && /^Q\d+$/.test(qv) && !have.has(qv)) refs.set(qv, (refs.get(qv) ?? 0) + 1);
      }
    }
  }
}
const { dropped, tied, names, why } = ties.done();
const reasons = new Map<string, number>();
for (const w of why) reasons.set(w.why, (reasons.get(w.why) ?? 0) + 1);
console.log(`the hard block, by reason: ${[...reasons].map(([r, k]) => `${r} ${k}`).join(', ')}; dated before 1900: ${historyIn(why).length}; with no date: ${why.filter((w) => w.year === undefined).length}`);
if (historyIn(why).length) throw new Error(`the hard block drops an entity dated before 1900: ${historyIn(why).map((w) => w.q).join(', ')}`);
writeFileSync(join(WORK, 'wd', 'blocked.json'), JSON.stringify({ dropped, tied, names, why }) + '\n');
const sorted = (m: Map<string, number>) => Object.fromEntries([...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)));
writeFileSync(join(WORK, 'wd', 'types.json'), JSON.stringify(sorted(types)));
writeFileSync(join(WORK, 'wd', 'refs.json'), JSON.stringify(sorted(refs)));
writeFileSync(join(WORK, 'wd', 'compact.meta.json'), JSON.stringify({ quals: [...QUAL].sort(), props: [...WANT].sort(), entities: n }) + '\n');
console.log(`entities kept ${n}; dropped by the hard block ${blocked}, tied to such an entity ${tied.length}; distinct types ${types.size}; ` +
  `referenced ids outside the dump ${refs.size}`);
writeImports('wikidata-compact', taken);
