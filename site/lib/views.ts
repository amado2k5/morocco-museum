// The perspectives card: the positions on one contested matter, side by side, each under the name of its holder. The
// data stand beside the account, in content/en/<class>/<slug>.views.json; the results of the citation checker stand in
// <slug>.views.cites.json. The rules are those of docs/editorial/frames.md, frame 2. Design: docs/engineering/17-perspectives.md.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findViewMarkers, withoutMarkers } from '../../tools/cite/markers.ts';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { leavesOf, wordCount, type Leaves } from './written.ts';
import { sortKey } from './sort-key.ts';

/** What kind of holder a position has. */
export const VIEW_KINDS = ['state', 'movement', 'organisation', 'community', 'school', 'tradition', 'scholars'] as const;
/** `parties`: the alphabetical order of the holders. `faith`: Sunni sources, then academic study, then other traditions. */
export const ORDERS = ['parties', 'faith'] as const;
/** The longest text of a card is at most this many times the shortest: the views have equal room. */
export const MOST_ROOM = 1.5;
/** A quoted phrase has fewer words than this. */
export const QUOTE_WORDS = 15;

/** One position, in the museum's words, under the name of its holder. */
export type CardView = {
  label: string;
  holder: string;
  kind: (typeof VIEW_KINDS)[number];
  /** The year or the day of the document that is cited: "2007" or "2007-04-11". */
  stated: string;
  /** Reported speech, one paragraph of Markdown with citation markers. */
  says: string;
  /** The holder's own words for the disputed thing. */
  terms?: string[];
};
export type Card = {
  id: string;
  /** The question, in neutral words. */
  matter: string;
  order: (typeof ORDERS)[number];
  views: CardView[];
  /** What an international body or a court has recorded. It is no view. */
  record?: { label: string; says: string };
};
export type Views = { by: string; written: string; cards: Card[] };
/** The cards of one page, with the addresses of the pages that the citation checker found. */
export type PageCards = Views & { leaves: Leaves };
export type Fault = { where: string; message: string };

/** Classes with pages that show no card: a chapter, a land and a door link to the page that holds it. */
const NO_CARD = new Set(['period', 'land', 'door', 'media']);
export const showsCards = (cls: string): boolean => !NO_CARD.has(cls);

/** The quoted phrases of a text, without their marks. The hints inside citation markers are no quotations. */
export function quotedPhrases(says: string): string[] {
  return [...withoutMarkers(says).matchAll(/"([^"]*)"|“([^”]*)”/g)].map((m) => m[1] ?? m[2] ?? '');
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const STATED = /^\d{1,4}(?:-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))?$/;

/** Every fault of the content of a .views.json file, against the rules of frame 2. An empty list passes. */
export function viewsFaults(data: unknown): Fault[] {
  const out: Fault[] = [];
  const say = (where: string, message: string) => { out.push({ where, message }); };
  /** The names of the fields, so that a slip in a name does not lose a part of the card in silence. */
  const fields = (o: Record<string, unknown>, where: string, need: string[], may: string[] = []) => {
    for (const k of need) if (!isText(o[k])) say(where, `needs "${k}"`);
    for (const k of Object.keys(o)) if (!need.includes(k) && !may.includes(k)) say(where, `has the unknown field "${k}"`);
  };
  const says = (text: unknown, where: string) => {
    if (!isText(text)) return;
    if (/\n/.test(text)) say(where, '"says" is one paragraph, without a line break');
    if (!findViewMarkers(JSON.stringify({ says: text })).some((m) => !m.error)) say(where, '"says" has no citation');
    const quoted = quotedPhrases(text);
    if (quoted.length > 1) say(where, `"says" quotes ${quoted.length} phrases; it quotes at most one`);
    for (const q of quoted) if (wordCount(q) >= QUOTE_WORDS) say(where, `"says" quotes ${wordCount(q)} words; a quoted phrase has fewer than ${QUOTE_WORDS}`);
  };
  if (!isObject(data)) return [{ where: 'the file', message: 'is not an object with "by", "written" and "cards"' }];
  fields(data, 'the file', ['by', 'written'], ['cards']);
  if (isText(data.written) && !/^\d{4}-\d{2}-\d{2}$/.test(data.written)) say('the file', '"written" is a day such as 2026-12-26');
  if (!Array.isArray(data.cards) || !data.cards.length) { say('the file', 'has no list "cards" with a card in it'); return out; }
  const ids = new Set<string>();
  data.cards.forEach((card: unknown, i) => {
    if (!isObject(card)) { say(`card ${i + 1}`, 'is not an object'); return; }
    const at = `card "${isText(card.id) ? card.id : i + 1}"`;
    fields(card, at, ['id', 'matter', 'order'], ['views', 'record']);
    if (isText(card.id)) {
      if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(card.id)) say(at, '"id" is made of small letters, digits and hyphens');
      if (ids.has(card.id)) say(at, 'another card of the file has the same "id"');
      ids.add(card.id);
    }
    if (isText(card.order) && !(ORDERS as readonly string[]).includes(card.order)) say(at, `"order" is ${ORDERS.map((o) => `"${o}"`).join(' or ')}, not "${card.order}"`);
    if (card.record !== undefined) {
      if (!isObject(card.record)) say(`${at}, the record`, 'is not an object');
      else { fields(card.record, `${at}, the record`, ['label', 'says']); says(card.record.says, `${at}, the record`); }
    }
    const views = Array.isArray(card.views) ? card.views : [];
    if (views.length < 2) say(at, `has ${views.length} view(s); a card has two or more`);
    const good: CardView[] = [];
    views.forEach((view: unknown, k) => {
      if (!isObject(view)) { say(`${at}, view ${k + 1}`, 'is not an object'); return; }
      const v = `${at}, view "${isText(view.label) ? view.label : k + 1}"`;
      fields(view, v, ['label', 'holder', 'kind', 'stated', 'says'], ['terms']);
      if (isText(view.kind) && !(VIEW_KINDS as readonly string[]).includes(view.kind)) say(v, `"kind" is one of ${VIEW_KINDS.join(', ')}, not "${view.kind}"`);
      if (isText(view.stated) && !STATED.test(view.stated)) say(v, `"stated" is a year or a day such as 2007 or 2007-04-11, not "${view.stated}"`);
      if (view.terms !== undefined && !(Array.isArray(view.terms) && view.terms.length && view.terms.every(isText))) say(v, '"terms" is a list of words, or it is left out');
      says(view.says, v);
      if (isText(view.holder) && isText(view.says)) good.push(view as unknown as CardView);
      if (isText(card.matter) && Array.isArray(view.terms)) {
        for (const term of view.terms.filter(isText)) if (` ${sortWords(card.matter)} `.includes(` ${sortWords(term)} `)) say(at, `"matter" uses "${term}", which is a term of ${String(view.holder)}`);
      }
    });
    if (good.length !== views.length || good.length < 2) return;
    if (card.order === 'parties') {
      for (let k = 1; k < good.length; k++) {
        if (holderKey(good[k - 1]!.holder) > holderKey(good[k]!.holder)) say(at, `"${good[k]!.holder}" stands after "${good[k - 1]!.holder}"; with the order "parties" the views follow the alphabet of their holders`);
      }
    }
    const counts = good.map((v) => wordCount(v.says));
    const most = Math.max(...counts), least = Math.min(...counts);
    if (most > least * MOST_ROOM) say(at, `the longest view has ${most} words and the shortest ${least}; the longest has at most ${MOST_ROOM} times the words of the shortest`);
  });
  return out;
}
/** The place of a holder in the alphabet. A position that is "As reported by" an author stands under the name of the author. */
export const holderKey = (holder: string): string => sortKey(holder.replace(/^as reported by\s+/i, ''));
const sortWords = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Reads the text of a .views.json file. A fault stops the build, so a card cannot lose a part in silence. */
export function parseViews(text: string, file: string): Views {
  let data: unknown;
  try { data = JSON.parse(text); } catch (err) { throw new Error(`${file}: is not JSON (${(err as Error).message})`); }
  const faults = viewsFaults(data);
  if (faults.length) throw new Error(faults.map((f) => `${file}: ${f.where}: ${f.message}`).join('\n'));
  return data as Views;
}

/** The cards that stand beside the account of a record or beside a story, or undefined when it has none. */
export function cardsOf(id: string, root = ROOT): PageCards | undefined {
  const file = `content/en/${id}.views.json`;
  if (!existsSync(join(root, file))) return undefined;
  const cites = join(root, `content/en/${id}.views.cites.json`);
  return { ...parseViews(readFileSync(join(root, file), 'utf8'), file), leaves: leavesOf(existsSync(cites) ? readFileSync(cites, 'utf8') : null) };
}
