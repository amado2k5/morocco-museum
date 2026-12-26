// Objects of the Metropolitan Museum of Art, New York, from its Open Access records (CC0).
//   node tools/ingest/objects/met.ts           writes data/object/met-*.jsonl and data/media/met-*.jsonl
//   node tools/ingest/objects/met.ts --list    also prints every kept object with the rule that ties it
//
// The harvest searched the Met for the words of the country and of its places. A search finds more than it looks for,
// so a tie decides which record is kept (`objectTie` in lib/ties.ts): the place, the state, the maker, the title of a
// picture, or the culture where the Met names no place. A picture becomes a media record only with its line in the manifest.
import { allRecords } from '../lib/jsonl.ts';
import { writeImports } from '../lib/imports.ts';
import { liveLines, type ManifestLine } from '../lib/manifest.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
import { objectOut, objectTie, TieNames, type ObjectTie } from '../lib/ties.ts';
import { makerIds, makersClause, nameHead, ObjectRun, plain, type ObjIn, type PersonIn } from './lib.ts';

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

/** The people and houses of a record, each with the role that the Met gives. The rules on the roles are in `lib.ts`. */
export const peopleOf = (m: Pick<Met, 'constituents' | 'artistDisplayName' | 'artistRole'>): PersonIn[] =>
  (m.constituents?.length ? m.constituents : [{ name: m.artistDisplayName, role: m.artistRole }])
    .map((c) => ({ name: c.name, role: c.role, wikidata: 'constituentWikidata_URL' in c ? c.constituentWikidata_URL : undefined }));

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

const PICTURE = /^(?:print|photograph|painting|watercolou?r|carte-de-visite)$/i;

/**
 * One sentence from the fields: the thing, its material, who had a part in it, its place, and where it is kept. Nothing
 * is copied from a text of the Met. The date is not in it: the page prints it at its head.
 */
export function sentenceOf(m: Met, tie: Pick<ObjectTie, 'where'>): string {
  const full = plain(m.objectName).replace(/\s*\([^)]*\)/g, '');
  const name = (/, and /.test(full) ? full : nameHead(full)) || 'object';
  const music = m.department === 'Musical Instruments';
  const medium = plain(m.medium).replace(/\s*\([^)]*\)/g, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  const one = /^[a-z]+$/i.test(medium) && !PICTURE.test(name) && !music;
  const what = one ? `${medium} ${name.toLowerCase()}` : `${name}${music ? ', a musical instrument' : ''}${medium && medium.length <= 80 && !/[.:]\s/.test(medium) ? ` (${medium})` : ''}`;
  const by = makersClause(peopleOf(m));
  const where = tie.where ? `, ${tie.where}` : '';
  return `${what[0]!.toUpperCase()}${what.slice(1)}${by}${where}; in the Metropolitan Museum of Art, New York.`;
}

/** The fields of a record under the names that the rules of the tie read. */
export const tieFields = (m: Met) => ({
  ...m, holder: 'The Metropolitan Museum of Art', called: 'The Met', placeType: m.geographyType, name: m.objectName,
  makers: makerIds(peopleOf(m)),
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
    dimensions: m.dimensions, accession: m.accessionNumber, creditLine: m.creditLine, people: peopleOf(m),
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
  // The records and their pictures, by their live lines (decision D75).
  const manifest = liveLines(['met-open-access/metadata/', 'met-open-access/images/']);
  const records = new Map([...manifest].filter(([p]) => /\/metadata\/\d+\.json$/.test(p)).map(([p, l]) => [p, l.sha256!]));
  if (!records.size) throw new Error('the manifests have no live line for a record of the Met: set MUSEUM_RAW. Nothing was written.');
  const { items, unreadable } = loadJsonFiles<Met>('met', records, slim, 3);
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
  // Every record was read and decided, with its picture; a record without a tie was taken and left out.
  writeImports('met', manifest.values());
  console.log(`met: ties by rule ${Object.entries(letters).map(([k, n]) => `${k} ${n}`).join(', ')}, no tie ${stats.skipped['no tie'] ?? 0}`);
}

if (import.meta.main) main();
