// Objects of the Art Institute of Chicago, from its open data (CC0). The harvest has the records and no picture.
//   node tools/ingest/objects/aic.ts [--list]
import { liveLines, type ManifestLine } from '../lib/manifest.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
import { dayOf, kindName, runTied, sentence, year, type Item } from './tied.ts';

export type Aic = {
  id: number; title?: string; main_reference_number?: string; place_of_origin?: string; artist_display?: string;
  date_display?: string; date_start?: number; date_end?: number; medium_display?: string; dimensions?: string; credit_line?: string;
  artwork_type_title?: string; classification_title?: string; provenance_text?: string; inscriptions?: string;
};
// `image_embedding` and the other fields of a machine are not read (work order 10, rule 12).
const KEEP: (keyof Aic)[] = ['id', 'title', 'main_reference_number', 'place_of_origin', 'artist_display', 'date_display', 'date_start', 'date_end',
  'medium_display', 'dimensions', 'credit_line', 'artwork_type_title', 'classification_title', 'provenance_text', 'inscriptions'];

const HOLDER = 'the Art Institute of Chicago';
const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** A people on the line of the artist is no place: "Ait Ouaouzguite Confederation". */
const PEOPLE = /\bConfederation$/;

/**
 * The holder writes the place twice: "Morocco" as the place of origin, and the whole of it on the line of the artist:
 * "Morocco, Fès", "Probably Morocco", "Morocco, Egypt, Syria, … or Persia". The longer line has the town and the doubt.
 */
export function placeOf(a: Pick<Aic, 'place_of_origin' | 'artist_display'>): { country?: string; city?: string } {
  const country = clean(a.place_of_origin) || undefined;
  const line = clean((a.artist_display ?? '').replace(/\n/g, ', '));
  if (!country || !new RegExp(`\\b${country}\\b`).test(line)) return { country };
  if (/\bor\b/.test(line) || /^(?:probably|possibly|perhaps)\b/i.test(line)) return { country: line };
  const rest = line.split(/\s*,\s*/).filter((x) => x && !PEOPLE.test(x) && x !== country && x !== 'Africa' && !/^(?:North African|Moroccan)$/.test(x));
  return { country, ...(rest.length ? { city: rest.join(', ') } : {}) };
}

export function itemOf(a: Aic, line?: ManifestLine): Item {
  const sid = String(a.id);
  const place = placeOf(a);
  const people = clean((a.artist_display ?? '').replace(/\n/g, ', ')).split(/\s*,\s*/).find((x) => PEOPLE.test(x));
  const dynasty = /^((?:Probably )?[^,(]*?)\s*(?:\([^)]*\)\s*)?dynasty\b/i.exec(clean(a.date_display))?.[1];
  const kind = a.artwork_type_title === 'Textile' || a.artwork_type_title === 'Costume and Accessories' ? 'Textile' : a.classification_title;
  return {
    sid, title: a.title ?? '',
    fields: { holder: 'The Art Institute of Chicago', placeType: 'Place of origin', ...place, title: a.title, classification: a.artwork_type_title, name: a.classification_title },
    make: (tie) => ({
      sid, url: `https://www.artic.edu/artworks/${sid}`, title: a.title, name: a.artwork_type_title, classification: a.classification_title,
      kindText: { name: kindName(a.title, kind), title: a.title, classification: kind }, medium: a.medium_display,
      descText: sentence({ name: a.title, medium: a.medium_display }, tie, `${HOLDER}`), at: dayOf(line),
      dateText: clean(a.date_display) || undefined, begin: year(a.date_start), end: year(a.date_end), ...(dynasty ? { dynasty: `${dynasty} dynasty` } : {}),
      ...(people ? { culture: people } : {}), dimensions: a.dimensions, accession: a.main_reference_number, creditLine: a.credit_line, provenance: a.provenance_text,
      spot: { type: 'Place of origin:', ...place }, minor: /\b(?:fragments?|border)\b/i.test(a.title ?? ''),
      moreFacts: a.inscriptions ? [{ k: 'inscription', v: a.inscriptions }] : [],
    }),
  };
}

function main(): void {
  const lines = liveLines(['museums/aic/metadata/']);
  const { items, unreadable } = loadJsonFiles<Aic>('aic', new Map([...lines].map(([p, l]) => [p, l.sha256!])), (d) => {
    const r = d.data ?? d;
    return Object.fromEntries(KEEP.filter((k) => r[k] !== undefined && r[k] !== null).map((k) => [k, r[k]])) as Aic;
  });
  if (!items.length) throw new Error('no live line for a record of Chicago: set MUSEUM_RAW. Nothing was written.');
  runTied({ key: 'aic', source: 'source/art-institute-of-chicago-data', holder: 'holder/art-institute-of-chicago', by: 'ingest/objects-aic', creditName: 'The Art Institute of Chicago', ids: 'label' },
    items.map(({ data }) => itemOf(data, lines.get(`museums/aic/metadata/${data.id}.json`))), lines.values(), unreadable);
}

if (import.meta.main) main();
