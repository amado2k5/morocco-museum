// The home page: the name in three scripts, "Find your place", the eight doors, the Turns, the fourteen lands,
// this day, the stories and the halls. Design: docs/engineering/03-design-system.md, section 8.
import { tifinaghToLatin } from '../../tools/ingest/lib/tifinagh.ts';
import { h, num, raw, type Raw } from '../lib/html.ts';
import { holdingsLine } from '../lib/holdings.ts';
import type { Out } from '../lib/out.ts';
import { byImportance, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { tileMap } from '../lib/turns.ts';
import { turnsStrip } from './axes.ts';
import { rosette } from './doors.ts';
import { cards, foreign } from './parts.ts';
import { page } from './shell.ts';

export function ways(items: [string, string, string][]): Raw {
  return h`<ul class="ways">${items.map(([href, title, text]) => h`<li><a href="${href}">${title}</a><span class="d">${text}</span></li>`)}</ul>`;
}

/** The fourteen lands by quarter, beside the tile map with every land filled. */
export function landsPanel(store: Store, opts: { counts?: boolean } = {}): Raw {
  const all = new Set(store.lands.map((l) => l.id));
  return h`<div class="lands-panel">${tileMap(store, { on: all, cls: 'tm-big', label: t('lands.map.alt') })}<div class="lands-list">${store.quarters.map((q) => {
    const lands = store.lands.filter((l) => l.quarter === q.id);
    return h`<section data-q="${q.id}"><h3><span class="tile"></span>${q.label}</h3><ul>${lands.map((l) =>
      h`<li><a href="/${l.id}/">${l.label}</a>${opts.counts ? h` <span class="count">${num(store.inLand.get(l.id)?.length ?? 0)}</span>` : ''}<span class="d">${l.note}</span></li>`)}</ul></section>`;
  })}</div></div>`;
}

/** The field of "Find your place". Without a script it sends the words to the search page. */
export function findPlace(id: string): Raw {
  return h`<form class="find find-big" action="/search/" role="search" aria-label="${t('find.place.name')}"><label for="${id}">${t('find.place.label')}</label>
<div><input id="${id}" name="q" type="search" placeholder="${t('find.place.placeholder')}" autocomplete="off" spellcheck="false" aria-describedby="${id}-hint"><input type="hidden" name="in" value="place"><button type="submit">${t('find.place.button')}</button></div>
<p class="find-hint" id="${id}-hint">${raw(t('find.place.hint'))}</p></form>`;
}

export function homePage(store: Store, out: Out): number {
  const n = (cls: string) => store.byClass.get(cls)?.length ?? 0;
  // "4 states and dynasties, 1 event": the word is the singular for one, and a class without a record is not named.
  const counted = (...classes: string[]): string[] => classes.filter((cls) => n(cls) > 0).map((cls) => `${num(n(cls))} ${n(cls) === 1 ? store.schema.classes[cls]!.label : store.schema.classes[cls]!.plural}`);
  const and = (...classes: string[]): string => counted(...classes).map((x) => `, ${x}`).join('');
  const alone = (...classes: string[]): string => { const list = counted(...classes).join(', '); return list ? `${list}.` : ''; };
  const country = String(store.site.country?.name ?? '');
  // The name of the country in Arabic and in Tifinagh, each with its Latin form beside it. The Latin form of the
  // Arabic is the one that the configuration holds from a source; the Latin form of the Tifinagh is computed.
  const mark = store.site.mark as { ar?: string; ar_latn?: string; zgh?: string } | undefined;
  const latin = mark?.zgh ? tifinaghToLatin(mark.zgh) : undefined;
  const stories = [...(store.byClass.get('story') ?? [])].sort(byImportance).slice(0, 6);
  // "Teach a class" leads to the list of the stories as slides in the Stories hall. The hall has that list only when
  // the museum has a story, so the way is printed only then: no link leads to a place that is not built.
  const teach: [string, string, string][] = store.byClass.get('story')?.length ? [['/stories/#h-teach', t('story.teach'), t('home.way.teach.d')]] : [];
  const section = (id: string, title: string, body: Raw, cls = ''): Raw => h`<section${cls ? raw(` class="${cls}"`) : ''} aria-labelledby="h-${id}"><h2 id="h-${id}">${title}</h2>${body}</section>`;

  const body = h`<div class="home">
<header class="home-head">
<h1><span class="h-name">${country}</span> <span class="h-sub">${t('mark.sub')}</span></h1>
${mark?.ar || mark?.zgh ? h`<p class="home-scripts">${mark.ar ? h`<span class="h-form">${foreign(mark.ar, 'ar')}${mark.ar_latn ? h` <span class="lg" lang="ar-Latn">${mark.ar_latn}</span>` : ''}</span>` : ''}${
    mark.zgh ? h` <span class="h-form"><bdi lang="zgh" dir="ltr">${mark.zgh}</bdi>${latin ? h` <span class="lg" lang="ber-Latn">${latin}</span>` : ''}</span>` : ''}</p>` : ''}
<p class="lede">${store.site.tagline}</p>
${findPlace('q2')}
</header>
${section('doors', t('home.doors'), h`<p>${t('home.doors.lede', num(store.doors.length))}</p>${rosette(store)}`, 'home-doors')}
${section('turns', t('home.turns'), h`<p>${t('home.turns.lede')}</p>${turnsStrip(store)}`, 'home-turns')}
${section('lands', t('home.lands'), h`<p>${t('home.lands.lede')}</p>${landsPanel(store)}`, 'home-lands')}
${section('today', t('cal.today.title', country), h`<div data-today><p>${t('home.today.lede')}</p><p class="more"><a href="/day/">${t('cal.days.title')}</a></p></div>`, 'home-today')}
${stories.length ? section('stories', t('home.stories'), h`${cards(store, stories, { pic: true })}<p class="more"><a href="/stories/">${t('home.stories.all')}</a></p>`) : ''}
${section('ways', t('home.ways'), ways([
    ['/land/', t('home.way.place'), t('home.way.place.d')],
    ['/time/', t('home.way.time'), t('home.way.time.d', store.chapters.length)],
    ['/collection/', t('home.way.objects'), t('home.way.objects.d')],
    ...teach,
    ['/connections/', t('home.way.graph'), t('home.way.graph.d')],
    ['/surprise/', t('home.way.surprise'), t('home.way.surprise.d')],
    ['/about/data/', t('home.way.data'), t('home.way.data.d')]]), 'home-ways')}
${section('halls', t('home.halls'), ways([
    ['/time/', t('nav.time'), t('home.hall.time', store.chapters.length, and('state', 'event'))],
    ['/land/', t('nav.land'), t('home.hall.land', store.lands.length, and('place', 'route'))],
    ['/doors/', t('nav.doors'), t('home.hall.doors', store.doors.length, and('monument'))],
    ['/people/', t('nav.people'), alone('person', 'group')],
    ['/collection/', t('nav.collection'), `${holdingsLine(store)}.`],
    ['/library/', t('nav.library'), alone('work', 'source')],
    ['/stories/', t('nav.stories'), t('home.hall.stories')]]), 'home-halls')}</div>`;
  // In Room mode the right arrow starts the walk through the chapters, from the first one.
  const first = store.chapters[0];
  out.page('/', page(store, { url: '/', title: store.site.title, desc: store.site.tagline, layout: 'p-home', scripts: ['/assets/home.js'],
    ...(first ? { next: { url: `/${first.id}/`, title: t('home.walk') } } : {}) }, body));
  return 1;
}
