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
import { h, raw, type Raw } from '../lib/html.ts';
import { leavesOf, prose, splitFront, type Notes } from '../lib/prose.ts';
import type { R, Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';

const FILE = 'content/en/note/western-sahara.md';
/** The story that sets the positions side by side, when it is written. */
export const PERSPECTIVES = 'story/western-sahara-perspectives';

/** True when the page of a record carries the note. */
export function inTerritory(store: Store, r: Pick<R, 'flags' | 'land'>): boolean {
  if (r.flags?.includes('western-sahara')) return true;
  return false;
}

export function territoryNote(store: Store, notes: Notes): Raw {
  const file = join(ROOT, FILE);
  let sourced: Raw | '' = '';
  if (existsSync(file)) {
    const { front, body } = splitFront(readFileSync(file, 'utf8'), FILE);
    const cites = file.replace(/\.md$/, '.cites.json');
    const leaves = leavesOf(existsSync(cites) ? readFileSync(cites, 'utf8') : null);
    sourced = h`${prose(body, notes, 2, leaves)}<p class="written">${t('rec.written', front.by, date(front.written))} ${t('rec.written.check')}</p>`;
  }
  const story = store.byId.get(PERSPECTIVES);
  return h`<aside class="notice territory" aria-labelledby="h-territory"><h2 id="h-territory">${t('territory.title')}</h2>
<p>${t('territory.rule')}</p>${sourced || h`<p>${t('territory.pending')}</p>`}${story ? h`<p><a href="${story.url}">${t('territory.more')}</a></p>` : raw('')}</aside>`;
}
