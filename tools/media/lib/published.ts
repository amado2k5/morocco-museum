// Which files a media record publishes. Pure functions: no file access.
import type { Rec } from '../../ingest/lib/types.ts';
import { keysOf } from './widths.ts';

/** True for a picture that must never be made, packed or shown. */
export function isHidden(rec: Pick<Rec, 'flags'>): boolean {
  return Boolean(rec.flags?.includes('prophet-depiction'));
}

/** The flags of a record of which no preview card shows a picture. */
const CAUTION: readonly string[] = ['prophet-depiction', 'no-depiction', 'human-remains', 'contested', 'care', 'western-sahara', 'spanish-city'];
/**
 * True for a record or a picture that no preview card shows, because in a chat no notice stands before it: a person who is never
 * shown, human remains, a contested subject, painful history, and a place whose page carries a standing note (docs/editorial/frames.md).
 */
export const underCaution = (rec: Pick<Rec, 'flags'>): boolean => Boolean(rec.flags?.some((f) => CAUTION.includes(f)));

/** The base of a media record's picture: from its file, or, for a hidden picture, from `x.base`. */
export function baseOf(rec: Pick<Rec, 'file' | 'x'>): string | undefined {
  const x = (rec.x as { base?: unknown } | undefined)?.base;
  return rec.file?.base ?? (typeof x === 'string' ? x : undefined);
}

/** The kinds of media record that open, turn or play, and the one type of file that each may have. */
export const PLAY_TYPES: Readonly<Record<string, string>> = { model: '.glb', film: '.mp4', sound: '.m4a' };

/**
 * The name of a record's original in the probe index. Most pictures are published under the name that the harvest
 * gives them. A plate is published under the number of its library, and `x.original` names the harvested file.
 */
export function originalOf(rec: Pick<Rec, 'file' | 'x'>): string | undefined {
  const x = (rec.x as { original?: unknown } | undefined)?.original;
  return typeof x === 'string' ? x : rec.file?.base;
}

/**
 * The key of the preview card of a picture (`share/met/546454.jpg`, tools/media/share.ts), or nothing: a hidden
 * picture has none, and human remains are never sent into a chat where nobody chose to see them.
 */
export function shareKey(rec: Pick<Rec, 'file' | 'flags'>): string | undefined {
  return rec.file?.base && !underCaution(rec) ? `share/${rec.file.base}.jpg` : undefined;
}

/**
 * The key of the card that the card tool may make now: nothing for a picture that gets none, and `no line` for a
 * picture that no person has looked at (no line `ok` in schema/media-review/, decision D71).
 */
export function cardOf(rec: Pick<Rec, 'id' | 'file' | 'flags' | 'x'>, review: { lineOf(id: string, sha256?: unknown): { say: string } | undefined }): string | 'no line' | undefined {
  const key = shareKey(rec);
  return key && review.lineOf(rec.id, rec.x?.sha256)?.say !== 'ok' ? 'no line' : key;
}

/**
 * The keys of the files that a media record publishes: one for each width of its picture, the veil for human
 * remains, the preview card, and the model, film or sound itself. A hidden picture publishes nothing.
 */
export function publishedKeys(rec: Pick<Rec, 'file' | 'play' | 'flags'>): string[] {
  if (isHidden(rec)) return [];
  const keys = rec.file
    ? keysOf({ base: rec.file.base, w: rec.file.w ?? [], fmt: rec.file.fmt }, Boolean(rec.flags?.includes('human-remains')))
    : [];
  const card = shareKey(rec);
  if (card) keys.push(card);
  if (rec.play) keys.push(rec.play.key);
  return keys;
}

/** The keys that may enter a pack: none of a picture that no person has looked at, or that the review hides. */
export function packKeys(rec: Pick<Rec, 'id' | 'file' | 'play' | 'flags' | 'x'>, review: { lineOf(id: string, sha256?: unknown): { say: string } | undefined }): string[] {
  const say = review.lineOf(rec.id, rec.x?.sha256)?.say;
  return say === 'ok' || say === 'veil' ? publishedKeys(rec) : [];
}

/** A card stands only while the picture that it was made from is the same: `from` is the hash then, `now` the hash today. */
export const cardStands = (exists: boolean, from: string | undefined, now: string | undefined): boolean => exists && from !== undefined && from === now;

/** True when a key of the index belongs to the picture with this base: `met/5-960.avif` belongs to `met/5`. */
export function keyOfBase(key: string, base: string): boolean {
  return key === `share/${base}.jpg` || key.startsWith(base + '-') && /^(?:\d+|veil)\.[a-z0-9]+$/.test(key.slice(base.length + 1));
}

/**
 * The id of the picture that a key belongs to, from its name alone: `met/546454-960.avif` gives `media/met-546454`. A picture
 * that the review hides has no record, and its files are found by this name.
 */
export const mediaIdOfKey = (key: string): string => `media/${baseOfKey(key).replaceAll('/', '-')}`;

/** The base of a key: `met/546454-960.avif` and `share/met/546454.jpg` give `met/546454`. */
export function baseOfKey(key: string): string {
  if (key.startsWith('share/')) return key.slice('share/'.length).replace(/\.jpg$/, '');
  return key.replace(/-(?:\d+|veil)\.[a-z0-9]+$/, '');
}
