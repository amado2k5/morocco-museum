// Finds the counts that a text states of the museum's own stock: "two hundred records", "over 300 rulers",
// "Records: 1,726", "the fourteen lands". The check `claims` (tools/check/claims.ts) uses it on every string and template of
// the site and on every built page. Its rule is wide on purpose: a number in digits or in words that stands in one
// sentence with a noun of the stock is a count, until a row of schema/claims.json says why it is not one.

/** The nouns of the stock beside the labels of the classes. */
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
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
/** Licences and versions, days, years after a word that dates, in brackets or at the end of a caption: none is a count. */
const NAMES = new RegExp(`\\b(?:CC[ -])?(?:BY(?:-[A-Z]{2})*|CC0|ODbL|WCAG|Source Sans|Source Serif|Fable|Opus|Sonnet|Haiku|version|step)\\)? \\d+(?:\\.\\d+)*(?: AA?\\b)?|\\b\\d{1,2} ${MONTH}(?: \\d{3,4})?\\b|\\b${MONTH} \\d{3,4}\\b|\\b(?:in|of|from|since|until|till|to|by|before|after|the year|between|about|around) (?:1\\d{3}|20\\d{2})\\b(?! \\p{L}+s\\b)|\\bca?\\. \\d{3,4}\\b|\\b\\d{4}(?= Picture:)|\\((?:1\\d{3}|20\\d{2})\\)|\\d[\\d,]*(?: million)? years ago`, 'giu');

/** The finder for a list of further nouns (the labels and the plurals of the classes). `near`: only a count that stands beside its noun. */
export function countFinder(labels: string[] = []): (text: string, near?: boolean) => { phrase: string; sentence: string }[] {
  const words = new Set([...STOCK, ...labels.flatMap((l) => l.toLowerCase().split(/, | and | or /))].filter(Boolean));
  const nouns = [...words].flatMap((w) => [w, plural(w)]).sort((a, b) => b.length - a.length).join('|');
  const NOUN = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${nouns})(?![\\p{L}\\p{N}])`, 'giu');
  return (text, near = false) => {
    const out: { phrase: string; sentence: string }[] = [];
    const clean = text.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\{\d\}/g, '\u25a1').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ');
    for (const sentence of clean.split(/(?<=[.!?]["”’)]?) (?=[\p{Lu}“"□{])| \| /u)) {
      const found = [...sentence.matchAll(NOUN)].map((m) => [m.index, m.index + m[0].length] as const);
      if (!found.length) continue;
      // The names keep their length, so that the places of the sentence stay the same.
      const open = sentence.replace(NAMES, (m) => '\u00a7'.repeat(m.length));
      for (const m of open.matchAll(NUMBERS)) {
        const end = m.index + m[0].length;
        const after = found.find(([a]) => a >= end);
        const before = found.findLast(([, b]) => b <= m.index);
        if (near) {
          const next = after && /^(?: [\p{L}’'-]+){0,2} $|^-$/u.test(sentence.slice(end, after[0])) ? after : undefined;
          const listed = !next && before && /^(?:: | \()(?:(?:about|over|some|more than) )?$/i.test(sentence.slice(before[1], m.index)) ? before : undefined;
          if (!next && !listed) continue;
          out.push({ phrase: next ? sentence.slice(m.index, next[1]) : sentence.slice(listed![0], end), sentence });
        } else out.push({ phrase: after ? sentence.slice(m.index, after[1]) : sentence.slice(before![0], end), sentence });
      }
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
/** The numbers that the code types into a string of the interface or into `num`: `t('x', 41)`, `num(1726)`. */
export const typedArguments = (code: string): string[] =>
  [...code.matchAll(/\b(?:num\(\s*\d[\d_]*\s*[,)]|t\((?:[^()`]|\([^()]*\))*?,\s*(?:\d[\d_]+|'\d[\d,.]*')\s*[,)])/g)].map((m) => m[0]);
