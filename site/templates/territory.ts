// The standing note of every page that belongs to Western Sahara (the flag `western-sahara`, and the pages of the
// land from the Oued Noun to the Oued Eddahab). The first paragraph is the museum's own rule and needs no source:
// the history in full, the positions side by side, no verdict, and no boundary line without its source and date.
// The second part is a sourced text, content/en/note/western-sahara.md, with the record of the United Nations and
// the positions of Morocco and of the Polisario Front, each with its holder, its date and its source. While that
// text is not written, the notice says so in words, and the launch check (tools/check/launch.ts) stops a deploy to
// the public host. The built-site check `territory` holds that no page with the flag is built without the note.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { date } from '../lib/dates.ts';
import { h, join as joined, raw, type Raw } from '../lib/html.ts';
import { leavesOf, prose, splitFront, type Notes } from '../lib/prose.ts';
import type { R, Store } from '../lib/store.ts';
import type { Src } from '../../tools/ingest/lib/types.ts';
import { t } from '../lib/strings.ts';
import { link } from './parts.ts';

const FILE = 'content/en/note/western-sahara.md';
/** The story that sets the positions side by side, when it is written. */
export const PERSPECTIVES = 'story/western-sahara-perspectives';

const FLAG = 'western-sahara';
/** True when the page of a record carries the note. */
export function inTerritory(store: Store, r: Pick<R, 'flags' | 'land'>): boolean {
  if (r.flags?.includes(FLAG)) return true;
  return false;
}

/** The places that lie directly in each place (`located_in`), found once for a store. */
const HELD = new WeakMap<object, Map<string, R[]>>();
function heldBy(store: Pick<Store, 'byClass'>, id: string): R[] {
  let map = HELD.get(store);
  if (!map) {
    map = new Map();
    for (const p of store.byClass.get('place') ?? []) for (const [name, to] of p.rel ?? []) {
      if (name !== 'located_in') continue;
      const list = map.get(to);
      if (list) list.push(p); else map.set(to, [p]);
    }
    HELD.set(store, map);
  }
  return map.get(id) ?? [];
}

/**
 * The parts of a place that lie in the territory, when not all of it does: the places directly in it that carry the
 * flag, and for each whether it is itself only partly there. Empty when the whole place lies in the territory, as
 * far as the records say, or when no record says which part does. A place with no position says nothing.
 */
export function territoryParts(store: Pick<Store, 'byClass'>, r: Pick<R, 'id' | 'flags'>, seen: Set<string> = new Set()): { place: R; partly: boolean }[] {
  if (!r.flags?.includes(FLAG) || seen.has(r.id)) return [];
  seen.add(r.id);
  const held = heldBy(store, r.id).filter((p) => p.geo);
  const inside = held.filter((p) => p.flags?.includes(FLAG)).map((place) => ({ place, partly: territoryParts(store, place, seen).length > 0 }));
  const whole = inside.length === held.length && inside.every((x) => !x.partly);
  return whole ? [] : inside.sort((a, b) => a.place.label.localeCompare(b.place.label, 'en'));
}

const inWords = (parts: Raw[]): Raw => (parts.length < 2 ? parts[0] ?? raw('') : h`${joined(parts.slice(0, -1), ', ')} ${t('territory.and')} ${parts[parts.length - 1]}`);

export function territoryNote(store: Store, notes: Notes, r?: R): Raw {
  const file = join(ROOT, FILE);
  let sourced: Raw | '' = '';
  if (existsSync(file)) {
    const { front, body } = splitFront(readFileSync(file, 'utf8'), FILE);
    const cites = file.replace(/\.md$/, '.cites.json');
    const leaves = leavesOf(existsSync(cites) ? readFileSync(cites, 'utf8') : null);
    const who = [t('rec.written', front.by, date(front.written)), ...(front.revised ?? []).map((r) => t('rec.revised', r.by, date(r.on)))].join(' ');
    sourced = h`${prose(body, notes, 2, leaves)}<p class="written">${who} ${t('rec.written.check')}</p>`;
  }
  const story = store.byId.get(PERSPECTIVES);
  // A unit that lies on both sides: the note says by which rule it stands here, and which part of the unit it is about.
  // The line names the parallel as the museum's rule and claims nothing about the ground (decision D53).
  const parts = r ? territoryParts(store, r) : [];
  const part = parts.length
    ? h`<p class="territory-part">${t('territory.part', r!.label)} ${inWords(parts.map((x) => h`${x.partly ? `${t('territory.part.of')} ` : ''}${link(x.place)}`))}. ${t('territory.part.rest')}</p>`
    : raw('');
  return h`<aside class="notice territory" aria-labelledby="h-territory"><h2 id="h-territory">${t(r ? 'territory.title' : 'territory.title.named')}</h2>
${part}<p>${t('territory.rule')}</p>${sourced || h`<p>${t('territory.pending')}</p>`}${story ? h`<p><a href="${story.url}">${t('territory.more')}</a></p>` : raw('')}</aside>`;
}

/** The card that sets the positions on Ceuta, Melilla and the smaller places side by side, when it is written. */
export const SPANISH_CARD = 'story/ceuta-and-melilla-perspectives';
/** The sources of the three sentences on the Spanish places (schema/frames.json), in their order. */
export const spanishSources = (): Src[] => (JSON.parse(readFileSync(join(ROOT, 'schema', 'frames.json'), 'utf8')) as { spanish_city: Src[] }).spanish_city;

/** The note of the flag `spanish-city`: three sentences, each with its source, and a link to the card (frame 3). */
export function spanishNote(store: Pick<Store, 'byId'>, notes: Notes, r: Pick<R, 'flags'>, sources: Src[] = spanishSources()): Raw | '' {
  if (!r.flags?.includes('spanish-city')) return '';
  const card = store.byId.get(SPANISH_CARD);
  return h`<aside class="notice territory" aria-labelledby="h-spanish"><h2 id="h-spanish">${t('territory.spanish.title')}</h2>
<p>${[1, 2, 3].map((n) => h`${n > 1 ? ' ' : ''}${t(`territory.spanish.${n}`)}${sources[n - 1] ? notes.mark(sources[n - 1]!) : ''}`)}</p>${card ? h`<p><a href="${card.url}">${t('territory.spanish.more')}</a></p>` : raw('')}</aside>`;
}

/** The clause of a tie inside a sentence: "The Marinid Sultanate took part." gives "the Marinid Sultanate took part". */
export const clause = (tie: string): string => tie.replace(/\.$/, '').replace(/^(?:The|A|An|It|Its) /, (w) => w.toLowerCase());
/** The note of the flag `outside`: the state of today, and the tie in one clause (frame 3). */
export function outsideNote(r: Pick<R, 'flags' | 'x' | 'tie'>): Raw | '' {
  if (!r.flags?.includes('outside') || typeof r.x?.today !== 'string' || !r.tie) return '';
  return h`<aside class="notice territory" aria-labelledby="h-outside"><h2 id="h-outside">${t('territory.outside.title')}</h2>
<p>${t('territory.outside', r.x.today, clause(r.tie))}</p></aside>`;
}
