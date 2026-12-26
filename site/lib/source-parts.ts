// Parts of a scan that are a work of their own (schema/source-parts.json). A scan of an old chronicle can hold a
// modern translation or a modern study in the same volume: a citation of such a page must name its author.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type SourcePart = { in: string; v: string; pages?: [number, number]; as: string; words: string; url?: string };
let parts: SourcePart[] | undefined;
export function sourceParts(): SourcePart[] {
  parts ??= (JSON.parse(readFileSync(join(resolve(import.meta.dirname, '..', '..'), 'schema', 'source-parts.json'), 'utf8')) as { parts: SourcePart[] }).parts;
  return parts;
}

/** The work that stands on a page of a scan, with the words and the address of the place; nothing for any other page. */
export function partAt(id: string, vol: string | number | undefined, page: number, list: SourcePart[] = sourceParts()): { id: string; loc: string; url?: string } | undefined {
  const x = list.find((q) => q.in === id && q.v === String(vol ?? '') && (!q.pages || (page >= q.pages[0] && page <= q.pages[1])));
  return x && { id: x.as, loc: x.words.replace('{p}', String(page)), ...(x.url ? { url: x.url.replace('{p}', String(page)) } : {}) };
}
