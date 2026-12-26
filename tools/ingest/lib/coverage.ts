// What the museum holds, measured (targets T3 to T5 of docs/engineering/plan.md, decision D72): for each class and each
// chapter the records, the pages, the rows below the floor, the accounts and the pictures. `derived/coverage.json` holds
// the numbers, `node tools/ingest/coverage.ts` writes it, the check `coverage` compares it with the records, and the
// method page prints it.
import { join } from 'node:path';
import { accountOf, belowFloor, withPictures, type Condition } from './floor.ts';
import { CHAPTERS } from './chronology.ts';
import { ROOT } from './paths.ts';
import { allRecords } from './jsonl.ts';
import type { Rec } from './types.ts';

export const COVERAGE_FILE = join(ROOT, 'derived', 'coverage.json');
/** The classes that are measured, in the order of the tables. The pictures and the sources are not told of: they tell. */
export const MEASURED = ['person', 'state', 'group', 'place', 'monument', 'object', 'event', 'work', 'topic', 'route', 'land', 'door', 'period'];
/** `accounts`: texts written for this museum. `im`: texts of islam.museum. `below`: records below the floor, which are rows. */
export type Count = { records: number; pages: number; below: number; accounts: number; im: number; pictures: number };
export type Coverage = {
  about: string;
  classes: Record<string, Count>;
  /** By chapter, and "none" for the records that no chapter holds. A record of two chapters counts in both. */
  chapters: Record<string, Count>;
  /** The records below the floor: by class and chapter, and by the condition that is not met. */
  below: { classes: Record<string, Record<string, number>>; conditions: Record<Condition, number> };
};

const ABOUT = 'What the museum holds, measured from data/, derived/pictures/ and content/ by tools/ingest/coverage.ts. Never edited by hand. `accounts` are texts written for this museum, `im` texts of islam.museum, `below` the records below the floor of a page (tools/ingest/lib/floor.ts): each is a row on the page of its parent.';
const zero = (): Count => ({ records: 0, pages: 0, below: 0, accounts: 0, im: 0, pictures: 0 });

/** The measure of some records. `records` have their pictures (`withPictures`). */
export function measure(records: ReadonlyMap<string, Rec>, account: (id: string) => string | undefined = accountOf): Coverage {
  const low = belowFloor(records, { account });
  const out: Coverage = { about: ABOUT, classes: {}, chapters: {}, below: { classes: {}, conditions: { line: 0, tie: 0, matter: 0 } } };
  for (const c of MEASURED) out.classes[c] = zero();
  for (const c of [...CHAPTERS.map((x) => x.id), 'none']) out.chapters[c] = zero();
  for (const r of records.values()) {
    const cls = r.id.slice(0, r.id.indexOf('/'));
    if (!out.classes[cls]) continue;
    const lacks = low.get(r.id);
    const own = account(r.id) !== undefined;
    const im = !own && r.own === 'im' && typeof r.x?.summary === 'string' && r.x.summary !== '';
    const given = [...new Set((r.rel ?? []).filter((e) => e[0] === 'in_period').map((e) => e[1]))].filter((id) => out.chapters[id]);
    const chapters = cls === 'period' ? [r.id] : given.length ? given : ['none'];
    for (const n of [out.classes[cls]!, ...(['place', 'land', 'door'].includes(cls) && chapters[0] === 'none' ? [] : chapters.map((c) => out.chapters[c]!))]) {
      n.records++;
      if (lacks) n.below++; else n.pages++;
      if (own) n.accounts++;
      if (im) n.im++;
      if (r.img?.length) n.pictures++;
    }
    if (!lacks) continue;
    for (const c of chapters) { const row = (out.below.classes[cls] ??= {}); row[c] = (row[c] ?? 0) + 1; }
    for (const c of lacks) out.below.conditions[c]++;
  }
  // The order of the keys is that of the classes and the chapters, so that the file says the same for the same records.
  out.below.classes = Object.fromEntries(MEASURED.filter((c) => out.below.classes[c]).map((c) => [c, Object.fromEntries(Object.keys(out.chapters).filter((k) => out.below.classes[c]![k]).map((k) => [k, out.below.classes[c]![k]!]))]));
  return out;
}

export const measureData = (): Coverage => measure(withPictures(allRecords()));
export const coverageText = (c: Coverage): string => `${JSON.stringify(c, null, 1)}\n`;

/** The floors of the written accounts (T4) and of the balance of the chapters (T5). */
export const FLOORS = {
  chapterWords: 1000, chapterCites: 25,
  /** From this chapter on, `later` records with an account; the chapters of antiquity `antiquity`; deep time `deep`. */
  from: 'period/arab-conquest-great-revolt', later: 40, antiquity: 25, deep: 12,
  major: 0.8,
};
const words = (text: string): number => text.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/\{cite:[^}]*\}/g, ' ').replace(/\]\([^)]*\)/g, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
const cites = (text: string): number => text.match(/\{cite:/g)?.length ?? 0;

/**
 * What is short of the floors T4 and T5, one line each. It is a matter of fullness, so the launch check prints it and
 * `npm run check` stays green while the museum is filled.
 */
export function shortOf(records: ReadonlyMap<string, Rec>, listedStates: string[], account: (id: string) => string | undefined = accountOf): string[] {
  const out: string[] = [];
  const low = belowFloor(records, { account });
  const of = (cls: string) => [...records.values()].filter((r) => r.id.startsWith(`${cls}/`));
  const told = (r: Rec) => account(r.id) !== undefined || (r.own === 'im' && typeof r.x?.summary === 'string' && r.x.summary !== '');
  const count = (what: string, list: Rec[]) => { const n = list.filter((r) => !told(r)).length; if (n) out.push(`${n} of ${list.length} ${what} have no account`); };
  const thin = CHAPTERS.filter((c) => { const text = account(c.id); return !text || words(text) < FLOORS.chapterWords || cites(text) < FLOORS.chapterCites; }).length;
  if (thin) out.push(`${thin} of ${CHAPTERS.length} chapters have no account of ${FLOORS.chapterWords.toLocaleString('en-US')} words and ${FLOORS.chapterCites} citations`);
  count('lands', of('land'));
  count('regions, provinces and prefectures', of('place').filter((r) => ['region', 'province', 'prefecture'].includes(r.kind)));
  count('doors', of('door'));
  count('listed states', of('state').filter((r) => listedStates.includes(r.id)));
  count('rulers of a listed state', of('person').filter((r) => r.rel?.some((e) => e[0] === 'ruler_of' && listedStates.includes(e[1]))));
  const ranked = [...records.values()].filter((r) => MEASURED.includes(r.id.slice(0, r.id.indexOf('/'))) && !low.has(r.id));
  count('records of the first rank', ranked.filter((r) => r.imp === 1));
  const major = ranked.filter((r) => r.imp === 2);
  const share = major.filter(told).length;
  if (share < major.length * FLOORS.major) out.push(`${share} of ${major.length} records of the second rank have an account; the floor is ${FLOORS.major * 100}%`);
  const from = CHAPTERS.findIndex((c) => c.id === FLOORS.from);
  for (const [i, c] of CHAPTERS.entries()) {
    const floor = c.deep ? FLOORS.deep : i < from ? FLOORS.antiquity : FLOORS.later;
    const n = [...records.values()].filter((r) => MEASURED.includes(r.id.slice(0, r.id.indexOf('/'))) && r.rel?.some((e) => e[0] === 'in_period' && e[1] === c.id) && told(r)).length;
    if (n < floor) out.push(`the chapter "${c.label}" has ${n} records with an account; the floor is ${floor}`);
  }
  return out;
}
