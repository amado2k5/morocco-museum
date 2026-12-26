// The hard block reaches further than the words of an entity (docs/content-safety.md). A person whose own name and
// description are clean can be a member, a founder or a leader of an organisation that the patterns of
// tools/safety/blocked.ts match. This module reads the statements while wikidata-compact.ts reads the harvest, and gives
// the ids of such entities. It gives ids and nothing else: no tool prints a name of them.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Raw = { id: string; labels?: Record<string, { value: string }>; descriptions?: Record<string, { value: string }>; aliases?: Record<string, { value: string }[]>; sitelinks?: Record<string, { title: string }>; claims?: Record<string, { rank?: string; mainsnak: { datavalue?: { value?: unknown } } }[]> };

/** On the member: member of, allegiance, military branch, affiliation, party, employer. */
export const OF = ['P463', 'P945', 'P241', 'P1416', 'P102', 'P108'];
/** On the organisation: founded by, chairperson, director, leader, board member. */
export const BY = ['P112', 'P488', 'P1037', 'P169', 'P3320'];

const targets = (e: Raw, props: string[]): string[] => props.flatMap((p) => (e.claims?.[p] ?? []).filter((c) => c.rank !== 'deprecated').flatMap((c) => {
  const id = (c.mainsnak.datavalue?.value as { id?: string } | undefined)?.id;
  return typeof id === 'string' ? [id] : [];
}));
/** Every word that the entity has in any language: labels, descriptions, other names and the titles of its articles. */
export const wordsOfEntity = (e: Raw): string => [
  ...Object.values(e.labels ?? {}).map((x) => x.value), ...Object.values(e.descriptions ?? {}).map((x) => x.value),
  ...Object.values(e.aliases ?? {}).flat().map((x) => x.value), ...Object.values(e.sitelinks ?? {}).map((x) => x.title),
].join(' \n ');

/** What no tool names: the ids of the readers, and with the work folder the ids and the names that the ingest dropped. */
export function blockedInWork(work: string, leaveOut: string[]): { ids: string[]; names: string[] } {
  const file = join(work, 'wd', 'blocked.json');
  const got = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as { dropped: string[]; tied: string[]; names?: string[] } : { dropped: [], tied: [] };
  return { ids: [...leaveOut, ...got.dropped, ...got.tied], names: got.names ?? [] };
}

export function blockedTies() {
  const dropped = new Set<string>(), tied = new Set<string>();
  const of = new Map<string, string[]>();
  const by = new Map<string, string[]>();
  const nameOf = new Map<string, string>();
  const note = (e: Raw) => { const n = e.labels?.en?.value; if (n) nameOf.set(e.id, n); const a = targets(e, OF), b = targets(e, BY); if (a.length) of.set(e.id, a); if (b.length) by.set(e.id, b); };
  return {
    /** An entity whose own words are blocked. */
    drop(e: Raw): void { dropped.add(e.id); note(e); },
    /** Any other entity; `blocked` says that its words in another language are. */
    read(e: Raw, blocked: boolean): void { if (blocked) tied.add(e.id); note(e); },
    /** The ids: one step from a blocked entity, and not further. */
    done(): { dropped: string[]; tied: string[]; names: string[] } {
      const bad = new Set([...dropped, ...tied]);
      for (const [id, list] of of) if (list.some((q) => bad.has(q))) tied.add(id);
      for (const [id, list] of by) if (bad.has(id)) for (const q of list) tied.add(q);
      for (const q of dropped) tied.delete(q);
      const order = (s: Set<string>) => [...s].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
      return { dropped: order(dropped), tied: order(tied), names: [...order(dropped), ...order(tied)].flatMap((q) => nameOf.get(q) ?? []) };
    },
  };
}
