// The records of the museum, for the question which media files may go to the bucket (tools/media/lib/withheld.ts). The checks
// ask much of this before an upload; this is the last look, at the moment of the upload, and it does not trust that a check ran.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords } from '../../ingest/lib/jsonl.ts';
import { MediaReview } from '../../ingest/lib/media-review.ts';
import { ROOT } from '../../ingest/lib/paths.ts';
import { readLinks, type LinkLine } from '../../ingest/lib/pictures.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { hiddenRule, uploadRule } from '../../media/lib/withheld.ts';

type Licences = Record<string, { copy?: boolean }>;
type Own = { records?: Iterable<Rec>; links?: Pick<LinkLine, 'id' | 'img'>[]; licences?: Licences; review?: MediaReview };
const ownLicences = (): Licences => JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Licences;

/**
 * Gives the reason why a key of the media index may not be uploaded, or nothing. Reads data/, derived/pictures/,
 * schema/licences.json and schema/media-review/. A test gives its own records, links, licences and list of looks.
 */
export function readUploadRule(own: Own = {}): (key: string) => string | undefined {
  return uploadRule(recordsOf(own), own.licences ?? ownLicences(), own.review ?? MediaReview.load());
}

/** The one list of what is hidden (`hiddenRule`), read from the same files: the reason why a key is a file of a hidden picture, or nothing. */
export function readHiddenRule(own: Own = {}): (key: string) => string | undefined {
  return hiddenRule(recordsOf(own), own.review ?? MediaReview.load());
}

/** The records with the picture links of derived/pictures/ beside their own pictures. */
function* recordsOf(own: Own): Generator<Rec> {
  const links = new Map<string, string[]>();
  for (const l of own.links ?? readLinks()) links.set(l.id, [...(links.get(l.id) ?? []), ...l.img]);
  for (const rec of own.records ?? allRecords()) {
    const more = links.get(rec.id);
    yield more ? { ...rec, img: [...(rec.img ?? []), ...more] } : rec;
  }
}
