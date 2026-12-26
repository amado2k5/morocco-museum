// Objects of the Metropolitan Museum of Art, New York, from its Open Access records (CC0).
//   node tools/ingest/objects/met.ts           writes data/object/met-*.jsonl and data/media/met-*.jsonl
//   node tools/ingest/objects/met.ts --list    also prints every kept object with the rule that ties it
//
// The harvest searched the Met for the words of the country and of its places. A search finds more than it looks for,
// so a tie decides which record is kept (`objectTie` in lib/ties.ts): the place, the state, the maker, the title of a
// picture, or the culture where the Met names no place. A picture becomes a media record only with its line in the manifest.
import { join } from 'node:path';
import { allRecords } from '../lib/jsonl.ts';
import { manifestFor, type ManifestLine } from '../lib/manifest.ts';
import { RAW } from '../lib/paths.ts';
import { loadJsonFolder } from '../lib/rawcache.ts';
import { objectOut, objectTie, TieNames, type ObjectTie } from '../lib/ties.ts';
import { nameHead, ObjectRun, plain, type ObjIn } from './lib.ts';

export type Met = {
  objectID: number; isHighlight?: boolean; accessionNumber?: string; isPublicDomain?: boolean; primaryImage?: string;
  objectName?: string; title?: string; period?: string; dynasty?: string; reign?: string; objectDate?: string;
  objectBeginDate?: number; objectEndDate?: number; medium?: string; dimensions?: string; creditLine?: string;
  geographyType?: string; country?: string; region?: string; subregion?: string; locale?: string; locus?: string;
  excavation?: string; city?: string; state?: string; county?: string;
  objectURL?: string; objectWikidata_URL?: string; artistDisplayName?: string; artistRole?: string;
  classification?: string; culture?: string; department?: string;
  constituents?: { name?: string; role?: string; constituentWikidata_URL?: string }[] | null;
  /** The subject terms that the Met gives to the object: "Men", "Horses". */
  tags?: string[];
};

const KEEP: (keyof Met)[] = ['objectID', 'isHighlight', 'accessionNumber', 'isPublicDomain', 'primaryImage', 'objectName',
  'title', 'period', 'dynasty', 'reign', 'objectDate', 'objectBeginDate', 'objectEndDate', 'medium', 'dimensions',
  'creditLine', 'geographyType', 'country', 'region', 'subregion', 'locale', 'locus', 'excavation', 'city', 'state', 'county',
  'objectURL', 'objectWikidata_URL', 'artistDisplayName', 'artistRole', 'classification', 'culture', 'department', 'constituents'];

/** A modern thing that the Met marks as such: a replica, a cast, a modern setting. */
export function isModernMet(m: Met): boolean {
  const period = (m.period ?? '').toLowerCase();
  const text = `${m.objectName ?? ''} ${m.title ?? ''}`.toLowerCase();
  if (/\breplica\b|\breproduction\b|\bplaster cast\b|\belectrotype\b/.test(text)) return true;
  // "Modern" as the period of the object itself. "Marinid and Modern" is an old thing with a new part.
  if (/^modern\b/.test(period) && !/\band\b/.test(period)) return true;
  return /^modern setting\b/.test((m.title ?? '').toLowerCase());
}

/**
 * For some records the Met gives a grey card with words ("Consult primary record", "Images restricted") where
 * the picture would be. The card is not a picture of the object.
 */
export function isPlaceholder(url: string | undefined): boolean {
  return /\/(?:image-number-only|Images-Restricted)\.jpe?g$/i.test(url ?? '');
}

/**
 * An address as it can be followed. The Met has file names with spaces, some with two in a row; as text the two
 * would become one, and the address would lead nowhere.
 */
export function address(url: string | undefined): string | undefined {
  return url?.trim().replace(/ /g, '%20');
}

/** "Eugène Delacroix (Artist); Imprimerie Lemercier (Printer)": every maker with the part that they had. */
export function makersOf(m: Pick<Met, 'constituents' | 'artistDisplayName' | 'artistRole'>): string | undefined {
  const all = m.constituents?.length ? m.constituents : [{ name: m.artistDisplayName, role: m.artistRole }];
  const list = all.filter((c) => c.name && !/^unknown$/i.test(c.name)).map((c) => `${c.name}${c.role ? ` (${c.role})` : ''}`);
  return list.length ? [...new Set(list)].join('; ') : undefined;
}

/**
 * The makers inside a sentence. The Met writes the part of a maker before the name ("Issued by Allen & Ginter",
 * "After Eugène Delacroix", "Probably by A. Chauffy"); these words stay, and only a plain name gets "by".
 */
export function makersClause(names: string[]): string {
  const parts: string[] = [];
  for (const name of [...new Set(names)].slice(0, 2)) {
    const said = /^((?:Plates used from original issue|Issued|Probably|Possibly|Model and cast|Published|Printed|Designed|Probably designed|Design) by|After(?: a model by)?|Attributed to|Manner of|Possibly after a model by|Chez)\s+(.+)$/i.exec(name);
    const shop = /^Workshop of (.+)$/i.exec(name);
    if (said) parts.push(`${said[1]!.toLowerCase()} ${said[2]}`);
    else if (shop) parts.push(`by the workshop of ${shop[1]}`);
    else parts.push(parts.at(-1)?.startsWith('by ') ? name : `by ${name}`);
  }
  return parts.length ? ` ${/^plates/.test(parts[0]!) ? 'from ' : ''}${parts.join(' and ')}` : '';
}

/**
 * The words by which the kind is read. The departments name a thing by its shape ("Panel", "Cover") or by its own
 * name ("Agwel") and say in the class what it is: a panel of the class "Textiles" is a textile.
 */
export function kindWords(m: Pick<Met, 'objectName' | 'classification' | 'department' | 'title'>): ObjIn['kindText'] {
  const cls = (m.classification ?? '').replace(/-/g, ' ');
  const name = (m.objectName ?? '').trim();
  if (m.department === 'Musical Instruments' || /^(?:chordo|membrano|aero|idio)phone/i.test(cls)) return { name: 'musical instrument' };
  if (/^codices/i.test(cls)) return { name: 'manuscript' };
  if (/outerwear|costumes|menswear|womenswear/i.test(cls)) return { name: 'garment' };
  if (/^textiles rugs|^carpet/i.test(cls)) return { name: 'carpet' };
  if (/^textiles/i.test(cls) && !/^(?:belt|sash|shawl|cap|veil|tunic|robe)/i.test(name)) return { name: 'textile' };
  // Spurs, stirrups and bridles are gear of a horse. The museum has a kind for a saddle and none for the rest.
  if (/^equestrian/i.test(cls) && !/^saddle/i.test(name)) return { name: 'horse gear' };
  return { name, title: m.title, classification: cls };
}

/** A scrap, a bead, a strip: it has its page and its picture, and it is no piece for a hall or a map. */
export function isMinor(m: Pick<Met, 'objectName' | 'title'>): boolean {
  return /\b(?:fragments?|sherds?|beads?|strips?|buttons?|weights?)\b/i.test(`${m.objectName ?? ''} ${m.title ?? ''}`);
}

const ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth',
  'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];

/** The date of the source inside a sentence: "late 18th century" gives "of the late eighteenth century", "ca. 1800" gives "of about 1800". */
export function dateClause(text: string | undefined): string {
  const t = plain(text).replace(/^by (\d{4})$/, 'before or in $1');
  if (!t) return '';
  const doubt = /^(probably|possibly) /i.exec(t)?.[1]?.toLowerCase();
  const bare = doubt ? t.slice(doubt.length + 1) : t;
  const lead = doubt ? `${doubt} of` : 'of';
  if (/century$/i.test(bare)) return `${lead} the ${bare.replace(/(\d+)(?:st|nd|rd|th)/g, (_, n) => ORDINAL[Number(n)] ?? `${n}th`).replace(/\s*[–-]\s*/g, ' to ')}`;
  if (/^\d{4}s/.test(bare)) return `${lead} the ${bare}`;
  const day = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(bare);
  if (day) return `${lead} ${day[2]} ${day[1]} ${day[3]}`;
  if (/^(?:[A-Z][a-z]+ )?\d{4}(?:[–-]\d{2,4})?$/.test(bare)) return `${lead} ${bare}`;
  const about = /^ca?\. ?(\d{4}(?:[–-]\d{2,4})?)$/.exec(bare);
  return about ? `${lead} about ${about[1]}` : `(${bare})`;
}

const PICTURE = /^(?:print|photograph|painting|watercolou?r|carte-de-visite)$/i;

/** One sentence from the fields: the thing, its material, its time, its maker, its place, and where it is kept. Nothing is copied from a text of the Met. */
export function sentenceOf(m: Met, tie: Pick<ObjectTie, 'letter' | 'tie'>): string {
  const full = plain(m.objectName).replace(/\s*\([^)]*\)/g, '');
  const name = (/, and /.test(full) ? full : nameHead(full)) || 'object';
  const music = m.department === 'Musical Instruments';
  const medium = plain(m.medium).replace(/\s*\([^)]*\)/g, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  const one = /^[a-z]+$/i.test(medium) && !PICTURE.test(name) && !music;
  const what = one ? `${medium} ${name.toLowerCase()}` : `${name}${music ? ', a musical instrument' : ''}${medium && medium.length <= 80 && !/[.:]\s/.test(medium) ? ` (${medium})` : ''}`;
  const makers = (m.constituents?.length ? m.constituents.map((c) => c.name) : [m.artistDisplayName]).filter((x): x is string => Boolean(x) && !/^unknown$/i.test(x!));
  const by = makersClause(makers);
  const when = dateClause(m.objectDate);
  const where = tie.letter === 'a' ? `, ${tie.tie[0]!.toLowerCase()}${tie.tie.slice(1)}` : '';
  return `${what[0]!.toUpperCase()}${what.slice(1)}${when ? ` ${when}` : ''}${by}${where}; in the Metropolitan Museum of Art, New York.`;
}

/** The fields of a record under the names that the rules of the tie read. */
export const tieFields = (m: Met) => ({
  ...m, holder: 'The Metropolitan Museum of Art', placeType: m.geographyType, name: m.objectName,
  makers: (m.constituents ?? []).map((c) => /Q\d+$/.exec(c.constituentWikidata_URL ?? '')?.[0]).filter((q): q is string => Boolean(q)),
});

const dayOf = (l: ManifestLine | undefined): string | undefined => l?.timestamp_utc?.slice(0, 10);

export function mapMet(m: Met, tie: ObjectTie, image?: ManifestLine, record?: ManifestLine): ObjIn {
  const sid = String(m.objectID);
  const shown = image && m.isPublicDomain === true && !isPlaceholder(m.primaryImage) && !isPlaceholder(image.source_url);
  return {
    sid,
    url: m.objectURL || `https://www.metmuseum.org/art/collection/search/${sid}`,
    wikidata: /Q\d+$/.exec(m.objectWikidata_URL ?? '')?.[0],
    name: m.objectName, title: m.title, classification: m.classification, medium: m.medium, kindText: kindWords(m),
    descText: sentenceOf(m, tie), tie: tie.tie, ...(tie.edge ? { placed: [tie.edge] } : {}), at: dayOf(record),
    // The prophet rule reads the Met's subject terms as it reads a title; the title of a picture says what it shows.
    subjects: m.tags, ...(tie.letter === 'd' && m.title ? { captions: [m.title] } : {}),
    dateText: m.objectDate, begin: m.objectBeginDate, end: m.objectEndDate,
    period: m.period, dynasty: m.dynasty, reign: m.reign, culture: m.culture,
    dimensions: m.dimensions, accession: m.accessionNumber, creditLine: m.creditLine, maker: makersOf(m),
    spot: {
      type: /^\(none/.test(m.geographyType ?? '') ? undefined : m.geographyType, country: m.country, region: m.region, subregion: m.subregion,
      sites: [m.state, m.county, m.city].filter((x): x is string => Boolean(x)), locale: m.locale, locus: m.locus, excavation: m.excavation,
    },
    highlight: m.isHighlight === true, minor: isMinor(m),
    images: shown ? [{ base: `met/${sid}`, url: address(image.source_url ?? m.primaryImage), licence: image.license, sha256: image.sha256, at: dayOf(image) }] : [],
  };
}

const slim = (d: any): Met => {
  const out: Record<string, unknown> = {};
  for (const k of KEEP) if ((d as Met)[k] !== undefined) out[k] = (d as Met)[k];
  out.tags = ((d.tags ?? []) as { term?: string }[]).map((t) => t?.term).filter(Boolean);
  return out as Met;
};

function main(): void {
  const list = process.argv.includes('--list');
  const { items, unreadable } = loadJsonFolder<Met>('met', join(RAW, 'met-open-access', 'metadata'), slim, 3);
  const manifest = manifestFor(['met-open-access/']);
  const run = new ObjectRun({
    key: 'met', source: 'source/met-open-access', holder: 'holder/the-metropolitan-museum-of-art', by: 'ingest/objects-met',
    creditName: 'The Metropolitan Museum of Art, New York', ids: 'label',
  });
  const names = new TieNames(allRecords(['place', 'land', 'state', 'person']));
  const letters: Record<string, number> = { a: 0, b: 0, c: 0, d: 0, e: 0 };
  // The order of the numbers of the Met, so that the first of two namesakes is the same on every machine.
  for (const { data } of items.sort((a, b) => (a.data?.objectID ?? 0) - (b.data?.objectID ?? 0))) {
    if (!data || typeof data.objectID !== 'number') { run.leftOut('not a record'); continue; }
    const tie = objectTie(tieFields(data), names);
    if (!tie) { run.leftOut('no tie'); continue; }
    if (isModernMet(data)) { run.leftOut('a modern replica, cast or setting'); continue; }
    if (objectOut(`met:${data.objectID}`, plain(data.title)) !== undefined) { run.leftOut('a wrong tie (schema/ties.json)'); continue; }
    letters[tie.letter] = (letters[tie.letter] ?? 0) + 1;
    if (list) console.log(`  ${data.objectID}\t${tie.letter}\t${tie.tie}\t${data.title}`);
    run.add(mapMet(data, tie, manifest.get(`met-open-access/images/${data.objectID}.jpg`), manifest.get(`met-open-access/metadata/${data.objectID}.json`)));
  }
  if (unreadable.length) console.log(`met: ${unreadable.length} files could not be read`);
  const stats = run.finish();
  console.log(`met: ties by rule ${Object.entries(letters).map(([k, n]) => `${k} ${n}`).join(', ')}, no tie ${stats.skipped['no tie'] ?? 0}`);
}

if (import.meta.main) main();
