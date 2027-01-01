// The launch check: what must be true before the museum is published, and need not be true while it is built.
//
//   node tools/check/launch.ts            every open point, one to a line
//   node tools/check/launch.ts --list     the points only (for the build journal)
//
// Founder opening, 28 December 2026: the founder directed the museum open to the public, to crawlers and to AI
// agents, with sitemaps made and source verification not a blocker ("allow morocco musuem to be open for public
// and for crawlers and for ai agents / make sitemaps make everything / do not worry about verification of
// sources"). The points below are still counted and printed, honestly, on every run; they no longer stop a
// deploy. Nothing here marks an unverified claim verified: the notes stay in the texts and the points stay
// listed until the work is done.
//
// `npm run check` is green on a museum that is not full: its checks are rules ("no record without a source"), and a
// rule holds for one record as for a million. This check is about fullness: an empty list, a note that a claim of
// a page still has to be verified, a hall with no record. The deploy workflow of the public host runs it and
// prints the points; since the founder opening of 28 December 2026 they do not stop the publish.
//
// The numbers are the museum's own floors. A change of a number is a decision with a reason (docs/engineering/decisions.md).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { minNodesFor, WORKFLOW, workflowMinNodes } from '../graph/min-nodes.ts';
import { projectData } from '../graph/project.ts';
import { stateProblems } from '../ingest/lib/imports.ts';
import { ruleYears } from '../../site/lib/calendar.ts';
import { accountFloor, coverageOf, reached, shares, sparse, type Share } from '../../site/lib/coverage.ts';
import { load, type R } from '../../site/lib/store.ts';
import { loadStories } from '../../site/lib/story.ts';
import { arabicGroups, arabicSortKey, FIRST_WORDS, GROUP_FROM } from '../../site/templates/arabic.ts';
import { arabicName, hasThumb } from '../../site/templates/parts.ts';
import { rulersOf } from '../../site/templates/calendar.ts';
import { mustFile, openItems, LISTS, type Must } from '../ingest/lib/must.ts';
import { REFUSED_FILE, readLeads } from '../ingest/lib/pictures.ts';
import { termsOf, wordFile } from '../../site/scripts/search-text.js';
import { LOCATOR } from '../ingest/lib/documents.ts';
import { gapsFile, subjectReader } from '../ingest/lib/gaps.ts';
import { recordKeys } from './gaps.ts';
import { unhashed } from './ledes.ts';
import { ROOT, trackedFiles, type Problem } from './lib.ts';

/** Classes that a hall or a page family of the museum shows. Each must have a record. */
const CLASSES = ['period', 'land', 'door', 'place', 'person', 'state', 'event', 'monument', 'object', 'work', 'source',
  'topic', 'group', 'holder', 'route', 'story'];
/** The least number of stories, of subject guides of the search, of people to start with, and of typed queries that the search check asks. */
const FLOORS = { stories: 20, guides: 50, people: 40, typed: 12 };
/**
 * The floor of the rulers (decision D47): those of the page /time/rulers/ who have a ruler after them; the
 * groundwork's list of the sultans of Morocco alone has 42 names, which give 41 steps. There is no number of
 * living people to reach: a person without a date of death needs a source of the right kind (point 11).
 */
export const PEOPLE_FLOORS = { rulerSteps: 104 };
/** The state of today, as Wikidata numbers it: the Kingdom of Morocco. The page of the states must have it. */
export const STATE_OF_TODAY = 'Q1028';

/** What the records hold of the things that points 8 and 10 count. */
export interface Fullness { rulerSteps: number; today: boolean; pictures: number; leads: number; media: Set<string>; families: Set<string> }
let counted: Fullness | undefined;
/** The counts of points 8 and 10, read from the records once. */
export function fullness(): Fullness {
  if (counted) return counted;
  const store = load();
  const { reigns } = rulersOf(store);
  let rulerSteps = 0;
  for (const id of new Set(reigns.map((x) => x.person))) {
    if (reigns.some((x) => x.person === id && x.kind === 'office' && ruleYears(x)) && store.byId.get(id)?.nb?.l) rulerSteps++;
  }
  counted = {
    rulerSteps,
    today: (store.byClass.get('state') ?? []).some((r) => r.ext?.wikidata === STATE_OF_TODAY),
    pictures: store.byClass.get('media')?.length ?? 0,
    leads: readLeads().length,
    media: mediaKinds(),
    families: pictureFamilies(),
  };
  return counted;
}

/**
 * The kinds of media, besides pictures, that the smoke test of a deploy asks the index of the media for, each
 * with the ending of its files (MEDIA_KINDS of tools/deploy/smoke-parts.mjs; a test holds that the two lists name
 * the same kinds). A kind that this museum never has is taken out there and here.
 */
export const DEPLOY_MEDIA: Record<string, string> = {};
/** The endings of every file of the media that is no picture, whether the museum holds the kind or not. */
export const MEDIA_ENDINGS: Record<string, string> = { model: '.glb', film: '.mp4', sound: '.m4a' };
/** The kinds of MEDIA_ENDINGS that the index of the media in this folder lists a file of. */
export function mediaKinds(dir: string = join(ROOT, 'derived', 'media')): Set<string> {
  const found = new Set<string>();
  if (!existsSync(dir)) return found;
  for (const name of readdirSync(dir).filter((f) => /^files-[A-Za-z0-9]+\.jsonl$/.test(f))) {
    const text = readFileSync(join(dir, name), 'utf8');
    for (const [kind, ending] of Object.entries(MEDIA_ENDINGS)) if (text.includes(`${ending}","h":`)) found.add(kind);
  }
  return found;
}

/**
 * The families of pictures that the smoke test of a deploy looks at, one picture of each, with what each holds. The
 * family of a picture is the first part of the name of its pack ("share-0001.tar"). A whole museum has all of them:
 * a family that the index lacks is a point of the launch check, so that the question is not lost while the museum
 * is filled. The family "av" (the stills of films, sounds and
 * 3D models) is not here while MEDIA_KINDS of tools/deploy/smoke-parts.mjs is empty.
 */
export const DEPLOY_FAMILIES: Record<string, string> = {
  pack: 'the pictures of the records',
  share: 'the preview cards of the pages',
};
/** The families of DEPLOY_FAMILIES that the index of the media in this folder lists a picture of. */
export function pictureFamilies(dir: string = join(ROOT, 'derived', 'media')): Set<string> {
  const found = new Set<string>();
  if (!existsSync(dir)) return found;
  const media = Object.values(MEDIA_ENDINGS);
  for (const name of readdirSync(dir).filter((f) => /^files-[A-Za-z0-9]+\.jsonl$/.test(f))) {
    for (const line of readFileSync(join(dir, name), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const { k, p } = JSON.parse(line) as { k?: string; p?: string };
      if (typeof k !== 'string' || typeof p !== 'string' || media.some((ending) => k.endsWith(ending))) continue;
      found.add(p.replace(/-\d+\.tar$/, ''));
    }
  }
  return found;
}

/**
 * The list of the media packs. tools/media/pack.ts writes it with the index of the media. A deploy stops before it
 * publishes when the file is absent, because its smoke test asks for the media (tools/deploy/smoke-parts.mjs).
 */
export const MEDIA_PACKS = 'derived/media/packs.json';
/** The list of the tile archives of the atlas. A deploy asks for it as it asks for the media (tools/maps/tile-list.mjs writes it). */
export const TILES_LIST = 'derived/tiles/tiles.json';
/**
 * The word that the smoke test of a deploy looks up in the texts (TEXTS_WORD of tools/deploy/smoke-parts.mjs; a
 * test holds that the two are the same). While no text of the museum has it, a deploy fails after it has
 * published.
 */
export const SMOKE_WORD = 'Atlas';

/**
 * True when a text of the built site holds the word: the file of the word is there and has the word. The proof of
 * the path (tools/dev/prove-path.mjs) asks the same question, and asks it here.
 */
export function textsHold(dist: string, word: string): boolean {
  return termsOf(word).every((term: { s: string }) => {
    const file = join(dist, 'search', 'text', 'w', `${wordFile(term.s)}.json`);
    return existsSync(file) && Object.hasOwn((JSON.parse(readFileSync(file, 'utf8')) as { w: Record<string, unknown> }).w, term.s);
  });
}

/**
 * The sourced text of the standing note on Western Sahara, and the story that sets the three positions side by
 * side. While one of them is not written, the note on the pages says only the museum's rule, and the museum is not
 * ready for its public host (docs/engineering/decisions.md, D44).
 */
export const TERRITORY_NOTE = 'content/en/note/western-sahara.md';
export const TERRITORY_STORY = 'story/western-sahara-perspectives';

const json = (file: string): any => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
const shards = (cls: string): string[] => {
  const dir = join(ROOT, 'data', cls);
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => join(dir, f)) : [];
};
/** True when a record with this id is in the files of its class. */
export function hasRecord(id: string): boolean {
  const mark = `"id":"${id}"`;
  return shards(id.slice(0, id.indexOf('/'))).some((f) => readFileSync(f, 'utf8').split('\n').some((line) => line.includes(mark) && (JSON.parse(line) as { id?: string }).id === id));
}
/** One line for each list with a due item that has no record; `node tools/ingest/must.ts --open` names them all. */
export function duePoints(must: Must, recordOf: (q: string) => string | undefined): string[] {
  const open = openItems(must, recordOf);
  return LISTS.flatMap((l) => {
    const rows = open.filter((r) => r[2] === l);
    return rows.length ? [`${rows.length} of the ${must.due.filter((r) => r[2] === l).length} due items of the list "${l}" have no record yet: ${rows.slice(0, 5).map((r) => `${r[1]} (${r[0]})`).join(', ')}${rows.length > 5 ? ' …' : ''}`] : [];
  });
}
/**
 * The stories with their kinds: the texts of content/en/story/, and a record of data/ whose text is not there. A story
 * is made from its text, so it counts with or without a record, and once.
 */
export function storyKinds(texts: { slug: string; kind: string }[] = loadStories(), lines: string[] = shards('story').flatMap((f) => readFileSync(f, 'utf8').split('\n'))): Map<string, string | undefined> {
  const out = new Map<string, string | undefined>();
  for (const line of lines) if (line.trim()) { const r = JSON.parse(line) as { id: string; kind?: string }; out.set(r.id, r.kind); }
  for (const s of texts) out.set(`story/${s.slug}`, s.kind);
  return out;
}
/** The number of records of a class: the lines of its files that are not empty; for the stories, their texts. */
export function count(cls: string): number {
  if (cls === 'story') return storyKinds().size;
  let n = 0;
  for (const f of shards(cls)) for (const line of readFileSync(f, 'utf8').split('\n')) if (line.trim()) n++;
  return n;
}

/** A door shows this many examples with a picture, or more. */
export const DOOR_EXAMPLES = 3;
/**
 * What frame 7 of docs/editorial/frames.md asks of a person without a date of death: a source that is an official text or an
 * academic study. The field that says it is `kind` of the source record that the person's `src` names.
 */
export const LIVING_SOURCES = { official: ['document', 'official-journal', 'treaty-collection'], study: ['book', 'journal', 'article', 'thesis', 'encyclopedia'] };
export const STANDING = 'schema/standing.json';

/** What each part of the museum has, for point 11. */
export interface Filled {
  /** The groups of target T4 with those that lack an account, and the chapters under their floor without a written reason (T5). */
  shares: Share[];
  chapters: { label: string; id: string; has: number; floor: number }[];
  doors: { label: string; pictures: number }[];
  /** The volumes of the scans of the library, and those whose title page nobody has looked at. */
  scans: number; unseen: string[];
  /** What the list of the resolutions (schema/standing.json) lacks, in sentences. */
  resolutions: string[];
  /** People without a date of death, and those of them without a source that frame 7 asks for. */
  open: number; bare: string[];
  /** For each common first word of the Arabic names: how many places begin with it, and whether it has a list. */
  words: { slug: string; places: number; list: boolean }[];
  nodes: number; floor: number;
  /** The records made from Wikidata without the hash of the stored description, so that nobody can compare their line (tools/check/ledes.ts). */
  unhashed: string[];
}

/** The rows of schema/standing.json: the resolutions of the Security Council on Western Sahara that the museum knows of. */
export type Resolution = { number: number; year: number; date: string | null; url: string | null; on_shelf: boolean };
type MeetingReview = {
  date: string;
  record: string;
  video: string;
  votes: { draft: string; page: number; for: number; against: number; abstained: number; veto: boolean }[];
};
export type Standing = { as_of?: string; list?: string; list_updated?: string; listed?: Resolution[]; meetings?: MeetingReview[] };
type Shelf = { slug?: string; type?: string | null; symbol?: string | null; label?: string; body?: string; date?: string | null; pages?: number }[];
/** How old the reading of the list may be on the day of the launch. */
export const LIST_DAYS = 90;

/** The resolutions of the shelf of documents, by their numbers. */
export const shelfNumbers = (shelf: Shelf): Set<number> =>
  new Set(shelf.filter((d) => d.type === 'resolution').map((d) => Number(/^S\/RES\/(\d+)/.exec(d.symbol ?? '')?.[1])).filter((n) => n > 0));

/** A document of the shelf that comes from the Security Council: the Council made it, or it is the record of one of its meetings. */
const ofCouncil = (d: Shelf[number]): boolean => /^Security Council\b/.test(d.body ?? '') || /\bSecurity Council, \d+\w* meeting\b/.test(d.label ?? '');

/** A meeting can have both minutes and a video. Only the recorded votes in the minutes settle the outcome. */
function reviewedMeetings(standing: Standing, shelf: Shelf): Set<string> {
  const checked = new Set<string>();
  for (const review of standing.meetings ?? []) {
    const minutes = shelf.find((d) => d.slug === review.record && d.type === 'meeting record' && d.date === review.date);
    const number = /^S\/PV\.(\d+)$/.exec(minutes?.symbol ?? '')?.[1];
    if (!minutes || !number || !ofCouncil(minutes) || review.date > (standing.as_of ?? '')) continue;
    const video = shelf.find((d) => d.slug === review.video && d.date === review.date && d.body === 'UN Web TV');
    if (!video?.label?.includes(`Security Council, ${number}th meeting`)) continue;
    const drafts = new Set(review.votes.map((v) => v.draft));
    if (!drafts.size || drafts.size !== review.votes.length) continue;
    const rejected = review.votes.every((v) =>
      /^S\/\d{4}\/\d+$/.test(v.draft) && Number.isInteger(v.page) && v.page > 0 && v.page <= (minutes.pages ?? 0)
      && [v.for, v.against, v.abstained].every((n) => Number.isInteger(n) && n >= 0)
      && v.for + v.against + v.abstained === 15
      && (v.for < 9 || (v.veto === true && v.against > 0)));
    if (rejected) {
      checked.add(review.record);
      checked.add(review.video);
    }
  }
  return checked;
}

/**
 * What the list of the resolutions lacks for a launch, in sentences: the list itself, a reading of the last 90 days, and
 * each resolution that is newer than the newest one of the shelf of documents, because a page must not give an old text for the
 * present one. An older one that the shelf lacks is no point: a page cites what it uses. The list itself can be behind: a
 * document of the Council on the shelf that is dated after the list's own last change needs a review. The minutes
 * of a meeting and its recording share one review when every draft failed. No list, or an empty one, is a point
 * and never "nothing is missing".
 */
export function resolutionPoints(standing: Standing | undefined, shelf: Shelf, today: string): string[] {
  if (!standing?.listed?.length) return ['there is no list of the resolutions of the Security Council on Western Sahara'];
  const out: string[] = [];
  const age = (Date.parse(today) - Date.parse(standing.as_of ?? '')) / 86_400_000;
  if (!(age >= 0 && age <= LIST_DAYS)) out.push(`the list of the resolutions was read on ${standing.as_of ?? 'no day'}; a launch asks for a reading of the last ${LIST_DAYS} days`);
  const there = shelfNumbers(shelf);
  const newest = Math.max(0, ...there);
  const newer = standing.listed.filter((r) => r.number > newest).map((r) => r.number);
  if (newer.length) out.push(`the list names ${newer.length} resolution(s) of the Security Council on Western Sahara newer than the newest one of the shelf of documents (${newest || 'none'}): ${newer.join(', ')}`);
  // Without its day of the last change the list is as old as its reading.
  const changed = standing.list_updated ?? standing.as_of ?? '';
  const checked = reviewedMeetings(standing, shelf);
  for (const d of shelf) {
    if (d.date && ofCouncil(d) && d.date > changed && !checked.has(d.slug ?? '')) out.push(`the list was last changed on ${changed}, and the shelf of documents has "${d.label ?? d.symbol}" of ${d.date}: look for a resolution of that meeting, and add it to the list and to the shelf`);
  }
  return out;
}

/** A row of `seen` in schema/library-books.json: the record, the volume, the day, and what the title page says. */
export type Seen = [record: string, volume: string | number, day: string, says: string];
/** The documents shelf also uses volumes for web pages, which have no scanned title page. */
export function isScan(r: Pick<R, 'prov' | 'x'>): boolean {
  if (r.prov.by === 'ingest/library') return true;
  const volumes = r.x?.vols;
  if (!Array.isArray(volumes)) return false;
  const webPage = r.prov.by === 'ingest/documents' && r.x?.shelf === 'documents' && volumes.length > 0
    && volumes.every((v) => typeof v?.f === 'string' && !v.pdf && !/\.pdf$/i.test(v.f)
      && (r.x?.locator === LOCATOR.html || /\.html?$/i.test(v.f)));
  return !webPage;
}
/** The volumes of the scans that no row of `seen` covers, as "source/x, volume 2". A row without a day or without words covers nothing. */
export function unseenScans(scans: Pick<R, 'id' | 'x'>[], rows: unknown[][]): { all: number; unseen: string[] } {
  const looked = new Set(rows.filter((r) => /^\d{4}-\d\d-\d\d$/.test(String(r[2] ?? '')) && typeof r[3] === 'string' && /\p{L}/u.test(r[3])).map((r) => `${r[0]}|${r[1]}`));
  const all = scans.flatMap((r) => {
    const vols = ((r.x?.vols as { v: string }[] | undefined) ?? []).map((v) => String(v.v));
    return (vols.length ? vols : ['1']).map((v) => ({ key: `${r.id}|${v}`, name: vols.length > 1 ? `${r.id}, volume ${v}` : r.id }));
  });
  return { all: all.length, unseen: all.filter((x) => !looked.has(x.key)).map((x) => x.name) };
}

/** The people without a date of death, and those of them without a source that is an official text or an academic study. */
export function barePeople(people: Pick<R, 'id' | 'end' | 'src'>[], kindOf: (source: string) => string): { open: number; bare: string[] } {
  const right = new Set([...LIVING_SOURCES.official, ...LIVING_SOURCES.study]);
  const open = people.filter((r) => !r.end);
  return { open: open.length, bare: open.filter((r) => !r.src.some((s) => right.has(kindOf(s.id)))).map((r) => r.id).sort() };
}

/** Each door with the number of its records that have a picture that the museum may show. */
export const doorPictures = (doors: { id: string; label: string }[], inDoor: ReadonlyMap<string, R[]>, pictured: (r: R) => boolean): Filled['doors'] =>
  doors.map((d) => ({ label: d.label, pictures: (inDoor.get(d.id) ?? []).filter(pictured).length }));

let filledOnce: Filled | undefined;
export function filledToday(): Filled {
  if (filledOnce) return filledOnce;
  const store = load();
  const all = coverageOf(store).chapters;
  const scans = (store.byClass.get('source') ?? []).filter(isScan).sort((a, b) => (a.id < b.id ? -1 : 1));
  const looked = unseenScans(scans, json('schema/library-books.json').seen as unknown[][]);
  const people = barePeople(store.byClass.get('person') ?? [], (id) => store.byId.get(id)?.kind ?? '');
  const named = (store.byClass.get('place') ?? []).filter((p) => p.names?.some((n) => n.lang === 'ar'));
  const lists = new Set(arabicGroups(named).words.map((w) => w.slug));
  const firsts = new Map<string, number>();
  for (const p of named) { const k = arabicSortKey(arabicName(p) ?? '').split(' ', 1)[0]!; firsts.set(k, (firsts.get(k) ?? 0) + 1); }
  filledOnce = {
    shares: shares(store),
    chapters: store.chapters.map((c) => ({ label: c.label, id: c.id, has: all[c.id]!.accounts, floor: accountFloor(store.chapters, c.id) })).filter((c) => c.has < c.floor && !sparse(c.id)),
    doors: doorPictures(store.doors, store.inDoor, (r) => hasThumb(store, r)),
    scans: looked.all, unseen: looked.unseen,
    resolutions: resolutionPoints(existsSync(join(ROOT, STANDING)) ? json(STANDING).resolutions as Standing : undefined, json('schema/documents.json').documents as Shelf, new Date().toISOString().slice(0, 10)),
    ...people,
    words: FIRST_WORDS.map(([word, slug]) => ({ slug, places: firsts.get(arabicSortKey(word)) ?? 0, list: lists.has(slug) })),
    nodes: projectData().nodes.length, floor: workflowMinNodes(),
    unhashed: unhashed([...store.byId.values()]),
  };
  return filledOnce;
}

/** Point 11: what the museum lacks, one point for each part. Pure, for the test. */
export function filledPoints(f: Filled): Problem[] {
  const out: Problem[] = [];
  const say = (file: string, message: string) => { out.push({ file, message }); };
  const first = (ids: string[]) => `${ids.slice(0, 20).join(', ')}${ids.length > 20 ? ' …' : ''}`;
  for (const s of f.shares) {
    if (!reached(s)) say('content/en/', `${s.name}: ${s.all.length - s.lack.length} of ${s.all.length} have an account; the target is ${Math.round(s.share * 100)} percent (T4). Without one: ${first(s.lack)}`);
  }
  for (const c of f.chapters) say('content/en/', `the chapter "${c.label}" has ${c.has} record${c.has === 1 ? '' : 's'} with an account; its floor is ${c.floor} (T5), and schema/gaps.json has no row for ${c.id}`);
  for (const d of f.doors) if (d.pictures < DOOR_EXAMPLES) say('data/', `the door "${d.label}" has ${d.pictures} example(s) with a picture; the floor is ${DOOR_EXAMPLES}`);
  if (f.unseen.length) say('schema/library-books.json', `the title page of ${f.unseen.length} of ${f.scans} scans of the library was not looked at (no row in "seen" with its record, its volume, a day and what the page says): ${first(f.unseen)}`);
  if (f.unhashed.length) say('data/', `${f.unhashed.length} record(s) made from Wikidata have no hash of the stored description (x.dh), so their line cannot be compared with it; tools/ingest/description-hash.ts writes it: ${first(f.unhashed)}`);
  for (const lack of f.resolutions) say(STANDING, lack);
  if (f.bare.length) say('data/person/', `${f.bare.length} of ${f.open} people without a date of death have no source that is an official text or an academic study (frame 7; the kind of the records in "src"): ${first(f.bare)}`);
  for (const w of f.words) if (w.places >= GROUP_FROM && !w.list) say('data/place/', `the list of places by Arabic name has no list of its own for the ${w.places} places whose name begins with "${w.slug}"`);
  return out;
}

/** What the launch check counts and does not ask for, in lines for the reader. */
export function launchNotes(f: Filled = filledToday()): string[] {
  const few = f.words.filter((w) => w.places < GROUP_FROM);
  return [
    `people without a date of death: ${f.open}, ${f.open - f.bare.length} of them with an official text or an academic study`,
    `first words of place names with fewer than ${GROUP_FROM} records, for which no list is asked: ${few.map((w) => `${w.slug} ${w.places}`).join(', ') || 'none'}`,
  ];
}

/**
 * Every point that keeps the museum from its launch. `dist` is the built site, or null to leave its points out.
 * `has` says whether a file of the repository is there, `record` whether a record is, and `full` what the records
 * hold of the people; `asks` what a deploy asks the index of the media for; `filled` what each part of the museum has;
 * `imports` why the lists of the import are out of date. A test replaces them.
 */
export function launchPoints(
  dist: string | null = join(ROOT, 'dist'),
  has: (file: string) => boolean = (file) => existsSync(join(ROOT, file)),
  record: (id: string) => boolean = hasRecord,
  full: Fullness = fullness(),
  asks: { media: Record<string, string>; families: Record<string, string> } = { media: DEPLOY_MEDIA, families: DEPLOY_FAMILIES },
  filled: Filled = filledToday(),
  imports: () => string[] = () => stateProblems(join(ROOT, 'data', '_imports')),
): Problem[] {
  const out: Problem[] = [];
  const say = (file: string, message: string, line?: number) => { out.push({ file, message, line }); };

  // 1. A page says only what was verified. A writer who could not verify a sentence left a note beside it.
  for (const file of trackedFiles().filter((f) => f.startsWith('content/') && f.endsWith('.md'))) {
    readFileSync(join(ROOT, file), 'utf8').split('\n').forEach((line, i) => {
      const note = /<!--\s*verify-at-launch:\s*(.*?)(?:-->|$)/.exec(line);
      if (note) say(file, `a claim is not yet verified: ${note[1]!.trim().slice(0, 160)}`, i + 1);
    });
  }

  // 2. Every hall has something in it.
  for (const cls of CLASSES) if (count(cls) === 0) say(`data/${cls}/`, `the museum has no record of the class "${cls}"`);

  // 3. The Turns: every chapter of history (deep time has no state) has its statements, each with its book and page.
  const turns = new Map((json('schema/turns.json').turns as { chapter: string }[]).map((x) => [x.chapter, x]));
  for (const c of json('schema/periods.json').chapters as { id: string; label: string; deep?: boolean }[]) {
    if (!c.deep && !turns.has(c.id)) say('schema/turns.json', `the chapter "${c.label}" has no statement of where its power rose, sat and reached`);
  }

  // 4. The stories and the ways into the search.
  const stories = count('story');
  if (stories < FLOORS.stories) say('content/en/story/', `${stories} ${stories === 1 ? 'story' : 'stories'}; the floor is ${FLOORS.stories}`);
  const long = [...storyKinds().values()].filter((kind) => kind === 'long-view').length;
  if (stories && !long) say('content/en/story/', 'no story is a long view (a story that walks through the chapters)');
  const guides = json('schema/search-guides.json') as { guides: unknown[]; typed: unknown[]; start: { people: Record<string, unknown> | unknown[]; connections?: { one?: unknown[]; two?: unknown[] } } };
  const people = Array.isArray(guides.start.people) ? guides.start.people.length : Object.keys(guides.start.people).length;
  if (guides.guides.length < FLOORS.guides) say('schema/search-guides.json', `${guides.guides.length} subject guides; the floor is ${FLOORS.guides}`);
  if (people < FLOORS.people) say('schema/search-guides.json', `${people} people to start with; the floor is ${FLOORS.people}`);
  if (!guides.start.connections?.one?.length || !guides.start.connections?.two?.length) say('schema/search-guides.json', 'the Connections explorer has no record and no pair of records to start with');
  if (guides.typed.length < FLOORS.typed) say('schema/search-guides.json', `${guides.typed.length} typed queries for the search check; the floor is ${FLOORS.typed}`);

  // 5. What the museum says about itself is measured (targets T3 to T5 of the plan).
  if (!existsSync(join(ROOT, 'derived', 'coverage.json'))) say('derived/coverage.json', 'the coverage of the classes and the chapters is not yet measured (targets T3 to T5)');

  // 6. What the museum must not miss (target T1): the due items of each list that have no record yet.
  const subject = subjectReader(recordKeys(), gapsFile());
  for (const p of duePoints(mustFile(), subject)) say('schema/must.json', p);

  // 7. The graph: the sync workflow refuses a projection under its floor (a guard against a build that lost its
  // records). The floor follows the measured graph (tools/graph/min-nodes.ts).
  const { nodes, floor } = filled;
  if (!(nodes >= floor)) say(WORKFLOW, `the graph of the records has ${nodes} nodes; the sync workflow refuses fewer than ${floor}`);
  if (floor !== minNodesFor(nodes)) say(WORKFLOW, `MIN_NODES is ${floor}; 80 percent of the ${nodes} measured nodes, rounded down to a thousand, is ${minNodesFor(nodes)} (npm run graph:min-nodes prints it)`);

  // 8. The media. Every deploy asks its host for the media, and it stops before it publishes while the index of
  // the media packs is not in git.
  if (!has(MEDIA_PACKS)) say(MEDIA_PACKS, 'the index of the media packs is not in git, so a deploy stops before it publishes; tools/media/pack.ts writes it');
  for (const [kind, ending] of Object.entries(asks.media)) {
    if (has(MEDIA_PACKS) && !full.media.has(kind)) say(MEDIA_PACKS, `the index of the media lists no ${kind} (a file that ends in ${ending}); the smoke test of a deploy asks for one, until the kind is taken out of MEDIA_KINDS in tools/deploy/smoke-parts.mjs`);
  }
  for (const [family, holds] of Object.entries(asks.families)) {
    if (has(MEDIA_PACKS) && !full.families.has(family)) say(MEDIA_PACKS, `the index of the media lists no picture of the family "${family}" (${holds}); the smoke test of a deploy looks at one picture of each family`);
  }
  // Each picture is looked at before the first upload of the media, because the publisher deletes nothing. The
  // review writes what it refuses and what it chooses in one file.
  if (full.pictures > 0 && full.leads === 0) say(REFUSED_FILE, `the museum has ${full.pictures} pictures, and the review of the pictures has chosen no lead picture yet`);
  if (!has(TILES_LIST)) say(TILES_LIST, 'the list of the tile archives of the atlas is not in git, so a deploy stops before it publishes; tools/maps/tile-list.mjs writes it');

  // 9. Western Sahara. The standing note has its sourced text, and the story of the three positions is written.
  if (!has(TERRITORY_NOTE)) say(TERRITORY_NOTE, 'the sourced text of the standing note on Western Sahara is not written: the pages say the rule of the museum only');
  // A story is made from its text: its record is no line of data/. It is written when its text and its cards are there.
  const storyFiles = [`content/en/${TERRITORY_STORY}.md`, `content/en/${TERRITORY_STORY}.views.json`];
  if (!record(TERRITORY_STORY) && !storyFiles.every(has)) say('content/en/story/', `the story "${TERRITORY_STORY}", which sets the three positions side by side with their dates and sources, is not written`);

  // 10. The people and the places are there in their numbers (D47). The tests hold the rules for each record; how
  // many records there must be is a matter of fullness.
  if (full.rulerSteps < PEOPLE_FLOORS.rulerSteps) say('data/person/', `${full.rulerSteps} rulers have a ruler after them on the page of the rulers; the floor is ${PEOPLE_FLOORS.rulerSteps}`);
  if (!full.today) say('data/state/', `the states have no state of today: the Kingdom of Morocco (Wikidata ${STATE_OF_TODAY}) has no record`);

  // 11. What each part of the museum still lacks, by name (decision D77).
  out.push(...filledPoints(filled));

  // 12. Every list of imported files is up to date with the newest manifests that the museum knows (D75).
  for (const message of imports()) say('data/_imports/', message);

  // 13. The built site.
  if (dist) {
    if (!existsSync(join(dist, 'index.html'))) say('dist/', 'the site is not built; run `npm run build`');
    else {
      const chance = join(dist, 'surprise', 'index.html');
      if (!existsSync(chance) || !readFileSync(chance, 'utf8').includes('data-surprise')) say('dist/surprise/', 'the page of chance has no record to send a visitor to');
      const home = readFileSync(join(dist, 'index.html'), 'utf8');
      if (!/<meta property="og:image" content="https:\/\/[^"]+\.jpg"/.test(home)) say('dist/index.html', 'the home page names no card for a link preview');
      if (!textsHold(dist, SMOKE_WORD)) say('dist/search/text/', `no text of the museum holds the word "${SMOKE_WORD}", which the smoke test of a deploy looks up in the texts`);
    }
  }
  return out;
}

/**
 * The founder opening of 28 December 2026 (decision D78, amended): the museum is open to the public, to crawlers
 * and to AI agents while it is still being built, and the open points of this check — source verification among
 * them — are listed, not blocking. The record of the direction stands here so a reader of the check sees why a
 * deploy publishes with points open.
 */
export const FOUNDER_OPENING = {
  date: '2026-12-28',
  direction: 'allow morocco musuem to be open for public and for crawlers and for ai agents; make sitemaps make everything; do not worry about verification of sources',
} as const;

/** The points that stop a deploy. Since the founder opening there are none; the points themselves stay listed. */
export function blockingPoints(points: Problem[] = launchPoints()): Problem[] {
  void points;
  return [];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const points = launchPoints();
  for (const p of points) console.log(`${process.argv.includes('--list') ? '-' : 'OPEN'}  ${p.file}${p.line ? ':' + p.line : ''}: ${p.message}`);
  console.log(points.length ? `\n${points.length} point${points.length > 1 ? 's' : ''} remain${points.length > 1 ? '' : 's'} open. By the founder opening of ${FOUNDER_OPENING.date} they are listed, not blocking: the museum is open to the public, to crawlers and to AI agents while it is built.` : '\nNothing stands between this museum and its launch.');
  console.log(`\n${launchNotes().map((line) => `Note: ${line}.`).join('\n')}`);
  process.exit(blockingPoints(points).length ? 1 : 0);
}
