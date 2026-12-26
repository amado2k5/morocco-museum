// The perspectives card on the page of a record (part 8 of docs/engineering/02, section 4c), on the page of a story of the
// kind `perspectives`, and as a run of slides of its show. The positions stand side by side, each under the name of its holder,
// with equal room and in a stated order. The museum adds nothing after the card. Design: docs/engineering/17-perspectives.md.
import { recordSlides, together } from '../lib/card-slides.ts';
import { date } from '../lib/dates.ts';
import { h, raw, type Raw } from '../lib/html.ts';
import { prose, type Leaves, type Notes } from '../lib/prose.ts';
import type { Store } from '../lib/store.ts';
import { hasString, t } from '../lib/strings.ts';
import type { TextPage } from '../lib/texts.ts';
import type { Card, CardView, PageCards } from '../lib/views.ts';
import { link } from './parts.ts';

export const PERSPECTIVES_CSS = raw('<link rel="stylesheet" href="/assets/perspectives.css">');
const METHOD = '/about/method/#perspectives';

/** "2007", or "11 April 2007" when the document has a day. */
function statedWords(stated: string): string {
  const [y, m, d] = stated.split('-').map(Number);
  return date(m && d ? { y: y!, m, d, p: 'day' } : { y: y!, p: 'year' });
}

/** The sources that a text names, with the numbers that they have in the list of the page. */
function sourceLine(store: Store, notes: Notes, html: string): Raw | '' {
  const numbers = [...new Set([...html.matchAll(/href="#src-(\d+)"/g)].map((m) => Number(m[1])))];
  if (!numbers.length) return '';
  return h`<div class="view-src"><p class="k">${t('persp.sources')}</p><ol>${numbers.map((n) => {
    const s = notes.list[n - 1]!;
    const rec = store.byId.get(s.id);
    return h`<li value="${n}">${rec ? link(rec) : s.id.replace(/^source\//, '')}${s.loc ? h`, <span class="loc">${s.loc}</span>` : ''}</li>`;
  })}</ol></div>`;
}

const viewId = (card: Card, k: number): string => `v-${card.id}-${k + 1}`;
const recordId = (card: Card): string => `r-${card.id}`;

/** One position. The page lists its sources under it; a slide does not (`listed`), because the show ends with all of them. */
function viewArticle(store: Store, card: Card, v: CardView, k: number, notes: Notes, leaves: Leaves, level: number, listed = true): Raw {
  const id = viewId(card, k);
  const says = prose(v.says, notes, 0, leaves);
  return h`<article class="view" id="${id}" aria-labelledby="h-${id}">${raw(`<h${level} id="h-${id}">${h`${v.label}`.s}</h${level}>`)}
<p class="view-by">${v.holder}, ${statedWords(v.stated)}</p>
${says}${v.terms?.length ? h`
<p class="view-terms"><span class="k">${t('persp.terms')}</span> ${v.terms.map((x, i) => h`${i ? ', ' : ''}“${x}”`)}</p>` : ''}
${listed ? sourceLine(store, notes, says.s) : ''}</article>`;
}

/** What stands under the question of a card: the order in one line, the views, the record, and the fixed last line. */
export function cardBody(store: Store, card: Card, notes: Notes, leaves: Leaves, level: number): Raw {
  const views = card.views.map((v, k) => viewArticle(store, card, v, k, notes, leaves, level));
  let record: Raw | '' = '';
  if (card.record) {
    const says = prose(card.record.says, notes, 0, leaves);
    record = h`
<section class="card-record" id="${recordId(card)}" aria-labelledby="h-${recordId(card)}">${raw(`<h${level} id="h-${recordId(card)}">${h`${card.record.label}`.s}</h${level}>`)}
${says}${sourceLine(store, notes, says.s)}</section>`;
  }
  return h`<p class="where card-order">${t(`persp.order.${card.order}`)}</p>
<div class="views">${views}</div>${record}
${lastLine()}`;
}

/** The fixed last line of a card. */
const lastLine = (): Raw => h`<p class="views-note">${t('persp.end')} <a href="${METHOD}">${t('persp.how')}</a></p>`;

/**
 * A card in the show: the question with the names of the holders, the positions, and the record. The rules of the cut
 * stand in site/lib/card-slides.ts. The texts are made in the order of the card, so each note has the number of the page.
 */
export function cardSlides(store: Store, card: Card, notes: Notes, leaves: Leaves): Raw[] {
  const slide = (id: string, heading: string, cls: string, body: Raw): Raw =>
    h`<section class="slide card-slide ${cls}" id="${id}" aria-labelledby="${heading}" data-slide>
<div class="slide-text">${body}</div></section>`;
  const end = (last: boolean): Raw | '' => (last ? lastLine() : '');
  const n = card.views.length;
  const many = hasString(`persp.number.${n}`) ? t(`persp.number.${n}`) : String(n);
  const out = [slide(`p-${card.id}`, `h-p-${card.id}`, 'card-question', h`<h2 id="h-p-${card.id}">${card.matter}</h2>
<ul class="card-holders">${card.views.map((v) => h`<li>${v.holder}</li>`)}</ul>
<p class="card-follow">${t(card.record ? 'persp.show.follow.record' : 'persp.show.follow', many)}</p>
<p class="where card-order">${t(`persp.order.${card.order}`)}</p>`)];
  if (together(card.views)) {
    const id = `vs-${card.id}`;
    out.push(slide(id, `h-${id}`, 'card-views has-views', h`<p class="eyebrow">${card.matter}</p>
<h2 id="h-${id}">${t('persp.show.positions')}</h2>
<div class="views">${card.views.map((v, k) => viewArticle(store, card, v, k, notes, leaves, 3, false))}</div>${end(!card.record)}`));
  } else {
    card.views.forEach((v, k) => out.push(slide(`s-${viewId(card, k)}`, `h-${viewId(card, k)}`, 'card-views', h`<p class="eyebrow">${t('persp.show.position', k + 1, n)}</p>
${viewArticle(store, card, v, k, notes, leaves, 2, false)}${end(!card.record && k === n - 1)}`)));
  }
  if (card.record) {
    const { label, says } = card.record;
    const parts = recordSlides(says);
    parts.forEach((part, k) => {
      const id = `${recordId(card)}${k ? `-${k + 1}` : ''}`;
      out.push(slide(id, `h-${id}`, 'card-record-slide', h`<p class="eyebrow">${card.matter}</p>
<h2 id="h-${id}">${k ? t('story.show.continued', label, k + 1, parts.length) : label}</h2>
<div class="card-says">${prose(part, notes, 0, leaves)}</div>${end(k === parts.length - 1)}`));
    });
  }
  return out;
}

/** Who put the cards of a page together, and on which day. It stands before the cards: nothing follows a card. */
export function cardsWritten(cards: PageCards): Raw {
  const [y, m, d] = cards.written.split('-').map(Number);
  return h`<p class="written">${t('persp.written', cards.by, date({ y: y!, m, d, p: 'day' }))}</p>`;
}

/** Part 8 of the page of a record: "Perspectives". */
export function perspectivesSection(store: Store, cards: PageCards, notes: Notes): Raw {
  return h`<section class="perspectives" aria-labelledby="h-perspectives"><h2 id="h-perspectives">${t('persp.title')}</h2>
${cardsWritten(cards)}
${cards.cards.map((c) => h`<section class="persp" id="p-${c.id}" aria-labelledby="h-p-${c.id}"><h3 id="h-p-${c.id}">${c.matter}</h3>
${cardBody(store, c, notes, cards.leaves, 4)}</section>`)}</section>`;
}

/** The passages of the cards for the text search. Each view is a passage of its own, and its heading names the holder. */
export function cardTexts(cards: PageCards, notes: Notes): TextPage['parts'] {
  return cards.cards.flatMap((c) => [
    ...c.views.map((v, k) => ({ id: viewId(c, k), heading: `${c.matter} ${v.label} (${v.holder})`, html: prose(v.says, notes, 0, cards.leaves).s })),
    ...(c.record ? [{ id: recordId(c), heading: `${c.matter} ${c.record.label}`, html: prose(c.record.says, notes, 0, cards.leaves).s }] : []),
  ]);
}
