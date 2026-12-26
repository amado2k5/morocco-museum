// The line under the name of a record (target T7). The description of Wikidata is a label for editors: "city in
// Morocco", "Marinid sultan (d. 1358)". It is never the opening line of a page of the museum. A line is built by
// a rule from typed statements, written by the museum, or copied from a source whose text may be copied and is
// then credited (`x.ds`). This check holds three things:
//
//   1. No description says that it is copied from Wikidata (`x.ds` points at source/wikidata).
//   2. Every description is a sentence of the house style: it begins with a capital letter, a digit or a quotation
//      mark, and it ends with a full stop, a question mark or an exclamation mark. A raw description of Wikidata
//      has neither as a rule. A record that the museum itself defines (a chapter, a land, a door: its first source
//      is the museum) has a line of the museum's own, which may be a heading ("Sharifs of the south, sugar and gold").
//   3. A record made from an entity of Wikidata carries the hash of its stored description (`x.dh`, written by the ingest): no
//      line has that hash, as it stands, without its last mark or with the other case of its first letter. This needs no stored
//      description and holds in CI. The hash itself is asked too: one repeated character is none, and one that more than 20
//      records share is that of a text of schema/shared-descriptions.json. A record without the hash is a point of
//      `npm run check:launch`.
//   4. Where the stored descriptions of Wikidata are, in the repository (index/wikidata/), in the folder of the work or on the harvest drive: no
//      description is the description of the record's own entity, whatever its letters and its last mark, and each hash is
//      computed again and compared. Where they are
//      not, as in CI, the hashes alone are compared, and the check says so.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { descriptionHash, entityOf, storedDescriptions } from '../ingest/lib/description-hash.ts';
import { RAW, ROOT, WORK } from '../ingest/lib/paths.ts';
import type { Rec } from '../ingest/lib/types.ts';
import type { Check, Problem } from './lib.ts';

type Lede = Pick<Rec, 'id' | 'desc' | 'src' | 'ext' | 'x'>;
const WIKIDATA = 'source/wikidata';
const OWN = 'source/morocco-museum';
export const SENTENCE = /^[\p{Lu}\p{N}"“‘(\u2066\u2067\u2068].*[.?!]["”’)\u2069]*$/su;

/** A text without what differs between two copies of one sentence: case, the last mark, spaces. */
export const bare = (text: string): string => text.normalize('NFKC').toLowerCase().replace(/[.?!\s]+$/u, '').replace(/\s+/g, ' ').trim();

/** The problems of the descriptions. `raw` gives the description of Wikidata for an entity id, when the stored copy is there. */
export function ledeProblems(recs: Lede[], raw?: (q: string) => string | undefined): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  for (const r of recs) {
    if (!r.desc) continue;
    const from = typeof r.x?.ds === 'number' ? r.src?.[r.x.ds]?.id : undefined;
    if (from === WIKIDATA) { out.push({ id: r.id, message: 'the description says that it is copied from Wikidata; the line is built from statements, written, or left out' }); continue; }
    if (r.src?.[0]?.id !== OWN && !SENTENCE.test(r.desc.trim())) out.push({ id: r.id, message: `the description is no sentence of the house style (a capital first, a full stop last): "${r.desc.slice(0, 80)}"` });
    const q = typeof r.ext?.wikidata === 'string' ? r.ext.wikidata : undefined;
    if (typeof r.x?.dh === 'string' && hashesOf(r.desc).has(r.x.dh)) { out.push({ id: r.id, message: `the description has the hash of the stored description of ${q ?? 'its entity'} in Wikidata: it is that text` }); continue; }
    const theirs = q && raw ? raw(q) : undefined;
    if (theirs && bare(theirs) === bare(r.desc)) out.push({ id: r.id, message: `the description is the description of ${q} in Wikidata, word for word: "${theirs.slice(0, 80)}"` });
  }
  return out;
}

/** The hashes of a line: as it stands, without its last mark, and each with the other case of its first letter. */
function hashesOf(line: string): Set<string> {
  const one = line.trim().replace(/\s+/g, ' ');
  const forms = [one, one.replace(/[.?!]+$/u, '')];
  return new Set(forms.flatMap((f) => [f, f.charAt(0).toLowerCase() + f.slice(1), f.charAt(0).toUpperCase() + f.slice(1)]).map(descriptionHash));
}
/** The records made from an entity of Wikidata whose tool has not written the hash of its description. */
export const unhashed = (recs: Pick<Rec, 'id' | 'ext' | 'src' | 'own' | 'x'>[]): string[] =>
  recs.filter((r) => entityOf(r) !== undefined && !/^[0-9a-f]{64}$/.test(String(r.x?.dh ?? ''))).map((r) => r.id);

/** Where the stored descriptions can be, the first that is there. */
export const STORED = [join(ROOT, 'index', 'wikidata', 'compact.jsonl.gz'), join(WORK, 'wd', 'compact.jsonl'), join(RAW, 'index', 'wikidata', 'compact.jsonl.gz')];
export const NOT_COMPARED = 'the stored descriptions of Wikidata are not here: the lines were compared by hash alone';

/** The lines of all records, compared where the descriptions are stored. `compared`: with how many descriptions, or null. */
export function comparedLines(recs: Lede[], places: string[] = STORED): { problems: { id: string; message: string }[]; compared: number | null } {
  const file = places.find((f) => existsSync(f));
  if (!file) return { problems: ledeProblems(recs), compared: null };
  const wanted = new Set(recs.map((r) => r.ext?.wikidata).filter((q): q is string => typeof q === 'string'));
  const den = storedDescriptions(wanted, file)!;
  return { problems: [...ledeProblems(recs, (q) => den.get(q)), ...wrongHashes(recs, den)], compared: den.size };
}

/** The hashes that are not those of the stored description of the record's own entity. An entity that is not stored is not asked. */
export function wrongHashes(recs: Lede[], stored: ReadonlyMap<string, string>): { id: string; message: string }[] {
  return recs.flatMap((r) => {
    const q = typeof r.ext?.wikidata === 'string' ? r.ext.wikidata : '';
    const text = stored.get(q);
    if (r.x?.dh === undefined || text === undefined || r.x.dh === descriptionHash(text)) return [];
    return [{ id: r.id, message: `x.dh is not the hash of the stored description of ${q}; run the ingest again (tools/ingest/description-hash.ts), and type no hash` }];
  });
}

/** So many records may share one hash before its text must be known (schema/shared-descriptions.json). */
export const SHARED = 20;
/** The hashes that can be seen to be none, with no stored description at hand; or that too many records share. */
export function hashProblems(recs: Pick<Lede, 'id' | 'x'>[], texts: string[]): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  const by = new Map<string, string[]>();
  for (const r of recs) {
    if (r.x?.dh === undefined) continue;
    const dh = String(r.x.dh);
    if (!/^[0-9a-f]{64}$/.test(dh) || /^(.)\1*$/.test(dh)) out.push({ id: r.id, message: `x.dh "${dh.slice(0, 12)}…" is no SHA-256 of a text` });
    else if (by.has(dh)) by.get(dh)!.push(r.id); else by.set(dh, [r.id]);
  }
  const known = new Map(texts.map((x) => [descriptionHash(x), x]));
  for (const [dh, ids] of by) if (ids.length > SHARED && !known.has(dh)) out.push({ id: ids[0]!, message: `${ids.length} records have the same x.dh ${dh.slice(0, 12)}…, and schema/shared-descriptions.json has no text with this hash` });
  return out;
}

export const ledesCheck: Check = {
  name: 'ledes',
  about: 'no description of Wikidata is the opening line of a page; every description is a sentence (T7)',
  run(): Problem[] {
    const recs = [...allRecords()];
    const { problems, compared } = comparedLines(recs as Lede[]);
    const hashed = recs.filter((r) => typeof r.x?.dh === 'string').length;
    ledesCheck.note = `${hashed} records with the hash of their stored description; ${compared === null ? NOT_COMPARED : `compared with the descriptions of ${compared} entities in the stored Wikidata`}`;
    return [...problems, ...hashProblems(recs as Lede[], (JSON.parse(readFileSync(join(ROOT, 'schema', 'shared-descriptions.json'), 'utf8')) as { texts: string[] }).texts)].map((p) => ({ file: `data/${p.id.slice(0, p.id.indexOf('/'))}`, message: `${p.id}: ${p.message}` }));
  },
};
