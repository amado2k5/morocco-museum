// A plate is a separate raster extracted from a book on the shelf. Its manifest
// links back to the source PDF, and the review covers the exact extracted bytes.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORMAT } from '../media/lib/format.ts';
import { usablePictures } from '../media/lib/probe.ts';
import { widthsFor } from '../media/lib/widths.ts';
import { writeImports } from './lib/imports.ts';
import { allRecords, writeShards } from './lib/jsonl.ts';
import { liveLines, rawFile, type ManifestLine } from './lib/manifest.ts';
import { MediaReview } from './lib/media-review.ts';
import { ROOT } from './lib/paths.ts';
import type { Rec } from './lib/types.ts';

interface Plate {
  name: string;
  book: string;
  label: string;
  figure: number;
  leaf: number;
  credit: string;
}

const plates: Plate[] = JSON.parse(readFileSync(join(ROOT, 'schema/book-plates.json'), 'utf8')).plates;
const books = new Map([...allRecords(['source'])].map(book => [book.id, book]));
const files = liveLines();
const pictures = usablePictures();
const review = MediaReview.load();
const taken: ManifestLine[] = [];
const records: Rec[] = [];

for (const plate of plates) {
  const id = `media/book-plates-${plate.name}`;
  const base = `book-plates/${plate.name}`;
  const path = `images/${base}.png`;
  const line = files.get(path);
  const book = books.get(plate.book);
  const picture = pictures.get(base);
  const look = review.lineOf(id, line?.sha256);
  const parent = typeof line?.copied_from === 'string' ? files.get(line.copied_from) : undefined;
  if (!book || book.kind !== 'book' || !book.page || book.lic !== 'pd' ||
      !line || line.license_class !== 'pd' || !parent || parent.license_class !== 'pd' ||
      parent.source_id !== book.ext?.ia || line.source_url !== `${parent.source_url}#page=${plate.leaf}`) {
    throw new Error(`${id}: the plate needs a live public-domain book and the exact page of its PDF`);
  }
  if (!picture || picture.path !== path || !picture.ow || !picture.oh ||
      createHash('sha256').update(readFileSync(rawFile(path))).digest('hex') !== line.sha256 ||
      !look || look.say !== 'ok' || look.sha256 !== line.sha256) {
    throw new Error(`${id}: check the original file, the probe and the review`);
  }
  records.push({
    id, kind: 'image', label: plate.label, desc: look.shows,
    file: { base, w: widthsFor(picture.ow), ow: picture.ow, oh: picture.oh, fmt: FORMAT },
    lic: 'pd', credit: plate.credit, page: book.page,
    facts: [{ k: 'licence', v: 'Public domain', s: 0 }],
    src: [{ id: book.id, loc: `Figure ${plate.figure}, leaf ${plate.leaf}`, url: line.source_url }],
    x: { set: 'book-plates', sha256: line.sha256 },
    prov: { by: 'ingest/book-plates', v: 1 },
  });
  taken.push(line);
}
writeShards('media', 'book-plates', records);
writeImports('book-plates', taken);
