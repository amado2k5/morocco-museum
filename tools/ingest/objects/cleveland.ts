// Objects of the Cleveland Museum of Art, from its Open Access records and pictures (CC0).
//   node tools/ingest/objects/cleveland.ts [--list]
import { liveLines, type ManifestLine } from '../lib/manifest.ts';
import { country } from '../lib/country.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
import type { TieFields } from '../lib/ties.ts';
import { makerIds, type PersonIn } from './lib.ts';
import { dayOf, runTied, sentence, year, type Item } from './tied.ts';

export type Cleveland = {
  id: number; accession_number?: string; title?: string; creation_date?: string; creation_date_earliest?: number; creation_date_latest?: number;
  culture?: string[]; technique?: string; type?: string; measurements?: string; creditline?: string; url?: string; is_highlight?: boolean;
  creators?: { description?: string; role?: string }[]; provenance?: { description?: string; date?: string }[]; wikidata?: string[]; inscriptions?: { inscription?: string }[]; description?: string;
};

const HOLDER = 'The Cleveland Museum of Art';

/**
 * This holder has no field for the place: the place stands in the culture, "Africa, North Africa, Morocco, Fes, Moroccan
 * embroiderer". Each part between two commas is read as a field of the place. "Moroccan embroiderer" is culture and no
 * place (work order 10, rule 4).
 */
export function placeOf(cultures: string[] | undefined): Pick<TieFields, 'country' | 'city'> {
  for (const c of cultures ?? []) {
    const parts = c.split(/\s*,\s*/);
    const at = parts.indexOf(country().name);
    if (at < 0) continue;
    const city = parts.slice(at + 1).find((p) => !/^Moroccan\b/.test(p));
    return { country: parts[at], ...(city ? { city } : {}) };
  }
  return {};
}

/** "Mariano Fortuny (Spanish, 1838–1874)" gives the name; the years and the people stand in brackets. */
export const peopleOf = (c: Pick<Cleveland, 'creators'>): PersonIn[] => (c.creators ?? []).map((x) => ({ name: (x.description ?? '').replace(/\s*\([^)]*\)\s*$/, ''), role: x.role }));

export function itemOf(c: Cleveland, image?: ManifestLine, line?: ManifestLine): Item {
  const sid = String(c.id);
  const place = placeOf(c.culture);
  const people = peopleOf(c);
  const culture = (c.culture ?? []).join('; ');
  return {
    sid, title: c.title ?? '', text: c.description,
    fields: { holder: HOLDER, ...place, title: c.title, classification: c.type, makers: makerIds(people) },
    make: (tie) => {
      return {
        // The line says which field of the holder names the place.
        ...(tie.letter === 'a' ? { tie: `The Cleveland Museum of Art gives its culture as ${culture.replace(/^Africa, North Africa, /, '')}` } : {}),
        sid, url: c.url!, wikidata: /Q\d+$/.exec(c.wikidata?.[0] ?? '')?.[0], title: c.title, name: c.type,
        kindText: { name: c.type === 'Embroidery' || c.type === 'Lace' || c.type === 'Sampler' ? 'textile' : c.type, title: c.title }, medium: c.technique,
        descText: sentence({ name: /^fragment$/i.test(c.title ?? '') ? c.type : tie.letter === 'd' ? c.type : c.title, medium: c.technique, people }, tie, 'the Cleveland Museum of Art'), at: dayOf(line),
        dateText: c.creation_date, begin: year(c.creation_date_earliest), end: year(c.creation_date_latest), culture,
        dimensions: c.measurements, accession: c.accession_number, creditLine: c.creditline, people,
        provenance: (c.provenance ?? []).map((p) => [p.description, p.date].filter(Boolean).join(', ')).filter(Boolean).join('; '),
        ...(tie.letter === 'd' && c.title ? { captions: [c.title] } : {}), highlight: c.is_highlight === true, minor: /\bfragments?\b/i.test(c.title ?? ''),
        images: image ? [{ base: `cleveland/${sid}`, url: image.source_url, licence: image.license, sha256: image.sha256, at: dayOf(image) }] : [],
      };
    },
  };
}

const parse = (v: unknown): any => (typeof v === 'string' && /^[[{]/.test(v) ? JSON.parse(v) : v);

export function slim(raw: any): Cleveland {
  const d = raw.data ?? raw;
  const out: Record<string, unknown> = {};
  for (const k of ['id', 'accession_number', 'title', 'creation_date', 'creation_date_earliest', 'creation_date_latest', 'culture', 'technique', 'type', 'measurements', 'creditline', 'url', 'is_highlight', 'inscriptions', 'description']) if (d[k] !== undefined && d[k] !== null) out[k] = parse(d[k]);
  out.creators = (parse(d.creators) ?? []).map((c: any) => ({ description: c.description, role: c.role }));
  out.provenance = (parse(d.provenance) ?? []).map((p: any) => ({ description: p.description, date: p.date }));
  out.wikidata = parse(d.external_resources)?.wikidata ?? [];
  return out as Cleveland;
}

function main(): void {
  const lines = liveLines(['cleveland-open-access/metadata/', 'cleveland-open-access/images/']);
  const records = new Map([...lines].filter(([p]) => p.endsWith('.json')).map(([p, l]) => [p, l.sha256!]));
  if (!records.size) throw new Error('no live line for a record of Cleveland: set MUSEUM_RAW. Nothing was written.');
  const { items, unreadable } = loadJsonFiles<Cleveland>('cleveland', records, slim, 2);
  runTied({ key: 'cleveland', source: 'source/cleveland-open-access', holder: 'holder/cleveland-museum-of-art', by: 'ingest/objects-cleveland', creditName: HOLDER, ids: 'label' },
    items.map(({ data }) => itemOf(data, lines.get(`cleveland-open-access/images/${data.id}.jpg`), lines.get(`cleveland-open-access/metadata/${data.id}.json`))), lines.values(), unreadable);
}

if (import.meta.main) main();
