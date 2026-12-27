// The check `im`: a record of islam.museum (`own: "im"`) stands here unchanged, labelled and tied to the country, and
// what this museum added is listed and has its own source (decision D73).
// With the work folder, each record is made again from the copy of islam.museum ($MUSEUM_WORK/im/) and compared.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseRecord, CLASS, difference, hasCopy, IM_PROV, IM_SOURCE, imAddress, imFile, isLocated, NEEDS_TIE, quietSources, readCopy, resolver, type Context, type Im } from '../ingest/lib/im.ts';
import { IM_VERSIONS } from '../ingest/lib/im-version.ts';
import { formerIdsOfFixes } from '../ingest/lib/fixes.ts';
import { allRecords, recordLine } from '../ingest/lib/jsonl.ts';
import { hasYears, isRule } from '../../site/lib/rule-years.ts';
import { WORK } from '../ingest/lib/paths.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { blockedIds } from '../ingest/lib/wd.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

const HERE = new Set(Object.values(CLASS));

/** What is wrong with the record itself, without the copy. */
export function shapeProblems(r: Rec): string[] {
  const out: string[] = [];
  const bad = (m: string) => out.push(`${r.id}: ${m}`);
  const cls = r.id.slice(0, r.id.indexOf('/'));
  if (r.prov?.by !== IM_PROV.by) bad(`prov names ${r.prov?.by}; no tool of this museum makes or changes a record of islam.museum`);
  const im = r.ext?.im;
  if (!im) return [...out, `${r.id}: ext.im is not there: which record of islam.museum is it?`];
  if (!HERE.has(cls) || CLASS[im.slice(0, im.indexOf('/'))] !== cls) bad(`the class of ${im} is not ${cls} here`);
  const own = r.src[0];
  if (own?.id !== IM_SOURCE || own.loc !== im || own.url !== imAddress(im)) bad(`the first source must be ${im} at islam.museum, with its address`);
  if (!IM_VERSIONS[own?.at ?? '']) bad(`the first source names the version ${own?.at}, which tools/ingest/lib/im-version.ts does not have`);
  if (NEEDS_TIE.has(cls) && !isLocated(r) && !r.tie) bad('it lies in no place of the museum, and no line says what ties it to the country');
  const joined = r.x?.joined;
  if (joined !== undefined && !(Array.isArray(joined) && joined.length && joined.every((x) => typeof x === 'string'))) bad('x.joined must be a list of words');
  const said = new Set((joined as string[] | undefined) ?? []);
  // An addition has a source of its own: never the record of islam.museum.
  const from = (what: string, s: unknown) => { if (said.has(what) && (typeof s !== 'number' || s === 0 || !r.src[s])) bad(`the addition "${what}" has no source of its own`); };
  for (const n of r.names ?? []) from(`name: ${n.t}`, n.s);
  for (const x of r.rel ?? []) {
    // islam.museum's own statement of a rule without years stands before the added ones with their years.
    const own = isRule(x) && !hasYears(x) && r.rel!.find((y) => y[0] === x[0] && y[1] === x[1]) === x && r.rel!.some((y) => y !== x && y[0] === x[0] && y[1] === x[1] && hasYears(y));
    if (!own) from(`rel: ${x[0]} ${x[1]}`, x[2]?.s);
  }
  from('start', r.start?.s); from('end', r.end?.s);
  if (r.geo) from('geo', r.x?.gs);
  return out;
}

/** What a record says that its copy does not, and that `x.joined` does not list; and what it lost. */
export function copyProblems(r: Rec, im: Im | undefined, c: Context): string[] {
  if (!im) return [`${r.id}: ${r.ext?.im} is not in the copy of islam.museum`];
  const base = JSON.parse(recordLine(baseRecord(im, r.id, c))) as Rec;
  const { added, changed } = difference(base, r);
  const said = new Set((r.x?.joined as string[] | undefined) ?? []);
  return [
    ...changed.map((k) => `${r.id}: ${k} is not what islam.museum has`),
    ...added.filter((k) => !said.has(k)).map((k) => `${r.id}: "${k}" was added, and x.joined does not say so`),
    ...[...said].filter((k) => !added.includes(k)).map((k) => `${r.id}: x.joined lists "${k}", and it is not an addition`),
  ];
}

/** The rules of a copy: the version, the records that a link can lead to, the kinds, the sources. */
export function contextOf(recs: Rec[], work: string): { c: Context; copy: Map<string, Im> } {
  const { records, targets } = readCopy(work, blockedIds(work));
  const copy = new Map(records.map((x) => [x.id, x]));
  const aliases = new Map([...copy.values()].flatMap((x) => ((x.aliases ?? []) as string[]).map((a) => [a, x.id] as [string, string])));
  const ids = new Set(recs.map((r) => r.id));
  const kinds = JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')).kinds as Context['kinds'];
  const { commit } = JSON.parse(readFileSync(imFile(work, 'meta.json'), 'utf8')) as { commit: string };
  return { copy, c: { commit, targets, kinds, quiet: quietSources(recs), hasSource: (id) => ids.has(id), resolve: resolver(recs, targets, aliases, formerIdsOfFixes()) } };
}

export const imCheck: Check = {
  name: 'im',
  about: 'a record of islam.museum stands unchanged, with its address, its version and its tie, and every addition is listed with a source',
  run() {
    const all = [...allRecords()];
    const theirs = all.filter((r) => r.own === 'im');
    const problems: Problem[] = [];
    const say = (r: Rec, list: string[]) => { for (const message of list) problems.push({ file: `data/${r.id.slice(0, r.id.indexOf('/'))}`, message }); };
    // The reverse too: only a record of islam.museum says that islam.museum made it.
    for (const r of all) if (r.own !== 'im' && r.prov?.by === IM_PROV.by) say(r, [`${r.id}: prov names islam.museum, and own is not "im"`]);
    for (const r of theirs) say(r, shapeProblems(r));
    imCheck.note = `${theirs.length} records`;
    if (theirs.length && hasCopy(WORK)) {
      const { c, copy } = contextOf(all, WORK);
      for (const r of theirs) say(r, copyProblems(r, copy.get(r.ext?.im ?? ''), c));
      imCheck.note += ', each compared with the copy in the work folder';
    } else if (theirs.length) imCheck.note += '; the copy of islam.museum is not on this machine, so the text was not compared';
    return problems;
  },
};
