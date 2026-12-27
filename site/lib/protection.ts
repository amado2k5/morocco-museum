// What the official lists of protected sites say of the records (derived/protection.json, written by tools/ingest/lists.ts).
//
// The lists are under a licence adapted from the ODbL. Their facts are a layer over the records and never a part of data/: the
// loader lays it over the records for the pages, the open data of the records stay as they are, and the lists go out as a file of
// their own (data/protected-sites-odbl.jsonl.gz), with the notice of the licence.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProtectionRow } from '../../tools/ingest/lib/protected-sites.ts';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import type { Fact, Src } from '../../tools/ingest/lib/types.ts';
import { date } from './dates.ts';
import { listedPlaces, protectedOf } from './derived.ts';
import type { DateV } from '../../tools/ingest/lib/types.ts';

export type Protection = { v: 1; src: Src[]; rows: ProtectionRow[] };
export const LAYER_FILE = 'protected-sites-odbl.jsonl.gz';

/** "1962-12-07" of a list as a date of the museum; "1962" is a year. */
export function listDay(s: string): DateV {
  const [y, m, d] = s.split('-').map(Number);
  return { y: y!, ...(m ? { m } : {}), ...(d ? { d } : {}), p: d ? 'day' : m ? 'month' : 'year' } as DateV;
}
/** The one sentence about protection that the museum writes: an act and its date. */
export const protectionSentence = (r: Pick<ProtectionRow, 'kind' | 'act' | 'date'>): string => `${r.kind === 'classified' ? 'Classified' : 'Listed'} by ${r.act} of ${date(listDay(r.date))}`;

/** The layer. A file that does not keep its form stops the build. */
export function readProtection(root = ROOT): Protection {
  const path = join(root, 'derived', 'protection.json');
  if (!existsSync(path)) return { v: 1, src: [], rows: [] };
  const p = JSON.parse(readFileSync(path, 'utf8')) as Protection;
  const bad = (what: string): Error => new Error(`derived/protection.json: ${what}`);
  if (p.v !== 1 || !Array.isArray(p.src) || !Array.isArray(p.rows)) throw bad('the file needs "v": 1, "src" and "rows"');
  for (const r of p.rows) {
    if (!r.id || !r.ar || !r.act) throw bad(`${r.id}: a row needs the record, the Arabic name and the act`);
    if (r.kind !== 'classified' && r.kind !== 'listed') throw bad(`${r.id}: "${String(r.kind)}" is no kind of protection`);
    if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(r.date)) throw bad(`${r.id}: "${r.date}" is no date`);
    if (!p.src[r.s]) throw bad(`${r.id}: the row has no source`);
  }
  return p;
}

type Held = { id: string; src: Src[]; facts?: Fact[]; ownSrc?: number };
/** Lays the layer over the records. `ownSrc` says how many of the sources are the record's own: the others came with the layer. */
export function applyProtection(byId: Map<string, Held>, p: Protection): number {
  for (const row of p.rows) {
    const r = byId.get(row.id);
    if (!r) throw new Error(`derived/protection.json: there is no record ${row.id}. Run node tools/ingest/lists.ts`);
    r.ownSrc ??= r.src.length;
    let s = r.src.findIndex((x) => x.id === p.src[row.s]!.id && x.loc === p.src[row.s]!.loc);
    if (s < 0) { r.src = [...r.src, p.src[row.s]!]; s = r.src.length - 1; }
    r.facts = [...(r.facts ?? []), { k: 'protection', v: protectionSentence(row), s }, ...(row.gazette ? [{ k: 'gazette', v: `Bulletin officiel no. ${row.gazette}`, s }] : [])];
  }
  return p.rows.length;
}

/** The lines of the file of the layer: every protected site of the lists, with its record or with its province. */
export function layerLines(root = ROOT): object[] {
  const p = readProtection(root);
  return [
    ...p.rows.map((r) => ({ record: r.id, ar: r.ar, kind: r.kind, act: r.act, date: r.date, ...(r.gazette ? { gazette: r.gazette } : {}), list: p.src[r.s]!.loc })),
    ...listedPlaces('protected', root).flatMap((id) => { const f = protectedOf(id, root); return (f?.rows ?? []).map((r) => ({ province: id, ar: r.ar, kind: r.kind, act: r.act, date: r.date, list: f!.src[r.s ?? 0]!.loc })); }),
  ];
}
