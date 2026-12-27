// The two axes: the pages of the twenty-one chapters, of the fourteen lands and of their crossings ("the Tafilalt
// under the Marinids"). The calendar pages (centuries, years, days) are in calendar.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chapterForDate } from '../../tools/ingest/lib/chronology.ts';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { careNotice } from '../lib/care.ts';
import { h, num, raw, type Raw } from '../lib/html.ts';
import type { Out } from '../lib/out.ts';
import { partsOf } from '../lib/texts.ts';
import { frontRow } from '../lib/front.ts';
import { accountSection, Notes } from '../lib/prose.ts';
import { byName, byTime, type Land, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { openings } from '../lib/openings.ts';
import { openQuestion, landTiles, silentWords, tileMap, turns, seatsOnly, turnTiles, type Turn, type TurnMark } from '../lib/turns.ts';
import { DEEP_URL } from './deep.ts';
import { listDay } from '../lib/protection.ts';
import { listDate, seeSection } from './place-parts.ts';
import { elections, type Elections } from '../lib/derived.ts';
import { cards, citeLine, countHead, crumbs, link, openingFigure, hasThumb, rowsSection } from './parts.ts';
import { librarySection } from './library.ts';
import { listPages } from './lists.ts';
import { chapterYears, page } from './shell.ts';
import { territoryNote } from './territory.ts';
import { claims, counts, here as counted } from '../lib/claims.ts';
import { sparse } from '../lib/coverage.ts';

const slugOf = (id: string) => id.slice(id.indexOf('/') + 1);
/** A capital at the start of a line. "c." before a year stays small. */
const cap = (s: string) => (s.startsWith('c. ') ? s : s.charAt(0).toUpperCase() + s.slice(1));
const SHOW = 12;
/** The styles of the opening of a chapter and of the page of the rulers: site/styles/time.css. */
export const TIME_CSS = raw('<link rel="stylesheet" href="/assets/time.css">');
// The order of the classes on a chapter, a land or a crossing page.
const ORDER = ['state', 'person', 'group', 'event', 'place', 'monument', 'route', 'object', 'work', 'topic'];

function byClassOf(list: R[]): Map<string, R[]> {
  const m = new Map<string, R[]>();
  for (const r of list) { const l = m.get(r.cls); if (l) l.push(r); else m.set(r.cls, [r]); }
  return m;
}

/** The sections of a chapter, land or crossing: the first records of each class and a link to the whole list. */
function classSections(store: Store, out: Out, base: string, heading: string, list: R[],
  ctx: { crumbs: [string, string][]; chapter?: string; land?: string; hall: string }): { html: Raw; pages: number; here: [string, string, number][] } {
  const groups = byClassOf(list);
  let pages = 0;
  const parts: Raw[] = [];
  const here: [string, string, number][] = [];
  for (const cls of ORDER) {
    const items = groups.get(cls);
    if (!items?.length) continue;
    const c = store.schema.classes[cls];
    const sorted = cls === 'event' || cls === 'state' ? items.slice().sort(byTime) : items;
    here.push([`h-${cls}`, cap(c.plural), items.length]);
    parts.push(h`<section class="group" aria-labelledby="h-${cls}">${countHead(2, cap(c.plural), items.length, `h-${cls}`)}${
      cards(store, cls === 'object' ? frontRow(items, SHOW, (r) => hasThumb(store, r)) : (cls === 'event' ? items : sorted).slice(0, SHOW), { pic: cls === 'object' || cls === 'monument' })}${
      items.length > SHOW ? h`<p class="more"><a href="${base}${cls}/">See all ${counted(items.length)} ${c.plural}</a></p>` : ''}</section>`);
    if (items.length > SHOW) {
      pages += listPages(store, out, {
        base: `${base}${cls}/`, title: `${cap(c.plural)}: ${heading}`, items: sorted, crumbs: ctx.crumbs,
        chapter: ctx.chapter, land: ctx.land, hall: ctx.hall, pic: cls === 'object',
      });
    }
  }
  return { html: h`${parts}`, pages, here };
}

function contentFile(cls: string, slug: string, ending = '.md'): string | undefined {
  const f = join(ROOT, 'content', 'en', cls, `${slug}${ending}`);
  return existsSync(f) ? readFileSync(f, 'utf8') : undefined;
}

/** The sources of a page. `cite`: the line "How to cite this page", as a record has it. */
function sourcesList(store: Store, notes: Notes, cite?: Raw): Raw | '' {
  if (!notes.list.length) return cite ? h`<section class="sources" aria-labelledby="h-cite"><h2 id="h-cite">${t('rec.cite')}</h2>${cite}</section>` : '';
  return h`<section class="sources" aria-labelledby="h-sources"><h2 id="h-sources">${t('rec.sources')}</h2><ol class="src-list">${
    notes.list.map((s, i) => {
      const rec = store.byId.get(s.id);
      return h`<li id="src-${i + 1}">${rec ? link(rec) : s.id.replace(/^source\//, '')}${s.loc ? h`, <span class="loc">${s.loc}</span>` : ''}${s.note ? h`. ${s.note}` : ''}${
        s.url ? h`. <a href="${s.url}" rel="external">See it at the source</a>` : ''}</li>`;
    })}</ol>${cite ? h`<h3>${t('rec.cite')}</h3>${cite}` : ''}</section>`;
}

/**
 * One line of a tally of crossings. Where the museum has no record with a date and a place there, the name is no
 * link: the page behind it would be empty.
 */
export function crossingLine(url: string, label: Raw | string, n: number): Raw {
  return n ? h`<li><a href="${url}">${label}</a> <span class="count">${num(n)}</span></li>` : h`<li><span class="none">${label}</span> <span class="count">0</span></li>`;
}

/** The name of a land with its tile. */
export function landName(l: Land): Raw {
  return h`<span data-q="${l.quarter}"><span class="tile"></span>${l.label}</span>`;
}

/** The chapters as a procession of tile maps: the Turns. Deep time stands apart, with its own words. */
export function turnsStrip(store: Store, opts: { land?: string } = {}): Raw {
  const item = (c: Store['chapters'][number]) => {
    const { opts: tiles, drawn } = turnTiles(store, c.id);
    const href = opts.land ? `/at/${slugOf(opts.land)}/${slugOf(c.id)}/` : `/${c.id}/`;
    // A map that is not drawn is no picture of anything: the words under it say so, and a screen reader hears only them;
    // a chapter with a land that the map does not mark says that too.
    return h`<li><a href="${href}">${tileMap(store, drawn ? tiles : { ...tiles, decor: !tiles.silent?.size })}<span class="tn">${c.n}</span> <span class="tt">${c.label}</span> <span class="ty">${cap(chapterYears(c))}</span>${
      drawn ? '' : h` <span class="tu">${t('turns.undrawn')}</span>`}</a></li>`;
  };
  const drawnCount = store.chapters.filter((c) => turnTiles(store, c.id).drawn).length;
  const deep = store.chapters.filter((c) => c.deep);
  const rest = store.chapters.filter((c) => !c.deep);
  return h`<div class="turns">${deep.length ? h`<section class="turns-deep" aria-labelledby="h-deep"><h3 id="h-deep">${t('turns.deep')}</h3><p class="tally-note">${t('turns.deep.note')}</p><ol>${deep.map(item)}</ol><p><a href="${DEEP_URL}">${t('turns.deep.link')}</a></p></section>` : ''}
<section class="turns-line" aria-labelledby="h-line"><h3 id="h-line">${t('turns.line')}</h3><ol start="${rest[0]?.n ?? 1}">${rest.map(item)}</ol></section>
${drawnCount < store.chapters.length ? h`<p class="turns-progress">${claims(store, 'turns.progress', 'n:turns-drawn', 'n:chapters')}</p>` : ''}
<p class="turns-key">${raw(t('turns.key'))}</p></div>`;
}

/** The heading of the Turn of a chapter: who held which land; in deep time where traces are known; and in a chapter of history that has `sites` alone, its places. */
export const turnTitle = (c: { id: string; deep?: boolean }, turn: Partial<Turn> | undefined = turns().get(c.id)): string =>
  t(c.deep ? 'turn.title.deep' : turn?.sites ? 'turn.title.sites' : seatsOnly(turn) ? 'turn.title.seats' : 'turn.title');

/** The Turn of one chapter in words, each statement with its source. */
export function turnSection(store: Store, c: Store['chapters'][number], notes: Notes, turn: Turn | undefined = turns().get(c.id)): Raw {
  const { opts, drawn } = turnTiles(store, c.id, turn);
  const map = tileMap(store, { ...opts, cls: `tm-big${opts.cls ? ' ' + opts.cls : ''}`, decor: !drawn });
  // Deep time has no powers: its map shows where traces are known.
  const title = turnTitle(c, turn);
  // The status of Western Sahara is an open question since 1956: the note says why the map is silent about it.
  const open = openQuestion(c) ? territoryNote(store, notes) : '';
  const quiet = open ? h`<p class="tally-note">${silentWords(store, c)}</p>` : '';
  if (!turn || !drawn) return h`<section class="turn" aria-labelledby="h-turn"><h2 id="h-turn">${title}</h2><div class="turn-cols">${map}<p>${t('turn.none')}</p></div>${quiet}${open}</section>`;
  const name = (m: TurnMark): Raw | string => {
    const place = m.place ? store.byId.get(m.place) : undefined;
    const land = store.lands.find((l) => l.id === (m.land ?? place?.land));
    const years = m.from !== undefined || m.to !== undefined ? ` (${m.from ?? ''}–${m.to ?? ''})` : '';
    return h`${place ? link(place) : ''}${place && land ? ', ' : ''}${land ? h`<a href="/${land.id}/">${landName(land)}</a>` : ''}${years}${notes.mark(m.s)}`;
  };
  const row = (key: string, list: TurnMark[] | undefined, word = `turn.${key}`) => (list?.length ? h`<div><dt>${t(word)}</dt><dd><ul class="plain">${list.map((m) => h`<li>${name(m)}</li>`)}</ul></dd></div>` : '');
  const who = (turn.who ?? []).map((id) => store.byId.get(id)).filter((x): x is R => Boolean(x));
  return h`<section class="turn" aria-labelledby="h-turn"><h2 id="h-turn">${title}</h2><div class="turn-cols">${map}<dl class="facts">${
    who.length ? h`<div><dt>${t('turn.who')}</dt><dd>${who.map((x, i) => h`${i ? ', ' : ''}${link(x)}`)}</dd></div>` : ''}${
    row('sites', turn.sites, c.deep ? 'turn.sites' : 'turn.sites.history')}${row('rose', turn.rose)}${row('sat', turn.sat)}${row('reached', turn.reached)}${row('partly', turn.partly)}${
    turn.beyond?.length ? h`<div><dt>${t(seatsOnly(turn) ? 'turn.words' : 'turn.beyond')}</dt><dd>${turn.beyond.map((b, i) => h`${i ? ' ' : ''}${b.text}${notes.mark(b.s)}`)}</dd></div>` : ''}</dl></div>
<p class="tally-note">${t(turn.sites && !c.deep ? 'turn.note.sites' : seatsOnly(turn) ? 'turn.note.seats' : 'turn.note')}</p>${quiet}${open}</section>`;
}

/** The chapters whose page has the table of the votes: those since 1956. */
const VOTING = ['period/independence-hassan-ii', 'period/morocco-today'];
/** The part "Elections and referendums" of a chapter: the votes of the whole country in its years, each with its source beside it. */
export function electionsSection(store: Pick<Store, 'byId'>, c: Pick<Store['chapters'][number], 'id'>, notes: Notes, file: Elections | undefined = VOTING.includes(c.id) ? elections() : undefined): Raw | '' {
  if (!VOTING.includes(c.id)) return '';
  const rows = (file?.rows ?? []).filter((x) => chapterForDate(listDay(x.date))?.id === c.id).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (!rows.length) return '';
  const from = (x: (typeof rows)[number]): Raw => {
    const s = store.byId.get(x.source);
    if (!s) throw new Error(`derived/elections.json: the source ${x.source} does not exist`);
    return h`${link(s)}, ${x.loc}${notes.mark({ id: x.source, loc: x.loc })}`;
  };
  return h`<section class="group elections" aria-labelledby="h-elections">${countHead(2, t('elections.title'), rows.length, 'h-elections')}<p class="tally-note">${t('elections.note')}</p>
<div class="table-wrap" tabindex="0" role="region" aria-label="${t('elections.title')}"><table class="rows"><thead><tr><th scope="col">${t('elections.date')}</th><th scope="col">${t('elections.vote')}</th><th scope="col">${t('elections.source')}</th></tr></thead><tbody>${rows.map((x) => h`<tr><th scope="row">${listDate(x.date)}</th><td>${x.vote}</td><td>${from(x)}</td></tr>`)}</tbody></table></div></section>`;
}

export function axisPages(store: Store, out: Out): number {
  let pages = 0;
  const chapters = store.chapters;
  const lands = store.lands;
  const jumpNav = (jump: [string, string, number?][]) => h`<nav class="open-jump" aria-label="${t('chapter.jump')}"><ul>${jump.map(([id, label, n]) =>
    h`<li><a href="#${id}">${label}</a>${n === undefined ? '' : h` <span class="count">${num(n)}</span>`}</li>`)}</ul></nav>`;
  const step = (key: string, word: string, to: string | undefined, label?: string, rel = '') =>
    (to ? h`<li class="go-${key}"><a data-go="${key}"${rel ? raw(` rel="${rel}"`) : ''} href="${to}"><span class="dir">${word}</span> <span class="to">${label}</span></a></li>` : '');

  // The chapters.
  chapters.forEach((c, i) => {
    const rec = store.byId.get(c.id)!;
    const list = store.inChapter.get(c.id) ?? [];
    const slug = slugOf(c.id);
    const notes = new Notes();
    const text = contentFile('period', slug);
    const cites = contentFile('period', slug, '.cites.json') ?? null;
    // The story stands first on the page, so its sources have the first numbers.
    const story = text ? accountSection(text, `content/en/period/${slug}.md`, notes, cites, (html) => store.texts.push({ url: `/${c.id}/`, title: c.label, kind: `Chapter ${c.n}`, parts: partsOf(html, 'h-account') }), rec) : '';
    const turn = turnSection(store, c, notes);
    // Each boundary year has the source that the record names for it.
    const bounds = rec.src.filter((x, k) => x.loc && (k === rec.start?.s || k === rec.end?.s));
    const facts: Raw[] = [h`<div><dt>${t('chapter.years')}</dt><dd>${cap(chapterYears(c))}${bounds.map((x) => notes.mark(x))}</dd></div>`];
    // One line says why the chapter has these years: a sentence for each source, with its number.
    const why = bounds.filter((x) => x.note);
    if (why.length) facts.push(h`<div><dt>${t('chapter.bound')}</dt><dd>${why.map((x, k) => h`${k ? ' ' : ''}${x.note}${/[.!?]$/.test(x.note!) ? '' : '.'}${notes.mark(x)}`)}</dd></div>`);
    // The figures of the World Bank stand on the chapter of today: each with its two years, and its series as the source.
    const figures = (rec.facts ?? []).filter((f) => f.k !== 'years').map((f) => h`<div><dt>${cap(f.k)}</dt><dd>${f.v}${notes.mark(rec.src[f.s ?? 0]!)}</dd></div>`);
    const through = lands.map((l) => crossingLine(`/at/${slugOf(l.id)}/${slug}/`, landName(l), store.inCrossing.get(`${l.id}|${c.id}`)?.length ?? 0));
    const secs = classSections(store, out, `/${c.id}/`, c.label, list,
      { crumbs: [['/time/', t('nav.time')], [`/${c.id}/`, c.label]], chapter: c.id, hall: 'time' });
    pages += secs.pages;
    for (const x of rec.src) notes.add(x);
    const prev = chapters[i - 1];
    const next = chapters[i + 1];
    const pic = openingFigure(store, openings().chapters[slug]);
    const jump: [string, string, number?][] = [['h-turn', turnTitle(c)], ...(story ? [['h-account', t('chapter.story')] as [string, string]] : []), ['h-along', t('chapter.lands.short')], ...secs.here];
    const body = h`<article class="rec rec-period">${crumbs([['/time/', t('nav.time')]])}
<header class="open${pic ? (pic.tall ? ' open-tall' : ' open-wide') : ''}"><div class="open-words"><p class="kicker">${t(c.deep ? 'chapter.of.deep' : 'chapter.of', c.n, chapters.length)}</p><h1>${c.label}</h1>
<p class="when">${cap(chapterYears(c))}</p><p class="lede">${c.long}</p>${c.deep ? h`<p><a href="${DEEP_URL}">${t('turns.deep.link')}</a></p>` : ''}${sparse(c.id) ? h`<p class="tally-note sparse">${t('chapter.sparse')}</p>` : ''}</div>${pic ? h`<div class="open-pic">${pic.html}</div>` : ''}
${jumpNav(jump)}</header>
${turn}
<div class="rec-cols">${story ? h`<div class="rec-story">${careNotice(rec)}${story}</div>` : ''}
<div class="rec-side"><section class="glance" aria-labelledby="h-glance"><h2 id="h-glance">${t('chapter.glance')}</h2><dl class="facts">${facts}</dl>${figures.length ? h`<h3>${t('chapter.bank')}</h3><dl class="facts">${figures}</dl>` : ''}</section>
<section class="along" aria-labelledby="h-along"><h2 id="h-along">${t('chapter.lands')}</h2><p class="tally-note">${t('along.note')}</p><ul class="tally">${through}</ul></section></div></div>
${secs.html}
${electionsSection(store, c, notes)}
${rowsSection(store, c.id)}
${librarySection(store, c.id)}
<nav class="compass" aria-label="${t('compass.label')}"><ul>${step('e', t('compass.earlier'), prev && `/${prev.id}/`, prev?.label, 'prev')}${step('l', t('compass.later'), next && `/${next.id}/`, next?.label, 'next')}</ul></nav>
${sourcesList(store, notes, citeLine(store, c.label, `/${c.id}/`))}</article>`;
    out.page(`/${c.id}/`, page(store, { url: `/${c.id}/`, title: c.label, desc: `${c.long}. ${cap(chapterYears(c))}.`, chapter: c.id, hall: 'time', layout: 'p-record', head: TIME_CSS }, body));
    pages++;
  });

  // The lands.
  const isProvince = (p: R) => p.kind === 'province' || p.kind === 'prefecture';
  const provinces = (store.byClass.get('place') ?? []).filter(isProvince);
  lands.forEach((l, i) => {
    const rec = store.byId.get(l.id)!;
    const list = store.inLand.get(l.id) ?? [];
    const slug = slugOf(l.id);
    const quarter = store.quarters.find((q) => q.id === l.quarter)!;
    const mine = provinces.filter((p) => l.provinces.includes(String(p.x?.prov ?? ''))).sort(byName);
    const through = chapters.map((c) => crossingLine(`/at/${slug}/${slugOf(c.id)}/`, h`<span class="n">${c.n}</span> ${c.label}`, store.inCrossing.get(`${l.id}|${c.id}`)?.length ?? 0));
    const secs = classSections(store, out, `/${l.id}/`, l.label, list,
      { crumbs: [['/land/', t('nav.land')], [`/${l.id}/`, l.label]], land: l.id, hall: 'land' });
    pages += secs.pages;
    const notes = new Notes();
    const text = contentFile('land', slug);
    const cites = contentFile('land', slug, '.cites.json') ?? null;
    const story = text ? accountSection(text, `content/en/land/${slug}.md`, notes, cites, (html) => store.texts.push({ url: `/${l.id}/`, title: l.label, kind: t('land.kind'), parts: partsOf(html, 'h-account') }), rec) : '';
    const territory = l.territory_note ? territoryNote(store, notes) : '';
    const pic = openingFigure(store, openings().lands?.[slug]);
    const jump: [string, string, number?][] = [...(story ? [['h-account', t('rec.account')] as [string, string]] : []), ['h-along', t('land.through.short')],
      ...(mine.length ? [['h-provs', t('land.provinces.short'), mine.length] as [string, string, number]] : []), ...secs.here];
    const along = h`<section class="along" aria-labelledby="h-along"><h2 id="h-along">${t('land.through')}</h2><p class="tally-note">${t('along.note')}</p><ol class="tally">${through}</ol></section>`;
    const units = mine.length ? h`<section class="group">${countHead(2, t('land.provinces'), mine.length, 'h-provs')}${cards(store, mine, { desc: false })}</section>` : '';
    for (const x of rec.src) notes.add(x);
    const prev = lands[i - 1];
    const next = lands[i + 1];
    const body = h`<article class="rec rec-land">${crumbs([['/land/', t('nav.land')]])}
<header class="open${pic ? (pic.tall ? ' open-tall' : ' open-wide') : ''}"><div class="open-words"><p class="kicker">${t('land.of', l.order, lands.length)} · <span class="tile"></span>${quarter.label}</p><h1>${l.label}</h1><p class="lede">${l.note}</p>${
      l.soft ? h`<p class="derived">${l.soft}</p>` : ''}<p class="derived">${t('land.own')}</p></div>${pic ? h`<div class="open-pic">${pic.html}</div>` : h`<div class="open-pic open-tiles">${landTiles(store, l.id, 'tm-big')}</div>`}
${jumpNav(jump)}</header>
${territory}
${story ? h`<div class="rec-cols"><div class="rec-story">${careNotice(rec)}${story}</div><div class="rec-side">${along}</div><div class="rec-main">${units}</div></div>` : h`${along}${units}`}
${seeSection(store, rec)}
${secs.html}
<nav class="compass" aria-label="${t('land.round')}"><ul>${step('e', t('land.prev'), prev && `/${prev.id}/`, prev?.label)}${step('l', t('land.next'), next && `/${next.id}/`, next?.label)}</ul></nav>
${sourcesList(store, notes)}</article>`;
    out.page(`/${l.id}/`, page(store, { url: `/${l.id}/`, title: l.label, desc: l.note, land: l.id, hall: 'land', layout: 'p-record', head: TIME_CSS }, body));
    pages++;
  });

  // The crossings: one land in one chapter.
  lands.forEach((l, li) => {
    chapters.forEach((c, ci) => {
      const url = `/at/${slugOf(l.id)}/${slugOf(c.id)}/`;
      const list = store.inCrossing.get(`${l.id}|${c.id}`) ?? [];
      const title = t('crossing.title', l.short, c.label.replace(/^The /, 'the '));
      const secs = classSections(store, out, url, title, list, { crumbs: [[`/${l.id}/`, l.label], [`/${c.id}/`, c.label], [url, title]], chapter: c.id, land: l.id, hall: 'land' });
      pages += secs.pages;
      const prevC = chapters[ci - 1];
      const nextC = chapters[ci + 1];
      const prevL = lands[li - 1];
      const nextL = lands[li + 1];
      const notes = new Notes();
      const body = h`<article class="rec rec-crossing">${crumbs([[`/${l.id}/`, l.label], [`/${c.id}/`, c.label]])}
<header class="rec-head"><p class="kicker">${t('crossing.kicker')}</p><h1>${title}</h1>
<p class="when">${cap(chapterYears(c))}</p>
<p class="lede">${list.length ? counts(list.length === 1 ? 'crossing.one' : 'crossing.many', list.length) : t('crossing.none')}</p>${
        list.length ? '' : h`<p>${raw(t('crossing.read', String(h`<a href="/${l.id}/${contentFile('land', slugOf(l.id)) ? '#h-account' : ''}">${l.label}</a>`), String(h`<a href="/${c.id}/${contentFile('period', slugOf(c.id)) ? '#h-account' : ''}">${c.label}</a>`)))}</p>`}</header>
${l.territory_note ? territoryNote(store, notes) : ''}
${secs.html}
<nav class="compass" aria-label="${t('compass.label')}"><ul>${[
        step('e', t('compass.earlier'), prevC && `/at/${slugOf(l.id)}/${slugOf(prevC.id)}/`, prevC?.label, 'prev'),
        step('l', t('compass.later'), nextC && `/at/${slugOf(l.id)}/${slugOf(nextC.id)}/`, nextC?.label, 'next'),
        step('u', t('land.prev'), prevL && `/at/${slugOf(prevL.id)}/${slugOf(c.id)}/`, prevL?.short),
        step('d', t('land.next'), nextL && `/at/${slugOf(nextL.id)}/${slugOf(c.id)}/`, nextL?.short)]}</ul></nav>
${sourcesList(store, notes)}</article>`;
      out.page(url, page(store, { url, title, chapter: c.id, land: l.id, hall: 'land', layout: 'p-record',
        desc: t('crossing.desc', l.label, c.label, cap(chapterYears(c))) }, body));
      pages++;
    });
  });

  return pages;
}
