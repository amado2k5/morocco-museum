// The care notice (docs/editorial/frames.md, frame 4): one line before the account of a page that tells of painful
// history. The record carries the flag `care`, and `x.care` lists the kinds. The front part of an
// account names the same kinds (the check `care` compares the two); a story has them only there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import type { Rec } from '../../tools/ingest/lib/types.ts';
import { h, type Raw } from './html.ts';
import { t } from './strings.ts';

export const CARE_FLAG = 'care';
/** The kinds of the flag, in the order of the lines (schema/flags.json). */
export const CARE_KINDS = (JSON.parse(readFileSync(join(ROOT, 'schema', 'flags.json'), 'utf8')) as { flags: Record<string, { kinds?: string[] }> }).flags[CARE_FLAG]!.kinds!;

type Cared = Pick<Rec, 'flags' | 'x'>;
export const hasCare = (r: Pick<Rec, 'flags'>): boolean => Boolean(r.flags?.includes(CARE_FLAG));

/** What is wrong with the flag of a record, in words. */
export function careFaults(r: Cared): string[] {
  const kinds = r.x?.care;
  if (!hasCare(r)) return kinds === undefined ? [] : [`has "x.care" without the flag "${CARE_FLAG}"`];
  if (!Array.isArray(kinds) || !kinds.length) return [`has the flag "${CARE_FLAG}" and no list of its kinds in "x.care" (${CARE_KINDS.join(', ')})`];
  return kinds.filter((k) => !CARE_KINDS.includes(k as string)).map((k) => `has the unknown kind "${String(k)}" in "x.care"; the kinds are ${CARE_KINDS.join(', ')}`);
}

/** The kinds of the line "care: violence, famine" of a front part, or none. A kind that is not on the list stops the build with the name of the file. */
export function careOfFront(fields: ReadonlyMap<string, string>, file: string): string[] {
  const kinds = (fields.get(CARE_FLAG) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (kinds.length) for (const fault of careFaults({ flags: [CARE_FLAG], x: { care: kinds } })) throw new Error(`${file}: the front part ${fault}`);
  return kinds;
}

/** The notice of a record: one line for each kind, or nothing. A flag without a kind stops the build. */
export function careNotice(r: Cared | undefined): Raw | '' {
  if (!r || !hasCare(r)) return '';
  const faults = careFaults(r);
  if (faults.length) throw new Error(`a record ${faults.join('; ')}`);
  const kinds = r.x!.care as string[];
  return h`<div class="notice care" role="note">${CARE_KINDS.filter((k) => kinds.includes(k)).map((k) => h`<p>${t(`care.${k}`)}</p>`)}</div>`;
}
