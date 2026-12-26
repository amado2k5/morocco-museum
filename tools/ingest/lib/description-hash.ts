// The fingerprint of the stored English description of an entity of Wikidata, in the record that is made from it
// (decision D77, target T7). The descriptions themselves are not in git, so CI could not see that a line "In one line" is a
// copy of one. The record carries the SHA-256 of the trimmed description (`x.dh`), and the check `ledes` compares the
// hashes anywhere. An entity without an English description gives the hash of the empty text: the tool has looked.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonl } from './jsonl.ts';
import { WORK } from './paths.ts';
import type { Rec } from './types.ts';

export const descriptionHash = (text: string): string => createHash('sha256').update(text.trim(), 'utf8').digest('hex');

/** The entity that a record is made from: it names it, and cites Wikidata. A record of islam.museum is never edited here (decision D73). */
export function entityOf(r: Pick<Rec, 'ext' | 'src' | 'own'>): string | undefined {
  return r.own !== 'im' && (r.src ?? []).some((s) => s.id === 'source/wikidata') ? r.ext?.wikidata : undefined;
}

/** The hash for a line that is given its description; nothing else of the record changes. An entity that is not stored gives none. */
export function withHash<T extends Rec>(r: T, stored: ReadonlyMap<string, string>): T {
  const q = entityOf(r);
  const text = q === undefined ? undefined : stored.get(q);
  return text === undefined ? r : { ...r, x: { ...r.x, dh: descriptionHash(text) } };
}

/**
 * A line of the stored Wikidata, in either of its two forms: the copy of the work (`q`, `den`), and the copy of the harvest and of the
 * repository (`id`, and `description` with a text for each language).
 */
export type StoredEntity = { q?: string; den?: string; id?: string; description?: string | { en?: string } | null };
export const entityLine = (e: StoredEntity): { q: string; text: string } => ({ q: e.q ?? e.id ?? '', text: e.den ?? (typeof e.description === 'string' ? e.description : e.description?.en) ?? '' });

/** The stored entities that are asked for, each with its English description or an empty text. Undefined: the store is not on this machine. */
export function storedDescriptions(wanted: ReadonlySet<string>, file = join(WORK, 'wd', 'compact.jsonl')): Map<string, string> | undefined {
  if (!existsSync(file)) return undefined;
  const out = new Map<string, string>();
  for (const line of readJsonl<StoredEntity>(file)) { const e = entityLine(line); if (wanted.has(e.q)) out.set(e.q, e.text); }
  return out;
}

/** The records of an ingest, each with its hash where the store is there. */
export function withHashes(recs: Rec[], file?: string): Rec[] {
  const wanted = new Set(recs.map(entityOf).filter((q): q is string => q !== undefined));
  const stored = wanted.size ? storedDescriptions(wanted, file) : undefined;
  return stored ? recs.map((r) => withHash(r, stored)) : recs;
}
