// Which files of the media index may leave the museum. Pure: the caller reads the files (tools/deploy/lib/uploadable.ts).
import type { MediaReview } from '../../ingest/lib/media-review.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { baseOf, baseOfKey, mediaIdOfKey, packKeys, publishedKeys } from './published.ts';

type One = Pick<Rec, 'id' | 'flags'> & Partial<Pick<Rec, 'img' | 'rel' | 'file' | 'play' | 'x' | 'lic' | 'src'>>;

/** The flags of a record of which no picture is shown. A picture of it is withheld, also when the picture carries no flag. */
const NEVER_SHOWN = ['prophet-depiction', 'no-depiction'];
const NO_CARD = 'a picture of human remains has no preview card';

/**
 * The pictures that are never shown, each with the reason: by a flag of their own, or because they show a record of which no
 * picture is shown. `img` of a record holds the picture links too, where the caller has added them.
 */
export function hiddenPictures(records: Iterable<One>): Map<string, { why: string; rec: One }> {
  const all = [...records];
  const withheld = new Map<string, string>();
  const owner = new Map<string, string>();
  for (const r of all) {
    const flag = r.id.startsWith('media/') ? undefined : NEVER_SHOWN.find((f) => r.flags?.includes(f));
    if (!flag) continue;
    withheld.set(r.id, flag);
    for (const m of r.img ?? []) owner.set(m, r.id);
  }
  const out = new Map<string, { why: string; rec: One }>();
  for (const m of all) {
    if (!m.id.startsWith('media/')) continue;
    const of = owner.get(m.id) ?? (m.rel ?? []).find((e) => e[0] === 'depicts' && withheld.has(e[1]))?.[1];
    if (m.flags?.includes('prophet-depiction')) out.set(m.id, { why: `${m.id}: it carries the flag prophet-depiction`, rec: m });
    else if (of) out.set(m.id, { why: `${m.id}: it is a picture of ${of}, which carries the flag ${withheld.get(of)}`, rec: m });
  }
  return out;
}

/**
 * A record as the open data give it: nothing for a hidden picture, and any other record without the values that name one (its
 * id, the base and the address of its files, its file name at Wikimedia Commons). A record that names none comes back as it is.
 */
export function openRecords(records: Iterable<One>): <T extends { id: string }>(rec: T) => T | undefined {
  const hidden = hiddenPictures(records);
  const flat = (s: string): string => { let t = s; try { t = decodeURIComponent(s); } catch { /* It stays as it is written. */ } return t.replaceAll('_', ' ').toLowerCase(); };
  const names = [...hidden.values()].flatMap(({ rec }) => [rec.id, baseOf(rec), rec.play?.key, ...(rec.src ?? []).map((s) => s.loc).filter((l) => l?.startsWith('File:')).map((l) => l!.slice(5))])
    .filter((n) => n !== undefined).map((n) => flat(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // "test/hidden-400.avif" is a file of "test/hidden", and "test/hidden-valley" is another picture.
  const one = names.length ? new RegExp(`(?<![\\p{L}\\p{N}-])(?:${names.join('|')})(?![\\p{L}\\p{N}]|-(?!\\d+\\.|veil\\b))`, 'u') : undefined;
  const named = (v: unknown): boolean => typeof v === 'string' && Boolean(one?.test(flat(v)));
  const clean = (v: unknown, key = ''): unknown => {
    if (typeof v === 'string') return named(v) ? undefined : v;
    if (Array.isArray(v)) {
      // An edge and a fact are one statement each and go as a whole. A source keeps its place: other fields count the sources.
      if (key === 'rel') return v.filter((e) => !(Array.isArray(e) && named(e[1])));
      if (key === 'facts') return v.filter((f) => !Object.values(f as object).some(named));
      if (key === 'src') return v.map((s) => clean(s));
      const left = v.map((x) => clean(x)).filter((x) => x !== undefined);
      return left.length || !v.length ? left : undefined;
    }
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' || k === 'label' ? x : clean(x, k)]).filter(([, x]) => x !== undefined));
    return v;
  };
  return (rec) => {
    if (hidden.has(rec.id)) return undefined;
    if (!one) return rec;
    const open = clean(rec) as typeof rec;
    return JSON.stringify(open) === JSON.stringify(rec) ? rec : open;
  };
}

/**
 * The one list of what is hidden. Returns a function that gives the reason why a file of the media (a picture of any width, its veil,
 * its card, a film) is a file of a hidden picture, or nothing. A picture is hidden by its flag, by a record of which no picture is
 * shown, or by the list of looks, which speaks for a picture without a record too. Three tools read this and nothing else: the upload
 * (`uploadRule`), the files in the work folder (tools/media/hidden-files.ts) and the files in the bucket (tools/deploy/hidden-media.mjs).
 * A file that is not hidden may still be kept from the bucket, by its licence for example.
 */
export function hiddenRule(records: Iterable<One>, review: MediaReview): (key: string) => string | undefined {
  const all = [...records];
  const hidden = hiddenPictures(all);
  const bases = new Map<string, { id: string; why: string | undefined; remains: boolean }>();
  const played = new Map<string, string | undefined>();
  /** What the list of looks says of a picture, with or without a record. */
  const byReview = (id: string): string | undefined => review.dropped(id) !== undefined ? `${id}: the list of looks leaves it out`
    : review.apply(id, []).includes('prophet-depiction') ? `${id}: the list of looks gives it the flag prophet-depiction` : undefined;
  for (const m of all) {
    if (!m.id.startsWith('media/')) continue;
    const gone = (m.rel ?? []).find((e) => e[0] === 'depicts' && review.dropped(e[1]) !== undefined)?.[1];
    const why = hidden.get(m.id)?.why ?? byReview(m.id) ?? (gone ? `${m.id}: the list of looks leaves out ${gone}, which it shows` : undefined);
    const base = baseOf(m);
    // Two records can name one file: the one that hides it wins.
    if (base && !bases.get(base)?.why) bases.set(base, { id: m.id, why, remains: Boolean(m.flags?.includes('human-remains')) });
    if (m.play) played.set(m.play.key, played.get(m.play.key) ?? why);
  }
  return (key) => {
    if (played.has(key)) return played.get(key);
    const m = bases.get(baseOfKey(key));
    const id = m?.id ?? mediaIdOfKey(key);
    const why = m ? m.why : byReview(id);
    return why ?? (key.startsWith('share/') && (m ? m.remains : review.apply(id, []).includes('human-remains')) ? `${id}: ${NO_CARD}` : undefined);
  };
}

/**
 * Returns a function that gives the reason why a key of the media index may not be uploaded, or nothing. A file goes to
 * the bucket only when a media record publishes it, the licence class of that record may be copied, no flag of the picture
 * or of a record that it stands with withholds it, and a person looked at it and let it through (schema/media-review/).
 * `img` of a record holds the picture links too, where the caller has added them.
 */
export function uploadRule(
  records: Iterable<One>, licences: Record<string, { copy?: boolean }>, review: MediaReview,
): (key: string) => string | undefined {
  const all = [...records];
  const media = all.filter((r) => r.id.startsWith('media/'));
  const hidden = hiddenRule(all, review);

  const no = (m: One): string | undefined => {
    if (!licences[m.lic ?? '']?.copy) return `${m.id}: the licence class "${m.lic ?? ''}" does not allow copying`;
    const lost = review.apply(m.id, m.flags ?? []).find((f) => !m.flags?.includes(f));
    if (lost) return `${m.id}: the list of looks gives it the flag ${lost} and the record does not carry it`;
    // The packer has the same rule (decision D71): without a line `ok` or `veil` nothing is published.
    if (publishedKeys(m).length && !packKeys(m, review).length) return review.changed(m.id, m.x?.sha256) ? `${m.id}: its file has changed since a person looked at it` : `${m.id}: no person has looked at it (no line in schema/media-review/)`;
    return undefined;
  };

  const why = new Map<string, string | undefined>();
  const bases = new Map<string, { id: string; no: string | undefined }>();
  // Two records can name one file: the one that withholds it wins.
  for (const m of media) {
    const reason = no(m);
    const base = baseOf(m);
    if (base && !bases.get(base)?.no) bases.set(base, { id: m.id, no: reason });
    for (const k of publishedKeys(m)) why.set(k, why.get(k) ?? reason);
  }
  return (key) => {
    const never = hidden(key);
    if (never) return never;
    const m = bases.get(baseOfKey(key));
    if (m?.no) return m.no;
    if (why.has(key)) return why.get(key);
    return m ? `${m.id} publishes no file of this name` : 'no media record names it';
  };
}
