// check:voice. The museum's own voice does not use the words of schema/voice.json (docs/editorial/frames.md, section 6).
// It reads the texts of content/en/**/*.md, the interface strings of site/strings/en.json and the labels of the records
// in data/, but not those of sources and works: such a label is the title of a work. A word may stand in
// quotation marks (the ingest puts them around a title of a holder), in the title of a work in italics, and in a view, under the name of its holder: there it is not the
// museum that speaks. The perspectives cards (*.views.json) are read by the check `perspectives`. Words of time are read
// in accounts only: not in the strings, and not in the pages about the museum (content/en/pages/). The check never
// reads docs/, where the lists themselves stand.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { read, ROOT, trackedFiles, type Check, type Problem } from './lib.ts';

/** One entry of a list of schema/voice.json. */
export type Word = { pattern: string; word: string; instead?: string; only?: 'accounts'; case?: boolean };
export type CareWord = { pattern: string; word: string; kind: string };
export type Hit<W> = { line: number; found: string; entry: W };

const lists = JSON.parse(readFileSync(join(ROOT, 'schema', 'voice.json'), 'utf8')) as { never: Word[]; care: CareWord[] };
export const NEVER = lists.never;
export const CARE = lists.care;
/** The words that count outside an account too: all but the words of time. */
export const EVERYWHERE = NEVER.filter((w) => w.only !== 'accounts');

const STRINGS = 'site/strings/en.json';

/** Puts spaces in the place of a piece of text and keeps its line ends, so that the lines of the hits stay true. */
const blank = (s: string): string => s.replace(/[^\n]/g, ' ');

/** Cuts a text at its empty lines. The pieces together are the whole text. */
const paragraphs = (text: string): string[] => text.split(/(?<=\n)(?=[ \t]*\n)/);

/**
 * The text without what stands in quotation marks. A pair of marks stands in one paragraph. Where a paragraph has an
 * odd number of straight marks nobody can say which words are quoted, so its straight marks hide nothing.
 */
export function outsideQuotations(text: string): string {
  return paragraphs(text).map((p) => {
    const curly = p.replace(/“[^“”]*”/g, blank);
    return (curly.match(/"/g)?.length ?? 0) % 2 ? curly : curly.replace(/"[^"]*"/g, blank);
  }).join('');
}

/** The text of a prose file as a reader sees it: no front part but its title and lines, no marker, address, code or note to the builder. */
export function shownText(source: string): string {
  let text = source;
  const front = /^---\n[\s\S]*?\n---\n/.exec(text)?.[0] ?? '';
  if (front) text = front.replace(/^(?!(?:title|line|desc):).*$/gm, blank).replace(/^(?:title|line|desc):/gm, blank) + text.slice(front.length);
  for (const pattern of [/<!--[\s\S]*?-->/g, /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1/gm, /`[^`\n]*`/g, /\{cite:[^{}\n]*\}/g, /\{\{[^{}\n]*\}\}/g, /(?<=\])\([^()\n]*\)/g, /\bhttps?:\/\/[^\s)>]+/g]) text = text.replace(pattern, blank);
  return text;
}

/** The museum's own voice in a prose file: the shown text without quotations, titles in italics and views. */
export function ownVoice(source: string): string {
  let inView = false;
  const text = shownText(source).split('\n').map((line) => {
    const directive = /^::\s*([a-z]+)/.exec(line)?.[1];
    if (directive === 'view') { inView = true; return line.replace(/^::\s*view/, blank); }
    if (directive === 'end' || /^##\s/.test(line)) inView = false;
    return directive || inView ? blank(line) : line;
  }).join('\n');
  return outsideQuotations(text
    .replace(/(?<![*\\\w])\*(?![*\s])[^*\n]*[^*\s\\]\*(?![*\w])/g, blank)
    .replace(/(?<![_\\\w])_(?![_\s])[^_\n]*[^_\s\\]_(?![_\w])/g, blank));
}

const compiled = new Map<string, RegExp>();
function regex(w: { pattern: string; case?: boolean }): RegExp {
  const key = `${w.case ? 1 : 0}${w.pattern}`;
  let re = compiled.get(key);
  if (!re) { re = new RegExp(w.pattern.replaceAll(' ', '\\s+'), w.case ? 'g' : 'gi'); compiled.set(key, re); }
  return re;
}

/** The words of a list in a text, each with its line, in the order of the text. */
export function wordHits<W extends { pattern: string; case?: boolean }>(text: string, words: W[]): Hit<W>[] {
  const out: (Hit<W> & { at: number })[] = [];
  let line = 1;
  let start = 0;
  for (const p of paragraphs(text)) {
    for (const entry of words) for (const m of p.matchAll(regex(entry))) out.push({ at: start + m.index, line: line + p.slice(0, m.index).split('\n').length - 1, found: m[0].replace(/\s+/g, ' '), entry });
    line += p.split('\n').length - 1;
    start += p.length;
  }
  return out.sort((a, b) => a.at - b.at).map(({ at: _, ...hit }) => hit);
}

/** True for a text that tells history. The pages about the museum are no accounts. */
export const isAccount = (file: string): boolean => /^content\/en\/(?!pages\/).+\.md$/.test(file);

const words = (h: Hit<Word>): string => `"${h.found}" is a word that the museum's own voice does not use${h.entry.instead ? `; write ${h.entry.instead}` : ''} (schema/voice.json, "${h.entry.word}")`;

/** The problems of one prose file. */
export function voiceProblems(file: string, source: string, list: Word[] = isAccount(file) ? NEVER : EVERYWHERE): Problem[] {
  return wordHits(ownVoice(source), list).map((h) => ({ file, line: h.line, message: words(h) }));
}

/** The problems of the interface strings. `source` is the text of the JSON file: one string on each line. */
export function stringProblems(file: string, source: string): Problem[] {
  const lines = source.split('\n');
  return Object.entries(JSON.parse(source) as Record<string, string>).flatMap(([key, value]) => {
    const at = lines.findIndex((l) => l.trimStart().startsWith(`${JSON.stringify(key)}:`)) + 1;
    return wordHits(outsideQuotations(value), EVERYWHERE).map((h) => ({ file, ...(at ? { line: at } : {}), message: `${key}: ${words(h)}` }));
  });
}

/** The problems of the labels of a shard. The label of a source or a work is a title that somebody else gave. */
export function labelProblems(file: string, source: string): Problem[] {
  return source.split('\n').flatMap((l, i) => {
    if (!l) return [];
    const r = JSON.parse(l) as { id: string; label?: string };
    if (!r.label || /^(?:source|work)\//.test(r.id)) return [];
    return wordHits(outsideQuotations(r.label), EVERYWHERE).map((h) => ({ file, line: i + 1, message: `the label of ${r.id}: ${words(h)}; a title of a holder stands in quotation marks` }));
  });
}

export const voiceCheck: Check = {
  name: 'voice',
  about: "the museum's own voice uses no word of judgment, of one party or of an unnamed present (schema/voice.json)",
  run(): Problem[] {
    return [
      ...trackedFiles().filter((f) => f.startsWith('content/en/') && f.endsWith('.md')).flatMap((f) => voiceProblems(f, read(f).toString('utf8'))),
      ...trackedFiles().filter((f) => /^data\/.+\.jsonl$/.test(f)).flatMap((f) => labelProblems(f, read(f).toString('utf8'))),
      ...stringProblems(STRINGS, read(STRINGS).toString('utf8')),
    ];
  },
};
