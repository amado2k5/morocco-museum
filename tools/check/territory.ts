// The standing note on Western Sahara, on the built site. A page that belongs to the territory carries the note:
// the page of every record with the flag `western-sahara`, the page of a land that the schema marks with
// `territory_note`, and the pages of that land in each chapter. The note is the museum's rule in words (the history
// in full, the three positions side by side, no verdict) and, when it is written, the sourced text. This check
// holds that no such page is built without it. Run `npm run build` first.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/** The flag of a record that lies in, or is about, the territory. */
export const FLAG = 'western-sahara';
/** The heading of the note, as site/templates/territory.ts writes it. */
export const MARK = 'id="h-territory"';

/**
 * The problems of the pages that must carry the note. `pages` gives the HTML of a built page by its address
 * ("place/laayoune/"), or null when the build made no such page; `under` lists the addresses below one.
 */
export function territoryProblems(flagged: string[], lands: string[], pages: (address: string) => string | null, under: (address: string) => string[]): Problem[] {
  const problems: Problem[] = [];
  const need = (address: string, why: string) => {
    const html = pages(address);
    if (html !== null && !html.includes(MARK)) problems.push({ file: `dist/${address}index.html`, message: `${why}, and its page does not carry the standing note on Western Sahara` });
  };
  // A record below the floor of a page makes no page; then there is nothing to carry the note.
  for (const id of flagged) need(`${id}/`, `the record has the flag "${FLAG}"`);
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

export const territoryCheck: Check = {
  name: 'territory',
  about: 'every built page of a record or a land in Western Sahara carries the standing note, and so does a unit that holds such a place',
  run(): Problem[] {
    const dist = join(ROOT, 'dist');
    if (!existsSync(dist)) return [{ file: 'dist', message: 'the site is not built; run `npm run build`' }];
    const records = [...allRecords()];
    const flagged = records.filter((r) => r.flags?.includes(FLAG)).map((r) => r.id);
    const file = JSON.parse(readFileSync(join(ROOT, 'schema', 'lands.json'), 'utf8')) as { lands: { id: string; territory_note?: boolean }[] };
    const lands = file.lands.filter((l) => l.territory_note).map((l) => l.id);
    const pages = (address: string) => { const f = join(dist, address, 'index.html'); return existsSync(f) ? readFileSync(f, 'utf8') : null; };
    const under = (address: string) => {
      const dir = join(dist, address);
      return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${address}${d.name}/`).sort() : [];
    };
    if (!lands.length) return [{ file: 'schema/lands.json', message: 'no land is marked with `territory_note`; the land from the Oued Noun to the Oued Eddahab must be' }];
    return [...holderProblems(records), ...territoryProblems(flagged, lands, pages, under)];
  },
};
