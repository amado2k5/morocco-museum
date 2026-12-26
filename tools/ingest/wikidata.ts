// The states, the rulers and the monuments of the museum, from the stored Wikidata. First rule set: a thin slice.
// - The states of the list (schema/states.json, `line`).
// - Their rulers: every person with a statement of rule over a listed state (schema/rulers.json).
// - The monuments of the lands that the places tool has read, where they belong to the time of a listed state: the
//   date of the monument lies in the years of the state, or a ruler of the state founded or commissioned it.
// - The monuments that schema/listed-monuments.json takes by name.
// People, events, works and the other monuments come with the later rule sets; the report counts what waits.
// See docs/engineering/05-ingest.md, section 6.
//
//   node tools/ingest/wikidata.ts                          the lands that the places tool has read
//   node tools/ingest/wikidata.ts --land fez-meknes-sais   the lands that the call names
//   node tools/ingest/wikidata.ts --list                   also prints one line for each record
//
// Reads $MUSEUM_WORK/wd/compact.jsonl (tools/ingest/wikidata-compact.ts makes it), the place records, and
// schema/states.json, rulers.json, lands.json, listed-monuments.json, record-fixes.json and no-depiction.json.
// Writes data/state/wikidata-NN.jsonl, data/person/wikidata-NN.jsonl and data/monument/wikidata-NN.jsonl.
// Needs no network.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findBlocked } from '../safety/blocked.ts';
import { CHAPTERS, chapterForDate, chapterOfState, chaptersOfSpan, dateFromWikidata, isExactDate, yearFor } from './lib/chronology.ts';
import { fixesFile } from './lib/fixes.ts';
import { allRecords, ownedByIm, writeShards } from './lib/jsonl.ts';
import { listedMonuments, type ListedMonument } from './lib/listed-monuments.ts';
import { doubtOf, isAdoption, parentMark } from './lib/kinship.ts';
import { listedMark, loadMarks, NO_DEPICTION, wdMarks } from './lib/no-depiction.ts';
import { country } from './lib/country.ts';
import { ROOT } from './lib/paths.ts';
import { Registry } from './lib/registry.ts';
import { chapterInOffice, dateOf, officeStatements, ruleFile } from './lib/rule.ts';
import { stateFile } from './lib/states.ts';
import { tellApart } from './lib/tellapart.ts';
import type { DateV, Rec, Rel, Src } from './lib/types.ts';
import { best, classify, HARVESTED, ids, needQualifiers, quals, val, wdEntities, type WdEntity, type WdTime } from './lib/wd.ts';
import {
  chapterOfRuler, houseWord, joinOpenRules, lifeDates, lineOfMonument, lineOfRuler, lineOfState, namesOf, nearestAbove, numberDiffers, ofTheTime,
  parentsOfToday, positionOf, rulerOf, rulesInLife, rulesOf, rulesProblems, slugsOf, tieOfRuler, type Rule, type SliceRules, type Years,
} from './lib/wd-slice.ts';

const PROV = { by: 'ingest/wikidata', v: 1 };
const SOURCE = 'wikidata';
// A statement of rule needs its jurisdiction, its years, the mark of an approximate date, and who came before and after.
needQualifiers(['P1001', 'P580', 'P582', 'P1480', 'P1365', 'P1366']);

const json = <T>(file: string): T => JSON.parse(readFileSync(join(ROOT, 'schema', file), 'utf8')) as T;
type LandRow = { id: string; provinces: { wikidata: string; label: string }[] };
const LANDS = json<{ lands: LandRow[] }>('lands.json').lands;
const KINDS = json<{ kinds: Record<string, Record<string, [string, string]>> }>('kinds.json').kinds;
const STATES = stateFile();
const RULES = ruleFile() as unknown as SliceRules;
const MARKS = loadMarks();
const FIXED_LABELS = new Map(fixesFile().labels.map((row) => [row[0]!, row]));
const ABOUT = new Set(RULES.about_dates.values.map((v) => v.wikidata));
const OFFICES = new Map(RULES.generic_office_ids.map((o) => [o.wikidata, o.label]));
const JURISDICTIONS = new Set(RULES.jurisdictions.map((j) => j.wikidata));

const named = new Set<string>();
let list = false;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--land' && process.argv[i + 1]) named.add(`land/${process.argv[++i]}`);
  else if (process.argv[i] === '--list') list = true;
  else throw new Error(`Unknown argument ${process.argv[i]}. Use: --land <slug> (once for each land), --list.`);
}
for (const id of named) if (!LANDS.some((l) => l.id === id)) throw new Error(`schema/lands.json has no land ${id}`);

const left: Record<string, number> = {};
const bump = (why: string, n = 1) => { left[why] = (left[why] ?? 0) + n; };
const srcOf = (q: string): Src => ({ id: 'source/wikidata', loc: q, url: `https://www.wikidata.org/wiki/${q}`, at: HARVESTED });
const isLatin = (s: string | undefined): s is string => s !== undefined && /\p{Script=Latin}/u.test(s) && !/^Q\d+$/.test(s);
const number = (q: string) => Number(q.slice(1));

// 1. The places that have a record, and the lands whose places the places tool has read below the province.
type Place = { id: string; label: string; prov?: string };
const placeOf = new Map<string, Place>();
const landOf = new Map<string, string>();
for (const l of LANDS) for (const p of l.provinces) landOf.set(p.wikidata, l.id);
const readBelow = new Set<string>();
const UNIT = new Set(['region', 'province', 'prefecture']);
for (const r of allRecords(['place'])) {
  const q = r.ext?.wikidata;
  if (!q) continue;
  const prov = typeof r.x?.prov === 'string' ? r.x.prov : undefined;
  placeOf.set(q, { id: r.id, label: r.label, ...(prov ? { prov } : {}) });
  if (prov && !UNIT.has(r.kind) && landOf.has(prov)) readBelow.add(landOf.get(prov)!);
}
const lands = named.size ? named : readBelow;
const provincesRead = new Set(LANDS.filter((l) => lands.has(l.id)).flatMap((l) => l.provinces.map((p) => p.wikidata)));

// 2. Read the stored entities once. Kept in memory: the listed states, the people whose statements name a listed
// jurisdiction or the house of a listed state, and every thing that lies in a unit and is no place.
const stateRows = new Map(STATES.line.map((row) => [row[1]!, row]));
const labelOf = new Map<string, string>();
const parents = new Map<string, string[]>();
const LISTED = new Map(listedMonuments().map((m) => [m.wikidata, m]));
const listedEntities = new Map<string, WdEntity>();
const stateEntities = new Map<string, WdEntity>();
const people = new Map<string, WdEntity>();
const inUnits: { e: WdEntity; c: ReturnType<typeof classify> }[] = [];
for (const e of wdEntities()) {
  if (e.en) labelOf.set(e.q, e.en);
  const up = parentsOfToday(e);
  if (up.length) parents.set(e.q, up);
  if (stateRows.has(e.q)) { stateEntities.set(e.q, e); continue; }
  if (LISTED.has(e.q)) listedEntities.set(e.q, e);
  const c = classify(e);
  const cls = c && c !== 'skip' ? c.cls : undefined;
  if (cls === 'state') { bump('typed as a state and not on the list of schema/states.json: waits for the set of the states'); continue; }
  if (cls === 'person') {
    const names = officeStatements(e, ABOUT).some((s) => OFFICES.has(s.office) && s.of !== undefined && JURISDICTIONS.has(s.of));
    if (names || ids(e, 'P53').some((q) => stateRows.has(q))) people.set(e.q, e);
    continue;
  }
  if (up.length && cls !== 'place') inUnits.push({ e, c });
}

// 3. Every identifier that a list names is read back: the stored file must hold it under the label of the list.
for (const l of LANDS) if (lands.has(l.id)) for (const p of l.provinces) {
  if (labelOf.get(p.wikidata) !== p.label) throw new Error(`schema/lands.json calls ${p.wikidata} "${p.label}"; the stored Wikidata calls it "${labelOf.get(p.wikidata) ?? '(no entity)'}"`);
}
{
  const wrong: string[] = [];
  let unread = 0;
  // The stored file holds few of the values of the marks. A value that it holds must have the label of the list.
  for (const m of [...MARKS.wikidata.map((s) => ({ q: s.v, label: s.label })), ...(MARKS.entities ?? []).map((x) => ({ q: x.wikidata, label: x.label }))]) {
    const got = labelOf.get(m.q);
    if (got === undefined) unread++;
    else if (got !== m.label) wrong.push(`${m.q} is "${got}" in the stored Wikidata; schema/no-depiction.json says "${m.label}"`);
  }
  if (wrong.length) throw new Error(`schema/no-depiction.json: ${wrong.join('; ')}`);
  if (unread) bump('marks of schema/no-depiction.json whose entity the stored file does not hold: the label is not compared', unread);
  for (const v of RULES.about_dates.values) {
    const got = labelOf.get(v.wikidata);
    if (got === undefined) bump('marks of an approximate date (schema/rulers.json) whose entity the stored file does not hold: the label is not compared');
    else if (got !== v.label) throw new Error(`schema/rulers.json (about_dates) calls ${v.wikidata} "${v.label}"; the stored Wikidata calls it "${got}"`);
  }
}

// 4. The states of the list.
const registry = Registry.load((rec) => rec.prov.by === PROV.by, { remember: true });
type State = { e: WdEntity; id: string; label: string; kind: string; kindWord: string; start?: DateV; end?: DateV; years?: Years;
  /** The chapter that the name of the state says ("Marinid Sultanate"), where its years allow it. */
  chapter?: string };
const states = new Map<string, State>();
const idOf = new Map<string, string>();
const labelAt = new Map<string, string>();
for (const p of placeOf.values()) labelAt.set(p.id, p.label);
// A person or a monument whose record islam.museum owns has the label of islam.museum in every line of this tool.
const imLabel = new Map<string, string>();
{
  const owned = new Set(ownedByIm().values());
  for (const r of allRecords(['state', 'person', 'monument'])) if (r.own === 'im' && owned.has(r.id)) imLabel.set(r.id, r.label);
}
for (const [id, q, label, kind] of STATES.line as [string, string, string, string][]) {
  const e = stateEntities.get(q);
  if (!e) throw new Error(`schema/states.json lists ${q} (${label}); the stored Wikidata has no such entity`);
  const fix = FIXED_LABELS.get(q);
  if (fix && fix[1] !== e.en) throw new Error(`schema/record-fixes.json (labels) calls ${q} "${fix[1]}"; the stored Wikidata calls it "${e.en}"`);
  if ((fix ? fix[2] : e.en) !== label) throw new Error(`schema/states.json calls ${q} "${label}"; ${fix ? `schema/record-fixes.json (labels) gives it the label "${fix[2]}"` : `the stored Wikidata calls it "${e.en}"`}`);
  const kindWord = KINDS.state?.[kind]?.[0];
  if (!kindWord) throw new Error(`schema/states.json gives ${id} the kind "${kind}", which schema/kinds.json does not have for a state`);
  const got = registry.mint('state', [id.slice('state/'.length)], [`wikidata:${q}`]);
  if (got !== id) throw new Error(`schema/states.json gives ${q} the id ${id}; the registry gives it ${got}`);
  const [start, end] = [dateOf(e, ABOUT, 'P571'), dateOf(e, ABOUT, 'P576')];
  if (start && end && end.y < start.y) throw new Error(`${q} (${label}): the stored Wikidata ends the state before it begins. Look at the entity.`);
  const chapter = chapterOfState(label, start, end);
  states.set(id, {
    e, id, label, kind, kindWord, ...(start ? { start } : {}), ...(end ? { end } : {}),
    ...(isExactDate(start) && isExactDate(end) ? { years: [start.y, end.y] as Years } : {}), ...(chapter ? { chapter } : {}),
  });
  idOf.set(q, id);
  labelAt.set(id, label);
}
{
  const recordOf = (q: string) => { const id = idOf.get(q) ?? placeOf.get(q)?.id; return id ? { id, label: labelAt.get(id)! } : undefined; };
  const wrong = rulesProblems(RULES, (q) => labelOf.get(q) ?? stateEntities.get(q)?.en, recordOf, fixesFile().labels);
  if (wrong.length) throw new Error(wrong.join('\n'));
}
const yearsOf = (state: string): Years | undefined => states.get(state)?.years;

// 5. The rulers: the people with a statement of rule over a listed state.
type Ruler = { e: WdEntity; rules: Rule[]; start?: DateV; end?: DateV };
const rulers: Ruler[] = [];
for (const e of people.values()) {
  const stated = rulesOf(e, RULES, yearsOf);
  if (!stated.length) {
    const house = ids(e, 'P53').some((q) => stateRows.has(q));
    bump(house ? 'person of the house of a listed state with no statement of rule that names it: no record in this rule set'
      : 'statement of a generic office over the seat of a state, outside the years of the state: no rule');
    if (house) console.log(`  no statement of rule: ${e.q} "${e.en}"`);
    continue;
  }
  if (!isLatin(e.en)) { bump('ruler with no English name'); continue; }
  const life = lifeDates(dateOf(e, ABOUT, 'P569'), dateOf(e, ABOUT, 'P570'));
  if (life.left) { bump(`dates: ${life.left}`); console.log(`  dates of a life: ${e.q} "${e.en}": ${life.left}`); }
  const { rules: inLife, left: outside } = rulesInLife(stated, life.start, life.end);
  const { rules, joined } = joinOpenRules(inLife);
  if (joined) { bump('rule: an open statement and the statement after it are one rule', joined); console.log(`  one rule from two statements: ${e.q} "${e.en}"`); }
  for (const why of outside) { bump(`rule: ${why}`); console.log(`  rule and life: ${e.q} "${e.en}": ${why}`); }
  if (!rules.length) throw new Error(`${e.q} (${e.en}): every statement of rule lies outside the life that the source gives. Look at the entity.`);
  rulers.push({ e, rules, ...(life.start ? { start: life.start } : {}), ...(life.end ? { end: life.end } : {}) });
}
const first = (r: Ruler) => Math.min(...r.rules.map((s) => s.from ?? s.at ?? s.to ?? Infinity));
rulers.sort((a, b) => first(a) - first(b) || number(a.e.q) - number(b.e.q));
for (const r of rulers) {
  const state = states.get(r.rules[0]!.over)!;
  const year = first(r);
  const id = registry.mint('person', slugsOf(r.e.en!, [houseWord(state.label, state.kindWord) ?? state.label, ...(Number.isFinite(year) ? [String(year)] : [])]), [`wikidata:${r.e.q}`]);
  idOf.set(r.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? r.e.en!);
}
/** The states that each ruler ruled, by the Wikidata id of the person. */
const ruledBy = new Map(rulers.map((r) => [r.e.q, new Set(r.rules.map((s) => s.over))]));

// 6. The monuments of the lands, where they belong to the time of a listed state.
type Monument = { e: WdEntity; kind: string; start?: DateV; up?: Place; row?: ListedMonument };
const monuments: Monument[] = [];
const up = (q: string) => parents.get(q) ?? [];
const inLand = (q: string) => { const p = placeOf.get(q); return p?.prov !== undefined && provincesRead.has(p.prov); };
/** The rulers of a state among the values of these properties of a monument. */
const rulersIn = (e: WdEntity, props: string[], state?: string) =>
  [...new Set(props.flatMap((p) => best(e, p).map((x) => val<unknown>(x))))].filter((q): q is string => typeof q === 'string' && (state ? ruledBy.get(q)?.has(state) === true : ruledBy.has(q)));
for (const { e, c } of inUnits) {
  if (!nearestAbove(e.q, up, inLand)) continue;
  if (c === 'skip') { bump('in the lands: kind skipped (a type that schema/wikidata-types.json leaves out on purpose)'); continue; }
  if (!c) { bump('in the lands: type not in the table (schema/wikidata-types.json)'); continue; }
  if (c.cls !== 'monument') { bump(`in the lands: of the class ${c.cls}, which this rule set does not read`); continue; }
  if (!isLatin(e.en)) { bump('monument with no English name'); continue; }
  const date = dateOf(e, ABOUT, 'P571');
  let kept: Monument | undefined;
  let why = 'no listed state has years';
  for (const s of states.values()) {
    if (!s.years) continue;
    const got = ofTheTime(date, { by: rulersIn(e, ['P88', 'P112', 'P84', 'P170'], s.id).length > 0, named: rulersIn(e, ['P138'], s.id).length > 0 }, s.years);
    if (!got.keep) { why = got.why; continue; }
    if (got.left) { bump(`monument: ${got.left}`); console.log(`  date left out: ${e.q} "${e.en}"`); }
    // The land holds the monument, so a place record stands above it.
    kept = { e, kind: c.kind, ...(got.start ? { start: got.start } : {}), up: placeOf.get(nearestAbove(e.q, up, (q) => placeOf.has(q))!)! };
    break;
  }
  if (!kept) { bump(`monument not of the time: ${why}`); continue; }
  if (findBlocked([e.en, e.ar, ...(e.aen ?? []), ...(e.aar ?? [])].filter(Boolean).join(' \n ')).length) { bump('skip: content-safety (the words of the entity)'); continue; }
  monuments.push(kept);
}
// The monuments that the list takes by name. The stored file must hold each under its label, in the country, with the kind of the list.
const mediaThere = new Set([...allRecords(['media'])].map((r) => r.id));
for (const row of LISTED.values()) {
  const e = listedEntities.get(row.wikidata);
  const c = e ? classify(e) : undefined;
  if (!e || e.en !== row.label) throw new Error(`schema/listed-monuments.json calls ${row.wikidata} "${row.label}"; the stored Wikidata calls it "${e?.en ?? '(no entity)'}"`);
  if (!c || c === 'skip' || c.cls !== 'monument' || c.kind !== row.kind) throw new Error(`${row.wikidata} (${row.label}): the kind of the list is "${row.kind}"; schema/wikidata-types.json gives ${JSON.stringify(c)}`);
  if (!ids(e, 'P17').includes(country().wikidata)) throw new Error(`${row.wikidata} (${row.label}): the stored Wikidata does not place it in ${country().name}`);
  if (monuments.some((m) => m.e.q === e.q)) throw new Error(`${row.wikidata} (${row.label}): the rules of this tool take it already; take it out of schema/listed-monuments.json`);
  const above = nearestAbove(e.q, up, (q) => placeOf.has(q));
  const start = dateOf(e, ABOUT, 'P571');
  monuments.push({ e, kind: c.kind, row, ...(start ? { start } : {}), ...(above ? { up: placeOf.get(above)! } : {}) });
}
// The monument with more articles takes the plain name; the other one takes the name with its place.
monuments.sort((a, b) => b.e.nsl - a.e.nsl || number(a.e.q) - number(b.e.q));
for (const m of monuments) {
  const id = registry.mint('monument', slugsOf(m.e.en!, m.up ? [m.up.label] : []), [`wikidata:${m.e.q}`]);
  idOf.set(m.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? m.e.en!);
}

// 7. Make the records.
const year = (t: unknown): number | undefined => dateFromWikidata(t as WdTime | undefined)?.y;
const recs: Record<'state' | 'person' | 'monument', Rec[]> = { state: [], person: [], monument: [] };
const neverShown: string[] = [];
/** The index of the source row of an entity in `src`. A statement of another entity than the record's own names that entity. */
const rowOf = (src: Src[], q: string): number => { const at = src.findIndex((x) => x.loc === q); return at >= 0 ? at : src.push(srcOf(q)) - 1; };
const push = (cls: 'state' | 'person' | 'monument', rec: Rec, e: WdEntity) => {
  // Last line of the hard block: the finished record is tested as a whole.
  if (findBlocked(JSON.stringify(rec)).length) { bump('skip: content-safety (finished record)'); return; }
  const never = [...(cls === 'person' ? wdMarks(e, MARKS) : []), ...listedMark(rec.id, e.q, MARKS)];
  if (never.length) neverShown.push(`${rec.id} "${rec.label}": ${never.join('; ')}`);
  recs[cls].push({ ...rec, aliases: registry.aliasesOf(rec.id), ...(never.length ? { flags: [...(rec.flags ?? []), NO_DEPICTION] } : {}) });
};

for (const s of states.values()) {
  const { e } = s;
  const { names, odd } = namesOf(e, s.label);
  if (odd) bump('Tifinagh name with other signs: not shown');
  // The label of the source stays among the names (schema/record-fixes.json, `labels`).
  if (e.en && e.en !== s.label) names.push({ t: e.en, lang: 'en', type: 'variant', s: 0 });
  const rel: Rel[] = [];
  if (s.chapter) rel.push(['in_period', s.chapter, { s: 0, by: 'name' }]);
  else for (const c of chaptersOfSpan(s.start, s.end)) rel.push(['in_period', c, { s: 0, by: 'date' }]);
  const seats: string[] = [];
  for (const item of best(e, 'P36')) {
    const place = placeOf.get(val<string>(item));
    if (!place) { bump('seat of a state that is no place record: no relation'); continue; }
    const [from, to] = [year(quals(item).P580), year(quals(item).P582)];
    rel.push(['seat_at', place.id, { s: 0, ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) }]);
    seats.push(place.label);
  }
  // The state before, and the founder: only where the other one is a record of the museum.
  for (const [p, pred] of [['P155', 'follows'], ['P1365', 'successor_of'], ['P112', 'founded_by']] as const) {
    for (const q of ids(e, p)) {
      const target = idOf.get(q);
      const fits = target !== undefined && target !== s.id && target.startsWith(pred === 'founded_by' ? 'person/' : 'state/');
      if (!fits) { bump(`state: ${pred === 'founded_by' ? 'the founder' : 'the state before'} is no record yet: no relation`); continue; }
      if (!rel.some((r) => r[0] === pred && r[1] === target)) rel.push([pred, target!, { s: 0 }]);
    }
  }
  push('state', {
    id: s.id, kind: s.kind, label: s.label, names, desc: lineOfState(s.kindWord, s.start, s.end, seats),
    ...(s.start ? { start: s.start } : {}), ...(s.end ? { end: s.end } : {}), rel, ext: { wikidata: e.q }, src: [srcOf(e.q)], prov: PROV, imp: 1,
  }, e);
}

// Who came after whom, from the statement "replaced by" of the one before; and the children that a parent names.
/** The chapter of each ruler, for a monument that has no date and names the ruler as its founder. */
const chapterOfPerson = new Map<string, string>();
const cameAfter = new Map<string, string[]>();
const childOf = new Map<string, string[]>();
const childDoubt = new Map<string, string>();
const add = (m: Map<string, string[]>, k: string, v: string) => { m.set(k, [...(m.get(k) ?? []), v]); };
for (const r of rulers) {
  for (const s of r.rules) if (s.replacedBy && s.replacedBy !== r.e.q) add(cameAfter, s.replacedBy, r.e.q);
  for (const x of r.e.c.P40 ?? []) {
    const child = val<unknown>(x);
    if (typeof child !== 'string') continue;
    add(childOf, child, r.e.q);
    const word = doubtOf(quals(x));
    if (word) childDoubt.set(`${child}|${r.e.q}`, word);
  }
}

for (const r of rulers) {
  const { e, rules, start, end } = r;
  const id = idOf.get(e.q)!;
  const src: Src[] = [srcOf(e.q)];
  const rel: Rel[] = rules.map(rulerOf);
  const has = (pred: string, target: string) => rel.some((x) => x[0] === pred && x[1] === target);
  /** A person record of this tool, by the Wikidata id. */
  const person = (q: unknown): string | undefined => { const t = typeof q === 'string' ? idOf.get(q) : undefined; return t?.startsWith('person/') && t !== id ? t : undefined; };

  // Who ruled before. The statement of this person says "replaces"; the statement of the one before says
  // "replaced by", and then that entity is the source of the relation.
  const after = (before: string, from: string) => {
    const target = person(before);
    if (!target) { bump('rule: the one who ruled before is no record: no relation'); return; }
    if (!has('successor_of', target)) rel.push(['successor_of', target, { s: rowOf(src, from) }]);
  };
  for (const s of rules) if (s.replaces) after(s.replaces, e.q);
  for (const before of cameAfter.get(e.q) ?? []) after(before, before);

  // The family: only where the other one is a record.
  for (const [p, role] of [['P22', 'father'], ['P25', 'mother']] as const) {
    // A parent by adoption has a lower rank in the source than the natural one; the page names both.
    for (const item of new Set([...best(e, p), ...(e.c[p] ?? []).filter((x) => isAdoption(quals(x)))])) {
      const q = val<unknown>(item);
      const target = person(q);
      if (!target) { bump('family: the other person is no record: no relation'); continue; }
      const cert = parentMark(quals(item)) ?? childDoubt.get(`${e.q}|${String(q)}`);
      if (!has('child_of', target)) rel.push(['child_of', target, { s: 0, role, ...(cert ? { cert } : {}) }]);
    }
  }
  // The statement "child" of a parent is read where the person names no parent. Where the person names one, a
  // second father would stand beside the first, and the source does not say which of the two is right.
  const namesParent = ids(e, 'P22').length + ids(e, 'P25').length > 0;
  for (const parent of childOf.get(e.q) ?? []) {
    const target = person(parent);
    if (!target || has('child_of', target)) continue;
    if (namesParent) { bump('family: a ruler names this person as a child, and the person names another parent: not taken'); console.log(`  two parents: ${e.q} "${e.en}" is a child in ${parent} "${labelOf.get(parent)}", and names another parent`); continue; }
    const cert = childDoubt.get(`${e.q}|${parent}`);
    rel.push(['child_of', target, { s: rowOf(src, parent), ...(cert ? { cert } : {}) }]);
    bump('child_of from the statement "child" of the parent');
  }
  for (const [p, pred] of [['P26', 'spouse_of'], ['P3373', 'sibling_of']] as const) {
    for (const item of best(e, p)) {
      const target = person(val<unknown>(item));
      if (!target) { bump('family: the other person is no record: no relation'); continue; }
      if (!has(pred, target)) rel.push([pred, target, { s: 0 }]);
    }
  }
  // Where the person was born, died and lies: a place record. A grave can be a monument of this tool.
  for (const [p, pred] of [['P19', 'born_in'], ['P20', 'died_in'], ['P119', 'buried_in']] as const) {
    for (const item of best(e, p)) {
      const q = val<unknown>(item);
      const grave = pred === 'buried_in' && typeof q === 'string' ? idOf.get(q) : undefined;
      const target = typeof q === 'string' ? placeOf.get(q)?.id ?? (grave?.startsWith('monument/') ? grave : undefined) : undefined;
      if (!target) { bump(`${pred}: the place is no record: no relation`); continue; }
      if (!has(pred, target)) rel.push([pred, target, { s: 0 }]);
    }
  }
  // The chapter of the state that the person ruled; else the chapter in which the person ruled for the most years;
  // with no year of rule, the chapter of the life.
  const ofState = chapterOfRuler(rules, (state) => CHAPTERS.find((c) => c.id === states.get(state)?.chapter));
  const inOffice = ofState ? undefined : chapterInOffice(rules);
  const chapter = ofState ?? inOffice ?? (end ? chapterForDate(end, yearFor(end) - 10) : start ? chapterForDate(start, yearFor(start) + 30) : undefined)?.id;
  if (chapter) { rel.push(['in_period', chapter, { s: 0, by: ofState ? 'state' : inOffice ? 'office' : 'date' }]); chapterOfPerson.set(id, chapter); }
  if (ofState && ofState !== chapterInOffice(rules)) bump('chapter of a ruler by the state, where the years of the rule alone give another chapter');

  const words = rules.map((s) => ({ ...s, stateLabel: states.get(s.over)!.label, kindWord: states.get(s.over)!.kindWord, officeWord: OFFICES.get(s.office)! }));
  const before = rules.length === 1 && rules[0]!.replaces ? person(rules[0]!.replaces) : undefined;
  const otherNumber = numberDiffers(e.en!, e.ar);
  if (otherNumber) { bump('Arabic name of a ruler with another number than the English label: not shown'); console.log(`  another number: ${e.q} "${e.en}" and "${e.ar}"`); }
  push('person', {
    id, kind: 'person', label: e.en!, names: otherNumber ? [] : namesOf(e, e.en!, ['ar']).names, desc: lineOfRuler(words, before ? labelAt.get(before) : undefined),
    tie: tieOfRuler(words), ...(start ? { start } : {}), ...(end ? { end } : {}), rel, ext: { wikidata: e.q }, src, prov: PROV, imp: 2,
  }, e);
}

for (const m of monuments) {
  const { e } = m;
  const id = idOf.get(e.q)!;
  const { names, odd } = namesOf(e, e.en!);
  if (odd) bump('Tifinagh name with other signs: not shown');
  const rel: Rel[] = m.up ? [['located_in', m.up.id, { s: 0 }]] : [];
  const src = [srcOf(e.q)];
  const by: Record<string, string[]> = {};
  for (const [p, pred] of [['P88', 'commissioned_by'], ['P112', 'founded_by'], ['P84', 'designed_by'], ['P138', 'named_after']] as const) {
    for (const item of best(e, p)) {
      const q = val<unknown>(item);
      const target = typeof q === 'string' && ruledBy.has(q) ? idOf.get(q) : undefined;
      if (!target) { bump(`${pred}: the other one is no record: no relation`); continue; }
      if (rel.some((x) => x[0] === pred && x[1] === target)) continue;
      rel.push([pred, target, { s: 0 }]);
      (by[pred] ??= []).push(labelAt.get(target)!);
    }
  }
  if (rulersIn(e, ['P170']).length) bump('creator: the list of predicates has none for the maker of a monument: no relation');
  // The chapter of its date. A monument with no date that a ruler founded or commissioned takes the chapter of that
  // ruler, when every such ruler has the same chapter.
  const chapter = m.start ? chapterForDate(m.start, yearFor(m.start))?.id : undefined;
  const ofFounders = new Set(rel.filter((x) => x[0] === 'commissioned_by' || x[0] === 'founded_by').map((x) => chapterOfPerson.get(x[1])));
  if (chapter) rel.push(['in_period', chapter, { s: 0, by: 'date' }]);
  else if (m.row?.chapter) rel.push(['in_period', m.row.chapter, { s: src.push(m.row.src!) - 1, by: 'source' }]);
  else if (ofFounders.size === 1 && [...ofFounders][0]) { rel.push(['in_period', [...ofFounders][0]!, { s: 0, by: 'founder' }]); bump('monument with no date: the chapter of the ruler who founded it'); }
  const at = positionOf(e);
  if ('why' in at) bump(at.why === 'none' ? 'monument with no position' : 'position outside the frame of the maps: not kept');
  // A picture of the list is there after commons-media.ts has run; until then the page has none, and the report says so.
  const img = (m.row?.img ?? []).filter((x) => mediaThere.has(x));
  if (img.length < (m.row?.img?.length ?? 0)) bump('listed monument whose picture has no record yet: run tools/ingest/commons-media.ts, then this tool again');
  const kindWord = KINDS.monument?.[m.kind]?.[0];
  if (!kindWord) throw new Error(`${e.q} (${e.en}): schema/wikidata-types.json gives the kind "${m.kind}", which schema/kinds.json does not have for a monument`);
  push('monument', {
    id, kind: m.kind, label: e.en!, names, desc: m.row?.line ?? lineOfMonument(m.kind, kindWord, m.up?.label ?? country().name, m.start, { founded: by.founded_by, commissioned: by.commissioned_by }),
    ...(m.start ? { start: m.start } : {}), ...('why' in at ? {} : at), rel, ext: { wikidata: e.q }, ...(img.length ? { img } : {}), src, prov: PROV,
    imp: e.nsl >= 15 ? 2 : 3,
  }, e);
}

// A label by hand is read for a state only (schema/states.json). A row for a ruler or a monument would change nothing.
for (const [q, row] of FIXED_LABELS) {
  if (idOf.has(q) && !idOf.get(q)!.startsWith('state/')) throw new Error(`schema/record-fixes.json (labels) names ${q} (${row[1]}); this rule set gives a label by hand to a state only`);
}

// 8. An edge may point to a record that the hard block removed. Such an edge goes.
const alive = new Set(Object.values(recs).flatMap((l) => l.map((r) => r.id)));
const minted = new Set(idOf.values());
for (const l of Object.values(recs)) for (const r of l) r.rel = (r.rel ?? []).filter(([, target]) => alive.has(target) || (!minted.has(target) && registry.has(target)));
// Two monuments that share a label get a word more (lib/tellapart.ts).
for (const r of recs.monument) labelAt.set(r.id, imLabel.get(r.id) ?? r.label);
for (const c of tellApart('monument', recs.monument, (id) => labelAt.get(id))) {
  bump('a label that two monuments share gets a word more');
  console.log(`  ${c.id}: "${c.to}"`);
}

// 9. Write. An id is permanent: an id of the run before must be the id of a record of today, or an alias of one.
const lost = registry.lost(alive);
if (lost.length) throw new Error(`These ids of the run before are gone, and no record has them as an alias: ${lost.join(', ')}`);
const n = { state: writeShards('state', SOURCE, recs.state), person: writeShards('person', SOURCE, recs.person), monument: writeShards('monument', SOURCE, recs.monument) };
console.log(`written: states ${n.state}, people ${n.person}, monuments ${n.monument}`);
console.log(`lands read for the monuments: ${[...lands].join(', ') || 'none'}`);
if (neverShown.length) console.log(`people who are never shown (flag ${NO_DEPICTION}):\n${neverShown.map((x) => `  ${x}`).join('\n')}`);
else console.log(`people who are never shown (flag ${NO_DEPICTION}): none`);
if (list) for (const l of Object.values(recs)) for (const r of [...l].sort((a, b) => (a.id < b.id ? -1 : 1))) console.log(`  ${r.id}\t${r.label}\t${r.tie ?? r.desc ?? ''}`);
for (const [why, k] of Object.entries(left).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) console.log(`  ${k.toLocaleString('en-US').padStart(7)}  ${why}`);
