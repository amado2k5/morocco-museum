// The lists of what the museum must not miss (target T1 of docs/engineering/plan.md, decision D72). The harvest made
// them by the links between the pages of Wikipedia, so they hold Aristotle and Paris beside Ibn Battuta. An item is due
// when its stored entity has a tie to Morocco by the rules (tools/ingest/lib/must.ts). The tool writes
//
//   $MUSEUM_WORK/must/<list>.json   the id, the name and the kind of every item: later runs need no drive
//   schema/must.json                the due items, each with its list and the property that ties it
//   schema/gaps.json                a line in "left" for every other item, with the reason
//
// A row that a person wrote in schema/gaps.json stays: it takes no tied item off the list and brings none in. The tool writes nothing and stops
// when an item of schema/must.json would leave it with no record and no row, and it names the item. An item that leaves with a
// row is printed. An item that the content-safety rules take out is counted and not named.
//
//   MUSEUM_RAW=<harvest> node tools/ingest/must.ts   the first time, to make the copies
//   node tools/ingest/must.ts [--open]               after an ingest; --open prints the due items without a record
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { recordKeys } from '../check/gaps.ts';
import { residueOf } from '../check/residue.ts';
import { findBlocked } from '../safety/blocked.ts';
import { stopsByWords } from './lib/blocked-ties.ts';
import { gapsFile } from './lib/gaps.ts';
import { gapsText, itemsOf, lostItems, LISTS, mustFile, mustText, openItems, OWN_REASONS, sortItems, verdictOf, type Item, type Must } from './lib/must.ts';
import { rawFile } from './lib/manifest.ts';
import { abroadIn, stateFile } from './lib/states.ts';
import { ROOT, WORK } from './lib/paths.ts';
import { blockedIds, classify, wdEntities, type WdEntity } from './lib/wd.ts';

const MARK = 'residue-ok: the name stands in the harvested list, and this row leaves it out';
const COPIES = join(WORK, 'must');
const harvest = rawFile('index/must-not-miss');
const blocked = blockedIds();
if (existsSync(harvest)) {
  mkdirSync(COPIES, { recursive: true });
  for (const l of LISTS) writeFileSync(join(COPIES, `${l}.json`), `${JSON.stringify(itemsOf(JSON.parse(readFileSync(join(harvest, `${l}.json`), 'utf8'))).filter((x) => !blocked.has(x.id)))}\n`);
}
const items = new Map<string, Item & { list: string }>();
let rows = 0;
for (const l of LISTS) {
  const file = join(COPIES, `${l}.json`);
  if (!existsSync(file)) throw new Error(`${file} is missing: run this tool once with MUSEUM_RAW on the harvest`);
  for (const x of JSON.parse(readFileSync(file, 'utf8')) as Item[]) { rows++; if (!items.has(x.id)) items.set(x.id, { ...x, list: l }); }
}

const keys = recordKeys();
const recordOf = (q: string): string | undefined => keys.byWikidata.get(q) ?? keys.joined.get(q);
const entities = new Map<string, WdEntity>();
for (const e of wdEntities()) if (items.has(e.q)) entities.set(e.q, e);

const due: Must['due'] = [], left: string[][] = [];
const counts: Record<string, number> = {};
const bump = (k: string, n = 1) => { counts[k] = (counts[k] ?? 0) + n; };
const gaps = gapsFile();
// A person who is tied to an organisation of the hard block, or whom a reader left out: counted, and named nowhere, also not in a row by hand.
const old = mustFile().due;
const taken = [...old, ...gaps.left].filter((r) => blocked.has(r[0]!)).length;
if (taken) console.log(`rows that the hard block takes out of schema/must.json and schema/gaps.json: ${taken}`);
const byHand = gaps.left.filter((r) => !OWN_REASONS.includes(r[2]!) && !blocked.has(r[0]!));
const handled = new Set(byHand.map((r) => r[0]!));
const subjects = new Map(gaps.subjects.map((r) => [r[0]!, r[2]!]));
const has = (q: string): string | undefined => recordOf(q) ?? subjects.get(q);
const open: (Item & { list: string })[] = [], hidden = new Set<string>(blocked);
for (const x of items.values()) {
  const e = entities.get(x.id);
  // The words of the entity pass the content-safety patterns first. A hit is counted and named nowhere.
  if (e ? stopsByWords(e, [x.en]) : findBlocked(x.en ?? '').length) { hidden.add(x.id); bump('left out: content safety'); continue; }
  if (blocked.has(x.id)) { bump('left out: the hard block (tied to a listed organisation, or left out by a reader)'); continue; }
  open.push(x);
}
// The people to whom the rules of work order 04 give no record, as tools/ingest/wikidata.ts wrote them into the work folder. They can be private persons,
// people known for a trial, or victims: they are counted, and named nowhere (docs/editorial/frames.md, frame 7).
const heldFile = join(WORK, 'trial', 'people-held.jsonl');
if (!existsSync(heldFile)) throw new Error(`${heldFile} is missing: run tools/ingest/wikidata.ts first`);
const heldPeople = new Set(readFileSync(heldFile, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { q: string }).q));
for (const x of open.splice(0)) {
  if (x.list === 'people-top-1500' && heldPeople.has(x.id) && !has(x.id)) { hidden.add(x.id); bump('left out: the rules for people (work order 04)'); } else open.push(x);
}
/** A power abroad has a record, and it ties nothing: "country: France" is no reason to be missed here. */
const abroad = abroadIn(stateFile()).entities;
const tieTo = (q: string): string | undefined => (abroad.has(q) ? undefined : has(q));
const nameOf = (x: Item): string => { const e = entities.get(x.id); return e?.en ?? x.en ?? e?.ar ?? x.id; };
const sorted = sortItems(open, new Set(old.map((r) => r[0]!)), handled, (x) => { const e = entities.get(x.id); return has(x.id) ? { due: 'record' } : verdictOf(e, x.list, tieTo, e ? classify(e) : null); });
for (const [x, tie] of sorted.due) {
  due.push([x.id, nameOf(x), x.list, tie]);
  bump(tie === 'record' ? 'due: has its record' : handled.has(x.id) ? 'due: no record yet, and a line by hand in schema/gaps.json' : 'due: no record yet');
}
for (const [x, why] of sorted.left) {
  // The lists hold names of other countries' histories. The check `residue` reads schema/, and asks for a mark with a reason.
  const name = nameOf(x);
  left.push([x.id, name, why, ...(residueOf('schema/gaps.json', name).length ? [MARK] : [])]);
  bump(`not due: ${why}`);
}
const other = open.length - due.length - left.length - sorted.settled.length;
if (other) bump('not due: no tie, and a line by hand in schema/gaps.json', other);
for (const [x, tie] of sorted.settled) console.log(`not added: ${x.id} ${nameOf(x)} has a tie (${tie}), and a line by hand in schema/gaps.json says why there is no record`);
const seen = old.filter((r) => !hidden.has(r[0]!));
const lost = lostItems(seen, due, [...byHand, ...left], has);
if (lost.length) {
  console.error(`${lost.length} items of schema/must.json would leave it with no record and no row in schema/gaps.json. Nothing was written. Each needs one of the two:`);
  for (const r of lost) console.error(`  ${r[0]}\t${r[1]}\t${r[2]}`);
  process.exit(1);
}
const isDue = new Set(due.map((r) => r[0]!));
for (const r of seen) if (!isDue.has(r[0]!)) console.log(`no longer due, with a row in schema/gaps.json: ${r[0]} ${r[1]}`);
const number = (r: string[]) => Number(r[0]!.slice(1));
due.sort((a, b) => LISTS.indexOf(a[2]!) - LISTS.indexOf(b[2]!) || number(a) - number(b));
left.sort((a, b) => number(a) - number(b));
const must: Must = { about: mustText.about, due };
writeFileSync(join(ROOT, 'schema', 'must.json'), mustText(must));
writeFileSync(join(ROOT, 'schema', 'gaps.json'), gapsText({ ...gaps, left: [...byHand, ...left] }));
console.log(`${rows} rows of ${LISTS.length} lists, ${items.size} items`);
for (const [k, n] of Object.entries(counts).sort()) console.log(`  ${k}: ${n}`);
if (process.argv.includes('--open')) for (const r of openItems(must, has)) console.log(`  ${r[0]}\t${r[1]}\t${r[2]}\t${r[3]}`);
