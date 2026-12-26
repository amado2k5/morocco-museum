// The lists of what the museum must not miss (target T1 of docs/engineering/plan.md, decision D72). The harvest made
// them by the links between the pages of Wikipedia, so they hold Aristotle and Paris beside Ibn Battuta. An item is due
// when its stored entity has a tie to Morocco by the rules (tools/ingest/lib/must.ts). The tool writes
//
//   $MUSEUM_WORK/must/<list>.json   the id, the name and the kind of every item: later runs need no drive
//   schema/must.json                the due items, each with its list and the property that ties it
//   schema/gaps.json                a line in "left" for every other item, with the reason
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
import { gapsText, itemsOf, LISTS, mustFile, mustText, openItems, OWN_REASONS, verdictOf, type Item, type Must } from './lib/must.ts';
import { rawFile } from './lib/manifest.ts';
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
const bump = (k: string) => { counts[k] = (counts[k] ?? 0) + 1; };
const gaps = gapsFile();
// A person who is tied to an organisation of the hard block, or whom a reader left out: counted, and named nowhere, also not in a row by hand.
const before = [...mustFile().due, ...gaps.left].filter((r) => blocked.has(r[0]!)).length;
if (before) console.log(`rows that the hard block takes out of schema/must.json and schema/gaps.json: ${before}`);
const byHand = gaps.left.filter((r) => !OWN_REASONS.includes(r[2]!) && !blocked.has(r[0]!));
const handled = new Set([...gaps.subjects, ...byHand].map((r) => r[0]!));
for (const x of items.values()) {
  const e = entities.get(x.id);
  // The words of the entity pass the content-safety patterns first. A hit is counted and named nowhere.
  if (e ? stopsByWords(e, [x.en]) : findBlocked(x.en ?? '').length) { bump('left out: content safety'); continue; }
  if (blocked.has(x.id)) { bump('left out: the hard block (tied to a listed organisation, or left out by a reader)'); continue; }
  if (handled.has(x.id)) { bump('has a line by hand in schema/gaps.json'); continue; }
  const name = e?.en ?? x.en ?? e?.ar ?? x.id;
  const v = recordOf(x.id) ? { due: 'record' } : verdictOf(e, x.list, recordOf, e ? classify(e) : null);
  if ('due' in v) { due.push([x.id, name, x.list, v.due]); bump(v.due === 'record' ? 'due: has its record' : 'due: no record yet'); }
  // The lists hold names of other countries' histories. The check `residue` reads schema/, and asks for a mark with a reason.
  else { left.push([x.id, name, v.why, ...(residueOf('schema/gaps.json', name).length ? [MARK] : [])]); bump(`not due: ${v.why}`); }
}
const number = (r: string[]) => Number(r[0]!.slice(1));
due.sort((a, b) => LISTS.indexOf(a[2]!) - LISTS.indexOf(b[2]!) || number(a) - number(b));
left.sort((a, b) => number(a) - number(b));
const must: Must = { about: mustText.about, due };
writeFileSync(join(ROOT, 'schema', 'must.json'), mustText(must));
writeFileSync(join(ROOT, 'schema', 'gaps.json'), gapsText({ ...gaps, left: [...byHand, ...left] }));
console.log(`${rows} rows of ${LISTS.length} lists, ${items.size} items`);
for (const [k, n] of Object.entries(counts).sort()) console.log(`  ${k}: ${n}`);
if (process.argv.includes('--open')) for (const r of openItems(must, recordOf)) console.log(`  ${r[0]}\t${r[1]}\t${r[2]}\t${r[3]}`);
