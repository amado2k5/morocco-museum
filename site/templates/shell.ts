// The parts that every page shares: the head, the header, the line "where and when" and the footer.
// Nothing here may change between builds of the same schema: no date, no count, no version.
import { firstFonts, THEME_COLOURS } from '../lib/assets.ts';
import { h, isolate, raw, type Raw } from '../lib/html.ts';
import { span } from '../lib/dates.ts';
import { dataTermsLine } from '../lib/licence.ts';
import { t } from '../lib/strings.ts';
import { chapterPrecision } from '../../tools/ingest/lib/chronology.ts';
import type { Store } from '../lib/store.ts';
import { AV_HEAD, hasModel, MODEL_JS } from './model.ts';

export type PageOpts = {
  /** The address of the page, starting and ending with a slash. */
  url: string;
  title: string;
  desc?: string;
  /** Ids of the chapter and the land that the page belongs to. */
  chapter?: string;
  land?: string;
  /** The hall that is marked in the header. */
  hall?: string;
  /** Extra elements for the head (JSON-LD, extra styles or scripts for one page family). */
  head?: Raw;
  /** The picture of the page (the path of a derivative). A link preview shows its card (`cardOf`). */
  image?: string;
  /** Layout class on <body>. */
  layout?: string;
  /** False for pages that search engines should not list (the 404 page). */
  index?: boolean;
  /** Extra scripts at the end of the body. */
  scripts?: string[];
  /** The page that the right arrow of the remote control opens in Room mode, with the words for the line of the keys. */
  next?: { url: string; title: string };
};

/** The card of a page that has no picture of its own (tools/dev/share-card.ts). */
const MUSEUM_CARD = '/share.jpg';
/**
 * The preview card of a picture: `/media/met/5-960.avif` gives `/media/share/met/5.jpg`. Many programs that make a
 * preview do not show AVIF, and every card has the shape that they ask for (tools/media/share.ts, decision D36).
 */
export function cardOf(image: string | undefined): string {
  const base = /^\/media\/(.+)-\d+\.avif$/.exec(image ?? '')?.[1];
  return base ? `/media/share/${base}.jpg` : MUSEUM_CARD;
}

const slugOf = (id: string) => id.slice(id.indexOf('/') + 1);

/** The years of a chapter, with "c." where the chronology is a convention: "c. 1000–c. 350 BCE". */
export function chapterYears(c: { start: number; end: number | null; shown_start?: string; deep?: boolean }): string {
  const at = (y: number) => ({ y, p: chapterPrecision(y) });
  // Deep time is counted in years before today, and the first chapter has no first year that means anything.
  if (c.deep) return c.shown_start ? `to ${ago(c.end!)}` : `${ago(c.start)} to ${ago(c.end!)}`;
  if (c.end === null) return `${c.start} to the present`;
  return span(at(c.start), at(c.end));
}
/** A year of deep time in round words: -7000 gives "about 9,000 years ago". */
function ago(y: number): string {
  const n = Math.round((2000 - y) / 1000) * 1000;
  return `about ${n.toLocaleString('en-US')} years ago`;
}

/** The star: a square and the same square turned by 45 degrees. */
export const STAR = raw('<svg class="mark-g" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="5" width="14" height="14"/><rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)"/></svg>');

const wwCache = new Map<string, Raw>();

/**
 * The line "where and when". A page that has a land keeps it when the visitor moves in time, and a page that has a
 * chapter keeps it when the visitor moves to another land: the links then go to the crossing of the two.
 * A space stands between the parts of each button and of each link, so that the words stay apart for a screen reader
 * and on a page without styles ("When 11 The Almohads 1121–1269"); the style sheet sets the distance on the screen.
 */
function whereWhen(store: Store, chapter?: string, land?: string): Raw {
  const key = `${chapter ?? ''}|${land ?? ''}`;
  const hit = wwCache.get(key);
  if (hit) return hit;
  const cNow = store.chapters.find((c) => c.id === chapter);
  const lNow = store.lands.find((l) => l.id === land);
  const toChapter = (c: { id: string }) => (lNow ? `/at/${slugOf(lNow.id)}/${slugOf(c.id)}/` : `/${c.id}/`);
  const toLand = (l: { id: string }) => (cNow ? `/at/${slugOf(l.id)}/${slugOf(cNow.id)}/` : `/${l.id}/`);
  const quarters = store.quarters.map((q) => {
    const lands = store.lands.filter((l) => l.quarter === q.id);
    return h`<div class="ww-q" data-q="${q.id}" role="group" aria-label="${q.label}"><p class="ww-qh" aria-hidden="true">${q.label}</p><ul>${lands.map((l) =>
      h`<li><a href="${toLand(l)}"${l.id === land ? raw(' aria-current="true"') : ''}><span class="tile"></span>${l.label}</a></li>`)}</ul></div>`;
  });
  const chapters = store.chapters.map((c) =>
    h`<li><a href="${toChapter(c)}"${c.id === chapter ? raw(' aria-current="true"') : ''}><span class="n">${c.n}</span> <span class="l">${c.label}</span> <span class="y">${chapterYears(c)}</span></a></li>`);
  const at = cNow ? store.chapters.indexOf(cNow) : -1;
  const prev = at > 0 ? store.chapters[at - 1] : undefined;
  const next = at >= 0 ? store.chapters[at + 1] : undefined;
  const out = h`<nav class="ww" aria-label="${t('ww.label')}">
<details name="ww"${lNow ? h` data-q="${lNow.quarter}"` : ''}><summary><span class="k">${t('ww.where')}</span> ${lNow
    ? h`<span class="tile"></span><span class="now">${lNow.short}</span>` : h`<span class="now">${t('ww.allLands')}</span>`}</summary>
<div class="ww-panel"><p>${lNow ? h`<a href="/${lNow.id}/">${lNow.label}</a> · ` : ''}<a href="/land/">${t('ww.lands')}</a>${cNow ? h` · ${t('ww.keepsChapter', cNow.label)}` : ''}</p><div class="ww-lands">${quarters}</div></div></details>
<details name="ww"><summary><span class="k">${t('ww.when')}</span> ${cNow
    ? h`<span class="ww-n">${cNow.n}</span> <span class="now">${cNow.label}</span> <span class="y">${chapterYears(cNow)}</span>` : h`<span class="now">${t('ww.allTime')}</span>`}</summary>
<div class="ww-panel"><p>${cNow ? h`<a href="/${cNow.id}/">${cNow.label}</a> · ` : ''}<a href="/time/">${t('ww.chapters')}</a>${lNow ? h` · ${t('ww.keepsLand', lNow.short)}` : ''}</p><ol class="ww-list">${chapters}</ol></div></details>${
    prev || next ? h`
<p class="ww-steps">${prev ? h`<a rel="prev" href="${toChapter(prev)}">${t('ww.earlier')} <span class="to">${prev.label}</span></a>` : ''}${
      prev && next ? ' ' : ''}${next ? h`<a rel="next" href="${toChapter(next)}">${t('ww.later')} <span class="to">${next.label}</span></a>` : ''}</p>` : ''}
</nav>`;
  wwCache.set(key, out);
  return out;
}

let headerCache: Map<string, Raw> | undefined;
function header(store: Store, hall?: string): Raw {
  headerCache ??= new Map();
  const hit = headerCache.get(hall ?? '');
  if (hit) return hit;
  const halls = (store.site.halls as { id: string; path: string }[]).map((x) =>
    h`<li><a href="${x.path}"${x.id === hall ? raw(' aria-current="page"') : ''}>${t(`nav.${x.id}`)}</a></li>`);
  const out = h`<header class="site-head">
<a class="mark" href="/" aria-label="${t('site.home')}">${STAR}<span class="mark-n">${t('mark.name')}</span> <span class="mark-s">${t('mark.sub')}</span></a>
<nav class="halls" aria-label="${t('nav.halls')}"><ul>${halls}</ul></nav>
<a class="find-link" href="/search/"${hall === 'search' ? raw(' aria-current="page"') : ''}>${t('nav.search')}</a>
<form class="find" action="/search/" role="search" aria-label="${t('find.name')}"><label class="vh" for="q">${t('find.label')}</label><input id="q" name="q" type="search" placeholder="${t('find.placeholder')}" autocomplete="off" spellcheck="false"><button type="submit">${t('find.button')}</button></form>
<div class="switches" hidden><button type="button" class="sw" data-switch="theme" data-dark="${t('switch.theme.dark')}" data-light="${t('switch.theme.light')}"><span class="sw-i" aria-hidden="true"></span><span class="sw-t">${t('switch.theme')}</span></button><button type="button" class="sw" data-switch="room" aria-pressed="false" title="${t('switch.room.hint')}">${t('switch.room')}</button></div>
</header>`;
  headerCache.set(hall ?? '', out);
  return out;
}

let footerCache: Raw | undefined;
function footer(store: Store): Raw {
  if (footerCache) return footerCache;
  const link = (href: string, key: string) => h`<li><a href="${href}">${t(key)}</a></li>`;
  const sisters = (store.site.sisters as { name: string; url: string }[]).map((x) => h`<li><a href="${x.url}" rel="external">${x.name}</a></li>`);
  footerCache = h`<footer class="site-foot">
<nav aria-label="${t('foot.museum')}"><h2>${t('foot.museum')}</h2><ul>${[
    link('/about/', 'foot.about'), link('/about/method/', 'foot.method'), link('/about/sources/', 'foot.sources'),
    link('/about/cite/', 'foot.cite'), link('/about/changelog/', 'foot.changelog'),
    link('/about/press/', 'foot.press'), link('/about/help/', 'foot.help')]}</ul></nav>
<nav aria-label="${t('foot.legal')}"><h2>${t('foot.legal')}</h2><ul>${[
    link('/about/privacy/', 'foot.privacy'), link('/about/disclaimer/', 'foot.disclaimer'),
    link('/about/licences/', 'foot.licences'), link('/about/accessibility/', 'foot.accessibility'),
    link('/about/report/', 'foot.report')]}</ul></nav>
<nav aria-label="${t('foot.open')}"><h2>${t('foot.open')}</h2><ul>${[
    link('/about/data/', 'foot.data'),
    h`<li><a href="${store.site.repository}" rel="external">${t('foot.code')}</a></li>`]}</ul></nav>
<nav aria-label="${t('foot.family')}"><h2>${t('foot.family')}</h2><ul>${sisters}</ul></nav>
<p class="foot-line">${t('foot.line', dataTermsLine(store))}</p>
</footer>`;
  return footerCache;
}

const THEME_META = `<meta name="theme-color" media="(prefers-color-scheme: light)" content="${THEME_COLOURS.light}">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${THEME_COLOURS.dark}">`;
/** A whole page. `body` is the content of <main>. */
export function page(store: Store, o: PageOpts, body: Raw): string {
  const site = store.site;
  // A parenthesis that touches Arabic or Hebrew letters is isolated: a title has no markup to do it.
  const name = isolate(o.title);
  const title = o.url === '/' ? t('site.title') : `${name} · ${t('site.title')}`;
  const canonical = `${site.origin}${o.url}`;
  const desc = isolate((o.desc ?? site.tagline).replace(/\s+/g, ' ').trim().slice(0, 300));
  const cSlug = o.chapter ? slugOf(o.chapter) : undefined;
  const land = o.land ? store.lands.find((l) => l.id === o.land) : undefined;
  // A page with a 3D model loads the viewer and its style.
  const model = hasModel(body);
  const scripts = ['/assets/site.js', ...(o.scripts ?? []), ...(model ? [MODEL_JS] : [])];
  return h`<!doctype html>
<html lang="${site.lang}"${cSlug ? raw(` data-chapter="${cSlug}"`) : ''}${land ? raw(` data-land="${slugOf(land.id)}" data-q="${land.quarter}"`) : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
${o.index === false ? raw('<meta name="robots" content="noindex">') : h`<link rel="canonical" href="${canonical}">`}
<meta name="color-scheme" content="light dark">
${raw(THEME_META)}
${raw(firstFonts(body.s))}
<link rel="stylesheet" href="/assets/site.css">${model ? h`
${AV_HEAD}` : ''}
<script src="/assets/theme.js"></script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="search" type="application/opensearchdescription+xml" title="${t('site.title')}" href="/opensearch.xml">
<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<meta property="og:site_name" content="${t('site.title')}">
<meta property="og:type" content="website">
<meta property="og:title" content="${name}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.origin}${cardOf(o.image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${cardOf(o.image) === MUSEUM_CARD ? t('share.alt') : name}">
<meta name="twitter:card" content="summary_large_image">
${o.head ?? ''}
</head>
<body${o.layout ? raw(` class="${o.layout}"`) : ''}${o.next ? h` data-next="${o.next.url}" data-next-title="${o.next.title}"` : ''}>
<a class="skip" href="#main">${t('site.skip')}</a>
${header(store, o.hall)}
${whereWhen(store, o.chapter, o.land)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(store)}
${scripts.map((x) => h`<script type="module" src="${x}"></script>`)}
</body>
</html>
`.s;
}
