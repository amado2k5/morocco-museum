// The numbered list of the sources of a page. It stands in a file of its own: every kind of page prints it, and a tool that
// measures the texts needs no page of a record for it.
import { IM_VERSIONS } from '../../tools/ingest/lib/im-version.ts';
import type { Src } from '../../tools/ingest/lib/types.ts';
import { dayWords } from '../lib/dates.ts';
import { h, type Raw } from '../lib/html.ts';
import { locWords, type Notes } from '../lib/prose.ts';
import { volumeAndPage } from '../lib/scan.ts';
import type { Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { link } from './parts.ts';

/** The day on which a source was read, or the version of islam.museum that a record was copied from. */
function readWords(at?: string): Raw | '' {
  if (!at) return '';
  const version = IM_VERSIONS[at];
  return h` <span class="derived">(${version ? t('src.version', dayWords(version)) : t('src.read', dayWords(at))})</span>`;
}

/** The numbered sources of a page, one list item for each: the name, the place in it, and the link to it. */
export function sourceItems(store: Store, notes: Notes): Raw[] {
  return notes.list.map((s: Src, i) => {
    const rec = store.byId.get(s.id);
    const name = rec ? link(rec) : s.id.replace(/^source\//, '');
    return h`<li id="src-${i + 1}">${name}${s.loc ? h`, <span class="loc">${volumeAndPage(s.loc) ? locWords(s.loc) : s.loc}</span>` : ''}${s.note ? h`. ${s.note}` : ''}${
      s.url ? h`. <a href="${s.url}" rel="external">See it at the source</a>` : ''}${readWords(s.at)}</li>`;
  });
}
