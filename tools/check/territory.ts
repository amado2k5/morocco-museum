// The standing note on Western Sahara, on the built site. A page that belongs to the territory carries the note:
// the page of every record with the flag `western-sahara`, the page of a land that the schema marks with
// `territory_note`, the pages of that land in each chapter, and the pages of the chapters since 1956. The note is the museum's rule in words (the history
// in full, the three positions side by side, no verdict) and, when it is written, the sourced text. This check
// holds that no such page is built without it. Run `npm run build` first.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flaggedByPoint } from '../ingest/lib/frame.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { DIVISION } from '../ingest/lib/unit-rules.ts';
import { openQuestion } from '../../site/lib/turns.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/** The flag of a record that lies in, or is about, the territory. */
export const FLAG = 'western-sahara';
/** The records that lie on the ground: a holder outside the frame is not looked at. */
const ON_THE_GROUND = /^(place|monument|event)\//;
/** The heading of the note, as site/templates/territory.ts writes it. */
export const MARK = 'id="h-territory"';

/**
 * The problems of the pages that must carry the note. `pages` gives the HTML of a built page by its address
 * ("place/laayoune/"), or null when the build made no such page; `under` lists the addresses below one.
 */
export function territoryProblems(flagged: string[], lands: string[], pages: (address: string) => string | null, under: (address: string) => string[], chapters: string[] = []): Problem[] {
  const problems: Problem[] = [];
  const need = (address: string, why: string) => {
    const html = pages(address);
    if (html !== null && !html.includes(MARK)) problems.push({ file: `dist/${address}index.html`, message: `${why}, and its page does not carry the standing note on Western Sahara` });
  };
  // A record below the floor of a page makes no page; then there is nothing to carry the note.
  for (const id of flagged) need(`${id}/`, `the record has the flag "${FLAG}"`);
  // The Turn of a chapter since 1956 says nothing of who held the land, and the note says why (site/lib/turns.ts).
  for (const id of chapters) need(`${id}/`, 'the chapter is one since 1956');
  for (const land of lands) {
    const slug = land.slice(land.indexOf('/') + 1);
    if (pages(`${land}/`) === null) problems.push({ file: `dist/${land}/index.html`, message: 'the land is marked for the standing note on Western Sahara, and the build made no page for it' });
    need(`${land}/`, 'the land is marked for the standing note');
    for (const address of under(`at/${slug}/`)) need(address, 'the page shows the land in one chapter, and the land is marked for the standing note');
  }
  return problems;
}

/**
 * A wide unit is not its point: a place that holds a place with the flag must carry the flag too, or the page of a
 * province with a commune in the territory has no note (tools/ingest/lib/frame.ts, `flagHolders`).
 */
export function holderProblems(recs: Iterable<{ id: string; cls?: string; flags?: string[]; rel?: [string, string, unknown?][] }>): Problem[] {
  const list = [...recs];
  const byId = new Map(list.map((r) => [r.id, r]));
  const problems: Problem[] = [];
  const said = new Set<string>();
  for (const r of list) {
    if (!r.flags?.includes(FLAG) || !r.id.startsWith('place/')) continue;
    for (const [name, to] of r.rel ?? []) {
      const holder = name === 'located_in' ? byId.get(to) : undefined;
      if (!holder || !holder.id.startsWith('place/') || holder.flags?.includes(FLAG) || said.has(holder.id)) continue;
      said.add(holder.id);
      problems.push({ file: holder.id, message: `the place holds ${r.id}, which has the flag "${FLAG}", and has not the flag itself: its page would carry no standing note. Run the tool of the places again` });
    }
  }
  return problems;
}

/**
 * The flag and the line of a record. A place whose point lies south of the parallel has the flag. The line of a place with
 * the flag names the owner of the division: it stands in cards and in search results, where no note stands beside it.
 */
export function recordProblems(recs: Iterable<{ id: string; flags?: string[]; geo?: [number, number]; desc?: string }>): Problem[] {
  const problems: Problem[] = [];
  for (const r of recs) {
    const flagged = r.flags?.includes(FLAG) ?? false;
    if (!flagged && r.geo && ON_THE_GROUND.test(r.id) && flaggedByPoint(r.geo)) problems.push({ file: r.id, message: `the point ${r.geo.join(', ')} lies south of the parallel of 27°40′, and the record has not the flag "${FLAG}": its page would carry no standing note` });
    // A land is the museum's own division of the ground and no administrative unit (decision D43); its page has the note.
    if (flagged && r.id.startsWith('place/') && !r.desc?.includes(DIVISION)) problems.push({ file: r.id, message: `the record has the flag "${FLAG}", and its line "${r.desc ?? ''}" does not say "${DIVISION}"` });
  }
  return problems;
}

/** The pages of records without the flag that carry the note all the same. A land that the schema marks, and a chapter since 1956, have the note without a flag: `lands` names them. */
export function strayNotes(unflagged: Iterable<string>, lands: string[], pages: (address: string) => string | null): Problem[] {
  return [...unflagged].filter((id) => !lands.includes(id) && pages(`${id}/`)?.includes(MARK))
    .map((id) => ({ file: `dist/${id}/index.html`, message: `the page carries the standing note on Western Sahara, and the record has not the flag "${FLAG}"` }));
}

export const territoryCheck: Check = {
  name: 'territory',
  about: 'every built page of a record or a land in Western Sahara, and of a chapter since 1956, carries the standing note, and no other does; so does a unit that holds such a place; the line of such a record names the owner of the division',
  run(): Problem[] {
    const dist = join(ROOT, 'dist');
    if (!existsSync(dist)) return [{ file: 'dist', message: 'the site is not built; run `npm run build`' }];
    const records = [...allRecords()];
    const flagged = records.filter((r) => r.flags?.includes(FLAG)).map((r) => r.id);
    const file = JSON.parse(readFileSync(join(ROOT, 'schema', 'lands.json'), 'utf8')) as { lands: { id: string; territory_note?: boolean }[] };
    const lands = file.lands.filter((l) => l.territory_note).map((l) => l.id);
    const chapters = (JSON.parse(readFileSync(join(ROOT, 'schema', 'periods.json'), 'utf8')) as { chapters: { id: string; start: number }[] }).chapters.filter(openQuestion).map((c) => c.id);
    const pages = (address: string) => { const f = join(dist, address, 'index.html'); return existsSync(f) ? readFileSync(f, 'utf8') : null; };
    const under = (address: string) => {
      const dir = join(dist, address);
      return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${address}${d.name}/`).sort() : [];
    };
    if (!lands.length) return [{ file: 'schema/lands.json', message: 'no land is marked with `territory_note`; the land from the Oued Noun to the Oued Eddahab must be' }];
    return [...holderProblems(records), ...recordProblems(records), ...strayNotes(records.filter((r) => !r.flags?.includes(FLAG)).map((r) => r.id), [...lands, ...chapters], pages), ...territoryProblems(flagged, lands, pages, under, chapters)];
  },
};
