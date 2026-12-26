// The introductions of the halls and of the lists of a class: one cited text for a page, in content/en/list/<name>.md, with the
// front part of an account ("by:", "written:"). The name is the address of the page with "-" for "/": people.md,
// library-sources.md. A page without such a file says its one sentence of the strings.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { CLASS_INDEX } from './class-index.ts';
import { date } from './dates.ts';
import { h, raw, type Raw } from './html.ts';
import { leavesOf, Notes, prose, splitFront } from './prose.ts';
import type { Store } from './store.ts';
import { t } from './strings.ts';

export const LIST_DIR = 'content/en/list';
const HALLS = ['/people/', '/collection/', '/library/'];
export const introName = (url: string): string => url.replace(/^\/|\/$/g, '').replaceAll('/', '-');
/** The pages that can have an introduction, by the name of the file: the seven halls and the list of each class. */
export const INTRO_PAGES: ReadonlyMap<string, string> = new Map([...HALLS, ...Object.values(CLASS_INDEX)].map((u) => [introName(u), u]));

/** The names of the introductions that are written. */
export function introFiles(root = ROOT): string[] {
  const dir = join(root, LIST_DIR);
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => f.slice(0, -3)) : [];
}

export type Intro = { text: Raw; sources: (items: (notes: Notes) => Raw[]) => Raw };
/** The introduction of the page at `url`: its text, and the list of its sources for the foot of the page. */
export function introOf(url: string, root = ROOT): Intro | undefined {
  const name = introName(url);
  const file = `${LIST_DIR}/${name}.md`;
  if (!INTRO_PAGES.has(name) || !existsSync(join(root, file))) return undefined;
  const { front, body } = splitFront(readFileSync(join(root, file), 'utf8'), file, []);
  const cites = join(root, file.replace(/\.md$/, '.cites.json'));
  const notes = new Notes();
  const html = prose(body, notes, 1, leavesOf(existsSync(cites) ? readFileSync(cites, 'utf8') : null));
  if (!notes.list.length) throw new Error(`${file}: an introduction cites its sources, and this one cites none`);
  const who = [t('rec.written', front.by, date(front.written)), ...(front.revised ?? []).map((r) => t('rec.revised', r.by, date(r.on)))].join(' ');
  return {
    text: h`<div class="list-intro">${html}</div>`,
    sources: (items) => h`<section class="sources" aria-labelledby="h-sources"><h2 id="h-sources">${t('rec.sources')}</h2><ol class="src-list">${items(notes)}</ol><p class="written">${who} ${raw(`<a href="/about/method/">${h`${t('rec.written.how')}`.s}</a>.`)}</p></section>`,
  };
}
export const introsWritten = (_store: Store): { name: string; url: string }[] => introFiles().filter((n) => INTRO_PAGES.has(n)).map((name) => ({ name, url: INTRO_PAGES.get(name)! }));
