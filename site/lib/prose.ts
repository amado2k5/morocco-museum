// Prose: Markdown with citation markers. A marker `{cite:<source-slug> <locator>}` becomes a numbered note that
// points to the list of sources at the end of the page.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import MarkdownIt from 'markdown-it';
import { careOfFront } from './care.ts';
import { date } from './dates.ts';
import { FORMULA, honorify, newHonState, SIGN } from './honorific.ts';
import { esc, num, raw, type Raw, markScripts } from './html.ts';
import { partAt } from './source-parts.ts';
import { t } from './strings.ts';
import { leavesOf, splitFront, type Leaves } from './written.ts';
import type { Fact, Src } from '../../tools/ingest/lib/types.ts';

export { dropLaunchNotes, leavesOf, splitFront, wordCount, type Leaves, type Written } from './written.ts';

const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
// A wide table scrolls inside its own frame, and not the page.
md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n';
// Words in other scripts inside prose get their language, as everywhere else (site/lib/html.ts).
md.renderer.rules.text = (tokens, idx) => markText(md.utils.escapeHtml(tokens[idx].content));
md.renderer.rules.table_close = () => '</table></div>\n';

const CITE = /\s*\{cite:([a-z0-9-]+)(?:\s+([^}]*))?\}/g;

/** The sources of one page, in the order they are first used. */
export class Notes {
  readonly list: Src[] = [];
  /** The honorifics that the page has shown: a name takes its formula once on a page (site/lib/honorific.ts). */
  readonly hon = newHonState();
  private index = new Map<string, number>();

  /** Returns the number (from 1) of a source, adding it when it is new. */
  add(s: Src): number {
    const key = `${s.id}|${s.loc ?? ''}`;
    let n = this.index.get(key);
    if (n === undefined) {
      this.list.push(s);
      n = this.list.length;
      this.index.set(key, n);
    } else if (s.url && !this.list[n - 1].url) {
      // The same source named again, now with its address: the note takes the address.
      this.list[n - 1] = { ...this.list[n - 1], url: s.url };
    }
    return n;
  }

  mark(s: Src): Raw {
    const n = this.add(s);
    return raw(`<sup class="cite"><a href="#src-${n}" aria-label="Source ${n}">${n}</a></sup>`);
  }
}

/** Marks the words in other scripts, and leaves the citation markers as they are (a locator can be in Arabic). */
function markText(escaped: string): string {
  let out = '', last = 0;
  for (const m of escaped.matchAll(CITE)) {
    out += markScripts(escaped.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
  }
  return out + markScripts(escaped.slice(last));
}

/**
 * A locator in words. The page of a book marker is the page of the scan, counted from 1, and not the printed
 * number (lesson index-page-is-the-scan-leaf), so the words say so: "v.2 p.64" gives "volume 2, page 64 of the
 * scan". Any other locator (an object number, a Wikidata id) is shown as it is.
 */
export function locWords(loc: string): string {
  const m = /^(?:v\.(\S+))?\s*(?:p\.(\d+))?$/.exec(loc.trim());
  if (!m || (!m[1] && !m[2])) return loc;
  return [m[1] ? `volume ${m[1]}` : '', m[2] ? `page ${m[2]} of the scan` : ''].filter(Boolean).join(', ');
}

const ROOT = resolve(import.meta.dirname, '..', '..');
type Suras = { reader: string; suras: { n: number; name: string; verses: number }[] };
let suras: Suras | undefined;

/**
 * A citation of the Qur'an: `{cite:quran 12:21}` or `{cite:quran 12:21-29}`. The museum prints no verse; the
 * note names the sura and the verses and links to the verse in the reader of islam.museum. The numbers are
 * tested against the table of the suras (schema/quran-suras.json), so a verse that does not exist stops the build.
 */
export function quranRef(locator: string): { loc: string; url: string } {
  suras ??= JSON.parse(readFileSync(join(ROOT, 'schema', 'quran-suras.json'), 'utf8')) as Suras;
  const m = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(locator.trim());
  if (!m) throw new Error(`A citation of the Qur'an is "{cite:quran <sura>:<verse>}" or "{cite:quran <sura>:<verse>-<verse>}", not "${locator}"`);
  const sura = suras.suras[Number(m[1]) - 1];
  const from = Number(m[2]);
  const to = m[3] ? Number(m[3]) : from;
  if (!sura) throw new Error(`The Qur'an has no sura ${m[1]} (in "{cite:quran ${locator}}")`);
  if (from < 1 || to < from || to > sura.verses) throw new Error(`Sura ${sura.n} of the Qur'an has ${sura.verses} verses (in "{cite:quran ${locator}}")`);
  return {
    loc: `sura ${sura.n} (${sura.name}), ${to === from ? `verse ${from}` : `verses ${from} to ${to}`}`,
    url: suras.reader.replace('{sura}', String(sura.n)).replace('{verse}', String(from)),
  };
}

let shelf: Map<string, { slug: string; kind: string; pages: number; parts?: string[] }> | undefined;
/**
 * The place in an official document of the documents shelf (schema/documents.json), in words: "page 20 of the PDF".
 * A text that is cut by its titles gives the title. A web page is one page for the citation checker, so its note names no page. Undefined for any other source.
 */
function documentWords(slug: string, locator: string): string | undefined {
  shelf ??= new Map((JSON.parse(readFileSync(join(ROOT, 'schema', 'documents.json'), 'utf8')) as { documents: { slug: string; kind: string; pages: number; parts?: string[] }[] }).documents.map((d) => [d.slug, d]));
  const d = shelf.get(slug);
  if (!d) return undefined;
  const figure = d.kind === 'table' ? /^(\S+) (\d{4})$/.exec(locator) : null;
  if (figure) return t('rec.note.figure', figure[1]!, figure[2]!);
  const page = /^(?:v\.1 )?p\.(\d+)$/.exec(locator)?.[1];
  if (!page) return '';
  if (d.parts) return d.parts[Number(page) - 1] ?? '';
  return d.kind === 'pdf' ? t('rec.note.pdfPage', page) : d.pages > 1 ? t('rec.note.textPage', page) : '';
}

function withCites(html: string, notes: Notes, leaves?: Leaves, scan = true): string {
  return html.replace(CITE, (_m, slug: string, loc?: string) => {
    // The words in quotation marks are a hint for the citation checker, not a part of the locator. In prose the
    // markers arrive after Markdown has escaped the text, so a quotation mark is `&quot;` there.
    const locator = loc?.replace(/(?:"|&quot;).*?(?:"|&quot;)/g, '').trim();
    if (slug === 'quran') return notes.mark({ id: 'source/quran', ...quranRef(locator ?? '') }).s;
    const leaf = leaves?.get(`source/${slug}|${locator ?? ''}`)
      ?? (slug === 'wikidata' && /^Q\d+$/.test(locator ?? '') ? `https://www.wikidata.org/wiki/${locator}` : undefined);
    const at = /^v\.(\S+)\s+p\.(\d+)$/.exec(locator ?? '');
    const part = at ? partAt(`source/${slug}`, at[1], Number(at[2])) : undefined;
    if (part) return notes.mark({ ...part, ...(part.url || leaf ? { url: part.url ?? leaf } : {}) }).s;
    // Only a marker of prose is reworded: the locator of a record can be a printed page, and stays as it is.
    // The text of an e-book has no pages: the note says so, because its address opens the book and not a passage.
    const words = documentWords(slug, locator ?? '') ?? (locator ? (scan ? locWords(locator) : locator) : leaf?.startsWith('https://www.gutenberg.org/') ? t('rec.note.ebook') : '');
    return notes.mark({ id: `source/${slug}`, ...(words ? { loc: words } : {}), ...(leaf ? { url: leaf } : {}) }).s;
  });
}

/**
 * Gives each heading of a text an anchor made from its words, so that a link or a search result can lead to it.
 * `a-` stands before the words: no other part of a page has an id that begins so. A second heading with the same
 * words gets a number.
 */
export function anchorHeadings(html: string): string {
  const seen = new Map<string, number>();
  return html.replace(/<h([2-6])>([\s\S]*?)<\/h\1>/g, (_m, n: string, inner: string) => {
    const words = inner.replace(/<sup class="cite">[\s\S]*?<\/sup>/g, '').replace(/<[^>]*>|&[#a-z0-9]+;/gi, '').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'part';
    const k = (seen.get(words) ?? 0) + 1;
    seen.set(words, k);
    return `<h${n} id="a-${words}${k > 1 ? `-${k}` : ''}">${inner}</h${n}>`;
  });
}

/**
 * Markdown prose to HTML. The files of content/ use `##` for their first level of headings, because the title of
 * the page is the h1. `down` moves every heading that many levels down, for prose that sits under an h2 of the page.
 */
export function prose(text: string, notes: Notes, down = 0, leaves?: Leaves): Raw {
  let html = md.render(text);
  if (/<h1>/.test(html)) throw new Error('Prose must not hold a first-level heading (#); the page title is the h1.');
  if (down > 0) {
    html = html.replace(/<(\/?)h([1-6])>/g, (_m, slash: string, n: string) => `<${slash}h${Math.min(6, Number(n) + down)}>`);
  }
  return raw(honorify(withCites(html, notes, leaves), notes.hon));
}

/** The words of a piece of HTML alone, in lower case: no tags, no numbers of notes, no punctuation. */
const words = (html: string): string => html.replaceAll(SIGN, ' ').replaceAll(FORMULA.m, ' ').replaceAll(FORMULA.f, ' ')
  .replace(/<sup[\s\S]*?<\/sup>|<[^>]+>/g, '').replace(/&#?\w+;/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();

/**
 * True when an account opens with the same words as the line under the title. The short line of a record of
 * islam.museum is often the beginning of its text, cut with "…": a page that shows both says one thing twice.
 * The builder adds the honorifics to the account and not to the line, so they do not count.
 */
export function opensWith(account: string, line: string): boolean {
  const first = /<section class="account"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/.exec(account)?.[1];
  const said = words(line.replace(/[&<>]/g, ' '));
  if (!first || !said) return false;
  // A few words are a label ("Sufi poet") and stay, unless they are the whole first sentence of the account.
  if (said.length < 25) return words(first.replace(/<sup[\s\S]*?<\/sup>/g, '').split(/(?<=[.!?])\s/)[0]!) === said;
  // The cut can fall inside a word, so the last four letters do not count.
  return words(first).startsWith(/…\s*$/.test(line) ? said.slice(0, -4) : said);
}

/** The facts of a record that an account may name, as `{{fact:urban-population}}`. Each is a count of the census. */
const TEXT_FACTS = new Set(['population', 'households', 'urban population', 'rural population']);
const FACT = /\{\{([^{}]*)\}\}/g;
type Told = { id: string; facts?: Fact[]; src: Src[] };
/**
 * Fills the tokens of an account with the facts of its own record: "{{fact:population}}" gives the number and its day,
 * "1,234 (2024)", with the source of the fact as a citation. Nobody types such a number. A token that the record cannot
 * fill stops the build. `leaves` gets the address of the source.
 */
export function fillFacts(text: string, file: string, rec: Told | undefined, leaves?: Leaves): string {
  return text.replace(FACT, (all, inside: string) => {
    const key = /^fact:([a-z]+(?:-[a-z]+)*)$/.exec(inside)?.[1]?.replace(/-/g, ' ');
    if (!key || !TEXT_FACTS.has(key)) throw new Error(`${file}: unknown token ${all}; an account has {{fact:…}} with ${[...TEXT_FACTS].map((x) => x.replace(/ /g, '-')).join(', ')}`);
    const f = rec?.facts?.find((x) => x.k === key);
    const s = f?.s === undefined ? undefined : rec!.src[f.s];
    if (typeof f?.v !== 'number' || !f.at || !s) throw new Error(`${file}: ${rec?.id ?? 'the page'} has no "${key}" with its day and its source for the token ${all}`);
    const loc = s.loc ?? '';
    if (/[{}"]/.test(loc)) throw new Error(`${file}: the place in the source of ${all} cannot stand in a citation: ${loc}`);
    if (s.url) leaves?.set(`${s.id}|${loc}`, s.url);
    return `${num(f.v)} (${f.at}){cite:${s.id.slice('source/'.length)}${loc ? ` ${loc}` : ''}}`;
  });
}

/**
 * The section "The account" of a page, from the text of a prose file of a record: the heading, the prose, and
 * the line that says who wrote it and when. Every page that shows an account uses this function, so no page can
 * show the front part as text or leave the line out. `take` gets the HTML of the text alone, for the text search.
 */
export function accountSection(text: string, file: string, notes: Notes, cites: string | null = null, take?: (html: string) => void, rec?: Told): Raw {
  const { front, body, fields } = splitFront(text, file, ['care']);
  careOfFront(fields, file);
  const leaves = leavesOf(cites);
  const who = [t('rec.written', front.by, date(front.written)),
    ...(front.revised ?? []).map((r) => t('rec.revised', r.by, date(r.on))), t('rec.written.check')].join(' ');
  const html = anchorHeadings(prose(fillFacts(body, file, rec, leaves), notes, 1, leaves).s);
  take?.(html);
  const line = `<p class="written">${esc(who)} <a href="/about/method/">${esc(t('rec.written.how'))}</a>.</p>`;
  return raw(`<section class="account" aria-labelledby="h-account"><h2 id="h-account">${esc(t('rec.account'))}</h2>${html}${line}</section>`);
}

/**
 * Plain text with citation markers (a summary copied from islam.museum) to paragraphs. A locator there is the one that
 * islam.museum wrote, often a printed page: it stays as it is, and is never called a page of the scan.
 */
export function plain(text: string, notes: Notes, here: ReadonlyMap<string, string> = new Map()): Raw {
  const paras = text.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);
  return raw(paras.map((p) => `<p>${honorify(withCites(markLinks(markText(esc(p)), here), notes, undefined, false), notes.hon)}</p>`).join('\n'));
}

/**
 * "[[place/meknes|Meknes]]" in a text of islam.museum: a link to the record of this museum (`here`: id there → address
 * here), and the words alone where this museum has no such record. Without words, the slug is read as words.
 */
export const markLinks = (html: string, here: ReadonlyMap<string, string>): string => html.replace(/\[\[([a-z]+\/[a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id: string, words?: string) => {
  const said = words ?? id.slice(id.indexOf('/') + 1).replace(/-/g, ' ');
  return here.has(id) ? `<a href="${here.get(id)}">${said}</a>` : said;
});

/** The text without citation markers, for descriptions and search. */
export function stripCites(text: string): string {
  return text.replace(CITE, '');
}
