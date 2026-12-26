// The seven halls and the search page. The home page is in home.ts.
import { claim, claims, counts } from '../lib/claims.ts';
import { h, join, num, raw, textOf, type Raw } from '../lib/html.ts';
import { holdings, keepersLine, keepersWords } from '../lib/holdings.ts';
import type { Out } from '../lib/out.ts';
import { byImportance, byName, byTime, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { openings } from '../lib/openings.ts';
import { cards, countHead, crumbs, faces, kindLabel, link, openingFigure } from './parts.ts';
import { listPages } from './lists.ts';
import { introOf } from '../lib/intros.ts';
import { CLASS_INDEX } from './record.ts';
import { sourceItems } from './source-items.ts';
import { chapterYears, page } from './shell.ts';
import { guides, peopleToStartWith } from '../lib/guides.ts';
import { AV_URL, pieces, shapes } from './av.ts';
import { LONG_VIEW } from '../lib/story.ts';
import { slideCount } from './story.ts';
import { findPlace, homePage, landsPanel, ways, type Way } from './home.ts';
import { turnsStrip } from './axes.ts';
import { doorsHall } from './doors.ts';
import { faiths, families, rulersByState, SCRIPTS_URL, scriptsPage, sourceLists } from './hall-lists.ts';
import { ATLAS_URL } from './atlas.ts';

/** A capital at the start of a line. "c." before a year stays small. */
const cap = (s: string) => (s.startsWith('c. ') ? s : s.charAt(0).toUpperCase() + s.slice(1));

/** The chapters as a full list: each with its years, its line and its number of records. */
export function chapterList(store: Store): Raw {
  return h`<ol class="chapters">${store.chapters.map((c) => h`<li><a href="/${c.id}/"><span class="n">${c.n}</span> <span class="t">${c.label}</span></a><span class="y">${cap(chapterYears(c))}</span><span class="d">${c.long}</span><span class="count">${num(store.inChapter.get(c.id)?.length ?? 0)}</span></li>`)}</ol>`;
}

function classWay(store: Store, cls: string, text: string | Raw): Way {
  const c = store.schema.classes[cls];
  // A class without a record shows its name alone: a nought says nothing, and the list says in a sentence that it is empty.
  return [CLASS_INDEX[cls], store.byClass.get(cls)?.length ? h`${cap(c.plural)} (${claim(store, `n:${cls}`)})` : cap(c.plural), text];
}

const isProvince = (p: R) => p.kind === 'province' || p.kind === 'prefecture';

/** The regions of the census list that the museum has a record of. The Land hall lists them under the heading "h-regions" when there is one. */
export const regionsOf = (store: Store): R[] => (store.byClass.get('place') ?? []).filter((p) => p.kind === 'region');

/** The stories of the Stories hall, in its order. The hall lists them for a class under the heading "h-teach" when there is one. */
export function storiesOf(store: Store): { all: R[]; shown: R[] } {
  const all = (store.byClass.get('story') ?? []).slice().sort(byImportance);
  return { all, shown: [...all.filter((s) => s.kind !== LONG_VIEW), ...all.filter((s) => s.kind === LONG_VIEW)] };
}

/**
 * The other ways to find a place: by its Arabic name, by its region and province, by its land. The way by region
 * leads to the list of the regions in the Land hall, so it is printed only when the hall has that list: a link
 * leads to a place that is built, or it is not there (the check `links` refuses it).
 */
export function placeWays(store: Store): Raw {
  const withArabic = (store.byClass.get('place') ?? []).filter((p) => p.names?.some((n) => n.lang === 'ar')).length;
  const byRegion: [string, string, string][] = regionsOf(store).length ? [['/land/#h-regions', t('land.way.regions'), t('land.way.regions.d')]] : [];
  return h`<section aria-labelledby="h-ways"><h2 id="h-ways">${t('land.ways')}</h2>${ways([
    ['/land/arabic/', t('land.way.arabic'), counts('land.way.arabic.d', withArabic)],
    ...byRegion,
    ['/land/#h-lands', t('land.way.lands'), t('land.way.lands.d')]])}</section>`;
}

/** The regions with their provinces and prefectures, each with the number of its communes and places. */
export function regionList(store: Store): Raw {
  const places = store.byClass.get('place') ?? [];
  const regions = places.filter((p) => p.kind === 'region').sort(byName);
  const provinces = places.filter(isProvince);
  const inProv = new Map<string, { communes: number; places: number }>();
  for (const p of places) {
    const key = typeof p.x?.prov === 'string' ? (p.x.prov as string) : '';
    if (!key || isProvince(p) || p.kind === 'region') continue;
    const c = inProv.get(key) ?? { communes: 0, places: 0 };
    if (p.kind === 'commune' || typeof p.x?.commune === 'string') c.communes++; else c.places++;
    inProv.set(key, c);
  }
  return h`<ol class="unit-list">${regions.map((region) => {
    const mine = provinces.filter((g) => g.x?.region === region.x?.region).sort(byName);
    return h`<li><h3>${link(region)}</h3><ul class="cards">${mine.map((g) => {
      const c = inProv.get(String(g.x?.prov ?? '')) ?? { communes: 0, places: 0 };
      const ar = g.names?.find((x) => x.lang === 'ar')?.t;
      const land = store.lands.find((l) => l.id === g.land);
      return h`<li class="card"${land ? h` data-q="${land.quarter}"` : ''}><a href="${g.url}">${g.label}</a>${ar ? h` <bdi lang="ar" dir="rtl">${ar}</bdi>` : ''}<span class="meta">${land ? h`<span class="tile"></span>${land.short} · ` : ''}${join([c.communes ? counts(c.communes === 1 ? 'land.unit.commune' : 'land.unit.communes', c.communes) : '', c.places ? counts(c.places === 1 ? 'land.unit.place' : 'land.unit.places', c.places) : ''], ', ')}</span></li>`;
    })}</ul></li>`;
  })}</ol>`;
}

/** The words of the search script. They are in the page, so the script holds no text of the interface. */
function searchStrings(): Record<string, string> {
  const keys = ['title', 'one', 'many', 'none', 'noneHelp', 'untitled', 'inProvince', 'short', 'failed', 'filter', 'all', 'more', 'moreLetters', 'similar', 'similarOnly', 'similarHelp', 'year', 'texts', 'textsHelp', 'textsSome', 'textsOnly', 'scope', 'scopeAll', 'scopeNone'];
  return Object.fromEntries(keys.map((k) => [k, t(`search.${k}`)]));
}

/** The classes that the search page can filter by, in the order of the halls, with their names. */
function searchClasses(store: Store): Record<string, string> {
  const order = ['place', 'monument', 'route', 'person', 'group', 'state', 'event', 'object', 'holder', 'work', 'source', 'topic', 'period', 'land', 'door', 'story'];
  const out: Record<string, string> = {};
  for (const cls of order) {
    const c = store.schema.classes[cls];
    if (c && c.page !== false && store.byClass.get(cls)?.length) out[cls] = c.plural.charAt(0).toUpperCase() + c.plural.slice(1);
  }
  return out;
}

// A hall lists the kinds of a class only when the class has more than one kind: the build makes the pages
// /<list>/kind/<kind>/ on the same condition (site/build.ts), and one kind alone is the list itself.
export function hallPages(store: Store, out: Out): number {
  let pages = 0;
  // Each hall can open with one large picture, chosen by hand (site/config/openings.json).
  const head = (id: string): Raw | '' => {
    const pic = openingFigure(store, openings().halls[id]);
    return pic ? h`<div class="hall-pic">${pic.html}</div>` : '';
  };
  const hall = (url: string, id: string, lede: string | Raw, body: Raw, extra: { desc?: string; scripts?: string[]; top?: Raw } = {}) => {
    const title = t(`nav.${id}`);
    const intro = introOf(url);
    out.page(url, page(store, { url, title, hall: id, desc: extra.desc ?? textOf(lede), layout: 'p-hall', scripts: extra.scripts },
      h`<div class="hall hall-${id}">${crumbs([])}<header class="hall-head"><div><h1>${title}</h1><p class="lede">${lede}</p>${extra.top ?? ''}</div>${head(id)}</header>${intro?.text ?? ''}${body}${intro ? intro.sources((notes) => sourceItems(store, notes)) : ''}</div>`));
    pages++;
  };

  pages += homePage(store, out);

  // Time.
  const states = (store.byClass.get('state') ?? []).slice().sort(byTime);
  hall('/time/', 'time', claims(store, 'hall.time.lede', 'n:chapters'),
    h`<section aria-labelledby="h-turns"><h2 id="h-turns">${t('home.turns')}</h2><p>${t('home.turns.lede')}</p>${turnsStrip(store)}</section>
<section aria-labelledby="h-chapters"><h2 id="h-chapters">${t('hall.time.chapters')}</h2>${chapterList(store)}</section>
<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.time.more')}</h2>${ways([
      classWay(store, 'state', t('hall.time.states')),
      classWay(store, 'event', t('hall.time.events')),
      ['/time/rulers/', t('hall.time.rulers'), t('hall.time.rulers.d')],
      ['/time/centuries/', t('hall.time.centuries'), t('hall.time.centuries.d')],
      ['/day/', t('cal.days.title'), t('hall.time.days.d')],
      ['/time/today/', t('cal.today.title', String(store.site.country?.name ?? '')), t('hall.time.today.d')],
      ['/surprise/', t('home.way.surprise'), t('home.way.surprise.d')]])}</section>
${states.length ? h`<section aria-labelledby="h-states">${countHead(2, t('hall.time.statesInOrder'), states.length, 'h-states')}${cards(store, states.slice(0, 100), { desc: false })}</section>` : ''}`);

  // Land.
  const regions = regionsOf(store);
  hall('/land/', 'land', claims(store, 'hall.land.lede', 'n:lands'),
    h`<section aria-labelledby="h-lands"><h2 id="h-lands">${t('home.lands')}</h2><p>${t('home.lands.lede')}</p>${landsPanel(store, { counts: true })}</section>
<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.land.more')}</h2>${ways([
      [ATLAS_URL, t('atlas.title'), t('hall.land.atlas')],
      classWay(store, 'place', t('hall.land.places')),
      ['/land/arabic/', t('land.way.arabic'), t('hall.land.arabic')],
      classWay(store, 'route', t('hall.land.routes'))])}</section>
${regions.length ? h`<section aria-labelledby="h-regions">${countHead(2, t('hall.land.regions'), regions.length, 'h-regions')}<p>${t('hall.land.regions.lede')}</p>${regionList(store)}</section>` : ''}`,
    { top: findPlace('q3') });

  // Doors.
  hall('/doors/', 'doors', t('hall.doors.lede'),
    h`${doorsHall(store)}<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.doors.more')}</h2>${ways([classWay(store, 'monument', t('hall.doors.monuments'))])}</section>`);

  // People.
  const people = store.byClass.get('person') ?? [];
  const occ = new Map<string, R[]>();
  for (const p of people) for (const f of p.facts ?? []) if (f.k === 'occupation' && typeof f.v === 'string') { const l = occ.get(f.v); if (l) l.push(p); else occ.set(f.v, [p]); }
  const occList = [...occ].filter(([, l]) => l.length >= 8).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  const occSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const seenSlug = new Set<string>();
  const occPages = occList.filter(([name]) => { const s = occSlug(name); if (!s || seenSlug.has(s)) return false; seenSlug.add(s); return true; });
  for (const [name, list] of occPages) {
    pages += listPages(store, out, { base: `/people/profession/${occSlug(name)}/`, title: t('hall.people.occ.title', name), items: list.slice().sort(byImportance),
      crumbs: [['/people/', t('nav.people')]], hall: 'people', intro: t('hall.people.occ.intro', name) });
  }
  const topPeople = peopleToStartWith(store);
  const groups = store.byClass.get('group') ?? [];
  const gk = new Map<string, number>();
  for (const x of groups) gk.set(x.kind, (gk.get(x.kind) ?? 0) + 1);
  const tally = (cls: string) => h`<ol class="tally">${store.chapters.map((c) => { const k = (store.inChapter.get(c.id) ?? []).filter((r) => r.cls === cls).length; return k ? h`<li><a href="/${c.id}/${k > 12 ? `${cls}/` : ''}">${c.label}</a> <span class="count">${num(k)}</span></li>` : ''; })}</ol>`;
  hall('/people/', 'people', t('hall.people.lede'),
    h`${topPeople.length ? h`<section aria-labelledby="h-top"><h2 id="h-top">${t('hall.people.wall')}</h2><p>${counts('people.wall.note', topPeople.length)}</p>${faces(store, topPeople)}</section>` : ''}
<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.people.more')}</h2>${ways([
      classWay(store, 'person', t('hall.people.persons')), classWay(store, 'group', t('hall.people.groups'))])}</section>
${rulersByState(store)}
${gk.size > 1 ? h`<section aria-labelledby="h-gk"><h2 id="h-gk">${t('hall.people.groupKinds')}</h2><ul class="tally">${[...gk].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, c]) => h`<li><a href="/people/groups/kind/${k}/">${cap(store.schema.kinds.group?.[k]?.[1] ?? k)}</a> <span class="count">${num(c)}</span></li>`)}</ul></section>` : ''}
${people.length ? h`<section aria-labelledby="h-chap"><h2 id="h-chap">${t('hall.byChapter')}</h2>${tally('person')}</section>` : ''}
${families(store)}
${faiths(store)}
${occPages.length ? h`<section aria-labelledby="h-occ"><h2 id="h-occ">${t('hall.people.occ')}</h2><ul class="tally">${occPages.slice(0, 120).map(([name, l]) => h`<li><a href="/people/profession/${occSlug(name)}/">${cap(name)}</a> <span class="count">${num(l.length)}</span></li>`)}</ul></section>` : ''}`);

  // Collection.
  const objects = store.byClass.get('object') ?? [];
  const held = holdings(store);
  const kinds = new Map<string, number>();
  for (const o of objects) kinds.set(o.kind, (kinds.get(o.kind) ?? 0) + 1);
  // "Far from home": the objects by the city that keeps them today.
  const cities = new Map<string, number>();
  for (const k of held.keepers) {
    const city = k.x.facts?.find((f) => f.k === 'city')?.v;
    const land = k.x.facts?.find((f) => f.k === 'country')?.v;
    if (typeof city === 'string') cities.set(`${city}${typeof land === 'string' ? `, ${land}` : ''}`, (cities.get(`${city}${typeof land === 'string' ? `, ${land}` : ''}`) ?? 0) + k.n);
  }
  hall('/collection/', 'collection', t('hall.collection.lede'),
    h`<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.collection.more')}</h2>${ways([
      classWay(store, 'object', t('hall.collection.objects')), classWay(store, 'holder', h`${keepersWords(held.holders, true)}.`),
      ...(shapes(store).length || pieces(store).length ? [[AV_URL, t('av.title'), t('av.door')] as [string, string, string]] : [])])}</section>
${objects.length ? '' : h`<p>${t('hall.collection.none')}</p>`}
${cities.size ? h`<section aria-labelledby="h-far"><h2 id="h-far">${t('hall.collection.far')}</h2><p>${t('hall.collection.far.lede')}</p><ul class="tally">${[...cities].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([city, c]) => h`<li>${city} <span class="count">${num(c)}</span></li>`)}</ul></section>` : ''}
${held.keepers.length ? h`<section aria-labelledby="h-hold"><h2 id="h-hold">${t('hall.collection.where')}</h2><p>${keepersLine(store)}</p><ul class="tally">${held.keepers.slice(0, 40).map((o) => h`<li>${link(o.x)} <span class="count">${num(o.n)}</span></li>`)}</ul></section>` : ''}
${kinds.size > 1 ? h`<section aria-labelledby="h-kinds"><h2 id="h-kinds">${t('hall.collection.kinds')}</h2><ul class="tally">${[...kinds].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, c]) => h`<li><a href="/collection/all/kind/${k}/">${cap(store.schema.kinds.object[k]?.[1] ?? k)}</a> <span class="count">${num(c)}</span></li>`)}</ul></section>` : ''}
${objects.length ? h`<section aria-labelledby="h-chap"><h2 id="h-chap">${t('hall.byChapter')}</h2>${tally('object')}</section>` : ''}`);

  // Library.
  const sources = store.byClass.get('source') ?? [];
  const sk = new Map<string, number>();
  for (const x of sources) sk.set(x.kind, (sk.get(x.kind) ?? 0) + 1);
  const lists = sourceLists(store, out);
  pages += lists.pages + scriptsPage(store, out);
  hall('/library/', 'library', t('hall.library.lede'),
    h`<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.library.more')}</h2>${ways([
      classWay(store, 'work', t('hall.library.works')),
      classWay(store, 'source', t('hall.library.sources')),
      [SCRIPTS_URL, t('scripts.title'), t('scripts.way')]])}</section>
${sk.size > 1 ? h`<section aria-labelledby="h-kinds"><h2 id="h-kinds">${t('hall.library.kinds')}</h2><ul class="tally">${[...sk].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, c]) => h`<li><a href="/library/sources/kind/${k}/">${cap(store.schema.kinds.source?.[k]?.[1] ?? k)}</a> <span class="count">${num(c)}</span></li>`)}</ul></section>` : ''}
${lists.html}`);

  // Stories.
  const { all: storyList, shown: stories } = storiesOf(store);
  const kindsOf = [...new Set(storyList.map((s) => s.kind))];
  const order = Object.keys(store.schema.kinds.story ?? {});
  const storyGroups = kindsOf.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((k) => ({ k, list: storyList.filter((s) => s.kind === k) }));
  for (const g of storyGroups) if (!store.schema.kinds.story?.[g.k]) throw new Error(`the Stories hall has no name for the kind "${g.k}" of ${g.list[0]!.id}`);
  const topics = store.byClass.get('topic') ?? [];
  const tk = new Map<string, number>();
  for (const x of topics) tk.set(x.kind, (tk.get(x.kind) ?? 0) + 1);
  hall('/stories/', 'stories', t('hall.stories.lede'),
    h`${storyGroups.map(({ k, list }) => h`<section aria-labelledby="h-${k}">${countHead(2, cap(store.schema.kinds.story[k]![1]), list.length, `h-${k}`)}${cards(store, list, { pic: k !== LONG_VIEW })}</section>`)}
${storyList.length ? '' : h`<p>${t('hall.stories.none')}</p>`}
<section aria-labelledby="h-more"><h2 id="h-more">${t('hall.stories.more')}</h2>${ways([classWay(store, 'topic', t('hall.stories.topics'))])}</section>
${tk.size > 1 ? h`<section aria-labelledby="h-kinds"><h2 id="h-kinds">${t('hall.stories.kinds')}</h2><ul class="tally">${[...tk].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, c]) => h`<li><a href="/stories/subjects/kind/${k}/">${cap(store.schema.kinds.topic[k]?.[1] ?? k)}</a> <span class="count">${num(c)}</span></li>`)}</ul></section>` : ''}
${stories.length ? h`<section class="teach" aria-labelledby="h-teach"><h2 id="h-teach">${t('story.teach')}</h2><p>${t('story.teach.lede')}</p><ul class="cards">${stories.map((s) => {
      return h`<li class="card"><a href="${s.url}show/">${s.label}</a><span class="meta">${kindLabel(store, s)} · ${t('story.teach.meta', num(slideCount(store, store.stories.get(s.slug)!)))}</span></li>`;
    })}</ul></section>` : ''}`);

  // Where to begin: the guides of the search page, all on one page that needs no script.
  const guideList = guides(store);
  out.page('/search/subjects/', page(store, { url: '/search/subjects/', title: t('guide.title'), hall: 'search', desc: t('guide.lede'), layout: 'p-list' },
    h`<div class="list-page">${crumbs([['/search/', t('search.title')]])}<header class="list-head"><h1>${t('guide.title')}</h1><p class="lede">${t('guide.lede')}</p></header>
${guideList.length ? h`<div class="guides">${guideList.map((g) => h`<section aria-labelledby="g-${g.slug}"><h2 id="g-${g.slug}">${g.title}</h2><ul class="plain">${g.links.map((l) => h`<li><a href="${l.url}">${l.label}</a>${l.hint ? h` <span class="meta">${l.hint}</span>` : ''}</li>`)}</ul></section>`)}</div>` : h`<p class="list-none">${t('guide.none')}</p>`}</div>`));
  pages++;
  // Search. The script fills the results; without it the page says so and points to the A–Z indexes.
  // A screen reader hears the short line `find-status` when an answer comes ("23 results for …"), and not the list:
  // the list is built again at every letter. The line is in the page from the start, as a live region must be.
  hall('/search/', 'search', t('hall.search.lede'),
    h`<form class="find find-big" action="/search/" role="search" aria-label="${t('find.name')}"><label for="q2">${t('find.name')}</label><div><input id="q2" name="q" type="search" autocomplete="off" spellcheck="false"><button type="submit">${t('find.button')}</button></div></form>
<p id="find-status" class="vh" role="status"></p>
<noscript><p class="find-off">${t('hall.search.noscript')}</p></noscript>
<div id="results" class="results" data-strings="${JSON.stringify(searchStrings())}" data-classes="${JSON.stringify(searchClasses(store))}"></div>
${guideList.length ? h`<section aria-labelledby="h-begin"><h2 id="h-begin">${t('guide.title')}</h2>${ways([['/search/subjects/', t('guide.title'), t('guide.door', num(guideList.length))]])}</section>` : ''}
<section class="nojs-search" aria-labelledby="h-az"><h2 id="h-az">${t('hall.search.az')}</h2><p>${t('hall.search.az.lede')}</p>${ways(
      ['place', 'person', 'group', 'monument', 'object', 'event', 'work', 'state', 'topic', 'route', 'source'].map((cls) => classWay(store, cls, '')))}</section>`, { scripts: ['/assets/search.js'] });
  return pages;
}
