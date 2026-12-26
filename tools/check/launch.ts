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
import { ROOT, trackedFiles, type Problem } from './lib.ts';

/** Classes that a hall or a page family of the museum shows. Each must have a record. */
const CLASSES = ['period', 'land', 'door', 'place', 'person', 'state', 'event', 'monument', 'object', 'work', 'source',
  'topic', 'group', 'holder', 'route', 'story'];
/** The least number of stories, of subject guides of the search, of people to start with, and of typed queries that the search check asks. */
const FLOORS = { stories: 20, guides: 50, people: 40, typed: 12 };

/**
 * The list of the media packs. tools/media/pack.ts writes it with the index of the media. A deploy stops before it
 * publishes when the file is absent, because its smoke test asks for the media (tools/deploy/smoke-parts.mjs).
 */
export const MEDIA_PACKS = 'derived/media/packs.json';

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
/** The number of records of a class: the lines of its files that are not empty. */
export function count(cls: string): number {
  let n = 0;
  for (const f of shards(cls)) for (const line of readFileSync(f, 'utf8').split('\n')) if (line.trim()) n++;
  return n;
}

/**
 * Every point that keeps the museum from its launch. `dist` is the built site, or null to leave its points out.
 * `has` says whether a file of the repository is there; a test replaces it.
 */
export function launchPoints(
  dist: string | null = join(ROOT, 'dist'),
  has: (file: string) => boolean = (file) => existsSync(join(ROOT, file)),
  record: (id: string) => boolean = hasRecord,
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

  // 6. The graph: the sync workflow refuses a projection under its floor (a guard against a build that lost its
  // records). The floor is set from the measured graph in the set that fills it.
  const floor = Number(/MIN_NODES: '(\d+)'/.exec(readFileSync(join(ROOT, '.github', 'workflows', 'neo4j-sync.yml'), 'utf8'))?.[1]);
  const nodes = projectData().nodes.length;
  if (!(nodes >= floor)) say('.github/workflows/neo4j-sync.yml', `the graph of the records has ${nodes} nodes; the sync workflow refuses fewer than ${floor}`);

  // 7. The media. Every deploy asks its host for the media, and it stops before it publishes while the index of
  // the media packs is not in git.
  if (!has(MEDIA_PACKS)) say(MEDIA_PACKS, 'the index of the media packs is not in git, so a deploy stops before it publishes; tools/media/pack.ts writes it');

  // 8. Western Sahara. The standing note has its sourced text, and the story of the three positions is written.
  if (!has(TERRITORY_NOTE)) say(TERRITORY_NOTE, 'the sourced text of the standing note on Western Sahara is not written: the pages say the rule of the museum only');
  if (!record(TERRITORY_STORY)) say('data/story/', `the story "${TERRITORY_STORY}", which sets the three positions side by side with their dates and sources, is not written`);

  // 9. The built site.
  if (dist) {
    if (!existsSync(join(dist, 'index.html'))) say('dist/', 'the site is not built; run `npm run build`');
    else {
      const chance = join(dist, 'surprise', 'index.html');
      if (!existsSync(chance) || !readFileSync(chance, 'utf8').includes('data-surprise')) say('dist/surprise/', 'the page of chance has no record to send a visitor to');
      const home = readFileSync(join(dist, 'index.html'), 'utf8');
      if (!/<meta property="og:image" content="https:\/\/[^"]+\.jpg"/.test(home)) say('dist/index.html', 'the home page names no card for a link preview');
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
