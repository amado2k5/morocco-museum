// The records of islam.museum in this museum (decision D73): what a record says there stands here unchanged, and what
// this museum adds stands after it and is listed in `x.joined`. The tool (tools/ingest/islam-museum.ts), the writer of
// the shards (jsonl.ts) and the check `im` (tools/check/im.ts) share these rules. Everything here is pure, except the
// two readers of the work folder at the end.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { hasYears, isRule } from '../../../site/lib/rule-years.ts';
import { SENTENCE } from '../../check/ledes.ts';
import { chapterForDate, COARSE, shortDate } from './chronology.ts';
import { linkWords } from './house-style.ts';
import { readJsonl } from './jsonl.ts';
import { outsideLife } from './odd-facts.ts';
import { chapterInOffice, type OfficeDates } from './rule.ts';
import { related } from './names-guard.ts';
import { firstSentence } from './sentence.ts';
import { imPlacesOfFixes } from './fixes.ts';
import { livingForPictures } from './living.ts';
import { stateInSentence } from './states.ts';
import type { DateV, Fact, Name, Rec, Rel, Src } from './types.ts';

/** A record of islam.museum as tools/ingest/im_export.py writes it. */
export type Im = Record<string, any> & { id: string; class: string };
/** What a link of such a record leads to. */
export type Target = { id: string; label: { en?: string; ar?: string }; status?: string; ext?: Record<string, string> };

/** Class there → class here. A class that is not named is not imported. */
export const CLASS: Record<string, string> = {
  person: 'person', place: 'place', object: 'object', event: 'event', work: 'work', group: 'group', source: 'source',
  building: 'monument', polity: 'state', concept: 'topic',
};
/** Who made the text of the record. It is islam.museum, and never a tool of this museum. */
export const IM_PROV = { by: 'islam.museum', v: 1 };
export const IM_SOURCE = 'source/islam-museum';
const OWN_SOURCE = 'source/morocco-museum';
/** The address of a record at islam.museum: the language, the class there and the slug. */
export const imAddress = (id: string): string => `https://islam.museum/en/${id}/`;

/** Relation there → predicate here. A relation that is not named stays a fact with the label of the other record. */
export const PRED: Record<string, string> = {
  about: 'about', lived_in: 'lived_in', authored: 'author_of', participated_in: 'participated_in', born_in: 'born_in',
  died_in: 'died_in', had_participant: 'had_participant', occurred_at: 'occurred_at', related_to: 'related_to',
  during_reign: 'in_reign_of', student_of: 'student_of', buried_in: 'buried_in', wrote_in: 'worked_in',
  traveled_to: 'travelled_to', located_in: 'located_in', ruler_of: 'ruler_of', ruled_over: 'ruler_of', child_of: 'child_of',
  patron_of: 'patron_of', member_of: 'member_of', built: 'built', part_of: 'part_of', sibling_of: 'sibling_of',
  successor_of: 'successor_of', teacher_of: 'teacher_of', founded_by: 'founded_by', depicts: 'depicts',
  spouse_of: 'spouse_of', founder_of: 'founder_of', capital_of: 'capital_of', commissioned: 'commissioned',
  built_by: 'designed_by', commissioned_by: 'commissioned_by', written_by: 'written_by', influenced_by: 'influenced_by',
  site_of: 'occurred_at',
};
/** The words of a relation that stays a fact, where the predicate read as words would say something else. */
const SAID: Record<string, string> = { author_of: 'author of', in_reign_of: 'in the reign of' };
/** The mark of a link that ties nothing: a link of "medium" confidence is shown with its mark, and still ties. */
const LOW = 'low confidence';
const words = (type: string): string => SAID[PRED[type] ?? ''] ?? (PRED[type] ?? type).replace(/_/g, ' ');

const KIND: Record<string, Record<string, string>> = {
  event: { other: 'event', 'law-enacted': 'law', campaign: 'military-operation', 'civil-war': 'war' },
  monument: { other: 'building', fort: 'fortress', khan: 'funduq', caravanserai: 'funduq', bazaar: 'souk' },
  work: { other: 'work' }, topic: { scientific: 'science' }, state: { polity: 'state' }, group: { group: 'institution' }, object: { object: 'artefact' },
  source: { web: 'web-page', webpage: 'web-page', website: 'web-page', source: 'document', report: 'document',
    'article-journal': 'article', chapter: 'book', video: 'film', broadcast: 'audio', legislation: 'document' },
};
const PLAIN_KIND: Record<string, string> = { event: 'event', monument: 'building', work: 'work', topic: 'concept', state: 'state',
  source: 'document', group: 'institution', object: 'artefact', person: 'person', place: 'settlement' };
/** The kind of schema/kinds.json for a kind of islam.museum; the plain kind of the class where the list has no such kind. */
export function kindOf(cls: string, raw: unknown, kinds: Record<string, Record<string, unknown>>): string {
  const k = String(raw ?? '').replace(/_/g, '-');
  const mapped = KIND[cls]?.[k] ?? k;
  return kinds[cls]?.[mapped] ? mapped : PLAIN_KIND[cls]!;
}

/**
 * A date of islam.museum (EDTF). The year of the Hijra, two years where the source gives two, and the word "debated"
 * stand in the note. The long note there tells how the date was found; it stays there, behind the link.
 */
export function dateOf(v: any): DateV | undefined {
  if (!v || typeof v !== 'object' || typeof v.edtf !== 'string') return undefined;
  const text = v.edtf.trim();
  const about = text.includes('~');
  const [one, two] = text.replace(/~/g, '').split('/');
  const m = /^(-?\d{1,4}|\d{3}X)(?:-(\d\d))?(?:-(\d\d))?$/.exec(one!);
  if (!m || Number(m[1]) === 0) return undefined;
  const out: DateV = { y: Number(m[1]!.replace('X', '0')) };
  if (m[2]) out.m = Number(m[2]);
  if (m[3]) out.d = Number(m[3]);
  out.p = about ? 'circa' : m[1]!.endsWith('X') ? 'decade' : m[3] ? 'day' : m[2] ? 'month' : 'year';
  // "About May 1465" is about the year 1465 for the page and its chapter, and the note keeps the month.
  const near = about && m[2] ? `about ${out.d ? `${out.d} ` : ''}${shortDate({ y: out.y, m: out.m! })}` : '';
  if (about) { delete out.m; delete out.d; }
  if (v.calendar === 'julian') out.cal = 'julian';
  const note = [
    near,
    two !== undefined ? `${text.replace('/..', ' or later').replace('/', ' or ')}` : '',
    typeof v.hijri === 'string' && /\d/.test(v.hijri) ? `AH ${v.hijri.replace(/^0+/, '').split('-')[0]!.replace('~', ' (about)')}` : '',
    v.status === 'debated' ? 'debated' : '',
  ].filter(Boolean).join('; ');
  if (note) out.note = note;
  return out;
}

/** The record of this museum that an id of islam.museum is: a record that is copied, or one that is the same thing. */
export type Resolve = (imId: string) => string | undefined;

/**
 * Finds the record of this museum for an id of islam.museum: the copy of it, or the record with the same Wikidata id, or
 * with the same id in GeoNames. The same slug alone proves nothing: two museums can give one slug to two things.
 */
export function resolver(recs: Iterable<Pick<Rec, 'id' | 'ext' | 'own' | 'x'>>, targets: Map<string, Target>, aliases: Map<string, string> = new Map(), former: Map<string, string> = new Map(), byHand: Map<string, string> = imPlacesOfFixes()): Resolve {
  const byIm = new Map<string, string>();
  const byKey = new Map<string, string>();
  const there = new Set<string>();
  for (const r of recs) {
    const id = former.get(r.id) ?? r.id;
    there.add(id);
    if (r.own === 'im' && r.ext?.im) byIm.set(r.ext.im, id);
    for (const k of ['wikidata', 'geonames']) {
      const v = r.ext?.[k];
      if (v && !(k === 'wikidata' && r.x?.apart) && (!byKey.has(`${k}:${v}`) || r.own === 'im')) byKey.set(`${k}:${v}`, id);
    }
  }
  /** A place there is no state here: the country Morocco of islam.museum is the land in all times, and the state of that entity began in 1956. */
  const fits = (imId: string, id: string | undefined) => (id?.startsWith('state/') && imId.startsWith('place/') ? undefined : id);
  return (given) => {
    const imId = targets.has(given) || byIm.has(given) ? given : aliases.get(given) ?? given;
    const ext = targets.get(imId)?.ext;
    const hand = byHand.get(imId);
    return byIm.get(imId) ?? (hand && there.has(hand) ? hand : undefined) ?? fits(imId, (ext?.wikidata ? byKey.get(`wikidata:${ext.wikidata}`) : undefined) ?? (ext?.geonames ? byKey.get(`geonames:${ext.geonames}`) : undefined));
  };
}

export type Context = {
  /** The commit of islam.museum that the copy was made from. */
  commit: string;
  resolve: Resolve;
  targets: Map<string, Target>;
  kinds: Record<string, Record<string, unknown>>;
  /** True when the museum has the source record, or is about to write it. */
  hasSource: (id: string) => boolean;
  /** Sources that only people who may be living cite (`quietSources`). */
  quiet?: ReadonlySet<string>;
};

/**
 * The sources that no record cites but those of people who may be living. islam.museum's text on such a page tells what the page says of the
 * person, faith, family and accusations too, and this museum tells of a living person an office, a work, sport or the arts (docs/editorial/frames.md,
 * frame 7). Such a source stands here with its label, its address and its date, and without that text (decision D73, point 8).
 */
export function quietSources(recs: Iterable<Rec>): Set<string> {
  const living = new Set<string>(), others = new Set<string>();
  for (const r of recs) {
    if (r.id.startsWith('source/')) continue;
    const to = r.id.startsWith('person/') && livingForPictures(r) ? living : others;
    for (const s of r.src ?? []) to.add(s.id);
    for (const m of String(r.x?.summary ?? '').matchAll(/\{cite:([a-z0-9-]+)/g)) to.add(`source/${m[1]}`);
  }
  return new Set([...living].filter((s) => !others.has(s)));
}

/**
 * The line under the name: the first sentence of the text, whole. A first sentence that would be cut, or that is no
 * sentence of the house style ("al-Mas'udi's Meadows of Gold; a source."), gives no line; the text itself always stands.
 */
const line = (text: string): string | undefined => {
  const s = firstSentence(linkWords(text));
  // Two full stops at the end are a cut that islam.museum made in its own text.
  return SENTENCE.test(s) && !/\.\.["'”’)]*$/.test(s) ? s : undefined;
};

const string = (v: unknown): string => (typeof v === 'string' ? v.replace(/[\u2066-\u2069]/g, '').trim() : '');

/**
 * The record as islam.museum has it, in the shape of this museum, under the id `id`: label, names, dates, text and
 * links. Nothing of this museum is in it, so the check can make it again from the copy and compare.
 * A link to a record that this museum does not have is a fact with the label of that record.
 */
export function baseRecord(im: Im, id: string, c: Context): Rec {
  const cls = id.slice(0, id.indexOf('/'));
  if (cls === 'source') return sourceRecord(im, id, c);
  const src: Src[] = [{ id: IM_SOURCE, loc: im.id, url: imAddress(im.id), at: c.commit }];
  const at = new Map<string, number>();
  // A date can name a source that the list of the record does not have.
  const ofDates = [im.born, im.died, im.date?.start, im.date?.end, im.date, im.start, im.end].flatMap((d: any) => (Array.isArray(d?.sources) ? d.sources as string[] : []));
  for (const s of [...((im.sources ?? []) as string[]), ...ofDates]) if (!at.has(s) && c.hasSource(s)) at.set(s, src.push({ id: s }) - 1);
  const cite = (list: unknown): number => (Array.isArray(list) ? list.map((s) => at.get(s)).find((n) => n !== undefined) : undefined) ?? 0;

  /** A date with the first source that the date itself names there. Where it names none, the museum has the value from the record of islam.museum itself, and says so. */
  const dated = (v: any): DateV | undefined => {
    const d = dateOf(v);
    const s = Array.isArray(v?.sources) ? v.sources.map((x: string) => at.get(x)).find((n: number | undefined) => n !== undefined) : undefined;
    return d && { ...d, s: s ?? src.findIndex((x) => x.id === IM_SOURCE) };
  };

  const names: Name[] = [];
  if (string(im.label?.ar)) names.push({ t: string(im.label.ar), lang: 'ar', s: 0 });
  for (const n of (im.names ?? []) as any[]) {
    const t = string(typeof n === 'string' ? n : n?.value);
    if (!t) continue;
    const lang = typeof n?.lang === 'string' ? n.lang : /[\u0600-\u06ff]/.test(t) ? 'ar' : 'en';
    names.push({ t, lang, type: n?.kind === undefined || n.kind === 'alternate' ? 'variant' : String(n.kind), s: 0 });
  }

  const rel: Rel[] = [];
  const facts: Fact[] = [];
  // The plain words of a life ("scholar", "sultan"). The links to the records of jobs there stay there.
  for (const o of (im.roles ?? []) as unknown[]) if (typeof o === 'string') facts.push({ k: 'occupation', v: o.replace(/[_-]/g, ' '), s: 0 });
  const link = (type: string, to: unknown, sources?: unknown, confidence?: unknown) => {
    if (typeof to !== 'string' || !/^[a-z]+\/[a-z0-9-]+$/.test(to)) return;
    const pred = PRED[type];
    const target = pred ? c.resolve(to) : undefined;
    const s = cite(sources);
    // What islam.museum itself calls "medium" (most often "pending a second source") or "low" is said on the page.
    const cert = confidence === 'low' ? LOW : confidence === 'medium' ? 'medium confidence' : undefined;
    // Said twice, once with a doubt: the link that has no doubt stands.
    if (pred && target) {
      if (target === id) return;
      const there = rel.find((r) => r[0] === pred && r[1] === target);
      if (!there) rel.push([pred, target, { s, ...(cert ? { cert } : {}) }]);
      else if (!cert && there[2]?.cert) there[2] = { s };
      return;
    }
    const label = string(c.targets.get(to)?.label.en) || string(c.targets.get(to)?.label.ar);
    if (!label) return;
    const same = facts.find((f) => f.k === words(type) && String(f.v).replace(/ \((?:low|medium) confidence\)$/, '') === label);
    if (!same) facts.push({ k: words(type), v: `${label}${cert ? ` (${cert})` : ''}`, s });
    else if (!cert && same.v !== label) { same.v = label; same.s = s; }
  };
  for (const r of (im.relations ?? []) as any[]) link(String(r?.type), r?.target, r?.sources, r?.confidence);
  link('commissioned_by', im.patron);
  link('located_in', im.location);
  for (const a of (im.authors ?? []) as any[]) link('written_by', typeof a === 'string' ? a : a?.id);

  const date = im.date ?? {};
  const start = dated(im.born ?? date.start ?? (typeof date.edtf === 'string' ? date : undefined) ?? im.built ?? im.start ?? im.founded ?? im.composed);
  const end = dated(im.died ?? date.end ?? im.end);
  // A link to al-Andalus for somebody born after 1492 was read out of the words "of Andalusian origin": it is no place of a birth.
  const late = start !== undefined && start.y > 1492 ? facts.findIndex((f) => f.k === 'born in' && /^al-Andalus\b/.test(String(f.v))) : -1;
  if (late >= 0) facts.splice(late, 1);
  const summary = string(im.summary?.en);
  const geo = Array.isArray(im.coordinates) && im.coordinates.length === 2 && im.coordinates.every((n: unknown) => typeof n === 'number') ? im.coordinates as [number, number] : undefined;
  const ext: Record<string, string> = { im: im.id };
  for (const [k, v] of Object.entries(im.external_ids ?? {})) if (typeof v === 'string' || typeof v === 'number') ext[k] = String(v);
  return {
    id, kind: cls === 'person' ? 'person' : kindOf(cls, im.kind, c.kinds), label: string(im.label?.en), names,
    ...(line(summary) ? { desc: line(summary)! } : {}),
    ...(start ? { start } : {}), ...(end ? { end } : {}),
    ...(geo ? { geo, geop: im.coordinate_precision === 'exact' || im.coordinate_precision === 'site' ? 'exact' as const : 'approx' as const } : {}),
    rel, facts, ext, x: { ...(summary ? { summary } : {}), ...(line(summary) ? { ds: 0 } : {}) }, src, prov: IM_PROV, own: 'im',
  };
}

function sourceRecord(im: Im, id: string, c: Context): Rec {
  const issued = im.issued?.['date-parts']?.[0]?.[0];
  const author = (Array.isArray(im.author) ? im.author.map((a: any) => a?.literal ?? a?.corporate ?? [a?.given, a?.family].filter(Boolean).join(' ')) : [im.author]).map(string).filter(Boolean).join('; ');
  const facts: Fact[] = [['author', author], ['publisher', string(im.publisher)], ['language', string(im.language)]]
    .filter(([, v]) => v).map(([k, v]) => ({ k: k!, v: v!, s: 0 }));
  const text = c.quiet?.has(id) ? '' : string(im.summary?.en);
  const page = string(im.URL) || string(im.url);
  return {
    id, kind: kindOf('source', im.type ?? im.kind, c.kinds),
    label: string(im.label?.en) || string(im.title?.en) || string(im.title) || string(im.label?.ar),
    names: string(im.label?.ar) ? [{ t: string(im.label.ar), lang: 'ar', s: 0 }] : [],
    ...(line(text) ? { desc: line(text)! } : {}),
    ...(typeof issued === 'number' && issued !== 0 ? { start: { y: issued, p: 'year' as const } } : {}),
    facts, ...(/^https?:\/\//.test(page) ? { page } : {}), ext: { im: im.id }, x: { ...(text ? { summary: text } : {}), ...(line(text) ? { ds: 0 } : {}) },
    src: [{ id: IM_SOURCE, loc: im.id, url: imAddress(im.id), at: c.commit }], prov: IM_PROV, own: 'im',
  };
}

/** The ids of islam.museum that the text of a record links to: "[[place/meknes|Meknes]]". */
export const textLinks = (text: unknown): string[] => [...new Set([...string(text).matchAll(/\[\[([a-z]+\/[a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)].map((m) => m[1]!))];

// One person or two ------------------------------------------------------------------------------------------------

const PARTICLE = new Set(['ibn', 'bin', 'ben', 'bint', 'abu', 'abi', 'abd', 'umm', 'the', 'of', 'and', 'el', 'al', 'sultan', 'king', 'ii', 'iii', 'iv', 'vi', 'vii']);
const wordsOfName = (s: string): string[] => (s.normalize('NFKD').replace(/[\u0300-\u036f'’‘ʿʾ`]/g, '').toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length > 2 && !PARTICLE.has(w));
type Known = Pick<Rec, 'label' | 'names' | 'start' | 'end' | 'desc'>;

/** True when two records share a word of the name that is more than "ibn" or "Abu", in Latin or in Arabic letters. */
export function nameAgrees(a: Known, b: Known): boolean {
  const latin = (r: Known) => new Set([r.label, ...(r.names ?? []).map((n) => n.t)].flatMap(wordsOfName));
  const [x, y] = [latin(a), latin(b)];
  const need = Math.min(2, x.size, y.size);
  if (need && [...x].filter((w) => y.has(w)).length >= need) return true;
  const arabic = (r: Known) => (r.names ?? []).filter((n) => n.lang === 'ar').map((n) => n.t);
  return arabic(a).some((s) => arabic(b).some((t) => related(s, t)));
}

const year = (d?: DateV) => (d && !COARSE.has(d.p ?? '') ? d.y : undefined);
/** How the years of two lives stand to each other: every pair that can be compared agrees, one contradicts, or there is none. */
export function yearsOfTwo(a: Known, b: Known): 'agree' | 'contradict' | 'nothing to compare' {
  const pairs = [[year(a.start), year(b.start)], [year(a.end), year(b.end)]].filter((p): p is [number, number] => p[0] !== undefined && p[1] !== undefined);
  // Two sources differ by a few years on a date of the Middle Ages.
  return !pairs.length ? 'nothing to compare' : pairs.every(([x, y]) => Math.abs(x - y) <= 10) ? 'agree' : 'contradict';
}

const OFFICES = /\b(?:sultan|amir|emir|king|caliph|ruler|vizier|jurist|judge|qadi|scholar|historian|poet|mystic|sufi|physician|geographer|traveller|saint)\b/gi;
/** The descriptions contradict when both name what the person was, and they have no such word in common. */
export function descriptionsAgree(a: string, b: string): boolean {
  const said = (s: string) => new Set((s.match(OFFICES) ?? []).map((w) => { const l = w.toLowerCase(); return /^(?:sultan|amir|emir|king|caliph|ruler)$/.test(l) ? 'ruler' : l === 'qadi' ? 'judge' : l === 'mystic' ? 'sufi' : l; }));
  const [x, y] = [said(a), said(b)];
  return !x.size || !y.size || [...x].some((w) => y.has(w));
}

export type Verdict = { one: boolean; why: string };
/**
 * Whether a record of islam.museum and a record of another tool are one thing. The same Wikidata id is the reason to
 * ask, and for a person the years and the descriptions must agree too. Without the id, two people are one only when
 * both years of life are the same and the names and descriptions agree. `undefined`: nothing speaks for one thing.
 */
export function sameThing(im: Rec, other: Rec): Verdict | undefined {
  const cls = (r: Rec) => r.id.slice(0, r.id.indexOf('/'));
  if (cls(im) !== cls(other)) return undefined;
  const sameId = im.ext?.wikidata !== undefined && im.ext.wikidata === other.ext?.wikidata;
  if (cls(im) !== 'person') return sameId ? { one: true, why: 'the same Wikidata id' } : undefined;
  const years = yearsOfTwo(im, other);
  const text = (r: Rec) => `${r.desc ?? ''} ${String(r.x?.summary ?? '')} ${(r.facts ?? []).filter((f) => f.k === 'occupation').map((f) => f.v).join(' ')}`;
  const described = descriptionsAgree(text(im), text(other));
  if (sameId) {
    if (years === 'contradict') return { one: false, why: 'the same Wikidata id, and the years of life contradict' };
    return described ? { one: true, why: 'the same Wikidata id' } : { one: false, why: 'the same Wikidata id, and the descriptions contradict' };
  }
  if (im.ext?.wikidata && other.ext?.wikidata) return undefined;
  if (!nameAgrees(im, other) || years !== 'agree') return undefined;
  const same = im.start && im.end && other.start && other.end && im.start.y === other.start.y && im.end.y === other.end.y;
  if (!same) return { one: false, why: 'the names agree and the years are near, and not both are the same' };
  return described ? { one: true, why: 'the same years and a name that agrees' } : { one: false, why: 'the same years and a like name, and the descriptions contradict' };
}

// What this museum adds --------------------------------------------------------------------------------------------

/** Predicates of which a life has one value: a second one from Wikidata would contradict what islam.museum says. */
const ONCE = new Set(['born_in', 'died_in', 'buried_in']);

/** Adds to a record and writes each addition into `x.joined`. */
export class Joiner {
  readonly rec: Rec;
  private readonly said: string[] = [];
  constructor(rec: Rec) { this.rec = structuredClone(rec); }

  private from(src: Src): number {
    const at = this.rec.src.findIndex((s) => s.id === src.id && s.loc === src.loc);
    return at >= 0 ? at : this.rec.src.push({ ...src }) - 1;
  }

  /** What another record of this museum says about the same thing: names, dates, links, a point. */
  join(other: Rec): void {
    const r = this.rec;
    const source = (s: unknown): number => this.from(other.src[typeof s === 'number' ? s : 0]!);
    const names = [...(other.names ?? []), { t: other.label, lang: 'en', type: 'variant', s: 0 }];
    for (const n of names) {
      if (n.t === r.label || r.names?.some((x) => x.t === n.t)) continue;
      // The plate shows the first name of a language: a name that is added never stands before the name of islam.museum.
      const type = n.type ?? (r.names?.some((x) => x.lang === n.lang) ? 'variant' : undefined);
      (r.names ??= []).push({ t: n.t, lang: n.lang, ...(type ? { type } : {}), ...(n.tr ? { tr: n.tr } : {}), s: source(n.s) });
      this.said.push(`name: ${n.t}`);
    }
    for (const k of ['start', 'end'] as const) {
      const d = other[k];
      if (r[k] || !d || (k === 'start' ? r.end && d.y > r.end.y : r.start && d.y < r.start.y)) continue;
      r[k] = { ...d, s: source(d.s) };
      this.said.push(k);
    }
    const own = [...(r.rel ?? [])];
    for (const e of other.rel ?? []) {
      const [pred, target, q] = e;
      if (pred === 'in_period' || target === r.id) continue;
      // Where islam.museum says only that somebody ruled a state, each statement with its years comes in beside it.
      const said = isRule(e) && hasYears(e) ? own.some((x) => x[0] === pred && x[1] === target && hasYears(x)) : r.rel?.some((x) => x[0] === pred && x[1] === target);
      if (said) continue;
      if (ONCE.has(pred) && (r.rel?.some((x) => x[0] === pred) || r.facts?.some((f) => f.k === words(pred)))) continue;
      (r.rel ??= []).push([pred, target, { ...q, s: source(q?.s) }]);
      this.said.push(`rel: ${pred} ${target}`);
    }
    const chapter = other.rel?.find((x) => x[0] === 'in_period');
    if (chapter) this.chapter(chapter[1], { ...chapter[2], s: source(chapter[2]?.s) });
    if (!r.geo && other.geo) { r.geo = other.geo; if (other.geop) r.geop = other.geop; r.x = { ...r.x, gs: source(0) }; this.said.push('geo'); }
    for (const [k, v] of Object.entries(other.ext ?? {})) if (r.ext![k] === undefined) { r.ext![k] = v; this.said.push(`ext: ${k}`); }
    for (const f of other.flags ?? []) this.flag(f);
    // The flag of the care notice is nothing without its kinds: they come with it.
    if (Array.isArray(other.x?.care)) this.care(other.x.care as string[]);
    if (other.tie) this.tie(other.tie);
  }

  chapter(id: string, q: Record<string, unknown>): void {
    if (this.rec.rel?.some((x) => x[0] === 'in_period')) return;
    (this.rec.rel ??= []).push(['in_period', id, q]);
    this.said.push(`rel: in_period ${id}`);
  }

  /**
   * The chapter, where no other record gives one. The cut into chapters is this museum's own. A person who held an
   * office with years belongs to the time of the office: "ten years before the death" put the first Idrisid in the
   * chapter before the Idrisids. `offices` are the statements of the stored Wikidata, and `from` is their source. The
   * rule of ten years stands for a person without an office.
   */
  chapterOfDates(offices: OfficeDates[] = [], from?: Src): void {
    const { rec } = this;
    if (rec.rel?.some((x) => x[0] === 'in_period')) return;
    const person = rec.id.startsWith('person/');
    const inOffice = person && from ? chapterInOffice(offices.filter((o) => !outsideLife(['held_office', '', { from: o.from, to: o.to }], rec.start, rec.end))) : undefined;
    if (inOffice) { this.chapter(inOffice, { s: this.from(from!), by: 'office' }); return; }
    const { start, end } = rec;
    const c = person ? (end ? chapterForDate(end, end.y - 10) : start ? chapterForDate(start, start.y + 30) : undefined)
      : start ? chapterForDate(start, start.y, end) : end ? chapterForDate(end, end.y - 1 || -1) : undefined;
    if (c) this.chapter(c.id, { s: this.own(), by: 'date' });
  }

  /** The museum itself as the source of a chapter. */
  own(): number { return this.from({ id: OWN_SOURCE, note: 'The cut of the story into chapters is the museum\'s own.' }); }

  tie(text: string): void { if (!this.rec.tie) { this.rec.tie = text; this.said.push('tie'); } }
  flag(f: string): void { if (!this.rec.flags?.includes(f)) { (this.rec.flags ??= []).push(f); this.said.push(`flag: ${f}`); } }
  /** The care notice with its kinds (docs/editorial/frames.md, frame 4), beside those that the record has. */
  care(kinds: string[]): void {
    this.flag('care');
    const had = Array.isArray(this.rec.x?.care) ? this.rec.x.care as string[] : [];
    this.rec.x = { ...this.rec.x, care: [...new Set([...had, ...kinds])] };
    if (!had.length) this.said.push('care');
  }
  importance(n: 1 | 2 | 3): void { this.rec.imp = n; this.said.push('imp'); }
  /** The records of this museum that the links inside the text lead to. The text itself keeps the ids of islam.museum. */
  links(map: Record<string, string>): void {
    if (!Object.keys(map).length) return;
    this.rec.x = { ...this.rec.x, links: map };
    this.said.push('links');
  }
  /** A record that looks like the same thing and is not joined. */
  apart(ids: string[]): void {
    if (!ids.length) return;
    this.rec.x = { ...this.rec.x, apart: ids };
    this.said.push('apart');
  }

  done(): Rec {
    return this.said.length ? { ...this.rec, x: { ...this.rec.x, joined: this.said } } : this.rec;
  }
}

/** What stands in a finished record and not in its base, in the words of `x.joined`; and what the base says that the record does not. */
export function difference(base: Rec, rec: Rec): { added: string[]; changed: string[] } {
  const added: string[] = [], changed: string[] = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  const more = <T>(what: string, a: T[] = [], b: T[] = [], say: (x: T) => string | undefined) => {
    a.forEach((x, i) => { if (!same(x, b[i])) changed.push(`${what} ${i + 1}`); });
    for (const x of b.slice(a.length)) { const s = say(x); if (s) added.push(s); }
  };
  for (const k of ['id', 'kind', 'label', 'desc', 'page', 'own', 'prov', 'facts'] as const) if (!same(base[k], rec[k])) changed.push(k);
  more('name', base.names, rec.names, (n) => `name: ${n.t}`);
  more('rel', base.rel, rec.rel, (r) => `rel: ${r[0]} ${r[1]}`);
  // A source that is added serves an addition; it is not listed by itself.
  more('src', base.src, rec.src, () => undefined);
  for (const k of ['start', 'end', 'geo'] as const) if (base[k] ? !same(base[k], rec[k]) : rec[k]) (base[k] ? changed : added).push(k);
  for (const k of new Set([...Object.keys(base.ext ?? {}), ...Object.keys(rec.ext ?? {})])) {
    if (base.ext?.[k] === undefined) added.push(`ext: ${k}`); else if (base.ext[k] !== rec.ext?.[k]) changed.push(`ext ${k}`);
  }
  for (const k of new Set([...Object.keys(base.x ?? {}), ...Object.keys(rec.x ?? {})])) {
    if (k === 'joined' || k === 'gs') continue;
    if (base.x?.[k] === undefined) added.push(k); else if (!same(base.x[k], rec.x?.[k])) changed.push(`x.${k}`);
  }
  for (const f of rec.flags ?? []) added.push(`flag: ${f}`);
  if (rec.tie) added.push('tie');
  if (rec.imp) added.push('imp');
  for (const k of ['img', 'lic', 'credit', 'stops', 'file', 'play'] as const) if (rec[k] !== undefined) changed.push(k);
  return { added, changed };
}
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && !(Array.isArray(x) && !x.length)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);

// The tie -----------------------------------------------------------------------------------------------------------

/** Classes of which a record needs a line that says what ties it to the country, unless it lies in one of its places. */
export const NEEDS_TIE = new Set(['person', 'object', 'event', 'work', 'group']);
/** True for a record that lies in a place of the museum: no other line is needed. A person lies nowhere. */
export const isLocated = (rec: Rec): boolean => !rec.id.startsWith('person/') && (rec.rel ?? []).some((x) => (x[0] === 'located_in' || x[0] === 'occurred_at') && x[1].startsWith('place/'));

const LIFE: [string, string][] = [['born_in', 'born'], ['died_in', 'died'], ['buried_in', 'buried']];
const LINE: [string, string][] = [
  ['ruler_of', 'held an office in'],
  ['lived_in', 'lived in'], ['worked_in', 'worked in'], ['travelled_to', 'travelled to'], ['founder_of', 'founded'], ['member_of', 'belonged to'],
  ['occurred_at', 'took place in'], ['located_in', 'in'], ['had_participant', 'with'], ['in_reign_of', 'in the reign of'], ['written_by', 'written by'],
  ['child_of', 'child of'], ['student_of', 'student of'], ['teacher_of', 'teacher of'], ['author_of', 'wrote'], ['about', 'about'], ['part_of', 'part of'], ['sibling_of', 'sibling of'],
  ['spouse_of', 'married to'], ['successor_of', 'followed'], ['built', 'built'], ['founded_by', 'founded by'], ['commissioned_by', 'commissioned by'], ['influenced_by', 'influenced by'], ['related_to', 'connected with']];

/**
 * The line of the tie, built from the links of islam.museum's record that lead to a place, a state, a monument or a person of this
 * museum: "Born in Fez; died in Meknes." The links of rule and life come first and stand together; another link
 * stands alone, and only where none of those is there. `undefined`: no link says what ties the record to the country.
 */
export function tieOf(rec: Rec, labelOf: (id: string) => string | undefined): string | undefined {
  const parts: string[] = [];
  const named = (pred: string, only = /^(?:place|monument|state|person)\//): string => {
    const labels = (rec.rel ?? []).filter((x) => x[0] === pred && x[2]?.cert !== LOW && only.test(x[1]) && labelOf(x[1]))
      .map((x) => x[1].startsWith('state/') ? stateInSentence(labelOf(x[1])!) : labelOf(x[1])!);
    return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0] ?? '';
  };
  // "Born, died and buried in Fez." One place is named once.
  const life = new Map<string, string[]>();
  for (const [pred, say] of LIFE) { const where = named(pred); if (where) life.set(where, [...(life.get(where) ?? []), say]); }
  // "Ruler of Marrakech" is said there of a governor too: only a state is ruled in this line, and a place when nothing else is known.
  const state = named('ruler_of', /^state\//);
  if (state) parts.push(`ruled ${state}`);
  for (const [where, said] of life) parts.push(`${said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0]} in ${where}`);
  for (const [pred, say] of LINE) if (!parts.length && named(pred)) parts.push(`${say} ${named(pred)}`);
  if (!parts.length) return undefined;
  const line = parts.join('; ');
  return `${line[0]!.toUpperCase()}${line.slice(1)}.`;
}

// Which records come -------------------------------------------------------------------------------------------------

/**
 * The links of a record of islam.museum that name a place, a state or a person of this museum. None: the record does not
 * come. "In the reign of" alone gives a date and no tie: a physician of Cairo lived in the reign of an Almohad caliph. A link that islam.museum itself holds for doubtful ties nothing: most of those were read out of a name like
 * al-Fasi, which can be the name of the teacher.
 */
export const reasonsOf = (rec: Rec): string[] => [...new Set((rec.rel ?? []).filter((x) => x[0] !== 'in_reign_of' && /^(?:place|state|person)\//.test(x[1]) && x[2]?.cert !== LOW).map((x) => `${x[0]} ${x[1]}`))];

/** Some published records of islam.museum say in their own text that they are drafts. The text decides, and the record waits. */
export const saysDraft = (im: Im): boolean => /^\s*draft (?:card|record|entry)\b/i.test(String(im.summary?.en ?? ''));

// The work folder ---------------------------------------------------------------------------------------------------

export const imFile = (work: string, name: string): string => join(work, 'im', name);
export const hasCopy = (work: string): boolean => existsSync(imFile(work, 'records.jsonl')) && existsSync(imFile(work, 'targets.jsonl'));

/**
 * The copy of islam.museum as every tool here reads it: without the entities that the hard block leaves out (`blockedIds`).
 * A record of such an entity, a record whose text links to one (a source too, and by a former id too), and what a link leads
 * to are not in it, so no later step can name one. A name in plain words, with no link, is found by no id.
 */
export function readCopy<T extends Im = Im>(work: string, hidden: ReadonlySet<string>): { records: T[]; targets: Map<string, Target>; left: T[] } {
  const rows = [...readJsonl<T>(imFile(work, 'records.jsonl'))], links = [...readJsonl<Target>(imFile(work, 'targets.jsonl'))];
  const isHidden = (q: unknown) => hidden.has(String(q ?? ''));
  const gone = new Set([...links.filter((x) => isHidden(x.ext?.wikidata)).map((x) => x.id), ...rows.filter((r) => isHidden(r.external_ids?.wikidata)).map((r) => r.id)]);
  // A former id leads to the same entity.
  for (const r of rows) if (gone.has(r.id)) for (const a of (r.aliases ?? []) as string[]) gone.add(a);
  for (const r of rows) if (((r.aliases ?? []) as string[]).some((a) => gone.has(a))) { gone.add(r.id); for (const a of r.aliases as string[]) gone.add(a); }
  const out = (r: Im) => gone.has(r.id) || textLinks(JSON.stringify(r)).some((id) => gone.has(id));
  return { records: rows.filter((r) => !out(r)), targets: new Map(links.filter((x) => !gone.has(x.id)).map((x) => [x.id, x])), left: rows.filter(out) };
}
