// The check `claims` (target T19, decision D77): every figure that the site states about itself comes from the data of
// the build. Three questions:
//
//   1. The figures that the pages mark (site/lib/claims.ts): each is the value of derived/claims.json, and each value
//      of that file is what the data gives today. A count of what the page itself lists is compared with the counts that the
//      build recorded for that page.
//   2. The words that people and agents typed. In a string of site/strings/en.json, in a literal of the templates, the
//      library and the scripts of the site, and in a page of content/en/pages/, a number in digits, or a number word above
//      twelve, beside a noun of the museum's stock ("Records: 1,726", "two hundred records") is a fault. In the strings and the
//      code so is a share of the stock ("half the records"), and a number typed as an argument of a function that prints
//      one. In the strings, the pages and the change log a number word from four to twelve is a count too ("twelve books");
//      "two records" and "three doors" are plain speech.
//   3. Every built page, its text and its spoken attributes: a number beside a noun of the stock is marked with its
//      key, or is a fixed fact, or stands word for word in the prose or in the records that the page prints.
//
// Two more: a text that names the number of the chapters, the lands, the quarters or the doors has the number of the schema;
// and dist/llms.txt and dist/data/index.json, which state the numbers for machines, say what the records say.
//
// schema/claims.json is the short list of the fixed facts above twelve. Each row says where its words stand and why they are
// fixed; one that states a figure of the museum names its key, and is compared too.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { claimValue, PAGE_COUNT, type Claims } from '../../site/lib/claims.ts';
import { villagesOf } from '../../site/lib/derived.ts';
import { NUMBER_WORDS } from '../../site/lib/html.ts';
import { peopleWords } from '../../site/templates/place-parts.ts';
import { load } from '../../site/lib/store.ts';
import { coverageOf, NO_CHAPTER } from '../../site/lib/coverage.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { countFinder, literalsOf, typedArguments, wordsOf } from './counts.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

/**
 * A fixed fact. `where`: the string that says it (`site/strings/en.json <key>`), or the address of the page it stands on
 * (`/about/method/`). A row excuses its words there and nowhere else.
 */
export type Fixed = { where?: string; text: string; reason: string; claim?: string };
const FIXED_FILE = 'schema/claims.json';
const STRING = 'site/strings/en.json ';
const schema = (file: string) => JSON.parse(readFileSync(join(ROOT, 'schema', file), 'utf8'));
/** The label and the plural of every class and of every kind of a class. */
const LABELS = [...Object.values((schema('classes.json') as { classes: Record<string, { label: string; plural: string }> }).classes).flatMap((c) => [c.label, c.plural]),
  ...Object.values((schema('kinds.json') as { kinds: Record<string, Record<string, string[]>> }).kinds).flatMap((k) => Object.values(k).flat())];
const find = countFinder(LABELS);
/** The counts that a piece of text states: "forty doors". `shares`: also "half the doors". */
export const countsIn = (text: string, shares = false): string[] => find(text, shares).map((x) => x.phrase);
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The typed texts of question 2: the name of each string or file, its words, and whether they are prose, where a share is no fault. */
export type Typed = [where: string, text: string, prose?: boolean];

/** What is wrong with a row of the list itself. */
function rowProblem(r: Fixed): string | undefined {
  if (!r.where) return 'no `where`: name the string (site/strings/en.json <key>) or the address of the page';
  if (!r.where.startsWith(STRING) && !/^\/(?:[\w./-]+\/)?$/.test(r.where)) return '`where` is neither a string (site/strings/en.json <key>) nor the address of a page';
  if ((r.reason ?? '').trim().split(/\s+/).length < 8) return 'no reason of eight words or more';
  if (!/\bD\d+\b|\b(?:schema|docs|source|content)\/[\w./-]+/.test(r.reason)) return 'the reason names neither a source (source/…) nor the design decision (D…, schema/…, docs/…)';
  const gone = [...r.reason.matchAll(/\b(?:schema|docs|content)\/[\w./-]*\w/g)].map((m) => m[0]).find((f) => !existsSync(join(ROOT, f)));
  if (gone) return `the reason names ${gone}, which is not there`;
  if (!countsIn(r.text).length) return 'these words need no row: no number above twelve stands beside a noun of the stock';
  return undefined;
}

/** Question 2: the counts of the typed words, and the rows of the list. */
export function typedProblems(texts: Typed[], fixed: Fixed[], value: (key: string) => string): Problem[] {
  const out: Problem[] = [];
  const met = new Set<Fixed>();
  for (const [where, text, prose] of texts) {
    for (const count of countsIn(text, !prose)) {
      const row = fixed.find((r) => r.where === where && same(r.text, count));
      if (row) met.add(row);
      else out.push({ file: where, message: `"${count}" states a count with a typed number; print the figure with its key (site/lib/claims.ts), or give the words a row in ${FIXED_FILE} with the reason` });
    }
  }
  const strings = new Map([...texts].map(([where, text]) => [where, text]));
  for (const r of fixed) {
    const wrong = rowProblem(r);
    if (wrong) { out.push({ file: FIXED_FILE, message: `${r.where ?? '(nowhere)'}, "${r.text}": ${wrong}` }); continue; }
    // A string may have a place where the row has a word that the code computes; then the built pages are asked (question 3).
    if (r.where!.startsWith(STRING) && !met.has(r) && !(strings.get(r.where!) ?? '').includes('{')) out.push({ file: FIXED_FILE, message: `${r.where}, "${r.text}": these words are not there any more; take the row out` });
    if (r.claim) {
      const said = /^[\p{L}\d,.-]+/u.exec(r.text)?.[0].toLowerCase() ?? '';
      const n = NUMBER_WORDS.includes(said) ? String(NUMBER_WORDS.indexOf(said)) : /^\d/.test(said) ? said : '';
      const now = value(r.claim);
      if (n !== now) out.push({ file: FIXED_FILE, message: `${r.where}, "${r.text}" says ${n || 'no number'}, and the figure ${r.claim} is ${now}` });
    }
  }
  return out;
}
/** The numbers that a file of code types as an argument of a function that prints one, and the marks that it types itself. */
export const argumentProblems = (file: string, code: string): Problem[] =>
  [...typedArguments(code).map((x) => ({ file, message: `${x} prints a typed number; take it from the data` })),
    ...(file !== 'site/lib/claims.ts' && literalsOf(code).some((l) => l.includes('data-claim')) ? [{ file, message: 'types a mark data-claim; only the helpers of site/lib/claims.ts write one' }] : [])];

/** The parts of the museum that the commission fixed: a text may say their number, and it must be the number of the schema. */
export type Parts = { chapters: number; lands: number; quarters: number; doors: number };
const WORDS = ['four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five'];
const NOUNS = 'records|places|people|persons|monuments|objects|events|works|sources|books|stories|states|groups|pictures|regions|provinces|communes|subjects|pages|texts|accounts|chapters|lands|quarters|doors';
/** A number, at most two words between, and what the museum counts. "Two records" and "three doors" are plain speech and are not read. */
const TYPED = new RegExp(`(?<![\\w{:./-])(\\d+(?:,\\d{3})*|${[...WORDS].sort((a, b) => b.length - a.length).join('|')})(?![\\d.–-]|,)(?: [\\p{L}-]+){0,2}? (${NOUNS})\\b`, 'giu');
const valueOf = (n: string): number => (/^\d/.test(n) ? Number(n.replace(/,/g, '')) : WORDS.indexOf(n.toLowerCase()) + 4);


/**
 * The typed figures of a page or a string, the number words from four to twelve among them: "twelve books" is a count of the
 * museum, and is printed with its key. The number of a fixed part may be typed, and must be the number of the schema: "the nine
 * doors" of a museum with eight is a fault.
 */
export function typedFigures(file: string, text: string, fixed: Parts): Problem[] {
  const out: Problem[] = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.replace(/<!--.*?(?:-->|$)/g, (x) => ' '.repeat(x.length)).matchAll(TYPED)) {
      const said = m[0], n = m[1]!, noun = m[2]!.toLowerCase();
      if (Object.hasOwn(fixed, noun)) {
        const right = fixed[noun as keyof Parts];
        if (valueOf(n) !== right) out.push({ file, line: i + 1, message: `"${said}": the museum has ${right} ${noun}` });
        continue;
      }
      // A small digit is a list or a rule ("the first 12 records"); four digits are a year unless they have a comma. The finder of question 2 reads both.
      if (/^\d+$/.test(n) && (n.length < 3 || n.length === 4)) continue;
      out.push({ file, line: i + 1, message: `"${said}" is a figure that is typed; print it with its key ({{n:…}} in a page, claims() for a string)` });
    }
  });
  return out;
}

/** The numbers of llms.txt and of the index of the open data against the records of today. */
export function statedNumbers(counts: Record<string, number>, llms: string, index: { files: { class: string; records: number }[] }, fixed: Parts): Problem[] {
  const out: Problem[] = [];
  const LINES: [string, RegExp][] = [['state', /([\d,]+) states and dynasties/], ['event', /([\d,]+) events\./], ['place', /([\d,]+) places;/], ['monument', /([\d,]+) monuments and sites/],
    ['person', /([\d,]+) people and/], ['group', /and ([\d,]+) peoples, tribes/], ['work', /([\d,]+) works and/], ['source', /and ([\d,]+) sources/], ['topic', /([\d,]+) subjects/], ['route', /([\d,]+) roads and crossings/]];
  for (const [cls, re] of LINES) {
    const said = re.exec(llms)?.[1];
    if (said === undefined) out.push({ file: 'dist/llms.txt', message: `the file does not state the number of the class "${cls}"` });
    else if (valueOf(said) !== (counts[cls] ?? 0)) out.push({ file: 'dist/llms.txt', message: `the file says ${said} for the class "${cls}"; the data has ${counts[cls] ?? 0}` });
  }
  for (const [noun, re] of [['chapters', /(\d+) chapters,/], ['lands', /(\d+) lands;/], ['doors', /(\d+) kinds of place/]] as const) {
    if (Number(re.exec(llms)?.[1]) !== fixed[noun]) out.push({ file: 'dist/llms.txt', message: `the file does not say ${fixed[noun]} ${noun}` });
  }
  const held: Record<string, number> = {};
  for (const f of index.files) held[f.class] = (held[f.class] ?? 0) + f.records;
  for (const cls of new Set([...Object.keys(held), ...Object.keys(counts)])) {
    if (held[cls] !== undefined && held[cls] !== counts[cls]) out.push({ file: 'dist/data/index.json', message: `the open data has ${held[cls]} records of the class "${cls}"; the data has ${counts[cls] ?? 0}` });
  }
  return out;
}

const MARK = /<span data-claim="([^"]*)">([\s\S]*?)<\/span>/g;
/** Question 1 for one page. `file` is its place in the folder of the build: `dist/person/x/index.html`. */
export function markProblems(file: string, html: string, claims: Pick<Claims, 'values' | 'pages'>): Problem[] {
  const out: Problem[] = [];
  let marks = 0;
  const listed: string[] = [];
  for (const m of html.matchAll(MARK)) {
    marks++;
    const key = m[1]!.replace(/&amp;/g, '&');
    const said = m[2]!.replace(/<[^>]*>/g, '').trim();
    const value = claims.values[key];
    if (key === PAGE_COUNT) listed.push(said);
    else if (value === undefined) out.push({ file, message: `the figure "${said}" has the key ${key}, which derived/claims.json does not have` });
    else if (value !== said) out.push({ file, message: `the figure ${key} is "${said}" on the page and "${value}" in derived/claims.json` });
  }
  // The counts of the page's own lists, one by one in their order.
  const counted = claims.pages[file.replace(/^dist\//, '')] ?? [];
  for (let i = 0; i < Math.max(listed.length, counted.length); i++) {
    if (listed[i] !== counted[i]) { out.push({ file, message: `count ${i + 1} of the page is "${listed[i] ?? 'not there'}", and the build counted "${counted[i] ?? 'nothing'}" (derived/claims.json)` }); break; }
  }
  const all = html.split('data-claim=').length - 1;
  if (all !== marks) out.push({ file, message: `${all - marks} element(s) carry data-claim and do not come from the helper of site/lib/claims.ts` });
  return out;
}

const patterns = new Map<string, RegExp>();
/** The words of a string as a page prints them: each place of the string holds a few words. */
function patternOf(text: string): RegExp {
  let p = patterns.get(text);
  if (!p) patterns.set(text, p = new RegExp(text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().split(/\{\d\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^|]{1,80}?'), 'gu'));
  return p;
}
/** The words of a page without its fixed facts: a row takes its own words out of its own string, or out of its own page. */
function excused(words: string, file: string, fixed: Fixed[], met: Set<Fixed>, strings: Record<string, string>): string {
  for (const r of fixed) {
    if (!r.where) continue;
    const take = (s: string): string => { const at = s.toLowerCase().indexOf(r.text.toLowerCase()); if (at < 0) return s; met.add(r); return `${s.slice(0, at)}\u25a1${s.slice(at + r.text.length)}`; };
    const text = r.where.startsWith(STRING) ? strings[r.where.slice(STRING.length)] : undefined;
    if (text) words = words.replace(patternOf(text), take);
    else if (`dist${r.where}index.html` === file) words = take(words);
  }
  return words;
}

/**
 * Question 3 for one page. `printed`: whether words stand in the prose or in the records, which state what their sources
 * say. A page that speaks of the museum itself is asked without it. `strings`: the strings of the interface, by which a
 * row knows its own words on a page. `chapters`: the number and the name of each chapter ("15 Zawiyas …"), which is no count.
 */
export function pageCounts(file: string, html: string, fixed: Fixed[], printed: (words: string) => boolean, met: Set<Fixed> = new Set(), strings: Record<string, string> = {}, chapters: string[] = []): Problem[] {
  const out = new Map<string, Problem>();
  const { text, spoken } = wordsOf(html);
  let said: string | undefined;
  const look = (all: string, attribute: boolean) => {
    const words = excused(chapters.reduce((x, c) => x.replaceAll(c, ' | '), all), file, fixed, met, strings);
    for (const { phrase, sentence } of find(words)) {
      if (out.has(phrase)) continue;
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

/** The names of events that begin with the year of the event: "1960 Agadir earthquake" is a name, and its year counts no earthquakes. */
export const yearNames = (events: Pick<Rec, 'label' | 'start'>[]): string[] =>
  events.map((r) => ({ name: r.label, year: r.start?.y })).filter(({ name, year }) => year !== undefined && name.startsWith(`${year} `)).map(({ name }) => name);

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
  // The table of votes is data too: each row has its source and the words of its page.
  add((JSON.parse(readFileSync(join(ROOT, 'derived', 'elections.json'), 'utf8')) as { rows: unknown[] }).rows);
  const all = parts.join('\n').replace(/[^\S\n]+/g, ' ').replace(/([^\n])\n(?!\n)/g, '$1 ');
  const seen = new Map<string, boolean>();
  // Words with a count are looked for only where their count stands. The pages of the communes ask for tens of thousands of names with a
  // count, few counts differ, and most of them stand nowhere.
  const spots = new Map<string, number[]>();
  const spotsOf = (count: string): number[] => {
    let at = spots.get(count);
    if (!at) { at = []; for (let i = all.indexOf(count); i >= 0; i = all.indexOf(count, i + 1)) at.push(i); spots.set(count, at); }
    return at;
  };
  return (words) => {
    let x = seen.get(words);
    if (x === undefined) {
      const m = /\d[\d,.]* \p{L}+/u.exec(words);
      seen.set(words, x = m ? spotsOf(m[0]).some((i) => i >= m.index && all.startsWith(words, i - m.index)) : all.includes(words));
    }
    return x;
  };
}

/** The rows of the villages (derived/villages/) are data too: the page of a commune prints the count of each. They excuse the words of that one page. */
function villageWords(file: string): string {
  const slug = /^place\/([^/]+)\/index\.html$/.exec(file)?.[1];
  return (slug ? villagesOf(`place/${slug}`)?.rows ?? [] : []).flatMap((r) => (r.people === undefined ? [] : [peopleWords(r.people, r.at)])).join('\n');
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
      ...readdirSync(join(ROOT, 'changelog.d')).filter((f) => f.endsWith('.md')).sort().map((f): Typed => [`changelog.d/${f}`, readFileSync(join(ROOT, 'changelog.d', f), 'utf8'), true]),
    ];
    const lands = schema('lands.json') as { lands: unknown[]; quarters: unknown[] };
    const parts: Parts = { chapters: store.chapters.length, lands: lands.lands.length, quarters: lands.quarters.length, doors: store.doors.length };
    const { fixed } = schema('claims.json') as { fixed: Fixed[] };
    const out = [...typedProblems(typed, fixed, (key) => claimValue(store, key)), ...code.flatMap(([f, c]) => argumentProblems(f, c)),
      ...typed.filter(([where]) => !where.startsWith('site/') || where.startsWith(STRING)).flatMap(([where, text]) => typedFigures(where, text, parts))];
    const dist = join(ROOT, 'dist');
    const file = join(ROOT, 'derived', 'claims.json');
    if (!existsSync(join(dist, 'index.html')) || !existsSync(file)) return [...out, { file: 'derived/claims.json', message: 'the site is not built; run `npm run build` first' }];
    const claims = JSON.parse(readFileSync(file, 'utf8')) as Claims;
    for (const [key, value] of Object.entries(claims.values)) {
      const now = claimValue(store, key);
      if (now !== value) out.push({ file: 'derived/claims.json', message: `${key} is "${value}" in the build and "${now}" in the data; build the site again` });
    }
    const counts: Record<string, number> = {};
    for (const r of allRecords()) { const cls = r.id.slice(0, r.id.indexOf('/')); counts[cls] = (counts[cls] ?? 0) + 1; }
    out.push(...statedNumbers(counts, readFileSync(join(dist, 'llms.txt'), 'utf8'), JSON.parse(readFileSync(join(dist, 'data', 'index.json'), 'utf8')), parts));
    // The method page prints a row for each class that has a record and for each chapter.
    const method = join(dist, 'about', 'method', 'index.html');
    const measured = coverageOf(store);
    const asked = [...Object.keys(measured.classes).filter((c) => measured.classes[c]!.records), ...store.chapters.map((c) => c.id), NO_CHAPTER];
    const said = existsSync(method) ? readFileSync(method, 'utf8') : '';
    for (const row of asked) for (const field of ['records', 'pages', 'below', 'accounts', 'im', 'pictures']) if (!said.includes(`data-claim="coverage:${row}:${field}"`)) out.push({ file: 'dist/about/method/index.html', message: `the page does not print the figure coverage:${row}:${field}` });
    const chapters = [...store.chapters.map((c) => `${c.n} ${c.label}`), ...yearNames([...allRecords(['event'])])];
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
      const rows = villageWords(f);
      out.push(...markProblems(`dist/${f}`, html, claims), ...pageCounts(`dist/${f}`, html, fixed, about ? () => false : (words) => printed(words) || (rows !== '' && rows.includes(words)), met, strings, chapters));
      if (MUST_MARK.includes(f) && !html.includes('data-claim=')) out.push({ file: `dist/${f}`, message: 'the page speaks of the museum and marks no figure' });
    }
    for (const r of fixed) if (r.where && !met.has(r)) out.push({ file: FIXED_FILE, message: `${r.where}, "${r.text}": no built page says these words any more; take the row out` });
    claimsCheck.note = `${pagesRead} pages read, ${marked} marked figures, ${fixed.length} fixed facts`;
    return out;
  },
};
