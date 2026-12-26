// The check `claims` (target T19, decision D77): every figure that the site states about itself comes from the data of
// the build. Three questions:
//
//   1. The figures that the pages mark (site/lib/claims.ts): each is the value of derived/claims.json, and each value
//      of that file is what the data gives today.
//   2. The words that people and agents typed: a string of site/strings/en.json or a page of content/en/pages/ that states a
//      count of the museum's own things ("41 people", "eight doors") is a fault. schema/claims-allowed.json names the
//      few that may stay, each with a reason; one that states a figure of the museum names its key, and is compared too.
//   3. The home page and the pages about the museum, as built: no count of the museum's things stands there unmarked.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { claimValue, type Claims } from '../../site/lib/claims.ts';
import { load } from '../../site/lib/store.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

export type Allowed = { where: string; text: string; reason: string; claim?: string };
const ALLOWED_FILE = 'schema/claims-allowed.json';
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** What the museum counts of its own. */
const THINGS = 'records?|sources?|pictures?|photographs?|pages?|languages?|years?|places?|people|persons?|objects?|monuments?|sites?|books?|chapters?|lands?|doors?|stories|story|exhibits?|texts?|accounts?|works?|events?|states?|dynasties|museums?|collections?|routes?|roads?|topics?|subjects?|groups?|kinds of place';
// A number, at most two words between, and the thing: "1,726 places", "eight doors", "first two chapters". "One" is
// mostly the article ("one page"), and a number after a letter, a dot, a slash or a hyphen is a part of a name ("CC BY 4.0").
// "9,000 years ago" is a date.
const COUNT = new RegExp(`(?<![\\p{L}\\p{N}.,:/#-])(\\d{1,3}(?:,\\d{3})+|\\d+|${WORDS.slice(2).join('|')}|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundreds|a hundred|thousands|a thousand)(?:[ -](?!of\\b|and\\b|or\\b|to\\b|the\\b)[\\p{L}’'-]+){0,2}? (?:${THINGS})(?![\\p{L}\\p{N}-]| ago\\b)`, 'giu');

// "Two records" and "three pages" are what a visitor chooses or reads. Of a thing that the museum has a fixed number of, they are a count too.
const FEW = /^(?:two|three) (?!.*(?:chapters?|lands?|doors?|languages?)$)/i;
/** The counts that a piece of text states: "eight doors". */
export function countsIn(text: string): string[] {
  return [...text.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\s+/g, ' ').matchAll(COUNT)].map((m) => m[0]).filter((x) => !FEW.test(x));
}
const plain = (html: string): string => html.replace(/<(script|style|svg|title|head)\b[\s\S]*?<\/\1>/g, ' ')
  .replace(/<\/?(?:p|li|ul|ol|div|td|th|tr|table|caption|h[1-6]|section|dd|dt|dl|nav|header|footer|form|label|button|a|article|main|aside)\b[^>]*>/g, ' | ')
  .replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');

/** A list of allowed counts that remembers which of them were met. */
class Allow {
  readonly met = new Set<Allowed>();
  readonly rows: Allowed[];
  constructor(rows: Allowed[]) { this.rows = rows; }
  has(where: string, count: string): boolean {
    const row = this.rows.find((r) => r.where === where && r.text.toLowerCase() === count.toLowerCase());
    if (row) this.met.add(row);
    return Boolean(row);
  }
}

/** Question 2: the counts of the typed words. `texts`: the name of each string or file, and its words. */
export function typedProblems(texts: Iterable<[string, string]>, allowed: Allowed[], value: (key: string) => string): Problem[] {
  const out: Problem[] = [];
  const allow = new Allow(allowed);
  for (const [where, text] of texts) {
    for (const count of countsIn(text)) {
      if (!allow.has(where, count)) out.push({ file: where, message: `"${count}" states a count with a typed number; print the figure with its key (site/lib/claims.ts), or give the words a row in ${ALLOWED_FILE} with the reason` });
    }
  }
  for (const r of allowed) {
    if ((r.reason ?? '').trim().split(/\s+/).length < 5) out.push({ file: ALLOWED_FILE, message: `${r.where}, "${r.text}": no reason` });
    if (!allow.met.has(r)) out.push({ file: ALLOWED_FILE, message: `${r.where}, "${r.text}": these words are not there any more; take the row out` });
    if (r.claim) {
      const said = new RegExp(COUNT.source, 'iu').exec(r.text)?.[1]?.toLowerCase() ?? '';
      const n = WORDS.includes(said) ? String(WORDS.indexOf(said)) : said;
      const now = value(r.claim);
      if (n !== now) out.push({ file: r.where, message: `"${r.text}" says ${n || 'no number'}, and the figure ${r.claim} is ${now}` });
    }
  }
  return out;
}

const MARK = /<span data-claim="([^"]*)">([\s\S]*?)<\/span>/g;
/** Questions 1 and 3 for one page. `whole`: the page may state no count without a mark. */
export function pageProblems(file: string, html: string, claims: Pick<Claims, 'values'>, whole: boolean): Problem[] {
  const out: Problem[] = [];
  let marks = 0;
  for (const m of html.matchAll(MARK)) {
    marks++;
    const key = m[1]!.replace(/&amp;/g, '&');
    const said = plain(m[2]!).trim();
    const value = claims.values[key];
    if (value === undefined) out.push({ file, message: `the figure "${said}" has the key ${key}, which derived/claims.json does not have` });
    else if (value !== said) out.push({ file, message: `the figure ${key} is "${said}" on the page and "${value}" in derived/claims.json` });
  }
  const all = html.split('data-claim=').length - 1;
  if (all !== marks) out.push({ file, message: `${all - marks} element(s) carry data-claim and do not come from the helper of site/lib/claims.ts` });
  // The menus and the foot are the same on every page; what a page says stands in <main>.
  const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? html;
  if (whole) for (const count of countsIn(plain(main.replace(MARK, '\u25a1')))) out.push({ file, message: `"${count}" is a count without a mark; print it with its key (site/lib/claims.ts)` });
  return out;
}

const pagesUnder = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('index.html')).sort() : []);
/** The pages that speak of the museum itself, and must each carry a marked figure. */
export const MUST_MARK = ['index.html', 'about/index.html', 'about/method/index.html', 'about/data/index.html'];

export const claimsCheck: Check = {
  name: 'claims',
  about: 'every figure that the site states about itself is printed from the data of the build, and no count is typed (T19)',
  run(): Problem[] {
    const store = load();
    const strings = JSON.parse(readFileSync(join(ROOT, 'site', 'strings', 'en.json'), 'utf8')) as Record<string, string>;
    const pages = join(ROOT, 'content', 'en', 'pages');
    const typed: [string, string][] = [
      ...Object.entries(strings).map(([k, v]): [string, string] => [`site/strings/en.json ${k}`, v]),
      ...readdirSync(pages).filter((f) => f.endsWith('.md')).sort().map((f): [string, string] => [`content/en/pages/${f}`, readFileSync(join(pages, f), 'utf8')]),
    ];
    const { allowed } = JSON.parse(readFileSync(join(ROOT, ALLOWED_FILE), 'utf8')) as { allowed: Allowed[] };
    const out = typedProblems(typed, allowed, (key) => claimValue(store, key));
    const dist = join(ROOT, 'dist');
    const file = join(ROOT, 'derived', 'claims.json');
    if (!existsSync(join(dist, 'index.html')) || !existsSync(file)) return [...out, { file: 'derived/claims.json', message: 'the site is not built; run `npm run build` first' }];
    const claims = JSON.parse(readFileSync(file, 'utf8')) as Claims;
    for (const [key, value] of Object.entries(claims.values)) {
      const now = claimValue(store, key);
      if (now !== value) out.push({ file: 'derived/claims.json', message: `${key} is "${value}" in the build and "${now}" in the data; build the site again` });
    }
    let marked = 0;
    // An allowed string is allowed where it is printed too.
    const typedHere = allowed.map((r) => r.text.toLowerCase());
    for (const f of pagesUnder(dist)) {
      const html = readFileSync(join(dist, f), 'utf8');
      const about = f === 'index.html' || (f.startsWith('about/') && f !== 'about/changelog/index.html');
      if (!about && !html.includes('data-claim=')) continue;
      marked += html.split('data-claim=').length - 1;
      out.push(...pageProblems(`dist/${f}`, html, claims, about).filter((p) => !typedHere.some((x) => p.message.toLowerCase().startsWith(`"${x}" is a count`))));
      if (MUST_MARK.includes(f) && !html.includes('data-claim=')) out.push({ file: `dist/${f}`, message: 'the page speaks of the museum and marks no figure' });
    }
    claimsCheck.note = `${marked} marked figures`;
    return out;
  },
};
