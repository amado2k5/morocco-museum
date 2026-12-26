// A very small HTML builder. `h` is a tagged template: every value put into it is escaped, unless it is a `Raw`
// (the result of another `h`, or of `raw()`). Arrays are joined. null, undefined and false give nothing.
// A string that lands in the text of an element also gets its words in other scripts marked (see markScripts).

export class Raw {
  readonly s: string;
  constructor(s: string) { this.s = s; }
  toString(): string { return this.s; }
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESC[c]);
}

export function raw(s: string): Raw {
  return new Raw(s);
}

// ---- Other scripts are marked with their language ------------------------------------------------------------
// A label or a description from a source can hold a word in Arabic, Tifinagh, Hebrew or Greek. Wherever `h` puts a
// string into the text of a page, each run of such a script gets an element that names its language (WCAG 3.1.2),
// so a screen reader changes its voice, the browser takes the right typeface, and a right-to-left run does not
// move the brackets beside it. No template has to remember it.
const AR = '\\u0600-\\u06ff\\u0750-\\u077f\\u08a0-\\u08ff\\ufb50-\\ufdff\\ufe70-\\ufeff';
const HE = '\\u0590-\\u05ff\\ufb1d-\\ufb4f';
const TF = '\\u2d30-\\u2d7f';
const GR = '\\u0370-\\u03ff\\u1f00-\\u1fff';
// The letters that the Latin alphabet of Tamazight has and the serif typeface has not. A word with one of them is
// set whole in the other typeface (site/styles/base.css), so one letter does not stand out of its word.
const BL = '\\u025b\\u0263\\u0190\\u0194';
// What may stand between two words of one run: spaces, digits and plain punctuation. Not "&" or ";", so a run
// never cuts an HTML entity.
const BETWEEN = '\\s0-9.,:!?()\\[\\]\\-–—/«»';
const run = (set: string) => new RegExp(`[${set}](?:[${set}${BETWEEN}]*[${set}])?`, 'gu');
const SCRIPTS: [RegExp, string, string][] = [
  [run(AR), '<bdi lang="ar" dir="rtl">', '</bdi>'],
  [run(HE), '<bdi lang="he" dir="rtl">', '</bdi>'],
  [run(TF), '<bdi lang="zgh" dir="ltr">', '</bdi>'],
  [run(GR), '<span lang="el">', '</span>'],
  // One word of Latin letters (with its marks and a hyphen inside) that holds a letter of Tamazight.
  [new RegExp(`[\\p{Script=Latin}\\p{M}\\u02b7-]*[${BL}][\\p{Script=Latin}\\p{M}\\u02b7${BL}-]*`, 'gu'), '<span lang="ber-Latn">', '</span>'],
];
const ANY_SCRIPT = new RegExp(`[${AR}${HE}${TF}${GR}${BL}]`, 'u');

const BRACKETED = new RegExp(`\\(([^()]*[${AR}${HE}][^()]*)\\)`, 'gu');
/**
 * For text that takes no markup (a title, a description): a parenthesis that touches Arabic or Hebrew letters is put
 * between U+2066 and U+2069, so that the brackets stay on the sides where the English sentence put them.
 */
export function isolate(text: string): string {
  return text.includes('(') ? text.replace(BRACKETED, '\u2066($1)\u2069') : text;
}

/** Marks each run of another script in text that is already escaped. */
export function markScripts(escaped: string): string {
  if (!ANY_SCRIPT.test(escaped)) return escaped;
  let out = escaped;
  for (const [re, open, close] of SCRIPTS) out = open.includes('rtl') ? markRtl(out, re, open, close) : markLtr(out, re, open, close);
  return out;
}

const PAIR: Record<string, string> = { ')': '(', ']': '[', '»': '«' };
/** The places of the brackets of a text that have no partner in it. */
function unpaired(s: string): { opens: number[]; closes: number[] } {
  const opens: number[] = [], closes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === '(' || c === '[' || c === '«') opens.push(i);
    else if (PAIR[c]) { if (opens.length && s[opens[opens.length - 1]!] === PAIR[c]) opens.pop(); else closes.push(i); }
  }
  return { opens, closes };
}
const TO_CLOSE = /^[\s0-9.,:!?\-–—/]*[)\]»]/;
const TO_OPEN = /[([«][\s0-9.,:!?\-–—/]*$/;
/** Marks the runs that are read from left to right: a bracket that a run opened closes inside it, when only digits and stops stand before. */
function markLtr(text: string, re: RegExp, open: string, close: string): string {
  let out = '', at = 0;
  for (const m of text.matchAll(re)) {
    if (m[0] === '') continue;
    let to = m.index + m[0].length;
    while (unpaired(text.slice(m.index, to)).opens.length) { const after = TO_CLOSE.exec(text.slice(to)); if (!after) break; to += after[0].length; }
    out += text.slice(at, m.index) + open + text.slice(m.index, to) + close;
    at = to;
  }
  return out + text.slice(at);
}
/**
 * Marks the right-to-left runs. A run begins and ends with a letter, so a bracket that opens inside it can close just
 * after it: "(قرئت في 17 نوفمبر 2026)". One bracket of a pair inside the element and the other outside are drawn on the
 * wrong sides, so the element takes both, or, where the partner is far away, the run is cut at the bracket.
 */
function markRtl(text: string, re: RegExp, open: string, close: string): string {
  let out = '', at = 0;
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    let from = m.index, to = m.index + m[0].length;
    for (;;) {
      const { opens, closes } = unpaired(text.slice(from, to));
      const after = opens.length ? TO_CLOSE.exec(text.slice(to)) : null;
      const before = !after && closes.length ? TO_OPEN.exec(text.slice(at, from)) : null;
      if (after) to += after[0].length; else if (before) from -= before[0].length; else break;
    }
    out += text.slice(at, from);
    const piece = text.slice(from, to);
    const { opens, closes } = unpaired(piece);
    let start = 0;
    for (const cut of [...opens, ...closes, piece.length].sort((a, b) => a - b)) {
      const part = /^(\s*)([\s\S]*?)(\s*)$/.exec(piece.slice(start, cut))!;
      out += part[1]! + (part[2] ? open + part[2] + close : '') + part[3]! + piece.slice(cut, cut + 1);
      start = cut + 1;
    }
    at = re.lastIndex = to;
  }
  return out + text.slice(at);
}

// Where a value lands decides what may be done with it. In the text of an element, runs are marked. Inside a tag
// (an attribute value), inside an element that takes no markup (title, script, style, textarea, option), and inside
// an element that already names a language, the value is only escaped.
const TEXT = 0, PLAIN = 1;
const NO_MARKUP = new Set(['title', 'script', 'style', 'textarea', 'option']);
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)|>|\slang=/g;
const places = new WeakMap<TemplateStringsArray, Uint8Array>();

function placesOf(strings: TemplateStringsArray): Uint8Array {
  let c = places.get(strings);
  if (c) return c;
  c = new Uint8Array(Math.max(strings.length - 1, 0));
  let inTag = false, closing = false, name = '', tagHasLang = false;
  let noMarkup = false, langElement = '';
  for (let i = 0; i < strings.length - 1; i++) {
    for (const m of strings[i].matchAll(TAG)) {
      if (m[0] === '>') {
        if (!inTag) continue;
        inTag = false;
        if (NO_MARKUP.has(name)) noMarkup = !closing;
        if (!closing && tagHasLang && name !== 'html') langElement = name;
        else if (closing && name === langElement) langElement = '';
      } else if (m[2]) {
        inTag = true; closing = m[1] === '/'; name = m[2].toLowerCase(); tagHasLang = false;
      } else if (inTag) tagHasLang = true;
    }
    c[i] = inTag || noMarkup || langElement !== '' ? PLAIN : TEXT;
  }
  places.set(strings, c);
  return c;
}

function put(v: unknown, place: number): string {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) { let out = ''; for (const x of v) out += put(x, place); return out; }
  if (typeof v === 'number') return String(v);
  const e = esc(String(v));
  return place === TEXT ? markScripts(e) : e;
}

export function h(strings: TemplateStringsArray, ...values: unknown[]): Raw {
  const place = placesOf(strings);
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += put(values[i], place[i]) + strings[i + 1];
  return new Raw(out);
}

/** Joins parts with a separator, leaving out empty ones. The result is for the text of an element. */
export function join(parts: unknown[], sep: Raw | string): Raw {
  const kept = parts.map((x) => put(x, TEXT)).filter((s) => s !== '');
  return new Raw(kept.join(sep instanceof Raw ? sep.s : esc(sep)));
}

/** A number with thin grouping: 22,639. */
export function num(n: number): string {
  return n.toLocaleString('en-US');
}

/** The words of a piece of HTML, for a place that takes no element: the description of a page, a title. */
export const textOf = (x: Raw | string): string => (typeof x === 'string' ? x
  : x.s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));

/** The words of the small numbers, for a sentence that reads better with a word. The number itself comes from the data. */
export const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? num(n);

/** "1 object", "3 objects". */
export function count(n: number, one: string, many: string): string {
  return `${num(n)} ${n === 1 ? one : many}`;
}
