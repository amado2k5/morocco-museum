// Small parts used by many pages: links, cards, lists with pages, the name plate, figures, breadcrumbs.
import { h, join, num, raw, type Raw } from '../lib/html.ts';
import { span } from '../lib/dates.ts';
import { hasString, t } from '../lib/strings.ts';
import { rowsOf, type R, type Store } from '../lib/store.ts';
import { rowAnchor } from '../lib/floor.ts';
import { openingOf, type Opening } from '../lib/openings.ts';
import { modelFigure } from './model.ts';

const RTL = new Set(['ar', 'ary', 'mey', 'aeb', 'arq', 'arz', 'jrb', 'he', 'yi', 'fa', 'ota', 'ur', 'syr']);
/**
 * Languages that run from right to left only where they are written in Hebrew letters. Ladino is printed in Latin
 * letters today and was written in Hebrew letters before: the letters of the text decide, not the tag alone.
 */
const RTL_IN_HEBREW = new Set(['lad']);
const HEBREW_LETTER = /[\u0590-\u05ff\ufb1d-\ufb4f]/;
const langBase = (tag: string) => tag.split('-')[0];

/** A string in another script or language, tagged and isolated so that brackets beside it stay in place. */
export function foreign(text: string, lang: string): Raw {
  const base = langBase(lang);
  const latin = /-Latn$/i.test(lang);
  const rtl = !latin && (RTL.has(base) || (RTL_IN_HEBREW.has(base) && HEBREW_LETTER.test(text)));
  if (rtl) return h`<bdi lang="${lang}" dir="rtl">${text}</bdi>`;
  if (latin) return h`<i lang="${lang}">${text}</i>`;
  // Tifinagh runs from left to right. It is isolated and says so, like the two other scripts (check `scripts`).
  if (/[\u2d30-\u2d7f]/.test(text)) return h`<bdi lang="${lang}" dir="ltr">${text}</bdi>`;
  return h`<span lang="${lang}">${text}</span>`;
}

/**
 * The language of the Latin form of a name, for `lang`: "ber-Latn" for every Amazigh language, so that a word without
 * ɛ or ɣ is marked as well as a word with them (site/lib/html.ts marks only those); else the language in Latin letters.
 */
export function latinTag(lang: string): string {
  const base = langBase(lang);
  return /^(zgh|ber|shi|rif|tzm|kab|tmh|taq)$/.test(base) ? 'ber-Latn' : `${base}-Latn`;
}

/** The name of a language, for its code. A code without a string stops the build: no page prints a code as a name. */
export function langName(lang: string): string {
  const key = `rec.lang.${langBase(lang)}`;
  if (!hasString(key)) throw new Error(`the language code "${lang}" has no string ${key} in site/strings/en.json`);
  return t(key);
}

/** The kind of a record in words: "pyramid", "city", "person". */
export function kindLabel(store: Store, r: R, plural = false): string {
  const k = store.schema.kinds[r.cls]?.[r.kind];
  return k ? k[plural ? 1 : 0] : r.kind.replace(/-/g, ' ');
}

/** The years of a record, short. People: "1507–1458 BCE" or "born 1957". */
export function years(r: R): string {
  if (r.cls === 'person') return span(r.start, r.end, { from: 'born', until: 'died' });
  if (r.cls === 'period') return '';
  // The date of an object stands in the words of its holder: "early 19th century".
  const said = r.cls === 'object' ? r.facts?.find((f) => f.k === 'date')?.v : undefined;
  if (said) return String(said);
  return span(r.start, r.end, { from: ['event', 'work', 'object', 'source'].includes(r.cls) ? '' : 'from', until: 'until' }).trim();
}

/**
 * Words or a picture that lead to the page of a record. A record below the floor has no page (site/lib/floor.ts): then
 * they are no link. Every template that prints a link to a record of the data asks this function.
 */
export function anchor(r: R, inner: Raw | string): Raw {
  return r.below ? h`<span class="nopage" data-record="${r.id}">${inner}</span>` : h`<a href="${r.url}">${inner}</a>`;
}
/** The name of a record, as a link to its page. */
export const link = (r: R): Raw => anchor(r, r.label);

/** The first Arabic name of a record, if it has one. */
export function arabicName(r: R): string | undefined {
  // An older name is never the name of today.
  const names = r.names?.filter((n) => n.lang === 'ar' && n.type !== 'old');
  return names?.find((n) => n.type !== 'variant')?.t ?? names?.[0]?.t;
}

/** True for a person of whom the museum never shows a picture (the flag `no-depiction`, schema/no-depiction.json). */
export function neverShown(r: Pick<R, 'flags'>): boolean {
  return Boolean(r.flags?.includes('no-depiction'));
}

/**
 * The pictures of a record that a page may show, the lead picture first. A person who is never shown has none,
 * whatever the record or the picture links say: every template takes the pictures of a record from here.
 */
export function picturesOf(r: Pick<R, 'flags' | 'img'>): string[] {
  return neverShown(r) ? [] : r.img ?? [];
}

/** True when a list may show the small picture of a record: it has one, and the picture is neither hidden nor veiled. */
export function hasThumb(store: Store, r: Pick<R, 'flags' | 'img'>): boolean {
  const first = picturesOf(r)[0];
  const m = first ? store.byId.get(first) : undefined;
  return Boolean(m?.file) && !m!.flags?.includes('prophet-depiction') && !m!.flags?.includes('human-remains');
}

export function thumb(store: Store, r: R, width = 400): Raw | '' {
  const first = picturesOf(r)[0];
  const m = first ? store.byId.get(first) : undefined;
  if (!m?.file || !hasThumb(store, r)) return '';
  const w = m.file.w.find((x) => x >= width) ?? m.file.w[m.file.w.length - 1];
  const ratio = m.file.ow && m.file.oh ? m.file.oh / m.file.ow : 1;
  return h`<img class="thumb" src="/media/${m.file.base}-${w}.${m.file.fmt}" width="${w}" height="${Math.round(w * ratio)}" alt="" loading="lazy" decoding="async">`;
}

/**
 * The facts that hold the number that a museum gives to one object. The "accession lot" of the Smithsonian is not
 * among them: it is the number of a gift or a purchase, and many objects share it (up to 126).
 */
const NUMBER_FACTS = ['accession number', 'inventory number', 'USNM number', 'ID number'];

/** The number that the museum gave to an object, when the record has one. */
export function museumNumber(r: Pick<R, 'id' | 'facts'>): string | undefined {
  if (!r.id.startsWith('object/')) return undefined;
  const v = r.facts?.find((f) => NUMBER_FACTS.includes(f.k))?.v;
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

/** The museum that holds an object and the number that it gave: "The Metropolitan Museum of Art, 26.7.1394". */
export function keptBy(store: Store, r: R): string {
  const holder = r.rel?.find((e) => e[0] === 'held_by')?.[1];
  const label = holder ? store.byId.get(holder)?.label : undefined;
  const number = museumNumber(r);
  return label ? (number ? `${label}, ${number}` : label) : number ?? '';
}

/** The unit that holds a place or a monument, for a list: "Ifrane Province". A region says it in its kind. */
function holderLabel(store: Store, r: R, from?: string): string {
  if (!r.within?.length || r.kind === 'region') return '';
  const holder = r.within[r.within.length - 1];
  // On the page of the holder itself, the name of the holder says nothing.
  return holder === from ? '' : store.byId.get(holder)?.label ?? '';
}

/** The words with which Wikidata says that it knows only the kind of a thing: "Building in Morocco". */
const BARE = ['building', 'structure', 'archaeological site', 'archeological site'];
/** True when the line of a record says no more than its kind, which the list shows already, and that it is in Morocco. */
export function saysNothing(kind: string, desc: string): boolean {
  const m = /^(.+) in (?:the Kingdom of )?Morocco\.?$/i.exec(desc.trim());
  return Boolean(m) && [kind.toLowerCase(), ...BARE].includes(m![1].toLowerCase());
}

/**
 * One record as an item of a list: name, Arabic name, kind and years, one line. A place also says where it is,
 * because many villages share a name. With `ar`, the Arabic name is the link and comes first. `lines` gives a line
 * written by hand in place of the line of the record.
 */
export function card(store: Store, r: R, opts: { pic?: boolean; desc?: boolean; ar?: boolean; from?: string; cert?: Map<string, string>; lines?: Record<string, string> } = {}): Raw {
  const ar = arabicName(r);
  // A kind that only repeats the class ("person") says nothing in a list.
  // Many objects share a name too: the museum and its number tell them apart. On the page of the museum itself, only the number.
  const where = r.cls === 'place' ? holderLabel(store, r, opts.from)
    : r.cls === 'object' ? (opts.from?.startsWith('holder/') ? museumNumber(r) ?? '' : keptBy(store, r)) : '';
  // A connection that its source doubts says so, in the word of the source.
  const doubt = opts.cert?.get(r.id);
  const meta = join([r.kind === r.cls ? '' : kindLabel(store, r), where, years(r), doubt ? t('rec.cert', doubt) : ''], ' · ');
  if (opts.ar && ar) return h`<li class="card">${anchor(r, foreign(ar, 'ar'))} ${r.label}<span class="meta">${meta}</span></li>`;
  const line = opts.lines?.[r.id] ?? (opts.desc !== false && r.desc && !saysNothing(kindLabel(store, r), r.desc) ? r.desc : '');
  return h`<li class="card">${opts.pic ? thumb(store, r) : ''}${link(r)}${ar ? h` ${foreign(ar, 'ar')}` : ''}<span class="meta">${meta}</span>${line ? h`<div class="desc">${line}</div>` : ''}</li>`;
}

export function cards(store: Store, list: R[], opts: { pic?: boolean; desc?: boolean; cls?: string; ar?: boolean; from?: string; cert?: Map<string, string>; lines?: Record<string, string> } = {}): Raw {
  return h`<ul class="cards${opts.cls ? ' ' + opts.cls : ''}">${list.map((r) => card(store, r, opts))}</ul>`;
}

/**
 * The records below the floor of a page that have this page as their parent (`key` is the id of the record, or the address
 * of the list of a class): one row each, with the name, the kind, the years, the line and the sources. Each row has an
 * anchor. No page links to such a record by its name (decisions D72 and D77).
 */
export function rowsSection(store: Store, key: string, skip: readonly R[] = []): Raw | '' {
  const list = rowsOf(store, key).filter((r) => !skip.includes(r));
  if (!list.length) return '';
  return h`<section class="also" aria-labelledby="h-also">${countHead(2, t('rows.title'), list.length, 'h-also')}<p class="tally-note">${t('rows.note')}</p><ul class="also-list">${list.map((r) => {
    const kind = kindLabel(store, r);
    const ar = arabicName(r);
    const says = [r.desc, r.tie && !r.desc?.includes(r.tie.replace(/\.$/, '')) ? r.tie : ''].filter(Boolean).join(' ');
    const from = [...new Map(r.src.map((s) => [s.id + (s.url ?? ''), s])).values()];
    return h`<li id="${rowAnchor(r.id)}" data-record="${r.id}"><b class="t">${r.label}</b>${ar ? h` ${foreign(ar, 'ar')}` : ''}<div class="meta">${kind.charAt(0).toUpperCase()}${kind.slice(1)}${years(r) ? `, ${years(r)}` : ''}</div>${
      says ? h`<div class="desc">${says}</div>` : ''}<div class="meta">${t('rows.src')} ${join(from.map((s) => { const x = store.byId.get(s.id); return s.url ? h`<a href="${s.url}" rel="external">${x?.label ?? s.id}</a>` : x ? link(x) : s.id; }), ', ')}</div></li>`;
  })}</ul></section>`;
}

/**
 * A wall of people in the order of the list: a portrait where the museum has a free one, and the name in large Arabic
 * letters where it has none. The colour at the top is the colour of the chapter.
 */
export function faces(store: Store, list: R[]): Raw {
  return h`<ul class="faces">${list.map((r) => {
    const ar = arabicName(r);
    const pic = thumb(store, r);
    const chapter = r.rel?.find((e) => e[0] === 'in_period')?.[1];
    return h`<li${chapter ? h` data-c="${chapter.slice(chapter.indexOf('/') + 1)}"` : ''}>${anchor(r, h`<span class="face">${pic || h`<span class="face-name${(ar ?? r.label).length > 16 ? ' long' : ''}" aria-hidden="true">${ar ? foreign(ar, 'ar') : r.label}</span>`}</span><span class="t">${r.label}</span>`)}<span class="meta">${years(r)}</span></li>`;
  })}</ul>`;
}

export function crumbs(items: [string, string][]): Raw {
  return h`<nav class="crumbs" aria-label="${t('crumb.label')}"><ol><li><a href="/">${t('crumb.home')}</a></li>${
    items.map(([href, label]) => h`<li><a href="${href}">${label}</a></li>`)}</ol></nav>`;
}

/**
 * The line that a reader copies to cite a page. A script puts the day of the state of the museum into it, because a
 * day in the HTML would change every page with every build (site/lib/edition.ts).
 */
export function citeLine(store: Store, name: string, url: string): Raw {
  return h`<p class="cite-line">“${name}${/[.!?]$/.test(name) ? '' : '.'}” <span class="cite-edition"><cite>${t('site.title')}</cite>.</span>${store.site.origin}${url}</p>
<p class="cite-how"><a href="/about/cite/">${t('rec.cite.how')}</a></p>`;
}

/** The links to the pages of a long list. */
export function pager(base: string, pageNo: number, pages: number): Raw | '' {
  if (pages <= 1) return '';
  const url = (n: number) => (n === 1 ? base : `${base}${n}/`);
  const shown = new Set<number>([1, 2, pages - 1, pages, pageNo - 2, pageNo - 1, pageNo, pageNo + 1, pageNo + 2]);
  const items: Raw[] = [];
  let last = 0;
  for (let n = 1; n <= pages; n++) {
    if (!shown.has(n)) continue;
    if (n - last > 1) items.push(h`<li class="gap" aria-hidden="true">…</li>`);
    items.push(n === pageNo ? h`<li><a href="${url(n)}" aria-current="page">${n}</a></li>` : h`<li><a href="${url(n)}">${n}</a></li>`);
    last = n;
  }
  return h`<nav class="pager" aria-label="${t('list.pages')}"><p>${t('list.page', pageNo, pages)}</p><ol>${
    pageNo > 1 ? h`<li><a rel="prev" href="${url(pageNo - 1)}">${t('list.prev')}</a></li>` : ''}${items}${
    pageNo < pages ? h`<li><a rel="next" href="${url(pageNo + 1)}">${t('list.next')}</a></li>` : ''}</ol></nav>`;
}

export const PER_PAGE = 100;

/** A heading with a count beside it. */
export function countHead(level: 2 | 3, text: string, n: number, id?: string): Raw {
  const tag = `h${level}`;
  return raw(`<${tag}${id ? ` id="${id}"` : ''}>${h`${text}`.s} <span class="count">${num(n)}</span></${tag}>`);
}

/** The picture of a record with its caption, credit and licence. Human remains are behind a notice. */
/**
 * The notice on the page of a record whose picture is a depiction of a prophet or of a Companion. Such a picture
 * has no file in the museum and is not in the record's list of pictures, so the page itself must say why no
 * picture is there and where the holder shows the object.
 */
export function notShownNotice(flags: string[] | undefined, holderUrl: string | undefined, heldBack?: string): Raw | '' {
  if (!flags?.includes('prophet-depiction') && !heldBack) return '';
  return h`<aside class="notice not-shown"><p>${flags?.includes('prophet-depiction') ? t('notHere.prophet') : t('notHere.heldBack', heldBack!)}</p>${holderUrl ? h`<p><a href="${holderUrl}" rel="external">${t('fig.original')}</a></p>` : ''}</aside>`;
}

/**
 * The licence of a picture for its caption: the exact name that the source gives (the fact `licence`: "CC BY-SA
 * 2.0"), else the name of the class. CC BY and CC BY-SA have several versions, each with its own text, so the
 * link goes only to the address that the record itself holds (`x.licence_url`), never to a version that the
 * museum chose. The other classes have one address.
 */
export function captionLicence(m: { lic?: string; facts?: { k: string; v: unknown }[]; x?: Record<string, unknown> },
  classes: Record<string, { label: string; url?: string }>): { label: string; url?: string } | undefined {
  const cls = m.lic ? classes[m.lic] : undefined;
  const exact = m.facts?.find((x) => x.k === 'licence')?.v;
  if (!cls && !exact) return undefined;
  // Only an address of Creative Commons is taken as the address of a licence; an older "http:" form is the same page.
  const stated = typeof m.x?.licence_url === 'string' ? m.x.licence_url.replace(/^http:\/\//, 'https://') : '';
  const given = /^https:\/\/creativecommons\.org\//.test(stated) ? stated : undefined;
  const versioned = m.lic === 'cc-by' || m.lic === 'cc-by-sa';
  const url = given ?? (versioned ? undefined : cls?.url);
  return { label: exact ? String(exact) : cls!.label, ...(url ? { url } : {}) };
}

/**
 * The address of the original picture file at its source, when the record has one that is not the page of the
 * holder. A flagged picture has none here: a hidden picture is not handed out, and a veiled one is opened only
 * behind its notice.
 */
export function originalFile(m: { page?: string; src?: { url?: string }[]; flags?: string[] }): string | undefined {
  if (m.flags?.includes('prophet-depiction') || m.flags?.includes('human-remains')) return undefined;
  const url = m.src?.[0]?.url;
  return url && /^https?:\/\//.test(url) && url !== m.page ? url : undefined;
}

/**
 * `of` is the record on whose page the picture stands. A picture is never shown as the picture of a person who
 * is never shown: this is the second test beside `picturesOf` (two tests, so that one
 * forgotten call does not show a picture).
 */
export function figure(store: Store, mediaId: string, lead = false, of?: Pick<R, 'flags'>, words?: { says: string; alt: string }): Raw | '' {
  if (of && neverShown(of)) return '';
  const m = store.byId.get(mediaId);
  if (!m) return '';
  // A picture of a prophet or of a Companion has no file here: the notice stands in its place, with the link to
  // the holder. This test comes first, because such a record never has a file.
  if (m.flags?.includes('prophet-depiction')) {
    return h`<aside class="notice"><p>${t('notHere.prophet')}</p>${m.page ? h`<p><a href="${m.page}" rel="external">${t('fig.original')}</a></p>` : ''}</aside>`;
  }
  if (!m.file) return '';
  const f = m.file;
  const ratio = f.ow && f.oh ? f.oh / f.ow : 0.75;
  const largest = f.w[f.w.length - 1];
  const src = (w: number) => `/media/${f.base}-${w}.${f.fmt}`;
  const srcset = f.w.map((w) => `${src(w)} ${w}w`).join(', ');
  const mid = f.w.find((w) => w >= 960) ?? largest;
  const lic = captionLicence(m, store.schema.licences);
  const img = h`<img src="${src(mid)}" srcset="${srcset}" sizes="(min-width: 60em) 46rem, 100vw" width="${mid}" height="${Math.round(mid * ratio)}" alt="${words?.alt ?? m.desc ?? m.label}"${lead ? raw(' fetchpriority="high"') : raw(' loading="lazy"')} decoding="async">`;
  // The caption links to the page of the holder and gives the address of the original picture file where the
  // record has one. A veiled picture gets no direct address: the link would pass by the notice.
  const original = originalFile(m);
  const caption = h`<figcaption><span class="cap">${words?.says ?? m.label}</span> <span class="credit">${t('fig.credit')}: ${m.credit ?? ''}. ${t('fig.licence')}: ${
    lic?.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : lic?.label ?? ''}.${
    m.page ? h` <a href="${m.page}" rel="external">${t('fig.original')}</a>.` : ''}${
    original ? h` <a href="${original}" rel="external">${t('fig.file')}</a>.` : ''}</span></figcaption>`;
  if (m.flags?.includes('human-remains')) {
    // The sharp picture is not in the page. An <img> inside a closed <details> is fetched all the same when
    // scripts are off, because a browser then ignores loading="lazy". So the notice holds a link to the picture,
    // and the script of the site puts the picture in the place of the link when the visitor opens the notice.
    return h`<figure class="fig veil"><details><summary><img class="veil-img" src="/media/${f.base}-veil.${f.fmt}" width="64" height="${Math.round(64 * ratio)}" alt=""> <span>${t('veil.summary')}</span></summary>${
      h`<p class="veil-open"><a href="${src(mid)}" data-w="${mid}" data-h="${Math.round(mid * ratio)}" data-alt="${m.desc ?? m.label}">${t('veil.open')}</a></p>`}</details><p class="veil-note">${t('veil.note')}</p>${caption}</figure>`;
  }
  const still = h`<a href="${src(largest)}">${img}</a>`;
  if (m.kind === 'model' && m.play) return modelFigure(m, still, caption, lead);
  return h`<figure class="fig${lead ? ' lead' : ''}">${still}${caption}</figure>`;
}

/** The large picture at the head of a chapter or a hall, with the way to the whole record. */
export function openingFigure(store: Store, o: Opening | undefined): { html: Raw; tall: boolean } | undefined {
  const x = openingOf(store, o);
  const pic = x && figure(store, x.media.id, true, x.of, x);
  if (!x || !pic) return undefined;
  return { html: h`${pic}<p class="hall-of">${t('hall.pic')} ${link(x.of)}</p>`, tall: x.tall };
}

/** The same picture, small, beside the name of the chapter in a list. The link beside it has the words. */
export function openingThumb(store: Store, o: Opening | undefined): Raw | '' {
  const file = openingOf(store, o)?.media.file;
  if (!file) return '';
  const w = file.w[0];
  return h`<img class="thumb" src="/media/${file.base}-${w}.${file.fmt}" width="${w}" height="${Math.round(w * (file.ow && file.oh ? file.oh / file.ow : 1))}" alt="" loading="lazy" decoding="async">`;
}
