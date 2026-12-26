// The ways through the People hall and the Library hall that are lists of the records themselves (decision D74): the rulers
// of each state in order, the families and the orders, the sources by language and by century of print, and the page that
// explains the three scripts. A part without a record is left out.
import { centuryName, centuryOf } from '../lib/dates.ts';
import { yearsWords } from '../lib/calendar.ts';
import { h, join, num, raw, type Raw } from '../lib/html.ts';
import type { Out } from '../lib/out.ts';
import { plateNames } from '../lib/plate.ts';
import { byImportance, byTime, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { tifinaghToLatin } from '../../tools/ingest/lib/tifinagh.ts';
import { cards, countHead, crumbs, foreign, langName, link } from './parts.ts';
import { listPages } from './lists.ts';
import { page } from './shell.ts';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
type Years = { from?: number; to?: number };

/** The rulers of a state in the order of their rule: the first year, then the last. One whose years no source gives stands at the end. */
export function rulersOfState(store: Pick<Store, 'byId'>, state: Pick<R, 'inb'>): { r: R; words: string }[] {
  const rows = state.inb.filter((e) => e[0] === 'ruler_of').map((e) => ({ r: store.byId.get(e[1]), q: (e[2] ?? {}) as Years })).filter((x): x is { r: R; q: Years } => x.r !== undefined);
  const at = (q: Years) => q.from ?? q.to ?? 9999;
  return rows.sort((a, b) => at(a.q) - at(b.q) || (a.q.to ?? 9999) - (b.q.to ?? 9999) || (a.r.id < b.r.id ? -1 : 1))
    .map(({ r, q }) => ({ r, words: q.from === undefined && q.to === undefined ? '' : yearsWords(q.from ?? q.to!, q.to ?? q.from!) }));
}

/** "Rulers by dynasty": each state of the museum that has a ruler, in the order of time, with its rulers. */
export function rulersByState(store: Store): Raw | '' {
  const states = (store.byClass.get('state') ?? []).slice().sort(byTime).map((s) => ({ s, rulers: rulersOfState(store, s) })).filter((x) => x.rulers.length);
  if (!states.length) return '';
  return h`<section aria-labelledby="h-rulers"><h2 id="h-rulers">${t('hall.people.rulers')}</h2><p class="tally-note">${t('hall.people.rulers.note')}</p>${states.map(({ s, rulers }) =>
    h`<h3>${link(s)} <span class="count">${num(rulers.length)}</span></h3><ol class="tally">${rulers.map(({ r, words }) => h`<li>${link(r)} <span class="y">${words || t('hall.people.rulers.undated')}</span></li>`)}</ol>`)}
<p class="more"><a href="/time/rulers/">${t('cal.rulers.all')}</a></p></section>`;
}

/** The kinds of group that one part of the People hall gathers. */
const FAMILIES = ['family', 'clan'];
const FAITHS = ['order', 'brotherhood', 'religious-community', 'community'];
const GROUPS_SHOWN = 24;
function groupsPart(store: Store, kinds: string[], id: string, title: string): Raw | '' {
  const list = (store.byClass.get('group') ?? []).filter((g) => kinds.includes(g.kind)).sort(byImportance);
  if (!list.length) return '';
  const rest = list.length > GROUPS_SHOWN ? h`<p class="more">${join(kinds.filter((k) => list.some((g) => g.kind === k)).map((k) => h`<a href="/people/groups/kind/${k}/">${cap(store.schema.kinds.group![k]![1])}</a>`), ' · ')}</p>` : '';
  return h`<section aria-labelledby="h-${id}">${countHead(2, title, list.length, `h-${id}`)}${cards(store, list.slice(0, GROUPS_SHOWN))}${rest}</section>`;
}
export const families = (store: Store): Raw | '' => groupsPart(store, FAMILIES, 'families', t('hall.people.families'));
export const faiths = (store: Store): Raw | '' => groupsPart(store, FAITHS, 'faiths', t('hall.people.faiths'));

/** The kinds of source that a press printed: only these have a century of print. */
const PRINTED = ['book', 'journal', 'article', 'map', 'newspaper', 'official-journal', 'encyclopedia', 'gazetteer', 'reference', 'thesis', 'treaty-collection'];
/** The codes of the languages of a source. One tool wrote the name of a language where the others wrote its code. */
const codes = (r: R): string[] => [...new Set((r.facts ?? []).filter((f) => f.k === 'language').flatMap((f) => String(f.v).split(/,\s*/)).map((v) => (v === 'English' ? 'en' : v)))];

/** The sources by language and by century of print: the groups, largest first and in the order of time. */
export function sourceGroups(store: Store): { languages: [string, R[]][]; centuries: [number, R[]][] } {
  const languages = new Map<string, R[]>(), centuries = new Map<number, R[]>();
  const put = <K>(m: Map<K, R[]>, k: K, r: R) => { const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); };
  for (const r of store.byClass.get('source') ?? []) {
    for (const c of codes(r)) if (/^[a-z]{2,3}$/.test(c)) put(languages, c, r);
    if (r.start && PRINTED.includes(r.kind)) put(centuries, centuryOf(r.start.y), r);
  }
  return {
    languages: [...languages].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)),
    centuries: [...centuries].sort((a, b) => a[0] - b[0]),
  };
}

/** The two parts of the Library hall, and the pages of their lists. */
export function sourceLists(store: Store, out: Out): { html: Raw; pages: number } {
  const { languages, centuries } = sourceGroups(store);
  const back: [string, string][] = [['/library/', t('nav.library')], ['/library/sources/', cap(store.schema.classes.source!.plural)]];
  let pages = 0;
  const list = (url: string, title: string, items: R[]) => { pages += listPages(store, out, { base: url, title, items: items.slice().sort(byTime), crumbs: back, hall: 'library' }); };
  for (const [code, items] of languages) list(`/library/sources/language/${code}/`, t('hall.library.language.title', langName(code)), items);
  for (const [c, items] of centuries) list(`/library/sources/century/${c}/`, t('hall.library.century.title', centuryName(c)), items);
  const html = h`${languages.length ? h`<section aria-labelledby="h-languages"><h2 id="h-languages">${t('hall.library.languages')}</h2><ul class="tally">${languages.map(([c, l]) =>
    h`<li><a href="/library/sources/language/${c}/">${langName(c)}</a> <span class="count">${num(l.length)}</span></li>`)}</ul></section>` : ''}
${centuries.length ? h`<section aria-labelledby="h-centuries"><h2 id="h-centuries">${t('hall.library.centuries')}</h2><p class="tally-note">${t('hall.library.centuries.note')}</p><ul class="tally">${centuries.map(([c, l]) =>
    h`<li><a href="/library/sources/century/${c}/">${cap(centuryName(c))}</a> <span class="count">${num(l.length)}</span></li>`)}</ul></section>` : ''}`;
  return { html, pages };
}

export const SCRIPTS_URL = '/library/scripts/';
const EXAMPLES = 6;
type Example = { r: R; form: Raw; latin?: Raw };

/** The examples of the page of the scripts: names that stand on record pages, the best-known places first. */
export function scriptExamples(store: Store): { ar: Example[]; tf: Example[]; he: Example[] } {
  const list = ['place', 'monument', 'person'].flatMap((cls) => (store.byClass.get(cls) ?? []).filter((r) => !r.below).sort(byImportance));
  const take = (of: (r: R) => Example | undefined): Example[] => list.map(of).filter((x): x is Example => x !== undefined).slice(0, EXAMPLES);
  return {
    ar: take((r) => { const n = plateNames(r).ar; return n?.tr ? { r, form: foreign(n.t, 'ar'), latin: h`<span lang="ar-Latn">${n.tr}</span>` } : undefined; }),
    tf: take((r) => { const n = plateNames(r).tf; return n ? { r, form: foreign(n.t, n.lang), latin: h`<span lang="ber-Latn">${n.tr ?? tifinaghToLatin(n.t)}</span>` } : undefined; }),
    he: take((r) => { const n = r.names?.find((x) => x.lang === 'he'); return n ? { r, form: foreign(n.t, 'he'), ...(n.tr ? { latin: h`<span lang="he-Latn">${n.tr}</span>` } : {}) } : undefined; }),
  };
}

/** "Three scripts": how the museum writes Arabic, Tifinagh and Hebrew, and what a romanised form is, with names from the records. */
export function scriptsPage(store: Store, out: Pick<Out, 'page'>): number {
  const ex = scriptExamples(store);
  const part = (id: 'ar' | 'tf' | 'he') => h`<section aria-labelledby="h-${id}"><h2 id="h-${id}">${t(`scripts.${id}`)}</h2><p>${t(`scripts.${id}.how`)}</p>${ex[id].length
    ? h`<div class="table-wrap"><table class="scripts"><thead><tr><th scope="col">${t('scripts.col.name')}</th><th scope="col">${t('scripts.col.latin')}</th><th scope="col">${t('scripts.col.record')}</th></tr></thead><tbody>${ex[id].map((e) =>
      h`<tr><td>${e.form}</td><td>${e.latin ?? ''}</td><td>${link(e.r)}</td></tr>`)}</tbody></table></div>` : h`<p>${t('scripts.none')}</p>`}</section>`;
  const body = h`<div class="list-page">${crumbs([['/library/', t('nav.library')]])}
<header class="list-head"><h1>${t('scripts.title')}</h1><p class="lede">${t('scripts.lede')}</p></header>
${part('ar')}
${part('tf')}
${part('he')}
<section aria-labelledby="h-latin"><h2 id="h-latin">${t('scripts.latin')}</h2><p>${t('scripts.latin.what')}</p><p>${t('scripts.latin.rule')}</p><p>${raw(t('scripts.latin.names'))}</p></section></div>`;
  out.page(SCRIPTS_URL, page(store, { url: SCRIPTS_URL, title: t('scripts.title'), hall: 'library', desc: t('scripts.lede'), layout: 'p-list' }, body));
  return 1;
}
