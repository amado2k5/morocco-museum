// The museum in memory: every record, the edges in both directions, and what the build derives from them.
import { classFolders } from '../../tools/ingest/lib/jsonl.ts';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { middle } from './dates.ts';
import { cleanPicture } from './pictext.ts';
import { CHAPTERS, chapterForYear, type Chapter } from '../../tools/ingest/lib/chronology.ts';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { LINK_CLASSES, readLinks, type Link } from '../../tools/ingest/lib/pictures.ts';
import type { Rec } from '../../tools/ingest/lib/types.ts';
import { CLASS_INDEX } from './class-index.ts';
import { applyFloor, stepOver, type Lack } from './floor.ts';
import { applyProtection, readProtection } from './protection.ts';
import { rulesOnce } from './rule-years.ts';
import { sortKey } from './sort-key.ts';
import { loadStories, storyRecord, type Story } from './story.ts';
import { t } from './strings.ts';
import { rulerRules, succession } from './succession.ts';
import type { TextPage } from './texts.ts';

/** A record with the values the build adds. */
export type R = Rec & {
  cls: string;
  slug: string;
  /** The address of its page; for a record below the floor, the address of the page that has its row. */
  url: string;
  /** What the record lacks for a page of its own (site/lib/floor.ts). Absent: it has a page. */
  below?: Lack[];
  /** A key for sorting by name without regard to case or accents. */
  sort: string;
  /** Inbound edges: [predicate, id of the record that holds the edge, qualifiers]. */
  inb: [string, string, Record<string, unknown>?][];
  /** The chapter (period id) and how it was found: 'given', 'date' or 'kin'. */
  chapter?: string;
  /** The land id, and how it was found: 'given' (an edge of the record), 'province', 'place' (the place that holds it) or 'kin'. */
  land?: string;
  landBy?: 'given' | 'province' | 'place' | 'kin';
  /** The door id, for a monument or a place whose kind stands behind one of the eight doors. */
  door?: string;
  /** The administrative places that hold this record, from the region down (record ids). */
  within?: string[];
  /** The year used to put the record in time order. */
  ty?: number;
  /** Neighbours in time: earlier and later (record ids). */
  nb?: { e?: string; l?: string };
  /** How many of `src` are the record's own; the others came with the layer of the protected sites (protection.ts). */
  ownSrc?: number;
  /** The record on whose page a record below the floor is a row. None: the list of its class. */
  parent?: string;
};

/**
 * One of the fourteen lands (schema/lands.json). `provinces` holds the keys that `x.prov` of a place carries: the
 * Wikidata id of each province and prefecture of the land. The file gives each with its label, for the reader.
 */
export type Land = {
  id: string; order: number; quarter: string; label: string; short: string; note: string; provinces: string[];
  /** The place of the land on the tile map: column (0 is the west) and row (0 is the north). */
  tile: [number, number];
  /** Where the edge of the land is not sharp, in words. */
  soft?: string;
  /** True for the land whose pages carry the standing note on Western Sahara. */
  territory_note?: boolean;
};
/** One of the six quarters: a family of lands with one colour of the design system (`token`). */
export type Quarter = { id: string; label: string; token: string; glaze: string };
/** One of the eight doors (schema/doors.json). `kinds` are the kinds of monuments and places that stand behind it. */
export type Door = { id: string; order: number; label: string; plural: string; kinds: string[]; line: string; wikidata?: string; ar?: string; ar_latin?: string; ar_form?: string; ar_note?: string; ar_source?: { id: string; loc: string } };

/** One book that names a record: its source record, the volume and page of the best place, and the pages in all. */
export type LibraryHit = { s: string; v?: string | number; p?: number; n: number };

export type Store = {
  byId: Map<string, R>;
  byClass: Map<string, R[]>;
  chapters: Chapter[];
  lands: Land[];
  quarters: Quarter[];
  doors: Door[];
  /** Records of a chapter, of a land, of a crossing ("land|period") and of a door. Media and sources are left out. */
  inChapter: Map<string, R[]>;
  inLand: Map<string, R[]>;
  inCrossing: Map<string, R[]>;
  inDoor: Map<string, R[]>;
  /** The stories, by slug. Their records are in `byClass` under "story". */
  stories: Map<string, Story>;
  /** The prose of the pages, for the text search: each template hands in the text of the page that it makes. */
  texts: TextPage[];
  /** The pages of open books that name a record, by record (derived/library/, docs/engineering/10, section 7). */
  library: Map<string, LibraryHit[]>;
  schema: {
    classes: Record<string, { label: string; plural: string; hall: string; page: boolean }>;
    kinds: Record<string, Record<string, [string, string]>>;
    predicates: Record<string, { out: string; in: string; sym?: boolean }>;
    licences: Record<string, { label: string; copy: boolean; data?: boolean; url?: string; attribution?: boolean; share_alike?: boolean; note?: string; credit?: string; liability?: string; passes_on?: boolean }>;
  };
  site: Record<string, any>;
};

const DATA = join(ROOT, 'data');
const readJson = (...parts: string[]) => JSON.parse(readFileSync(join(ROOT, ...parts), 'utf8'));

export { sortKey };

/** Orders records for a list: the most important first, then by name. */
export function byImportance(a: R, b: R): number {
  return (a.imp ?? 3) - (b.imp ?? 3) || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : a.id < b.id ? -1 : 1);
}
export function byName(a: R, b: R): number {
  return a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
export function byTime(a: R, b: R): number {
  return (a.ty ?? 1e9) - (b.ty ?? 1e9) || byName(a, b);
}

// Classes that are part of the story (they appear in chapters, lands and crossings).
export const STORY_CLASSES = ['state', 'person', 'place', 'monument', 'object', 'event', 'work', 'topic', 'group', 'route'];
/** Whether the first and the last date of a record lie in two chapters. */
export function spansChapters(r: { start?: { y: number }; end?: { y: number } }): boolean {
  if (!r.start || !r.end) return false;
  return chapterForYear(r.start.y)?.id !== chapterForYear(r.end.y)?.id;
}
// Edges that pass a chapter or a land from one record to another when it has none of its own.
const KIN_TIME = ['under_state', 'in_reign_of', 'member_of', 'commissioned_by', 'founded_by', 'designed_by',
  'written_by', 'directed_by', 'composed_by', 'child_of', 'spouse_of', 'successor_of', 'part_of', 'held_office'];
const KIN_PLACE = ['located_in', 'found_at', 'occurred_at', 'made_in', 'minted_at', 'signed_at', 'born_in', 'buried_in', 'died_in', 'lived_in',
  'worked_in', 'part_of', 'founded_in', 'capital_of', 'seat_at', 'rose_in'];

/** The matches of the library: a line for each record that an open book names. */
function loadLibrary(byId: Map<string, R>): Map<string, LibraryHit[]> {
  const out = new Map<string, LibraryHit[]>();
  const dir = join(ROOT, 'derived', 'library');
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => /^[a-z]+-\d\d\.jsonl$/.test(x)).sort()) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
      if (!line) continue;
      const { id, hits } = JSON.parse(line) as { id: string; hits: LibraryHit[] };
      out.set(id, hits);
    }
  }
  return withFormerHits(out, byId.values());
}

/** A record names eight books at most (the matcher of the library set writes the list). */
const MAX_HITS = 8;
/** The matches of a former id belong to the record that carries it as an alias: the matches were made before the join. */
export function withFormerHits(hits: Map<string, LibraryHit[]>, recs: Iterable<Pick<R, 'id' | 'aliases'>>): Map<string, LibraryHit[]> {
  for (const r of recs) {
    for (const old of r.aliases ?? []) {
      const more = hits.get(old);
      if (!more) continue;
      const own = hits.get(r.id) ?? [];
      const books = new Set(own.map((h) => h.s));
      hits.set(r.id, [...own, ...more.filter((h) => !books.has(h.s))].slice(0, MAX_HITS));
      hits.delete(old);
    }
  }
  return hits;
}


/**
 * Gives the records the pictures of the link files (`derived/pictures/`, written by tools/ingest/pictures.ts).
 * The pictures that a record already names stay in front; a link to a record or a picture that does not exist,
 * or to a class that gets no pictures this way, does nothing (the check `licences` reports it).
 */
export function applyPictureLinks(byId: Map<string, Pick<R, 'id' | 'img'> & { cls: string }>, links: Link[]): number {
  let n = 0;
  for (const l of links) {
    const r = byId.get(l.id);
    if (!r || !LINK_CLASSES.includes(r.cls)) continue;
    const img = [...(r.img ?? [])];
    for (const m of l.img) if (byId.get(m)?.cls === 'media' && !img.includes(m)) img.push(m);
    if (img.length) { r.img = img; n++; }
  }
  return n;
}

/** Every record of the museum with what the pages need. `links`: the picture links; the linker itself asks for the museum without any. */
export function load(links: Link[] = readLinks()): Store {
  const byId = new Map<string, R>();
  const byClass = new Map<string, R[]>();
  const unnamed = new Set<string>();
  if (existsSync(DATA)) {
    for (const cls of classFolders(DATA)) { // data/_atlas/ and data/_imports/ hold no records
      const list: R[] = [];
      for (const f of readdirSync(join(DATA, cls)).sort()) {
        if (!f.endsWith('.jsonl')) continue;
        const text = readFileSync(join(DATA, cls, f), 'utf8');
        let start = 0;
        while (start < text.length) {
          let end = text.indexOf('\n', start);
          if (end === -1) end = text.length;
          if (end > start) {
            const r = JSON.parse(text.slice(start, end)) as R;
            r.cls = cls;
            r.slug = r.id.slice(cls.length + 1);
            r.url = `/${r.id}/`;
            if (cls === 'media') { const c = cleanPicture(r.label, r.desc); r.label = c.label; r.desc = c.desc; if (c.unnamed) unnamed.add(r.id); }
            r.sort = sortKey(r.label);
            r.inb = [];
            if (cls === 'person' && r.rel) r.rel = rulesOnce(r.rel);
            byId.set(r.id, r);
            list.push(r);
          }
          start = end + 1;
        }
      }
      list.sort(byName);
      byClass.set(cls, list);
    }
  }
  // A story is a file of content/, and not a line of data/: it gets its record here, so that the lists, the
  // search and the pages of the records that it names know it.
  const stories = new Map<string, Story>();
  const all = loadStories();
  // A story may name another story, also one that comes later in the list.
  const slugs = new Set(all.map((s) => `story/${s.slug}`));
  for (const s of all) {
    const r = storyRecord(s, (id) => byId.has(id) || slugs.has(id)) as R;
    r.cls = 'story';
    r.slug = s.slug;
    r.url = `/${r.id}/`;
    r.sort = sortKey(r.label);
    r.inb = [];
    if (byId.has(r.id)) throw new Error(`${s.file}: a record ${r.id} exists already`);
    byId.set(r.id, r);
    byClass.set('story', [...(byClass.get('story') ?? []), r].sort(byName));
    stories.set(s.slug, s);
  }
  applyPictureLinks(byId, links);
  applyProtection(byId, readProtection());
  // A picture whose source gave it a file name and nothing else takes the name of the record that it shows. One that
  // no record shows takes the words of the interface string `fig.unnamed`: a raw file name is never a caption.
  if (unnamed.size) {
    for (const r of byId.values()) {
      for (const id of r.img ?? []) if (unnamed.delete(id)) byId.get(id)!.label = r.label;
    }
    for (const id of unnamed) byId.get(id)!.label = t('fig.unnamed');
  }
  // Inbound edges, in the order of the ids of the records that hold them.
  for (const r of [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    for (const e of r.rel ?? []) byId.get(e[1])?.inb.push([e[0], r.id, e[2]]);
  }
  const landFile = readJson('schema', 'lands.json') as { lands: (Omit<Land, 'provinces'> & { provinces: { wikidata: string }[] })[]; quarters: Quarter[] };
  const lands: Land[] = landFile.lands.map((l) => ({ ...l, provinces: l.provinces.map((p) => p.wikidata) }));
  const store: Store = {
    byId, byClass, chapters: CHAPTERS, lands, quarters: landFile.quarters, doors: readJson('schema', 'doors.json').doors,
    inChapter: new Map(), inLand: new Map(), inCrossing: new Map(), inDoor: new Map(), stories, texts: [], library: loadLibrary(byId),
    schema: {
      classes: readJson('schema', 'classes.json').classes,
      kinds: readJson('schema', 'kinds.json').kinds,
      predicates: readJson('schema', 'predicates.json').predicates,
      licences: readJson('schema', 'licences.json').classes,
    },
    site: readJson('site', 'config', 'site.json'),
  };
  derive(store);
  return store;
}

/** The year that puts a record in time order: a person by the middle of the life, other records by their start. */
function timeYear(r: R): number | undefined {
  if (r.cls === 'person') {
    if (r.start && r.end) return Math.round((middle(r.start) + middle(r.end)) / 2);
    if (r.end) return middle(r.end) - 20;
    // "Born in the 20th century" is no reason to place a life after it.
    if (r.start) return middle(r.start) + (r.start.p === 'century' || r.start.p === 'millennium' ? 0 : 30);
    return undefined;
  }
  // "Before 1968" is the year in which a museum had the object, and not the age of the object.
  if (!r.start && r.end?.note === 'before' && r.end.y > 1800) return undefined;
  const d = r.start ?? r.end;
  return d && middle(d);
}

/**
 * The line of records that a visitor walks along with "Earlier" and "Later". The next painter is of use to the reader
 * of a painter's page, and the next name in a list of all people is not. A record with no line has no such step.
 */
export function timeLine(r: R): string | undefined {
  if (r.cls === 'event' || r.cls === 'state') return r.cls;
  if (r.cls === 'monument' || r.cls === 'work') return `${r.cls}|${r.kind}`;
  if (r.cls === 'person') {
    const work = r.facts?.find((f) => f.k === 'occupation')?.v;
    return typeof work === 'string' ? `person|${work.split(';')[0].trim().toLowerCase()}` : undefined;
  }
  // An object goes with the objects of its kind that come from the same place.
  const from = r.cls === 'object' ? r.rel?.find((e) => e[0] === 'found_at')?.[1] : undefined;
  return from ? `object|${r.kind}|${from}` : undefined;
}

/**
 * Neighbours in time: in the line of the record, the nearest year before its own and the nearest year after it. A
 * state has no neighbour by its years: only its own links say which state it came after (England is no successor of the Idrisids). Of
 * the records of one year the best known stands for the year. Two records of the same year are no earlier and no
 * later than each other. Rulers follow their succession, which `derive` lays over this (succession.ts).
 */
export function timeNeighbours(store: Pick<Store, 'byClass'>): void {
  const lines = new Map<string, R[]>();
  for (const cls of ['person', 'event', 'monument', 'object', 'work']) {
    for (const r of store.byClass.get(cls) ?? []) {
      const key = r.ty === undefined ? undefined : timeLine(r);
      if (key) { const l = lines.get(key); if (l) l.push(r); else lines.set(key, [r]); }
    }
  }
  for (const list of lines.values()) {
    const years = new Map<number, R>();
    for (const r of list) { const best = years.get(r.ty!); if (!best || byImportance(r, best) < 0) years.set(r.ty!, r); }
    const order = [...years.keys()].sort((a, b) => a - b);
    const at = new Map(order.map((y, i) => [y, i]));
    for (const r of list) {
      const i = at.get(r.ty!)!;
      const nb = (r.nb ??= {});
      if (i > 0) nb.e = years.get(order[i - 1])!.id;
      if (i < order.length - 1) nb.l = years.get(order[i + 1])!.id;
    }
  }
}

/** The rows of the page of a record, or of the list of a class (its address): the records below the floor that have it as their parent. */
export function rowsOf(store: Pick<Store, 'byId'>, parent: string): R[] {
  let map = ROWS.get(store);
  if (!map) {
    map = new Map();
    for (const r of store.byId.values()) if (r.below) { const k = r.parent ?? CLASS_INDEX[r.cls]!; const l = map.get(k); if (l) l.push(r); else map.set(k, [r]); }
    for (const l of map.values()) l.sort((a, b) => STORY_CLASSES.indexOf(a.cls) - STORY_CLASSES.indexOf(b.cls) || byTime(a, b));
    ROWS.set(store, map);
  }
  return map.get(parent) ?? [];
}
const ROWS = new WeakMap<object, Map<string, R[]>>();

function derive(store: Store): void {
  const { byId } = store;
  const all = [...byId.values()];
  const provLand = new Map<string, string>();
  for (const land of store.lands) {
    for (const p of land.provinces) {
      if (provLand.has(p)) throw new Error(`schema/lands.json: the province ${p} belongs to two lands`);
      provLand.set(p, land.id);
    }
  }

  // Time: the chapter given by the record, else by its dates.
  for (const r of all) {
    r.ty = timeYear(r);
    if (r.cls === 'period') { r.chapter = r.id; continue; }
    const given = r.rel?.find((e) => e[0] === 'in_period')?.[1];
    if (given && byId.has(given)) { r.chapter = given; continue; }
    if (r.ty !== undefined) r.chapter = chapterForYear(r.ty)?.id;
  }
  // Place: the land given by the record, by its province, or by the place it lies in.
  const landOf = (r: R, depth = 0): [string, R['landBy']] | undefined => {
    if (r.land) return [r.land, r.landBy];
    if (r.cls === 'land') return [r.id, 'given'];
    const given = r.rel?.find((e) => e[0] === 'in_land')?.[1];
    if (given) return [given, 'given'];
    const prov = typeof r.x?.prov === 'string' ? provLand.get(r.x.prov as string) : undefined;
    if (prov) return [prov, 'province'];
    if (depth > 6) return undefined;
    for (const e of r.rel ?? []) {
      if (e[0] !== 'located_in' && e[0] !== 'part_of') continue;
      const t = byId.get(e[1]);
      if (!t || (t.cls !== 'place' && t.cls !== 'monument')) continue;
      const found = landOf(t, depth + 1);
      if (found) return [found[0], 'place'];
    }
    return undefined;
  };
  for (const r of all) {
    // A person or event can also have a land stated directly by its source.
    const hasLand = r.rel?.some((e) => e[0] === 'in_land');
    if (r.cls !== 'place' && r.cls !== 'monument' && r.cls !== 'land' && !hasLand) continue;
    const found = landOf(r);
    if (found) { r.land = found[0]; r.landBy = found[1]; }
  }
  // The door of a monument or a place: its kind stands behind one of the eight doors.
  const kindDoor = new Map<string, string>();
  for (const d of store.doors) for (const k of d.kinds) kindDoor.set(k, d.id);
  for (const r of all) if (r.cls === 'monument' || r.cls === 'place') { const d = kindDoor.get(r.kind); if (d) r.door = d; }
  // What a record has not, it may take from its kin: an object from its findspot, a person from the dynasty.
  for (let pass = 0; pass < 2; pass++) {
    for (const r of all) {
      if (!STORY_CLASSES.includes(r.cls)) continue;
      if (!r.chapter) {
        for (const e of r.rel ?? []) {
          if (!KIN_TIME.includes(e[0])) continue;
          const kin = byId.get(e[1]);
          // An office that lasted through more than one chapter ("sultan of Morocco") says nothing about the chapter
          // of one who held it, and a script of two thousand years nothing about one text in it.
          if (['held_office', 'part_of'].includes(e[0]) && kin && spansChapters(kin)) continue;
          const c = kin?.chapter;
          if (c) { r.chapter = c; break; }
        }
      }
      if (!r.land && r.cls !== 'place') {
        for (const e of r.rel ?? []) {
          // A link that its source calls doubtful files nobody under a land.
          if (!KIN_PLACE.includes(e[0]) || e[2]?.cert === 'low confidence') continue;
          const c = byId.get(e[1])?.land;
          if (c) { r.land = c; r.landBy = 'kin'; break; }
        }
      }
    }
  }
  // The lists of each chapter, each land, each crossing and each door.
  const push = (m: Map<string, R[]>, k: string, r: R) => { const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); };
  for (const r of all) {
    if (r.door) push(store.inDoor, r.door, r);
    if (!STORY_CLASSES.includes(r.cls)) continue;
    if (r.chapter) push(store.inChapter, r.chapter, r);
    if (r.land) push(store.inLand, r.land, r);
    if (r.chapter && r.land) push(store.inCrossing, `${r.land}|${r.chapter}`, r);
  }
  for (const m of [store.inChapter, store.inLand, store.inCrossing, store.inDoor]) for (const l of m.values()) l.sort(byImportance);

  timeNeighbours(store);
  for (const r of all) {
    const before = r.rel?.find((e) => e[0] === 'successor_of' || e[0] === 'follows')?.[1];
    if (before && byId.has(before)) {
      (r.nb ??= {}).e = before;
      (byId.get(before)!.nb ??= {}).l = r.id;
    }
  }
  // The rulers follow each other in the order of their rule (succession.ts): no other line in time says more of them.
  const rules = rulerRules(ROOT, store.chapters);
  const isHouse = (id: string) => rules.houses.includes(id);
  for (const [id, nb] of succession(store.byClass.get('person') ?? [], rules, isHouse, () => undefined)) {
    const r = byId.get(id)!;
    // The one ruler of a state beside the line (the zawiya of Dila) keeps the ruler before whom the source names. Nobody
    // else stands in: a pasha of the same years is no step from the president of the Rif.
    const named = nb.e || nb.l ? undefined : r.rel?.find((e) => e[0] === 'successor_of' && byId.has(e[1]))?.[1];
    r.nb = { ...(r.nb ?? {}), e: nb.e ?? named, l: nb.l };
  }

  // The administrative places that hold a place or a monument: the chain of "located in", from the top down.
  const RANK: Record<string, number> = { region: 5, province: 4, prefecture: 4, cercle: 3, commune: 2, arrondissement: 2, caidat: 2 };
  for (const r of all) {
    if (r.cls !== 'place' && r.cls !== 'monument') continue;
    const chain: string[] = [];
    // The commune before the city, the city before the province: the most exact holder first.
    const rank = (x: R): number => RANK[x.kind] ?? 1;
    let at: R | undefined = r;
    for (let depth = 0; at !== undefined && depth < 6; depth++) {
      const holders: R[] = [];
      for (const e of at.rel ?? []) {
        if (e[0] !== 'located_in' && e[0] !== 'part_of') continue;
        const x: R | undefined = byId.get(e[1]);
        if (x && x.cls === 'place' && x !== r && !chain.includes(x.id)) holders.push(x);
      }
      holders.sort((a: R, b: R) => rank(a) - rank(b));
      at = holders[0];
      if (at) chain.unshift(at.id);
    }
    if (chain.length) r.within = chain;
  }
  applyFloor(store);
  stepOver(store.byId);
}
