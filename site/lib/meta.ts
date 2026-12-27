// What the build writes beside the pages: robots.txt, the sitemaps, llms.txt, the redirect table, the open data,
// and the build report. The manifest is made after this, by tools/deploy/manifest.mjs.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { holdingsLine } from './holdings.ts';
import { esc, num } from './html.ts';
import type { Out } from './out.ts';
import type { R, Store } from './store.ts';
import { t } from './strings.ts';
import { CLASS_INDEX } from '../templates/record.ts';
import { dataFiles, dataTermsLine, licenceName } from './licence.ts';
import { openRecords } from '../../tools/media/lib/withheld.ts';
import { TEXTS_FILE, TEXTS_LICENCE, writings } from './writings.ts';
import { LAYER_FILE, layerLines } from './protection.ts';

const SITEMAP_MAX = 45000;

export function emitMeta(store: Store, out: Out, info: { counts: Record<string, number>; timings: [string, number][]; pages: number },
  list = JSON.parse(readFileSync(join(ROOT, 'schema', 'former.json'), 'utf8')) as { former: Record<string, string>; gone: Record<string, string>; pages?: Record<string, string> }): void {
  const origin = store.site.origin as string;
  // Every page except the "not found" page goes into exactly one sitemap. The one exception: a day of the calendar
  // without a record. Its page stays, open to every crawler, and no sitemap offers it (decision D77).
  const urls = [...out.files.keys()].filter((f) => f === 'index.html' || f.endsWith('/index.html'))
    .map((f) => '/' + f.slice(0, -'index.html'.length)).filter((u) => !out.unlisted.has(u)).sort();
  const maps: string[] = [];
  for (let i = 0; i < urls.length; i += SITEMAP_MAX) {
    const name = `sitemaps/pages-${String(maps.length + 1).padStart(2, '0')}.xml`;
    out.write(name, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      urls.slice(i, i + SITEMAP_MAX).map((u) => `<url><loc>${origin}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    maps.push(name);
  }
  out.write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    maps.map((m) => `<sitemap><loc>${origin}/${m}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  out.write('robots.txt', `# Every crawler is welcome, search engines and AI crawlers included.\nUser-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);

  // The museum as a search engine of the browser: the link rel="search" of every page names this file.
  out.write('opensearch.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">\n<ShortName>${
    esc(t('mark.name'))}</ShortName>\n<Description>${esc(`${t('find.label')}: ${t('site.title')}`)}</Description>\n<InputEncoding>UTF-8</InputEncoding>\n<Image width="16" height="16" type="image/svg+xml">${origin}/favicon.svg</Image>\n<Url type="text/html" method="get" template="${origin}/search/#q={searchTerms}"/>\n</OpenSearchDescription>\n`);

  const n = (cls: string) => store.byClass.get(cls)?.length ?? 0;
  out.write('llms.txt', `# ${store.site.title}

> ${store.site.tagline} It is a museum of the islam.museum family. Every record names its sources. The text is CC BY-SA 4.0. ${dataTermsLine(store)} Each picture keeps the licence named beside it. AI agents built the museum; the method page says how.

## How the museum is organised

- [Time](${origin}/time/): ${store.chapters.length} chapters, from the first people to today; ${num(n('state'))} states and dynasties; ${num(n('event'))} events.
- [Land](${origin}/land/): ${store.lands.length} lands; ${num(n('place'))} places; ${num(n('route'))} roads and crossings.
- [Doors](${origin}/doors/): ${store.doors.length} kinds of place as ways into the history; ${num(n('monument'))} monuments and sites.
- [People](${origin}/people/): ${num(n('person'))} people and ${num(n('group'))} peoples, tribes, orders and institutions.
- [Collection](${origin}/collection/): ${holdingsLine(store)}.
- [Library](${origin}/library/): ${num(n('work'))} works and ${num(n('source'))} sources.
- [Stories](${origin}/stories/): ${num(n('story'))} exhibits and tours; ${num(n('topic'))} subjects.

## Addresses

- A record is at \`${origin}/<class>/<slug>/\`. Classes: ${Object.keys(CLASS_INDEX).join(', ')}.
- One land in one chapter is at \`${origin}/at/<land>/<period>/\`.
- A year is at \`${origin}/year/<n>/\` and a century at \`${origin}/century/<n>/\` (\`<n>-bce\` before the common era), a day at \`${origin}/day/<mm-dd>/\`.
- The rulers in the order of time, with the gaps of the records, are at \`${origin}/time/rulers/\`.

## Open data

- [Download the records](${origin}/about/data/): JSON Lines, one file for each class; the terms of each file are in ${origin}/data/index.json.
- [How to cite](${origin}/about/cite/), [Sources policy](${origin}/about/sources/), [Licences and credits](${origin}/about/licences/), [How it was made](${origin}/about/method/).
- Source code and data: ${store.site.repository}
`);

  // A record below the floor of a page has no page: its address leads to the page that has its row.
  // Former ids and the bare class addresses go to their new place.
  const redirects: Record<string, string> = {};
  for (const [cls, base] of Object.entries(CLASS_INDEX)) if (!out.has(`${cls}/index.html`)) redirects[`/${cls}/`] = base;
  // A record below the floor has no page: its address leads to the page that has its row, and becomes a page when the
  // record rises above the floor.
  // For as long as that lasts: the Worker answers 302 and not 301, because a browser may keep a 301 for good.
  const temporary = new Set<string>();
  const lead = (from: string, r: R) => { redirects[from] = r.url; if (r.below) temporary.add(from); };
  for (const r of store.byId.values()) if (r.below) lead(`/${r.id}/`, r);
  const heir = new Map<string, R>();
  for (const r of store.byId.values()) for (const a of r.aliases ?? []) { lead(`/${a}/`, r); heir.set(a, r); }
  // The records that left when two were joined (tools/ingest/former.ts). In a part build the heir may be missing.
  const { former, gone, pages } = list;
  for (const [from, to] of Object.entries(former)) {
    const r = store.byId.get(to) ?? heir.get(to);
    if (r) lead(`/${from}/`, r);
  }
  // The pages that are no record and are no longer built (site/addresses.lock).
  for (const [from, to] of Object.entries(pages ?? {})) redirects[from] = to;
  // The records that left without an heir: the host answers their addresses with status 410 (decision D75).
  const left = Object.keys(gone).filter((id) => !store.byId.has(id) && !redirects[`/${id}/`]).map((id) => `/${id}/`).sort();
  out.write('_meta/redirects.json', JSON.stringify({ v: 1, map: Object.fromEntries(Object.entries(redirects).sort()), temporary: [...temporary].sort(), ...(left.length ? { gone: left } : {}) }));

  // The open data: the records of each class as one gzipped file, and a second file for the records under the
  // ODbL. The terms of each file come from the data sources of its records (site/lib/licence.ts).
  const files = dataFiles(store);
  const lineOf = new Map<string, string>();
  for (const cls of new Set(files.map((f) => f.cls))) {
    const dir = join(ROOT, 'data', cls);
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
      for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) if (line) lineOf.set((JSON.parse(line) as { id: string }).id, line);
    }
  }
  // A line of data/ as it is, or without the values that name a hidden picture.
  const open = openRecords(store.byId.values());
  const openLine = (line: string): string => { const r = JSON.parse(line) as { id: string }; const o = open(r); return o === r ? line : JSON.stringify(o); };
  const data = files.map((f) => {
    const text = [...f.ids].sort().map((id) => openLine(lineOf.get(id)!) + '\n').join('');
    const gz = gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
    out.write(`data/${f.name}`, gz);
    return {
      class: f.cls, file: `/data/${f.name}`, records: f.ids.size, bytes: gz.length,
      terms: f.terms === 'by' ? 'credit' : f.terms, licence: f.licence,
      im_text: [...f.ids].filter((id) => { const r = store.byId.get(id); return r?.own === 'im' && Boolean(r.desc || r.x?.summary); }).length,
      credit: f.credit.map((c) => ({ source: c.source.id, name: c.source.label, licence: licenceName(store, c.source), page: c.source.page ?? '', records: c.records })),
    };
  });
  // The lists of protected sites: a layer of its own, with the notice of its licence (site/lib/protection.ts).
  const layer = layerLines();
  const layerGz = gzipSync(Buffer.from(layer.map((x) => JSON.stringify(x) + '\n').join(''), 'utf8'), { level: 9 });
  if (layer.length) out.write(`data/${LAYER_FILE}`, layerGz);
  const texts = writings(store);
  const textsGz = gzipSync(Buffer.from(texts.map((w) => JSON.stringify(w) + '\n').join(''), 'utf8'), { level: 9 });
  out.write(`data/${TEXTS_FILE}`, textsGz);
  out.write('data/index.json', JSON.stringify({
    v: 2,
    about: 'The work of the museum on a record is CC0 1.0. "terms" of a file is "cc0", "credit", "by-sa" or "odbl". A file with "credit" has records made from sources that ask for credit: credit the sources in "credit", each under its own licence. Records from OpenStreetMap are in files of their own under the ODbL 1.0, and records from a source under CC BY-SA in files of their own under that licence. The descriptions and the summaries of the records kept by islam.museum (the fields desc and x.summary of a record with own = "im") are text of islam.museum, under CC BY-SA 4.0; "im_text" is the number of such records in a file. The description of a record with x.ds is the text of the source at that index of its src list, under the licence of that source.',
    files: data,
    ...(layer.length ? { protected_sites: { file: `/data/${LAYER_FILE}`, rows: layer.length, bytes: layerGz.length, terms: 'odbl', licence: 'ODbL 1.0, as the licence of data.gov.ma adapts it', licence_page: 'https://data.gov.ma/fr/node/14', credit: 'Ministry of Culture of Morocco, on data.gov.ma', about: 'The protected sites of the official lists: the Arabic name, the kind of protection, the act and its date, and the record of the museum or the province.' } } : {}),
    texts: { file: `/data/${TEXTS_FILE}`, texts: texts.length, bytes: textsGz.length, licence: TEXTS_LICENCE, about: 'The accounts, chapters and exhibits written for this museum by AI models: by, written, revised, the sources in cites, and the Markdown in text.' },
  }, null, 1) + '\n');

  // The build report holds counts only. Times change from run to run and are printed, not written.
  const records: Record<string, number> = {};
  for (const cls of [...store.byClass.keys()].sort()) records[cls] = n(cls);
  out.write('_meta/build.json', JSON.stringify({
    v: 1, pages: info.pages, records: [...store.byId.values()].length, by_class: records,
    page_families: Object.fromEntries(Object.entries(info.counts).sort()),
  }, null, 1) + '\n');

  // The manifest (_meta/manifest.json) is made by tools/deploy/manifest.mjs, the last step of `npm run build`.
}
