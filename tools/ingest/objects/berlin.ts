// Coins of the Münzkabinett of Berlin, from its catalogue (texts and data CC BY-SA 4.0, pictures Public Domain Mark).
//   node tools/ingest/objects/berlin.ts [--list]
//
// The eight coins are denarii of Juba II, struck at Caesarea in the Algeria of today. The catalogue gives a place of the
// find in Morocco, so rule a ties them; the issuer (rule c) stands beside it. The place of the find is doubted: the
// catalogue has Banasa in its field, and says in its text that an older study (Regling, 1910) has Ksar el-Kebir.
import { berlinBase } from '../../media/lib/originals.ts';
import { liveLines, type ManifestLine } from '../lib/manifest.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
import { dayOf, runTied, sentence, year, type Item } from './tied.ts';

type Side = { text?: string; shows?: string; photographer?: string };
export type Berlin = {
  id: string; title?: string; accession?: string; denomination?: string; material?: string; weight?: string; diameter?: string; axis?: string;
  begin?: string; end?: string; date?: string; mint?: string; authority?: { q?: string; name?: string }; findspot?: string; findCountry?: string; comment?: string; url: string; avers: Side; revers: Side;
};

/** "7/8 n. Chr." and "25 v.-23 n. Chr." in English. A form that nobody read stops the tool. */
export function dateOf(text: string): string {
  const one = /^(\d+)(?:\/(\d+))? n\. Chr\.$/.exec(text);
  if (one) return `${one[1]}${one[2] ? `/${one[2]}` : ''} CE`;
  const two = /^(\d+) v\.\s*-\s*(\d+) n\. Chr\.$/.exec(text);
  if (two) return `${two[1]} BCE–${two[2]} CE`;
  throw new Error(`a date of Berlin that nobody read: "${text}"`);
}

/** The doubt about the place of the find is in the text of the catalogue, and the record says it. */
export const findDoubt = (comment: string | undefined): boolean => /Ksar-el-Kebir/.test(comment ?? '');

export function itemOf(c: Berlin, sides: { vs?: ManifestLine; rs?: ManifestLine }, line?: ManifestLine): Item {
  const issuer = c.authority?.q ? [{ q: c.authority.q }] : [];
  // The town alone: "Banasa (Colonia Iulia Valentia Banasa)".
  const town = c.findspot?.replace(/\s*\([^)]*\)$/, '');
  return {
    sid: c.id, title: c.title ?? '',
    fields: { holder: 'The Münzkabinett of Berlin', ...(c.findCountry ? { placeType: 'Found at', country: c.findCountry, city: town } : {}), issuers: issuer, mint: c.mint },
    make: (tie) => {
      const doubted = findDoubt(c.comment);
      return {
        // Both statements of the holder stand in the line: the place of the find (rule a) and the issuer (rule c).
        tie: `${tie.letter === 'a' ? `Found, as the catalogue gives it, at ${c.findspot}, ${c.findCountry}; issued` : 'Issued'} by Juba II; struck at ${c.mint}`,
        ...(tie.edge ? { placed: [{ ...tie.edge, ...(doubted ? { cert: 'the catalogue names Ksar el-Kebir too' } : {}) }] } : {}),
        // The German title is a name of the record; the label is built from the denomination and the date.
        dated: true, sid: c.id, url: c.url, title: `Denarius of Juba II, ${dateOf(c.date ?? '')}`, name: c.denomination?.replace(/\s*\(ANT\)$/, ''), kindText: { name: 'coin' }, medium: c.material,
        descText: sentence({ name: 'Denarius of Juba II of Mauretania', medium: c.material }, { where: `struck at ${c.mint}` }, 'the Münzkabinett of Berlin'), at: dayOf(line),
        dateText: dateOf(c.date ?? ''), begin: year(c.begin), end: year(c.end), accession: c.accession,
        dimensions: [c.diameter && `diameter ${c.diameter}`, c.weight && `weight ${c.weight}`, c.axis && `die axis ${c.axis}`].filter(Boolean).join(', '),
        ...(tie.edge ? { spot: { type: 'Found at', country: c.findCountry, sites: [c.findspot!] } } : {}),
        moreFacts: [
          { k: 'title of the holder', v: c.title!, lang: 'de' },
          { k: 'issued by', v: 'Juba II of Mauretania' },
          { k: 'struck at', v: c.mint! },
          ...(doubted ? [{ k: 'on the place of the find', v: 'The coin is from a hoard of 1907. The catalogue gives Banasa as the place in its field for it, and its text also names Ksar el-Kebir, the place that Regling gave in 1910.' }] : []),
          ...(c.avers.text ? [{ k: 'words on the front', v: c.avers.text }] : []), ...(c.revers.text ? [{ k: 'words on the back', v: c.revers.text }] : []),
        ],
        images: ([['vs', 'front', c.avers], ['rs', 'back', c.revers]] as const).filter(([k]) => sides[k]).map(([k, side, s]) => ({
          base: berlinBase(c.id, k), url: sides[k]!.source_url, licence: sides[k]!.license, sha256: sides[k]!.sha256, at: dayOf(sides[k]), label: `Denarius of Juba II, the ${side}`,
          credit: `Berlin, Münzkabinett der Staatlichen Museen, ${c.id}. Photograph by ${s.photographer}`,
        })),
      };
    },
  };
}

export function slim(d: any): Berlin {
  const mint = d.mint?.[0], auth = Object.values(d.linked_persons_corporations ?? {}).find((t: any) => t.type_name_en === 'Authority') as any;
  const person = auth ? Object.values(auth.items)[0] as any : undefined;
  const side = (s: any): Side => ({ text: s?.leg_text || undefined, shows: s?.image_description || undefined, photographer: s?.photographer?.photographer_name || undefined });
  return {
    id: d.ikmk_mds_id, title: d.title, accession: d.accession, denomination: d.nominal?.nominal_en, material: d.material?.material_name_en, weight: d.weight, diameter: d.diameter, axis: d.die_axis,
    begin: d.year_start, end: d.year_end, date: d.date_verbal, mint: mint?.mint_name, findspot: d.findspot?.findspot_name || undefined, findCountry: d.findspot?.country_name_en || undefined, comment: d.comment || undefined, url: d.permalink,
    ...(person ? { authority: { q: /Q\d+$/.exec(Object.keys(person.lod ?? {}).find((x) => x.includes('wikidata.org/')) ?? '')?.[0], name: person.last_name_en } } : {}), avers: side(d.avers), revers: side(d.revers),
  };
}

function main(): void {
  const dir = 'images/berlin-muenzkabinett/';
  const lines = liveLines([dir]);
  const { items, unreadable } = loadJsonFiles<Berlin>('berlin', new Map([...lines].filter(([p]) => p.endsWith('.json')).map(([p, l]) => [p, l.sha256!])), slim);
  if (!items.length) throw new Error('no live line for a coin of Berlin: set MUSEUM_RAW. Nothing was written.');
  const at = (id: string, end: string) => lines.get(`${dir}${id}/${id}${end}`);
  runTied({ key: 'berlin', source: 'source/berlin-muenzkabinett', holder: 'holder/muenzkabinett-berlin', by: 'ingest/objects-berlin', creditName: 'Münzkabinett der Staatlichen Museen zu Berlin', ids: 'label' },
    items.map(({ data }) => itemOf(data, { vs: at(data.id, '_vs.jpg'), rs: at(data.id, '_rs.jpg') }, at(data.id, '.json'))), lines.values(), unreadable);
}

if (import.meta.main) main();
