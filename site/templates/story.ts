// The pages of a story: the reading page /story/<slug>/ and the show /story/<slug>/show/, which is the same
// story as full-screen slides for a classroom screen, a television or a kiosk. Design: docs/engineering/15-stories.md.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { cardSlideCount, openingSlides, sourceSlides } from '../lib/card-slides.ts';
import { careNotice } from '../lib/care.ts';
import { underCaution } from '../../tools/media/lib/published.ts';
import { date, span } from '../lib/dates.ts';
import { h, raw, type Raw } from '../lib/html.ts';
import type { Out } from '../lib/out.ts';
import { leavesOf, Notes, prose, type Leaves } from '../lib/prose.ts';
import type { R, Store } from '../lib/store.ts';
import { longViewFaults, WALK, type LongViewRule, type Part, type Story } from '../lib/story.ts';
import { t } from '../lib/strings.ts';
import { plainOf } from '../lib/texts.ts';
import { landTiles } from '../lib/turns.ts';
import { marksMap } from './locator.ts';
import { citeLine, crumbs, figure, hasThumb, kindLabel, link, picturesOf } from './parts.ts';
import { cardBody, cardSlides, cardsWritten, cardTexts, PERSPECTIVES_CSS } from './perspectives.ts';
import { sourceItems } from './source-items.ts';
import { page } from './shell.ts';

/** The picture of a part: the one that it names; at a stop of a walk else the lead picture of its place, when the museum shows it to everyone. */
function pictureOf(store: Store, story: Story, p: Part): string | undefined {
  if (p.picture || story.kind !== WALK) return p.picture;
  const rec = p.place ? store.byId.get(p.place) : undefined;
  const first = rec && hasThumb(store, rec) ? picturesOf(rec)[0] : undefined;
  return first && !store.byId.get(first)?.flags?.length ? first : undefined;
}

/** The question of a stop. */
const askLine = (p: Part, notes: Notes, leaves: Leaves): string => (p.ask ? `<div class="ask"><p class="k">${h`${t('story.ask')}`.s}</p>${prose(p.ask, notes, 1, leaves).s}</div>` : '');

export const STORY_CSS = raw('<link rel="stylesheet" href="/assets/story.css">');

/** The record of a part's place, and the land that it lies in. */
function placeOf(store: Store, p: Part): { rec: R; land?: R } | undefined {
  const rec = p.place ? store.byId.get(p.place) : undefined;
  if (!rec) return undefined;
  return { rec, land: rec.land ? store.byId.get(rec.land) : undefined };
}

/** When and where a part is: its period with the years, its place with its land. */
function whereLine(store: Store, p: Part): Raw | '' {
  const at = placeOf(store, p);
  const when = p.period ? store.byId.get(p.period) : undefined;
  if (!at && !when) return '';
  return h`<p class="where">${when ? h`<span class="when"><span class="k">${t('story.when')}</span> ${link(when)} <span class="years">${span(when.start, when.end)}</span></span>` : ''}${
    when && at ? ' ' : ''}${at ? h`<span class="at"><span class="k">${t('story.where')}</span> ${link(at.rec)}${at.land ? h` · <a href="${at.land.url}">${at.land.label}</a>` : ''}</span>` : ''}</p>`;
}

function seeLine(store: Store, p: Part): Raw | '' {
  const recs = p.see.map((id) => store.byId.get(id)).filter((r): r is R => Boolean(r));
  if (!recs.length) return '';
  return h`<p class="see"><span class="k">${t('story.see')}</span> ${recs.map((r, i) => h`${i ? ' · ' : ''}${link(r)}`)}</p>`;
}

/** The accounts of a matter that is told in more than one way: side by side, each with its label, and no verdict. */
function views(p: Part, notes: Notes, leaves: Leaves, level: number): Raw | '' {
  if (!p.views.length) return '';
  return h`<div class="views" role="group" aria-label="${t('story.views')}">${p.views.map((v) =>
    raw(`<section class="view"><h${level}>${h`${v.label}`.s}</h${level}>${prose(v.text, notes, level - 1, leaves).s}</section>`))}</div>
<p class="views-note">${t('story.views.note')}</p>`;
}

/** The stops of a story that has places, in the order of the story. */
function stopsOf(store: Store, story: Story): { n: number; title: string; rec: R; land?: R }[] {
  return story.parts.flatMap((p) => { const at = placeOf(store, p); return at ? [{ n: p.n, title: p.title, ...at }] : []; });
}

/** The stops of a story as a list, each with its land, and the map with the number of each. A walk says it from its first stop. */
function sawSection(store: Store, story: Story, level: 2 | 3, hrefOf: (n: number) => string): Raw | '' {
  const stops = stopsOf(store, story);
  if (stops.length < (story.kind === WALK ? 1 : 3)) return '';
  const map = marksMap(stops.flatMap((s) => (s.rec.geo && !s.rec.flags?.includes('doubtful-position') ? [{ n: s.n, at: s.rec.geo as [number, number] }] : [])), t('see.map', story.title));
  const list = h`<ol class="stops">${stops.map((s) => h`<li value="${s.n}"><a href="${hrefOf(s.n)}">${s.title}</a>${s.land ? h` <span class="meta">${s.land.label}</span>` : ''}</li>`)}</ol>`;
  return raw(`<h${level} id="h-saw">${h`${t('story.saw')}`.s}</h${level}><div class="saw">${list.s}${map ? map.s : ''}</div>`);
}

function writtenLine(story: Story): Raw {
  return h`<p class="written">${[t('story.written', story.front.by, date(story.front.written)), ...(story.front.revised ?? []).map((r) => t('rec.revised', r.by, date(r.on)))].join(' ')} <a href="/about/method/">${t('rec.written.how')}</a>.</p>`;
}

/** The styles of a story, and those of the cards when it has cards. */
const styles = (story: Story): Raw => (story.cards ? h`${STORY_CSS}${PERSPECTIVES_CSS}` : STORY_CSS);

/** "3 questions" for a story of positions, "5 stops" for a tour, "6 parts" for the others. */
function countWords(story: Story, stops: number): string {
  const n = story.cards?.cards.length;
  if (n !== undefined) return n === 1 ? t('story.count.card') : t('story.count.cards', String(n));
  return t(stops >= 3 ? 'story.count.stops' : 'story.count.parts', String(story.parts.length));
}

function leavesFor(story: Story): Leaves {
  const f = join(ROOT, story.file.replace(/\.md$/, '.cites.json'));
  return leavesOf(existsSync(f) ? readFileSync(f, 'utf8') : null);
}


/** The reading page: the whole story as one page, with a link to the show. */
function readingPage(store: Store, story: Story, r: R): string {
  const notes = new Notes();
  const leaves = leavesFor(story);
  const kind = kindLabel(store, r);
  const stops = stopsOf(store, story);
  const home = 'stories';
  const intro = prose(story.intro, notes, 1, leaves);
  const texts = plainOf(intro.s) ? [{ id: '', heading: '', html: intro.s }] : [];
  const partsHtml = story.parts.map((p) => {
    const text = `${p.text ? prose(p.text, notes, 1, leaves).s : ''}${(views(p, notes, leaves, 3) || raw('')).s}${p.after ? prose(p.after, notes, 1, leaves).s : ''}${askLine(p, notes, leaves)}`;
    const picture = pictureOf(store, story, p);
    texts.push({ id: `s-${p.n}`, heading: p.title, html: text.replace(t('story.views.note'), '') });
    const body = raw(`<section class="story-part" id="s-${p.n}" aria-labelledby="h-s-${p.n}"><h2 id="h-s-${p.n}"><span class="n">${p.n}.</span> ${h`${p.title}`.s}</h2>
${whereLine(store, p) ? (whereLine(store, p) as Raw).s : ''}
<div class="part-cols">${picture ? `<div class="part-pic">${(figure(store, picture) || raw('')).s}</div>` : ''}<div class="part-text">${text}${(seeLine(store, p) || raw('')).s}</div></div></section>`);
    return body;
  });
  const cards = story.cards ? story.cards.cards.map((c) => h`<section class="story-part persp" id="p-${c.id}" aria-labelledby="h-p-${c.id}"><h2 id="h-p-${c.id}">${c.matter}</h2>
${cardBody(store, c, notes, story.cards!.leaves, 3)}</section>`) : [];
  if (story.cards) texts.push(...cardTexts(story.cards, notes));
  store.texts.push({ url: r.url, title: story.title, kind: kind.charAt(0).toUpperCase() + kind.slice(1), parts: texts });
  const saw = sawSection(store, story, 2, (n) => `#s-${n}`);
  const body = h`<article class="story" data-kind="${story.kind}">${crumbs([[`/${home}/`, t(`nav.${home}`)]])}
<header class="story-head"><p class="eyebrow">${kind.charAt(0).toUpperCase() + kind.slice(1)} · ${countWords(story, stops.length)}</p>
<h1>${story.title}</h1><p class="lede">${story.line}</p>
<p class="to-show"><a class="btn" href="${r.url}show/">${t('story.show')}</a> <span class="hint">${t('story.show.hint')}</span></p></header>
${careNotice(r)}<div class="story-intro">${intro}</div>
<nav class="story-nav" aria-label="${t('story.nav')}"><ol>${story.parts.map((p) => h`<li><a href="#s-${p.n}">${p.title}</a></li>`)}${story.cards?.cards.map((c) => h`<li><a href="#p-${c.id}">${c.matter}</a></li>`)}</ol></nav>
${partsHtml}${cards}
${saw ? h`<section class="story-saw" aria-labelledby="h-saw">${saw}</section>` : ''}
<section class="sources" aria-labelledby="h-sources"><h2 id="h-sources">${t('rec.sources')}</h2>
<p>${t('story.sources.intro')}</p><ol class="src-list">${sourceItems(store, notes)}</ol>
${writtenLine(story)}${story.cards ? cardsWritten(story.cards) : ''}
<h3>${t('rec.cite')}</h3>${citeLine(store, r.label, r.url)}</section></article>`;
  return page(store, { url: r.url, title: story.title, desc: story.line, hall: home, layout: 'p-story', head: styles(story),
    ...(lead(store, story) && !underCaution(r) ? { image: lead(store, story) } : {}) }, body);
}

/** The address of the first picture of a story, for link previews. */
function lead(store: Store, story: Story): string | undefined {
  for (const p of story.parts) {
    const id = pictureOf(store, story, p);
    const m = id ? store.byId.get(id) : undefined;
    if (m?.file && !m.flags?.includes('human-remains') && !m.flags?.includes('prophet-depiction')) {
      const w = m.file.w.find((x: number) => x >= 960) ?? m.file.w[m.file.w.length - 1];
      return `/media/${m.file.base}-${w}.${m.file.fmt}`;
    }
  }
  return undefined;
}

/**
 * The number of slides of a story's show: the title, the opening, one for each part, the run of each card, what you saw (when it has
 * stops), the sources. The browser check compares it with the count of the script at every size.
 */
export function slideCount(store: Store, story: Story): number {
  const cards = story.cards?.cards ?? [];
  const notes = new Notes();
  for (const text of [story.intro, ...story.parts.flatMap((p) => [p.text, ...p.views.map((v) => v.text), p.after, p.ask]),
    ...cards.flatMap((c) => [...c.views.map((v) => v.says), c.record?.says])]) if (text) prose(text, notes, 1);
  return 1 + openingSlides(story.intro).length + story.parts.length + cards.reduce((n, c) => n + cardSlideCount(c), 0) + (sawSection(store, story, 2, (n) => `#s-${n}`) ? 1 : 0)
    + sourceSlides(notes.list.length).length;
}

/**
 * The show: one slide for the title, one for each part, a run of slides for each card of positions
 * (cardSlides() of perspectives.ts), one for the stops of a tour, and one or more
 * for the sources.
 * The slides are sections of a plain page that snap as the visitor scrolls, so the down key, the space bar and
 * a remote control work without a script. The script adds left and right, the count and the timed advance.
 */
function showPage(store: Store, story: Story, r: R): string {
  const notes = new Notes();
  const leaves = leavesFor(story);
  const stops = stopsOf(store, story);
  // The opening stands on slides of its own, cut by the same rule as a record (openingSlides).
  const openings = openingSlides(story.intro);
  const intro = openings.map((text, k) => h`<section class="slide slide-opening" id="s-open${k ? `-${k + 1}` : ''}" aria-labelledby="h-open${k ? `-${k + 1}` : ''}" data-slide><div class="slide-text"><h2 id="h-open${k ? `-${k + 1}` : ''}">${k ? t('story.show.continued', t('story.opening'), k + 1, openings.length) : t('story.opening')}</h2>${prose(text, notes, 1, leaves)}</div></section>`);
  const slides = story.parts.map((p) => {
    const at = placeOf(store, p);
    // A stop without a picture shows where it lies: its land on the tile map.
    const picture = pictureOf(store, story, p);
    const map = !picture && at?.rec.land && !p.views.length ? landTiles(store, at.rec.land, 'tm-big') : '';
    return raw(`<section class="slide${picture || map ? ' has-pic' : ''}${p.views.length ? ' has-views' : ''}" id="s-${p.n}" aria-labelledby="h-s-${p.n}" data-slide>
<div class="slide-text"><h2 id="h-s-${p.n}">${h`${p.title}`.s}</h2>
${(whereLine(store, p) || raw('')).s}${p.text ? prose(p.text, notes, 1, leaves).s : ''}${(views(p, notes, leaves, 3) || raw('')).s}${p.after ? prose(p.after, notes, 1, leaves).s : ''}${askLine(p, notes, leaves)}</div>
${picture || map ? `<div class="slide-pic">${(picture ? figure(store, picture) || raw('') : (map as Raw)).s}</div>` : ''}</section>`);
  });
  const cards = story.cards ? story.cards.cards.flatMap((c) => cardSlides(store, c, notes, story.cards!.leaves)) : [];
  const saw = sawSection(store, story, 2, (n) => `#s-${n}`);
  return showShell(store, { url: r.url, title: story.title, line: story.line, notice: careNotice(r), hall: 'stories', head: styles(story), count: slideCount(store, story),
    slides: h`${intro}
${slides}${cards}
${saw ? h`<section class="slide slide-saw" id="s-saw" aria-labelledby="h-saw" data-slide><div class="slide-text">${saw}</div></section>` : ''}`,
    end: h`${writtenLine(story)}${story.cards ? cardsWritten(story.cards) : ''}`, read: t('story.read'), more: ['/stories/', t('story.more')] }, notes);
}

export type Show = {
  /** The address of the page that the show belongs to; the show is at `<url>show/`. */
  url: string; title: string; line: string; hall: string; head: Raw;
  /** The number of slides, the title and the sources included. */
  count: number;
  slides: Raw; notice?: Raw | '';
  /** What the last slide says under the sources, the words of the way back, and the way to more of the kind. */
  end: Raw | ''; read: string; more: [string, string];
};
/** The frame of every show, of a story and of a door: the bar, the title, the slides, and the sources from `notes`, which the slides filled. */
export function showShell(store: Store, o: Show, notes: Notes): string {
  const address = `${String(store.site.origin).replace(/^https?:\/\//, '')}${o.url}`;
  // The list of the sources, on as many slides as it needs. The last slide holds the address and who wrote the text too.
  const items = sourceItems(store, notes);
  const lists = sourceSlides(items.length);
  const sources = lists.map(([from, to], k) => {
    const last = k === lists.length - 1;
    const id = `h-sources${k ? `-${k + 1}` : ''}`;
    return h`<section class="slide ${last ? 'slide-end' : 'slide-sources'}" id="${last ? 's-end' : `s-sources${k ? `-${k + 1}` : ''}`}" aria-labelledby="${id}" data-slide><div class="slide-text"><h2 id="${id}">${k ? t('story.show.continued', t('rec.sources'), k + 1, lists.length) : t('rec.sources')}</h2>
<ol class="src-list" start="${from}">${items.slice(from - 1, to)}</ol>${last ? h`
<p class="short-address"><span class="k">${t('story.address')}</span> <a href="${o.url}">${address}</a></p>
${o.end}<p class="end-links"><a href="${o.url}">${o.read}</a> · <a href="${o.more[0]}">${o.more[1]}</a> · <a href="/about/licences/">${t('foot.licences')}</a></p>` : ''}</div></section>`;
  });
  const body = h`<div class="show" data-show data-slides="${o.count}" data-play="${t('story.play')}" data-pause="${t('story.pause')}" data-dark="${t('switch.theme.dark')}" data-light="${t('switch.theme.light')}">
<p class="show-bar"><a class="leave" href="${o.url}">${t('story.leave')}</a> <span class="show-title">${o.title}</span> <span class="show-count" data-show-count>${t('story.teach.meta', String(o.count))}</span></p>
<section class="slide slide-title" id="s-0" aria-labelledby="h-s-0" data-slide><div class="slide-text"><p class="eyebrow">${t('site.title')}</p>
<h1 id="h-s-0">${o.title}</h1><p class="lede">${o.line}</p>${o.notice ?? ''}<p class="keys">${t('story.keys')}</p></div></section>
${o.slides}
${sources}
</div>`;
  return page(store, { url: `${o.url}show/`, title: `${o.title}: ${t('story.show.title')}`, desc: o.line, hall: o.hall, layout: 'p-show',
    head: o.head, scripts: ['/assets/show.js'] }, body);
}

/** Writes the pages of every story. Returns the number of pages. */
export function storyPages(store: Store, out: Out): number {
  let n = 0;
  for (const [slug, story] of store.stories) {
    const r = store.byId.get(`story/${slug}`)!;
    if (!store.schema.kinds.story?.[story.kind]) throw new Error(`${story.file}: "${story.kind}" is not a kind of story (schema/kinds.json)`);
    const faults = longViewFaults(story, (id) => store.byId.get(id)?.start?.y, store.site.long_view as LongViewRule);
    if (faults.length) throw new Error(faults.join('\n'));
    // A story shows a picture on a classroom screen: the picture must be one that the museum shows to everyone.
    for (const p of story.parts) {
      if (!p.picture) continue;
      const m = store.byId.get(p.picture);
      if (!m?.file) throw new Error(`${story.file}: the picture ${p.picture} of the part "${p.title}" has no file in the museum`);
      if (m.flags?.length) throw new Error(`${story.file}: the picture ${p.picture} of the part "${p.title}" has the flag "${m.flags.join(', ')}"; a story does not use it`);
    }
    out.page(r.url, readingPage(store, story, r));
    out.page(`${r.url}show/`, showPage(store, story, r));
    n += 2;
  }
  return n;
}
