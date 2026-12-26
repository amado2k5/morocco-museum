// The eight doors: a medina, a kasbah, a mellah, a zawiya, a ksar, a souk, an agadir and a harbour. Each door is a
// way into the whole history through one kind of place. The rosette draws them as the eight points of the star.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { careNotice } from '../lib/care.ts';
import { h, num, raw, type Raw } from '../lib/html.ts';
import type { Out } from '../lib/out.ts';
import { openings } from '../lib/openings.ts';
import { accountSection, Notes } from '../lib/prose.ts';
import { byImportance, type Door, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { partsOf } from '../lib/texts.ts';
import { crossingLine, landName } from './axes.ts';
import { cards, countHead, crumbs, foreign, openingFigure } from './parts.ts';
import { listPages } from './lists.ts';
import { sourceItems } from './record.ts';
import { page, STAR } from './shell.ts';

const slugOf = (id: string) => id.slice(id.indexOf('/') + 1);
const SHOW = 12;

/** The eight doors as the eight points of the star. Without styles it is a list in the order of the doors. */
export function rosette(store: Store): Raw {
  return h`<nav class="rosette" aria-label="${t('doors.label')}"><div class="rosette-star">${STAR}</div><ol>${store.doors.map((d) => {
    const n = store.inDoor.get(d.id)?.length ?? 0;
    return h`<li><a href="/${d.id}/"><span class="rn">${d.label}</span><span class="rd">${d.line}</span>${n ? h`<span class="count">${num(n)}</span>` : ''}</a></li>`;
  })}</ol></nav>`;
}

/** The drawing of a door, where the museum has made one: a file of site/static/doors/, labelled as a drawing by an AI. */
function drawing(d: Door): Raw | '' {
  const file = `doors/${slugOf(d.id)}.svg`;
  if (!existsSync(join(ROOT, 'site', 'static', file))) return '';
  const alt = `doors/${slugOf(d.id)}.txt`;
  const words = existsSync(join(ROOT, 'site', 'static', alt)) ? readFileSync(join(ROOT, 'site', 'static', alt), 'utf8').trim() : t('door.drawing.alt', d.label);
  return h`<figure class="fig door-plan"><img src="/${file}" width="960" height="640" alt="${words}"><figcaption><span class="cap">${t('door.drawing', d.label)}</span> <span class="credit">${t('door.drawing.credit')}</span></figcaption></figure>`;
}

export function doorPages(store: Store, out: Out): number {
  let pages = 0;
  const doors = store.doors;
  doors.forEach((d, i) => {
    const rec = store.byId.get(d.id)!;
    const slug = slugOf(d.id);
    const list = (store.inDoor.get(d.id) ?? []).slice().sort(byImportance);
    const notes = new Notes();
    const rel = `content/en/door/${slug}.md`;
    const file = join(ROOT, rel);
    const cites = file.replace(/\.md$/, '.cites.json');
    const story = existsSync(file) ? accountSection(readFileSync(file, 'utf8'), rel, notes, existsSync(cites) ? readFileSync(cites, 'utf8') : null,
      (html) => store.texts.push({ url: rec.url, title: d.label, kind: t('door.kind'), parts: partsOf(html, 'h-account') })) : '';
    // The Arabic word of the door, with the source that gives it.
    const wd = rec.src.find((x) => x.id === 'source/wikidata');
    const plate = d.ar ? h`<p class="plate-line">${foreign(d.ar, 'ar')}${d.ar_latin ? h` <span class="lg">${foreign(d.ar_latin, 'ar-Latn')}</span>` : ''} <span class="lg">${t('rec.lang.ar')}${d.ar_form ? `, ${d.ar_form}` : ''}</span>${wd ? notes.mark(wd) : ''}</p>` : '';
    // The door in each chapter: the examples that the records date to it.
    const through = store.chapters.map((c) => {
      const items = list.filter((r) => r.chapter === c.id);
      const base = `/${d.id}/in/${slugOf(c.id)}/`;
      if (items.length) {
        pages += listPages(store, out, { base, title: t('door.in.title', d.plural, c.label.replace(/^The /, 'the ')), items, hall: 'doors', chapter: c.id,
          crumbs: [['/doors/', t('nav.doors')], [rec.url, d.label]], intro: t('door.in.intro') });
      }
      return crossingLine(base, h`<span class="n">${c.n}</span> ${c.label}`, items.length);
    });
    // Every example, by land.
    const byLand = store.lands.map((l) => ({ l, items: list.filter((r) => r.land === l.id) })).filter((x) => x.items.length);
    const nowhere = list.filter((r) => !r.land);
    const groups = byLand.map(({ l, items }) => {
      const base = `/${d.id}/land/${slugOf(l.id)}/`;
      if (items.length > SHOW) {
        pages += listPages(store, out, { base, title: t('door.land.title', d.plural, l.label), items, hall: 'doors', land: l.id, crumbs: [['/doors/', t('nav.doors')], [rec.url, d.label]] });
      }
      return h`<section class="group" data-q="${l.quarter}"><h3><a href="/${l.id}/">${landName(l)}</a> <span class="count">${num(items.length)}</span></h3>${cards(store, items.slice(0, SHOW), { pic: true })}${
        items.length > SHOW ? h`<p class="more"><a href="${base}">${t('rec.seeAll', num(items.length))}</a></p>` : ''}</section>`;
    });
    for (const x of rec.src) notes.add(x);
    const prev = doors[i - 1];
    const next = doors[i + 1];
    const pic = openingFigure(store, openings().doors?.[slug]);
    const plan = drawing(d);
    const step = (key: string, word: string, x: Door | undefined) => (x ? h`<li class="go-${key}"><a data-go="${key}" href="/${x.id}/"><span class="dir">${word}</span> <span class="to">${x.label}</span></a></li>` : '');
    const body = h`<article class="rec rec-door">${crumbs([['/doors/', t('nav.doors')]])}
<header class="open${pic ? (pic.tall ? ' open-tall' : ' open-wide') : ''}"><div class="open-words"><p class="kicker">${t('door.of', d.order, doors.length)}</p><h1>${d.label}</h1>${plate}
<p class="lede">${d.line}</p><p class="derived">${t('door.kinds', d.kinds.map((k) => store.schema.kinds.monument?.[k]?.[1] ?? store.schema.kinds.place?.[k]?.[1] ?? k).join(', '))}</p></div>${pic ? h`<div class="open-pic">${pic.html}</div>` : ''}</header>
${plan}
${story ? h`<div class="rec-cols no-side"><div class="rec-story">${careNotice(rec)}${story}</div></div>` : ''}
<section class="along" aria-labelledby="h-along"><h2 id="h-along">${t('door.through')}</h2><p class="tally-note">${t('door.through.note')}</p><ol class="tally">${through}</ol></section>
<section aria-labelledby="h-all">${countHead(2, t('door.all', d.plural.charAt(0).toUpperCase() + d.plural.slice(1)), list.length, 'h-all')}${
      list.length ? h`${groups}${nowhere.length ? h`<section class="group"><h3>${t('door.nowhere')} <span class="count">${num(nowhere.length)}</span></h3>${cards(store, nowhere.slice(0, SHOW), { pic: true })}</section>` : ''}` : h`<p>${t('door.empty')}</p>`}</section>
<nav class="compass" aria-label="${t('doors.label')}"><ul>${step('e', t('door.prev'), prev)}${step('l', t('door.next'), next)}</ul></nav>
<section class="sources" aria-labelledby="h-sources"><h2 id="h-sources">${t('rec.sources')}</h2><ol class="src-list">${sourceItems(store, notes)}</ol></section></article>`;
    out.page(rec.url, page(store, { url: rec.url, title: d.label, desc: d.line, hall: 'doors', layout: 'p-record' }, body));
    pages++;
  });
  return pages;
}

/** The body of the hall of the doors: the rosette, and the monuments and sites by kind. */
export function doorsHall(store: Store): Raw {
  const monuments = store.byClass.get('monument') ?? [];
  const kinds = new Map<string, number>();
  for (const m of monuments) kinds.set(m.kind, (kinds.get(m.kind) ?? 0) + 1);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return h`${rosette(store)}
<p class="derived">${t('doors.own')}</p>${kinds.size ? h`
<section aria-labelledby="h-kinds"><h2 id="h-kinds">${t('doors.kinds')}</h2><ul class="tally">${[...kinds].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, c]) =>
    h`<li><a href="/doors/monuments/kind/${k}/">${cap(store.schema.kinds.monument?.[k]?.[1] ?? k)}</a> <span class="count">${num(c)}</span></li>`)}</ul></section>` : raw('')}`;
}
