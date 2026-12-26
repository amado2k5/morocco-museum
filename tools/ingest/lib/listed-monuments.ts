// The monuments that the museum takes by name (schema/listed-monuments.json): the rule sets of wikidata.ts reach a
// monument through its province and through the state of its time, and a cave of the first people has neither.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHAPTERS } from './chronology.ts';
import { ROOT } from './paths.ts';
import type { Src } from './types.ts';

export type ListedMonument = { wikidata: string; label: string; kind: string; /** The line under the name, where the statements give no more than the kind and the country. */ line?: string; chapter?: string; src?: Src; says?: string; img?: string[] };

/** What is wrong with the rows, in words. */
export function listedMonumentProblems(v: unknown): string[] {
  const list = (v as { monuments?: unknown } | null)?.monuments;
  if (!Array.isArray(list)) return ['"monuments" is not a list'];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of list as Partial<ListedMonument>[]) {
    const at = String(m?.wikidata);
    if (!/^Q\d+$/.test(m?.wikidata ?? '')) { out.push(`"${at}" is not the id of an entity`); continue; }
    if (seen.has(at)) out.push(`${at} stands twice`);
    seen.add(at);
    if (!m.label?.trim() || !m.kind?.trim()) out.push(`${at}: needs a label and a kind`);
    if (m.line !== undefined && !/^[A-Z].*\.$/.test(m.line)) out.push(`${at}: the line is no sentence (a capital first, a full stop last)`);
    if (m.chapter !== undefined) {
      if (!CHAPTERS.some((c) => c.id === m.chapter)) out.push(`${at}: "${m.chapter}" is no chapter`);
      if (!m.src?.id || !m.says?.trim()) out.push(`${at}: a chapter needs its source ("src") and the words of it ("says")`);
    }
    for (const i of m.img ?? []) if (!/^media\/commons-\d+$/.test(i)) out.push(`${at}: "${i}" is not the id of a Commons picture`);
  }
  return out;
}

export function listedMonuments(file = join(ROOT, 'schema', 'listed-monuments.json')): ListedMonument[] {
  const v = JSON.parse(readFileSync(file, 'utf8')) as { monuments: ListedMonument[] };
  const wrong = listedMonumentProblems(v);
  if (wrong.length) throw new Error(`schema/listed-monuments.json:\n  ${wrong.join('\n  ')}`);
  return v.monuments;
}
