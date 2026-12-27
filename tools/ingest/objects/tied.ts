// The run that the tools of work order 10 share. A tool reads the stored records of its holder and says, for each, which
// fields the rules of the tie read and how the record becomes an object; everything else is done here: the rules in
// their order (`objectTie`, decision D71), the count of what is left out, and the names of two things with one title.
//   --list   prints every record with the rule that ties it, or with the reason, and writes nothing
import { allRecords } from '../lib/jsonl.ts';
import { writeImports } from '../lib/imports.ts';
import type { ManifestLine } from '../lib/manifest.ts';
import { objectOut, objectTie, notesOn, showsNone, tiesFile, TieNames, type ObjectTie, type TieFields } from '../lib/ties.ts';
import { labelFor, makersClause, nameHead, ObjectRun, plain, tidyTitle, type ObjIn, type PersonIn, type SourceDef } from './lib.ts';

export type Item = {
  sid: string;
  title: string;
  /** The fields that the rules read. `holder` and `called` are the names of the holder. */
  fields: TieFields;
  /** The longer text of the holder, which `notes` of schema/ties.json is read against. */
  text?: string;
  /** Makes the object, when the rules tie it. A line or an edge that it gives stands before those of the rule. */
  make: (tie: ObjectTie) => ObjIn;
};

export type Kept = { item: Item; tie: ObjectTie };

/** Which records the rules keep, and why the others are left out. `out` is the list of wrong ties. */
export function decide(key: string, items: Item[], names: TieNames, out: (key: string, title: string) => string | undefined = objectOut): { kept: Kept[]; left: { item: Item; why: string }[] } {
  const kept: Kept[] = [];
  const left: { item: Item; why: string }[] = [];
  for (const item of items) {
    const tie = objectTie(item.fields, names);
    if (!tie) left.push({ item, why: 'no tie' });
    else if (out(`${key}:${item.sid}`, plain(item.title)) !== undefined) left.push({ item, why: 'a wrong tie (schema/ties.json)' });
    else {
      const { edge, ...bare } = tie;
      kept.push({ item, tie: edge && showsNone(`${key}:${item.sid}`, plain(item.title)) ? bare : tie });
    }
  }
  return { kept, left };
}

/**
 * Two things of one holder with the same name stay apart by the date, and where that is the same too, by the accession
 * number of the holder (rule 10). A number of the museum's own never stands in a name.
 */
export function setApart(objects: ObjIn[]): ObjIn[] {
  const nameOf = (o: ObjIn) => labelFor(o, '') + (o.apart?.date ? `, ${o.apart.date}` : '');
  const twins = (list: ObjIn[]) => {
    const n = new Map<string, number>();
    for (const o of list) n.set(nameOf(o).toLowerCase(), (n.get(nameOf(o).toLowerCase()) ?? 0) + 1);
    return (o: ObjIn) => n.get(nameOf(o).toLowerCase())! > 1;
  };
  const one = twins(objects);
  // A name that the date stands in already takes no second date.
  const dated = objects.map((o) => (one(o) && !o.dated && o.dateText && o.dateText.length <= 60 && labelFor(o, '') === tidyTitle(o.title) ? { ...o, apart: { date: plain(o.dateText) } } : o));
  const two = twins(dated);
  return dated.map((o) => (two(o) && o.accession ? { ...o, apart: { ...o.apart, number: o.accession } } : o));
}

/** One sentence from the fields, as for the Met: the thing, its material, who had a part in it, its place, and its holder. */
export function sentence(o: { name?: string; medium?: string; people?: PersonIn[] }, tie: Pick<ObjectTie, 'where'>, holder: string): string {
  const name = nameHead(plain(o.name).replace(/\s*\([^)]*\)/g, '')) || 'object';
  const medium = plain(o.medium).replace(/\s*\([^)]*\)/g, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()).replace(/\.$/, '');
  const what = `${name}${medium && medium.length <= 80 && medium.toLowerCase() !== name.toLowerCase() && !/[.:;]\s/.test(medium) ? ` (${medium})` : ''}`;
  return `${what[0]!.toUpperCase()}${what.slice(1)}${makersClause(o.people)}${tie.where ? `, ${tie.where}` : ''}; in ${holder}.`;
}

/**
 * The words from which the kind is read. A "panel" or a "cover" that the holder files under textiles is a textile, and not a door, a box or a
 * board; a buckle or a headband of silver that they file under jewellery is jewellery; a cape is worn.
 */
export const kindName = (name: string | undefined, classification: string | undefined): string | undefined =>
  /jewelry/i.test(classification ?? '') ? 'jewellery'
    : /textile|weaving|embroider/i.test(classification ?? '') && (/\b(?:amendil|fabric)\b/i.test(name ?? '') || (/\b(?:panel|cover|canvas)s?\b/i.test(name ?? '') && !/saddle|head/i.test(name ?? ''))) ? 'textile'
      : /\b(?:cape|mensouria)\b/i.test(name ?? '') ? 'clothing' : name;

export const dayOf = (l: ManifestLine | undefined): string | undefined => l?.timestamp_utc?.slice(0, 10);

/** A number of a holder that says "no date" with a zero or an empty field. */
export const year = (v: unknown): number | undefined => (v === null || v === undefined || v === '' || Number(v) === 0 || !Number.isFinite(Number(v)) ? undefined : Number(v));

export function runTied(def: SourceDef, items: Item[], lines: Iterable<ManifestLine>, unreadable: string[] = []): void {
  if (unreadable.length) throw new Error(`${def.key}: ${unreadable.length} files could not be read: ${unreadable.slice(0, 5).join(', ')}. Nothing was written.`);
  const names = new TieNames(allRecords(['place', 'land', 'state', 'person']));
  const sorted = [...items].sort((a, b) => a.sid.localeCompare(b.sid, 'en', { numeric: true }));
  const { kept, left } = decide(def.key, sorted, names);
  const letters: Record<string, number> = {};
  for (const k of kept) letters[k.tie.letter] = (letters[k.tie.letter] ?? 0) + 1;
  const told = `${def.key}: rows read ${items.length}, tied ${kept.length} (${Object.entries(letters).sort().map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}), left out ${left.length}`;
  if (process.argv.includes('--list')) {
    for (const { item, tie } of kept) console.log(`  ${item.sid}\t${tie.letter}\t${tie.tie}${tie.edge ? ` [${tie.edge.p} ${tie.edge.id}${tie.edge.cert ? ` ${tie.edge.cert}` : ''}]` : ''}\t${plain(item.title)}`);
    for (const { item, why } of left) console.log(`  ${item.sid}\t-\t${why}\t${plain(item.title)}`);
    console.log(told);
    return;
  }
  const run = new ObjectRun(def);
  for (const { why } of left) run.leftOut(why);
  const sids = new Set(kept.map((k) => `${def.key}:${k.item.sid}`));
  for (const n of tiesFile().objects.notes ?? []) if (n.key.startsWith(`${def.key}:`) && !sids.has(n.key)) throw new Error(`schema/ties.json (notes): ${n.key} "${n.label}" is no object of this run`);
  const made = kept.map(({ item, tie }): ObjIn => {
    const o: ObjIn = { tie: tie.tie, ...(tie.edge ? { placed: [tie.edge] } : {}), ...item.make(tie) };
    const notes = notesOn(`${def.key}:${item.sid}`, plain(item.title), item.text ?? '');
    const places = notes.filter((n) => n.place).map((n) => ({ p: 'made_in' as const, id: n.place! }));
    // A label is cut at a length; the whole title of the holder stays on the page as a fact.
    const cut = labelFor(o, '').endsWith('…') && !plain(o.title).endsWith('…');
    return { ...o, ...(places.length ? { placed: [...(o.placed ?? []).filter((p) => !places.some((n) => n.id === p.id)), ...places] } : {}),
      moreFacts: [...(cut ? [{ k: 'title in full', v: plain(o.title) }] : []), ...(o.moreFacts ?? []), ...notes.map(({ k, v }) => ({ k, v }))] };
  });
  for (const o of setApart(made)) run.add(o);
  run.finish();
  writeImports(def.key, lines);
  console.log(told);
}
