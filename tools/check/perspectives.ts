// check:perspectives. The positions on a contested matter stand in a card (docs/editorial/frames.md, frame 2;
// docs/engineering/17-perspectives.md). This check holds the rules of the data (site/lib/views.ts), that a page prints
// each card, that no word of the list "never" (schema/voice.json) stands in the question, in the record or in the account
// of the same page, and that every record with the flag `contested` has a card or a link to a story that has one.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseStory, PERSPECTIVES, recordsOf } from '../../site/lib/story.ts';
import { showsCards, viewsFaults } from '../../site/lib/views.ts';
import { PERSPECTIVES as TERRITORY_STORY } from '../../site/templates/territory.ts';
import { isViewsFile, withoutMarkers } from '../cite/markers.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { ROOT, trackedFiles, type Check, type Problem } from './lib.ts';
import { NEVER, outsideQuotations, voiceProblems, wordHits } from './voice.ts';

export const FLAG = 'contested';
const TERRITORY = 'western-sahara';

/** The id of the page of a file of cards: "content/en/state/x.views.json" gives "state/x". */
export const pageOf = (file: string): string => file.replace(/^content\/en\//, '').replace(/\.views\.json$/, '');

/** The problems of one file of cards. `account` is the text of the account of the same page, or null when it has none. */
export function cardProblems(file: string, source: string, account: string | null): Problem[] {
  let data: unknown;
  try { data = JSON.parse(source); } catch (err) { return [{ file, message: `is not JSON (${(err as Error).message})` }]; }
  const problems: Problem[] = viewsFaults(data).map((f) => ({ file, message: `${f.where}: ${f.message}` }));
  const own = (where: string, text: unknown) => {
    if (typeof text !== 'string') return;
    for (const h of wordHits(outsideQuotations(withoutMarkers(text)), NEVER)) problems.push({ file, message: `${where}: "${h.found}" is a word that the museum's own voice does not use (schema/voice.json, "${h.entry.word}")` });
  };
  const cards = (data as { cards?: unknown } | null)?.cards;
  for (const card of (Array.isArray(cards) ? cards : []) as { id?: string; matter?: unknown; record?: { says?: unknown } }[]) {
    own(`card "${card?.id}", "matter"`, card?.matter);
    own(`card "${card?.id}", the record`, card?.record?.says);
  }
  if (account !== null) problems.push(...voiceProblems(file.replace(/\.views\.json$/, '.md'), account, NEVER));
  return problems;
}

type Contested = Pick<Rec, 'id'> & { flags?: string[] };
export type Pages = {
  /** The ids of the pages that have cards: records and stories. */
  cards: Set<string>;
  /** The account of a record, or null. */
  account: (id: string) => string | null;
  /** For each story that has cards, the ids that it names. The page of each of them links to the story ("Appears in"). */
  named: Map<string, Set<string>>;
};

/** The records with the flag `contested` whose page has no card and no link to a story that has one. */
export function contestedProblems(recs: Iterable<Contested>, pages: Pages): Problem[] {
  const problems: Problem[] = [];
  for (const r of recs) {
    if (!r.flags?.includes(FLAG) || pages.cards.has(r.id)) continue;
    const links = [...(pages.account(r.id) ?? '').matchAll(/\]\(\/(story\/[a-z0-9-]+)\/[^)]*\)/g)].map((m) => m[1]!);
    // The standing note on Western Sahara ends with a link to the story of the perspectives.
    if (r.flags.includes(TERRITORY)) links.push(TERRITORY_STORY);
    if (links.some((id) => pages.cards.has(id)) || [...pages.named.values()].some((ids) => ids.has(r.id))) continue;
    problems.push({ file: r.id, message: `the record has the flag "${FLAG}", and its page has no perspectives card and no link to a story that has one` });
  }
  return problems;
}

export const perspectivesCheck: Check = {
  name: 'perspectives',
  about: 'every perspectives card has its holders, citations, order and equal room; every contested record has a card or a link to one',
  run(): Problem[] {
    const text = (file: string): string | null => (existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : null);
    const files = trackedFiles().filter((f) => f.startsWith('content/en/') && isViewsFile(f));
    const problems: Problem[] = [];
    const cards = new Set<string>();
    const named = new Map<string, Set<string>>();
    for (const file of files) {
      const id = pageOf(file);
      const cls = id.split('/')[0]!;
      cards.add(id);
      const account = text(`content/en/${id}.md`);
      problems.push(...cardProblems(file, text(file) ?? '', account));
      if (!showsCards(cls)) problems.push({ file, message: `the pages of the class ${cls} show no card; put it on a record or on a story, and link to it` });
      if (cls !== 'story') continue;
      if (account === null) { problems.push({ file, message: 'has no story beside it, so no page prints its cards' }); continue; }
      let story;
      try { story = parseStory(account, `content/en/${id}.md`, id.slice(6)); } catch (err) { problems.push({ file: `content/en/${id}.md`, message: (err as Error).message }); continue; }
      if (story.kind !== PERSPECTIVES) problems.push({ file, message: `the story beside it has the kind "${story.kind}"; only a story of the kind "${PERSPECTIVES}" shows cards` });
      named.set(id, new Set(recordsOf(story).records));
    }
    const contested = [...allRecords()].filter((r) => r.flags?.includes(FLAG));
    problems.push(...contestedProblems(contested, { cards, named, account: (id) => text(`content/en/${id}.md`) }));
    perspectivesCheck.note = `${files.length} file(s) of cards, ${contested.length} contested record(s)`;
    return problems;
  },
};
