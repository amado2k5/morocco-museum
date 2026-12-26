// The rules that make a card of positions into slides of a show. They work on the words alone, so the build needs no
// browser. The numbers were measured at the screen sizes of tools/check/browser.ts. Design: docs/engineering/17-perspectives.md.
import { wordCount } from './prose.ts';
import type { Card, CardView } from './views.ts';

/** Two positions stand side by side on one slide when the longest has at most this many words. */
export const TOGETHER_WORDS = 200;
/** A slide of the record has at most this many words. */
export const RECORD_WORDS = 150;

/** A slide of the sources has at most this many: the last one also holds the address and who wrote the story. */
export const SOURCES_A_SLIDE = 10;

/** True when the positions of a card share one slide. If not, each has a slide of its own: all are treated the same. */
export function together(views: Pick<CardView, 'says'>[]): boolean {
  return views.length === 2 && Math.max(...views.map((v) => wordCount(v.says))) <= TOGETHER_WORDS;
}

/** The end of a sentence with its citations, and the space before the next sentence. */
const CITED_END = /(?<=[.!?]["'”’)\]]*(?:\s*\{cite:[^{}]*\})+)\s+(?!\{cite:)/;

/**
 * The text of a record as the texts of its slides. A cut stands only at the end of a sentence that has its citation, so
 * no sentence is cut and no statement loses its number. The pieces between two such ends are joined while there is room.
 */
export function recordSlides(says: string, most = RECORD_WORDS): string[] {
  const out: string[] = [];
  for (const piece of says.trim().split(CITED_END)) {
    const n = wordCount(piece);
    if (n > most) throw new Error(`The record of a card has ${n} words without a citation at the end of a sentence; a slide of the show holds ${most}. Cite nearer to the statement: "${piece.slice(0, 60)}…"`);
    const last = out.at(-1);
    if (last !== undefined && wordCount(last) + n <= most) out[out.length - 1] = `${last} ${piece}`;
    else out.push(piece);
  }
  return out;
}

/** The end of a sentence, with its citations when it has some, before a word that begins the next one. */
const SENTENCE_END = /(?<=\p{L}{3,}[.!?]["'”’)\]]*(?:\s*\{cite:[^{}]*\})*)\s+(?=["'“‘(]*\p{Lu})/u;

/**
 * The opening of a story as the texts of its slides, by the word rule of a record. Whole paragraphs share a slide while
 * there is room; only a paragraph that is longer than a slide is cut, at the end of a sentence. The script of the
 * show then finds nothing to divide, and the count that the page names is the count of the show.
 */
export function openingSlides(intro: string, most = RECORD_WORDS): string[] {
  const out: string[] = [];
  let room = 0;
  for (const para of intro.trim().split(/\n\s*\n/)) {
    const whole = wordCount(para) <= most;
    (whole ? [para] : para.split(SENTENCE_END)).forEach((piece, i) => {
      const n = wordCount(piece);
      if (n > most) throw new Error(`A sentence of the opening has ${n} words; a slide of the show holds ${most}: "${piece.slice(0, 60)}…"`);
      if (out.length && n <= room) { out[out.length - 1] += `${i ? ' ' : '\n\n'}${piece}`; room -= n; } else { out.push(piece); room = most - n; }
    });
  }
  return out;
}

/** The numbers of the notes on each slide of the sources, as [first, last]. A show without notes has the slide too. */
export function sourceSlides(notes: number, most = SOURCES_A_SLIDE): [number, number][] {
  const n = Math.max(1, Math.ceil(notes / most));
  return Array.from({ length: n }, (_, k) => [k * most + 1, Math.min(notes, (k + 1) * most)]);
}

/** The number of slides of a card: the question, the positions, the record. */
export function cardSlideCount(card: Card): number {
  return 1 + (together(card.views) ? 1 : card.views.length) + (card.record ? recordSlides(card.record.says).length : 0);
}
