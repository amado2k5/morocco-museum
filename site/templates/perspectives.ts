// The perspectives card on the page of a record (part 8 of docs/engineering/02, section 4c), on the page of a story of the
// kind `perspectives`, and as a slide of its show. The positions stand side by side, each under the name of its holder,
// with equal room and in a stated order. The museum adds nothing after the card. Design: docs/engineering/17-perspectives.md.
import { date } from '../lib/dates.ts';
import { h, raw, type Raw } from '../lib/html.ts';
import { prose, type Leaves, type Notes } from '../lib/prose.ts';
import type { Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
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

function viewArticle(store: Store, card: Card, v: CardView, k: number, notes: Notes, leaves: Leaves, level: number): Raw {
  const id = viewId(card, k);
  const says = prose(v.says, notes, 0, leaves);
  return h`<article class="view" id="${id}" aria-labelledby="h-${id}">${raw(`<h${level} id="h-${id}">${h`${v.label}`.s}</h${level}>`)}
<p class="view-by">${v.holder}, ${statedWords(v.stated)}</p>
${says}${v.terms?.length ? h`
<p class="view-terms"><span class="k">${t('persp.terms')}</span> ${v.terms.map((x, i) => h`${i ? ', ' : ''}“${x}”`)}</p>` : ''}
${sourceLine(store, notes, says.s)}</article>`;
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
  // `where` and `views-note` are the names that the script of a show knows (site/scripts/show.js): the line of the order
  // stays under the question, and the last line goes with the part before it.
  return h`<p class="where card-order">${t(`persp.order.${card.order}`)}</p>
<div class="views">${views}</div>${record}
<p class="views-note">${t('persp.end')} <a href="${METHOD}">${t('persp.how')}</a></p>`;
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
