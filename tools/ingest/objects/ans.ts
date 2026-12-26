// Coins of the American Numismatic Society, New York, from its collection database MANTIS.
//   node tools/ingest/objects/ans.ts
//
// The stored record of a coin holds the description of the Society as a NUDS document (`nuds.ts` reads it).
// Rule set 1 keeps a coin only when the state that the Society names for it has a state record in this museum.
// The list schema/coin-authorities.json says which address of the Society is which state record.
//
// What the tool links, and how it decides:
//   the state   by the address that the Society gives to the state, through the list;
//   the mint    by the GeoNames id that the Society gives to the place of production, never by the name;
//   the ruler   only when the Society names an authority and exactly one ruler of the state has the years of the
//               coin in `ruler_of`. The name of the authority is not read for the link.
// A doubt of the Society (`certainty` on a name) goes on the edge, into the label and into the sentence.
// The label, the sentence and the alternative texts of the photographs are built by rule from these statements.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { quranIn } from '../../check/quran.ts';
import { ansBase } from '../../media/lib/originals.ts';
import { chapterForYear, periodChapters } from '../lib/chronology.ts';
import { findHonorific } from '../lib/formulas.ts';
import { allRecords } from '../lib/jsonl.ts';
import { harvestMonth, manifestFor } from '../lib/manifest.ts';
import { RAW, ROOT } from '../lib/paths.ts';
import { loadJsonFolder } from '../lib/rawcache.ts';
import { slugify } from '../lib/slug.ts';
import type { Fact } from '../lib/types.ts';
import { ObjectRun, type ImageIn, type ObjIn, type SourceDef } from './lib.ts';
import { readNuds, UNCERTAIN, type Legend, type Named, type Nuds } from './nuds.ts';

export const DEF: SourceDef = {
  key: 'ans', source: 'source/ans-mantis', holder: 'holder/ans', by: 'ingest/ans', creditName: 'American Numismatic Society',
};

/** What the tool keeps of a stored record: the header of the harvest and the NUDS document. */
export type Stored = { id?: string; url?: string; xml?: string };
export const slim = (raw: any): Stored => ({ id: raw?._harvest?.id, url: raw?._harvest?.url, xml: raw?.record?.nuds_xml });

/** A row of schema/coin-authorities.json: the address and the name of a state at the Society, and the state record. */
export type Authority = { uri: string; name: string; state: string };

const sameAddress = (a: string, b: string) => a.replace(/^https?:\/\//, '').replace(/\/$/, '') === b.replace(/^https?:\/\//, '').replace(/\/$/, '');

/**
 * The rows of the list, tested against the state records. A row that points to no state record is kept: its coins
 * are left out until the record is there. A row whose address is an entity of Wikidata must point to the state
 * record with that entity, so a wrong row cannot link the coins of one state to another.
 */
export function authorityProblems(rows: Authority[], states: Map<string, { wikidata?: string }>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (!r || typeof r.uri !== 'string' || typeof r.name !== 'string' || typeof r.state !== 'string') { out.push(`a row needs uri, name and state: ${JSON.stringify(r)}`); continue; }
    if (!/^https?:\/\/\S+$/.test(r.uri)) out.push(`${r.name}: "${r.uri}" is no address`);
    if (!/^state\/[a-z0-9-]+$/.test(r.state)) out.push(`${r.name}: "${r.state}" is not the id of a state record`);
    if (seen.has(r.uri)) out.push(`${r.name}: the address ${r.uri} is in the list twice`);
    seen.add(r.uri);
    const q = /^https?:\/\/www\.wikidata\.org\/entity\/(Q\d+)$/.exec(r.uri)?.[1];
    const state = states.get(r.state);
    if (q && state && state.wikidata !== q) out.push(`${r.name}: the address names ${q}, and ${r.state} is ${state.wikidata ?? 'without a Wikidata id'}`);
  }
  return out;
}

/** The GeoNames id in an address of GeoNames: "http://sws.geonames.org/2548885/" gives "2548885". */
export function geonamesId(uri: string | undefined): string | undefined {
  return /^https?:\/\/(?:sws\.|www\.)?geonames\.org\/(\d+)\/?$/.exec(uri ?? '')?.[1];
}

/**
 * The mint in the title of the Society, for a record that names no place of production. The titles have one form:
 * "Gold Dinar of Anonymous, Fas, nd H. 1917.215.2692". The mint is the part before the date.
 */
export function mintInTitle(title: string | undefined, accession: string): string | undefined {
  const t = (title ?? '').trim();
  if (!accession || !t.endsWith(` ${accession}`)) return undefined;
  const m = /^[^,]+, ([^,]+), [^,]+ H\.$/.exec(t.slice(0, -accession.length - 1).trim());
  const mint = m?.[1]!.trim();
  return mint && !/^uncertain$/i.test(mint) ? mint : undefined;
}

export type Ruler = { id: string; from?: number; to?: number };

/**
 * The one ruler whose years of rule are the years of the coin. Two rulers with the same years, or none, give
 * nothing: the tool does not choose.
 */
export function rulerByYears(rulers: Ruler[], from: number | undefined, to: number | undefined): string | undefined {
  if (from === undefined || to === undefined) return undefined;
  const ids = new Set(rulers.filter((r) => r.from === from && r.to === to).map((r) => r.id));
  return ids.size === 1 ? [...ids][0] : undefined;
}

/** The denomination as a label writes it: "Dinar" gives "dinar", "1/2 Dirham" gives "half dirham". */
export function denominationWords(text: string | undefined): string {
  return (text ?? '').trim().toLowerCase().replace(/^1\/2 /, 'half ').replace(/^1\/4 /, 'quarter ');
}

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const article = (s: string) => (/^[aeio]/i.test(s) ? 'an' : 'a');
const ANONYMOUS = 'http://nomisma.org/id/anonymous';

/** The statements from which the label, the sentence and the alternative texts are built. */
export type CoinWords = {
  material?: string;
  denomination?: string;
  /** The rulers as the source writes them. An anonymous coin has none. */
  rulers: string[];
  rulerDoubt?: boolean;
  /** The state as the source writes it: "Marinids". */
  state: string;
  stateDoubt?: boolean;
  /** The mint: the label of the place record when the coin is linked to one, else the name of the source. */
  mint?: string;
  mintDoubt?: boolean;
  from?: number;
  to?: number;
};

/** "gold dinar", "silver half dirham", "coin". */
function what(w: CoinWords): string {
  return [(w.material ?? '').trim().toLowerCase(), denominationWords(w.denomination) || 'coin'].filter(Boolean).join(' ');
}

/** Who struck the coin, after the words for the thing: " of the Marinids", " attributed to Yusuf of the Marinids". */
function who(w: CoinWords): string {
  const ruler = w.rulers.join(' and ');
  const state = `the ${w.state}`;
  if (!ruler) return w.stateDoubt ? ` attributed to ${state}` : ` of ${state}`;
  if (w.rulerDoubt && w.stateDoubt) return ` attributed to ${ruler} of ${state}`;
  if (w.stateDoubt) return ` of ${ruler}, attributed to ${state}`;
  if (w.rulerDoubt) return ` of ${state}, attributed to ${ruler}`;
  return ` of ${ruler} of ${state}`;
}

/** The label: "Gold dinar of the Marinids, mint of Fez". A doubt of the source is said: "attributed to", "(uncertain)". */
export function coinLabel(w: CoinWords): string {
  return `${cap(what(w))}${who(w)}${w.mint ? `, mint of ${w.mint}${w.mintDoubt ? ' (uncertain)' : ''}` : ''}`;
}

function years(w: CoinWords): string {
  if (w.from === undefined && w.to === undefined) return '';
  if (w.from !== undefined && w.to !== undefined && w.from !== w.to) return `between ${w.from} and ${w.to}`;
  return `in ${w.from ?? w.to}`;
}

/**
 * The sentence: "Gold dinar struck at Fez under the Marinids, between 1244 and 1269." What the source doubts stands
 * in a second clause, in the name of the holder.
 */
export function coinSentence(w: CoinWords): string {
  const ruler = w.rulers.join(' and ');
  const state = `the ${w.state}`;
  const at = w.mint && !w.mintDoubt ? ` at ${w.mint}` : '';
  const sure = [!w.rulerDoubt && ruler ? ruler : '', !w.stateDoubt ? state : ''].filter(Boolean).join(' of ');
  const doubted = [w.rulerDoubt && ruler ? ruler : '', w.stateDoubt ? state : ''].filter(Boolean).join(' of ');
  const when = years(w);
  let s = `${cap(what(w))} struck${at}${sure ? ` under ${sure}` : ''}`;
  if (when) s += sure ? `, ${when}` : ` ${when}`;
  const doubts = [
    doubted ? `attributes it to ${doubted}` : '',
    w.mint && w.mintDoubt ? `names ${w.mint} as its mint` : '',
  ].filter(Boolean);
  if (doubts.length) s += `; the holder ${doubts.join(' and ')} and marks ${doubts.length > 1 ? 'both' : 'this'} as uncertain`;
  return `${s}.`;
}

/** The alternative text of a photograph: "Obverse of a gold dinar of the Marinids, struck at Fez." */
export function sideAlt(side: string, w: CoinWords): string {
  const thing = what(w);
  return `${cap(side)} of ${article(thing)} ${thing}${who(w)}${w.mint && !w.mintDoubt ? `, struck at ${w.mint}` : ''}.`;
}

/** What the tool needs to know of the museum and of the harvest to map one coin. */
export type Context = {
  authorities: Authority[];
  /** The ids of the state records. */
  states: Set<string>;
  /** The place record with a GeoNames id, or nothing. */
  placeByGeonames: (id: string) => { id: string; label: string } | undefined;
  /** The rulers of a state, each with the years of one `ruler_of` statement. */
  rulersOf: (state: string) => Ruler[];
  /** The sides of which a photograph is stored: "obv", "rev". */
  photos: (accession: string) => string[];
  /** Why a legend is not copied, or nothing. */
  refuse?: (text: string) => string | undefined;
};

export type Mapped = { obj: ObjIn; legendsRefused: number } | { out: string; state?: string };

const SIDES: Record<string, { word: string; group: string }> = { obv: { word: 'obverse', group: 'obverse' }, rev: { word: 'reverse', group: 'reverse' } };
const doubt = (n: Named) => (n.uncertain ? `${n.name} (uncertain)` : n.name);

/** The script of a legend, as a language tag. The source names no language for a legend, so the tag names none. */
export function scriptTag(text: string): string {
  if (/[\u0600-\u06ff\u0750-\u077f]/.test(text)) return 'und-Arab';
  if (/[\u0370-\u03ff\u1f00-\u1fff]/.test(text)) return 'und-Grek';
  if (/[\u0590-\u05ff]/.test(text)) return 'und-Hebr';
  if (/[\u2d30-\u2d7f]/.test(text)) return 'und-Tfng';
  return /[A-Za-z]/.test(text) ? 'und-Latn' : 'und';
}

/** One coin of the Society as an object of the museum, or the reason why rule set 1 leaves it out. */
export function mapAns(stored: Stored, ctx: Context): Mapped {
  let n: Nuds;
  try { n = readNuds(stored.xml ?? ''); } catch { return { out: 'the stored record cannot be read' }; }
  const accession = n.accession ?? n.recordId ?? stored.id;
  if (!accession || !slugify(accession)) return { out: 'the record has no accession number' };
  if (!/^coin$/i.test(n.objectType ?? '')) return { out: 'the object is not a coin' };

  // The state. A coin stays only when one of its states has a row in the list and a state record.
  const named = n.bodies.filter((b) => b.role === 'state');
  if (!named.length) return { out: 'the source names no state' };
  const listed = named.map((b) => ({ body: b, row: ctx.authorities.find((a) => b.uri !== undefined && sameAddress(a.uri, b.uri)) }));
  const withRow = listed.filter((x): x is { body: Named; row: Authority } => !!x.row);
  if (!withRow.length) return { out: 'the state of the coin has no state record in this museum', state: named[0]!.name };
  const linked = withRow.filter((x) => ctx.states.has(x.row.state));
  if (!linked.length) return { out: 'the state of the coin is in the list, and its state record is not written yet', state: named[0]!.name };
  const state = linked[0]!;

  // The mint: the place of production. "Uncertain" in the place of a name says that the source does not know it.
  const made = n.places.filter((p) => p.role === 'productionPlace');
  const unknownMint = (p: Named) => p.uri === UNCERTAIN || /^uncertain$/i.test(p.name);
  const mints = made.filter((p) => !unknownMint(p));
  const fromTitle = made.length ? undefined : mintInTitle(n.title, accession);
  const mint = mints.length === 1 ? mints[0] : undefined;
  const gid = geonamesId(mint?.uri);
  const place = gid ? ctx.placeByGeonames(gid) : undefined;
  const mintName = place?.label ?? mint?.name ?? fromTitle;

  // The authority: the person in whose name the coin was struck. An anonymous coin names none.
  const authorities = n.persons.filter((p) => p.role === 'authority');
  const rulers = authorities.filter((p) => p.uri !== ANONYMOUS && !/^anonymous$/i.test(p.name));
  const rulerId = rulers.length === 1 ? rulerByYears(ctx.rulersOf(state.row.state), n.from, n.to) : undefined;

  const words: CoinWords = {
    material: n.material, denomination: n.denomination,
    rulers: rulers.map((r) => r.name), rulerDoubt: rulers.some((r) => r.uncertain),
    state: state.body.name, stateDoubt: state.body.uncertain,
    mint: mintName, mintDoubt: mint?.uncertain,
    from: n.from, to: n.to,
  };
  const label = coinLabel(words);

  const facts: Fact[] = [];
  const fact = (k: string, v: string | number | undefined, u?: string) => {
    if (v !== undefined && v !== '') facts.push({ k, v, ...(u ? { u } : {}) });
  };
  fact('denomination', n.denomination);
  fact('material', n.material);
  for (const a of authorities) fact('authority', doubt(a));
  for (const b of named) fact('state', doubt(b));
  for (const p of made) fact('mint', doubt(p));
  if (fromTitle) fact('mint', fromTitle);
  for (const p of n.places.filter((x) => x.role === 'region')) fact('region', doubt(p));
  if (n.dateOnObject) {
    const d = n.dateOnObject;
    fact('date on the coin', /^nd$/i.test(d.text) ? 'not dated' : `${d.text}${d.calendar ? ` (${d.calendar})` : ''}`);
  }
  fact('weight', n.weight?.v, n.weight?.u);
  fact('diameter', n.diameter?.v, n.diameter?.u);
  if (n.lengths.length === 1) fact('length', n.lengths[0]!.v, n.lengths[0]!.u);
  fact('shape', n.shape);
  // The die axis is an hour of the clock face: 12 says that both sides stand the same way up.
  fact('die axis', n.axis, n.axis === undefined ? undefined : "o'clock");

  // The legends, as the source writes them. A legend that holds words of the Qur'an or a typed honorific is not
  // copied: the museum shows no verse, and types no honorific.
  const legends: (Legend & { lang: string })[] = [];
  let legendsRefused = 0;
  for (const l of n.legends) {
    if (ctx.refuse?.(l.t)) { legendsRefused++; continue; }
    legends.push({ ...l, lang: l.type === 'translation' ? (n.lang ?? 'und') : scriptTag(l.t) });
    fact(`${l.side} legend${l.type === 'edition' ? '' : `, ${l.type}`}`, l.t);
  }
  for (const r of n.references) fact('reference', r);

  const sameUnit = n.lengths.length > 1 && n.lengths.every((l) => l.u === n.lengths[0]!.u);
  const url = stored.url ?? `https://numismatics.org/collection/${accession}`;
  const images: ImageIn[] = [];
  for (const side of ctx.photos(accession)) {
    const s = SIDES[side];
    if (!s) continue;
    images.push({
      base: ansBase(accession, side),
      url: n.images.find((i) => i.side === s.group)?.url,
      licence: n.rights.images?.text,
      credit: DEF.creditName as string,
      ...(n.rights.images ? { stated: { name: n.rights.images.text, ...(n.rights.images.url ? { url: n.rights.images.url } : {}) } } : {}),
      label: `${cap(s.word)}: ${label}`,
      alt: sideAlt(s.word, words),
    });
  }

  const stateNames = linked.map((x) => x.body.name).join('; ');
  // The chapter comes from the name of the state. Where the source doubts the state and the years alone would
  // give another chapter, the doubt goes with the chapter.
  const mid = n.from !== undefined && n.to !== undefined ? Math.round((n.from + n.to) / 2) : n.from ?? n.to;
  const byText = periodChapters(stateNames);
  const byDate = mid === undefined ? undefined : chapterForYear(mid)?.id;
  const chapterDoubt = state.body.uncertain && !(byText.length === 1 && byText[0] === byDate);

  const obj: ObjIn = {
    sid: accession, slug: slugify(accession), url,
    name: n.objectType, title: label, kindText: { name: n.objectType },
    descText: coinSentence(words),
    ...(n.from !== undefined || n.to !== undefined ? {
      span: { ...(n.from !== undefined ? { start: { y: n.from, p: 'year' as const } } : {}), ...(n.to !== undefined ? { end: { y: n.to, p: 'year' as const } } : {}) },
      dateText: n.from !== undefined && n.to !== undefined && n.from !== n.to ? `${n.from}–${n.to}` : String(n.from ?? n.to),
    } : {}),
    periodWords: stateNames, ...(chapterDoubt ? { periodCert: 'uncertain' } : {}),
    accession,
    ...(sameUnit ? { dimensions: `${n.lengths.map((l) => l.v).join(' × ')}${n.lengths[0]!.u ? ` ${n.lengths[0]!.u}` : ''}` } : {}),
    ...(n.provenance.length ? { provenance: n.provenance.join('; ') } : {}),
    states: linked.map((x) => ({ id: x.row.state, by: 'identifier', ...(x.body.uncertain ? { cert: 'uncertain' } : {}) })),
    ...(rulerId ? { rulers: [{ id: rulerId, by: 'years', ...(rulers[0]!.uncertain || state.body.uncertain ? { cert: 'uncertain' } : {}) }] } : {}),
    ...(mintName ? { mint: { ...(place ? { id: place.id, by: 'geonames' } : {}), ...(mint?.uncertain ? { cert: 'uncertain' } : {}) } } : {}),
    images, moreFacts: facts,
    x: { title: n.title, ...(legends.length ? { legends } : {}) },
  };
  return { obj, legendsRefused };
}

function main(): void {
  const dir = join(RAW, 'museums', 'ans', 'metadata');
  if (!existsSync(dir)) throw new Error(`The stored records of the American Numismatic Society are not at ${dir}. Set MUSEUM_RAW to the harvest.`);
  const { items, unreadable } = loadJsonFolder<Stored>('ans', dir, slim);

  const states = new Map<string, { wikidata?: string }>();
  const places = new Map<string, { id: string; label: string } | null>();
  const rulers = new Map<string, Ruler[]>();
  for (const r of allRecords(['state', 'place', 'person'])) {
    if (r.id.startsWith('state/')) states.set(r.id, { wikidata: r.ext?.wikidata });
    // Two places with one GeoNames id: the id decides nothing, and no coin is linked by it.
    if (r.id.startsWith('place/') && r.ext?.geonames) places.set(r.ext.geonames, places.has(r.ext.geonames) ? null : { id: r.id, label: r.label });
    if (r.id.startsWith('person/')) for (const e of r.rel ?? []) {
      if (e[0] !== 'ruler_of') continue;
      const q = e[2] as { from?: unknown; to?: unknown } | undefined;
      rulers.set(e[1], [...(rulers.get(e[1]) ?? []), { id: r.id, ...(typeof q?.from === 'number' ? { from: q.from } : {}), ...(typeof q?.to === 'number' ? { to: q.to } : {}) }]);
    }
  }
  const authorities = JSON.parse(readFileSync(join(ROOT, 'schema', 'coin-authorities.json'), 'utf8')).states as Authority[];
  const problems = authorityProblems(authorities, states);
  if (problems.length) throw new Error(`schema/coin-authorities.json is not usable:\n  ${problems.join('\n  ')}`);

  // The stored photographs, by accession number: `museums/ans/images/1917.215.2692.obv.jpg`.
  const manifest = manifestFor(['museums/ans/']);
  const photos = new Map<string, string[]>();
  for (const path of manifest.keys()) {
    const m = /^museums\/ans\/images\/(.+)\.(obv|rev)\.jpe?g$/i.exec(path);
    if (m) photos.set(m[1]!, [...(photos.get(m[1]!) ?? []), m[2]!.toLowerCase()].sort());
  }

  const ctx: Context = {
    authorities, states: new Set(states.keys()),
    placeByGeonames: (id) => places.get(id) ?? undefined,
    rulersOf: (state) => rulers.get(state) ?? [],
    photos: (accession) => photos.get(accession) ?? [],
    refuse: (text) => (quranIn(text, true).length ? 'words of the Qur\'an' : findHonorific(text) ? 'a typed honorific' : undefined),
  };
  const run = new ObjectRun({ ...DEF, at: harvestMonth(manifest.values()) });
  const noRecord = new Map<string, number>();
  let legendsRefused = 0;
  for (const { data } of items) {
    const m = mapAns(data, ctx);
    if ('out' in m) {
      run.leftOut(m.out);
      if (m.state) noRecord.set(m.state, (noRecord.get(m.state) ?? 0) + 1);
      continue;
    }
    legendsRefused += m.legendsRefused;
    run.add(m.obj);
  }
  if (unreadable.length) console.log(`ans: ${unreadable.length} stored files could not be read`);
  run.finish();
  if (legendsRefused) console.log(`ans: ${legendsRefused} legends were not copied (words of the Qur'an or a typed honorific)`);
  const others = [...noRecord].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  if (others.length) console.log(`ans: states of the source that have no state record here: ${others.map(([name, c]) => `${name} (${c})`).join(', ')}`);
}

if (import.meta.main) main();
