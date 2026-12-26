// Deep time, /time/deep/: the chapters before the towns of the coast on one vertical scale of thousands of years, the oldest at
// the foot as in the ground, with the sites that a record dates. Under the drawing the same stands as a list. Every
// name, date and link comes from the records; the script-free drawing is an SVG with text.
import { h, num, type Raw } from '../lib/html.ts';
import type { Out } from '../lib/out.ts';
import { byTime, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { anchor, arabicName, crumbs, foreign, kindLabel, link, years } from './parts.ts';
import { chapterYears, page } from './shell.ts';

export const DEEP_URL = '/time/deep/';
/** A chapter whose dates are thousands of years: it began before 3000 BCE. */
const DEEP_BEFORE = -3000;
type Chapter = Store['chapters'][number];
export const deepChapters = (store: Pick<Store, 'chapters'>): Chapter[] => store.chapters.filter((c) => c.deep || c.start < DEEP_BEFORE);

/** The monuments and places of a chapter that have a page, with those that a source dates first. */
export function deepSites(store: Store, c: Chapter): { dated: R[]; undated: R[] } {
  const all = (store.inChapter.get(c.id) ?? []).filter((r) => (r.cls === 'monument' || r.cls === 'place') && !r.below);
  return { dated: all.filter((r) => r.start).sort(byTime), undated: all.filter((r) => !r.start).sort((a, b) => (a.id < b.id ? -1 : 1)) };
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Thousands of years before today. The museum counts from the year 2000, as the years of its chapters do. */
const ka = (y: number): number => (2000 - y) / 1000;
const W = 360, TOP = 44, HIGH = 620, BAND = 66;
const TICKS = [3, 10, 30, 100, 300];

/** The scale: each step of the same height is the same number of times older, so that both ends can be read. */
function scale(chapters: Chapter[]): (y: number) => number {
  const young = Math.log(ka(Math.max(...chapters.map((c) => c.end ?? 2000))));
  const old = Math.log(ka(Math.min(...chapters.map((c) => c.start))));
  return (y) => Math.round((TOP + ((Math.log(ka(y)) - young) / (old - young)) * HIGH) * 10) / 10;
}

/** The text of a drawing does not wrap: the lines of a text, each of at most `max` signs where its words allow it. */
function wrap(text: string, max: number): string[] {
  const lines = [''];
  for (const w of text.split(' ')) { const next = `${lines.at(-1)} ${w}`.trim(); if (next.length > max && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next; }
  return lines;
}
const spans = (lines: string[], x: number, y: number): Raw => h`${lines.map((l, i) => h`<tspan x="${x}" y="${Math.round((y + i * 20) * 10) / 10}">${l}${i < lines.length - 1 ? ' ' : ''}</tspan>`)}`;

export function deepDrawing(store: Store): Raw {
  const chapters = deepChapters(store);
  const at = scale(chapters);
  const foot = TOP + HIGH;
  const ticks = TICKS.map((n) => ({ n, y: at(2000 - n * 1000) })).filter((x) => x.y > TOP - 1 && x.y < foot);
  const bands = chapters.map((c, i) => {
    const [y0, y1] = [at(c.end ?? 2000), at(c.start)];
    const name = wrap(c.label, 28);
    const said = wrap(cap(chapterYears(c)), 32);
    const saidAt = y0 + 22 + name.length * 20;
    let free = saidAt + said.length * 20 + 8;
    const sites = deepSites(store, c).dated.map((r) => {
      const point = at(r.start!.y);
      const row = Math.max(free, point);
      const label = wrap(r.label, 30);
      free = row + 6 + label.length * 20;
      return h`<g class="deep-site"><path d="M${BAND} ${point}L${BAND + 20} ${row}"/><circle cx="${BAND}" cy="${point}" r="5"/>${anchor(r, h`<text>${spans(label, BAND + 26, row + 5)}</text>`)}</g>`;
    });
    return h`<g class="deep-band deep-${i % 2 ? 'b' : 'a'}"><rect x="${BAND}" y="${y0}" width="${W - BAND - 2}" height="${Math.round((y1 - y0) * 10) / 10}"/><a href="/${c.id}/"><text class="deep-name">${spans(name, BAND + 12, y0 + 22)}</text></a><text class="deep-years">${spans(said, BAND + 12, saidAt)}</text>${sites}</g>`;
  });
  return h`<figure class="deep"><svg viewBox="0 0 ${W} ${foot + 40}" role="group" aria-label="${t('deep.alt')}"><text class="deep-head" x="2" y="16">${t('deep.axis')}</text>${bands}
${ticks.map((x) => h`<g class="deep-tick" aria-hidden="true"><path d="M${BAND - 8} ${x.y}h8"/><text x="${BAND - 12}" y="${x.y + 5}">${num(x.n)}</text></g>`)}<text class="deep-older" x="${BAND + 12}" y="${foot + 24}">${t('deep.older')}</text></svg><figcaption>${t('deep.scale')}</figcaption></figure>`;
}

export function deepPage(store: Store, out: Out): number {
  const chapters = deepChapters(store);
  if (!chapters.length) return 0;
  const site = (r: R): Raw => { const ar = arabicName(r); return h`<li>${link(r)}${ar ? h` ${foreign(ar, 'ar')}` : ''} <span class="meta">${[kindLabel(store, r), years(r)].filter(Boolean).join(' · ')}</span></li>`; };
  const list = chapters.map((c, i) => {
    const { dated, undated } = deepSites(store, c);
    return h`<section aria-labelledby="h-deep-${i + 1}"><h3 id="h-deep-${i + 1}"><a href="/${c.id}/">${c.label}</a></h3><p class="when">${cap(chapterYears(c))}</p><p>${c.long}</p>${
      dated.length ? h`<h4>${t('deep.dated')}</h4><ul class="plain">${dated.map(site)}</ul>` : ''}${undated.length ? h`<h4>${t('deep.undated')}</h4><ul class="plain">${undated.map(site)}</ul>` : ''}${
      dated.length || undated.length ? '' : h`<p class="tally-note">${t('deep.none')}</p>`}</section>`;
  });
  const body = h`<div class="deep-page">${crumbs([['/time/', t('nav.time')]])}<header class="list-head"><h1>${t('turns.deep')}</h1><p class="lede">${t('deep.lede')}</p></header>
<div class="deep-cols">${deepDrawing(store)}<section aria-labelledby="h-list"><h2 id="h-list">${t('deep.list')}</h2>${list}</section></div>
<p class="deep-on"><a href="/time/#h-line">${t('deep.on')}</a></p></div>`;
  out.page(DEEP_URL, page(store, { url: DEEP_URL, title: t('turns.deep'), desc: t('deep.lede'), hall: 'time', layout: 'p-hall' }, body));
  return 1;
}
