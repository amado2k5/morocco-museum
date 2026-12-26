// The picture review list: `schema/media-review/<source>.json`.
//
// The two handling flags are first decided from the words of a source (`flags.ts`). Words cannot see a picture:
// a print lettered "Exod. XII 30" shows Moses and no title says so, and a title with "Mohammed Ali" is a page of
// calligraphy. So every picture is also looked at, and what the looking decides is kept in these files:
//
//   looked   which pictures were looked at, how and when
//   flag     a flag that the words did not give
//   clear    a flag that the words gave wrongly
//   drop     a record that the museum leaves out
//   pictures one line for each picture: what it shows (`shows`) and what follows (`say`): `ok`, `veil` (human remains:
//            it stands behind the notice) or `hide` (it gets no media record), the last two with the reason (`why`).
//            `sha256` is the fingerprint of the file that was looked at, written by tools/media/review-prints.ts. The line of a file
//            that has other bytes today is no line, until a person has looked again; a line `hide` hides it all the same.
//            `living`: the picture is of a person who may be living, and a reader judged that the museum may show it on the page of that
//            person: `id` (the person), `by` (who judged), `at` (the day), `says` (what the picture is of, and why it may be shown). Without it
//            no picture is tied to a person without a death date whose birth is after 1900 or unknown.
//            No preview card is made of a picture that has no line `ok` (decision D71).
//   waits    the pictures that wait for a person who reads Arabic (`id`, `since`). Such a picture has the line `hide`, and
//            no other line is accepted until the row says who read the writing, when, and what it is (`read`: `by`,
//            `at`, `says`). The row stays after that. Every tool that packs or uploads reads this list, so it stops too.
//
// An entry names a picture (`media/…`) or an object (`object/…`). An entry for an object holds for the object
// and for every picture of it; an entry for a picture holds for that picture alone and is read after the
// entries of its object. The files are kept by hand, so `MediaReview` refuses a file that does not have exactly
// this shape. Every tool that writes object or media records applies the list after its word rules.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

export const REVIEW_DIR = join(ROOT, 'schema', 'media-review');

/** The flags that the list may give or take away. */
export const REVIEW_FLAGS = ['human-remains', 'prophet-depiction'];

export type Looked = { set: string; pictures: number; how: string; at: string };
export type FlagEntry = { id: string; flag: string; why: string };
export type DropEntry = { id: string; why: string };
export type PictureLine = { id: string; shows: string; say: 'ok' | 'veil' | 'hide'; why?: string; sha256?: string; living?: { id: string; by: string; at: string; says: string } };
export type WaitEntry = { id: string; since: string; read?: { by: string; at: string; says: string } };
export type ReviewFile = { about: string; looked: Looked[]; flag: FlagEntry[]; clear: FlagEntry[]; drop: DropEntry[]; pictures?: PictureLine[]; waits?: WaitEntry[] };
export type ReviewEntry = { file: string; list: 'flag' | 'clear' | 'drop'; id: string; flag?: string; why: string };

// The id of a picture begins with its source; the id of an object may be one word ("object/burnus").
const ID = /^(?:media\/[a-z0-9]+(?:-[a-z0-9]+)+|object\/[a-z0-9]+(?:-[a-z0-9]+)*)$/;
/** The beginning of the reason of a picture that waits for a reader. */
const FOR_A_READER = 'for a reader of Arabic';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && v === v.trim();
const keysAre = (o: object, keys: string[]) => Object.keys(o).sort().join(',') === [...keys].sort().join(',');

/** What is wrong with the shape of one file of the list. An empty answer means that the file may be used. */
export function reviewShapeProblems(file: string, data: unknown): string[] {
  const out: string[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [`${file}: is not an object`];
  const d = data as Record<string, unknown>;
  if (!keysAre(d, ['about', 'looked', 'flag', 'clear', 'drop', ...(d.pictures === undefined ? [] : ['pictures']), ...(d.waits === undefined ? [] : ['waits'])])) out.push(`${file}: the keys must be about, looked, flag, clear and drop, and pictures where each picture has a line`);
  if (!isText(d.about)) out.push(`${file}: "about" must say in words what the file is`);
  for (const k of ['looked', 'flag', 'clear', 'drop', ...(d.pictures === undefined ? [] : ['pictures']), ...(d.waits === undefined ? [] : ['waits'])]) if (!Array.isArray(d[k])) out.push(`${file}: "${k}" must be a list`);
  if (out.length) return out;
  (d.looked as unknown[]).forEach((e, i) => {
    const at = `${file}: looked[${i}]`;
    if (!e || typeof e !== 'object' || !keysAre(e, ['set', 'pictures', 'how', 'at'])) return void out.push(`${at}: the keys must be set, pictures, how and at`);
    const l = e as Looked;
    if (!isText(l.set) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(l.set)) out.push(`${at}: "set" must name a set of pictures`);
    if (!Number.isInteger(l.pictures) || l.pictures < 0) out.push(`${at}: "pictures" must be a whole number`);
    if (!isText(l.how)) out.push(`${at}: "how" must say how the pictures were looked at`);
    if (!isText(l.at) || !/^\d{4}-\d{2}-\d{2}$/.test(l.at)) out.push(`${at}: "at" must be a day, as 2026-12-24`);
  });
  for (const k of ['flag', 'clear'] as const) {
    (d[k] as unknown[]).forEach((e, i) => {
      const at = `${file}: ${k}[${i}]`;
      if (!e || typeof e !== 'object' || !keysAre(e, ['id', 'flag', 'why'])) return void out.push(`${at}: the keys must be id, flag and why`);
      const f = e as FlagEntry;
      if (!isText(f.id) || !ID.test(f.id)) out.push(`${at}: "${String(f.id)}" is not the id of a picture or of an object`);
      if (!REVIEW_FLAGS.includes(f.flag)) out.push(`${at}: the flag must be one of ${REVIEW_FLAGS.join(', ')}`);
      if (!isText(f.why)) out.push(`${at}: "why" must give the reason`);
    });
  }
  (d.drop as unknown[]).forEach((e, i) => {
    const at = `${file}: drop[${i}]`;
    if (!e || typeof e !== 'object' || !keysAre(e, ['id', 'why'])) return void out.push(`${at}: the keys must be id and why`);
    const f = e as DropEntry;
    if (!isText(f.id) || !ID.test(f.id)) out.push(`${at}: "${String(f.id)}" is not the id of a picture or of an object`);
    if (!isText(f.why)) out.push(`${at}: "why" must give the reason`);
  });
  ((d.pictures ?? []) as unknown[]).forEach((e, i) => {
    const at = `${file}: pictures[${i}]`;
    const l = e as PictureLine;
    if (!e || typeof e !== 'object' || !keysAre(e, ['id', 'shows', 'say', ...(l.say === 'ok' ? [] : ['why']), ...(l.sha256 === undefined ? [] : ['sha256']), ...(l.living === undefined ? [] : ['living'])])) return void out.push(`${at}: the keys must be id, shows and say, why where say is not "ok", sha256, and living where a reader judged a picture of a person who may be living`);
    if (l.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(String(l.sha256))) out.push(`${at}: "sha256" is not a fingerprint; tools/media/review-prints.ts writes it`);
    if (!isText(l.id) || !ID.test(l.id) || !l.id.startsWith('media/')) out.push(`${at}: "${String(l.id)}" is not the id of a picture`);
    if (!isText(l.shows)) out.push(`${at}: "shows" must say what the picture shows`);
    if (!['ok', 'veil', 'hide'].includes(l.say)) out.push(`${at}: "say" must be ok, veil or hide`);
    if (l.say !== 'ok' && !isText(l.why)) out.push(`${at}: "why" must give the reason`);
    if (l.living === undefined) return;
    const j = l.living;
    if (!j || typeof j !== 'object' || !keysAre(j, ['id', 'by', 'at', 'says']) || !/^person\/[a-z0-9-]+$/.test(String(j.id)) || !isText(j.by) || !isText(j.at) || !DAY.test(j.at) || !isText(j.says)) out.push(`${at}: "living" must be the person (id), who judged the picture (by), the day (at), and what it is and why it may be shown (says)`);
    if (l.say === 'hide') out.push(`${at}: a hidden picture is given to nobody; take "living" out`);
  });
  ((d.waits ?? []) as unknown[]).forEach((e, i) => {
    const at = `${file}: waits[${i}]`;
    const w = e as WaitEntry;
    if (!e || typeof e !== 'object' || !keysAre(e, ['id', 'since', ...(w.read === undefined ? [] : ['read'])])) return void out.push(`${at}: the keys must be id and since, and read when a reader has read it`);
    if (!isText(w.id) || !ID.test(w.id) || !w.id.startsWith('media/')) out.push(`${at}: "${String(w.id)}" is not the id of a picture`);
    if (!isText(w.since) || !DAY.test(w.since)) out.push(`${at}: "since" must be a day, as 2026-12-26`);
    if (w.read === undefined) return;
    if (!w.read || typeof w.read !== 'object' || !keysAre(w.read, ['by', 'at', 'says'])) return void out.push(`${at}: the keys of "read" must be by, at and says`);
    if (!isText(w.read.by) || /\b(?:claude|gpt|gemini|ai|model|agent)\b/i.test(w.read.by)) out.push(`${at}: "by" names a person who reads Arabic`);
    if (!isText(w.read.at) || !DAY.test(w.read.at)) out.push(`${at}: "at" must be a day, as 2026-12-26`);
    if (!isText(w.read.says)) out.push(`${at}: "says" must tell what the writing is`);
  });
  return out;
}

/** The source of an id: `media/wellcome-geu4yk68` and `object/wellcome-jczwbfry` are of "wellcome". */
export function sourceOfId(id: string): string {
  return id.slice(id.indexOf('/') + 1).split('-')[0];
}

/**
 * The set of a media record, as `looked` names it: the set of the harvest for a picture of Wikimedia Commons
 * (`x.set`), `film` for the still of a film, and the source for a picture of a museum.
 */
export function setOfMedia(rec: { id: string; kind?: string; x?: Record<string, unknown> }): string {
  if (rec.kind === 'film') return 'film';
  const set = rec.x?.set;
  return typeof set === 'string' && set ? set : sourceOfId(rec.id);
}

export class MediaReview {
  readonly looked: (Looked & { file: string })[] = [];
  readonly entries: ReviewEntry[] = [];
  private flagged = new Map<string, Set<string>>();
  private cleared = new Map<string, Set<string>>();
  private drops = new Map<string, string>();
  private used = new Set<string>();
  private lines = new Map<string, PictureLine>();
  /** The sets whose file has a line for each picture. */
  readonly linedSets = new Set<string>();

  /** The list from the parsed files, by file name. Throws when a file has the wrong shape or two entries disagree. */
  constructor(files: Record<string, unknown>) {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const file of Object.keys(files).sort()) {
      const shape = reviewShapeProblems(file, files[file]);
      if (shape.length) { problems.push(...shape); continue; }
      const d = files[file] as ReviewFile;
      for (const l of d.looked) this.looked.push({ ...l, file });
      const once = (key: string, what: string) => {
        if (seen.has(key)) problems.push(`${file}: ${what} is in the list twice`);
        seen.add(key);
      };
      for (const e of d.flag) {
        once(`${e.id} ${e.flag}`, `${e.id} with ${e.flag}`);
        this.flagged.set(e.id, (this.flagged.get(e.id) ?? new Set()).add(e.flag));
        this.entries.push({ file, list: 'flag', ...e });
      }
      for (const e of d.clear) {
        once(`${e.id} ${e.flag}`, `${e.id} with ${e.flag}`);
        this.cleared.set(e.id, (this.cleared.get(e.id) ?? new Set()).add(e.flag));
        this.entries.push({ file, list: 'clear', ...e });
      }
      if (d.pictures) for (const l of d.looked) this.linedSets.add(l.set);
      for (const l of d.pictures ?? []) {
        once(`${l.id} line`, `the line of ${l.id}`);
        this.lines.set(l.id, l);
      }
      // A line `veil` is the flag of human remains, and a line `hide` leaves the picture out.
      const veiled = (d.pictures ?? []).filter((l) => l.say === 'veil').map((l) => ({ id: l.id, flag: 'human-remains', why: l.why! }));
      for (const e of veiled) {
        once(`${e.id} ${e.flag}`, `${e.id} with ${e.flag}`);
        this.flagged.set(e.id, (this.flagged.get(e.id) ?? new Set()).add(e.flag));
        this.entries.push({ file, list: 'flag', ...e });
      }
      for (const e of [...d.drop, ...(d.pictures ?? []).filter((l) => l.say === 'hide').map((l) => ({ id: l.id, why: l.why! }))]) {
        once(`${e.id} drop`, `the drop of ${e.id}`);
        this.drops.set(e.id, e.why);
        this.entries.push({ file, list: 'drop', ...e });
      }
    }
    const waits = Object.values(files).flatMap((d) => (d as ReviewFile | undefined)?.waits ?? []);
    if (!problems.length) {
      for (const w of waits) {
        if (seen.has(`${w.id} waits`)) problems.push(`${w.id}: is twice under "waits"`);
        seen.add(`${w.id} waits`);
        if (!w.read && this.lines.get(w.id)?.say !== 'hide') problems.push(`${w.id}: waits for a reader of Arabic, so its line says "hide" until a reader has read it (\`read\` under "waits")`);
      }
      for (const l of this.lines.values()) if (l.why?.startsWith(FOR_A_READER) && !waits.some((w) => w.id === l.id)) problems.push(`${l.id}: its reason says that it waits for a reader of Arabic; it needs a row under "waits"`);
    }
    for (const id of this.drops.keys()) {
      if (this.flagged.has(id) || this.cleared.has(id)) problems.push(`${id}: is dropped and has a flag entry; a dropped record needs no flag`);
    }
    if (problems.length) throw new Error(`The picture review list is not usable:\n  ${problems.join('\n  ')}`);
  }

  /** Every `*.json` file of the folder. A folder that does not exist gives an empty list. */
  static load(dir = REVIEW_DIR): MediaReview {
    const files: Record<string, unknown> = {};
    for (const f of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json') && !n.startsWith('.')).sort() : []) {
      try { files[f] = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) {
        throw new Error(`The picture review list is not usable:\n  ${f}: is not JSON (${(e as Error).message})`);
      }
    }
    return new MediaReview(files);
  }

  /**
   * The line of a picture: what a person saw in it, and what follows. `sha256`: the fingerprint of the file today; when the line was
   * written for other bytes, there is no line. A line `hide` stands: a new file is not shown before somebody has seen it either.
   */
  lineOf(id: string, sha256?: unknown): PictureLine | undefined {
    return this.changed(id, sha256) ? undefined : this.lines.get(id);
  }

  /** True when the file of a picture has other bytes than the one that a person looked at. */
  changed(id: string, sha256: unknown): boolean {
    const l = this.lines.get(id);
    return l?.sha256 !== undefined && l.say !== 'hide' && typeof sha256 === 'string' && sha256 !== l.sha256;
  }

  /** True when a reader judged that this picture may stand on the page of this person, who may be living. */
  judged(person: string, id: string, sha256?: unknown): boolean {
    return this.lineOf(id, sha256)?.living?.id === person;
  }

  /** The ids of the pictures that have a line. */
  lined(): string[] {
    return [...this.lines.keys()];
  }

  /** The reason why the list leaves this record out, or undefined. */
  dropped(id: string): string | undefined {
    const why = this.drops.get(id);
    if (why !== undefined) this.used.add(id);
    return why;
  }

  /** The flags of one record after its own entries: the cleared ones taken away, the listed ones added. */
  apply(id: string, flags: string[]): string[] {
    const add = this.flagged.get(id);
    const take = this.cleared.get(id);
    if (!add && !take) return flags;
    this.used.add(id);
    const out = new Set(flags.filter((f) => !take?.has(f)));
    for (const f of add ?? []) out.add(f);
    return [...out].sort();
  }

  /**
   * The flags of an object and of each of its pictures. `words` are the flags that the word rules gave to the
   * object; `pictures` are the ids of its pictures that could be shown.
   *
   * The object's own entries come first and hold for every picture; the entries of a picture follow. Then the
   * object takes after its pictures: an object that has pictures and none that may be shown carries
   * `prophet-depiction` itself, so its page gives the notice and the link to the holder; an object with a picture
   * that may be shown does not carry it. `human-remains` on a picture is also on its object.
   */
  flagsOf(objectId: string, words: string[], pictures: string[]): { object: string[]; media: Map<string, string[]> } {
    const own = this.apply(objectId, [...words].sort());
    const media = new Map(pictures.map((m) => [m, this.apply(m, own)]));
    const object = new Set(own);
    if (pictures.length) {
      if (pictures.every((m) => media.get(m)!.includes('prophet-depiction'))) object.add('prophet-depiction');
      else object.delete('prophet-depiction');
      if (pictures.some((m) => media.get(m)!.includes('human-remains'))) object.add('human-remains');
    }
    return { object: [...object].sort(), media };
  }

  /**
   * The entries for records of one source that no call has met since the list was loaded. An object whose id does not
   * name its source belongs to the source whose file names it (`met.json`).
   */
  unused(source: string): ReviewEntry[] {
    return this.entries.filter((e) => (sourceOfId(e.id) === source || (e.id.startsWith('object/') && e.file === `${source}.json`)) && !this.used.has(e.id));
  }

  /** The sets that the list names under `looked`, with the number of pictures looked at in each. */
  lookedSets(): Map<string, number> {
    const out = new Map<string, number>();
    for (const l of this.looked) out.set(l.set, (out.get(l.set) ?? 0) + l.pictures);
    return out;
  }
}
