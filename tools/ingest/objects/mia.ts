// Objects of the Minneapolis Institute of Art, from its open records (CC0 for the facts). The harvest has no picture.
//   node tools/ingest/objects/mia.ts [--list]
import { liveLines, type ManifestLine } from '../lib/manifest.ts';
import { country } from '../lib/country.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
import type { PersonIn } from './lib.ts';
import { dayOf, kindName, runTied, sentence, type Item } from './tied.ts';

export type Mia = {
  id: number; title?: string; object_name?: string; country?: string; nationality?: string; culture?: string; classification?: string; medium?: string;
  dated?: string; dimension?: string; creditline?: string; accession_number?: string; artist?: string; role?: string; provenance?: string; dynasty?: string;
  inscription?: string; url?: string; highlights?: number; text?: string; markings?: string; signed?: string; TitleAlt?: string; life_date?: string;
};
const KEEP = ['id', 'title', 'object_name', 'country', 'nationality', 'culture', 'classification', 'medium', 'dated', 'dimension', 'creditline', 'accession_number',
  'artist', 'role', 'provenance', 'dynasty', 'inscription', 'highlights', 'text', 'markings', 'signed', 'TitleAlt', 'life_date'];

/** "Morocco (Fez)" in the field of the artist: the town where the thing was made, for all that the holder knows of its maker. */
const townOf = (artist: string | undefined): string | undefined => new RegExp(`^${country().name} \\((.+)\\)$`).exec(artist ?? '')?.[1];
const UNKNOWN = /^Unidentified (.+)$/;
/** The people in the field of the artist: "Ait Jerrar Amazigh (Berber) artist". */
const PEOPLE = /^(.+?) (?:artist|maker|weaver|embroiderer)s?$/i;
/** A note of a dealer on a sticker or a tag, with a price or the barcode of a sale, is no mark of the maker. */
const STICKER = /\$|barcode|sticker|\btag\b/i;
/** A workshop that the holder types once as a maker and once as a workshop. */
const WORKSHOP = "Talouine-Irhil n'Oro";

/**
 * Where nobody knows the maker, this holder writes the country or the people in the field of the artist: "Morocco",
 * "Zemmour artist". That is no name of a person.
 */
export function peopleOf(m: Pick<Mia, 'artist' | 'role'>): PersonIn[] {
  const names = (m.artist ?? '').split(/\s*;\s*/).map((n) => n.replace(/, \d\d(?:st|nd|rd|th) century$/, '')).filter((n) => n && !townOf(n) && !UNKNOWN.test(n) && n !== 'Mauritania' && n !== country().name && !/^unknown\b/i.test(n) && !/\b(?:artist|maker|weaver|embroiderer)s?$/i.test(n) && !/^(?:Moroccan|North(?:ern)? African)$/i.test(n));
  // "Publisher: Delian Press" has its role before the name.
  return names.map((n) => { const p = /^([A-Z][a-z]+(?: and [A-Z][a-z]+)?): (.+)$/.exec(n); return p ? { name: p[2], role: p[1] } : { name: n, role: n === WORKSHOP ? 'Workshop' : m.role }; });
}

/** Whether the title itself has the names that the line of the tie gives. */
const named = (title: string | undefined, tie: string): boolean => tie.replace(/^Its title names /, '').split(', ').some((n) => (title ?? '').includes(n));

/** The word for the whole continent names no other people than the country does: it is no contradiction. */
const PART = /^(?:North(?:ern)? )?African$/;

export function itemOf(m: Mia, line?: ManifestLine): Item {
  const sid = String(m.id);
  const people = peopleOf(m);
  // The nationality is the word for the maker, and the culture names the people: "Moroccan", "Ait Atta Amazigh (Berber)".
  const unknown = UNKNOWN.exec(m.artist ?? '')?.[1], town = townOf(m.artist);
  const culture = [m.nationality, m.culture, unknown && `${unknown} maker, not identified`].filter(Boolean).join('; ');
  const people_ = PEOPLE.exec(m.artist ?? '')?.[1];
  // The word of the holder for the people of the maker stands on the page when the field of the culture does not say the same.
  const makers = people_ && !culture.toLowerCase().includes(people_.toLowerCase()) ? people_ : undefined;
  const signs = [['markings', m.markings], ['signature', m.signed]].filter(([, v]) => v && !STICKER.test(v) && !/^undeciphered$/i.test(v)).map(([k, v]) => ({ k: k!, v: v!.replace(/\s+/g, ' ').trim() }));
  const picture = /photograph|print|painting|drawing/i.test(m.classification ?? '');
  return {
    sid, title: m.title ?? '', text: m.text,
    fields: { holder: 'The Minneapolis Institute of Art', called: 'The Minneapolis Institute of Art', country: m.country, ...(town ? { city: town } : {}), culture: PART.test(m.nationality ?? '') ? (/Amazigh|Berber/.test(m.culture ?? '') ? undefined : m.culture) : m.nationality, dynasty: m.dynasty, title: [m.title, picture && m.TitleAlt].filter(Boolean).join('; '), classification: m.classification, name: m.object_name },
    make: (tie) => ({
      ...(town ? { tie: `The Minneapolis Institute of Art gives its country as ${m.country} and writes "${m.artist}" in the place of its maker` } : {}),
      ...(tie.letter === 'd' && !named(m.title, tie.tie) ? { tie: tie.tie.replace('Its title names', 'Its other title names') } : {}),
      sid, url: m.url!, title: m.title, name: m.object_name, classification: m.classification, medium: m.medium,
      kindText: { name: picture ? m.classification : kindName(m.object_name ?? m.title, m.classification), title: m.title, classification: m.classification },
      descText: sentence({ name: picture ? (m.classification ?? '').split(',')[0]!.replace(/s$/, '') : m.object_name ?? m.title, medium: m.medium, people }, tie, 'the Minneapolis Institute of Art'), at: dayOf(line),
      dateText: m.dated, culture, dynasty: m.dynasty, dimensions: m.dimension, accession: m.accession_number, creditLine: m.creditline, provenance: m.provenance, people,
      ...(m.country ? { spot: { country: m.country } } : {}), ...(tie.letter === 'd' && m.title ? { captions: [m.title] } : {}),
      highlight: Number(m.highlights) > 0, minor: /\b(?:fragments?|borders?)\b/i.test(m.title ?? ''),
      moreFacts: [...(m.TitleAlt ? [{ k: 'other title', v: m.TitleAlt }] : []), ...(makers ? [{ k: "people of the maker", v: makers }] : []), ...(m.life_date && /^Moroccan \(/.test(m.life_date) ? [{ k: 'on the maker', v: m.life_date }] : []),
        ...(m.inscription ? [{ k: 'inscription', v: m.inscription }] : []), ...signs],
    }),
  };
}

export function slim(raw: any): Mia {
  const part = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v ?? {});
  const r = part(raw.record);
  return { ...Object.fromEntries(KEEP.filter((k) => r[k] !== undefined && r[k] !== null && r[k] !== '').map((k) => [k, r[k]])), url: part(raw._harvest).url } as Mia;
}

function main(): void {
  const lines = liveLines(['museums/mia/metadata/']);
  const { items, unreadable } = loadJsonFiles<Mia>('mia', new Map([...lines].map(([p, l]) => [p, l.sha256!])), slim, 2);
  if (!items.length) throw new Error('no live line for a record of Minneapolis: set MUSEUM_RAW. Nothing was written.');
  runTied({ key: 'mia', source: 'source/minneapolis-institute-of-art-data', holder: 'holder/minneapolis-institute-of-art', by: 'ingest/objects-mia', creditName: 'Minneapolis Institute of Art', ids: 'label' },
    items.map(({ data }) => itemOf(data, lines.get(`museums/mia/metadata/${data.id}.json`))), lines.values(), unreadable);
}

if (import.meta.main) main();
