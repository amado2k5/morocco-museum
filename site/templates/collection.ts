// The lists of the collection: every object as a card, by chapter and by kind, 48 to a page, with the letters as the
// second way in; and the holders, each with its place, the number of its objects and its licence in plain words.
import { counts } from '../lib/claims.ts';
import { holdings } from '../lib/holdings.ts';
import { h, num, type Raw } from '../lib/html.ts';
import { licenceOf } from '../lib/licence.ts';
import type { Out } from '../lib/out.ts';
import { byImportance, byName, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { CLASS_INDEX } from '../lib/class-index.ts';
import { byLetter, letterPages, listPages, type ListOpts } from './lists.ts';
import { anchor, arabicName, foreign, kindLabel, link, rowsSection, thumb, years } from './parts.ts';

export const OBJECTS_A_PAGE = 48;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const factOf = (r: R, k: string): string | undefined => { const v = r.facts?.find((f) => f.k === k)?.v; return typeof v === 'string' && v.trim() ? v.trim() : undefined; };

/** The holder of an object, or nothing when no source names one. */
const holderOf = (store: Store, r: R): R | undefined => { const id = r.rel?.find((e) => e[0] === 'held_by')?.[1]; return id ? store.byId.get(id) : undefined; };

/**
 * One object: its picture when the museum shows it (thumb() gives none that is held back), the title of the holder, the
 * date in the holder's words, and the holder. A card without a picture is a plain card.
 */
export function objectCard(store: Store, r: R): Raw {
  const pic = thumb(store, r, 1);
  const ar = arabicName(r);
  const at = holderOf(store, r);
  return h`<li class="card obj${pic ? ' has-pic' : ''}">${pic}${anchor(r, r.label)}${ar ? h` ${foreign(ar, 'ar')}` : ''}<span class="meta">${[cap(kindLabel(store, r)), factOf(r, 'date') ?? years(r)].filter(Boolean).join(' · ')}</span>${at ? h`<span class="meta">${at.label}</span>` : ''}</li>`;
}
export const objectCards = (store: Store, list: R[]): Raw => h`<ul class="cards objs">${list.map((r) => objectCard(store, r))}</ul>`;

/** The objects of a page under the headings of their chapters. The list is in the order of the chapters. */
function underChapters(store: Store, list: R[]): Raw {
  const runs: { chapter?: string; items: R[] }[] = [];
  for (const r of list) { const last = runs.at(-1); if (last && last.chapter === r.chapter) last.items.push(r); else runs.push({ chapter: r.chapter, items: [r] }); }
  return h`${runs.map((run) => {
    const c = run.chapter ? store.byId.get(run.chapter) : undefined;
    const slug = c ? c.id.slice(c.id.indexOf('/') + 1) : 'none';
    return h`<section class="obj-run" aria-labelledby="h-c-${slug}"><h2 id="h-c-${slug}">${c ? link(c) : t('coll.noChapter')}</h2>${objectCards(store, run.items)}</section>`;
  })}`;
}

/** The way through a list by a group: "Marinids 5". */
const way = (id: string, title: string, rows: [string, string, number][]): Raw | '' => (rows.length > 1
  ? h`<section aria-labelledby="${id}"><h2 id="${id}">${title}</h2><ul class="tally">${rows.map(([url, label, n]) => h`<li><a href="${url}">${label}</a> <span class="count">${num(n)}</span></li>`)}</ul></section>` : '');

/** Every object: the first page with the ways by chapter, by kind and by letter, and one list for each. Returns the pages. */
export function objectLists(store: Store, out: Out): number {
  const base = CLASS_INDEX.object!;
  const all = store.byClass.get('object') ?? [];
  const order = new Map(store.chapters.map((c, i) => [c.id, i]));
  const at = (r: R): number => (r.chapter ? order.get(r.chapter) ?? 999 : 999);
  // In a chapter the objects with a picture come first, then the more important, then by name.
  const sort = (a: R, b: R): number => at(a) - at(b) || Number(!thumb(store, a)) - Number(!thumb(store, b)) || byImportance(a, b);
  const items = all.slice().sort(sort);
  const title = cap(store.schema.classes.object!.plural);
  const common: ListOpts = { base, title, items, hall: 'collection', crumbs: [['/collection/', t('nav.collection')]], per: OBJECTS_A_PAGE, body: (l) => objectCards(store, l) };
  const chapters = store.chapters.map((c) => [c, items.filter((r) => r.chapter === c.id)] as const).filter(([, l]) => l.length);
  const kinds = [...Map.groupBy(items, (r) => r.kind)].map(([kind, l]) => [kind, cap(store.schema.kinds.object?.[kind]?.[1] ?? kind), l] as const).sort((a, b) => b[2].length - a[2].length || (a[1] < b[1] ? -1 : 1));
  const chapterUrl = (id: string) => `${base}chapter/${id.slice(id.indexOf('/') + 1)}/`;
  const { nav } = byLetter(common);
  // The objects stand first; the ways in stand under them, and one line at the top leads there.
  const foot = h`<div class="ways-in">${way('h-by-chapter', t('coll.byChapter'), chapters.map(([c, l]) => [chapterUrl(c.id), c.label, l.length]))}${
    way('h-by-kind', t('coll.byKind'), kinds.map(([k, label, l]) => [`${base}kind/${k}/`, label, l.length]))}${
    nav ? h`<section aria-labelledby="h-by-letter"><h2 id="h-by-letter">${t('coll.byLetter')}</h2>${nav}</section>` : ''}</div>`;
  const jump = [...(chapters.length > 1 ? [['h-by-chapter', t('coll.byChapter')]] : []), ...(kinds.length > 1 ? [['h-by-kind', t('coll.byKind')]] : []), ...(nav ? [['h-by-letter', t('coll.byLetter')]] : [])];
  const top = h`${jump.length ? h`<p class="ways-jump">${jump.map(([id, label], i) => h`${i ? ' · ' : ''}<a href="#${id}">${label}</a>`)}</p>` : ''}`;
  let pages = listPages(store, out, { ...common, full: t('list.az', title), intro: t('coll.objects.intro'), top, body: (l) => underChapters(store, l), rows: h`${foot}${rowsSection(store, base)}` });
  pages += letterPages(store, out, common);
  const crumbs: [string, string][] = [...common.crumbs, [base, title]];
  for (const [c, l] of chapters) pages += listPages(store, out, { ...common, base: chapterUrl(c.id), title: t('coll.ofChapter', c.label), items: l, chapter: c.id, crumbs });
  if (kinds.length > 1) for (const [k, label, l] of kinds) pages += listPages(store, out, { ...common, base: `${base}kind/${k}/`, title: label, full: `${title}: ${label.charAt(0).toLowerCase()}${label.slice(1)}`, items: l, crumbs });
  return pages;
}

/** The licence of a holder's open material in plain words, from the source that its record names. */
export function holderLicence(store: Store, r: R): Raw | '' {
  const source = r.src.map((s) => store.byId.get(s.id)).find((x) => x?.lic);
  if (!source?.lic) return '';
  const lic = licenceOf(store, source);
  const key = `coll.licence.${source.lic}`;
  const known = ['cc0', 'pd', 'cc-by', 'cc-by-sa'].includes(source.lic);
  const name = lic ? (lic.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : h`${lic.label}`) : '';
  return h`${known ? h`${t(key)} ` : ''}${name}`;
}

/** The holders as rows: the name, the kind and the place, the number of objects, the licence. */
export function holderRows(store: Store): Raw {
  const n = new Map(holdings(store).keepers.map((k) => [k.x.id, k.n]));
  const list = (store.byClass.get('holder') ?? []).slice().sort((a, b) => (n.get(b.id) ?? 0) - (n.get(a.id) ?? 0) || byName(a, b));
  return h`<ul class="cards holders">${list.map((r) => {
    const place = [factOf(r, 'city'), factOf(r, 'country')].filter(Boolean).join(', ');
    const objects = n.get(r.id) ?? 0;
    const lic = holderLicence(store, r);
    return h`<li class="card">${link(r)}<span class="meta">${[cap(kindLabel(store, r)), place].filter(Boolean).join(' · ')}</span>${
      objects ? h`<p class="desc">${counts(objects === 1 ? 'coll.holder.object' : 'coll.holder.objects', objects)}</p>` : ''}${
      lic ? h`<p class="desc"><span class="k">${t('fig.licence')}:</span> ${lic}</p>` : ''}</li>`;
  })}</ul>`;
}

/** The page of the holders. The letters stand on it when there is more than one of them. */
export function holderLists(store: Store, out: Out): number {
  const base = CLASS_INDEX.holder!;
  const items = (store.byClass.get('holder') ?? []).slice().sort(byName);
  const title = cap(store.schema.classes.holder!.plural);
  const o: ListOpts = { base, title, items, hall: 'collection', crumbs: [['/collection/', t('nav.collection')]] };
  const { letters, nav } = byLetter(o);
  const pages = listPages(store, out, { ...o, per: Math.max(1, items.length), full: t('list.az', title), intro: t('coll.holders.intro'), top: letters.length > 1 && nav ? nav : undefined, body: () => holderRows(store), rows: rowsSection(store, base) });
  return pages + (letters.length > 1 ? letterPages(store, out, o) : 0);
}
