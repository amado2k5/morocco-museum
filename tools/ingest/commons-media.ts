// Media records for the harvested pictures of Wikimedia Commons: `data/media/commons-<nn>.jsonl`.
//   node tools/ingest/commons-media.ts                    the sets named in SETS below
//   node tools/ingest/commons-media.ts --list <set> …     writes no record: lists the pictures of these sets that
//                                                         the licence allows, for the contact sheets of a look, and
//                                                         beside them the refused files, each with the reason
// Each record has the licence class, the author credit and the address of the Commons file page. Three things
// decide whether a picture gets a record and which flags it has:
//   1. the licence (`commonsLicence`), and that no AI tool made the picture;
//   2. the place: a picture of a set that names a place elsewhere and none of the country is left out (schema/commons-places.json);
//   3. the look: every picture is looked at before the museum shows it. schema/media-review/commons.json holds
//      what the look found (flags given, flags cleared, pictures dropped) and, under `looked`, the sets that were
//      looked at. The tool stops when a set of SETS has a picture more or less than the list says.
// The records carry no edges: `tools/ingest/pictures.ts` links pictures to monuments, places and people.
// Run `node tools/media/probe.ts commons` first, and `node tools/media/derive.ts` and `node tools/media/pack.ts` after.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findBlocked } from '../safety/blocked.ts';
import { FORMAT } from '../media/lib/format.ts';
import { loadProbe, usablePictures } from '../media/lib/probe.ts';
import { widthsFor } from '../media/lib/widths.ts';
import {
  categoriesOf, commonsFlagWords, commonsMediaRecord, fileTitle, localPd, lookedProblems, plain, saidOf, unusableWhy, usGroundProblems, type FromManifest, type Sidecar, type UsGrounds, clip,
} from './lib/commons-media.ts';
import { placeReader, placesProblems, tiedSets, type Places } from './lib/commons-places.ts';
import { sourceTitle, TITLE_LIMIT, titleOf } from './lib/english-titles.ts';
import { writeShards } from './lib/jsonl.ts';
import { writeImports } from './lib/imports.ts';
import { liveLines, rawFile, type ManifestLine } from './lib/manifest.ts';
import { MediaReview } from './lib/media-review.ts';
import { DATA, ROOT, WORK } from './lib/paths.ts';
import { listedMonuments } from './lib/listed-monuments.ts';
import { fileNames, livingOf, readAdded } from './lib/pictures.ts';
import { loadTargets } from './lib/picture-targets.ts';
import { numberCaptions, plainCaption } from './lib/plain-caption.ts';
import { loadJsonFiles } from './lib/rawcache.ts';
import type { Rec } from './lib/types.ts';

/**
 * The set of the pictures that a person chose one by one (`add` in schema/picture-links.json, `img` in
 * schema/listed-monuments.json). Each may lie in a set that
 * waits: it enters alone, without its set.
 */
export const HAND = 'hand-picked';
// The sets whose pictures are in the museum: folders of `images/commons/` in the harvest. To add a set: list its
// pictures (`--list <name>`), look at every one of them, write a line for each into schema/media-review/commons.json
// with the `looked` entry of the set, move the name from WAITING to SETS, run this tool, then
// `node tools/media/derive.ts --sets <name>` and `node tools/media/pack.ts`, and commit the records and the pack
// index together (the check `licences` asks for every file of every record).
export const SETS: string[] = [HAND, 'phase-b-doors', 'phase-b-portraits'];
/** Sets that hold a picture that was chosen by hand, and whose other pictures nobody has looked at yet. */
export const WAITING: string[] = [
  'stone-age-in-morocco',
  'ait-benhaddou', 'kasbah-of-the-udayas', 'kasbahs-in-morocco', 'medina-of-essaouira', 'medina-of-fes', 'medina-of-marrakech', 'mellahs', 'zawiyas-in-morocco',
  'kasbah-taourirt', 'mausoleum-of-mohammed-v', 'saadian-tombs', 'tafilalt-sijilmasa',
];

/** A JSON file of the repository whose problems stop the tool. */
function readChecked<T>(path: string[], problems: (v: unknown) => string[]): T {
  const file = join(ROOT, ...path);
  const value = JSON.parse(readFileSync(file, 'utf8')) as T;
  const found = problems(value);
  if (found.length) throw new Error(`${path.join('/')}:\n  ${found.join('\n  ')}`);
  return value;
}

function main(): void {
  const args = process.argv.slice(2);
  const listOnly = args.includes('--list');
  const named = args.filter((a) => !a.startsWith('--'));
  if (named.length && !listOnly) throw new Error('Name sets only with --list: without it the tool writes the sets of SETS, all of them');
  if (listOnly && !named.length) throw new Error('--list needs the name of a set');
  const sets = listOnly ? named : SETS;
  const pictures = usablePictures();
  const probed = loadProbe();
  // A picture without its live line in the manifests gets no record (decision D75): the line gives the licence, the sha256 and the day.
  const places = readChecked<Places>(['schema', 'commons-places.json'], placesProblems);
  // The sets that tie their pictures to a record: a picture is kept once, and its record names each such set that holds it.
  const tying = (places.sets ?? []).map(([set]) => set);
  const manifest = liveLines([...new Set([...sets, ...(sets.includes(HAND) ? WAITING : []), ...tying])].map((x) => `images/commons/${x}/`));
  const tied = tiedSets(manifest.keys(), tying);
  const where = sets.every((x) => x === HAND) ? undefined : placeReader(places);
  const review = MediaReview.load();
  const us = new Map(readChecked<UsGrounds>(['schema', 'commons-us-grounds.json'], usGroundProblems).grounds.map((g) => [g.id, g.why]));
  const usMet = new Set<string>();
  const { classes } = readChecked<{ classes: FromManifest['classes'] }>(['schema', 'licences.json'], () => []);
  // A picture that was chosen by hand may lie in a set that waits: it enters alone, as a picture of the set "hand-picked".
  const chosen = new Set([...readAdded().map((e) => e.img), ...listedMonuments().flatMap((m) => m.img ?? [])]);
  const waits = (path: string) => WAITING.some((w) => path.startsWith(`images/commons/${w}/`));
  const recs: Rec[] = [];
  const took: ManifestLine[] = [];
  /** The sidecar of a picture. It has no line of its own: the line of the picture stands for both (`noManifest`). */
  const sidecarOf = (picture: string): string => picture.replace(/\.[^./]+$/, '.json');
  const stats: Record<string, number> = {};
  const bump = (k: string) => { stats[k] = (stats[k] ?? 0) + 1; };
  const flagSamples: Record<string, string[]> = { 'human-remains': [], 'prophet-depiction': [] };
  const perSet: Record<string, number> = {};
  // The pictures of each set that the licence allows: each of them must have been looked at.
  const candidates: Record<string, number> = {};
  const listed: (Record<string, unknown> & { id: string; names: string[]; cats: string[]; sha256?: string })[] = [];
  // A candidate that a person who may be living states is marked: a reader judges it before it is tied.
  const living = listOnly ? loadTargets().filter((t) => t.living) : [];
  const refused: { id: string; set: string; title: string; why: string }[] = [];
  const notOfHome: string[] = [];
  const dropped: string[] = [];
  const cleared: string[] = [];
  const unseen: string[] = [];
  const changed = new Set<string>();
  for (const set of sets) {
    const own = [...manifest].filter(([p]) => p.startsWith(`images/commons/${set}/`) && /\/\d+\.[^./]+$/.test(p));
    if (!own.length && set !== HAND) throw new Error(`There is no Commons set "${set}" in the harvest`);
    // The sidecars of all these files are read, even when the review refuses a picture or
    // another set holds the same file. Record those inputs so a changed file is checked again.
    for (const [, line] of own) took.push(line);
    candidates[set] = 0;
    // The sidecars are read once and kept in a work file: the harvest drive is slow with many small files.
    const loaded = loadJsonFiles<Sidecar>(`commons-${set}`, new Map(own.map(([p, l]) => [sidecarOf(p), l.sha256!])), (raw) => raw as Sidecar);
    for (const f of loaded.unreadable) { bump('the sidecar is not JSON'); refused.push({ id: `media/commons-${f.replace(/\.json$/, '')}`, set, title: '', why: 'the sidecar is not JSON' }); console.log(`  not JSON: ${set}/${f}`); }
    const items = [...loaded.items];
    if (set === HAND) {
      const have = new Set(items.map((x) => x.file));
      for (const img of chosen) {
        const pageid = img.slice('media/commons-'.length);
        const f = `${pageid}.json`;
        const from = img.startsWith('media/commons-') && !have.has(f) ? [...manifest.keys()].find((p) => waits(p) && p.includes(`/${pageid}.`)) : undefined;
        if (from) items.push({ file: f, data: JSON.parse(readFileSync(rawFile(sidecarOf(from)), 'utf8')) as Sidecar });
      }
    }
    for (const { file: f, data: s } of items) {
      if (!/^\d+\.json$/.test(f)) continue;
      const pageid = f.slice(0, -5);
      const p = pictures.get(`commons/${pageid}`);
      const refuse = (why: string) => { refused.push({ id: `media/commons-${pageid}`, set, title: fileTitle(s.title), why }); };
      // A file is kept by the first set that holds it; the probe index says which path that is.
      if (!p) { refuse(unusableWhy(s.title ?? '', probed.has(`commons/${pageid}`))); bump('no usable picture (not a raster file, too small, unreadable, or failed)'); continue; }
      if (!p.path.startsWith(`images/commons/${set}/`) && !(set === HAND && waits(p.path) && chosen.has(`media/commons-${pageid}`))) { refuse(`kept by another set: ${p.path.split('/').at(-2)}`); bump('kept by another set'); continue; }
      const id = `media/commons-${pageid}`;
      const line = manifest.get(p.path);
      if (!line) { refuse('no live line in the harvest manifest'); bump('no line in the harvest manifest'); continue; }
      // The line keeps the name under which the harvest found the file; the file page may have a newer one.
      const side: Sidecar = { ...s, pageid, set, asked: [...(s.asked ?? []), ...(line.title ? [line.title] : [])] };
      const drop = review.dropped(id);
      const made = commonsMediaRecord(side, { base: p.base, w: widthsFor(p.ow!), ow: p.ow!, oh: p.oh!, fmt: FORMAT }, line.timestamp_utc?.slice(0, 10), (flags) => review.apply(id, flags), us.get(id), { line, classes });
      if (us.has(id)) {
        usMet.add(id);
        // An entry that the file does not need would hide a change of its ground on Commons.
        if (!localPd(side)) throw new Error(`schema/commons-us-grounds.json: Commons names no ground of one country for ${id}; take the entry out`);
      }
      if ('why' in made) { refuse(made.why); bump(made.why.replace(/"[^"]*"/g, '…')); continue; }
      // What a person saw in the picture is its alternative text; the text of the file page is cut and in the words of its author.
      const seen = review.lineOf(id, line.sha256)?.shows;
      if (seen) made.rec.desc = seen;
      // The words of the file page stay beside it: the linker asks them whether they name a person.
      const said = saidOf(side);
      if (said) made.rec.x = { ...made.rec.x, said };
      if (line.sha256) made.rec.x = { ...made.rec.x, sha256: line.sha256 };
      const more = (tied.get(pageid) ?? []).filter((x) => x !== set);
      if (more.length) made.rec.x = { ...made.rec.x, sets: more };
      if (findBlocked(JSON.stringify(made.rec)).length) { refuse('the content-safety rule'); bump('left out by the content-safety rule'); continue; }
      candidates[set]++;
      const words = commonsFlagWords(side);
      // A person chose the picture for a record: the place words of its title do not decide whether it belongs here.
      const place: ReturnType<ReturnType<typeof placeReader>> = !where || set === HAND ? { cls: 'home' } : where([fileTitle(s.title), ...categoriesOf(side)]);
      const row = `${made.rec.id} | ${set} | ${made.rec.label}`;
      if (listOnly) {
        const names = [plain(s.title), ...((made.rec.x?.also as string[] | undefined) ?? [])];
        listed.push({
          id: made.rec.id, set, title: fileTitle(s.title), path: p.path, cats: categoriesOf(side), desc: saidOf(side),
          place: place.cls, ...(place.elsewhere ? { elsewhere: place.elsewhere } : {}), words: words.map((w) => w.flag),
          flags: made.rec.flags ?? [], lic: made.rec.lic, author: made.rec.facts?.find((f) => f.k === 'author')?.v, ow: p.ow, oh: p.oh, names,
          sets: [set, ...more], sha256: line.sha256, ...(drop ? { drop } : {}),
        });
        continue;
      }
      if (place.cls === 'elsewhere') {
        bump('not of the country (the title or a category names a place elsewhere, and none of the country)');
        notOfHome.push(`${row} | because of: ${place.elsewhere}`);
        continue;
      }
      if (!drop && !review.lineOf(id, line.sha256)) {
        const other = review.changed(id, line.sha256);
        if (other) changed.add(id);
        bump(other ? 'the file has changed since its review' : 'no line of the review');
        unseen.push(other ? `${row} | the file has changed since its review` : row);
        continue;
      }
      if (drop) { bump('left out after a look'); dropped.push(`${row} | because: ${drop}`); continue; }
      for (const { flag, why } of words) {
        if (made.rec.flags?.includes(flag)) continue;
        bump(`flag ${flag} of the words, cleared after a look`);
        cleared.push(`${row} | ${flag} | the words: ${why}`);
      }
      for (const flag of made.rec.flags ?? []) {
        const word = words.find((w) => w.flag === flag);
        bump(`flag ${flag}`);
        if (!word) bump(`flag ${flag} given after a look`);
        flagSamples[flag]?.push(`${row} | because of: ${word ? word.why : 'a look at the picture'}`);
      }
      recs.push(made.rec);
      took.push(line);
      perSet[set] = (perSet[set] ?? 0) + 1;
      bump('written');
    }
  }
  mkdirSync(join(WORK, 'objects'), { recursive: true });
  if (listOnly) {
    // The mark is read when every file is known: another upload of the same bytes is the same picture.
    const names = fileNames(listed.map((l) => ({ id: l.id, titles: l.names, sha: l.sha256 })));
    for (const l of listed) { const alive = livingOf({ titles: l.names, categories: l.cats, sha: l.sha256 }, living, names); if (alive.length) l.living = alive; }
    const file = join(WORK, 'objects', `commons-candidates-${named.join('+')}.json`);
    writeFileSync(file, JSON.stringify(listed, null, 1) + '\n');
    writeFileSync(join(WORK, 'objects', `commons-refused-${named.join('+')}.json`), JSON.stringify(refused, null, 1) + '\n');
    console.log(`commons: ${listed.length} pictures of ${named.join(', ')} listed in ${file}; no record written`);
    return;
  }
  if (unseen.length) console.log(`commons: pictures without a line in schema/media-review/, no record:\n  ${unseen.join('\n  ')}`);
  // No set enters the museum with a picture that nobody looked at.
  const problems = lookedProblems(review.lookedSets(), candidates);
  // An entry that met no picture is a misspelt id, or the picture leaves by a rule and needs no entry.
  const written = new Set(recs.map((r) => r.id));
  for (const e of review.entries) {
    if (!e.id.startsWith('media/commons-')) continue;
    if (e.list !== 'drop' && !written.has(e.id) && !changed.has(e.id)) problems.push(`${e.list} ${e.id}: the picture has no record; take the entry out, or make it a drop`);
  }
  for (const e of review.unused('commons')) if (e.list === 'drop') problems.push(`drop ${e.id}: no set of SETS has this picture`);
  for (const id of us.keys()) if (!usMet.has(id)) problems.push(`schema/commons-us-grounds.json: ${id}: no set of SETS has this picture`);
  if (problems.length) throw new Error(`schema/media-review/commons.json:\n  ${problems.join('\n  ')}\nNo record was written.`);
  plainCaptions(recs);
  if (recs.length) writeShards('media', 'commons', recs);
  else for (const f of existsSync(join(DATA, 'media')) ? readdirSync(join(DATA, 'media')) : []) if (/^commons-\d\d\.jsonl$/.test(f)) rmSync(join(DATA, 'media', f));
  writeImports('commons-media', took);
  writeFileSync(join(WORK, 'objects', 'commons-stats.json'), JSON.stringify({ sets, perSet, candidates, stats, flagSamples, cleared, dropped, notOfHome }, null, 1) + '\n');
  console.log(`commons: sets ${sets.join(', ') || '(none)'}; ${JSON.stringify(stats)}`);
}

/** Gives each picture without a caption written by hand a plain one (tools/ingest/lib/plain-caption.ts). */
function plainCaptions(recs: Rec[]): void {
  const made = new Set<string>();
  const was = new Map<string, string>();
  for (const r of recs) {
    if (titleOf(r.id)) continue;
    const title = sourceTitle(r);
    const next = clip(plainCaption(title, r.desc), TITLE_LIMIT);
    if (next === clip(title, TITLE_LIMIT)) continue;
    was.set(r.id, r.label);
    r.label = next;
    made.add(r.id);
  }
  numberCaptions(recs, made);
  for (const r of recs) if (made.has(r.id) && r.desc === was.get(r.id)) r.desc = r.label;
  console.log(`commons: ${made.size} captions made plain`);
}

if (import.meta.main) main();
