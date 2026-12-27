// The standing note on Western Sahara, on the built site. A page that belongs to the territory carries the note:
// the page of every record with the flag `western-sahara`, the page of a land that the schema marks with
// `territory_note`, the pages of that land in each chapter, and the pages of the chapters since 1956. The note is the museum's rule in words (the history
// in full, the three positions side by side, no verdict) and, when it is written, the sourced text. This check
// holds that no such page is built without it. Run `npm run build` first.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flaggedByPoint } from '../ingest/lib/frame.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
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

/** Names of the territory and of its matter in a text of islam.museum. A name that a text of an older age uses for the south of the country ("the southern provinces") is not among them: a reader decides that one. */
const NAMED = /Western Sahara|Spanish Sahara|Saqiyat al-Hamra|Saguia el-Hamra|Sakia El Hamra|R[ií]o de Oro|Green March|Polisario|Sahrawi|\bSmara\b|La[aâ]youne/i;
/** The records of islam.museum whose text names the territory and that have not the flag. The flag is a row of schema/record-fixes.json (`flags`). */
export function textProblems(recs: Iterable<Pick<Rec, 'id' | 'own' | 'flags' | 'label' | 'desc' | 'x'>>): Problem[] {
  return [...recs].filter((r) => r.own === 'im' && !r.id.startsWith('source/') && !r.flags?.includes(FLAG))
    .flatMap((r) => { const m = NAMED.exec([r.label, r.desc, r.x?.summary].join(' ')); return m ? [{ file: r.id, message: `the text names "${m[0]}", and the record has not the flag "${FLAG}": add a row to schema/record-fixes.json (flags)` }] : []; });
}

/** The pages of records without the flag that carry the note all the same. A land that the schema marks, and a chapter since 1956, have the note without a flag: `lands` names them. */
export function strayNotes(unflagged: Iterable<string>, lands: string[], pages: (address: string) => string | null): Problem[] {
  return [...unflagged].filter((id) => !lands.includes(id) && pages(`${id}/`)?.includes(MARK))
    .map((id) => ({ file: `dist/${id}/index.html`, message: `the page carries the standing note on Western Sahara, and the record has not the flag "${FLAG}"` }));
}

/**
 * The two other flags of frame 3. A record with the flag `spanish-city` has the three sentences on its page, and each has
 * a source in schema/frames.json. A record with the flag `outside` names the state of today and its tie, and its page
 * prints both. A page without the flag has neither note. `spanish` is the number of sentences with a source.
 */
export function flagProblems(recs: Iterable<{ id: string; flags?: string[]; x?: Record<string, unknown>; tie?: string }>, spanish: number, pages: (address: string) => string | null): Problem[] {
  const problems: Problem[] = [];
  const notes: [string, string, string][] = [['spanish-city', 'id="h-spanish"', 'the three sentences on the status of the place'], ['outside', 'id="h-outside"', 'the sentence that says where the place lies today']];
  for (const r of recs) {
    if (r.flags?.includes('spanish-city') && spanish !== 3) problems.push({ file: 'schema/frames.json', message: `${r.id} has the flag "spanish-city", and ${spanish} of the three sentences of its note have a source` });
    if (r.flags?.includes('outside')) {
      if (typeof r.x?.today !== 'string' || !r.x.today.trim()) problems.push({ file: r.id, message: 'the record has the flag "outside" and does not name the state in which it lies today (`x.today`)' });
      if (!r.tie) problems.push({ file: r.id, message: 'the record has the flag "outside" and does not say why the museum has it (`tie`)' });
    }
    if (!/^(place|monument|event)\//.test(r.id)) continue;
    const html = pages(`${r.id}/`);
    if (html === null) continue;
    for (const [flag, mark, what] of notes) {
      const has = r.flags?.includes(flag) ?? false;
      if (has !== html.includes(mark)) problems.push({ file: `dist/${r.id}/index.html`, message: has ? `the record has the flag "${flag}", and its page does not carry ${what}` : `the page carries ${what}, and the record has not the flag "${flag}"` });
    }
  }
  return problems;
}

/** The words by which a page says that a party has no name (tools/ingest/lib/wd-slice.ts, `unnamedParties`). */
const UNNAMED = /\bmore part(?:y|ies), for which\b/;
/** The records and the names that stand for the Sahrawi side of the war of 1975 to 1991. Every other party of it stood on the other side. */
const WAR = 'event/western-sahara-war';
const SAHRAWI = /^(?:group\/polisario-front|Sahrawi Arab Democratic Republic|Sahrawi People's Liberation Army|Polisario Front)$/;

/**
 * Both sides, or none (docs/editorial/frames.md, frame 2). An event of the matter, by its flag or by the event that it is
 * a part of, that names one party and leaves another one unnamed takes a side. In the war each side has a name. A part of
 * a flagged event has the flag itself: its page carries the standing note.
 */
export function partyProblems(recs: Iterable<{ id: string; flags?: string[]; rel?: [string, string, unknown?][]; facts?: { k: string; v: unknown }[] }>): Problem[] {
  const events = [...recs].filter((r) => r.id.startsWith('event/'));
  const byId = new Map(events.map((r) => [r.id, r]));
  const wholes = (r: { rel?: [string, string, unknown?][] }) => (r.rel ?? []).filter(([p]) => p === 'part_of').map(([, to]) => to);
  const within = (id: string, goal: (id: string) => boolean, seen = new Set<string>()): boolean => {
    if (goal(id)) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return wholes(byId.get(id) ?? {}).some((up) => within(up, goal, seen));
  };
  const problems: Problem[] = [];
  for (const r of events) {
    const flagged = r.flags?.includes(FLAG) ?? false;
    const matter = within(r.id, (id) => byId.get(id)?.flags?.includes(FLAG) ?? false);
    if (!matter) continue;
    if (!flagged) problems.push({ file: r.id, message: `the event is a part of an event with the flag "${FLAG}", and has not the flag itself: its page would carry no standing note` });
    const said = (r.facts ?? []).filter((f) => f.k === 'participant').map((f) => String(f.v));
    const named = [...said.filter((v) => !UNNAMED.test(v)), ...(r.rel ?? []).filter(([p]) => p === 'had_participant').map(([, to]) => to)];
    if (!named.length) continue;
    const sahrawi = named.filter((v) => SAHRAWI.test(v)).length;
    const inWar = within(r.id, (id) => id === WAR);
    if (said.some((v) => UNNAMED.test(v)) || named.length < 2 || (inWar && (!sahrawi || sahrawi === named.length))) problems.push({ file: r.id, message: `the event belongs to the matter of Western Sahara and names ${named.join(', ')} alone; name both sides or none` });
  }
  return problems;
}

export const territoryCheck: Check = {
  name: 'territory',
  about: 'every built page of a record or a land in Western Sahara, and of a chapter since 1956, carries the standing note, and no other does; so does a unit that holds such a place, and an event of a war there; such an event names both sides or none; the line of such a record names the owner of the division; a Spanish place and a place in another state of today carry their notes',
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
    return [...partyProblems(records), ...holderProblems(records), ...recordProblems(records), ...textProblems(records), ...strayNotes(records.filter((r) => !r.flags?.includes(FLAG)).map((r) => r.id), [...lands, ...chapters], pages), ...territoryProblems(flagged, lands, pages, under, chapters),
      ...flagProblems(records, (JSON.parse(readFileSync(join(ROOT, 'schema', 'frames.json'), 'utf8')) as { spanish_city: unknown[] }).spanish_city.length, pages)];
  },
};
