// The pages about the museum: the legal family, the method, the sources and the open data. Their prose is in
// content/en/pages/<slug>.md. A figure in the prose is never typed: `{{n:person}}` is replaced by the number of
// records of the class at the time of the build.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { esc, h, markScripts, raw, type Raw } from '../lib/html.ts';
import { begun, citesOfSource, claim } from '../lib/claims.ts';
import { coverageOf, NO_CHAPTER } from '../lib/coverage.ts';
import type { Out } from '../lib/out.ts';
import { anchorHeadings, Notes, prose } from '../lib/prose.ts';
import { centuryName } from '../lib/dates.ts';
import { editionDay, EDITION_FILE } from '../lib/edition.ts';
import { partsOf } from '../lib/texts.ts';
import { bySaSources, dataFiles, licenceName, licenceOf, odblSources, sourceNames } from '../lib/licence.ts';
import { byName, type Store } from '../lib/store.ts';
import { TEXTS_FILE, TEXTS_LICENCE } from '../lib/writings.ts';
import { LAYER_FILE, layerLines } from '../lib/protection.ts';
import { t } from '../lib/strings.ts';
import { crumbs } from './parts.ts';
import { CLASS_INDEX } from './record.ts';
import { page } from './shell.ts';

const PAGES = join(ROOT, 'content', 'en', 'pages');
/** A note in a text of the museum: a sentence that depends on work that is planned and must be checked before launch. */
export const LAUNCH_NOTE = /[ \t]*<!-- verify-at-launch:[\s\S]*?-->[ \t]*\n?/g;

/** Headings that other pages link to by a short fixed anchor, without the "a-" of `anchorHeadings`. */
const FIXED_ANCHORS = ['perspectives'];

type Front = { title: string; desc?: string; order?: number; body: string };

function parse(text: string, file: string): Front {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${file}: the page needs a front part between two lines of ---`);
  const meta: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  if (!meta.title) throw new Error(`${file}: no title`);
  return { title: meta.title, desc: meta.desc, order: meta.order ? Number(meta.order) : undefined, body: m[2] };
}

/**
 * Replaces the tokens of a page with values read from the data. A figure becomes a mark, `CLAIMHOLDER<n>X`, which the marked
 * figure replaces after the Markdown is rendered (site/lib/claims.ts). An unknown token stops the build.
 */
function fill(store: Store, text: string, file: string, figures: string[]): string {
  return text.replace(/\{\{([a-z-]+)(?::([a-z0-9-]+))?\}\}/g, (_m, name: string, arg?: string) => {
    // `{{holdings}}`: "77,637 objects, 77,400 of them in 72 museums, libraries and collections".
    if (name === 'n' || name === 'floor' || name === 'holdings') {
      figures.push(String(claim(store, arg ? `${name}:${arg}` : name)));
      return `CLAIMHOLDER${figures.length - 1}X`;
    }
    if (name === 'repo') return String(store.site.repository);
    if (name === 'sources-table') return sourcesTable(store);
    if (name === 'data-table') return dataTable(store);
    if (name === 'coverage-table') return coverageTable(store);
    if (name === 'century-table') return centuryTable(store);
    if (name === 'changelog') return fill(store, changelog(), 'changelog.d', figures);
    throw new Error(`${file}: unknown token {{${name}${arg ? ':' + arg : ''}}}`);
  });
}

/** What the museum has, by class and by chapter: the figures of derived/coverage.json (targets T3 to T5). */
function coverageTable(store: Store): string {
  const c = coverageOf(store);
  const cell = (key: string) => `<td class="num">${String(claim(store, key))}</td>`;
  // The table is wider than a phone: the keyboard can reach the box and scroll it.
  const table = (caption: string, first: string, heads: string[], rows: string) =>
    `\n\n<div class="table-wrap" role="region" tabindex="0" aria-label="${esc(caption)}"><table><caption>${esc(caption)}</caption><thead><tr>${[first, ...heads].map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>\n\n`;
  const classes = Object.keys(c.classes).filter((cls) => c.classes[cls]!.records > 0);
  const plural = (cls: string) => store.schema.classes[cls]!.plural.replace(/^./, (x) => x.toUpperCase());
  const row = (name: string, key: string, fields: string[]) => `<tr><th scope="row">${name}</th>${fields.map((f) => cell(`coverage:${key}:${f}`)).join('')}</tr>`;
  const fields = ['records', 'pages', 'below', 'accounts', 'im', 'pictures'];
  const heads = (list: string[]) => list.map((f) => t(`coverage.${f}`));
  const ofChapter = ['records', 'pages', 'below', 'accounts', 'floor', 'im', 'pictures'];
  // The records of no chapter have no floor to reach.
  const none = `<tr><th scope="row">${esc(t('coverage.none'))}</th>${ofChapter.map((f) => (f === 'floor' ? '<td></td>' : cell(`coverage:${NO_CHAPTER}:${f}`))).join('')}</tr>`;
  return table(t('coverage.classes'), t('coverage.class'), heads(fields), classes.map((cls) => row(esc(plural(cls)), cls, fields)).join(''))
    + table(t('coverage.chapters'), t('coverage.chapter'), heads(ofChapter), store.chapters.map((x) => row(`<a href="/${x.id}/">${markScripts(esc(x.label))}</a>`, x.id, ofChapter)).join('') + none);
}

/** The records by class and by the century in which they begin. Only the classes with a dated record have a column. */
function centuryTable(store: Store): string {
  const all = begun(store);
  const classes = Object.keys(store.schema.classes).filter((cls) => [...(all.get(cls)?.keys() ?? [])].some((k) => k !== 'none'));
  const keys = [...new Set(classes.flatMap((cls) => [...all.get(cls)!.keys()]))];
  const centuries = keys.filter((k) => /\d/.test(k)).map(Number).sort((a, b) => a - b).map(String);
  const rows = [...(keys.includes('early') ? ['early'] : []), ...centuries, ...(keys.includes('none') ? ['none'] : [])];
  const name = (k: string) => (/\d/.test(k) ? centuryName(Number(k)) : t(`begun.${k}`));
  const caption = esc(t('begun.caption'));
  return `\n\n<div class="table-wrap by-century" role="region" tabindex="0" aria-label="${caption}"><table><caption>${caption}</caption><thead><tr><th scope="col">${esc(t('begun.century'))}</th>${
    classes.map((cls) => `<th scope="col">${esc(store.schema.classes[cls]!.plural.replace(/^./, (x) => x.toUpperCase()))}</th>`).join('')}</tr></thead><tbody>${
    rows.map((k) => `<tr><th scope="row">${esc(name(k))}</th>${classes.map((cls) => `<td class="num">${String(claim(store, `begun:${cls}:${k}`))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>\n\n`;
}

/** A page or an article that a text cites. It is no collection, so it stands in the library and not in the table. */
const SINGLE = new Set(['web-page', 'article']);
// Some collections arrive with a document or a record from the parent museum.
const COLLECTIONS = new Set(['dataset', 'database', 'archive', 'museum-collection', 'media-collection']);

/** The collections and datasets that records come from, the most used first, with the licence of each and the number of records. */
function sourcesTable(store: Store): string {
  const used = (s: { id: string }): number => citesOfSource(store, s.id);
  const rows = (store.byClass.get('source') ?? [])
    .filter((s) => used(s) && (COLLECTIONS.has(s.kind ?? '') || (s.prov.by === 'ingest/base' && !SINGLE.has(s.kind ?? ''))))
    .sort((a, b) => used(b) - used(a) || byName(a, b)).map((s) => {
    const lic = licenceOf(store, s);
    // Some sources, and some licences, give the words of the credit; they stand here as they are given.
    const credit = (s.x as { credit?: string } | undefined)?.credit ?? (s.lic ? store.schema.licences[s.lic]?.credit : undefined);
    const pub = s.facts?.find((f) => f.k === 'publisher' || f.k === 'issued by')?.v ?? '';
    const terms = lic ? (lic.url ? `<a href="${lic.url}" rel="license external">${esc(lic.label)}</a>` : esc(lic.label))
      : `<a href="${s.url}">See the source record</a>`;
    return `<tr><th scope="row"><a href="${s.url}">${markScripts(esc(s.label))}</a></th><td>${markScripts(esc(String(pub)))}</td><td>${terms}${credit ? `. Credit: ${markScripts(esc(credit))}` : ''}</td><td class="num">${String(claim(store, `cites:${s.id}`))}</td></tr>`;
  });
  return `\n\n<div class="table-wrap"><table><caption>Collections and datasets that the records come from</caption><thead><tr><th scope="col">Source</th><th scope="col">Publisher</th><th scope="col">Licence</th><th scope="col">Records that cite it</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>\n\n`;
}

function dataTable(store: Store): string {
  const rows = dataFiles(store).map((f) => {
    const c = store.schema.classes[f.cls];
    const what = `${esc(c?.plural ?? f.cls)}${f.terms === 'odbl' || f.terms === 'by-sa' ? ` from ${markScripts(esc(sourceNames((f.terms === 'odbl' ? odblSources : bySaSources)(store, [f]))))}` : ''}`;
    const credit = f.credit.map((x) => `<a href="${x.source.url}">${markScripts(esc(x.source.label))}</a> (${esc(licenceName(store, x.source))}, ${String(claim(store, `data:${f.name}:${x.source.id}`))})`).join('; ');
    return `<tr><th scope="row"><a href="/data/${f.name}">${f.name}</a></th><td>${what}</td><td class="num">${String(claim(store, `data:${f.name}`))}</td><td>${esc(f.licence)}</td><td>${credit}</td></tr>`;
  });
  const layer = layerLines().length;
  if (layer) rows.push(`<tr><th scope="row"><a href="/data/${LAYER_FILE}">${LAYER_FILE}</a></th><td>Protected sites of the official lists, a layer of its own</td><td class="num">${String(claim(store, 'n:protected'))}</td><td>ODbL 1.0, as the licence of data.gov.ma adapts it</td><td><a href="/source/protected-sites-morocco/">Ministry of Culture of Morocco</a></td></tr>`);
  rows.push(`<tr><th scope="row"><a href="/data/${TEXTS_FILE}">${TEXTS_FILE}</a></th><td>Texts written for the museum: accounts, chapters and exhibits</td><td class="num">${String(claim(store, 'n:texts'))}</td><td>${TEXTS_LICENCE}</td><td>${esc(String(store.site.host))}; each line names the sources that the text cites</td></tr>`);
  return `\n\n<div class="table-wrap"><table><caption>The records, one file for each class, with the terms of each file</caption><thead><tr><th scope="col">File</th><th scope="col">What it holds</th><th scope="col">Records</th><th scope="col">Terms</th><th scope="col">Credit these sources (their licence, the records that name them)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>\n\n`;
}

/** The changelog is built from the files of changelog.d/, newest first by file name. */
function changelog(): string {
  const dir = join(ROOT, 'changelog.d');
  if (!existsSync(dir)) return '';
  return readdirSync(dir).filter((f) => f.endsWith('.md')).sort().reverse()
    .map((f) => readFileSync(join(dir, f), 'utf8').trim()).join('\n\n');
}

export function aboutPages(store: Store, out: Out): number {
  if (!existsSync(PAGES)) return 0;
  // The script of a record page reads this small file for the line "How to cite".
  out.write(EDITION_FILE, JSON.stringify(editionDay()) + '\n');
  let n = 0;
  for (const f of readdirSync(PAGES).filter((x) => x.endsWith('.md')).sort()) {
    const slug = f.slice(0, -3);
    const front = parse(readFileSync(join(PAGES, f), 'utf8'), f);
    const url = slug === 'index' ? '/about/' : `/about/${slug}/`;
    const notes = new Notes();
    // Raw HTML from the tokens is put in after the Markdown is rendered, so that Markdown never sees it.
    const holders: string[] = [];
    // A note to the builder about a sentence that must be checked before launch is no part of the page. The check
    // `claims` finds every such note, and the deploy refuses a museum that still has one.
    const figures: string[] = [];
    const filled = fill(store, front.body.replace(LAUNCH_NOTE, ''), f, figures).replace(/\n\n<div class="table-wrap[^>]*>[\s\S]*?<\/div>\n\n/g, (m) => { holders.push(m.trim()); return `\n\nTABLEHOLDER${holders.length - 1}\n\n`; });
    let html = anchorHeadings(prose(filled, notes).s).replace(/CLAIMHOLDER(\d+)X/g, (_m, i: string) => figures[Number(i)]!);
    for (const id of FIXED_ANCHORS) html = html.replace(`id="a-${id}"`, `id="${id}"`);
    store.texts.push({ url, title: front.title, kind: t('foot.about'), parts: partsOf(html.replace(/<p>TABLEHOLDER\d+<\/p>/g, '')) });
    html = html.replace(/<p>TABLEHOLDER(\d+)<\/p>/g, (_m, i: string) => holders[Number(i)]);
    const body = h`<article class="doc">${crumbs(slug === 'index' ? [] : [['/about/', t('foot.about')]])}
<header class="rec-head"><h1>${front.title}</h1>${front.desc ? h`<p class="lede">${front.desc}</p>` : ''}${slug === 'cite' ? h`<p class="edition">${t('cite.edition', editionDay().words)}</p>` : ''}</header>
${raw(html)}</article>`;
    out.page(url, page(store, { url, title: front.title, desc: front.desc, layout: 'p-doc' }, body));
    n++;
  }
  return n;
}

/** The pages for an address that is not there (404.html) and for a record that left the museum without an heir (410.html). */
export function notFoundPage(store: Store, out: Out): void {
  for (const [file, key] of [['404', 'notFound'], ['410', 'gone']] as const) {
  const body: Raw = h`<article class="doc"><header class="rec-head"><h1>${t(`${key}.title`)}</h1><p class="lede">${t(`${key}.text`)}</p></header>
<p><a href="/">${t('notFound.home')}</a> · <a href="/search/">${t('nav.search')}</a> · <a href="${CLASS_INDEX.place!}">${t('notFound.places')}</a> · <a href="${CLASS_INDEX.person!}">${t('notFound.people')}</a></p></article>`;
  out.write(`${file}.html`, page(store, { url: `/${file}/`, title: t(`${key}.title`), index: false, layout: 'p-doc' }, body));
  }
}
