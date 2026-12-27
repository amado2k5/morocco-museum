// Works of the Walters Art Museum, Baltimore, from its open catalogue (CC0). The harvest holds no picture of it.
//   node tools/ingest/objects/walters.ts [--list]
import { readFileSync } from 'node:fs';
import { csvRows } from '../lib/csv.ts';
import { liveLines, rawFile, type ManifestLine } from '../lib/manifest.ts';
import type { TieFields } from '../lib/ties.ts';
import { dayOf, runTied, sentence, year, type Item } from './tied.ts';

type Row = Record<string, string>;
const HOLDER = 'The Walters Art Museum';
export const CATALOGUE = 'museums/walters/art.csv';

/** The fields of a row under the names that the rules read. The file gives a place and a maker as numbers of its own only, which name nothing. */
export const waltersFields = (r: Row): TieFields => ({
  holder: HOLDER, called: 'The Walters', culture: r.Culture, dynasty: r.Dynasty, reign: r.Reign, period: r.Period,
  title: r.Title, name: r.ObjectName, classification: r.Classification,
});

/** "oil paintings (visual works); panel paintings" is a term of a list of words: the first one, without its note in brackets. */
export const nameOf = (r: Row): string => (r.ObjectName ?? '').split(';')[0]!.replace(/\s*\([^)]*\)/g, '').trim();

export function itemOf(r: Row, line?: ManifestLine): Item {
  return {
    sid: r.ObjectID!, title: r.Title ?? '', text: r.Description, fields: waltersFields(r),
    make: (tie) => ({
      sid: r.ObjectID!, url: r.ResourceURL!, title: r.Title, name: nameOf(r), classification: r.Classification,
      kindText: { name: nameOf(r), title: r.Title }, medium: r.Medium,
      descText: sentence({ name: /painting/i.test(nameOf(r)) ? 'Painting' : r.Title, medium: r.Medium }, tie, 'the Walters Art Museum'), at: dayOf(line),
      dateText: r.DateText, ...(r.DateText ? { begin: year(r.DateBeginYear), end: year(r.DateEndYear) } : {}), culture: r.Culture,
      dimensions: r.Dimensions, accession: r.AccessionNumber, creditLine: r.CreditLine?.trim(), provenance: r.Provenance,
      moreFacts: r.Inscriptions ? [{ k: 'inscription', v: r.Inscriptions }] : [],
      ...(tie.letter === 'd' && r.Title ? { captions: [r.Title] } : {}), images: [],
    }),
  };
}

function main(): void {
  const lines = liveLines([CATALOGUE]);
  if (!lines.has(CATALOGUE)) throw new Error(`${CATALOGUE} has no live line in the manifests: set MUSEUM_RAW. Nothing was written.`);
  const items = csvRows(readFileSync(rawFile(CATALOGUE), 'utf8')).map((r) => itemOf(r, lines.get(CATALOGUE)));
  runTied({ key: 'walters', source: 'source/walters-art-museum-data', holder: 'holder/walters-art-museum', by: 'ingest/objects-walters', creditName: HOLDER, ids: 'label' }, items, lines.values());
}

if (import.meta.main) main();
