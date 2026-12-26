// The launch check: what must be true before the museum is published, and need not be true while it is built.
//
//   node tools/check/launch.ts            every open point, one to a line; exit 1 when there is one
//   node tools/check/launch.ts --list     the points only, without the exit code (for the build journal)
//
// `npm run check` is green on a museum that is not full: its checks are rules ("no record without a source"), and a
// rule holds for one record as for a million. This check is about fullness: an empty list, a note that a claim of
// a page still has to be verified, a hall with no record. The deploy workflow of the public host runs it and does
// not publish when it finds a point. The test host may show an unfinished museum; its workflow prints the points.
//
// The numbers are the museum's own floors. A change of a number is a decision with a reason (docs/engineering/decisions.md).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { projectData } from '../graph/project.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { stateProblems } from '../ingest/lib/imports.ts';
import { shortOf } from '../ingest/lib/coverage.ts';
import { mustFile, openItems, LISTS, type Must } from '../ingest/lib/must.ts';
import { mayBeLiving } from '../ingest/lib/living.ts';
import { ruleYears } from '../../site/lib/calendar.ts';
import { load, type R, type Store } from '../../site/lib/store.ts';
import { arabicGroups } from '../../site/templates/arabic.ts';
import { rulersOf } from '../../site/templates/calendar.ts';
import { REFUSED_FILE, readLeads } from '../ingest/lib/pictures.ts';
import { termsOf, wordFile } from '../../site/scripts/search-text.js';
import { recordKeys } from './gaps.ts';
import { ROOT, trackedFiles, type Problem } from './lib.ts';

/** Classes that a hall or a page family of the museum shows. Each must have a record. */
const CLASSES = ['period', 'land', 'door', 'place', 'person', 'state', 'event', 'monument', 'object', 'work', 'source',
  'topic', 'group', 'holder', 'route', 'story'];
/** The least number of stories, of subject guides of the search, of people to start with, and of typed queries that the search check asks. */
const FLOORS = { stories: 20, guides: 50, people: 40, typed: 12 };
/**
 * The floors of the people (decision D47). `rulerSteps`: the rulers of the page /time/rulers/ who have a ruler after
 * them; the groundwork's list of the sultans of Morocco alone has 42 names, which give 41 steps. `living`: the
 * people who may be living and went through the guard; 919 people of the groundwork's list of 1,500 people have no
 * year of death and were born in 1915 or later, and the floor leaves room for those whom the rules leave out.
 */
export const PEOPLE_FLOORS = { rulerSteps: 41, living: 800 };
/** The state of today, as Wikidata numbers it: the Kingdom of Morocco. The page of the states must have it. */
export const STATE_OF_TODAY = 'Q1028';
/** The first words that very many place names of the country share. Each has a list of its own in the Arabic list. */
export const FIRST_WORD_LISTS = ['oulad', 'ait', 'sidi', 'douar', 'ksar'];

/** What the records hold of the things that point 11 counts. */
export interface Fullness { rulerSteps: number; living: number; today: boolean; words: Set<string>; pictures: number; leads: number; media: Set<string>; families: Set<string> }
let counted: Fullness | undefined;
/** The counts of point 11, read from the records once. */
export function fullness(): Fullness {
  if (counted) return counted;
  const store = load();
  const { reigns } = rulersOf(store);
  let rulerSteps = 0;
  for (const id of new Set(reigns.map((x) => x.person))) {
    if (reigns.some((x) => x.person === id && x.kind === 'office' && ruleYears(x)) && store.byId.get(id)?.nb?.l) rulerSteps++;
  }
  let living = 0;
  for (const r of allRecords(['person'])) if (mayBeLiving(r as never)) living++;
  const named = (store.byClass.get('place') ?? []).filter((p) => p.names?.some((n) => n.lang === 'ar'));
  counted = {
    rulerSteps, living,
    today: (store.byClass.get('state') ?? []).some((r) => r.ext?.wikidata === STATE_OF_TODAY),
    words: new Set(arabicGroups(named).words.map((w) => w.slug)),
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
/** The least number of examples with a picture on the page of a door. */
export const DOOR_PICTURES = 3;
/** The doors that have fewer, by name. */
export function doorPoints(store: Pick<Store, 'doors' | 'inDoor'>): string[] {
  return store.doors.flatMap((d) => {
    const n = (store.inDoor.get(d.id) ?? []).filter((r: Pick<R, 'img'>) => r.img?.length).length;
    return n < DOOR_PICTURES ? [`the door "${d.label}" has ${n} examples with a picture; the floor is ${DOOR_PICTURES}`] : [];
  });
}
/** The records of the library with a scan of which nobody has looked at the title page. A row of `seen` begins with the record. */
export function unseenBooks(seen: string[][], sources: Iterable<{ id: string; x?: Record<string, unknown> }>): number {
  const known = new Set(seen.map((r) => r[0]));
  let n = 0;
  for (const r of sources) if (Array.isArray(r.x?.vols) && !known.has(r.id)) n++;
  return n;
}
/** The number of records of a class: the lines of its files that are not empty. */
export function count(cls: string): number {
  let n = 0;
  for (const f of shards(cls)) for (const line of readFileSync(f, 'utf8').split('\n')) if (line.trim()) n++;
  return n;
}

/**
 * Every point that keeps the museum from its launch. `dist` is the built site, or null to leave its points out.
 * `has` says whether a file of the repository is there, `record` whether a record is, and `full` what the records
 * hold of the people and the places; `asks` what a deploy asks the index of the media for; `imports` why the lists of
 * the import are out of date. A test replaces them.
 */
export function launchPoints(
  dist: string | null = join(ROOT, 'dist'),
  has: (file: string) => boolean = (file) => existsSync(join(ROOT, file)),
  record: (id: string) => boolean = hasRecord,
  full: Fullness = fullness(),
  asks: { media: Record<string, string>; families: Record<string, string> } = { media: DEPLOY_MEDIA, families: DEPLOY_FAMILIES },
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
  if (stories < FLOORS.stories) say('data/story/', `${stories} stories; the floor is ${FLOORS.stories}`);
  const long = shards('story').flatMap((f) => readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as { kind?: string })).filter((s) => s.kind === 'long-view').length;
  if (stories && !long) say('data/story/', 'no story is a long view (a story that walks through the chapters)');
  const guides = json('schema/search-guides.json') as { guides: unknown[]; typed: unknown[]; start: { people: Record<string, unknown> | unknown[]; connections?: { one?: unknown[]; two?: unknown[] } } };
  const people = Array.isArray(guides.start.people) ? guides.start.people.length : Object.keys(guides.start.people).length;
  if (guides.guides.length < FLOORS.guides) say('schema/search-guides.json', `${guides.guides.length} subject guides; the floor is ${FLOORS.guides}`);
  if (people < FLOORS.people) say('schema/search-guides.json', `${people} people to start with; the floor is ${FLOORS.people}`);
  if (!guides.start.connections?.one?.length || !guides.start.connections?.two?.length) say('schema/search-guides.json', 'the Connections explorer has no record and no pair of records to start with');
  if (guides.typed.length < FLOORS.typed) say('schema/search-guides.json', `${guides.typed.length} typed queries for the search check; the floor is ${FLOORS.typed}`);

  // 5. What the museum says about itself is measured (targets T3 to T5 of the plan).
  if (!existsSync(join(ROOT, 'derived', 'coverage.json'))) say('derived/coverage.json', 'the coverage of the classes and the chapters is not yet measured (targets T3 to T5)');
  // What is short of the floors of the accounts and of the chapters (T4 and T5).
  for (const short of shortOf(load().byId, json('schema/states.json').line.map((r: string[]) => r[0]!))) say('derived/coverage.json', short);

  // 6. What the museum must not miss (target T1): the due items of each list that have no record yet.
  const keys = recordKeys();
  for (const p of duePoints(mustFile(), (q) => keys.byWikidata.get(q) ?? keys.joined.get(q))) say('schema/must.json', p);

  // 7. The doors and the library.
  for (const p of doorPoints(load())) say('schema/doors.json', p);
  const unseen = unseenBooks(json('schema/library-books.json').seen, allRecords(['source']));
  if (unseen) say('schema/library-books.json', `${unseen} records of the library have no row in "seen": nobody has looked at the title page of the scan`);

  // 8. The graph: the sync workflow refuses a projection under its floor (a guard against a build that lost its
  // records). The floor is set from the measured graph in the set that fills it.
  const floor = Number(/MIN_NODES: '(\d+)'/.exec(readFileSync(join(ROOT, '.github', 'workflows', 'neo4j-sync.yml'), 'utf8'))?.[1]);
  const nodes = projectData().nodes.length;
  if (!(nodes >= floor)) say('.github/workflows/neo4j-sync.yml', `the graph of the records has ${nodes} nodes; the sync workflow refuses fewer than ${floor}`);

  // 9. The media. Every deploy asks its host for the media, and it stops before it publishes while the index of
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

  // 10. Western Sahara. The standing note has its sourced text, and the story of the three positions is written.
  if (!has(TERRITORY_NOTE)) say(TERRITORY_NOTE, 'the sourced text of the standing note on Western Sahara is not written: the pages say the rule of the museum only');
  // A story is made from its text: its record is no line of data/. It is written when its text and its cards are there.
  const storyFiles = [`content/en/${TERRITORY_STORY}.md`, `content/en/${TERRITORY_STORY}.views.json`];
  if (!record(TERRITORY_STORY) && !storyFiles.every(has)) say('content/en/story/', `the story "${TERRITORY_STORY}", which sets the three positions side by side with their dates and sources, is not written`);

  // 11. The people and the places are there in their numbers (D47). The tests hold the rules for each record; how
  // many records there must be is a matter of fullness.
  if (full.rulerSteps < PEOPLE_FLOORS.rulerSteps) say('data/person/', `${full.rulerSteps} rulers have a ruler after them on the page of the rulers; the floor is ${PEOPLE_FLOORS.rulerSteps}`);
  if (full.living < PEOPLE_FLOORS.living) say('data/person/', `${full.living} people who may be living are in the museum; the floor is ${PEOPLE_FLOORS.living}`);
  if (!full.today) say('data/state/', `the states have no state of today: the Kingdom of Morocco (Wikidata ${STATE_OF_TODAY}) has no record`);
  for (const slug of FIRST_WORD_LISTS) {
    if (!full.words.has(slug)) say('data/place/', `the list of places by Arabic name has no list of its own for the names that begin with "${slug}"`);
  }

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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const points = launchPoints();
  for (const p of points) console.log(`${process.argv.includes('--list') ? '-' : 'OPEN'}  ${p.file}${p.line ? ':' + p.line : ''}: ${p.message}`);
  console.log(points.length ? `\n${points.length} point${points.length > 1 ? 's' : ''} stand${points.length > 1 ? '' : 's'} between this museum and its launch.` : '\nNothing stands between this museum and its launch.');
  process.exit(points.length && !process.argv.includes('--list') ? 1 : 0);
}
