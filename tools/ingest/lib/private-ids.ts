// The private list of the ground work: the Wikidata ids of people whose tie to a listed organisation stands in words that the
// patterns and the statements of this museum do not reach. The list is outside every repository and stays there: this module
// reads the ids into memory, and no tool writes, prints or quotes one of them. A message says how many, never which.
import { existsSync, readFileSync } from 'node:fs';

/** Where the list is on the Mac that runs the ingest. A test gives a made-up file. */
export const PRIVATE_IDS = process.env.MUSEUM_HARD_BLOCK_IDS ?? '/Volumes/LaCie/country-museums/private/hard-block-ids.json';
/** The list held 539 ids on 26 December 2026. A file with far fewer is broken or another file, and an ingest on it would let people in. */
export const FEWEST = 400;

const idsIn = (v: unknown, into: Set<string>): Set<string> => {
  if (typeof v === 'string') { if (/^Q[1-9]\d*$/.test(v)) into.add(v); }
  else if (Array.isArray(v)) v.forEach((x) => idsIn(x, into));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { idsIn(k, into); idsIn(x, into); }
  return into;
};

/** The ids of the list. An ingest must have it: without the file, or with a file that is not the list, it stops. */
export function privateIds(file = PRIVATE_IDS, fewest = FEWEST): Set<string> {
  const why = !existsSync(file) ? 'is missing' : undefined;
  let got = new Set<string>();
  // The reason of a parse error quotes the file: it is not passed on.
  if (!why) try { got = idsIn(JSON.parse(readFileSync(file, 'utf8')), got); } catch { throw new Error(`the private list of the hard block (${file}) cannot be read as JSON. No import runs without it.`); }
  if (why || got.size < fewest) throw new Error(`the private list of the hard block (${file}) ${why ?? `holds ${got.size} ids, fewer than ${fewest}`}. No import of Wikidata runs without it: ask the ground work.`);
  return got;
}

/** The same for a check, which also runs where the list is not (the build machine): then it is empty. */
export const privateIdsIfThere = (file = PRIVATE_IDS): Set<string> => (existsSync(file) ? privateIds(file) : new Set());
