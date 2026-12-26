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
//      description and holds in CI. A record without the hash is a point of `npm run check:launch`.
//   4. Where the stored descriptions of Wikidata are, in the repository (index/wikidata/), in the folder of the work or on the harvest drive: no
//      description is the description of the record's own entity, whatever its letters and its last mark. Where they are
//      not, as in CI, the hashes alone are compared, and the check says so.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords, readJsonl } from '../ingest/lib/jsonl.ts';
import { descriptionHash, entityOf } from '../ingest/lib/description-hash.ts';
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
  const den = new Map<string, string>();
  for (const e of readJsonl<{ q: string; den?: string }>(file)) if (e.den && wanted.has(e.q)) den.set(e.q, e.den);
  return { problems: ledeProblems(recs, (q) => den.get(q)), compared: den.size };
}

export const ledesCheck: Check = {
  name: 'ledes',
  about: 'no description of Wikidata is the opening line of a page; every description is a sentence (T7)',
  run(): Problem[] {
    const recs = [...allRecords()];
    const { problems, compared } = comparedLines(recs as Lede[]);
    const hashed = recs.filter((r) => typeof r.x?.dh === 'string').length;
    ledesCheck.note = `${hashed} records with the hash of their stored description; ${compared === null ? NOT_COMPARED : `compared with the descriptions of ${compared} entities in the stored Wikidata`}`;
    return problems.map((p) => ({ file: `data/${p.id.slice(0, p.id.indexOf('/'))}`, message: `${p.id}: ${p.message}` }));
  },
};
