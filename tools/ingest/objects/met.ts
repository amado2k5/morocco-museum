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
import { parseDateText } from '../lib/object-date.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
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

type Constituent = { name: string; role: string };

/** The people and houses of a record, each with the role that the Met gives, in its order. */
function constituentsOf(m: Pick<Met, 'constituents' | 'artistDisplayName' | 'artistRole'>): Constituent[] {
  const all = m.constituents?.length ? m.constituents : [{ name: m.artistDisplayName, role: m.artistRole }];
  const out: Constituent[] = [];
  for (const c of all) {
    const x = { name: plain(c.name), role: plain(c.role) };
    if (x.name && !/^unknown$/i.test(x.name) && !out.some((o) => o.name === x.name && o.role === x.role)) out.push(x);
  }
  return out;
}

/** The roles of the Met for the one who made the thing. A record without a role names its artist. */
const MAKER = new Set(['', 'artist', 'maker']);
/** What the others did, in words. A role that is not here keeps the word of the Met: "A Friend (Dedicatee)". */
const ROLE: Record<string, string> = {
  publisher: 'published by', printer: 'printed by', engraver: 'engraved by', etcher: 'etched by', lithographer: 'lithographed by',
  designer: 'designed by', author: 'written by', editor: 'edited by', translator: 'translated by', illustrator: 'illustrated by',
  binder: 'bound by', decorator: 'decorated by', manufacturer: 'manufactured by', manufactory: 'manufactured by',
};
const isMaker = (role: string | undefined) => MAKER.has(plain(role).toLowerCase());

/** The makers alone: "Eugène Delacroix (Artist)". A printer or a publisher is no maker and has a fact of its own (`othersOf`). */
export function makersOf(m: Pick<Met, 'constituents' | 'artistDisplayName' | 'artistRole'>): string | undefined {
  const list = constituentsOf(m).filter((c) => isMaker(c.role)).map((c) => `${c.name}${c.role ? ` (${c.role})` : ''}`);
  return list.length ? list.join('; ') : undefined;
}

/** Everybody who is no maker, as a fact under the role that the Met gives: "publisher", "printer". */
export function othersOf(m: Pick<Met, 'constituents' | 'artistDisplayName' | 'artistRole'>): { k: string; v: string }[] {
  return constituentsOf(m).filter((c) => !isMaker(c.role)).map((c) => ({ k: c.role.toLowerCase(), v: c.name }));
}

/**
 * Everybody of the record inside a sentence, each with the part that they had. Where the Met writes the part before
 * the name ("Issued by Allen & Ginter", "After Eugène Delacroix", "Probably by A. Chauffy") these words stay. Else the
 * role decides: only a maker gets the bare "by".
 */
export function makersClause(list: { name: string; role?: string }[]): string {
  const parts: { how: string; names: string[] }[] = [];
  for (const { name, role = '' } of list) {
    const said = /^((?:Plates used from original issue|Issued|Probably|Possibly|Model and cast|Published|Printed|Designed|Probably designed|Design) by|After(?: a model by)?|Attributed to|Manner of|Possibly after a model by|Chez)\s+(.+)$/i.exec(name);
    const shop = /^Workshop of (.+)$/i.exec(name);
    const how = said ? `${/^plates/i.test(name) ? 'from ' : ''}${said[1]!.toLowerCase()}` : isMaker(role) ? 'by' : ROLE[role.toLowerCase()] ?? '';
    const who = said ? said[2]! : shop ? `the workshop of ${shop[1]}` : how ? name : `${name} (${role})`;
    const last = parts.at(-1);
    if (last && last.how === how) last.names.push(who); else parts.push({ how, names: [who] });
  }
  const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l.join(''));
  return parts.length ? ` ${and(parts.map((p) => `${p.how} ${and(p.names)}`.trim()))}` : '';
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
  const by = makersClause(constituentsOf(m));
  const where = tie.where ? `, ${tie.where}` : '';
  return `${what[0]!.toUpperCase()}${what.slice(1)}${by}${where}; in the Metropolitan Museum of Art, New York.`;
}

/** The fields of a record under the names that the rules of the tie read. */
export const tieFields = (m: Met) => ({
  ...m, holder: 'The Metropolitan Museum of Art', called: 'The Met', placeType: m.geographyType, name: m.objectName,
  makers: (m.constituents ?? []).filter((c) => isMaker(c.role)).map((c) => /Q\d+$/.exec(c.constituentWikidata_URL ?? '')?.[0]).filter((q): q is string => Boolean(q)),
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
    // The begin and end years of the Met say more than its words ("early 19th century" is 1800 to 1825). An open bound
    // ("by 1673") is only in the words: its numbers would make it an exact year.
    dateText: m.objectDate, begin: m.objectBeginDate, end: m.objectEndDate, trustDates: parseDateText(m.objectDate)?.open ? 'text' : 'numbers',
    period: m.period, dynasty: m.dynasty, reign: m.reign, culture: m.culture,
    dimensions: m.dimensions, accession: m.accessionNumber, creditLine: m.creditLine, maker: makersOf(m), moreFacts: othersOf(m),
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
