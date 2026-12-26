// The check `scripts` (target T13, decision D77): Arabic, Tifinagh and Hebrew on the built pages.
//
//   1. Every run of these letters stands in an element with the right language and the right direction, in words: a <bdi>
//      without `dir`, or with dir="auto", leaves the direction to the first letter.
//   2. A parenthesis beside such a run stays where the English sentence put it. On a page the element of the run
//      isolates it from the words beside it: a `<bdi>`, or a block of its own (a paragraph, a list item, a cell, a heading), so the brackets stand both outside it or both inside. In a text without
//      markup (a title, a description, an attribute) the brackets stand between U+2066 and U+2069 (`isolate` of
//      site/lib/html.ts).
//   3. Every letter of a run is in the subset typeface of its script. The characters of a subset are the `unicode-range` of
//      its rule in site/styles/fonts.css, which tools/fonts/subset-text.py writes from the font itself.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from '../../site/lib/store.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

type Script = { name: string; letters: string; langs: RegExp; dir: 'rtl' | 'ltr'; family: string };
export const SCRIPTS: Script[] = [
  { name: 'Arabic', letters: '\\u0600-\\u06ff\\u0750-\\u077f\\u08a0-\\u08ff\\ufb50-\\ufdff\\ufe70-\\ufefc', langs: /^(?:ar|ary|fa|ota|ur|(?:zgh|shi|tzm|rif|ber)-arab)(?:-(?!latn)[a-z0-9]+)*$/i, dir: 'rtl', family: 'Noto Naskh Arabic' },
  { name: 'Tifinagh', letters: '\\u2d30-\\u2d7f', langs: /^(?:zgh|shi|tzm|rif|ber)(?:-(?!latn|arab)[a-z0-9]+)*$/i, dir: 'ltr', family: 'Noto Sans Tifinagh' },
  { name: 'Hebrew', letters: '\\u0590-\\u05ff\\ufb1d-\\ufb4f', langs: /^(?:he|yi|lad|jrb|arc)(?:-(?!latn)[a-z0-9]+)*$/i, dir: 'rtl', family: 'Noto Serif Hebrew' },
];
const ONE = SCRIPTS.map((s) => new RegExp(`[${s.letters}]`, 'u'));
const RUN = SCRIPTS.map((s) => new RegExp(`[${s.letters}](?:[${s.letters}\\s]*[${s.letters}])?`, 'gu'));
const ANY = new RegExp(`[${SCRIPTS.map((s) => s.letters).join('')}]`, 'u');
const RTL = SCRIPTS.filter((s) => s.dir === 'rtl').map((s) => s.letters).join('');
const BRACKETED = new RegExp(`\\([^()]*[${RTL}][^()]*\\)`, 'gu');

/** Elements that hold a whole run of their own: inside a sentence a run needs a `<bdi>`. */
const BLOCKS = new Set(['p', 'div', 'blockquote', 'li', 'td', 'h1', 'h2', 'h3']);

/** The characters of the subset typeface of each family, from the text of site/styles/fonts.css. */
export function subsets(css: string): Map<string, [number, number][]> {
  const out = new Map<string, [number, number][]>();
  for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const family = /font-family:\s*"([^"]+)"/.exec(m[1]!)?.[1];
    const range = /unicode-range:\s*([^;]+)/.exec(m[1]!)?.[1];
    if (!family || !range) continue;
    const list = range.split(',').map((x): [number, number] => {
      const [a, b] = x.trim().replace(/^U\+/i, '').split('-');
      return [parseInt(a!, 16), parseInt(b ?? a!, 16)];
    });
    out.set(family, [...(out.get(family) ?? []), ...list]);
  }
  return out;
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
/** Elements whose text takes no markup: the brackets are asked for, and not an element round the run. */
const PLAIN = new Set(['title', 'textarea', 'option']);
const TOKEN = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<!(?!--)[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+|</g;
const attr = (attrs: string, name: string): string | undefined => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs)?.slice(1).find((x) => x !== undefined);
const decode = (s: string): string => s.replace(/&#x([0-9a-f]+);/gi, (_m, x: string) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_m, x: string) => String.fromCodePoint(Number(x)));
const hex = (ch: string): string => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;

/** The brackets of a text without markup that hold a right-to-left letter and are not isolated. */
export function looseBrackets(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(BRACKETED)) {
    // An isolate that is open where the bracket begins and closes after it holds the bracket.
    let depth = 0;
    for (const ch of text.slice(0, m.index)) { if (/[\u2066-\u2068]/.test(ch)) depth++; else if (ch === '\u2069') depth = Math.max(0, depth - 1); }
    if (!depth) out.push(m[0]);
  }
  return out;
}

/** The problems of one page. `fonts` are the subsets of the typefaces. */
export function scriptProblems(html: string, fonts: Map<string, [number, number][]>): string[] {
  const out = new Set<string>();
  if (!ANY.test(decode(html))) return [];
  // One entry for each open element: its name, the language and the direction that hold inside it, and, for an element
  // that sets a direction, how many brackets it has opened itself.
  type Open = { tag: string; lang: string; dir: string; by: string; box?: { depth: number; seen: boolean } };
  const stack: Open[] = [{ tag: '', lang: '', dir: 'ltr', by: '' }];
  const close = (o: Open) => { if (o.box && o.box.seen && o.box.depth !== 0) out.add('an element of a right-to-left run holds one bracket of a pair and not the other'); };
  for (const m of html.matchAll(TOKEN)) {
    const [token, , closing, opening, attrs = ''] = m;
    const top = stack[stack.length - 1]!;
    if (closing) {
      const name = closing.toLowerCase();
      const at = stack.findLastIndex((o) => o.tag === name);
      if (at > 0) for (const o of stack.splice(at)) close(o);
      continue;
    }
    if (opening) {
      const name = opening.toLowerCase();
      if (ANY.test(decode(attrs))) {
        for (const a of attrs.matchAll(/\s([\w-]+)\s*=\s*"([^"]*)"/g)) for (const b of looseBrackets(decode(a[2]!))) out.add(`the bracket "${b}" in the attribute ${a[1]} of <${name}> is not isolated (isolate() of site/lib/html.ts)`);
      }
      if (VOID.has(name) || attrs.trimEnd().endsWith('/')) continue;
      // <bdi> without `dir` takes the direction of its first letter, as dir="auto" does.
      const dir = attr(attrs, 'dir')?.toLowerCase() ?? (name === 'bdi' ? 'auto' : undefined);
      stack.push({ tag: name, lang: attr(attrs, 'lang') ?? top.lang, dir: dir ?? top.dir, by: dir ? name : top.by, ...(dir === 'rtl' || dir === 'auto' ? { box: { depth: 0, seen: false } } : {}) });
      continue;
    }
    if (token.startsWith('<') && token.length > 1) continue;
    const text = decode(token);
    const box = stack.findLast((o) => o.box)?.box;
    if (box) for (const ch of text) { if (ch === '(' || ch === '[') { box.depth++; box.seen = true; } else if (ch === ')' || ch === ']') { box.depth--; box.seen = true; } }
    if (!ANY.test(text)) continue;
    if (PLAIN.has(top.tag)) { for (const b of looseBrackets(text)) out.add(`the bracket "${b}" in <${top.tag}> is not isolated (isolate() of site/lib/html.ts)`); continue; }
    SCRIPTS.forEach((s, i) => {
      if (!ONE[i]!.test(text)) return;
      const have = fonts.get(s.family) ?? [];
      for (const run of text.matchAll(RUN[i]!)) {
        const said = run[0].length > 40 ? `${run[0].slice(0, 40)}…` : run[0];
        if (!s.langs.test(top.lang)) out.add(`the ${s.name} run "${said}" stands in no element that names its language (lang="${top.lang}")`);
        else if (top.dir !== s.dir) out.add(`the ${s.name} run "${said}" has the direction ${top.dir}; it needs dir="${s.dir}"`);
        else if (!top.by || top.by === 'html') out.add(`the ${s.name} run "${said}" stands in no element that names its direction (dir="${s.dir}")`);
        else if (s.dir === 'rtl' && top.by !== 'bdi' && !BLOCKS.has(top.by)) out.add(`the ${s.name} run "${said}" is not isolated from the words beside it (<${top.by}>): use <bdi>`);
        for (const ch of run[0]) {
          const c = ch.codePointAt(0)!;
          if (ONE[i]!.test(ch) && !have.some(([a, b]) => c >= a && c <= b)) out.add(`the character ${hex(ch)} of "${said}" is not in the subset of ${s.family}; cut the typeface again (tools/fonts/subset-text.py)`);
        }
      }
    });
  }
  for (const o of stack) close(o);
  return [...out];
}

/** "records with a form in Arabic: 1204; no Hebrew form in the data yet": which scripts the names of the records have. */
export function formsLine(records: Iterable<{ label: string; names?: { t: string }[] }>): string {
  const n = SCRIPTS.map(() => 0);
  for (const r of records) {
    const text = [r.label, ...(r.names ?? []).map((x) => x.t)].join(' ');
    ONE.forEach((re, i) => { if (re.test(text)) n[i]!++; });
  }
  return SCRIPTS.map((s, i) => (n[i] ? `records with a form in ${s.name}: ${n[i]}` : `no ${s.name} form in the data yet`)).join('; ');
}

export const scriptsCheck: Check = {
  name: 'scripts',
  about: 'every run of Arabic, Tifinagh and Hebrew on a built page names its language and direction, keeps its brackets, and is in the subset typeface (T13)',
  run(): Problem[] {
    const dist = join(ROOT, 'dist');
    if (!existsSync(join(dist, 'index.html'))) return [{ file: 'dist/', message: 'the site is not built; run `npm run build` first' }];
    const fonts = subsets(readFileSync(join(ROOT, 'site', 'styles', 'fonts.css'), 'utf8'));
    const out: Problem[] = [];
    for (const s of SCRIPTS) if (!fonts.has(s.family)) out.push({ file: 'site/styles/fonts.css', message: `there is no rule with a unicode-range for ${s.family}` });
    for (const f of readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.html')).sort()) {
      for (const message of scriptProblems(readFileSync(join(dist, f), 'utf8'), fonts)) out.push({ file: `dist/${f}`, message });
    }
    scriptsCheck.note = formsLine(load().byId.values());
    return out;
  },
};
