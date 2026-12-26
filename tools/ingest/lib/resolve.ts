// Links a name in the words of a source to a record of this museum: a place, a monument, a person or a state, and
// the name of a reign to a ruler.
//
// The index is built from the records that are in `data/` when a tool runs. A place that has no record today gets
// its edge on the first run after its record arrives, with no change to this code. The resolver is conservative:
// it links a name only when one record answers to it. Everything it cannot link is counted, and the tools write
// the counts to a work file for a person to read.
//
// This file holds no table of a museum and no table of a country. A tool that reads a source brings the spellings
// of that source with it (see `Spellings`). The reading of a findspot (country, region, site, part of a site) is
// written with the set that brings the objects: it needs the places of the country and the words of its sources.
import { ruleFile } from './rule.ts';
import type { Rec } from './types.ts';

/**
 * A name in the form that is compared: no marks, no quotes, lower case, hyphens as spaces, no Arabic article
 * ("el-", "al-" and the forms it takes before sun letters), and one spelling for common words of place names
 * that the sources write in several ways ("Djebel", "Jbel" and "Jabal"; "Oued" and "Wadi"; "Ksar" and "Qsar").
 */
export function normName(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[ʿʾʻʼ'’‘`´"“”]/g, '')
    .replace(/[-–—_/.,;:()[\]?]/g, ' ')
    .replace(/\b(?:el|al|il|the|ed|er|es|esh|ash|ad|ar|az|en|et|ez)\b/g, ' ')
    .replace(/\b(?:jabal|jbel|djebel|gebel)\b/g, 'jebel').replace(/\b(?:wadi|wady|wad)\b/g, 'oued')
    .replace(/\b(?:qsar|kasr|qasr)\b/g, 'ksar').replace(/\b(?:shaykh|sheik|shaikh|cheikh)\b/g, 'sheikh')
    .replace(/\b(?:mulay|mawlay)\b/g, 'moulay').replace(/\babou\b/g, 'abu').replace(/\b(?:tall|tel)\b/g, 'tell')
    .replace(/\bsaint\b/g, 'st')
    .replace(/\s+/g, ' ').trim();
}

/**
 * What the index knows of a record. `tier` says how well the record is known as a site: 0 for a monument and for
 * a place that the Pleiades gazetteer of the ancient world or its own kind marks as ancient, 1 for a place with
 * an article in the English Wikipedia or of a kind that is not a small settlement, 2 for a village, a douar, a
 * hamlet or a quarter that only the administrative list, GeoNames or a bare Wikidata entry knows.
 */
export type Hit = { id: string; cls: string; kind: string; imp: number; ruler: boolean; tier: 0 | 1 | 2; geo?: [number, number] };
type Entry = { hit: Hit; /** The name is the label of the record, not one of its other names. */ label: boolean };
export type Answer = { id?: string; why: 'ok' | 'none' | 'ambiguous'; ids?: string[] };

const LATIN = /^[\u0000-\u024f\u1e00-\u1eff\u02b0-\u02ff\u2010-\u201f]+$/;
const RULER_WORDS = /\b(?:king|queen|emperor|empress|sultan|caliph|emir|amir|ruler|viceroy|wali)\b/i;
// "Queen consort", "prince, eldest son of the sultan": the word of rule names the husband or the father. Such a
// person is a ruler only where the record gives an office of rule.
const OF_THE_HOUSE = /\bqueen consort\b|\bprince\b|\bson of (?:the |an? )?(?:king|sultan|emir|amir|caliph|emperor)\b/i;
let listed: Set<string> | undefined;
/** The offices of rule of schema/rulers.json. */
const listedOffices = (): Set<string> => (listed ??= new Set(ruleFile().offices.map((o) => o.id)));

function isRuler(r: Rec, offices: { has(id: string): boolean }): boolean {
  const rel = r.rel ?? [];
  if (rel.some((e) => e[0] === 'ruler_of' || (e[0] === 'held_office' && offices.has(e[1])))) return true;
  if (OF_THE_HOUSE.test(r.desc ?? '')) return false;
  return RULER_WORDS.test(r.desc ?? '') || rel.some((e) => e[0] === 'member_of' && /^state\/.*dynasty/.test(e[1]));
}
export const INDEXED = ['place', 'monument', 'person', 'state'];
// Kinds of place that are small settlements of today. One of them is a known site only on other evidence.
const SMALL_PLACE = new Set(['village', 'douar', 'hamlet', 'settlement', 'quarter']);

function tierOf(cls: string, r: Rec): 0 | 1 | 2 {
  if (cls !== 'place') return 0;
  const ext = r.ext ?? {};
  if (ext.pleiades || /^ancient/.test(r.kind)) return 0;
  if (ext.enwiki || !SMALL_PLACE.has(r.kind)) return 1;
  return 2;
}

export class NameIndex {
  private map = new Map<string, Entry[]>();
  /** The records that a record is part of or lies in. */
  private parents = new Map<string, string[]>();
  private geos = new Map<string, [number, number]>();
  private kinds = new Map<string, string>();

  /**
   * Builds the index from records. Only places, monuments, persons and states are read. `offices` are the offices
   * of rule: a person who held one is a ruler. Without it the list of schema/rulers.json is read.
   */
  static fromRecords(recs: Iterable<Rec>, offices: { has(id: string): boolean } = listedOffices()): NameIndex {
    const ix = new NameIndex();
    for (const r of recs) {
      const cls = r.id.slice(0, r.id.indexOf('/'));
      if (!INDEXED.includes(cls)) continue;
      const geo = Array.isArray(r.geo) && r.geo.length === 2 ? r.geo : undefined;
      const hit: Hit = {
        id: r.id, cls, kind: r.kind, imp: r.imp ?? 3,
        ruler: cls === 'person' && isRuler(r, offices),
        tier: tierOf(cls, r), ...(geo ? { geo } : {}),
      };
      if (geo) ix.geos.set(r.id, geo);
      const names = new Set<string>([r.label]);
      for (const n of r.names ?? []) if (n.t && (n.lang.startsWith('en') || LATIN.test(n.t))) names.add(n.t);
      const labels = new Set([r.label, r.label.replace(/\s*\([^)]*\)\s*/g, ' ').trim()]);
      // The title of the article in the English Wikipedia is a name under which the record is well known, so it
      // counts as a label: a village of today often has its article under the name of the ancient town on its ground.
      const wiki = r.ext?.enwiki;
      if (wiki && cls !== 'person') { names.add(wiki); labels.add(wiki); labels.add(wiki.replace(/\s*\([^)]*\)\s*/g, ' ').trim()); }
      ix.kinds.set(r.id, r.kind);
      for (const n of [...names]) {
        // "Chellah (Sala Colonia)": the name without the part in brackets is a name too.
        const bare = n.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
        if (bare && bare !== n) names.add(bare);
        // "Name/Other name": a gazetteer writes two names of one place with a stroke between them.
        if (cls !== 'person' && n.includes('/')) for (const part of n.split('/')) if (part.trim().length > 2) names.add(part.trim());
      }
      for (const n of names) ix.add(n, hit, labels.has(n));
      const up = (r.rel ?? []).filter((e) => e[0] === 'part_of' || e[0] === 'located_in').map((e) => e[1]);
      if (up.length) ix.parents.set(r.id, up);
    }
    return ix;
  }

  add(name: string, hit: Hit, label = true): void {
    const k = normName(name);
    if (!k) return;
    const list = this.map.get(k) ?? [];
    const old = list.find((e) => e.hit.id === hit.id);
    if (old) old.label ||= label;
    else list.push({ hit, label });
    this.map.set(k, list);
  }

  /** Every record that answers to a name among the given classes, with whether the name is its label. */
  all(name: string, classes: string[], only?: (h: Hit) => boolean): { hit: Hit; label: boolean }[] {
    return (this.map.get(normName(name)) ?? []).filter((e) => classes.includes(e.hit.cls) && (!only || only(e.hit)));
  }

  /** The point of a record: its own, or that of the first record it is part of that has one (four steps at most). */
  point(id: string): [number, number] | undefined {
    let level = [id];
    for (let depth = 0; depth < 5 && level.length; depth++) {
      for (const x of level) { const g = this.geos.get(x); if (g) return g; }
      level = level.flatMap((x) => this.parents.get(x) ?? []);
    }
    return undefined;
  }

  /** The kind of a record of the index. */
  kindOf(id: string): string | undefined {
    return this.kinds.get(id);
  }

  /** The records that a record is directly part of or lies in. */
  parentsOf(id: string): string[] {
    return this.parents.get(id) ?? [];
  }

  /** True when `id` is `ancestor` or is part of it, directly or through at most four steps. */
  within(id: string, ancestor: string): boolean {
    let level = [id];
    for (let depth = 0; depth < 5 && level.length; depth++) {
      if (level.includes(ancestor)) return true;
      level = level.flatMap((x) => this.parents.get(x) ?? []);
    }
    return false;
  }

  /**
   * The one record that answers to a name among the given classes. When several records share the name, a
   * record whose label is the name wins over a record that only lists it among its other names; then the class
   * that stands first in `classes` wins, then a ruler (for persons), then the one record of the highest
   * importance. If that still leaves more than one, the answer is "ambiguous" and nothing is linked.
   */
  one(name: string, classes: string[], only?: (h: Hit) => boolean): Answer {
    const entries = (this.map.get(normName(name)) ?? []).filter((e) => classes.includes(e.hit.cls) && (!only || only(e.hit)));
    if (entries.length === 0) return { why: 'none' };
    const byLabel = entries.filter((e) => e.label);
    let hits = (byLabel.length ? byLabel : entries).map((e) => e.hit);
    if (hits.length > 1) {
      const cls = classes.find((c) => hits.some((h) => h.cls === c));
      hits = hits.filter((h) => h.cls === cls);
    }
    if (hits.length > 1 && hits.some((h) => h.ruler)) hits = hits.filter((h) => h.ruler);
    if (hits.length > 1) {
      const top = Math.min(...hits.map((h) => h.imp));
      hits = hits.filter((h) => h.imp === top);
    }
    if (hits.length === 1) return { id: hits[0].id, why: 'ok' };
    return { why: 'ambiguous', ids: hits.map((h) => h.id).sort() };
  }
}

// ── Reigns ───────────────────────────────────────────────────────────────────────────────────

/**
 * The spellings of one source. `names` gives, for a name as the source writes it, the names under which a record
 * of this museum may be known. `first` gives spellings of the first word of a name, each with the spelling that
 * the records use: a pattern and what stands in its place. A tool that reads a source keeps this table beside
 * its own code, and each row has a record of the source as its evidence.
 */
export type Spellings = { names: Record<string, string[]>; first: [RegExp, string][] };
const NO_SPELLINGS: Spellings = { names: {}, first: [] };

/** The names under which a ruler may be known: the name itself, its entry in the table, and its usual spelling. */
export function rulerNames(name: string, spellings: Spellings = NO_SPELLINGS): string[] {
  const table = new Map(Object.entries(spellings.names).map(([k, v]) => [normName(k), v]));
  const out: string[] = [];
  const push = (n: string) => { for (const x of table.get(normName(n)) ?? [n]) if (!out.includes(x)) out.push(x); };
  push(name);
  for (const [re, to] of spellings.first) if (re.test(name)) push(name.replace(re, to));
  return out;
}

/**
 * The rulers named in a reign text. "Joint reign of A and B" gives both names; "reign of A–Early Joint reign"
 * gives A. `uncertain` is true when the source hedges ("possibly", "or later", a question mark, "or" between
 * two names).
 */
export function reignNames(text: string | undefined): { names: string[]; uncertain: boolean } {
  if (!text) return { names: [], uncertain: false };
  const uncertain = /\?|\b(?:possibly|probably|perhaps|likely|or|at earliest|slightly)\b/i.test(text);
  const cleaned = text
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(?:the |early |late |later |mid-?|middle |sole |joint |co-?)?(?:reigns?|regency|coregency|pontificate|time|years?(?: \d+)?) of\b/gi, ' ')
    .replace(/\b(?:early|late|later|mid|middle|sole|joint reign|joint|reign|possibly|probably|perhaps|likely|slightly|after|before|the death|death|at earliest|or later|or earlier|or slightly later|king|queen|sultan|caliph|emir|emperor|year \d+|of)\b/gi, ' ')
    .replace(/\?/g, ' ');
  const names = cleaned.split(/\s*(?:–|—|-(?=[A-Z])|,|;|\/|\band\b|\bor\b|\bto\b)\s*/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => /^[A-Z]/.test(s) && s.length > 2);
  return { names: [...new Set(names)], uncertain };
}

/** The ruler record for a name as a source writes it. Only a person whose record says that they ruled is taken. */
export function resolveRuler(ix: NameIndex, name: string, spellings: Spellings = NO_SPELLINGS): Answer {
  let last: Answer = { why: 'none' };
  for (const n of rulerNames(name, spellings)) {
    const a = ix.one(n, ['person'], (h) => h.ruler);
    if (a.id) return a;
    if (a.why === 'ambiguous') last = a;
  }
  return last;
}
