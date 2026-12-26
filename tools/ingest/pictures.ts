// The picture linker: gives places, monuments, people, states, events and works the open pictures of Wikimedia Commons that
// belong to them. Run it after `commons-media.ts` and `wikidata.ts`, every time the media records or the records change:
//
//   node tools/ingest/pictures.ts                   writes derived/pictures/<class>.jsonl
//   node tools/ingest/pictures.ts --trial <set> …   writes no link: also takes the pictures of these sets that wait for a look
//                                                   (`commons-media.ts --list <set>` first), and says for each record the pictures,
//                                                   the tie of each and the reason of each refusal
//   --most <n>     at most n pictures for a record; without it 3, and never more than MAX_PICTURES
//   --total <n>    at most n links in all, without it 3,000: first the records of importance 1 and those of --first, then the others by importance
//   --first <id>   a record that counts as one of importance 1; the option may stand more than once
//
// A tie is a statement: the picture statement (P18) of the record's entity, its Commons category (P373), a set of the harvest
// that a person tied to the record (`sets` in schema/commons-places.json), or a person's own choice (schema/picture-links.json). The rules
// are in lib/pictures.ts. A record that does not carry the two statements gets them from the compact work file of the Wikidata ingest.
// A category or a file that several records state, a file also under an older name, ties none of them, until a row of `owners` in schema/commons-places.json names its record; the
// report lists each of them under `shared`. One file stands on one record, and a record without a page of its own gets none.
// A person without a death date whose birth is after 1900 or unknown has the mark `living` in the report, and gets a picture only when a
// line of schema/media-review/ says that a reader judged it (`living` there). The picture statement of such a person needs that line on every
// record: it has the persons as its own mark `living` in the report, by whatever tie it comes.
// The linker shows nothing that may not be shown: a picture enters only when the rule of the upload lets its files go up.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { load } from '../../site/lib/store.ts';
import { readUploadRule } from '../deploy/lib/uploadable.ts';
import { MediaReview } from './lib/media-review.ts';
import { publishedKeys } from '../media/lib/published.ts';
import { closedHolder, closedSite, holderWhy } from './lib/closed.ts';
import { authorUnknown } from './lib/commons-media.ts';
import { placesProblems, type Places } from './lib/commons-places.ts';
import { ROOT, WORK } from './lib/paths.ts';
import { loadTargets, ownPictures, records } from './lib/picture-targets.ts';
import { classOf, fileTitlesOf, LINK_DIR, linkLine, linkPictures, MAX_PICTURES, ownerProblems, printOf, readAdded, readLeads, readRefused, type Link, sharedStatements, type LinkResult, type Picture } from './lib/pictures.ts';
import type { Rec } from './lib/types.ts';

export type Args = { trial: string[] | null; most: number; total: number; first: string[] };
/** What a run gives when the caller names no other number (order 11, rule 4). */
export const MOST = 3;
export const TOTAL = 3000;
export function parseArgs(argv: readonly string[]): Args {
  const out: Args = { trial: null, most: MOST, total: TOTAL, first: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    const value = (): string => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`); return v; };
    const count = (): number => { const v = value(); if (!/^[1-9]\d{0,5}$/.test(v)) throw new Error(`${a} needs a whole number, got "${v}"`); return Number(v); };
    if (a === '--trial') { out.trial = []; while (argv[i + 1] !== undefined && !argv[i + 1]!.startsWith('--')) out.trial.push(argv[++i]!); }
    else if (a === '--most') { out.most = count(); if (out.most > MAX_PICTURES) throw new Error(`--most is at most ${MAX_PICTURES}`); }
    else if (a === '--total') out.total = count();
    else if (a === '--first') out.first.push(value());
    else throw new Error(`unknown argument "${a}"`);
  }
  for (const set of out.trial ?? []) if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(set)) throw new Error(`"${set}" is not the name of a set`);
  return out;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** A Creative Commons licence, and the Licence Ouverte, asks for the name of the author, and the file page names none. */
const NO_AUTHOR = 'the licence asks for the name of the author, and the file page names none';
const nameMissing = (lic: string | undefined, author: string | undefined): boolean => /^(?:cc-by|open-attribution)/.test(lic ?? '') && (!author || authorUnknown(author));

/**
 * Why the linker gives this media record to nobody, or nothing. `mayGoUp` is the rule of the upload (hidden, licence, list of looks): a
 * picture whose files may not go up would be a hole on the page.
 */
export function refusalOf(rec: Rec, mayGoUp: (key: string) => string | undefined): string | undefined {
  const keys = publishedKeys(rec);
  const not = keys.length ? keys.map(mayGoUp).find((why) => why !== undefined) : `${rec.id}: it is hidden and has no file`;
  if (not) return not.replace(`${rec.id}: `, '');
  const closed = [rec.page, ...(rec.src ?? []).map((s) => s.url)].find((url) => url && closedSite(url));
  if (closed) return 'its host is closed (schema/closed-sites.json)';
  const holder = closedHolder(rec);
  if (holder) return holderWhy(holder);
  return rec.id.startsWith('media/commons-') && nameMissing(rec.lic, rec.facts?.find((f) => f.k === 'author')?.v as string | undefined) ? NO_AUTHOR : undefined;
}

/**
 * The words of the file page of a picture: the description there, and never what a person of the museum wrote after a look (`desc`). So a trial
 * and a real run read the same words.
 */
const saidOf = (m: Rec): string => (typeof m.x?.said === 'string' ? m.x.said : '');

/** A media record of Commons as the linker sees it. */
export function pictureOf(m: Rec): Picture {
  return {
    id: m.id, titles: fileTitlesOf(m), categories: strings(m.x?.categories),
    sets: [...strings([m.x?.set]), ...strings(m.x?.sets)], desc: saidOf(m), flags: m.flags ?? [], pixels: (m.file?.ow ?? 0) * (m.file?.oh ?? 0),
    ...(typeof m.x?.sha256 === 'string' ? { sha: m.x.sha256 } : {}), ...(m.file?.ow && m.file?.oh ? { size: `${m.file.ow}x${m.file.oh}` } : {}),
  };
}

/** A row of `commons-candidates-<set>.json`: a picture that the licence allows and that waits for its look. */
export type Candidate = {
  id: string; set: string; sets: string[]; title: string; names: string[]; cats: string[]; desc: string; place: string; elsewhere?: string; flags: string[]; drop?: string; lic: string; author?: string; ow: number; oh: number; sha256?: string; living?: string[];
};
/** The candidate as a picture, or the reason why it is none. */
export function candidateOf(c: Candidate): Picture | { why: string } {
  if (c.drop) return { why: `left out after a look: ${c.drop}` };
  const holder = closedHolder(c);
  if (holder) return { why: holderWhy(holder) };
  if (c.flags.includes('prophet-depiction')) return { why: 'its words name a prophet: it is hidden until a person clears it' };
  if (c.place === 'elsewhere') return { why: `the title or a category names a place elsewhere ("${c.elsewhere}"), and none of the country` };
  if (nameMissing(c.lic, c.author)) return { why: NO_AUTHOR };
  return { id: c.id, titles: c.names, categories: c.cats, sets: c.sets, desc: c.desc, flags: c.flags, pixels: c.ow * c.oh, size: `${c.ow}x${c.oh}`, ...(c.sha256 ? { sha: c.sha256 } : {}) };
}

/** The statement behind a link, in words. */
const tieOf = (by: Link['by'][number], t: { commonscat?: string }, p: Picture | undefined, set: string | undefined): string => ({
  hand: 'a person gave it (schema/picture-links.json)', p18: `the picture statement (P18) of the entity: ${p?.titles[0] ?? ''}`, category: `the category "${t.commonscat ?? ''}" (P373)`,
  set: `the set "${set ?? ''}" (schema/commons-places.json)`, plate: 'a plate of an old book',
})[by];

/** Writes the link files: one for each class, sorted by id. A class that has no link any more loses its file. Returns the files that changed. */
export function writeLinks(links: Link[], dir: string): string[] {
  const text = new Map<string, string>();
  for (const l of [...links].sort((a, b) => (a.id < b.id ? -1 : 1))) text.set(`${classOf(l.id)}.jsonl`, `${text.get(`${classOf(l.id)}.jsonl`) ?? ''}${linkLine(l)}\n`);
  const changed: string[] = [];
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.jsonl')) : []) if (!text.has(f)) { rmSync(join(dir, f)); changed.push(f); }
  if (text.size) mkdirSync(dir, { recursive: true });
  for (const [f, lines] of text) {
    const file = join(dir, f);
    if (existsSync(file) && readFileSync(file, 'utf8') === lines) continue;
    writeFileSync(file, lines);
    changed.push(f);
  }
  return changed.sort();
}

/**
 * The fingerprints of the pictures that share their size with another one: only those can be two uploads of one scan. They are kept in git
 * (derived/picture-prints.json), because the pictures are not. A new one is read from the smallest derivative in the work folder.
 */
async function addPrints(pictures: Picture[], smallest: Map<string, string>, trial: boolean): Promise<void> {
  const FILE = join(ROOT, 'derived', 'picture-prints.json');
  const known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string> : {};
  const sizes = new Map<string, number>();
  for (const p of pictures) if (p.size) sizes.set(p.size, (sizes.get(p.size) ?? 0) + 1);
  const prints: Record<string, string> = {};
  const blind: string[] = [];
  for (const p of pictures) {
    if (!p.size || sizes.get(p.size)! < 2) continue;
    const file = smallest.get(p.id);
    const print = known[p.id] ?? (file && existsSync(file) ? printOf(await sharp(file).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer()) : undefined);
    if (print) p.print = prints[p.id] = print; else blind.push(p.id);
  }
  if (blind.length) {
    const what = `${blind.length} pictures share their size with another picture and have no fingerprint (${blind.slice(0, 3).join(', ')} …)`;
    if (!trial) throw new Error(`${what}, and their files are not in ${join(WORK, 'media')}. Set MUSEUM_WORK to the folder that holds them, or run tools/media/derive.ts first.`);
    console.log(`${what}: the trial cannot see whether two of them are one picture`);
  }
  if (trial) return;
  if (Object.keys(prints).length) writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(prints).sort(([x], [y]) => (x < y ? -1 : 1)))).replaceAll('","', '",\n"')}\n`);
  else rmSync(FILE, { force: true });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const trial = args.trial !== null;
  const places = JSON.parse(readFileSync(join(ROOT, 'schema', 'commons-places.json'), 'utf8')) as Places;
  const wrong = placesProblems(places);
  if (wrong.length) throw new Error(`schema/commons-places.json:\n  ${wrong.join('\n  ')}`);
  const sets = places.sets ?? [];

  // 1. The pictures of Commons that have a record, and in a trial those that wait for a look.
  const mayGoUp = readUploadRule({ links: [] });
  const pictures: Picture[] = [];
  // Every file that a list names, also one that is refused: two records may state it.
  const files: Pick<Picture, 'id' | 'titles' | 'sha'>[] = [];
  const out: { img: string; why: string }[] = [];
  const smallest = new Map<string, string>();
  for (const m of records('media', 'commons-')) {
    files.push(pictureOf(m));
    const why = refusalOf(m, mayGoUp);
    if (why) { out.push({ img: m.id, why }); continue; }
    pictures.push(pictureOf(m));
    smallest.set(m.id, join(WORK, 'media', `${m.file!.base}-${Math.min(...m.file!.w)}.${m.file!.fmt}`));
  }
  const seen = new Set([...pictures.map((p) => p.id), ...out.map((o) => o.img)]);
  for (const set of args.trial ?? []) {
    for (const [kind, take] of [
      ['candidates', (c: Candidate) => { files.push({ id: c.id, titles: c.names, sha: c.sha256 }); const p = candidateOf(c); if ('why' in p) out.push({ img: c.id, why: p.why }); else pictures.push(p); }],
      ['refused', (c: { id: string; why: string }) => { out.push({ img: c.id, why: c.why }); }],
    ] as const) {
      const file = join(WORK, 'objects', `commons-${kind}-${set}.json`);
      if (!existsSync(file)) throw new Error(`${file} is not there; run "node tools/ingest/commons-media.ts --list ${set}" first`);
      for (const c of JSON.parse(readFileSync(file, 'utf8')) as Candidate[]) if (!seen.has(c.id)) { seen.add(c.id); (take as (c: Candidate) => void)(c); }
    }
  }
  await addPrints(pictures, smallest, trial);

  // 2. The records. A record that a person gave a picture, or that a set names, counts also without a statement of its own.
  const added = readAdded();
  // The floor of a page is asked without the links that this tool makes: a picture of its own gives no record a page.
  const below = new Map<string, string[]>();
  for (const r of load([]).byId.values()) if (r.below) below.set(r.id, r.below);
  const targets = loadTargets(new Set([...added.map((a) => a.id), ...sets.map(([, id]) => id), ...args.first]), below);
  const known = new Set(targets.map((t) => t.id));
  for (const [set, id] of sets) if (!known.has(id)) throw new Error(`schema/commons-places.json: the set "${set}" names ${id}, which is no record`);
  const lost = args.first.filter((id) => !known.has(id));
  if (lost.length) throw new Error(`--first names no record that may get a picture: ${lost.join(', ')}`);
  const owners = places.owners ?? [];
  const idle = ownerProblems(owners, sharedStatements(targets, files), files);
  if (idle.length) throw new Error(`schema/commons-places.json:\n  ${idle.join('\n  ')}`);
  // The pictures of the other sources that a person gave to a record.
  const byHand = new Set(added.map((a) => a.img).filter((m) => !m.startsWith('media/commons-')));
  const media: Picture[] = [];
  if (byHand.size) for (const m of records('media')) {
    if (!byHand.has(m.id)) continue;
    const why = refusalOf(m, mayGoUp);
    if (why) out.push({ img: m.id, why }); else media.push({ ...pictureOf(m), titles: [], categories: [], sets: [] });
  }

  // 3. The links.
  const review = MediaReview.load();
  const shaOf = new Map([...media, ...pictures].map((p) => [p.id, p.sha]));
  const judged = (person: string, img: string): boolean => review.judged(person, img, shaOf.get(img));
  const result = linkPictures(pictures, targets, readRefused(), readLeads(), [], added, media, { sets, owners, files, judged, stands: ownPictures(), most: args.most, total: args.total, first: new Set(args.first), strict: true });
  report(result, new Map(targets.map((t) => [t.id, t])), new Map([...media, ...pictures].map((p) => [p.id, p])), out, sets, trial);
  const { links } = result;
  if (result.shared.length) {
    const count = (kind: string) => result.shared.filter((s) => s.kind === kind).length;
    console.log(`${count('category')} categories and ${count('file')} files are stated by several records and tie none of them (the list "shared" of the report)`);
  }
  console.log(`${pictures.length} pictures of Commons; ${targets.length} records with an image statement, a category, a set or a Wikidata entity`);
  const n = links.reduce((sum, l) => sum + l.img.length, 0);
  if (trial) { console.log(`${links.length} records would get ${n} picture links (a trial: no link written)`); return; }
  const changed = writeLinks(links, join(ROOT, LINK_DIR));
  console.log(`${links.length} records have ${n} picture links; ${changed.length ? `changed in ${LINK_DIR}/: ${changed.join(', ')}` : `nothing changed in ${LINK_DIR}/`}`);
}

/** The report in the work folder: each record with its pictures, the tie of each, and what was refused and why. */
function report(r: LinkResult, targets: Map<string, { label: string; imp: number; commonscat?: string; living?: boolean }>, pictures: Map<string, Picture>, out: { img: string; why: string }[], sets: [string, string][], trial: boolean): void {
  const refused = new Map<string, { img: string; why: string }[]>();
  for (const { id, img, why } of r.refused) refused.set(id, [...(refused.get(id) ?? []), { img, why }]);
  const links = new Map(r.links.map((l) => [l.id, l]));
  // The picture statement of a person who may be living carries the mark on every record.
  const alive = (img: string): { living?: string[] } => { const ids = r.living.get(img); return ids ? { living: ids } : {}; };
  const rows = [...new Set([...links.keys(), ...refused.keys()])].sort().map((id) => {
    const t = targets.get(id)!, l = links.get(id);
    return {
      id, label: t.label, imp: t.imp, ...(t.living ? { living: true } : {}),
      pictures: (l?.img ?? []).map((img, i) => { const p = pictures.get(img); return { img, title: p?.titles[0] ?? '', tie: tieOf(l!.by[i]!, t, p, sets.find(([s, of]) => of === id && p?.sets?.includes(s))?.[0]), ...alive(img) }; }),
      refused: (refused.get(id) ?? []).map((x) => ({ ...x, ...alive(x.img) })),
    };
  });
  const count = (list: { why: string }[]) => { const n: Record<string, number> = {}; for (const { why } of list) { const k = why.replace(/"[^"]*"/g, '…').replace(/(leaves it out|after a look): .*/, '$1'); n[k] = (n[k] ?? 0) + 1; } return Object.fromEntries(Object.entries(n).sort(([a], [b]) => (a < b ? -1 : 1))); };
  const file = join(WORK, 'pictures', trial ? 'trial.json' : 'links.json');
  mkdirSync(join(WORK, 'pictures'), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ stats: Object.fromEntries(Object.entries(r.stats).sort()), refused: { files: count(out), links: count(r.refused) }, records: rows, files: out, left: r.left, shared: r.shared }, null, 1)}\n`);
  for (const [k, v] of Object.entries(r.stats).sort(([a], [b]) => (a < b ? -1 : 1))) console.log(`  ${v}  ${k}`);
  for (const [k, v] of Object.entries(count(out))) console.log(`  ${v}  file refused: ${k}`);
  console.log(`the pictures of each record, the tie of each and the reason of each refusal: ${file}`);
}

if (import.meta.main) await main();
