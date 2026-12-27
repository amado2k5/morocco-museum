// The shape of a record. See docs/engineering/04-architecture.md, section 4a.

/** `ka` is a date of deep time, known in thousands of years before today: the year stands for it, the page prints "about 300,000 years ago". */
export type Precision = 'day' | 'month' | 'year' | 'circa' | 'decade' | 'century' | 'millennium' | 'ka';

/** A date. `y` is the year: negative is BCE as historians count it (-30 is 30 BCE). There is no year 0. `s` is an index into the record's `src`, where the date has another source than the record. */
export type DateV = { y: number; m?: number; d?: number; p?: Precision; cal?: string; note?: string; s?: number };

/**
 * One form of a name. `lang` is a BCP 47 tag (ar, ary, zgh, shi, tzm, rif, ber-Latn, he, fr, es, pt, la, grc, xpu);
 * `s` is an index into the record's `src`. `tr` is the form in Latin letters where a source gives one, and `by` says
 * who used the name ("French maps of the protectorate"). An older name of a place (`type: "old"`) names the older
 * books that have it (`w`); `inf` marks one that the author of the source inferred.
 */
export type Name = { t: string; lang: string; type?: string; tr?: string; by?: string; w?: string[]; inf?: boolean; s?: number };

/** An edge: predicate, target id, qualifiers. */
export type Rel = [string, string, Record<string, unknown>?];

/** One stop of a route: a record (`id`) or a named point (`t`, with `geo` as [latitude, longitude]); `s` is an index into the record's `src`. */
export type Stop = { id?: string; t?: string; geo?: [number, number]; s?: number };

/** An end of a stretch: the words of the source, and the record of the place where one is joined. */
export type End = { t: string; id?: string };
/**
 * One stretch of a road that has no order of stops: its two ends, the lengths that the source gives in kilometres (one, or one for
 * each segment when they form no chain), the word of the source for how sure it is, the source, and the lines of the
 * segments as [latitude, longitude]. `short`: an end, in the words of the source, that the line does not come near to.
 */
export type Stretch = { from: End; to: End; km?: number[]; cert?: string; short?: string[]; s?: number; line?: [number, number][][] };

/** A literal fact that is not an edge. */
/** `lang`: the language of a value that is text of its own, such as the words of an inscription. */
export type Fact = { k: string; v: string | number; u?: string; at?: string; s?: number; lang?: string };

/** A source of the record. `id` is a `source/…` record; `loc` says where in it (page, identifier). */
export type Src = { id: string; loc?: string; url?: string; at?: string; note?: string };

/**
 * A file that is not a picture: a model to turn (.glb), a film (.mp4) or a sound (.m4a). `key` is its address
 * below `/media/` and `n` its size in bytes. A film also has its size in pixels, a film and a sound their length in
 * seconds, and a film or sound with speech the languages of its captions.
 */
export type Play = { key: string; n: number; w?: number; h?: number; dur?: number; captions?: string[] };

export type Rec = {
  id: string;
  kind: string;
  label: string;
  names?: Name[];
  desc?: string;
  /** For a person or a thing from elsewhere: the one line that says what ties it to Morocco. */
  tie?: string;
  start?: DateV;
  end?: DateV;
  geo?: [number, number];
  geop?: 'exact' | 'approx' | 'centroid';
  rel?: Rel[];
  facts?: Fact[];
  /** A route only: its stops in order, each a record or a named point, with the index of the source that names it. */
  stops?: Stop[];
  /** A route only: the stretches of a net of roads, beside `stops` or in their place. */
  stretches?: Stretch[];
  ext?: Record<string, string>;
  img?: string[];
  /** Media records only: the stored file. */
  file?: { base: string; w: number[]; ow?: number; oh?: number; fmt: string };
  /** Media records of the kinds model, film and sound: the file that opens, turns or plays. `file` is then its still. */
  play?: Play;
  /** Media records only: licence class, credit line, page of the original. */
  lic?: string;
  credit?: string;
  page?: string;
  src: Src[];
  prov: { by: string; v: number; model?: string };
  own?: string;
  imp?: 1 | 2 | 3;
  flags?: string[];
  aliases?: string[];
  /**
   * Free extra fields that a class needs (for example the key of a province). Two speak of the line `desc`: `ds`, the index in
   * `src` of the source that it is copied from, and `dh`, the SHA-256 of the trimmed English description of the entity of
   * Wikidata that the record is made from (lib/description-hash.ts): the line must not be that text.
   */
  x?: Record<string, unknown>;
};

export const CLASSES = [
  'period', 'state', 'event', 'land', 'place', 'route', 'door', 'monument', 'person', 'group', 'object', 'holder',
  'media', 'work', 'source', 'topic', 'story',
] as const;
export type ClassName = (typeof CLASSES)[number];

export function classOf(id: string): ClassName {
  const c = id.slice(0, id.indexOf('/'));
  if (!(CLASSES as readonly string[]).includes(c)) throw new Error(`Unknown class in id "${id}"`);
  return c as ClassName;
}
