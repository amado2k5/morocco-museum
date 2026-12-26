// The records of the museum, for the question which media files may go to the bucket (tools/media/lib/withheld.ts). The checks
// ask much of this before an upload; this is the last look, at the moment of the upload, and it does not trust that a check ran.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords } from '../../ingest/lib/jsonl.ts';
import { MediaReview } from '../../ingest/lib/media-review.ts';
import { ROOT } from '../../ingest/lib/paths.ts';
import { readLinks, type LinkLine } from '../../ingest/lib/pictures.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { uploadRule } from '../../media/lib/withheld.ts';

type Licences = Record<string, { copy?: boolean }>;
const ownLicences = (): Licences => JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Licences;

/**
 * Gives the reason why a key of the media index may not be uploaded, or nothing. Reads data/, derived/pictures/,
 * schema/licences.json and schema/media-review/. A test gives its own records, links, licences and list of looks.
 */
export function readUploadRule(own: { records?: Iterable<Rec>; links?: Pick<LinkLine, 'id' | 'img'>[]; licences?: Licences; review?: MediaReview } = {}): (key: string) => string | undefined {
  const links = new Map<string, string[]>();
  for (const l of own.links ?? readLinks()) links.set(l.id, [...(links.get(l.id) ?? []), ...l.img]);
  const records = function* (): Generator<Rec> {
    for (const rec of own.records ?? allRecords()) {
      const more = links.get(rec.id);
      yield more ? { ...rec, img: [...(rec.img ?? []), ...more] } : rec;
    }
  };
  return uploadRule(records(), own.licences ?? ownLicences(), own.review ?? MediaReview.load());
}
