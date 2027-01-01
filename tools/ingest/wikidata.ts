// The states, the rulers, the monuments, the events, the groups, the works and the subjects of the museum, from the
// stored Wikidata. Rule set 2.
// - The states of the list (schema/states.json, `line` and `others`).
// - Their rulers: every person with a statement of rule over a listed state (schema/rulers.json).
// - The monuments of the lands that the places tool has read, where they belong to the time of a listed state: the
//   date of the monument lies in the years of the state, or a ruler of the state founded or commissioned it. Only the
//   states of `line` give such a time.
// - The monuments that schema/listed-monuments.json takes by name.
// - The events that took place in a place of the museum, or in which a state of the museum took part.
// - The groups of history that have a seat, an origin or a home in a place of the museum, and the lists of
//   schema/groups.json: the ruling house of a state, and a group from a page that was read.
// - The written works whose author is a person of the museum or whose subject is a record, and those of schema/works.json
//   with their authors.
// - The subjects of schema/topics.json, and no others.
// - The people with a stated tie: born, died, buried or active in a place of the museum, holder of an office of a state of the
//   list, author of a work, member of a group (lib/people-rules.ts, work order 04).
// The other monuments come with the later rule sets; the report counts what waits.
// See docs/engineering/05-ingest.md, section 6, and decision D72.
//
//   node tools/ingest/wikidata.ts                          the lands that the places tool has read
//   node tools/ingest/wikidata.ts --land fez-meknes-sais   the lands that the call names
//   node tools/ingest/wikidata.ts --list                   also prints one line for each record
//   node tools/ingest/wikidata.ts --trial                  writes the trial list of the people, and no record
//
// Reads $MUSEUM_WORK/wd/compact.jsonl (tools/ingest/wikidata-compact.ts makes it), the place records, and
// schema/states.json, rulers.json, lands.json, listed-monuments.json, topics.json, groups.json, works.json, ties.json, record-fixes.json and
// no-depiction.json.
// Writes data/<class>/wikidata-NN.jsonl for state, person, monument, event, group, work and topic.
// Needs no network.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { year as yearInWords } from '../../site/lib/dates.ts';
import { join } from 'node:path';
import { findBlocked } from '../safety/blocked.ts';
import { begunOutsideLife } from './lib/odd-facts.ts';
import { CHAPTERS, chapterForDate, chapterForYear, chapterOfState, chaptersOfSpan, dateFromWikidata, isExactDate, yearFor } from './lib/chronology.ts';
import { country } from './lib/country.ts';
import { editionYear } from '../../site/lib/edition.ts';
import { careRowsOf, fixesFile, isRecordRow, relReader, withCare, withCareById, type PartyOfRow } from './lib/fixes.ts';
import { isPast, lastLook, stopsByWords } from './lib/blocked-ties.ts';
import { IM_SOURCE, imAddress, imFile, tieOf } from './lib/im.ts';
import { allRecords, ownedByIm, readJsonl, writeShards } from './lib/jsonl.ts';
import { listedMonuments, type ListedMonument } from './lib/listed-monuments.ts';
import { withQuake } from './lib/usgs.ts';
import { allOrNone, careOfEvent, datesOfEvent, elsewhere, inherited, insideWhole, partiesAmong, type Sort } from './lib/event-rules.ts';
import { doubtOf, isAdoption, parentMark } from './lib/kinship.ts';
import { typesFile } from './lib/leftout.ts';
import { listedMark, loadMarks, NO_DEPICTION, wdMarks } from './lib/no-depiction.ts';
import { RAW, ROOT, WORK } from './lib/paths.ts';
import { wasPublished } from './lib/published.ts';
import { joinedChapter, pleiadesOf } from './lib/pleiades.ts';
import { Registry } from './lib/registry.ts';
import { datesOfEntity } from './lib/date-source.ts';
import { livingFile } from './lib/living.ts';
import { tidyLabel } from './lib/plain-names.ts';
import { ageOf, BRANCHES, branchesOf, chargeIn, heldBack, isMinor, cautionIn, saysWhere, lineOfItsOwn, lineOfOffices, lineOfPerson, namesTheState, officeOfTheState, yearOnly, type Age, type Branch, type Held } from './lib/people-rules.ts';
import { rawFile } from './lib/manifest.ts';
import { valueReader, valuesFile } from './lib/values.ts';
import { chapterInOffice, dateOf, officeStatements, ruleFile } from './lib/rule.ts';
import { abroadIn, partyOfItsTime, stateFile, stateInSentence, stateRowsOf, type StateRow } from './lib/states.ts';
import { tellApart } from './lib/tellapart.ts';
import { tiesFile } from './lib/ties.ts';
import type { DateV, Fact, Name, Rec, Rel, Src } from './lib/types.ts';
import { best, blockedIds, classify, HARVESTED, ids, needQualifiers, quals, typeRow, val, wdEntities, type WdEntity, type WdTime } from './lib/wd.ts';
import {
  chapterOfRuler, GROUP_PLACES, houseWord, innermost, unnamedParties, titlesOf, isEdition, joinOpenRules, keepEvent, keepGroup, keepWork, kindAbove, lifeDates, lineOfEvent, lineOfGroup,
  lineOfHouse, lineOfMonument, lineOfParty, lineOfRuler, lineOfState, lineOfWork, namesOf, nearestAbove, numberDiffers, ofTheTime, parentsOfToday, positionOf, rulerOf,
  rulesInLife, yearsOfDate, rulesOf, rulesProblems, slugsOf, stateRulesOf, tieOfEvent, tieOfRuler, type Party, type Rule, type SliceRules, type StateOffice, type Years, MONUMENT_RULES, monumentRule, type MonumentRule,
} from './lib/wd-slice.ts';

const PROV = { by: 'ingest/wikidata', v: 2 };
const OWN: Src = { id: 'source/morocco-museum' };
const SOURCE = 'wikidata';
// A statement of rule needs its jurisdiction, its years, the mark of an approximate date, and who came before and after.
needQualifiers(['P1001', 'P580', 'P582', 'P1480', 'P1365', 'P1366']);

const json = <T>(file: string): T => JSON.parse(readFileSync(join(ROOT, 'schema', file), 'utf8')) as T;
type LandRow = { id: string; label: string; territory_note?: boolean; provinces: { wikidata: string; label: string }[] };
const LANDS = json<{ lands: LandRow[] }>('lands.json').lands;
const KINDS = json<{ kinds: Record<string, Record<string, [string, string]>> }>('kinds.json').kinds;
const STATES = stateFile();
const RULES: SliceRules = { ...(ruleFile() as unknown as SliceRules), country: country().wikidata };
const MARKS = loadMarks();
const correctedPlayers = new Set<string>();
const FIXED_LABELS = new Map(fixesFile().labels.map((row) => [row[0]!, row]));
// A named roster supports the public sporting record, independently of Wikidata.
type Squad = { source: string; page: number; team: string; sport?: 'athletics'; players: [string, string, number][] };
type OfficeSource = [string, string, string, string, string, string];
type CountryWitness = [string, string, string, string, string, string?];
const evidence = json<{ countryWitnesses: CountryWitness[]; squads: Squad[]; offices: OfficeSource[] }>('person-sources.json');
const countryWitnesses = new Map<string, CountryWitness>();
for (const row of evidence.countryWitnesses) {
  const [q, , , , statement] = row;
  if (countryWitnesses.has(q) || !statement.includes(country().name)) throw new Error(`Invalid country witness for ${q}`);
  countryWitnesses.set(q, row);
}
const officeSources = new Map<string, OfficeSource>();
for (const row of evidence.offices) {
  const [q] = row;
  if (officeSources.has(q)) throw new Error(`Repeated office source for ${q}`);
  officeSources.set(q, row);
}
const football = new Set(['association football player', 'futsal player']);
const athletics = new Set(['athletics competitor', 'marathon runner']);
const squads = new Map<string, { label: string; team: string; source: Src; occupations: Set<string> }[]>();
for (const squad of evidence.squads) {
  for (const [q, label, number] of squad.players) {
    const rows = squads.get(q) ?? [];
    if (rows.some((row) => row.source.id === squad.source)) throw new Error(`Repeated roster entry for ${q}`);
    rows.push({ label, team: squad.team, occupations: squad.sport === 'athletics' ? athletics : football, source: { id: squad.source, loc: `p.${squad.page}, no. ${number}` } });
    squads.set(q, rows);
  }
}
const ABOUT = new Set(RULES.about_dates.values.map((v) => v.wikidata));
const OFFICES = new Map(RULES.generic_office_ids.map((o) => [o.wikidata, o.label]));
/** The type "sovereign state" of Wikidata. */
const SOVEREIGN = 'Q3624078';
/** The offices of rule that have a record of their own, by the id of the record. */
const OFFICE_RECORDS = new Map((RULES.offices ?? []).map((o) => [o.id, o.label]));
const JURISDICTIONS = new Set(RULES.jurisdictions.map((j) => j.wikidata));
const STATE_OFFICES = (json<{ state_offices?: StateOffice[] }>('rulers.json').state_offices ?? []);
for (const o of STATE_OFFICES) OFFICES.set(o.wikidata, o.word);
const topicFile = json<{
  topics: string[][];
  places: { topic: string; place: string; source: string; loc: string; note: string }[];
}>('topics.json');
const TOPICS = new Map(topicFile.topics.map(([slug, q, label, kind, line, examples]) => [q!, { slug: slug!, label: label!, kind: kind!, line: line!, examples }]));
type Listed = { slug: string; label: string; kind: string; names: [string, string][]; line: string; tie: string; flags?: string[]; src: Src };
const GROUPS = json<{ houses: string[][]; listed: Listed[] }>('groups.json');
type ListedWork = { wikidata: string; label: string; author: string; authorLabel: string; spellings?: string[] };
const WORKS = new Map(json<{ works: ListedWork[] }>('works.json').works.map((w) => [w.wikidata, w]));
const AUTHORS = new Map([...WORKS.values()].map((w) => [w.author, w]));
const TYPES = typesFile();
const LEFT_BY_NAME = new Map((TYPES.out ?? []).map((r) => [r[0]!, r]));
const NAMED_TYPES = new Map((TYPES.named ?? []).map((r) => [r[0]!, r]));
const COMPARED = new Map(((JSON.parse(readFileSync(join(ROOT, 'schema', 'states.json'), 'utf8')) as { compared: [string, number, number, Src][] }).compared).map((r) => [r[0], r]));
const TIED = new Map((tiesFile().entities ?? []).map((r) => [r[0]!, r]));
const CARE = new Map((fixesFile().care ?? []).filter((r) => !isRecordRow(r)).map((r) => [r[0]!, r]));
const PARTIES = new Map(fixesFile().parties.map((r) => [r.wikidata, r]));
const PARTY_OF = fixesFile().partyOf;
const ONE_SIDE = fixesFile().oneSide;
const BLOCKED_IDS = blockedIds();
/** Ceuta, Melilla and the smaller Spanish places: the flag `spanish-city` waits until each of the three sentences of its note has a source. */
const FRAMES = json<{ spanish_city: unknown[]; spanish_places: string[][] }>('frames.json');
const SPANISH = new Map(FRAMES.spanish_places.map((r) => [r[0]!, r]));
const EVENT_IN = new Map((fixesFile().eventIn ?? []).map((r) => [r[0]!, r]));

const named = new Set<string>();
let list = false, trial = false;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--land' && process.argv[i + 1]) named.add(`land/${process.argv[++i]}`);
  else if (process.argv[i] === '--list') list = true;
  else if (process.argv[i] === '--trial') trial = true;
  else throw new Error(`Unknown argument ${process.argv[i]}. Use: --land <slug> (once for each land), --list, --trial.`);
}
for (const id of named) if (!LANDS.some((l) => l.id === id)) throw new Error(`schema/lands.json has no land ${id}`);

const left: Record<string, number> = {};
const bump = (why: string, n = 1) => { left[why] = (left[why] ?? 0) + n; };
const srcOf = (q: string): Src => ({ id: 'source/wikidata', loc: q, url: `https://www.wikidata.org/wiki/${q}`, at: HARVESTED });
const isLatin = (s: string | undefined): s is string => s !== undefined && /\p{Script=Latin}/u.test(s) && !/^Q\d+$/.test(s);
const number = (q: string) => Number(q.slice(1));

// 1. The places that have a record, and the lands whose places the places tool has read below the province.
type Place = { id: string; label: string; kind: string; prov?: string; flags?: string[] };
const placeOf = new Map<string, Place>();
const landOf = new Map<string, string>();
for (const l of LANDS) for (const p of l.provinces) landOf.set(p.wikidata, l.id);
const readBelow = new Set<string>();
const UNIT = new Set(['region', 'province', 'prefecture']);
/** The places that hold each place. */
const heldBy = new Map<string, string[]>();
for (const r of allRecords(['place'])) {
  heldBy.set(r.id, (r.rel ?? []).filter((x) => x[0] === 'located_in').map((x) => x[1]));
  const q = r.ext?.wikidata;
  if (!q) continue;
  const prov = typeof r.x?.prov === 'string' ? r.x.prov : undefined;
  placeOf.set(q, { id: r.id, label: r.label, kind: r.kind, ...(prov ? { prov } : {}), ...(r.flags ? { flags: r.flags } : {}) });
  if (prov && !UNIT.has(r.kind) && landOf.has(prov)) readBelow.add(landOf.get(prov)!);
}
const lands = named.size ? named : readBelow;
const provincesRead = new Set(LANDS.filter((l) => lands.has(l.id)).flatMap((l) => l.provinces.map((p) => p.wikidata)));

// 2. Read the stored entities once. Kept in memory: the listed states, the people whose statements name a listed
// jurisdiction or the house of a listed state, and every thing that lies in a unit and is no place.
const stateRows = new Map(stateRowsOf(STATES).map((row) => [row.wikidata, row]));
const labelOf = new Map<string, string>();
const parents = new Map<string, string[]>();
const LISTED = new Map(listedMonuments().map((m) => [m.wikidata, m]));
const listedEntities = new Map<string, WdEntity>();
const stateEntities = new Map<string, WdEntity>();
const people = new Map<string, WdEntity>();
const inUnits: { e: WdEntity; c: ReturnType<typeof classify> }[] = [];
const wanted: Record<'event' | 'group' | 'work', { e: WdEntity; kind: string }[]> = { event: [], group: [], work: [] };
const topicEntities = new Map<string, WdEntity>();
/** The entities of the ruling houses (schema/groups.json), which a type would sort among the states. */
const HOUSES = new Set(GROUPS.houses.map((h) => h[2]!));
const houseEntities = new Map<string, WdEntity>();
const authors = new Map<string, WdEntity>();
/** Every person of the stored copy, for the rules of work order 04; and the states that an office is held over (P1001). */
const allPeople = new Map<string, WdEntity>();
const officeOver = new Map<string, string[]>();
// The types above each entity that is a type itself. An entity whose own type is in no table takes the kind of the
// nearest type above it, for the three classes of `wanted` only.
const above = new Map<string, string[]>();
for (const e of wdEntities()) { const up = ids(e, 'P279'); if (up.length) above.set(e.q, up); }
/** The states of today in which a thing lies (P17 with no last date): the text of a place that has no record. */
const stateToday = new Map<string, string[]>();
/** The entities of the stored copy, and the humans among them (P31 is Q5): a person is no party of a battle. */
const stored = new Set<string>(), humans = new Set<string>();
/** The entities of history: the content-safety list is about organisations of today (lib/blocked-ties.ts). */
const history = new Set<string>();
for (const e of wdEntities()) {
  // The hard block reaches a person who is tied to a listed organisation (lib/blocked-ties.ts).
  if (BLOCKED_IDS.has(e.q)) { bump('left out: the hard block (tied to a listed organisation, or left out by a reader)'); continue; }
  const now = best(e, 'P17').filter((x) => !quals(x).P582).map((x) => val<unknown>(x)).filter((x): x is string => typeof x === 'string');
  if (now.length) stateToday.set(e.q, now);
  stored.add(e.q);
  if (isPast(e)) history.add(e.q);
  if (ids(e, 'P31').includes('Q5')) humans.add(e.q);
  if (e.en) labelOf.set(e.q, e.en);
  if (e.c.P1001) officeOver.set(e.q, ids(e, 'P1001'));
  const up = parentsOfToday(e);
  if (up.length) parents.set(e.q, up);
  if (stateRows.has(e.q)) { stateEntities.set(e.q, e); continue; }
  if (TOPICS.has(e.q)) { topicEntities.set(e.q, e); continue; }
  if (HOUSES.has(e.q)) houseEntities.set(e.q, e);
  if (AUTHORS.has(e.q)) { authors.set(e.q, e); continue; }
  if (LISTED.has(e.q)) listedEntities.set(e.q, e);
  const c = classify(e);
  const higher = c ? undefined : kindAbove(ids(e, 'P31'), (q) => above.get(q) ?? [], typeRow);
  const cls = c && c !== 'skip' ? c.cls : undefined;
  const mine = c && c !== 'skip' ? c : higher;
  if (mine && (mine.cls === 'event' || mine.cls === 'group' || mine.cls === 'work')) {
    // A battle that the source types as a siege too is a siege: the word says more.
    const kind = mine.kind === 'battle' && ids(e, 'P31').some((t) => typeRow(t)?.kind === 'siege') ? 'siege' : mine.kind;
    wanted[mine.cls].push({ e, kind });
    continue;
  }
  if (cls === 'state') { bump('typed as a state and not on the list of schema/states.json: waits for the set of the states'); continue; }
  if (cls === 'person') {
    allPeople.set(e.q, e);
    const names = officeStatements(e, ABOUT).some((s) => OFFICES.has(s.office) && ((s.of !== undefined && JURISDICTIONS.has(s.of)) || RULES.offices?.some((o) => o.wikidata === s.office)));
    if (names || officeStatements(e, ABOUT).some((s) => STATE_OFFICES.some((o) => o.wikidata === s.office)) || ids(e, 'P53').some((q) => stateRows.has(q))) people.set(e.q, e);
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

{
  const wrong: string[] = [];
  const same = (q: string, label: string, file: string) => { if (labelOf.get(q) !== label) wrong.push(`${file} calls ${q} "${label}"; the stored Wikidata calls it "${labelOf.get(q) ?? '(no entity)'}"`); };
  for (const [q, t] of TOPICS) { const fix = FIXED_LABELS.get(q); same(q, fix ? fix[1]! : t.label, fix ? 'schema/record-fixes.json (labels)' : 'schema/topics.json'); if (fix && fix[2] !== t.label) wrong.push(`schema/record-fixes.json (labels) gives ${q} the label "${fix[2]}"; schema/topics.json says "${t.label}"`); }
  for (const o of STATE_OFFICES) same(o.wikidata, o.label, 'schema/rulers.json (state_offices)');
  for (const w of WORKS.values()) { same(w.wikidata, w.label, 'schema/works.json'); same(w.author, w.authorLabel, 'schema/works.json'); }
  for (const h of GROUPS.houses) same(h[2]!, h[3]!, 'schema/groups.json (houses)');
  for (const [name, table] of [['schema/wikidata-types.json (named)', NAMED_TYPES], ['schema/wikidata-types.json (out)', LEFT_BY_NAME], ['schema/ties.json (entities)', TIED], ['schema/record-fixes.json (care)', CARE], ['schema/record-fixes.json (eventIn)', EVENT_IN], ['schema/record-fixes.json (parties)', new Map([...PARTIES].map(([q, r]) => [q, [q, r.label]]))], ['schema/frames.json (spanish_places)', SPANISH]] as const) {
    for (const [q, row] of table) same(q, row[1]!, name);
  }
  for (const r of EVENT_IN.values()) { same(r[2]!, r[3]!, 'schema/record-fixes.json (eventIn)'); if (!LANDS.some((l) => l.id === r[4])) wrong.push(`schema/record-fixes.json (eventIn): no land ${r[4]}`); }
  // A fifth value says where the words were read: the stored copy has no name of that entity. When it has one, it must agree.
  for (const [q, label, , , read] of fixesFile().words) if (read ? label && labelOf.get(q!) !== undefined && labelOf.get(q!) !== label : labelOf.get(q!) !== label) wrong.push(`schema/record-fixes.json (words) calls ${q} "${label}"; the stored Wikidata calls it "${labelOf.get(q!) ?? '(no entity)'}"`);
  if (wrong.length) throw new Error(wrong.join('\n'));
}
/** The name of an entity that has no record, in the words that schema/record-fixes.json (`words`) gives it. */
const WORDS = new Map(fixesFile().words.map((r) => [r[0]!, r]));
const nameOf = (q: string): string | undefined => WORDS.get(q)?.[2] ?? labelOf.get(q);
/** The label of an entity whose label a person may set (schema/record-fixes.json): a state, a subject, an event. */
const handLabel = (e: WdEntity): string | undefined => FIXED_LABELS.get(e.q)?.[2] ?? e.en;
/** The dates of a book in the place of those that the entity has not, or has wrong (schema/record-fixes.json, `dates`). */
const RELS = relReader();
const FIXED_DATES = new Map(fixesFile().dates.filter((d) => d.wikidata).map((d) => [d.wikidata!, d]));
const usedDates = new Set<string>();
function datesFrom(e: WdEntity, src: Src[], start: DateV | undefined, end: DateV | undefined): { start?: DateV; end?: DateV } {
  const fix = FIXED_DATES.get(e.q);
  if (fix && fix.label !== e.en) throw new Error(`schema/record-fixes.json (dates) calls ${e.q} "${fix.label}"; the stored Wikidata calls it "${e.en}"`);
  if (fix) {
    usedDates.add(e.q);
    const s = src.push({ ...fix.src }) - 1;
    if (fix.start !== undefined) start = fix.start ? { ...fix.start, s } : undefined;
    if (fix.end !== undefined) end = fix.end ? { ...fix.end, s } : undefined;
  }
  return { ...(start ? { start } : {}), ...(end ? { end } : {}) };
}

// 4. The states of the list.
const registry = Registry.load((rec) => rec.prov.by === PROV.by, { remember: true });
// A record of islam.museum that stands for an entity has its key, also where only a row of schema/record-fixes.json joins the two.
for (const [key, id] of ownedByIm()) registry.claim(id, [`wikidata:${key.slice(key.indexOf(' ') + 1)}`]);
type State = { e: WdEntity; row: StateRow; src: Src[]; id: string; label: string; kind: string; kindWord: string; start?: DateV; end?: DateV; years?: Years;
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
for (const row of stateRows.values()) {
  const { id, wikidata: q, label, kind } = row;
  const e = stateEntities.get(q);
  if (!e) throw new Error(`schema/states.json lists ${q} (${label}); the stored Wikidata has no such entity`);
  const fix = FIXED_LABELS.get(q);
  if (fix && fix[1] !== e.en) throw new Error(`schema/record-fixes.json (labels) calls ${q} "${fix[1]}"; the stored Wikidata calls it "${e.en}"`);
  if ((fix ? fix[2] : e.en) !== label) throw new Error(`schema/states.json calls ${q} "${label}"; ${fix ? `schema/record-fixes.json (labels) gives it the label "${fix[2]}"` : `the stored Wikidata calls it "${e.en}"`}`);
  const kindWord = KINDS.state?.[kind]?.[0];
  if (!kindWord) throw new Error(`schema/states.json gives ${id} the kind "${kind}", which schema/kinds.json does not have for a state`);
  const got = registry.mint('state', [id.slice('state/'.length)], [`wikidata:${q}`]);
  if (got !== id) throw new Error(`schema/states.json gives ${q} the id ${id}; the registry gives it ${got}`);
  const src = [srcOf(q)];
  const { start, end } = datesFrom(e, src, dateOf(e, ABOUT, 'P571'), dateOf(e, ABOUT, 'P576'));
  if (start && end && end.y < start.y) throw new Error(`${q} (${label}): the stored Wikidata ends the state before it begins. Look at the entity.`);
  const chapter = chapterOfState(label, start, end);
  states.set(id, {
    e, row, src, id, label, kind, kindWord, ...(start ? { start } : {}), ...(end ? { end } : {}),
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
  const stated = [...rulesOf(e, RULES, yearsOf), ...stateRulesOf(e, STATE_OFFICES, ABOUT)];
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
// The author of a listed work is a person of the museum, with no rule.
for (const e of authors.values()) {
  const life = lifeDates(dateOf(e, ABOUT, 'P569'), dateOf(e, ABOUT, 'P570'));
  if (life.left) { bump(`dates: ${life.left}`); console.log(`  dates of a life: ${e.q} "${e.en}": ${life.left}`); }
  rulers.push({ e, rules: [], ...(life.start ? { start: life.start } : {}), ...(life.end ? { end: life.end } : {}) });
}
const first = (r: Ruler) => Math.min(...r.rules.map((s) => s.from ?? s.at ?? s.to ?? Infinity));
rulers.sort((a, b) => (first(a) === first(b) ? 0 : first(a) - first(b)) || number(a.e.q) - number(b.e.q));
for (const r of rulers) {
  const state = r.rules.length ? states.get(r.rules[0]!.over) : undefined;
  const year = first(r);
  const id = registry.mint('person', slugsOf(r.e.en!, [...(state ? [houseWord(state.label, state.kindWord) ?? state.label] : []), ...(Number.isFinite(year) ? [String(year)] : [])]), [`wikidata:${r.e.q}`]);
  idOf.set(r.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? r.e.en!);
}
/** The states that each ruler ruled, by the Wikidata id of the person. */
const ruledBy = new Map(rulers.map((r) => [r.e.q, new Set(r.rules.map((s) => s.over))]));

// 6. The monuments of the lands, where they belong to the time of a listed state.
type Monument = { e: WdEntity; kind: string; start?: DateV; up?: Place; row?: ListedMonument; /** The rule that brought the monument, for the trial list. */ by: MonumentRule };
const ancientPeriods = (JSON.parse(readFileSync(join(ROOT, 'schema', 'ancient.json'), 'utf8')) as { joinedPeriods: string[][] }).joinedPeriods;
const monuments: Monument[] = [];
const up = (q: string) => parents.get(q) ?? [];
const inLand = (q: string) => { const p = placeOf.get(q); return p?.prov !== undefined && provincesRead.has(p.prov); };
/** The rulers of a state among the values of these properties of a monument. */
const rulersIn = (e: WdEntity, props: string[], state?: string) =>
  [...new Set(props.flatMap((p) => best(e, p).map((x) => val<unknown>(x))))].filter((q): q is string => typeof q === 'string' && (state ? ruledBy.get(q)?.has(state) === true : ruledBy.has(q)));
for (const { e, c } of inUnits) {
  if (!nearestAbove(e.q, up, inLand)) continue;
  if (LEFT_BY_NAME.has(e.q)) { bump('left out by name (schema/wikidata-types.json, `out`)'); continue; }
  if (c === 'skip') { bump('in the lands: kind skipped (a type that schema/wikidata-types.json leaves out on purpose)'); continue; }
  if (!c) { bump('in the lands: type not in the table (schema/wikidata-types.json)'); continue; }
  if (c.cls !== 'monument') { bump(`in the lands: of the class ${c.cls}, which this rule set does not read`); continue; }
  if (!isLatin(e.en)) { bump('monument with no English name'); continue; }
  const date = dateOf(e, ABOUT, 'P571');
  let kept: Monument | undefined;
  let why = 'no listed state has years';
  for (const s of states.values()) {
    // A government abroad or in one part of the country gives no time to a monument.
    if (!s.years || !s.row.line) continue;
    const got = ofTheTime(date, { by: rulersIn(e, ['P88', 'P112', 'P84', 'P170'], s.id).length > 0, named: rulersIn(e, ['P138'], s.id).length > 0 }, s.years);
    if (!got.keep) { why = got.why; continue; }
    if (got.left) { bump(`monument: ${got.left}`); console.log(`  date left out: ${e.q} "${e.en}"`); }
    // The land holds the monument, so a place record stands above it.
    kept = { e, kind: c.kind, by: 'state', ...(got.start ? { start: got.start } : {}), up: placeOf.get(nearestAbove(e.q, up, (q) => placeOf.has(q))!)! };
    break;
  }
  // A monument of no listed state: it is in by its place, and the floor decides whether it has a page (work order 05, rule 1).
  if (!kept) {
    bump(`monument of no listed state, in by its place: ${why}`);
    kept = { e, kind: c.kind, by: monumentRule({ dated: date !== undefined, founder: ids(e, 'P88').length + ids(e, 'P112').length > 0, articles: e.nsl }), ...(date ? { start: date } : {}), up: placeOf.get(nearestAbove(e.q, up, (q) => placeOf.has(q))!)! };
  }
  if (stopsByWords(e)) { bump('skip: content-safety (the words of the entity)'); continue; }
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
  monuments.push({ e, kind: c.kind, by: 'list', row, ...(start ? { start } : {}), ...(above ? { up: placeOf.get(above)! } : {}) });
}
// The words of the source with their slips taken out, or the label by hand (schema/record-fixes.json, `labels`).
for (const m of monuments) { const label = tidyLabel(handLabel(m.e)!); if (label !== m.e.en) { bump('label of a monument repaired'); m.e = { ...m.e, en: label }; } }
// The monument with more articles takes the plain name; the other one takes the name with its place.
monuments.sort((a, b) => b.e.nsl - a.e.nsl || number(a.e.q) - number(b.e.q));
for (const m of monuments) {
  const id = registry.mint('monument', slugsOf(m.e.en!, m.up ? [m.up.label] : []), [`wikidata:${m.e.q}`]);
  idOf.set(m.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? m.e.en!);
}

// 6b. The events, the groups, the works and the subjects: first the choice and the ids, then the records.
/** The record of an entity in one of these classes: a record of this tool, or one that islam.museum owns. */
const OWNED = ownedByIm();
const recordOf = (q: string, ...classes: string[]): string | undefined => {
  const own = q === undefined ? undefined : idOf.get(q);
  if (own && classes.includes(own.slice(0, own.indexOf('/')))) return own;
  if (classes.includes('place') && placeOf.has(q)) return placeOf.get(q)!.id;
  return classes.map((c) => OWNED.get(`${c} ${q}`)).find((x) => x !== undefined);
};
for (const [id, label] of imLabel) labelAt.set(id, label);
const unsafe = (e: WdEntity): boolean => stopsByWords(e);
const placesIn = (e: WdEntity, ...props: string[]): Place[] => [...new Set(props.flatMap((p) => best(e, p).map((x) => val<unknown>(x))))].flatMap((q) => (typeof q === 'string' && placeOf.has(q) ? [placeOf.get(q)!] : []));
const byArticles = <T extends { e: WdEntity }>(list: T[]): T[] => list.sort((a, b) => b.e.nsl - a.e.nsl || number(a.e.q) - number(b.e.q));

/** The last year that a date can mean. */
const yearsLast = (d: DateV): number => yearsOfDate(d)[1] + (d.p === 'circa' ? 15 : 0);
/** The people whose words must be read by hand before they have a record: printed for the reader, and written nowhere. */
const handReading: string[] = [];
const heldList: { q: string; label?: string; why: string }[] = [];
const ABROAD = abroadIn(STATES).ids;
const ofThisGround = (id: string): boolean => !ABROAD.has(id);

const todayTakesPart = (when: { start?: { y: number }; end?: { y: number } }): boolean => partyOfItsTime(states.get(idOf.get(country().wikidata) ?? ''), when);

type Event = { e: WdEntity; kind: string; src: Src[]; start?: DateV; end?: DateV; places: Place[]; states: string[] };
const events: Event[] = [];
for (const { e, kind } of wanted.event) {
  if (LEFT_BY_NAME.has(e.q)) { bump('left out by name (schema/wikidata-types.json, `out`)'); continue; }
  const places = placesIn(e, 'P276', 'P131');
  const when = datesOfEvent(e, ABOUT);
  const states = [...new Set(ids(e, 'P710').flatMap((q) => (q === country().wikidata && !todayTakesPart(when) ? [] : recordOf(q, 'state') ?? [])))];
  const got = keepEvent(kind, { places: places.length, states: states.filter(ofThisGround).length, row: TIED.has(e.q) || PARTIES.has(e.q) });
  if (!got.keep) { bump(got.why); continue; }
  if (!isLatin(e.en)) { bump('event with a tie and no English name'); console.log(`  no English name: ${e.q} (event)`); continue; }
  if (unsafe(e)) { bump('skip: content-safety (the words of the entity)'); continue; }
  const src = [srcOf(e.q)];
  for (const why of when.left) { bump(why); console.log(`  ${why}: ${e.q} "${e.en}"`); }
  events.push({ e, kind, src, places, states, ...datesFrom(e, src, when.start, when.end) });
}
for (const v of byArticles(events)) {
  const label = handLabel(v.e)!;
  if (v.start && v.end && v.end.y < v.start.y) { bump('event that ends before it begins: the end is left out'); console.log(`  end before the start: ${v.e.q} "${v.e.en}"`); delete v.end; }
  const id = registry.mint('event', slugsOf(label, [...(v.start ? [String(v.start.y)] : []), ...v.places.map((p) => p.label)]), [`wikidata:${v.e.q}`]);
  idOf.set(v.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? label);
}

type Group = { e: WdEntity; kind: string; words: string; places: Place[] };
const groups: Group[] = [];
for (const { e, kind } of wanted.group) {
  if (LEFT_BY_NAME.has(e.q)) { bump('left out by name (schema/wikidata-types.json, `out`)'); continue; }
  const said = GROUP_PLACES.map(([p, words]) => ({ words, places: placesIn(e, p) })).find((x) => x.places.length);
  // An army of history comes in by a row alone: its kind by name, and its tie (docs/editorial/frames.md, section 5).
  const got = kind === 'army' && NAMED_TYPES.has(e.q) && TIED.has(e.q) && !stopsByWords(e) ? { keep: true as const } : keepGroup(e, kind, said?.places.length ?? 0, { founded: dateOf(e, ABOUT, 'P571'), here: ids(e, 'P17').includes(country().wikidata) || TIED.has(e.q) });
  if (!got.keep) { bump(got.why); continue; }
  if (!isLatin(e.en)) { bump('group with a tie and no English name'); console.log(`  no English name: ${e.q} (group)`); continue; }
  groups.push({ e, kind, words: said?.words ?? '', places: said?.places ?? [] });
}
for (const g of byArticles(groups)) {
  const id = registry.mint('group', slugsOf(g.e.en!, g.places.map((p) => p.label)), [`wikidata:${g.e.q}`]);
  idOf.set(g.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? g.e.en!);
}
/** The record of the ruling house of a state, by the Wikidata id that the two share. */
const houseOf = new Map<string, string>();
for (const [slug, label, q] of GROUPS.houses as [string, string, string][]) {
  registry.claim(`group/${slug}`, [`list:group/${slug}`]);
  houseOf.set(q, `group/${slug}`);
  labelAt.set(`group/${slug}`, label);
}
for (const g of GROUPS.listed) { registry.claim(`group/${g.slug}`, [`list:group/${g.slug}`]); labelAt.set(`group/${g.slug}`, g.label); }

for (const [q, t] of TOPICS) {
  const id = registry.mint('topic', [t.slug], [`wikidata:${q}`]);
  if (id !== `topic/${t.slug}`) throw new Error(`schema/topics.json gives ${q} the slug ${t.slug}; the registry gives it ${id}`);
  idOf.set(q, id);
  labelAt.set(id, t.label);
}

type Work = { e: WdEntity; kind: string; authors: string[]; subjects: string[] };
const works: Work[] = [];
/** The works whose author is a person of the museum, or whose subject is a record. Read twice: the authors of the first round are people of work order 04, whose own works come after them. */
function readWorks(): void {
  for (const { e, kind } of wanted.work) {
    if (works.some((w) => w.e.q === e.q)) continue;
    const by = [...new Set(ids(e, 'P50').flatMap((q) => recordOf(q, 'person') ?? []))];
    const on = [...new Set(ids(e, 'P921').flatMap((q) => recordOf(q, 'person', 'place', 'state', 'event', 'monument', 'group', 'topic') ?? []))];
    const got = keepWork(by.length, on.filter(ofThisGround).length);
    if (!got.keep) { bump(got.why); continue; }
    if (!isLatin(e.en)) { bump('work with a tie and no English name'); console.log(`  no English name: ${e.q} (work)`); continue; }
    if (unsafe(e)) { bump('skip: content-safety (the words of the entity)'); continue; }
    works.push({ e, kind, authors: by, subjects: on });
  }
}
readWorks();
for (const w of WORKS.keys()) if (!works.some((x) => x.e.q === w)) throw new Error(`schema/works.json lists ${w}, and the rules make no record of it`);
// 6c. The people with a stated tie who are no rulers (work order 04, section 5). First the choice and the ids, then the records.
type Kept = { e: WdEntity; by: Branch[]; age: Age; subjectOf?: string; start?: DateV; end?: DateV; offices: Held[]; work: string[]; allOffices: Held[] };
const kept: Kept[] = [];
const keptOf = new Map<string, Kept>();
{
  const readOpenings = new Map<string, 'clean' | 'hit'>(), textOf = new Map<string, string>(), englishOf = new Map<string, string>(), openingsOf = new Map<string, string[]>();
  const NAMES = /\b(?:Moroc|Maroc|Marok)|مغرب/iu;
  const openings = rawFile('index/wikipedia-openings/openings.jsonl');
  // The ground work reads more on request, into a file of its own.
  const asked = rawFile('index/wikipedia-openings/openings-people-20261227.jsonl');
  // The second text on a person: the opening of the article. Without the file nobody of our time could be judged.
  if (!existsSync(openings)) throw new Error(`${openings} is missing: run this tool with MUSEUM_RAW on the harvest`);
  for (const r of [openings, asked].flatMap((f) => [...readJsonl<{ id: string; lang?: string; title?: string; text?: string; wiki?: string }>(f)])) {
    // Two sentences of the Simple English Wikipedia are no second text on a person.
    if ((r.text ?? '').length < 40 || r.wiki === 'simplewiki') continue;
    textOf.set(r.id, `${textOf.get(r.id) ?? ''} ${r.text}`);
    if (r.lang === 'en') englishOf.set(r.id, r.text!);
    openingsOf.set(r.id, [...(openingsOf.get(r.id) ?? []), r.text!]);
    const hit = findBlocked(`${r.title ?? ''} \n ${r.text}`).length > 0;
    if (hit || !readOpenings.has(r.id)) readOpenings.set(r.id, hit ? 'hit' : 'clean');
  }
  const onList = new Set((JSON.parse(readFileSync(join(WORK, 'must', 'people-top-1500.json'), 'utf8')) as { id: string }[]).map((x) => x.id));
  const caution = json<{ person_desc: string; person_occupation: string; living_text: string; living_keep: { wikidata: string; label: string }[]; keep: { wikidata: string }[] }>('caution.json');
  const [cautionDesc, cautionWork] = [new RegExp(caution.person_desc, 'i'), new RegExp(caution.person_occupation, 'i')];
  const cautionText = new RegExp(caution.living_text, 'iu');
  const livingKeep = new Map(caution.living_keep.map((k) => [k.wikidata, k.label]));
  const cautionKeep = new Set(caution.keep.map((k) => k.wikidata));
  const enough = new Set(livingFile().public);
  const values = valueReader(valuesFile());
  const have = new Set(rulers.map((r) => r.e.q));
  const writers = new Set(works.flatMap((w) => ids(w.e, 'P50')));
  const thisYear = editionYear();
  const ofCountry = (st: string): boolean => st === idOf.get(country().wikidata);
  for (const e of allPeople.values()) {
    if (have.has(e.q)) continue;
    const at = (p: string): boolean => ids(e, p).some((q) => recordOf(q, 'place', 'monument') !== undefined);
    const life = lifeDates(dateOf(e, ABOUT, 'P569'), dateOf(e, ABOUT, 'P570'));
    const word = (kind: 'occupation' | 'office', q: string): string | undefined => { const l = labelOf.get(q); return l && !/^Q\d+$/.test(l) ? values.read(kind, l, e.q) : undefined; };
    // A title of nobility (P97) is no office.
    const held39 = new Set(ids(e, 'P39'));
    const stated = officeStatements(e, ABOUT).filter((s) => labelOf.has(s.office) && held39.has(s.office));
    // An office after the death or before the birth is none of this person (check `lives`).
    const inLife = stated.filter((s) => !(life.end && s.from !== undefined && s.from > yearsLast(life.end)) && !(life.start && s.to !== undefined && s.to < life.start.y));
    if (inLife.length < stated.length) bump('office of a person outside the years of the life: left out', stated.length - inLife.length);
    const ofState = inLife.filter((s) => officeOfTheState(labelOf.get(s.office)!) && [...(officeOver.get(s.office) ?? []), ...(s.of ? [s.of] : [])].some((q) => { const st = recordOf(q, 'state'); return st !== undefined && ofThisGround(st); }));
    const age = ageOf(life.start, life.end, thisYear);
    // A subject of a state of the list counts as a citizen does: Ibn Tumart has the Almohad Caliphate, and no Morocco.
    const subjectOf = ids(e, 'P27').map((q) => recordOf(q, 'state')).find((s) => s !== undefined && ofThisGround(s));
    const words = `${e.den ?? ''} ${textOf.get(e.q) ?? ''}`;
    // The house of a family is a tie of the past: nobody of our time comes in by birth (frame 7).
    const by = branchesOf({
      office: ofState.length > 0, author: writers.has(e.q), born: at('P19'), died: at('P20') && !(age === 'alive?' && !life.end), buried: at('P119') && !(age === 'alive?' && !life.end), active: at('P937'),
      member: [...ids(e, 'P463'), ...(age === 'old' ? ids(e, 'P53') : [])].some((q) => houseOf.has(q) || recordOf(q, 'group') !== undefined),
      citizen: subjectOf !== undefined, listed: onList.has(e.q),
      // The second text guards against a citizenship of our time that nothing else bears out; the articles on people of the past were not harvested.
      named: subjectOf !== undefined && (age === 'old' || countryWitnesses.has(e.q) || NAMES.test(words) || (!ofCountry(subjectOf) && namesTheState(words, labelAt.get(subjectOf)!))),
    });
    if (!by.length) { bump(ids(e, 'P27').includes(country().wikidata) ? 'person: a citizen with no other tie' : 'person with no tie'); continue; }
    if (LEFT_BY_NAME.has(e.q)) { bump('left out by name (schema/wikidata-types.json, `out`)'); continue; }
    const rawWork = ids(e, 'P106').map((q) => labelOf.get(q) ?? '');
    if (!cautionKeep.has(e.q) && (rawWork.some((w) => cautionWork.test(w)) || cautionDesc.test(e.den ?? '') || (age !== 'old' && cautionIn(englishOf.get(e.q) ?? '', e.en ?? '', [cautionDesc, cautionWork]) !== undefined))) { heldList.push({ q: e.q, label: e.en, why: 'caution' }); bump('person: the caution of the museum (schema/caution.json)'); if (age === 'old') console.log(`  caution: ${e.q} "${e.en}" (${life.start?.y ?? '?'} to ${life.end?.y ?? '?'})`); continue; }
    // Of a person who may be living the whole opening is read, not the first sentence alone.
    if (livingKeep.has(e.q) && livingKeep.get(e.q) !== e.en) throw new Error(`schema/caution.json (living_keep) calls ${e.q} "${livingKeep.get(e.q)}"; the stored file has "${e.en}"`);
    const charge = !cautionKeep.has(e.q) && !livingKeep.has(e.q) && (age === 'alive?' || age === 'undated') ? chargeIn(openingsOf.get(e.q) ?? [], cautionText) : undefined;
    if (charge) { heldList.push({ q: e.q, label: e.en, why: 'caution: the text of a person who may be living' }); bump('person: the caution of the museum, the whole text of a person who may be living'); continue; }
    const held = (list: typeof stated): Held[] => list.flatMap((s) => { const w = word('office', s.office); return w ? [{ office: w, ...(s.from !== undefined ? { from: s.from } : {}), ...(s.to !== undefined ? { to: s.to } : {}) }] : []; });
    // "Minister of Justice" does not say whose: the line names the state.
    const heldFor = (list: typeof stated): Held[] => list.flatMap((s) => held([s]).map((h) => {
      const st = [...(officeOver.get(s.office) ?? []), ...(s.of ? [s.of] : [])].map((q) => recordOf(q, 'state')).find((x) => x !== undefined && ofThisGround(x));
      const label = labelAt.get(st!)!;
      return { ...h, office: namesTheState(h.office, label) || /^(?:sultan|king|queen|emir|amir) of /i.test(h.office) ? h.office : `${h.office} in ${ofCountry(st!) ? country().name : stateInSentence(label)}` };
    }));
    // The values are read last: a value of somebody who gets no record needs no reader.
    const asked = { ...(isLatin(e.en) ? { label: e.en } : {}), age, read: stopsByWords(e) ? 'hit' as const : cautionKeep.has(e.q) && readOpenings.has(e.q) ? 'clean' as const : readOpenings.get(e.q) ?? 'none' as const, minor: isMinor(life.start, life.end, thisYear) };
    const early = heldBack({ ...asked, publicLife: true, does: true });
    const work = early ? [] : ids(e, 'P106').flatMap((q) => word('occupation', q) ?? []);
    const why = early ?? heldBack({ ...asked, does: held(inLife).length > 0 || work.length > 0, publicLife: held(inLife).length > 0 || work.some((w) => enough.has(w)) });
    if (why) { heldList.push({ q: e.q, label: e.en, why }); bump(`person: ${why}`); if (why.includes('by hand')) handReading.push(`${e.q} ${age}`); continue; }
    if (life.left) { bump(`dates: ${life.left}`); console.log(`  dates of a life: ${e.q} "${e.en}": ${life.left}`); }
    const living = age === 'alive?' || age === 'undated';
    const start = living ? yearOnly(life.start) : life.start;
    const k: Kept = { e, by, age, ...(subjectOf ? { subjectOf } : {}), ...(start ? { start } : {}), ...(life.end ? { end: life.end } : {}), offices: heldFor(ofState), allOffices: held(inLife), work: [...new Set(work)] };
    kept.push(k);
    keptOf.set(e.q, k);
  }
  values.done();
}
for (const k of byArticles(kept)) {
  const near = [...placesIn(k.e, 'P19'), ...placesIn(k.e, 'P20')].map((p) => p.label);
  const id = registry.mint('person', slugsOf(k.e.en!, [...(k.end ?? k.start ? [String((k.end ?? k.start)!.y)] : []), ...near]), [`wikidata:${k.e.q}`]);
  idOf.set(k.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? k.e.en!);
}
readWorks();
for (const w of byArticles(works)) {
  const id = registry.mint('work', slugsOf(w.e.en!, w.authors.map((a) => labelAt.get(a) ?? '')), [`wikidata:${w.e.q}`]);
  idOf.set(w.e.q, id);
  labelAt.set(id, imLabel.get(id) ?? w.e.en!);
}
for (const [cls, list] of Object.entries({ event: events, group: groups, work: works })) {
  if (list.length > 2000) throw new Error(`${list.length} records of the class ${cls}: a person must look at the rule first. The first: ${list.slice(0, 30).map((x) => x.e.en).join('; ')}`);
}

// 7. Make the records.
const year = (t: unknown): number | undefined => dateFromWikidata(t as WdTime | undefined)?.y;
type Cls = 'state' | 'person' | 'monument' | 'event' | 'group' | 'work' | 'topic';
const recs: Record<Cls, Rec[]> = { state: [], person: [], monument: [], event: [], group: [], work: [], topic: [] };
const neverShown: string[] = [];
/** The index of the source row of an entity in `src`. A statement of another entity than the record's own names that entity. */
const rowOf = (src: Src[], q: string): number => { const at = src.findIndex((x) => x.loc === q); return at >= 0 ? at : src.push(srcOf(q)) - 1; };
const push = (cls: Cls, rec: Rec, e: WdEntity) => {
  // An event has its kinds from its type too (careOfEvent); a record of another class has those of its row alone.
  rec = withCare(rec, CARE.get(e.q));
  // Last line of the hard block: the finished record is tested as a whole.
  const look = lastLook(rec, e.q, isPast(e));
  if (look.cut) {
    bump('a name of an entity of history that meets the content-safety list: the name is left out, the record stays');
    console.log(`  name left out: ${e.q}`);
  }
  if (!look.rec) { bump('skip: content-safety (finished record)'); return; }
  rec = look.rec;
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
  else if (s.row.here && s.row.here[0] === s.row.here[1]) {
    const chapter = chapterForYear(s.row.here[0]);
    if (chapter) rel.push(['in_period', chapter.id, { s: s.row.tieSource ? s.src.length : 0, by: 'date' }]);
  }
  else for (const c of s.row.here ? chaptersOfSpan({ y: s.row.here[0], p: 'year' }, { y: s.row.here[1], p: 'year' })
    // A sovereign state of today has no last year in the source: it lives on.
    : chaptersOfSpan(s.start, s.end ?? (ids(s.e, 'P31').includes(SOVEREIGN) ? { y: editionYear(), p: 'year' } : undefined))) rel.push(['in_period', c, { s: 0, by: 'date' }]);
  const seats: string[] = [];
  for (const item of best(e, 'P36')) {
    const place = placeOf.get(val<string>(item));
    const [from, to] = [year(quals(item).P580), year(quals(item).P582)];
    // A seat for a part of the time is said with its years: Temsamane was the seat of Nekor from 710 to 760, and then Nekor.
    const during = (name: string): string => (from !== undefined && to !== undefined && (from !== s.start?.y || to !== s.end?.y) ? `${name} (${yearInWords(from)} to ${yearInWords(to)})` : name);
    if (!place) {
      const name = nameOf(val<string>(item));
      // The capital of a power abroad says nothing of its part here (Rio de Janeiro, for the Portuguese empire).
      if (name && isLatin(name) && !s.row.here) seats.push(during(name));
      bump('seat of a state that is no place record: no relation, its name in the line');
      continue;
    }
    rel.push(['seat_at', place.id, { s: 0, ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) }]);
    seats.push(during(place.label));
  }
  // A seat that the entity lacks, from a page of a book (schema/record-fixes.json, `rels`).
  const paged: Src[] = s.row.tieSource ? [s.row.tieSource] : [];
  for (const row of RELS.of(e)) {
    const place = [...placeOf.values()].find((p) => p.id === row.target);
    if (row.pred !== 'seat_at' || !place) throw new Error(`schema/record-fixes.json (rels): ${e.q} "${row.label}": only a seat that is a place of the museum can be given to a state`);
    if (place.label !== row.targetLabel) throw new Error(`schema/record-fixes.json (rels) calls ${row.target} "${row.targetLabel}"; the record is "${place.label}"`);
    rel.push(['seat_at', place.id, { s: s.src.length + paged.push(row.src) - 1 }]);
    seats.push(place.label);
  }
  const from = [...s.src, ...paged];
  // The state before, and the founder: only where the other one is a record of the museum.
  for (const [p, pred] of [['P155', 'follows'], ['P1365', 'successor_of'], ['P112', 'founded_by']] as const) {
    for (const q of ids(e, p)) {
      const target = idOf.get(q);
      const fits = target !== undefined && target !== s.id && target.startsWith(pred === 'founded_by' ? 'person/' : 'state/');
      if (!fits) { bump(`state: ${pred === 'founded_by' ? 'the founder' : 'the state before'} is no record yet: no relation`); continue; }
      if (!rel.some((r) => r[0] === pred && r[1] === target)) rel.push([pred, target!, { s: 0 }]);
    }
  }
  // The comparison of the rulers with a printed list, where a person made it.
  const compared = COMPARED.get(s.id);
  push('state', {
    id: s.id, kind: s.kind, label: s.label, names, desc: lineOfState(s.kindWord, s.start, s.end, seats, e.q === country().wikidata),
    ...(s.row.tie ? { tie: s.row.tie } : {}), ...datesOfEntity(compared ? [...from, compared[3]] : from, e.q, s.start, s.end), rel, ext: { wikidata: e.q }, src: compared ? [...from, compared[3]] : from, prov: PROV,
    ...(compared ? { x: { compared: { from: compared[1], to: compared[2], s: from.length } } } : {}), imp: s.row.line ? 1 : 2, ...(s.row.flag ? { flags: [s.row.flag] } : {}),
  }, e);
}

const territory = (places: Place[], inStates: string[] = []): boolean => places.some((p) => p.flags?.includes('western-sahara')) || inStates.some((s) => states.get(s)?.row.flag === 'western-sahara');
// Who came after whom, from the statement "replaced by" of the one before; and the children that a parent names.
/** The chapter of each ruler, for a monument that has no date and names the ruler as its founder. */
const chapterOfPerson = new Map<string, string>();
const lifeOfPerson = new Map<string, [start: DateV | undefined, end: DateV | undefined]>();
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

/** The states, or the offices, that each ruler held. */
/** True for one of two who began to rule in one year over one state: rivals, and neither came after the other. */
const beganWith = (rule: { replaces?: string; over: string; from?: number }): boolean => rulers.find((r) => r.e.q === rule.replaces)?.rules.some((s) => s.over === rule.over && s.from !== undefined && s.from === rule.from && (s.to ?? s.from) - s.from >= 2) ?? false;
const ruledOver = new Map(rulers.map((r) => [r.e.q, new Set(r.rules.map((s) => s.over))]));
/** "Citizen of Morocco.", and of a life of the past "From Morocco." or "Subject of the Almohad Caliphate.". */
const subjectWords = (k: Kept): string => (k.subjectOf !== idOf.get(country().wikidata) ? `Subject of ${stateInSentence(labelAt.get(k.subjectOf!)!)}.` : k.age === 'old' ? `From ${country().name}.` : `Citizen of ${country().name}.`);
const PLAIN_WORK = new Set(livingFile().occupations);
const trialRows: Record<string, unknown>[] = [];
/** True for a person of our time who rules nothing: the page says the office, the work or the record, and nothing of the family (frame 7). */
const isPrivate = (q: string): boolean => { const a = keptOf.get(q)?.age; return a === 'alive?' || a === 'undated'; };
for (const r of [...rulers, ...kept.map((k): Ruler => ({ e: k.e, rules: [], ...(k.start ? { start: k.start } : {}), ...(k.end ? { end: k.end } : {}) }))]) {
  const { e, rules } = r;
  const mine = keptOf.get(e.q);
  const alone = isPrivate(e.q);
  const id = idOf.get(e.q)!;
  const src: Src[] = [srcOf(e.q)];
  // A birth or a death that a page of a book corrects: of a person of the past, never of one who may be living.
  if (alone && FIXED_DATES.has(e.q)) throw new Error(`schema/record-fixes.json (dates): ${e.q} "${e.en}" may be living, and a book gives no date to a living person`);
  const { start, end } = datesFrom(e, src, r.start, r.end);
  const rel: Rel[] = rules.map(rulerOf);
  const has = (pred: string, target: string) => rel.some((x) => x[0] === pred && x[1] === target);
  /** A person record of this tool, by the Wikidata id. */
  const person = (q: unknown): string | undefined => { const t = typeof q === 'string' && !alone && !isPrivate(q) ? idOf.get(q) : undefined; return t?.startsWith('person/') && t !== id ? t : undefined; };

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
    const said = best(e, p);
    // A person of work order 04: where no record holds the preferred place ("Beni Sidel"), the wider one that the source states too ("Nador").
    const here = (item: unknown): boolean => { const q = val<unknown>(item); return typeof q === 'string' && recordOf(q, 'place', 'monument') !== undefined; };
    for (const item of mine && !said.some(here) ? (e.c[p] ?? []).filter(here).slice(0, 1) : said) {
      const q = val<unknown>(item);
      const grave = pred === 'buried_in' && typeof q === 'string' ? idOf.get(q) : undefined;
      const target = typeof q === 'string' ? placeOf.get(q)?.id ?? (grave?.startsWith('monument/') ? grave : undefined) ?? (mine ? recordOf(q, 'place', 'monument') : undefined) : undefined;
      if (!target) { bump(`${pred}: the place is no record: no relation`); continue; }
      // A place of a death without its date, beside a birth of our time: the page would say that a person died who may live.
      if (alone && start && !end && pred !== 'born_in') { bump(`${pred}: a person who may be living, and no date of a death: no relation`); console.log(`  death without a date: ${e.q} "${e.en}"`); continue; }
      if (!has(pred, target)) rel.push([pred, target, { s: 0 }]);
    }
  }
  // A place of the life that a page of a book gives (schema/record-fixes.json, `rels`), where the entity has none or a wrong one that was left out.
  for (const row of RELS.of(e)) {
    const place = [...placeOf.values()].find((p) => p.id === row.target);
    if (alone || !['born_in', 'died_in', 'buried_in'].includes(row.pred) || !place) throw new Error(`schema/record-fixes.json (rels): ${e.q} "${row.label}": a person of the past can be given the place of the birth, the death or the grave, and a place of the museum`);
    if (place.label !== row.targetLabel) throw new Error(`schema/record-fixes.json (rels) calls ${row.target} "${row.targetLabel}"; the record is "${place.label}"`);
    if (rel.some((x) => x[0] === row.pred)) throw new Error(`schema/record-fixes.json (rels): ${e.q} "${row.label}" has "${row.pred}" already; a wrong statement goes to "leftOut" first`);
    rel.push([row.pred, place.id, { s: src.push(row.src) - 1 }]);
  }
  // The people and the house that the statements name.
  for (const [p, house] of [['P53', true], ['P172', false], ['P463', false]] as const) for (const q of ids(e, p)) {
    // Nobody of our time is given a people or a house.
    if (mine && mine.age !== 'old' && p !== 'P463') continue;
    const target = (house ? houseOf.get(q) : undefined) ?? recordOf(q, 'group');
    if (target && !has('of_people', target)) rel.push(['of_people', target, { s: 0 }]);
  }
  // The events in which the person took part, by the statement of the person (the event names others itself).
  for (const p of ['P607', 'P1344']) for (const q of ids(e, p)) {
    const target = recordOf(q, 'event');
    // A death before the event began: one of the two statements is wrong, and the museum cannot say which.
    const began = events.find((x) => x.e.q === q)?.start?.y;
    if (mine && end && began !== undefined && end.y < began) { bump('event of a person who died before it began: no relation'); continue; }
    if (target && !has('participated_in', target)) rel.push(['participated_in', target, { s: 0 }]);
  }
  // The chapter of the state that the person ruled; else the chapter in which the person ruled for the most years;
  // with no year of rule, the chapter of the life.
  const ofState = chapterOfRuler(rules, (state) => CHAPTERS.find((c) => c.id === states.get(state)?.chapter));
  lifeOfPerson.set(id, [start, end]);
  // A minister belongs to the years of the office, as in the records of islam.museum (lib/im.ts).
  const inOffice = ofState ? undefined : chapterInOffice(mine ? mine.allOffices : rules);
  // A person who founded a state and has no year of rule: the first year of the state.
  const founded = ofState || inOffice ? undefined : [...states.values()].find((s) => s.start && ids(s.e, 'P112').includes(e.q))?.start;
  const chapter = ofState ?? inOffice ?? (founded ? chapterForDate(founded, yearFor(founded)) : end ? chapterForDate(end, yearFor(end) - 10) : start ? chapterForDate(start, yearFor(start) + 30) : undefined)?.id;
  if (chapter) { rel.push(['in_period', chapter, { s: 0, by: ofState ? 'state' : inOffice ? 'office' : founded ? 'founder' : 'date' }]); chapterOfPerson.set(id, chapter); }
  if (ofState && ofState !== chapterInOffice(rules)) bump('chapter of a ruler by the state, where the years of the rule alone give another chapter');

  const words = rules.map((s) => ({ ...s, stateLabel: states.get(s.over)?.label ?? OFFICE_RECORDS.get(s.over)!, kindWord: states.get(s.over)?.kindWord ?? '', officeWord: OFFICES.get(s.office) ?? STATE_OFFICES.find((o) => o.wikidata === s.office)?.word ?? '', ...(states.get(s.over)?.years ? { stateYears: states.get(s.over)!.years! } : {}) }));
  // "After" is said of the ruler before in the same state: the first Almoravid did not come after the last Idrisid.
  const before = rules.length === 1 && rules[0]!.replaces && ruledOver.get(rules[0]!.replaces)?.has(rules[0]!.over) && !beganWith(rules[0]!) ? person(rules[0]!.replaces) : undefined;
  const otherNumber = numberDiffers(e.en!, e.ar);
  if (otherNumber) { bump('Arabic name of a ruler with another number than the English label: not shown'); console.log(`  another number: ${e.q} "${e.en}" and "${e.ar}"`); }
  if (mine) {
    for (const q of ids(e, 'P937')) { const target = recordOf(q, 'place', 'monument'); if (target && !has('worked_in', target)) rel.push(['worked_in', target, { s: 0 }]); }
    const at = (pred: string): string | undefined => { const t = rel.find((x) => x[0] === pred)?.[1]; return t ? labelAt.get(t) : undefined; };
    const told = { born: at('born_in'), died: at('died_in'), buried: at('buried_in'), active: at('worked_in') };
    const line = lineOfPerson({ offices: mine.offices, abroad: mine.allOffices.filter((h) => saysWhere(h.office)), work: alone ? mine.work.filter((w) => PLAIN_WORK.has(w)) : mine.work, living: alone, ...(start ? { start } : {}), ...(end ? { end } : {}), ...Object.fromEntries(Object.entries(told).filter((x) => x[1])) });
    const group = rel.find((x) => x[0] === 'of_people')?.[1];
    const written = works.find((w) => ids(w.e, 'P50').includes(e.q));
    const witness = countryWitnesses.get(e.q);
    const tie = (mine.offices.length ? lineOfOffices(mine.offices, 1) : undefined) ?? tieOf({ id, rel } as Rec, (x) => labelAt.get(x))
      ?? (written ? `Author of ${labelAt.get(idOf.get(written.e.q)!)}.` : group ? `Belonged to the ${labelAt.get(group)!.replace(/^the /i, '')}.` : mine.by.includes('listed citizen') ? witness?.[4] ?? subjectWords(mine) : undefined);
    if (!tie) throw new Error(`${e.q} (${e.en}): kept by the rule "${mine.by.join(', ')}", and no words say the tie`);
    const desc = line && lineOfItsOwn(line, e.den, tie, mine.work[0]);
    const facts: Fact[] = [...mine.work.map((v): Fact => ({ k: 'occupation', v, s: 0 })),
      ...mine.allOffices.map((h): Fact => ({ k: 'office', v: h.office, ...(h.from !== undefined || h.to !== undefined ? { at: `${h.from ?? ''}/${h.to ?? ''}` } : {}), s: 0 }))]
      .filter((f, i, all) => all.findIndex((g) => g.k === f.k && g.v === f.v && g.at === f.at) === i);
    if (witness) {
      const [, label, source, loc, statement, memberOf] = witness;
      if (label !== e.en || !mine.by.includes('listed citizen')) throw new Error(`Country witness for ${e.q} does not match the record`);
      const s = src.push({ id: source, loc }) - 1;
      facts.push({ k: 'connection', v: statement, s });
      if (memberOf) {
        const movement = GROUPS.listed.find((g) => `group/${g.slug}` === memberOf);
        if (!movement) throw new Error(`Unknown group for ${e.q}: ${memberOf}`);
        rel.push(['member_of', memberOf, { s }]);
      }
      countryWitnesses.delete(e.q);
    }
    const appointment = officeSources.get(e.q);
    if (appointment) {
      const [, label, office, term, source, loc] = appointment;
      const fact = facts.find((f) => f.k === 'office' && f.v === office && (f.at ?? '') === term);
      if (!fact || label !== e.en) throw new Error(`Office source for ${e.q} does not match the record`);
      // The bulletin establishes the office at publication. The dates of the term remain sourced to Wikidata.
      facts.push({ k: 'office in the official gazette', v: office, s: src.push({ id: source, loc }) - 1 });
      officeSources.delete(e.q);
    }
    for (const row of squads.get(e.q) ?? []) {
      if (row.label !== e.en || !mine.work.some((work) => row.occupations.has(work))) {
        throw new Error(`Roster entry for ${e.q} does not match the player's record`);
      }
      facts.push({ k: 'squad', v: row.team, s: src.push(row.source) - 1 });
    }
    const fix = FIXED_LABELS.get(e.q);
    // A roster can correct a spelling when the source also gives that spelling in another language.
    // Keep the address minted from the original label.
    if (fix && (fix[1] !== e.en || fix[2] !== e.l?.fr || !squads.has(e.q) || otherNumber)) {
      throw new Error(`The name correction for ${e.q} needs a matching roster and French label`);
    }
    if (fix) correctedPlayers.add(e.q);
    squads.delete(e.q);
    const groupInTerritory = GROUPS.listed.some((g) => witness?.[5] === `group/${g.slug}` && g.flags?.includes('western-sahara'));
    const flags = groupInTerritory || territory(placesIn(e, 'P19', 'P20', 'P119', 'P937')) ? ['western-sahara'] : [];
    push('person', {
      id, kind: 'person', label: handLabel(e)!, names: otherNumber ? [] : namesOf(e, e.en!, ['ar']).names, ...(desc ? { desc } : {}), tie, ...datesOfEntity(src, e.q, start, end), rel,
      ...(facts.length ? { facts } : {}), ext: { wikidata: e.q }, src, prov: PROV, imp: 3, ...(flags.length ? { flags } : {}),
    }, e);
    trialRows.push({ id, label: e.en!, kind: mine.age, tie, rule: mine.by[0]!, rules: mine.by, desc, q: e.q, start: start?.y, end: end?.y });
    continue;
  }
  const wrote = AUTHORS.get(e.q);
  const said = rules.length ? lineOfRuler(words, before ? labelAt.get(before) : undefined) : `Author of ${labelAt.get(idOf.get(wrote!.wikidata)!)}.`;
  // Where the source has the same words, the state has its full name: "King of the Kingdom of Mauretania."
  const line = lineOfItsOwn(said, e.den, '') === said ? said : said.replace(/^King of (?!the )/, 'King of the Kingdom of ');
  push('person', {
    id, kind: 'person', label: e.en!, names: otherNumber ? [] : namesOf(e, e.en!, ['ar']).names, desc: line,
    tie: rules.length ? tieOfRuler(words) : tieOf({ id, rel } as Rec, (x) => labelAt.get(x)) ?? line, ...datesOfEntity(src, e.q, start, end), rel, ext: { wikidata: e.q }, src, prov: PROV, imp: 2,
  }, e);
}

RELS.done();
if (countryWitnesses.size) throw new Error(`Country witnesses without a person record: ${[...countryWitnesses.keys()].join(', ')}`);
if (officeSources.size) throw new Error(`Office sources without a person record: ${[...officeSources.keys()].join(', ')}`);
if (squads.size) throw new Error(`Roster entries without a person record: ${[...squads.keys()].join(', ')}`);

for (const m of monuments) {
  const { e } = m;
  const id = idOf.get(e.q)!;
  const { names, odd } = namesOf(e, e.en!);
  if (odd) bump('Tifinagh name with other signs: not shown');
  const rel: Rel[] = m.up ? [['located_in', m.up.id, { s: 0 }]] : [];
  const src = [srcOf(e.q)];
  // A date from a page of a book (schema/record-fixes.json, `dates`) has its own source in the record.
  const { start } = datesFrom(e, src, m.start, undefined);
  const by: Record<string, string[]> = {};
  for (const [p, pred] of [['P88', 'commissioned_by'], ['P112', 'founded_by'], ['P84', 'designed_by'], ['P138', 'named_after']] as const) {
    for (const item of best(e, p)) {
      const q = val<unknown>(item);
      const target = typeof q === 'string' && idOf.get(q)?.startsWith('person/') ? idOf.get(q) : undefined;
      if (!target) { bump(`${pred}: the other one is no record: no relation`); continue; }
      if (rel.some((x) => x[0] === pred && x[1] === target)) continue;
      if (pred !== 'named_after' && begunOutsideLife(start, ...(lifeOfPerson.get(target) ?? []))) { bump(`${pred}: the building was begun outside the life of the person: no relation`); continue; }
      rel.push([pred, target, { s: 0 }]);
      (by[pred] ??= []).push(labelAt.get(target)!);
    }
  }
  if (rulersIn(e, ['P170']).length) bump('creator: the list of predicates has none for the maker of a monument: no relation');
  // The chapter of its date. A monument with no date that a ruler founded or commissioned takes the chapter of that
  // ruler, when every such ruler has the same chapter.
  const chapter = start ? chapterForDate(start, yearFor(start))?.id : undefined;
  if (chapter && m.row?.chapter && chapter !== m.row.chapter) throw new Error(`${e.q} (${e.en}): schema/listed-monuments.json gives the chapter ${m.row.chapter}, and the date lies in ${chapter}`);
  const ancientId = pleiadesOf(e.q).pleiades;
  const ancientChapter = ancientId && joinedChapter(ancientId, ancientPeriods);
  const ofFounders = new Set(rel.filter((x) => x[0] === 'commissioned_by' || x[0] === 'founded_by').map((x) => chapterOfPerson.get(x[1])));
  // The chapter that a page names stays the evidence, also where a date agrees with it.
  if (chapter && !(start!.s !== undefined && m.row?.chapter)) rel.push(['in_period', chapter, { s: start!.s ?? 0, by: 'date' }]);
  else if (m.row?.chapter) rel.push(['in_period', m.row.chapter, { s: src.push(m.row.src!) - 1, by: 'source' }]);
  else if (ancientId && ancientChapter) {
    const s = src.push({ id: 'source/pleiades', loc: ancientId, url: `https://pleiades.stoa.org/places/${ancientId}`, at: HARVESTED }) - 1;
    rel.push(['in_period', ancientChapter, { s, by: 'source' }]);
  }
  else if (ofFounders.size === 1 && [...ofFounders][0]) { rel.push(['in_period', [...ofFounders][0]!, { s: 0, by: 'founder' }]); bump('monument with no date: the chapter of the ruler who founded it'); }
  const at = positionOf(e);
  if ('why' in at) bump(at.why === 'none' ? 'monument with no position' : 'position outside the frame of the maps: not kept');
  // A picture of the list is there after commons-media.ts has run; until then the page has none, and the report says so.
  const img = (m.row?.img ?? []).filter((x) => mediaThere.has(x));
  if (img.length < (m.row?.img?.length ?? 0)) bump('listed monument whose picture has no record yet: run tools/ingest/commons-media.ts, then this tool again');
  const kindWord = KINDS.monument?.[m.kind]?.[0];
  if (!kindWord) throw new Error(`${e.q} (${e.en}): schema/wikidata-types.json gives the kind "${m.kind}", which schema/kinds.json does not have for a monument`);
  const monumentLine = (place: string): string => lineOfMonument(m.kind, kindWord, place, start, { founded: by.founded_by, commissioned: by.commissioned_by });
  // The museum's line that happens to be Wikidata's description says the kind of the place too (decision D77: no copied line).
  const placeWord = m.up && KINDS.place?.[m.up.kind]?.[0];
  const same = (a: string, b: string): boolean => a.toLowerCase().replace(/[.\s]+$/, '') === b.toLowerCase().replace(/[.\s]+$/, '');
  if (!m.row?.line && e.den && placeWord && same(e.den, monumentLine(m.up!.label))) bump('monument whose line was the description of Wikidata: the kind of the place stands in it');
  // A monument with no point stands in the territory when the place that holds it does.
  const inTerritory = !('flags' in at && at.flags) && m.up?.flags?.includes('western-sahara');
  push('monument', {
    id, kind: m.kind, label: e.en!, names, desc: m.row?.line ?? (e.den && placeWord && same(e.den, monumentLine(m.up!.label)) ? monumentLine(`the ${placeWord} of ${m.up!.label}`) : monumentLine(m.up?.label ?? country().name)),
    // A monument that no place of the museum holds is there by the list, and the line of the list says what ties it to the country.
    ...(m.up || !m.row ? {} : { tie: m.row.line }), ...datesOfEntity(src, e.q, start), ...('why' in at ? {} : at), rel, ext: { wikidata: e.q, ...pleiadesOf(e.q) }, ...(img.length ? { img } : {}), src, prov: PROV,
    imp: e.nsl >= 15 ? 2 : 3, ...(inTerritory ? { flags: ['western-sahara'] } : {}),
  }, e);
}

// A person’s correction requires a roster and the matching French label in the stored entity.
for (const [q, row] of FIXED_LABELS) {
  if (correctedPlayers.has(q)) continue;
  if (idOf.has(q) && !/^(?:state|topic|event|monument)\//.test(idOf.get(q)!)) throw new Error(`schema/record-fixes.json (labels) names ${q} (${row[1]}); this rule set gives a label by hand to a state, a subject, an event or a monument only`);
}

// 7b. The events, the groups, the works and the subjects.
const inLine = (places: Place[]): Place[] => innermost(places, (id) => heldBy.get(id) ?? []);
const WIDE = new Set(['region', 'province', 'prefecture', 'cercle']);
const kindWordOf = (cls: Cls, kind: string, what: string): string => {
  const word = KINDS[cls]?.[kind]?.[0];
  if (!word) throw new Error(`${what} has the kind "${kind}", which schema/kinds.json does not have for the class ${cls}`);
  return word;
};
/** The Arabic, Tifinagh and French names of an entity, with the label of the source where the record has another. */
const namesWith = (e: WdEntity, label: string): Name[] => {
  const { names, odd } = namesOf(e, label);
  if (odd) bump('Tifinagh name with other signs: not shown');
  if (e.en && e.en !== label) names.push({ t: e.en, lang: 'en', type: 'variant', s: 0 });
  return names;
};

// What an event takes from the war that it is a part of: the tie, where the years of the two allow it, and the flag.
const eventOf = new Map(events.map((v) => [v.e.q, v]));
const partOf = new Map(events.map((v) => [v.e.q, ids(v.e, 'P361').filter((q) => {
  const whole = eventOf.get(q);
  if (!whole || insideWhole(v, whole)) return true;
  bump('event outside the years of the event that the source calls its whole: no tie between them');
  console.log(`  outside the years of its whole: ${v.e.q} "${v.e.en}" and ${q} "${whole.e.en}"`);
  return false;
})]));
const TERRITORY = inherited(events.filter((v) => territory(v.places, v.states) || LANDS.some((l) => l.territory_note && l.id === EVENT_IN.get(v.e.q)?.[4])).map((v) => v.e.q), partOf);
// The names of islam.museum, for a party or a place of which the stored Wikidata has no entity.
const imName = new Map<string, { id: string; label: string; listed: boolean }>();
for (const f of ['targets.jsonl', 'records.jsonl']) for (const r of readJsonl<{ id: string; _listed?: boolean; label?: { en?: string }; ext?: { wikidata?: string }; external_ids?: { wikidata?: string } }>(imFile(WORK, f))) {
  const q = (r.external_ids ?? r.ext)?.wikidata;
  if (q && !BLOCKED_IDS.has(q) && r.label?.en) imName.set(q, { id: r.id, label: r.label.en, listed: r._listed === true });
}
/** The states of today by their names: Morocco, and those that islam.museum has as places ("Spain"). A state of the past is none. */
const statesOf = (q: string): string[] => (stateToday.get(q) ?? []).flatMap((s) => (s === country().wikidata ? [country().name] : imName.get(s)?.id.startsWith('place/') ? [imName.get(s)!.label] : []));

for (const v of events) {
  const { e, kind, places, src, start, end } = v;
  const id = idOf.get(e.q)!, label = handLabel(e)!;
  const rel: Rel[] = [];
  const add = (pred: string, target: string | undefined) => { if (target && target !== id && !rel.some((r) => r[0] === pred && r[1] === target)) rel.push([pred, target, { s: 0 }]); };
  for (const p of places) add('occurred_at', p.id);
  const facts: Fact[] = [];
  let unnamed = 0;
  const cite = (s: Src): number => { const at = src.findIndex((x) => x.id === s.id && x.loc === s.loc); return at >= 0 ? at : src.push({ ...s }) - 1; };
  /** A name that only islam.museum has, with that museum as its source. */
  const fromIm = (q: string): { label: string; s: number } | undefined => { const r = imName.get(q); return r && { label: r.label, s: cite({ id: IM_SOURCE, loc: r.id, ...(r.listed ? { url: imAddress(r.id) } : {}), at: HARVESTED }) }; };
  const matter = TERRITORY.has(e.q);
  const tied: PartyOfRow[] = [];
  const sortOf = (q: string): Sort => (humans.has(q) || recordOf(q, 'person') || imName.get(q)?.id.startsWith('person/') ? 'person' : stored.has(q) || nameOf(q) || imName.has(q) ? 'party' : 'unknown');
  const wordOf = (q: string): string | undefined => { const target = recordOf(q, 'state', 'person', 'group'); return target ? labelAt.get(target) : isLatin(nameOf(q)) ? nameOf(q) : imName.get(q)?.label; };
  let unshown = false;
  const told = partiesAmong([...new Set(ids(e, 'P710'))], sortOf, wordOf, (q, name) => BLOCKED_IDS.has(q) || (!history.has(q) && findBlocked(name ?? '').length > 0));
  if (told.barred) bump('participant of an event that the hard block leaves out', told.barred);
  if (told.untold.length) {
    unshown = true; bump('participant of no known type in a list that holds people: not called a party', told.untold.length); console.log(`  a list of people: ${e.q} "${e.en}", ${told.untold.length} with no type`); }
  let parties: (Party | undefined)[] = told.parties.map((q) => {
    const target = q === country().wikidata && !todayTakesPart(v) ? undefined : recordOf(q, 'state', 'person', 'group');
    if (target) { add('had_participant', target); return { id: target, label: labelAt.get(target)! }; }
    const row = PARTY_OF.find((r) => r.wikidata === q && (!r.in || partOf.get(e.q)!.includes(r.in)));
    if (row) tied.push(row);
    if (row?.pred === 'had_participant') return { id: row.target, label: labelAt.get(row.target)! };
    const im = nameOf(q) ? undefined : fromIm(q), name = nameOf(q) ?? im?.label;
    if (im) { facts.push({ k: 'participant', v: im.label, s: im.s }); return { label: im.label }; }
    if (!isLatin(name)) { bump('participant of an event with no record and no name in the stored copy: counted on the page'); unnamed++; return undefined; }
    facts.push({ k: 'participant', v: name, s: 0 });
    return { label: name };
  });
  /** The side of a party in the war that the event is a part of, or -1. */
  const sideOf = (q: string): number => {
    for (const w of partOf.get(e.q)!) {
      const target = PARTY_OF.find((r) => r.wikidata === q && (!r.in || r.in === w))?.target;
      const at = PARTIES.get(w)?.sides.findIndex((side) => side.some(([who]) => who === q || who === target)) ?? -1;
      if (at >= 0) return at;
    }
    return -1;
  };
  const sidesOfWar = Math.max(0, ...partOf.get(e.q)!.map((w) => PARTIES.get(w)?.sides.length ?? 0));
  const absent = parties.length > 0 && Array.from({ length: sidesOfWar }, (_, i) => i).some((i) => !told.parties.some((q) => sideOf(q) === i));
  // On contested ground a page names both sides or none (docs/editorial/frames.md, frame 2). The war names them.
  if (allOrNone(matter, parties, unnamed, absent).length !== parties.length) {
    bump('event on contested ground with a party that has no name in the stored copy, or with one side only: the page names no party');
    console.log(`  no party named: ${e.q} "${e.en}"`);
    parties = []; facts.length = 0; tied.length = 0; unnamed = 0;
    for (let i = rel.length - 1; i >= 0; i--) if (rel[i]![0] === 'had_participant') rel.splice(i, 1);
  }
  for (const r of tied) if (!rel.some((x) => x[1] === r.target)) rel.push([r.pred, r.target, { s: cite(r.src) }]);
  const war = PARTIES.get(e.q);
  const sides = war?.sides.map((side) => side.map(([who, label]): Party => {
    const s = cite(war.src);
    if (who.includes('/')) {
      if (labelAt.get(who) !== label) throw new Error(`schema/record-fixes.json (parties) calls ${who} "${label}"; the record is "${labelAt.get(who)}"`);
      rel.push(['had_participant', who, { s }]);
      return { id: who, label };
    }
    if (nameOf(who) !== label) throw new Error(`schema/record-fixes.json (parties) calls ${who} "${label}"; its name is "${nameOf(who)}"`);
    facts.push({ k: 'participant', v: label, s });
    return { label };
  }));
  // One side of a battle alone would be half of what the source says: the row counts the others.
  if (unnamed && (facts.length || rel.some((r) => r[0] === 'had_participant'))) facts.push({ k: 'participant', v: unnamedParties(unnamed), s: 0 });
  const land = EVENT_IN.get(e.q);
  if (land) {
    if (!ids(e, 'P276').includes(land[2]!)) throw new Error(`schema/record-fixes.json (eventIn): ${e.q} "${e.en}" does not name ${land[2]} "${land[3]}" as its place`);
    add('in_land', land[4]);
  }
  if (unshown) facts.push({ k: 'note', v: 'The source names more participants than the museum shows.', s: 0 });
  // "Between" needs two sides. The source gives them for a war whose sides a page names; elsewhere it lists who took part.
  const stood = new Set(told.parties.map(sideOf));
  const opposed = stood.size === 2 && !stood.has(-1);
  const allied = ONE_SIDE.some(([a, , b]) => told.parties.length === 2 && told.parties.includes(a!) && told.parties.includes(b!));
  for (const q of partOf.get(e.q)!) add('part_of', recordOf(q, 'event'));
  for (const q of ids(e, 'P155')) add('follows', recordOf(q, 'event'));
  // Where a participant is left out, "between A and B" could leave out a side.
  if (told.untold.length || told.barred) parties = [...parties, undefined];
  const chapter = start ? chapterForDate(start, yearFor(start), end)?.id : undefined;
  if (chapter) rel.push(['in_period', chapter, { s: 0, by: 'date' }]); else bump('event with no date: no chapter');
  // An event with no place of the museum says where it took place. A war is told by its sides, and not by one place.
  let where: ReturnType<typeof elsewhere>, placed = 0;
  if (!places.length && kind !== 'war' && !land) {
    where = elsewhere(e, (q) => (isLatin(nameOf(q)) ? nameOf(q) : imName.get(q)?.label), statesOf, new Set(SPANISH.keys()));
    if (where) {
      const q = best(e, 'P276').map((x) => val<string>(x)).find((x) => (isLatin(nameOf(x)) ? nameOf(x) : imName.get(x)?.label) === where!.name)!;
      if (!isLatin(nameOf(q))) placed = fromIm(q)!.s;
      facts.push({ k: 'place', v: `${where.near ? 'at or near ' : ''}${where.name}${where.country && !land ? `, ${where.country}` : ''}`, s: placed });
    } else { bump('event with no place of the museum and no named place in the stored copy'); console.log(`  no place: ${e.q} "${e.en}"`); }
  }
  const spanish = FRAMES.spanish_city.length === 3 && ids(e, 'P276').some((q) => SPANISH.has(q));
  const care = careOfEvent(e, kind, CARE.get(e.q));
  const flags = [...(matter ? ['western-sahara'] : []), ...(spanish ? ['spanish-city'] : []), ...(care.length ? ['care'] : [])];
  // An event of a war whose sides a page names: the line of the tie names the war, and not one party of it.
  const whole = partOf.get(e.q)!.find((w) => PARTIES.has(w));
  const ofWar = whole && `Part of the ${PARTIES.get(whole)!.label}.`;
  const tie = places.length ? undefined : TIED.get(e.q)?.[2] ?? ofWar ?? tieOfEvent(parties.filter((p) => !p?.id || ofThisGround(p.id))) ?? (sides?.flat().some((p) => p.label === country().name) ? `${country().name} was one of the parties.` : undefined);
  push('event', {
    id, kind, label, names: namesWith(e, label),
    desc: lineOfEvent(kind, kindWordOf('event', kind, `${e.q} (${e.en})`), start, end, inLine(places).map((p) => ({ label: p.label, wide: WIDE.has(p.kind) })).concat(where ? [{ label: `${where.name}${where.country && !land && where.country !== country().name ? `, ${where.country}` : ''}`, wide: /\bStrait\b/.test(where.name), ...(where.near ? { near: true } : {}) }] : land && !places.length && kind !== 'war' ? [{ label: LANDS.find((l) => l.id === land[4])!.label.replace(/^The /, 'the '), wide: true }] : []), parties, sides ?? (opposed ? 'opposed' : allied ? 'allied' : undefined), kind === 'war' && !e.c.P585 && !end),
    ...(tie ? { tie } : {}), ...datesOfEntity(src, e.q, start, end), rel, facts, ext: { wikidata: e.q }, src, prov: PROV,
    imp: e.nsl >= 20 ? 2 : 3, ...(flags.length ? { flags } : {}), ...(care.length ? { x: { care } } : {}),
  }, e);
}

// The two earthquakes have their point, depth, strength and time from the catalogue of the USGS (schema/earthquakes.json).
{
  const files = new Map((json<{ documents: { slug: string; file: string }[] }>('documents.json')).documents.map((d) => [d.slug, d.file]));
  for (const [q, name, slug] of json<{ rows: [string, string, string][] }>('earthquakes.json').rows) {
    const i = recs.event.findIndex((r) => r.ext?.wikidata === q);
    if (i < 0) throw new Error(`schema/earthquakes.json: no event of this run is ${q} "${name}"`);
    const file = files.get(slug);
    if (!file) throw new Error(`schema/earthquakes.json: schema/documents.json has no document ${slug}`);
    recs.event[i] = withQuake(recs.event[i]!, JSON.parse(readFileSync(join(RAW, file), 'utf8')), `source/${slug}`);
  }
}

for (const r of PARTY_OF) if (!labelAt.has(r.target)) throw new Error(`schema/record-fixes.json (partyOf): no record ${r.target}`);

for (const g of groups) {
  const { e } = g;
  const id = idOf.get(e.q)!, src = [srcOf(e.q)];
  const start = dateOf(e, ABOUT, 'P571');
  const kindWord = kindWordOf('group', g.kind, `${e.q} (${e.en})`), where = inLine(g.places).map((p) => p.label);
  const line = g.kind === 'political-party' ? lineOfParty(kindWord, country().name, start!, where) : !where.length && TIED.has(e.q) ? TIED.get(e.q)![2]! : lineOfGroup(kindWord, g.words, where);
  const rel: Rel[] = [];
  for (const [props, pred] of [[['P740'], 'founded_in'], [['P159'], 'seat_at'], [['P276', 'P131'], 'located_in']] as const) for (const p of placesIn(e, ...props)) rel.push([pred, p.id, { s: 0 }]);
  const located = rel.some((r) => r[0] === 'located_in');
  push('group', {
    id, kind: g.kind, label: e.en!, names: namesWith(e, e.en!), desc: line, ...(located ? {} : { tie: TIED.get(e.q)?.[2] ?? line }), ...datesOfEntity(src, e.q, start), rel, ext: { wikidata: e.q }, src, prov: PROV,
    imp: 3, ...(territory(g.places) ? { flags: ['western-sahara'] } : {}),
  }, e);
}
for (const [slug, label, q, , stateId, name] of GROUPS.houses as [string, string, string, string, string, string][]) {
  const s = states.get(stateId);
  // One entity for the state and the house, or an entity of the house alone.
  const e = s?.e.q === q ? s.e : houseEntities.get(q);
  if (!s || !e) throw new Error(`schema/groups.json (houses): ${stateId} is no state of the museum, or the stored file has no ${q}`);
  if (!e.aen?.includes(name)) throw new Error(`schema/groups.json (houses): ${q} has no name "${name}" in the stored Wikidata`);
  // The 'Alawi house is older than the kingdom of today: it is a house of the country.
  const older = s.e.q === country().wikidata && (dateOf(e, ABOUT, 'P571')?.y ?? Infinity) < (s.start?.y ?? -Infinity);
  const line = older ? `Ruling house of ${country().name}.` : lineOfHouse(s.label, s.years), alone = e !== s.e, src = [srcOf(q)];
  push('group', {
    id: `group/${slug}`, kind: 'family', label, names: alone ? namesWith(e, label) : [{ t: name, lang: 'en', type: 'variant', s: 0 }], desc: line, tie: older ? line : `Ruling house of the ${s.label}.`,
    ...(alone ? { ...datesOfEntity(src, q, dateOf(e, ABOUT, 'P571'), dateOf(e, ABOUT, 'P576')), ext: { wikidata: q } } : {}),
    rel: [['house_of', stateId, { s: 0 }], ...(s.chapter ? [['in_period', s.chapter, { s: 0, by: 'state' }] as Rel] : [])], src, prov: PROV, imp: 2,
  }, e);
}
for (const g of GROUPS.listed) {
  push('group', {
    id: `group/${g.slug}`, kind: g.kind, label: g.label, names: g.names.map(([t, lang]) => ({ t, lang, s: 0 })), desc: g.line, tie: g.tie, src: [g.src], prov: PROV, imp: 2,
    ...(g.flags ? { flags: g.flags } : {}),
  }, { q: '', sl: {}, nsl: 0, c: {} });
}

/** The books of the library, for the editions of a work. */
const books = works.length ? [...allRecords(['source'])].filter((r) => r.kind === 'book') : [];
for (const w of works) {
  const { e } = w;
  const id = idOf.get(e.q)!, src = [srcOf(e.q)];
  const start = dateOf(e, ABOUT, 'P571', 'P577');
  const rel: Rel[] = [...w.authors.map((a): Rel => ['written_by', a, { s: 0 }]), ...w.subjects.map((t): Rel => ['about', t, { s: 0 }])];
  const by = ids(e, 'P50').flatMap((q) => labelOf.get(q) ?? []);
  for (const b of books) {
    if (!isEdition(b.label, [e.en!, ...(e.aen ?? [])], by, WORKS.get(e.q)?.spellings)) continue;
    rel.push(['edition', b.id, { s: src.push({ id: b.id }) - 1 }]);
    console.log(`  edition of ${id}: ${b.id} "${b.label}"`);
  }
  const chapter = start ? chapterForDate(start, yearFor(start))?.id : undefined;
  if (chapter) rel.push(['in_period', chapter, { s: 0, by: 'date' }]);
  const names = (l: string[]) => l.map((x) => labelAt.get(x)!);
  push('work', {
    id, kind: w.kind, label: e.en!, names: namesWith(e, e.en!), desc: lineOfWork(kindWordOf('work', w.kind, `${e.q} (${e.en})`), start, names(w.authors), w.subjects.map((x) => (x.startsWith('state/') ? stateInSentence(labelAt.get(x)!) : labelAt.get(x)!))),
    tie: tieOf({ id, rel } as Rec, (x) => labelAt.get(x))!, ...datesOfEntity(src, e.q, start), rel, facts: titlesOf(e).map((v) => ({ k: 'title', v, s: 0 })), ext: { wikidata: e.q }, src, prov: PROV, imp: 3,
  }, e);
}

for (const link of topicFile.places) {
  if (![...TOPICS.values()].some((t) => t.slug === link.topic)) throw new Error(`schema/topics.json: unknown topic ${link.topic}`);
  if (![...placeOf.values()].some((p) => p.id === link.place)) throw new Error(`schema/topics.json: unknown place ${link.place}`);
}
for (const [q, t] of TOPICS) {
  const e = topicEntities.get(q)!;
  const src: Src[] = [srcOf(q), OWN];
  const rel: Rel[] = [];
  kindWordOf('topic', t.kind, `schema/topics.json: ${t.slug}`);
  for (const link of topicFile.places.filter((p) => p.topic === t.slug)) {
    const s = src.push({ id: link.source, loc: link.loc, note: link.note }) - 1;
    rel.push(['related_to', link.place, { s }]);
  }
  // The places of the kind that the row names are the examples of the subject: the museum gave them the kind.
  if (t.examples) for (const p of placeOf.values()) if (p.kind === t.examples) rel.push(['related_to', p.id, { s: 1 }]);
  // A script of a language that is a part of another subject of the list belongs to that subject.
  for (const lang of ids(e, 'P407')) for (const [other, x] of topicEntities) {
    if (other !== q && (other === lang || ids(x, 'P527').includes(lang))) rel.push(['related_to', idOf.get(other)!, { s: other === lang ? 0 : src.push(srcOf(other)) - 1 }]);
  }
  const facts: Fact[] = ids(e, 'P17').flatMap((c) => (labelOf.get(c) === country().name ? [{ k: 'country', v: country().name, s: 0 }] : []));
  push('topic', { id: idOf.get(q)!, kind: t.kind, label: t.label, names: namesWith(e, t.label), desc: t.line, rel, facts, ext: { wikidata: q }, x: { ds: 1 }, src, prov: PROV, imp: 2 }, e);
}

// A row of the care notice names a record of this run, or a place, which tools/ingest/places.ts writes.
// A group of schema/groups.json has no Wikidata id of its own: its row of `care` names it by the id of the record.
recs.group = withCareById(recs.group, careRowsOf(['group']));
const cared = new Set(Object.values(recs).flatMap((l) => l.map((r) => r.ext?.wikidata)));
// The row of a door is for tools/ingest/base.ts.
const doorIds = new Set((JSON.parse(readFileSync(join(ROOT, 'schema', 'doors.json'), 'utf8')).doors as { wikidata?: string }[]).map((d) => d.wikidata));
for (const [q, row] of CARE) if (!cared.has(q) && !placeOf.has(q) && !doorIds.has(q)) throw new Error(`schema/record-fixes.json (care): no record is ${q} "${row[1]}"`);
  else if (row[4] && !Object.values(recs).some((l) => l.some((r) => r.id === row[4] && r.ext?.wikidata === q))) throw new Error(`schema/record-fixes.json (care): ${q} is not the entity of ${row[4]}`);
for (const q of FIXED_DATES.keys()) if (!usedDates.has(q)) throw new Error(`schema/record-fixes.json (dates): no record of this run is ${q}`);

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
for (const cls of ['event', 'group', 'work'] as const) for (const c of tellApart(cls, recs[cls], (id) => labelAt.get(id))) {
  bump(`a label that two records of the class ${cls} share gets a word more`);
  console.log(`  ${c.id}: "${c.to}"`);
}

// The trial list of the people (work order 04, rule 13): the work folder has it, and git does not.
mkdirSync(join(WORK, 'trial'), { recursive: true });
writeFileSync(join(WORK, 'trial', 'people.jsonl'), trialRows.map((r) => `${JSON.stringify(r)}\n`).join(''));
// The trial list of the monuments (work order 05, rule 18).
const ruleOf = new Map(monuments.map((m) => [m.e.q, m.by]));
const monumentTrial = recs.monument.map((r) => ({ id: r.id, label: r.label, kind: r.kind, tie: r.rel?.find((x) => x[0] === 'located_in')?.[1] ?? r.tie, rule: ruleOf.get(r.ext!.wikidata!), desc: r.desc, q: r.ext!.wikidata }));
writeFileSync(join(WORK, 'trial', 'monuments.jsonl'), monumentTrial.map((r) => `${JSON.stringify(r)}\n`).join(''));
for (const b of MONUMENT_RULES) console.log(`monuments by the rule "${b}": ${monumentTrial.filter((r) => r.rule === b).length}`);
for (const b of BRANCHES) console.log(`people by the rule "${b}": ${trialRows.filter((r) => r.rule === b).length} first, ${kept.filter((k) => k.by.includes(b)).length} in all`);
for (const a of ['old', 'modern', 'alive?', 'undated'] as Age[]) console.log(`people, ${a}: ${kept.filter((k) => k.age === a).length}`);
if (handReading.length) console.log(`people whose words must be read by hand: ${handReading.length}`);
writeFileSync(join(WORK, 'trial', 'people-held.jsonl'), heldList.map((r) => `${JSON.stringify(r)}\n`).join(''));
if (trial) {
  for (const [why, k] of Object.entries(left).sort((a, b) => b[1] - a[1])) if (/person|office|dates/.test(why)) console.log(`  ${k}  ${why}`);
  process.exit(0);
}

// 9. Write. An id is permanent: an id of the run before must be the id of a record of today, or an alias of one.
const gone = registry.lost(alive);
// An id of a run of this branch that no published version has can go: its entity got another record, or none.
const lost = gone.filter((id) => wasPublished(id));
if (gone.length > lost.length) console.log(`  ids of the run before that go, and that no published version has: ${gone.filter((id) => !lost.includes(id)).join(', ')}`);
if (lost.length) throw new Error(`These ids of the run before are gone, and no record has them as an alias: ${lost.join(', ')}`);
const n = Object.fromEntries((Object.keys(recs) as Cls[]).map((cls) => [cls, writeShards(cls, SOURCE, recs[cls])]));
console.log(`written: ${Object.entries(n).map(([cls, k]) => `${cls} ${k}`).join(', ')}`);
console.log(`lands read for the monuments: ${[...lands].join(', ') || 'none'}`);
if (neverShown.length) console.log(`people who are never shown (flag ${NO_DEPICTION}):\n${neverShown.map((x) => `  ${x}`).join('\n')}`);
else console.log(`people who are never shown (flag ${NO_DEPICTION}): none`);
if (list) for (const l of Object.values(recs)) for (const r of [...l].sort((a, b) => (a.id < b.id ? -1 : 1))) console.log(`  ${r.id}\t${r.label}\t${r.tie ?? r.desc ?? ''}`);
for (const [why, k] of Object.entries(left).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) console.log(`  ${k.toLocaleString('en-US').padStart(7)}  ${why}`);
