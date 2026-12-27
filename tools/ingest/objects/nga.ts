// Works of the National Gallery of Art, Washington, from its open data and its open pictures (CC0).
//   node tools/ingest/objects/nga.ts [--list]
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { liveLines, rawFile, type ManifestLine } from '../lib/manifest.ts';
import { parseCsv } from '../lib/rawcache.ts';
import { ngaBase } from '../../media/lib/originals.ts';
import type { PersonIn } from './lib.ts';
import { dayOf, runTied, sentence, year, type Item } from './tied.ts';

export type Nga = Record<'objectid' | 'accessionnum' | 'title' | 'displaydate' | 'beginyear' | 'endyear' | 'medium' | 'dimensions' | 'inscription' | 'provenancetext' | 'attribution' | 'creditline' | 'classification' | 'subclassification' | 'wikidataid', string>;
type Row = Record<string, string>;

/** The rows of a table by the names of its first line. A row with another number of cells stops the tool. */
export function table(text: string): Row[] {
  const [head, ...rows] = parseCsv(text);
  return rows.filter((r) => r.length > 1 || r[0]).map((r, i) => {
    if (r.length !== head!.length) throw new Error(`row ${i + 2} has ${r.length} cells and the head has ${head!.length}`);
    return Object.fromEntries(head!.map((k, j) => [k, r[j]!]));
  });
}

/**
 * The address of a page of the gallery, by the pattern that Wikidata keeps for the number of a work there (P4683, the
 * preferred one). The data of the gallery has no address of its own.
 */
export const pageOf = (id: string): string => `https://www.nga.gov/collection/art-object-page.${id}.html`;

/**
 * The gallery names no country and no place. ("Place Executed" stands on one row, a stoneware jar from "Mogador": a
 * town in the United States has nearly that name and made stoneware, so the term is not read.) The title decides, rule d.
 */
export function itemOf(o: Nga, people: PersonIn[], images: ManifestLine[], line?: ManifestLine): Item {
  // "Volume Photograph" and "Portfolio Print": the first word says how it is bound.
  // An album whose pages are empty is no photograph.
  const album = /^bound volume/i.test(o.medium);
  const what = /Volume|Portfolio|Index/.test(o.classification) && o.subclassification ? o.subclassification : o.classification;
  return {
    sid: o.objectid, title: o.title,
    fields: { holder: 'The National Gallery of Art', title: o.title, classification: what },
    make: () => ({
      sid: o.objectid, url: pageOf(o.objectid), wikidata: /^Q\d+$/.exec(o.wikidataid)?.[0], title: o.title, name: what, classification: o.classification,
      provenance: o.provenancetext, kindText: { name: album ? 'book' : what, title: album ? undefined : o.title }, medium: o.medium, descText: sentence({ name: album ? 'Volume' : what, medium: o.medium, people }, {}, 'the National Gallery of Art, Washington'), at: dayOf(line),
      // Where the gallery prints no date, its two years are those of the life of the artist.
      dateText: o.displaydate, ...(o.displaydate ? { begin: year(o.beginyear), end: year(o.endyear) } : {}), dimensions: o.dimensions, accession: o.accessionnum, creditLine: o.creditline, people,
      captions: [o.title], moreFacts: o.inscription ? [{ k: 'inscription', v: o.inscription }] : [],
      images: images.map((l) => ({ base: ngaBase(o.objectid, basename(l.local_path)), url: l.source_url, licence: l.license, sha256: l.sha256, at: dayOf(l) })),
    }),
  };
}

function main(): void {
  const lines = liveLines(['datasets/nga/', 'images/nga/']);
  const read = (name: string): Row[] => {
    const path = `datasets/nga/${name}.csv`;
    if (!lines.has(path)) throw new Error(`${path} has no live line in the manifests: set MUSEUM_RAW. Nothing was written.`);
    return table(readFileSync(rawFile(path), 'utf8'));
  };
  const names = new Map<string, Row[]>();
  for (const r of read('objects_constituents')) if (r.roletype === 'artist') names.set(r.objectid!, [...(names.get(r.objectid!) ?? []), r]);
  // Only an open picture is used (`openaccess`), with the line of its file.
  const open = read('published_images').filter((r) => r.openaccess === '1').sort((a, b) => Number(a.sequence) - Number(b.sequence));
  const items = (read('objects') as Nga[]).map((o) => itemOf(o, peopleOf(o, names.get(o.objectid) ?? []),
    open.filter((r) => r.depictstmsobjectid === o.objectid).map((r) => lines.get(`images/nga/${o.objectid}/${r.uuid}.jpg`)).filter((l): l is ManifestLine => Boolean(l)), lines.get('datasets/nga/objects.csv')));
  runTied({ key: 'nga', source: 'source/national-gallery-of-art-open-data', holder: 'holder/national-gallery-of-art', by: 'ingest/objects-nga', creditName: 'National Gallery of Art, Washington', ids: 'label' }, items, lines.values());
}

/**
 * The rows of the people have a number and no name in the harvest. The line of the gallery for the whole work has the
 * names ("William Combe after Thomas Rowlandson"), so the maker is that line, in its words.
 */
export function peopleOf(o: Pick<Nga, 'attribution'>, _rows: Row[]): PersonIn[] {
  return o.attribution && !/^(?:unknown|anonymous)\b/i.test(o.attribution) ? [{ name: o.attribution, role: 'artist' }] : [];
}

if (import.meta.main) main();
