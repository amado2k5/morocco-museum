// Finds the counts that a text states of the museum's own stock: "two hundred records", "over 300 rulers",
// "Records: 1,726", "the fourteen lands". The check `claims` (tools/check/claims.ts) uses it on every string and template of
// the site and on every built page. The rule: a number in digits, or a number word above twelve, that stands beside a noun
// of the stock is a count. A number word from two to twelve is none here ("two records"): on a page of records it is how a
// sentence speaks. In the strings, the pages and the change log the check reads those from four to twelve itself (`typedFigures`). "A dozen" and "dozens" are counts. In the strings and templates a share of the stock ("half the records",
// "most pictures", "a third of the objects") is one too.

/** The nouns of the stock beside the labels of the classes and of their kinds. */
const STOCK = ['record', 'source', 'picture', 'photograph', 'page', 'language', 'year', 'place', 'person', 'persons', 'people', 'object', 'monument', 'site', 'book',
  'chapter', 'land', 'door', 'story', 'exhibit', 'text', 'account', 'work', 'event', 'state', 'dynasty', 'museum', 'library', 'collection', 'route', 'road', 'topic',
  'subject', 'group', 'kind', 'region', 'province', 'prefecture', 'commune', 'city', 'town', 'village', 'ruler', 'sultan', 'manuscript', 'hall', 'film', 'sound', 'map'];
const plural = (w: string): string => (/(?:s|people)$/.test(w) ? w : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);

const UNIT = 'two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
const BIG = 'dozens?|hundreds?|thousands?|millions?';
const ONES = 'one|two|three|four|five|six|seven|eight|nine';
const WORD = `(?:(?:an? |one )(?:${BIG})|(?:${UNIT})(?:-(?:${ONES}))?|${BIG})`;
const NUMBER = `(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|${WORD})(?:(?: | of | and |-)(?:${WORD}))*`;
// A number after a letter, a dot, a slash, a hyphen or a degree sign is a part of a name, an address or a measure.
const NUMBERS = new RegExp(`(?<![\\p{L}\\p{N}.,:/#°′–-])${NUMBER}(?![\\p{L}\\p{N}/°′%]|[.,:]\\d|[-–]\\d)`, 'giu');
/** The number words that are no count, and the words that name a share. */
const SMALL = /^(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/i;
const SHARE = '(?:(?:the )?(?:majority|bulk|rest) of|(?:a|one|two|three|four) (?:third|quarter|fifth|tenth)s? of|(?<!(?:first|second|other|later|earlier) )half(?: of)?|most of)(?: (?:all|the|its|our|their|these|those))*(?: [\\p{L}’\'-]+){0,2}?|most';
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
/** Licences and versions, days, years after a word that dates, in brackets or at the end of a caption: none is a count. */
const NAMES = new RegExp(`\\b(?:CC[ -])?(?:BY(?:-[A-Z]{2})*|CC0|ODbL|WCAG|Source Sans|Source Serif|Fable|Opus|Sonnet|Haiku|version|step)\\)? \\d+(?:\\.\\d+)*(?: AA?\\b)?|\\b\\d{1,2} ${MONTH}(?: \\d{3,4})?\\b|\\b${MONTH} \\d{3,4}\\b|\\b(?:in|of|from|since|until|till|to|by|before|after|the year|between|about|around) (?:1\\d{3}|20\\d{2})\\b(?! \\p{L}+s\\b)|\\bca?\\. \\d{3,4}\\b|\\b\\d{4}(?= Picture:)|\\((?:1\\d{3}|20\\d{2})\\)|\\d[\\d,]*(?: million)? years ago`, 'giu');

export type Finder = (text: string, shares?: boolean) => { phrase: string; sentence: string }[];
/** The finder for a list of further nouns (the labels and the plurals of the classes and kinds). `shares`: "half the records" too. */
export function countFinder(labels: string[] = []): Finder {
  const words = new Set([...STOCK, ...labels.flatMap((l) => l.toLowerCase().split(/, | and | or /))].filter(Boolean));
  const nouns = [...new Set([...words].flatMap((w) => [w, plural(w)]))].sort((a, b) => b.length - a.length).join('|');
  const NOUN = `(?:${nouns})(?![\\p{L}\\p{N}])`;
  // At most two words stand between a number and its noun. A number before an article is the number of a title: "1 The first people".
  const AFTER = new RegExp(`^(?:-| (?!(?:the|an?) )(?:[\\p{L}’'-]+ ){0,2}?)${NOUN}`, 'iu');
  // A label before a number names a count when it is a plural: "Records: 41", and not "Number in the census: 9001".
  const many = [...new Set([...words].map(plural))].filter((w) => !/(?:us|as|is|ss)$/.test(w)).sort((a, b) => b.length - a.length).join('|');
  const BEFORE = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${many})(?:: | \\()(?:(?:about|over|some|more than) )?$`, 'iu');
  const SHARES = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${SHARE}) ${NOUN}`, 'giu');
  return (text, shares = false) => {
    const out: { phrase: string; sentence: string }[] = [];
    const clean = text.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\{\d\}/g, '\u25a1').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ');
    for (const sentence of clean.split(/(?<=[.!?]["”’)]?) (?=[\p{Lu}“"□{])|(?: \|)+ /u)) {
      // The names keep their length, so that the places of the sentence stay the same.
      const open = sentence.replace(NAMES, (m) => '\u00a7'.repeat(m.length));
      for (const m of open.matchAll(NUMBERS)) {
        if (SMALL.test(m[0])) continue;
        const end = m.index + m[0].length;
        const next = AFTER.exec(sentence.slice(end))?.[0];
        const listed = next === undefined ? BEFORE.exec(sentence.slice(0, m.index))?.[0] : undefined;
        if (next !== undefined) out.push({ phrase: m[0] + next, sentence });
        else if (listed !== undefined) out.push({ phrase: listed + m[0], sentence });
      }
      if (shares) for (const m of sentence.matchAll(SHARES)) out.push({ phrase: m[0], sentence });
    }
    return out;
  };
}

/** The attributes that a reader meets as words. */
const SPOKEN = /\s(?:aria-label|title|alt|content|placeholder)="([^"]*)"/g;
const BLOCK = /<\/?(?:p|li|ul|ol|div|td|th|tr|table|caption|h[1-6]|section|dd|dt|dl|nav|header|footer|form|label|legend|button|option|a|article|main|aside|title|head|body|figure|figcaption|summary|details|br|input|meta|img)\b[^>]*>/g;
export const unescape = (s: string): string => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const MARKED = /<span data-claim="[^"]*">([\s\S]*?)<\/span>/g;
/**
 * The words of a piece of HTML, and the words of its spoken attributes. A marked figure is a white square, which is no
 * number; with `said` it is its own value.
 */
export function wordsOf(html: string, said = false): { text: string; spoken: string } {
  const open = html.replace(MARKED, said ? '$1' : '\u25a1').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' | ');
  const spoken = [...open.matchAll(SPOKEN)].map((m) => m[1]).join(' | ');
  const clean = (s: string): string => unescape(s).replace(/\s+/g, ' ');
  return { text: clean(open.replace(BLOCK, ' | ').replace(/<[^>]*>/g, '')), spoken: clean(spoken) };
}

/** The string and template literals of a file of TypeScript or JavaScript; a `${…}` is a white square, and its own literals follow. */
export function literalsOf(code: string): string[] {
  const out: string[] = [];
  let i = 0;
  // The words of an error or of a line of the log are for the person who runs the build.
  const keep = (from: number, s: string): void => { if (!/(?:Error|console\.\w+|\bsay)\((?:\w+, )?$/.test(code.slice(Math.max(0, from - 40), from))) out.push(s); };
  const quoted = (q: string): void => {
    const from = i;
    let s = '';
    for (i++; i < code.length && code[i] !== q; i++) { if (code[i] === '\\') { i++; s += code[i] === 'n' ? '\n' : code[i]; } else s += code[i]; }
    i++;
    keep(from, s);
  };
  const template = (): void => {
    const from = i;
    let s = '';
    for (i++; i < code.length && code[i] !== '`';) {
      if (code[i] === '\\') { s += code[i + 1]; i += 2; } else if (code[i] === '$' && code[i + 1] === '{') { s += '\u25a1'; i += 2; walk('}'); } else s += code[i++];
    }
    i++;
    keep(from, s);
  };
  // The last sign of code before a slash says whether the slash opens a regular expression or divides.
  const walk = (stop?: string): void => {
    let last = '';
    let depth = 0;
    while (i < code.length) {
      const c = code[i]!;
      if (c === stop && depth === 0) { i++; return; }
      if (c === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i++; continue; }
      if (c === '/' && code[i + 1] === '*') { i = code.indexOf('*/', i) + 2 || code.length; continue; }
      if (c === "'" || c === '"') { quoted(c); last = 'x'; continue; }
      if (c === '`') { template(); last = 'x'; continue; }
      if (c === '/' && !/[\p{L}\p{N}_$)\]]/u.test(last)) {
        let set = false;
        for (i++; i < code.length && (code[i] !== '/' || set); i++) { if (code[i] === '\\') i++; else if (code[i] === '[') set = true; else if (code[i] === ']') set = false; }
        i++; last = 'x'; continue;
      }
      if (c === '{') depth++;
      if (c === '}') depth--;
      if (/\S/.test(c)) last = /\w/.test(c) && /\breturn$/.test(code.slice(i - 6, i + 1)) ? ';' : c;
      i++;
    }
  };
  walk();
  return out;
}

/** The functions that print a number, and whether each one marks a figure: there no number at all is typed. */
const PRINTERS: Record<string, boolean> = { t: false, num: false, count: false, here: true, counts: true, claim: true, claims: true, keepersWords: true, countHead: true, numberWord: true };
/** The arguments of a call whose bracket opens at `from`, and the place after its end. */
function argumentsAt(code: string, from: number): { args: string[]; end: number } {
  const args: string[] = [];
  let depth = 0, start = from + 1, i = from;
  for (; i < code.length; i++) {
    const c = code[i]!;
    if (c === "'" || c === '"' || c === '`') { for (i++; i < code.length && code[i] !== c; i++) if (code[i] === '\\') i++; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (--depth === 0) break; } else if (c === ',' && depth === 1) { args.push(code.slice(start, i)); start = i + 1; }
  }
  args.push(code.slice(start, i));
  return { args: args.map((a) => a.trim()), end: i + 1 };
}
const DIGITS = '\\d[\\d_]*(?:\\.\\d+)?';
/** A number that stands as the value of an argument: alone, in a sum, in brackets, or as a branch of a choice. */
const VALUE = new RegExp(`(?:^|\\?\\?|\\|\\||&&|[?:])[\\s(+-]*(?:Number\\()?['"\`]?(${DIGITS}|\\d{1,3}(?:,\\d{3})+)['"\`]?[\\s)]*(?:$|:|[-+*/]\\s*${DIGITS}|as\\b|satisfies\\b)`);
/**
 * The calls in which the code types a number that a reader meets: `t('x', 41)`, `num(1726)`, `counts('x', 4100)`, `here(3)`.
 * A function that is imported under another name is read under that name. In `t`, `num` and `count` one digit alone is no figure.
 */
export function typedArguments(code: string): string[] {
  const names = new Map(Object.entries(PRINTERS));
  for (const m of code.matchAll(/\b(\w+) as (\w+)\b/g)) if (Object.hasOwn(PRINTERS, m[1]!)) names.set(m[2]!, PRINTERS[m[1]!]!);
  for (const m of code.matchAll(/\bconst (\w+) = (\w+);/g)) if (Object.hasOwn(PRINTERS, m[2]!)) names.set(m[1]!, PRINTERS[m[2]!]!);
  const out: string[] = [];
  for (const m of code.matchAll(new RegExp(`(?<![\\w$.])(${[...names.keys()].join('|')})\\(`, 'g'))) {
    const { args, end } = argumentsAt(code, m.index + m[0].length - 1);
    // The first argument of a heading with a count is its level.
    const typed = args.slice(m[1] === 'countHead' ? 1 : 0).some((a) => { const v = VALUE.exec(a); return v !== null && (names.get(m[1]!)! || /\d\D*\d/.test(v[1]!) || /['"`]/.test(v[0])); });
    if (typed) out.push(code.slice(m.index, end));
  }
  return out;
}
