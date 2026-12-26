// The check `claims` (target T19, decision D77): every figure that the site states about itself comes from the data of
// the build. Three questions:
//
//   1. The figures that the pages mark (site/lib/claims.ts): each is the value of derived/claims.json, and each value
//      of that file is what the data gives today.
//   2. The words that people and agents typed. In a string of site/strings/en.json and in a literal of the templates,
//      the library and the scripts of the site, a number in digits or in words that stands in one sentence with a noun
//      of the museum's stock ("eight doors", "Records: 1,726") is a fault, and so is a number typed as an argument of
//      `t` or `num`. In a page of content/en/pages/ a number beside such a noun is one. schema/claims.json is the short list
//      of the fixed facts that may stay, each with its reason; one that states a figure of the museum names its key,
//      and is compared too.
//   3. Every built page, its text and its spoken attributes: a number beside a noun of the stock is marked with its
//      key, or is a fixed fact, or stands word for word in the prose or in the records that the page prints.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { claimValue, PAGE_COUNT, type Claims } from '../../site/lib/claims.ts';
import { NUMBER_WORDS } from '../../site/lib/html.ts';
import { load } from '../../site/lib/store.ts';
import { countFinder, literalsOf, typedArguments, wordsOf } from './counts.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/** A fixed fact. `where`: the string or the file that types it; without it, the words of a built page that the code computes. */
export type Fixed = { where?: string; text: string; reason: string; claim?: string };
const FIXED_FILE = 'schema/claims.json';
const LABELS = Object.values((JSON.parse(readFileSync(join(ROOT, 'schema', 'classes.json'), 'utf8')) as { classes: Record<string, { label: string; plural: string }> }).classes).flatMap((c) => [c.label, c.plural]);
const find = countFinder(LABELS);
/** The counts that a piece of text states: "eight doors". `near`: only a number beside its noun. */
export const countsIn = (text: string, near = false): string[] => find(text, near).map((x) => x.phrase);
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The typed texts of question 2: the name of each string or file, its words, and whether only a number beside its noun counts. */
export type Typed = [where: string, text: string, near?: boolean];

/** Question 2: the counts of the typed words, and the rows of the list. */
export function typedProblems(texts: Iterable<Typed>, fixed: Fixed[], value: (key: string) => string): Problem[] {
  const out: Problem[] = [];
  const met = new Set<Fixed>();
  for (const [where, text, near] of texts) {
    for (const count of countsIn(text, near)) {
      const row = fixed.find((r) => r.where === where && same(r.text, count));
      if (row) met.add(row);
      else out.push({ file: where, message: `"${count}" states a count with a typed number; print the figure with its key (site/lib/claims.ts), or give the words a row in ${FIXED_FILE} with the reason` });
    }
  }
  for (const r of fixed) {
    const at = r.where ?? 'the built pages';
    if ((r.reason ?? '').trim().split(/\s+/).length < 5) out.push({ file: FIXED_FILE, message: `${at}, "${r.text}": no reason` });
    if (r.where && !met.has(r)) out.push({ file: FIXED_FILE, message: `${at}, "${r.text}": these words are not there any more; take the row out` });
    if (r.claim) {
      const said = /^[\p{L}\d,.-]+/u.exec(r.text)?.[0].toLowerCase() ?? '';
      const n = NUMBER_WORDS.includes(said) ? String(NUMBER_WORDS.indexOf(said)) : /^\d/.test(said) ? said : '';
      const now = value(r.claim);
      if (n !== now) out.push({ file: r.where ?? FIXED_FILE, message: `"${r.text}" says ${n || 'no number'}, and the figure ${r.claim} is ${now}` });
    }
  }
  return out;
}
/** The numbers that a file of code types as an argument of `t` or `num`. */
export const argumentProblems = (file: string, code: string): Problem[] =>
  typedArguments(code).map((x) => ({ file, message: `${x} prints a typed number; take it from the data` }));

const MARK = /<span data-claim="([^"]*)">([\s\S]*?)<\/span>/g;
/** Question 1 for one page. */
export function markProblems(file: string, html: string, claims: Pick<Claims, 'values'>): Problem[] {
  const out: Problem[] = [];
  let marks = 0;
  for (const m of html.matchAll(MARK)) {
    marks++;
    const key = m[1]!.replace(/&amp;/g, '&');
    const said = m[2]!.replace(/<[^>]*>/g, '').trim();
    const value = claims.values[key];
    if (key === PAGE_COUNT) { if (!/^\d[\d,]*$/.test(said)) out.push({ file, message: `the count of the page "${said}" is no number` }); }
    else if (value === undefined) out.push({ file, message: `the figure "${said}" has the key ${key}, which derived/claims.json does not have` });
    else if (value !== said) out.push({ file, message: `the figure ${key} is "${said}" on the page and "${value}" in derived/claims.json` });
  }
  const all = html.split('data-claim=').length - 1;
  if (all !== marks) out.push({ file, message: `${all - marks} element(s) carry data-claim and do not come from the helper of site/lib/claims.ts` });
  return out;
}

/**
 * Question 3 for one page. `printed`: whether words stand in the prose or in the records, which state what their sources
 * say. A page that speaks of the museum itself is asked without it.
 */
export function pageCounts(file: string, html: string, fixed: Fixed[], printed: (words: string) => boolean, met: Set<Fixed> = new Set()): Problem[] {
  const out = new Map<string, Problem>();
  const { text, spoken } = wordsOf(html);
  let said: string | undefined;
  const look = (words: string, attribute: boolean) => {
    for (const { phrase, sentence } of find(words, true)) {
      if (out.has(phrase)) continue;
      const row = fixed.find((r) => same(r.text, phrase) || (r.where && r.text.toLowerCase().includes(phrase.toLowerCase())));
      if (row) { met.add(row); continue; }
      // An attribute takes no element: it may repeat a figure that the page prints with its mark.
      if (attribute) {
        said ??= wordsOf(html, true).text;
        if (said.includes(phrase) && !text.includes(phrase)) continue;
      }
      // The words that stand round the count, so that a count of another text excuses nothing.
      const at = sentence.indexOf(phrase);
      const end = at + phrase.length;
      const before = /\S+ $/.exec(sentence.slice(0, at))?.[0] ?? '';
      const after = /^ ?\S+/.exec(sentence.slice(end))?.[0] ?? '';
      if ((before || after) ? (before && printed(before + phrase)) || (after && printed(phrase + after)) : printed(phrase)) continue;
      out.set(phrase, { file, message: `"${phrase}" is a count without a mark; print it with its key (site/lib/claims.ts), or give the words a row in ${FIXED_FILE} with the reason` });
    }
  };
  look(text, false);
  look(spoken, true);
  return [...out.values()];
}

/** The words of the prose and of the records, one text. The pages about the museum are its own words and are not in it. */
function printedWords(): (words: string) => boolean {
  const parts: string[] = [];
  const add = (v: unknown): void => { if (typeof v === 'string') parts.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) add(x); };
  for (const f of readdirSync(join(ROOT, 'data'), { recursive: true, encoding: 'utf8' })) {
    if (f.endsWith('.jsonl')) for (const line of readFileSync(join(ROOT, 'data', f), 'utf8').split('\n')) if (line) add(JSON.parse(line));
  }
  for (const f of readdirSync(join(ROOT, 'content', 'en'), { recursive: true, encoding: 'utf8' })) {
    if (/\.(?:md|json)$/.test(f) && !f.startsWith('pages/')) parts.push(readFileSync(join(ROOT, 'content', 'en', f), 'utf8').replace(/[*_`]|\[\^?[^\]]*\](?!\()|\]\([^)]*\)|\[/g, ''));
  }
  const all = parts.join('\n').replace(/[^\S\n]+/g, ' ').replace(/([^\n])\n(?!\n)/g, '$1 ');
  const seen = new Map<string, boolean>();
  return (words) => { let x = seen.get(words); if (x === undefined) seen.set(words, x = all.includes(words)); return x; };
}

/** The files of the site whose literals reach a reader. */
function codeOfSite(): [string, string][] {
  return ['site/templates', 'site/lib', 'site/scripts'].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => /\.(?:ts|js)$/.test(f) && !f.endsWith('.d.ts')).sort()
    .map((f): [string, string] => [`${d}/${f}`, readFileSync(join(ROOT, d, f), 'utf8')]));
}
const typedOfCode = (file: string, code: string): Typed[] => literalsOf(code).map((l): Typed => { const w = wordsOf(l); return [file, `${w.text} | ${w.spoken}`]; });

/** The pages that speak of the museum itself, and must each carry a marked figure. */
export const MUST_MARK = ['index.html', 'about/index.html', 'about/method/index.html', 'about/data/index.html'];

export const claimsCheck: Check = {
  name: 'claims',
  about: 'every figure that the site states about itself is printed from the data of the build, and no count is typed (T19)',
  run(): Problem[] {
    const store = load();
    const strings = JSON.parse(readFileSync(join(ROOT, 'site', 'strings', 'en.json'), 'utf8')) as Record<string, string>;
    const pages = join(ROOT, 'content', 'en', 'pages');
    const code = codeOfSite();
    const typed: Typed[] = [
      ...Object.entries(strings).map(([k, v]): Typed => [`site/strings/en.json ${k}`, v.replace(/<[^>]*>/g, '')]),
      ...code.flatMap(([f, c]) => typedOfCode(f, c)),
      ...readdirSync(pages).filter((f) => f.endsWith('.md')).sort().map((f): Typed => [`content/en/pages/${f}`, readFileSync(join(pages, f), 'utf8'), true]),
    ];
    const { fixed } = JSON.parse(readFileSync(join(ROOT, FIXED_FILE), 'utf8')) as { fixed: Fixed[] };
    const out = [...typedProblems(typed, fixed, (key) => claimValue(store, key)), ...code.flatMap(([f, c]) => argumentProblems(f, c))];
    const dist = join(ROOT, 'dist');
    const file = join(ROOT, 'derived', 'claims.json');
    if (!existsSync(join(dist, 'index.html')) || !existsSync(file)) return [...out, { file: 'derived/claims.json', message: 'the site is not built; run `npm run build` first' }];
    const claims = JSON.parse(readFileSync(file, 'utf8')) as Claims;
    for (const [key, value] of Object.entries(claims.values)) {
      const now = claimValue(store, key);
      if (now !== value) out.push({ file: 'derived/claims.json', message: `${key} is "${value}" in the build and "${now}" in the data; build the site again` });
    }
    let marked = 0;
    const met = new Set<Fixed>();
    const printed = printedWords();
    let pagesRead = 0;
    for (const f of readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.html')).sort()) {
      const html = readFileSync(join(dist, f), 'utf8');
      // The pages that speak of the museum itself print no record: nothing excuses a count there but its mark or its row.
      const about = f === 'index.html' || (f.startsWith('about/') && f !== 'about/changelog/index.html');
      pagesRead++;
      marked += html.split('data-claim=').length - 1;
      out.push(...markProblems(`dist/${f}`, html, claims), ...pageCounts(`dist/${f}`, html, fixed, about ? () => false : printed, met));
      if (MUST_MARK.includes(f) && !html.includes('data-claim=')) out.push({ file: `dist/${f}`, message: 'the page speaks of the museum and marks no figure' });
    }
    for (const r of fixed) if (!r.where && !met.has(r)) out.push({ file: FIXED_FILE, message: `"${r.text}": no built page says these words any more; take the row out` });
    claimsCheck.note = `${pagesRead} pages read, ${marked} marked figures`;
    return out;
  },
};
