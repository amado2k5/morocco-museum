// check:scripts (target T13). Three scripts as text on the built pages: every Arabic, Hebrew and Tifinagh word stands in
// an element that names its language and its direction; the brackets beside or around a run from right to left are kept
// in place, because the element isolates it and no bracket of a pair is outside; and every character is in the subset
// typeface of its script (site/styles/fonts.css), so that no letter falls back to another face.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, type Check, type Problem } from './lib.ts';

type Script = { name: string; letters: RegExp; lang: RegExp; rtl: boolean; face: string };
export const SCRIPTS: Script[] = [
  { name: 'Arabic', letters: /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/u, lang: /^(ar|ary|mey|aeb|arq|arz|fa|ota|ur|jrb|zgh-Arab|ber-Arab|shi|tzm|rif)\b/, rtl: true, face: 'Noto Naskh Arabic' },
  { name: 'Hebrew', letters: /[\u0590-\u05ff\ufb1d-\ufb4f]/u, lang: /^(he|yi|jrb|lad|arc)\b/, rtl: true, face: 'Noto Serif Hebrew' },
  { name: 'Tifinagh', letters: /[\u2d30-\u2d7f]/u, lang: /^(zgh|ber|shi|rif|tzm|kab|tmh|taq)\b/, rtl: false, face: 'Noto Sans Tifinagh' },
];
const ANY = /[\u0590-\u06ff\u0750-\u077f\u08a0-\u08ff\u2d30-\u2d7f\ufb1d-\ufdff\ufe70-\ufefc]/u;

/** The characters of each typeface, from the `unicode-range` of its rules. */
export function facesOf(css: string): Map<string, (cp: number) => boolean> {
  const ranges = new Map<string, [number, number][]>();
  for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const name = /font-family:\s*"([^"]+)"/.exec(m[1]!)?.[1];
    const range = /unicode-range:\s*([^;]+)/.exec(m[1]!)?.[1];
    if (!name || !range) continue;
    const list = ranges.get(name) ?? [];
    for (const r of range.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)) list.push([parseInt(r[1]!, 16), parseInt(r[2] ?? r[1]!, 16)]);
    ranges.set(name, list);
  }
  return new Map([...ranges].map(([name, list]) => [name, (cp: number) => list.some(([a, b]) => cp >= a && cp <= b)]));
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const decode = (s: string): string => s.replace(/&#(\d+);/g, (_m, n: string) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_m, n: string) => String.fromCodePoint(parseInt(n, 16)));

/** The problems of the text of one page. An option takes no markup, so its words are not read here. */
export function scriptProblems(html: string, faces: Map<string, (cp: number) => boolean>): string[] {
  const out = new Set<string>();
  if (!ANY.test(html) && !/&#/.test(html)) return [];
  const body = html.slice(Math.max(0, html.indexOf('<body'))).replace(/<(script|style|option|textarea)\b[\s\S]*?<\/\1>/g, '');
  const stack: { tag: string; lang?: string; dir?: string }[] = [];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)) {
    if (m[2]) {
      const tag = m[2].toLowerCase();
      if (m[1]) { const i = stack.map((x) => x.tag).lastIndexOf(tag); if (i >= 0) stack.length = i; continue; }
      if (VOID.has(tag) || m[3]!.endsWith('/')) continue;
      stack.push({ tag, lang: /\slang="([^"]*)"/.exec(m[3]!)?.[1], dir: /\sdir="([^"]*)"/.exec(m[3]!)?.[1] });
      continue;
    }
    const text = decode(m[4]!);
    if (!ANY.test(text)) continue;
    const lang = stack.findLast((x) => x.lang !== undefined);
    const dir = stack.findLast((x) => x.dir !== undefined);
    for (const s of SCRIPTS) {
      if (!s.letters.test(text)) continue;
      const short = `"${text.trim().slice(0, 40)}"`;
      if (!lang || !s.lang.test(lang.lang!)) out.add(`${s.name} ${short} stands in no element with its language (lang="${lang?.lang ?? ''}")`);
      if (dir?.dir !== (s.rtl ? 'rtl' : 'ltr')) out.add(`${s.name} ${short} stands in no element with its direction (dir="${dir?.dir ?? ''}")`);
      else if (s.rtl && dir.tag !== 'bdi' && !['p', 'div', 'blockquote', 'li', 'td', 'h1', 'h2', 'h3'].includes(dir.tag)) out.add(`${s.name} ${short} is not isolated from the words beside it: use <bdi>`);
      if (s.rtl && (text.match(/\(/g)?.length ?? 0) !== (text.match(/\)/g)?.length ?? 0)) out.add(`${s.name} ${short} has one bracket of a pair inside its element and one outside`);
      const holds = faces.get(s.face);
      for (const ch of text) if (s.letters.test(ch) && !holds?.(ch.codePointAt(0)!)) out.add(`the typeface ${s.face} has not the character U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')} of ${short}`);
    }
  }
  return [...out];
}

export const scriptsCheck: Check = {
  name: 'scripts',
  about: 'every Arabic, Hebrew and Tifinagh word of the pages has its language and its direction, keeps its brackets, and is in the typeface of its script',
  run(): Problem[] {
    const dist = join(ROOT, 'dist');
    if (!existsSync(dist)) return [{ file: 'dist', message: 'the site is not built; run `npm run build`' }];
    const faces = facesOf(readFileSync(join(ROOT, 'site', 'styles', 'fonts.css'), 'utf8'));
    return (readdirSync(dist, { recursive: true }) as string[]).filter((f) => f.endsWith('.html')).sort()
      .flatMap((f) => scriptProblems(readFileSync(join(dist, f), 'utf8'), faces).map((message) => ({ file: `dist/${f}`, message })));
  },
};
