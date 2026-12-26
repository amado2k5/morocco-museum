// Checks that need a real browser: accessibility (axe-core, WCAG 2.2 AA), and every layout at many screen
// sizes, from a small phone to a 4K projector, in both themes, with and without JavaScript, and in Room mode. At
// every size and in Room mode it opens the two lists of the line "where and when" and measures them (in-page.js).
// With the keys of a remote control alone it walks through the museum, and from a record page to a hall, to the
// search page and into its box. In Chromium it also measures how much each page moves while it comes over a slow network.
// Every search field and its button get the focus once, and the ring around them is read from a picture of the screen.
//
//   npm run build && npm run check:browser [-- --quick] [-- --dist <folder>] [-- --only /land/rif/,/people/]
//                                          [-- --visitors 4] [-- --engine webkit]
//
// The Connections explorer is looked at in its three states: an answer, an empty answer, and the service away.
//
// --visitors is the number of pages that are open at the same time.
// --only looks at the named pages alone, after a repair. A merge needs the whole list.
// --engine is chromium, webkit (the engine of Safari and of every browser on an iPhone) or firefox. CI runs chromium; run
// the other two before a launch and after a change of the style sheets (`npx playwright install webkit firefox`).
// It serves dist/ on a free local port, opens one page of each template, and reports each problem with the page,
// the size and the element. It exits with 1 when it finds a problem.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, firefox, webkit, type Page } from 'playwright';
import sharp from 'sharp';
import { trialPages } from './trial-pages.ts';
import { longestPlates } from '../../site/lib/plate.ts';
import { load } from '../../site/lib/store.ts';
import { graphService } from '../dev/graph-service.mjs';
import { ROOT } from './lib.ts';

const option = (name: string): string | undefined => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const DIST = resolve(ROOT, option('--dist') ?? 'dist');
const quick = process.argv.includes('--quick');
const only = option('--only')?.split(',').filter(Boolean);
if (!existsSync(join(DIST, 'index.html'))) { console.error('The site is not built; run `npm run build` first.'); process.exit(2); }

export const SIZES: [string, number, number][] = [
  ['small phone', 320, 568], ['phone', 360, 740], ['phone', 390, 844], ['large phone', 430, 932],
  ['small phone on its side', 740, 360], ['phone on its side', 844, 390], ['tablet', 768, 1024], ['tablet on its side', 1024, 768],
  ['small laptop', 1280, 720], ['laptop', 1366, 768], ['laptop', 1440, 900], ['desktop or TV', 1920, 1080],
  ['large desktop', 2560, 1440], ['4K projector', 3840, 2160],
];

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
// The pictures are not in dist/ (they are in the bucket). Each page says how large its pictures are, so the server
// remembers that and answers with an empty picture of the same shape: a page is measured with its pictures in place.
const pictures = new Map<string, [string, string]>();
let pictureWait = 0;
const remember = (html: string): void => {
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    const [w, h] = [/\bwidth="(\d+)"/.exec(tag)?.[1], /\bheight="(\d+)"/.exec(tag)?.[1]];
    if (w && h) for (const [url] of tag.matchAll(/\/media\/[^\s"]+/g)) if (!pictures.has(url)) pictures.set(url, [w, h]);
  }
};
// The kinds of page that the museum has no record for yet, built in memory on invented records and served beside dist/.
const store = load();
const trials = trialPages(store);
const server = createServer((req, res) => {
  let path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  // The address answers as the site Worker does when the graph service is away. The other states: lookAtConnections.
  if (path.startsWith('/api/graph/')) { res.writeHead(503, { 'content-type': 'application/json' }); res.end('{"error":"the graph service is away"}'); return; }
  if (path.endsWith('/')) path += 'index.html';
  const trial = trials.get(path.replace(/index\.html$/, ''));
  if (trial) { remember(trial); res.writeHead(200, { 'content-type': TYPES['.html']! }); res.end(trial); return; }
  const file = join(DIST, normalize(path));
  const size = pictures.get(path);
  if (size && !existsSync(file)) {
    // A real picture is large and comes after the words. In the part with the slow network this one waits too, so that a page
    // without room for it is found.
    setTimeout(() => {
      res.writeHead(200, { 'content-type': 'image/svg+xml' });
      res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="${size[0]}" height="${size[1]}"><rect width="100%" height="100%" fill="#777"/></svg>`);
    }, pictureWait);
    return;
  }
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(readFileSync(join(DIST, '404.html')));
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  const body = readFileSync(file);
  if (extname(file) === '.html') remember(body.toString('utf8'));
  res.end(body);
});
await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
const address = server.address();
const base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;

/** The addresses of all pages of this build. */
function sitemapUrls(): string[] {
  const urls: string[] = [];
  for (let i = 1; existsSync(join(DIST, 'sitemaps', `pages-${String(i).padStart(2, '0')}.xml`)); i++) {
    for (const m of readFileSync(join(DIST, 'sitemaps', `pages-${String(i).padStart(2, '0')}.xml`), 'utf8').matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)) urls.push(m[1]);
  }
  return urls;
}

/**
 * One page of each template. The first list holds pages that every build has: a page of it that does not answer is a
 * finding. The families below it come with the records, so each stands in the list when the sitemap has it. Record
 * pages: the first record of each class in the sitemap order.
 */
function samplePages(): string[] {
  const pages = ['/', '/time/', '/land/', '/doors/', '/people/', '/collection/', '/library/', '/stories/', '/search/', '/search/subjects/',
    '/about/', '/about/method/', '/about/licences/', '/about/data/', '/about/privacy/', '/404.html', '/410.html', '/day/', '/day/07-30/',
    // A chapter of deep time, a chapter with states, a chapter since 1956, whose Turn carries the standing note on Western
    // Sahara, a land, the land that carries that note, a door, and a land in a chapter.
    '/period/first-people/', '/period/almohads/', '/period/morocco-today/', '/land/rif/', '/land/sahara-oued-noun-to-oued-eddahab/', '/door/medina/', '/at/fez-meknes-sais/marinids/',
    // The search page with results that the script wrote, a query that finds nothing, and the search for places
    // only, as the form "Find your town" of the home page sends it.
    '/search/#q=almohads', '/search/#q=zzzz+qqqq', '/search/#q=rif&in=place',
    // An old link: the page moves the words behind the "#" and searches.
    '/search/?q=almohads',
    // The Connections explorer: the first view, and a question. The server of this check has no graph service, so
    // the second page is measured as a visitor sees it when the service is away.
    '/connections/', '/connections/?id=period/almohads',
    // The atlas: the first view, and a land from near. The archives of the land are not in dist/, so here the points
    // stand on the plain ground and the page says so. The states of the points are looked at in lookAtAtlas.
    ATLAS, `${ATLAS}?land=fez-meknes-sais`];
  const urls = sitemapUrls();
  const first = (re: RegExp) => { const u = urls.find((x) => re.test(x)); if (u && !pages.includes(u)) pages.push(u); };
  for (const cls of ['person', 'place', 'monument', 'object', 'event', 'state', 'work', 'source', 'topic', 'group', 'holder', 'route', 'story']) {
    first(new RegExp(`^/${cls}/[^/]+/$`));
  }
  // The slide show of a story: one slide to a screen, on a phone and on a television.
  first(/^\/story\/[^/]+\/show\/$/);
  // The calendar: the rulers in order, and the two pages whose script sends the visitor on (see SENDS_ON).
  for (const u of ['/time/rulers/', '/time/today/', '/time/centuries/', '/time/states/', '/time/events/', '/surprise/']) first(new RegExp(`^${u}$`));
  first(/^\/year\/[^/]+\/$/);
  first(/^\/century\/[^/]+\/$/);
  // The long lists: a list of a hall, its second page, a letter, a list of a door in a chapter and in a land, the
  // Arabic index of the places with one of its letters, and the list of a name that many objects share.
  for (const u of ['/people/all/', '/land/places/', '/doors/monuments/', '/collection/all/', '/library/sources/']) first(new RegExp(`^${u}$`));
  first(/^\/[a-z]+\/[^/]+\/[a-z-]+\/2\/$/);
  first(/^\/people\/all\/[a-z]\/$/);
  first(/^\/door\/[^/]+\/in\/[^/]+\/$/);
  first(/^\/door\/[^/]+\/land\/[^/]+\/$/);
  first(/^\/land\/arabic\/$/);
  first(/^\/land\/arabic\/\d+\/$/);
  first(/^\/land\/arabic\/[a-z]+\/$/);
  // The ways of the People hall and the Library hall (decision D74).
  // A prefecture with the part "What to see", and a city with monuments by kind and with its neighbours.
  first(/^\/time\/deep\/$/);
  first(/^\/door\/[^/]+\/show\/$/);
  for (const u of ['/door/mellah/', '/place/fez-prefecture/', '/place/fez/', '/place/ternata/', '/land/fez-meknes-sais/']) first(new RegExp(`^${u}$`));
  first(/^\/collection\/all\/chapter\/[^/]+\/$/);
  first(/^\/collection\/holders\/$/);
  first(/^\/people\/profession\/[^/]+\/$/);
  first(/^\/library\/sources\/language\/[^/]+\/$/);
  first(/^\/library\/sources\/century\/[^/]+\/$/);
  first(/^\/library\/scripts\/$/);
  first(/^\/collection\/named\/[^/]+\/$/);
  pages.push(...trials.keys());
  // Records chosen because they are long, hold much text in mixed scripts, or stand behind a notice. A later set adds
  // its own pages here when it adds the records.
  for (const u of PAGES_TO_KEEP) if (urls.includes(u) && !pages.includes(u)) pages.push(u);
  // The name plates: the longest English label, the longest Arabic name and the longest Tifinagh name of a place.
  for (const u of PLATES) if (urls.includes(u) && !pages.includes(u)) pages.push(u);
  return quick ? pages.slice(0, 6) : pages;
}
/** The pages whose name plate is measured with a font of the device that is narrower and wider: the three longest, and the page where the fault was found. */
const PLATES = [...longestPlates(store), '/place/aarab-sebbah-gheris/'];
/** Pages of records that the check always looks at, once the museum has them. */
const PAGES_TO_KEEP: string[] = [
  // Set 3. A state with the museum's own account and its notes; a city with the small map and many records that
  // name it; a place with a name in Tifinagh; a ruler with
  // the steps to the ruler before and after; a monument with two dates; a book of four volumes.
  '/state/marinid-sultanate/', '/place/fez/', '/place/volubilis/', '/person/abu-inan-faris/', '/person/moulay-ismail/', '/event/berdugo-meknes-disputation/',
  '/monument/al-attarine-madrasa/', '/source/ibn-khaldun-histoire-des-berberes/',
  // The classes of decision D72: a war behind its notice of care, a battle with a name in Tifinagh, a ruling house with
  // its people, a work with its editions, a subject, and a state whose page has rows of records without a page.
  '/event/rif-war/', '/event/battle-of-annual/', '/group/banu-marin/', '/work/rawd-al-qirtas/', '/topic/tifinagh/', '/state/idrisid-dynasty/',
  // A quarter of a town with the museum's own account behind its notice of care.
  '/place/mellah-of-fez/',
  // The objects: a wide painting, a thing whose picture is hidden, the holder with its objects, and the monument whose
  // picture stands behind the notice of human remains.
  '/object/tetouan-from-the-terrace-of-cohens-house-morocco/', '/object/panel-of-four-calligraphic-tiles/',
  '/holder/the-metropolitan-museum-of-art/', '/monument/jebel-irhoud/',
  // A chapter with the museum's own account behind its notice of care.
  '/period/morocco-today/',
  // Set 4, the units of the census. A region with its lines for the chapters in three lands, and the region with
  // the longest name in Tifinagh; the province with the most communes (90); a city with its arrondissements; an
  // arrondissement; a rural commune with three names, four identifiers and a seat in the town beside it; the
  // commune with the longest name; a commune under the standing note, and one that has no entity of Wikidata.
  '/place/fes-meknes/', '/place/tangier-tetouan-al-hoceima/', '/place/taroudant-province/', '/place/casablanca/',
  '/place/anfa-casablanca/', '/place/bni-mathar/', '/place/kasbat-sidi-abdellah-ben-mbarek/', '/place/la-guera/', '/place/mijik/',
];

/**
 * Pages whose script sends the visitor to another page, with the form of the address where the visitor must
 * arrive. With JavaScript the page that is measured is the page of arrival; without it, the page itself.
 */
const SENDS_ON: Record<string, RegExp> = { '/time/today/': /^\/day\/\d\d-\d\d\/$/, '/surprise/': /^\/[a-z]+\/[^/]+\/$/ };

const ATLAS = '/land/atlas/';

type Finding = { page: string; where: string; message: string };
const findings: Finding[] = [];

/** Layout problems of the page as it is now. The code that runs in the page is in in-page.js. */
const IN_PAGE = readFileSync(join(import.meta.dirname, 'in-page.js'), 'utf8');
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(IN_PAGE) as Promise<string[]>;
}

const ENGINES = { chromium, firefox, webkit };
const engine = option('--engine') ?? 'chromium';
if (!(engine in ENGINES)) { console.error(`--engine is one of ${Object.keys(ENGINES).join(', ')}, not "${engine}".`); process.exit(2); }
const browser = await ENGINES[engine as keyof typeof ENGINES].launch();
const pages = only ?? samplePages();
console.log(`${engine} ${browser.version()}: ${pages.length} pages × ${SIZES.length} sizes, at ${base}${only ? ' (only the named pages, not the whole check)' : ''}`);

/** Looks at one page, at every size, and writes down what is wrong. */
async function look(page: Page, url: string, js: boolean): Promise<void> {
  let name = url;
  const add = (where: string, message: string) => { findings.push({ page: name, where, message }); };
  // A new fragment on the same page is no new load: leave the page first.
  if (url.includes('#')) await page.goto('about:blank');
  const res = await page.goto(base + url, { waitUntil: 'load' });
  if (!res || (res.status() !== 200 && url !== '/404.html' && url !== '/410.html')) return add('load', `the page answered ${res?.status()}`);
  // A museum with no record to show (before the first ingest) says so on the page of chance, and sends nobody on.
  // The launch check refuses that state.
  if (js && SENDS_ON[url] && !(url === '/surprise/' && await page.locator('[data-surprise]').count() === 0)) {
    const arrived = await page.waitForURL((u) => SENDS_ON[url].test(u.pathname) && u.pathname !== url, { timeout: 15_000, waitUntil: 'load' }).then(() => true, () => false);
    const now = new URL(page.url()).pathname;
    if (!arrived) return add('script', `the script did not send the visitor on in 15 s (the address is ${now})`);
    // The page of arrival must be a page of the museum. It is another one each time, so a finding names it.
    const there = await page.evaluate("fetch(location.pathname).then((r) => r.status)");
    if (there !== 200) return add('script', `the script sent the visitor to ${now}, which answers ${there}`);
    name = `${url} → ${now}`;
  }
  // A page that a script fills is measured when the script has finished. A script that does not finish is a finding.
  if (js) {
    const filled = url.startsWith('/search/#') ? '#results li, #results .find-note' : url.startsWith('/connections/') ? '#cx[data-ready]' : url.startsWith(ATLAS) ? '#atlas[data-ready]' : '';
    if (filled) await page.waitForSelector(filled, { state: 'attached', timeout: 60_000 }).catch(() => add('script', `the script of the page did not finish in 60 s (no ${filled})`));
  }
  // A show fits its text 200 ms after a change of size (site/scripts/show.js); a measure before that sees the old text.
  const settled = async () => {
    if (!js || !url.endsWith('/show/')) return;
    await page.waitForTimeout(400);
    await page.waitForSelector('[data-fitting]', { state: 'detached', timeout: 30_000 }).catch(() => add('script', 'the slides of the show did not come to rest in 30 s'));
  };
  // The number of slides that the page names is the number that the show has at this size: the script divides no slide.
  const slides = async (at: string) => {
    if (!js || !url.endsWith('/show/')) return;
    const [named, has] = await page.evaluate("[Number(document.querySelector('[data-show]').dataset.slides), document.querySelectorAll('[data-slide]').length]") as [number, number];
    if (named !== has) add(at, `the page names ${named} slides and the show has ${has}`);
  };
  // Without JavaScript four sizes are enough: the layout is the same, less the two switches.
  const sizes = js ? SIZES : SIZES.filter(([, w]) => w === 320 || w === 740 || w === 768 || w === 1920);
  for (const [label, w, hgt] of sizes) {
    await page.setViewportSize({ width: w, height: hgt });
    await settled();
    await slides(`${w}×${hgt} (${label})`);
    for (const message of await layoutProblems(page)) add(`${w}×${hgt} (${label})${js ? '' : ', no JavaScript'}`, message);
    // On a low screen the header leaves room for the page: its heading begins in the upper half.
    const top = hgt < 480 ? await page.evaluate("document.querySelector('h1')?.getBoundingClientRect().top + scrollY") as number : 0;
    if (top > hgt / 2) add(`${w}×${hgt} (${label})`, `the heading of the page begins at ${Math.round(top)}px, below the middle of the screen`);
  }
  if (!js) return;
  // Room mode, on a television and on a projector. The lists of the line "where and when" are opened here too:
  // no part of an open list may be outside the screen (in-page.js).
  for (const [w, hgt] of [[1920, 1080], [3840, 2160], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: hgt });
    await page.evaluate("document.documentElement.setAttribute('data-room', '')");
    await settled();
    await slides(`${w}×${hgt}, Room mode`);
    for (const message of await layoutProblems(page)) add(`${w}×${hgt}, Room mode`, message);
    await page.evaluate("document.documentElement.removeAttribute('data-room')");
  }
  // Accessibility, on a phone and on a laptop, in both themes.
  for (const scheme of ['dark', 'light'] as const) {
    // With reduced motion the colours change at once; without it axe can read a colour in the middle of the
    // 120 ms change from one theme to the other.
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.waitForTimeout(150);
    for (const [w, hgt] of [[390, 844], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: hgt });
      // axe loses its place when a slide is divided while it reads.
      await settled();
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      for (const v of result.violations) {
        add(`axe, ${scheme}, ${w}×${hgt}`, `${v.id}: ${v.help} (${v.nodes.length} element${v.nodes.length > 1 ? 's' : ''}; first: ${v.nodes[0]?.target.join(' ')})`);
      }
    }
  }
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
}

/**
 * A page that comes over a slow network: nothing that the visitor sees jumps while it loads, nor while the visitor scrolls
 * and the pictures arrive. The number is Chromium's layout shift (0 is still; 0.1 is the limit that web.dev calls good), so
 * the other two engines skip this part. The first live day showed it: every file on this machine comes at once, and hid it.
 */
const STILL = 0.1;
const STILL_ATLAS = 0.05; // the atlas fills late, so it is measured at every size, with a limit of its own
const STILL_PLATE = 0.05; // a name plate with a stand-in font (decision D74)
async function lookAtMovement(page: Page, url: string, state = 'a slow network'): Promise<void> {
  const atlas = url.startsWith(ATLAS);
  const limit = atlas ? STILL_ATLAS : PLATES.includes(url) ? STILL_PLATE : STILL;
  for (const [w, hgt] of atlas ? SIZES.map(([, a, b]) => [a, b] as const) : [[390, 844], [1440, 900]] as const) {
    await page.setViewportSize({ width: w, height: hgt });
    await page.goto('about:blank');
    await page.goto(base + url, { waitUntil: 'load' });
    await page.waitForTimeout(700);
    await page.evaluate("(async () => { for (let i = 0; i < 5 && scrollY + innerHeight < document.documentElement.scrollHeight - 8; i++) { scrollBy({ top: innerHeight * .9, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 260)); } })()");
    await page.waitForTimeout(700);
    const moves = await page.evaluate('window.__moves ?? []') as [number, string][];
    const sum = moves.reduce((a, [v]) => a + v, 0);
    if (sum > limit) findings.push({ page: url, where: `${w}×${hgt}, ${state}`, message: `the page moves while it loads (${sum.toFixed(3)}, the limit is ${limit}); most of all: ${moves.sort((a, b) => b[0] - a[0])[0]![1]}` });
  }
}
const WATCH = `window.__moves = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__moves.push([e.value, e.sources.slice(0, 3).map((s) => {
  const el = s.node?.nodeType === 1 ? s.node : s.node?.parentElement; return (el ? el.localName + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '') : '?') + ' from ' + Math.round(s.previousRect.y) + ' to ' + Math.round(s.currentRect.y); }).join(', ')]); }).observe({ type: 'layout-shift', buffered: true });`;

/**
 * The font of the device differs from machine to machine, so a wrap that depends on it can hide on one and show on another.
 * Here every machine has the same one: until the Arabic and the Tifinagh web fonts arrive, late, their letters stand in copies
 * of the same faces, drawn at `scale` per cent of its size. See docs/engineering/lessons/a-wrap-that-depends-on-the-font-moves-the-page.md.
 */
const DEVICE_SCALES = [80, 125];
async function withDeviceFonts(page: Page, scale: number): Promise<void> {
  await page.route('**/assets/site.css', async (route) => {
    const answer = await route.fetch();
    const css = await answer.text();
    let body = css;
    for (const [name, face, token] of [['Arabic', 'noto-naskh-arabic', /--arabic:\s*"Noto Naskh Arabic"\s*,/], ['Tifinagh', 'noto-sans-tifinagh', /--tifinagh:\s*"Noto Sans Tifinagh"\s*,/]] as const) {
      const file = new RegExp(`url\\("([^"]*${face}[^"]*)"\\)`).exec(css)?.[1];
      if (!file || !token.test(css)) throw new Error(`the style sheet has no ${name} web font, or no token that begins with it`);
      body = `${body.replace(token, `$&"Device ${name}",`)}
@font-face { font-family: "Device ${name}"; font-weight: 400 700; font-display: block; size-adjust: ${scale}%; src: url("${file}?device") format("woff2"); }`;
    }
    await route.fulfill({ response: answer, body });
  });
  await page.route(/noto-(?:naskh-arabic|sans-tifinagh)[^?]*$/, async (route) => { await new Promise((done) => setTimeout(done, 600)); await route.continue(); });
}

/** A show in a classroom: on a screen that people sit in front of, no slide but the last is taller than the screen, and no word is small. */
async function lookAtShow(page: Page, url: string): Promise<void> {
  await page.goto(base + url, { waitUntil: 'load' });
  await page.evaluate("for (const i of document.querySelectorAll('img')) i.loading = 'eager'");
  for (const [w, hgt] of [[1920, 1080], [1280, 720], [1366, 768], [1024, 768]]) {
    await page.setViewportSize({ width: w!, height: hgt! });
    await page.waitForTimeout(400);
    await page.waitForSelector('[data-fitting]', { state: 'detached', timeout: 30_000 }).catch(() => findings.push({ page: url, where: `${w}×${hgt}, the show`, message: 'the slides did not come to rest in 30 s' }));
    const bad = await page.evaluate(`[...document.querySelectorAll('[data-slide]:not(.slide-end)')].flatMap((s, i) => {
      const small = [...s.querySelectorAll('h1, h2, h3, h4, p, li, figcaption')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).length;
      return [...(s.scrollHeight > innerHeight + 2 ? ['slide ' + (i + 1) + ' is ' + (s.scrollHeight - innerHeight) + ' pixels taller than the screen'] : []), ...(small ? ['slide ' + (i + 1) + ' has type under 12 pixels'] : [])];
    })`) as string[];
    for (const message of bad) findings.push({ page: url, where: `${w}×${hgt}, the show`, message });
  }
}

/**
 * "What to see" on paper: at the width of A4 less its margins, opened by its own address, the page shows the list and its map
 * alone, and nothing is wider than the paper. A place in Western Sahara keeps its standing note with the list.
 */
const A4 = { width: 718, height: 1047 };
async function lookOnPaper(page: Page, url: string): Promise<void> {
  await page.setViewportSize(A4);
  await page.emulateMedia({ media: 'print' });
  await page.goto(`${base}${url}#see`, { waitUntil: 'load' });
  const add = (message: string) => { findings.push({ page: url, where: 'A4 paper, #see', message }); };
  const got = await page.evaluate(`(() => {
    const see = document.querySelector('#see');
    const seen = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; });
    return { wide: Math.round(document.documentElement.scrollWidth - innerWidth), map: Boolean(see.querySelector('.pm-many')?.getBoundingClientRect().height), rows: see.querySelectorAll('li').length,
      note: [...document.querySelectorAll('.territory')].every((e) => seen.includes(e)), other: seen.filter((e) => !see.contains(e) && !e.contains(see) && !e.closest('.territory') && !e.querySelector('.territory')).slice(0, 3).map((e) => e.tagName.toLowerCase() + '.' + e.className) };
  })()`) as { wide: number; map: boolean; rows: number; note: boolean; other: string[] };
  if (got.wide > 0) add(`the page is ${got.wide}px wider than the paper`);
  if (!got.map) add('the map is not on the paper');
  if (!got.rows) add('the list is not on the paper');
  if (!got.note) add('the standing note of the place is not on the paper');
  if (got.other.length) add(`something else of the page is on the paper: ${got.other.join(', ')}`);
}

/**
 * The three states of the points of the atlas, on a phone: they come (and a phone does not load every land at once); a
 * land without a point says so; the files do not come, and then the map says so and the page stays usable. Without
 * scripts, or when the script stops, the lists of the lands and the regions stand on the page.
 */
async function lookAtAtlas(page: Page): Promise<void> {
  await page.setViewportSize({ width: 390, height: 844 });
  const add = (where: string, message: string) => { findings.push({ page: ATLAS, where: `390×844, ${where}`, message }); };
  const files: string[] = [];
  page.on('request', (r) => { const f = /\/atlas\/([a-z0-9-]+)\.json$/.exec(new URL(r.url()).pathname)?.[1]; if (f) files.push(f); });
  const open = async (url: string) => {
    files.length = 0;
    await page.goto('about:blank');
    await page.goto(base + url, { waitUntil: 'load' });
    await page.waitForSelector('#atlas[data-ready]', { timeout: 30_000 });
  };
  const note = async () => (await page.textContent('#atlas-note'))?.trim() ?? '';
  const listed = () => page.locator('#atlas-list li').count();
  await open(ATLAS);
  if (files.sort().join() !== 'index,rivers,top') add('the first view', `it asks for ${files.join(', ')}, not only for the index, the rivers and the best-known places`);
  if (!await listed() || await note()) add('the first view', `${await listed()} places are listed and the map says "${await note()}"`);
  // The points are drawn on a canvas, so the list is the way in without a mouse: it names every place that the count names.
  const counted = async () => Number(/[\d,]+/.exec(await page.textContent('#atlas-count') ?? '')?.[0].replace(',', ''));
  if (await listed() !== await counted()) add('the first view', `the list names ${await listed()} places and the map counts ${await counted()}`);
  await open(`${ATLAS}?at=9/27.15/-13.2`);
  if (await listed() !== await counted() || !await page.locator('#atlas-list .atlas-pop-note').count()) add('a view of Laayoune', `the list names ${await listed()} places of ${await counted()}, ${await page.locator('#atlas-list .atlas-pop-note').count()} with the standing note`);
  // At every size the box has the shape of the frame, the first view is the widest one, and no name leaves the box.
  for (const [label, w, hgt] of SIZES) {
    await page.setViewportSize({ width: w, height: hgt });
    await open(ATLAS);
    const wrong = await page.evaluate(`(() => {
      const box = document.querySelector('.atlas-frame'), r = box.getBoundingClientRect(), out = [];
      const shape = parseFloat(getComputedStyle(box).getPropertyValue('--frame'));
      if (!(Math.abs(r.width / shape - r.height) <= 1)) out.push('the box of the map is ' + r.width + ' by ' + r.height + ', which is not the shape of the frame');
      if (r.height > innerHeight * .82 + 1) out.push('the map is taller than 82 hundredths of the screen');
      if (!document.querySelector('.leaflet-control-zoom-out.leaflet-disabled') || location.search) out.push('the first view is not the widest view');
      const names = [...document.querySelectorAll('#atlas-map .atlas-label')];
      if (!names.length) out.push('the map writes no name');
      for (const n of names) { const b = n.getBoundingClientRect(); if (b.left < r.left - 1 || b.top < r.top - 1 || b.right > r.right + 1 || b.bottom > r.bottom + 1) out.push('the name ' + n.textContent + ' leaves the box of the map'); }
      if (document.querySelector('.atlas-key').open !== (innerWidth >= 900)) out.push('the legend is open below 900 pixels, or closed from there on');
      return out;
    })()`) as string[];
    for (const message of wrong) findings.push({ page: ATLAS, where: `${w}×${hgt} (${label}), the first view`, message });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open(`${ATLAS}?at=10/34.0433/-5.0033`);
  if (!files.includes('fez-meknes-sais')) add('a view of Fez', 'it does not ask for the places of its land');
  const lands = await page.locator('#atlas-land option').count() - 1;
  if (files.length - 3 >= lands) add('a view of Fez', 'it asks for the places of every land at once');
  // A land without a point: the build has none today, so the index is answered with one.
  await page.route('**/atlas/index.json', async (route) => {
    const index = await (await route.fetch()).json() as { files: { id: string; n: number; box: unknown }[] };
    Object.assign(index.files.find((f) => f.id === 'rif')!, { n: 0, box: null });
    await route.fulfill({ json: index });
  });
  await open(`${ATLAS}?land=rif`);
  if (!/no point/.test(await note())) add('a land without a point', `the map says "${await note()}"`);
  await page.unroute('**/atlas/index.json');
  await page.route('**/atlas/fez-meknes-sais.json', (route) => route.abort());
  await open(`${ATLAS}?land=fez-meknes-sais`);
  if (!/could not load/.test(await note())) add('the file of a land does not come', `the map says "${await note()}"`);
  await page.route('**/atlas/index.json', (route) => route.abort());
  await open(ATLAS);
  if (!/could not load/.test(await note())) add('no point comes', `the map says "${await note()}"`);
  if (!await page.locator('#atlas-map.leaflet-container').isVisible()) add('no point comes', 'the map does not stand on the page');
  // The script itself stops: the lists come back.
  await page.route('**/assets/vendor/leaflet.js', (route) => route.abort());
  await page.goto(base + ATLAS, { waitUntil: 'load' });
  if (!await page.waitForSelector('.atlas-still', { state: 'visible', timeout: 10_000 }).then(() => true, () => false) || await page.locator('#atlas-map').isVisible()) add('the script cannot run', 'the still picture does not stand in the box of the map');
  if (!await page.waitForSelector('.atlas-cards a', { state: 'visible', timeout: 10_000 }).then(() => true, () => false)) add('the script cannot run', 'the lists of the lands and the regions do not come back');
}

/** The museum with a remote control: from the home page into the chapters, to a door, along the chapters and back, with arrows and Enter only. */
async function lookWithRemote(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const at = () => new URL(page.url()).pathname;
  const open = async (url: string) => { await page.goto(`${base}${url}?room=1`, { waitUntil: 'load' }); await page.waitForSelector('.room-keys', { timeout: 10_000 }); };
  const press = async (key: string, want: RegExp | undefined, what: string) => {
    const from = at();
    await page.keyboard.press(key);
    if (!want) return;
    const there = await page.waitForURL((u) => want.test(u.pathname) && u.pathname !== from, { timeout: 5_000, waitUntil: 'load' }).then(() => true, () => false);
    if (!there) findings.push({ page: from, where: 'remote control', message: `${what}: the key ${key} led to ${at()}` });
  };
  await open('/');
  if (!(await page.textContent('.room-keys'))?.includes('Enter')) findings.push({ page: '/', where: 'remote control', message: 'no line names the keys' });
  await press('ArrowRight', /^\/period\/[^/]+\/$/, 'the walk through the chapters');
  await open('/');
  for (const message of await layoutProblems(page)) findings.push({ page: '/', where: '1920×1080, with the line of the keys', message });
  await press('ArrowDown', undefined, '');
  await press('Enter', /^\/door\/[^/]+\/$/, 'a door of the rosette');
  await open('/period/almohads/');
  await press('ArrowRight', /^\/period\/marinids\/$/, 'later from the Almohads');
  await page.waitForSelector('.room-keys');
  await press('ArrowLeft', /^\/period\/almohads\/$/, 'and back again');
  await open('/at/rif/almohads/');
  await press('ArrowRight', /^\/at\/rif\/marinids\/$/, 'the same land in the next chapter');

  // A record page. Every hall and the search are reached from it with the arrows, Enter and Back alone, the lists
  // of the line "where and when" open on the screen, and the search box is typed in.
  const record = sitemapUrls().find((u) => /^\/(?:person|place|monument|object|event|state|work|source|topic|group|holder|route)\/[^/]+\/$/.test(u));
  if (!record) return;
  const fail = (message: string) => { findings.push({ page: at(), where: 'remote control', message }); };
  /** What the keyboard is on: a hall, the link "Search", a search box, a button of the line, a link of its open list. */
  const on = () => page.evaluate(`(() => { const el = document.activeElement; return !el || el === document.body ? '' : el.closest('.halls') ? 'hall' : el.matches('.find-link') ? 'search' : el.matches('input') ? 'box' : el.matches('.ww summary') ? 'line' : el.closest('.ww-panel') ? 'list' : 'other'; })()`) as Promise<string>;
  /** Presses a key until the keyboard is on the wanted part, at most `most` times. */
  const until = async (key: string, want: string, most: number) => {
    for (let i = 0; i < most && await on() !== want; i++) await page.keyboard.press(key);
    return await on() === want;
  };
  await open(record);
  for (const message of await layoutProblems(page)) findings.push({ page: record, where: '1920×1080, with the line of the keys', message });
  // Enter chooses a link of the page; the arrow up leads to the line, and from the line to the halls.
  await page.keyboard.press('Enter');
  if (!await until('ArrowUp', 'line', 4)) fail('the arrow up does not lead from the page to the line "where and when"');
  else {
    // The list opens under its button with Enter, the arrows move in it, and Back closes it.
    await page.keyboard.press('Enter');
    const opened = await page.waitForSelector('.ww details[open]', { state: 'attached', timeout: 5_000 }).then(() => true, () => false);
    if (!opened) fail('Enter on a button of the line "where and when" does not open its list');
    else {
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      const seen = await page.evaluate(`(() => { const el = document.activeElement, bar = document.querySelector('.room-keys'); if (!el || !el.closest('.ww-panel')) return 'the arrow down does not lead into the open list'; const r = el.getBoundingClientRect(), p = el.closest('.ww-panel').getBoundingClientRect(); return r.top >= Math.max(0, p.top) - 1 && r.bottom <= Math.min(bar ? bar.getBoundingClientRect().top : innerHeight, p.bottom) + 1 ? '' : 'the chosen link of the open list is not on the screen'; })()`) as string;
      if (seen) fail(seen);
      await page.keyboard.press('Escape');
      if (await page.locator('.ww details[open]').count() || await on() !== 'line') fail('Back does not close the open list and return to its button');
    }
  }
  if (!await until('ArrowUp', 'hall', 4)) fail('no hall is reached from a record page with Enter and the arrow up');
  else await press('Enter', /^\/(?:time|land|doors|people|collection|library|stories)\/$/, 'a hall from a record page');
  // The link "Search" stands in the first line of the header, above the halls.
  await open(record);
  await page.keyboard.press('Enter');
  await until('ArrowUp', 'hall', 6);
  await page.keyboard.press('ArrowUp');
  if (!(await until('ArrowRight', 'search', 4) || await until('ArrowLeft', 'search', 6))) return fail('the link "Search" is not reached from a record page with Enter and the arrows');
  await press('Enter', /^\/search\/$/, 'the search page from a record page');
  await page.waitForSelector('.room-keys', { timeout: 10_000 });
  // In the search box the keys type: left and right move in the text; down, and Escape or Back, leave the box.
  await page.keyboard.press('Enter');
  if (!await until('ArrowDown', 'box', 4)) return fail('the search box is not reached with Enter and the arrow down');
  await page.keyboard.type('rif');
  await page.keyboard.press('ArrowLeft');
  const typedIn = await page.evaluate("(() => { const el = document.activeElement; return el && el.matches('input') ? el.value + '|' + el.selectionStart : ''; })()") as string;
  if (typedIn !== 'rif|2') fail(`three letters and the arrow left in the search box give "${typedIn}", not the text "rif" with the caret after its second letter`);
  const answered = await page.waitForSelector('#results li, #results .find-note', { state: 'attached', timeout: 30_000 }).then(() => true, () => false);
  if (!answered) fail('the letters typed in the search box brought no answer in 30 s');
  await page.keyboard.press('ArrowDown');
  if (await on() === 'box') fail('the arrow down does not leave the search box');
  if (!await until('ArrowUp', 'box', 6)) return fail('the arrow up does not lead back into the search box');
  await page.keyboard.press('Escape');
  if (await on() === 'box' || at() !== '/search/') fail('Escape does not leave the search box, or leaves the page');
}

/**
 * The ring of the focus around a search field and around its button is whole: no neighbour covers a side of it. The two
 * touch, and the later one is painted over the ring of the earlier one unless the style sheet lifts the one with the
 * focus. No property of the page says what is painted, so the ring is read from a picture of the screen: nine points on
 * each side, in the middle of the line, must have the colour of the ring.
 */
const RING_PAGES = ['/', '/search/'];
async function lookAtRings(page: Page, url: string): Promise<void> {
  await page.goto(base + url, { waitUntil: 'load' });
  let seen = 0;
  for (const [w, hgt, room] of [[390, 844, false], [1440, 900, false], [1920, 1080, true]] as const) {
    await page.setViewportSize({ width: w, height: hgt });
    await page.evaluate(`document.documentElement.toggleAttribute('data-room', ${room})`);
    for (const scheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.waitForTimeout(150);
      for (const part of await page.locator('.find input:not([type=hidden]), .find button').all()) {
        if (!await part.isVisible()) continue;
        seen++;
        // After a key the browser shows the ring for a focus that a script sets, as it does for the key Tab.
        await page.keyboard.press('Shift');
        await part.focus();
        const ring = await page.evaluate(`(() => {
          const el = document.activeElement;
          el.scrollIntoView({ block: 'center', behavior: 'instant' });
          const s = getComputedStyle(el), r = el.getBoundingClientRect();
          return { name: '<' + el.localName + '> of "' + (el.form?.getAttribute('aria-label') ?? '') + '"', shown: el.matches(':focus-visible') && s.outlineStyle !== 'none',
            color: (s.outlineColor.match(/[\\d.]+/g) ?? []).slice(0, 3).map(Number), from: parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth) / 2, x: r.x, y: r.y, w: r.width, h: r.height };
        })()`) as { name: string; shown: boolean; color: number[]; from: number; x: number; y: number; w: number; h: number };
        const add = (message: string) => { findings.push({ page: url, where: `${w}×${hgt}${room ? ', Room mode' : ''}, ${scheme}, the focus`, message }); };
        if (!ring.shown) { add(`${ring.name} has the focus and shows no ring`); continue; }
        const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        // A side can lie between two pixels, so the pixels beside the middle of the line count too.
        const painted = (x: number, y: number) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => {
          const [px, py] = [Math.floor(x) + dx, Math.floor(y) + dy];
          return px >= 0 && py >= 0 && px < info.width && py < info.height && ring.color.every((v, i) => Math.abs(v - data[(py * info.width + px) * info.channels + i]!) <= 24);
        }));
        const along = Array.from({ length: 9 }, (_, i) => (i + 1) / 10);
        const { x, y, w: wide, h: high, from } = ring;
        const sides: [string, (at: number) => boolean][] = [
          ['upper', (at) => painted(x + wide * at, y - from)], ['right', (at) => painted(x + wide + from, y + high * at)],
          ['lower', (at) => painted(x + wide * at, y + high + from)], ['left', (at) => painted(x - from, y + high * at)],
        ];
        const covered = sides.filter(([, on]) => !along.every(on)).map(([side]) => side);
        if (covered.length) add(`the ring around ${ring.name} is not whole: something covers its ${covered.join(' and its ')} side`);
      }
    }
  }
  if (!seen) findings.push({ page: url, where: 'the focus', message: 'the page has no search field to look at' });
}

/**
 * The three states of the Connections, as a visitor meets them. The answers come from the real code of the graph Worker over
 * the stand-in database of the tests, which holds the most important records of data/; the words come from the strings of the
 * site. Each page is also looked at as every other page is (sizes, themes, axe). Returns the lines that name what was seen.
 */
const CONNECTIONS = '/connections/';
const GRAPH_NODES = 2000; // the stand-in grows slow with the number of relationships
async function lookAtConnections(): Promise<string[]> {
  const words = JSON.parse(readFileSync(join(ROOT, 'site', 'strings', 'en.json'), 'utf8')) as Record<string, string>;
  const say = (key: string, ...args: string[]): string => words[key]!.replace(/\{(\d)\}/g, (_, i) => args[Number(i)] ?? '');
  /** The part of a string before its first gap: "The graph holds ". */
  const start = (key: string): string => words[key]!.split('{')[0]!;
  type Service = (request: Request) => Promise<Response>;
  const full = await graphService(GRAPH_NODES), empty = await graphService(0);
  const away: Service = async () => new Response('{"error":"the graph service is away"}', { status: 503, headers: { 'content-type': 'application/json' } });
  const linked = new Map<string, number>();
  for (const { a, b } of full.want.rels) for (const id of [a, b]) linked.set(id, (linked.get(id) ?? 0) + 1);
  const cls = (id: string): string => id.split('/')[0]!;
  // The record with the most links, and one that the graph holds without a link. Both have a page in this build.
  const known = full.want.nodes.map((n) => n.id).filter((id) => existsSync(join(DIST, id, 'index.html')));
  const most = known.filter((id) => linked.has(id)).sort((a, b) => linked.get(b)! - linked.get(a)! || (a < b ? -1 : 1))[0];
  const lone = known.find((id) => !linked.has(id) && cls(id) !== 'door') ?? known.find((id) => !linked.has(id));
  const nobody = 'person/no-such-record';
  const at = (id: string): string => `${CONNECTIONS}?id=${id}`;
  // `offers`: what the visitor can start with is on the page. `groups`: the page lists links.
  type State = { state: string; url: string; service: Service; status: string; on: string[]; offers: boolean; groups: boolean };
  const states: State[] = [
    { state: 'an answer', url: CONNECTIONS, service: full.answer, status: '', on: [start('cx.graph')], offers: true, groups: false },
    ...(most ? [{ state: 'an answer', url: at(most), service: full.answer, status: '', on: [words['cx.links']!, start('cx.graph')], offers: false, groups: true }] : []),
    ...(lone ? [{ state: 'an empty answer', url: at(lone), service: full.answer, status: '', on: [words['cx.noLinks']!], offers: false, groups: false }] : []),
    { state: 'an empty answer', url: at(nobody), service: full.answer, status: say('cx.missing', nobody), on: [], offers: true, groups: false },
    { state: 'the service away', url: CONNECTIONS, service: away, status: words['cx.away']!, on: [], offers: true, groups: false },
    { state: 'the service away', url: at(most ?? nobody), service: away, status: words['cx.away']!, on: [], offers: true, groups: false },
    { state: 'the service away (its database is empty)', url: CONNECTIONS, service: empty.answer, status: words['cx.away']!, on: [], offers: true, groups: false },
  ];
  const seen: string[] = [];
  for (const need of ['an answer with links', 'a record without a link']) {
    if (need.startsWith('an') ? !most : !lone) findings.push({ page: CONNECTIONS, where: 'the states of the connections', message: `the graph of data/ holds no record for the state "${need}"` });
  }
  for (const s of states) {
    const context = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const from = findings.length;
    const add = (message: string): void => { findings.push({ page: s.url, where: 'words', message }); };
    // The first answers wait until the page before them is measured.
    let open = (): void => {};
    const measured = new Promise<void>((done) => { open = done; });
    await page.route('**/api/graph/**', async (route) => {
      await measured;
      const res = await s.service(new Request(route.request().url(), { headers: { accept: 'application/json' } }));
      await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() }).catch(() => {});
    });
    // The browser itself writes a line for each answer that is not 200; that line is no fault of the page.
    page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) add(`the console has an error: ${m.text().slice(0, 200)}`); });
    page.on('pageerror', (e) => add(`the script stopped with an error: ${e.message.slice(0, 200)}`));
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base + s.url, { waitUntil: 'load' });
      const height = 'document.documentElement.scrollHeight';
      const before = await page.evaluate(height) as number;
      open();
      await page.waitForSelector('#cx[data-ready]', { state: 'attached', timeout: 60_000 });
      await page.waitForFunction(`document.getElementById('cx-status')?.textContent === ${JSON.stringify(s.status)}`, undefined, { timeout: 15_000 })
        .catch(async () => add(`the line of the page says "${await page.locator('#cx-status').textContent()}" and not "${s.status}"`));
      for (const text of s.on) await page.getByText(text).first().waitFor({ state: 'visible', timeout: 15_000 }).catch(() => add(`the page does not say "${text}"`));
      const after = await page.evaluate(height) as number;
      if (after < before) add(`the page grew shorter when the answer came: ${before}px, then ${after}px`);
      // What stands under the view comes up again. The examples are among it when the museum holds a record of them.
      if (s.offers) {
        const under = page.locator('#cx ~ section, .cx-try a');
        if (!await under.count()) add('nothing to start with stands under the view');
        for (const part of await under.all()) if (!await part.isVisible()) { add('what the visitor can start with is not visible under the view'); break; }
      }
      const groups = await page.locator('.cx-groups .cx-items li').count();
      if ((groups > 0) !== s.groups) add(s.groups ? 'the page lists no link' : `the page lists ${groups} links, and there is none`);
      // Every link of the answer to a page of the museum.
      const links = await page.evaluate("[...new Set([...document.querySelectorAll('#cx a')].map((a) => new URL(a.getAttribute('href'), location.href).pathname))].filter((p) => p !== '/connections/')") as string[];
      if (s.groups && !links.length) add('no link leads to the page of a record');
      for (const path of links) if ((await context.request.get(base + path)).status() !== 200) add(`the link to ${path} finds no page`);
      await look(page, s.url, true);
    } catch (e) { add(`the check could not finish: ${String(e).split('\n')[0]}`); }
    for (const f of findings.slice(from)) f.where = `the connections, ${s.state}: ${f.where}`;
    seen.push(`the connections, ${s.state}: ${s.url}`);
    await context.close();
  }
  return seen;
}

// Several visitors at a time, each with a browser context of its own, take the next page from one list. A page that
// cannot be looked at (it does not load, the browser loses it) is a finding and does not end the check.
const VISITORS = Math.max(1, Number(option('--visitors') ?? 4));
try {
  for (const js of [true, false]) {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(VISITORS, pages.length) }, async () => {
      const context = await browser.newContext({ javaScriptEnabled: js, colorScheme: 'dark' });
      let page = await context.newPage();
      while (next < pages.length) {
        const url = pages[next++]!;
        try { await look(page, url, js); } catch (e) {
          findings.push({ page: url, where: js ? 'browser' : 'browser, no JavaScript', message: `the check could not finish: ${String(e).split('\n')[0]}` });
          await page.close().catch(() => {});
          page = await context.newPage();
        }
      }
      await context.close();
    }));
  }
  // The pages over a slow network. The two pages that send the visitor on are measured as pages of their own kind.
  if (engine === 'chromium') {
    const list = pages.filter((u) => !SENDS_ON[u] && !u.endsWith('/show/') && u !== '/404.html' && u !== '/410.html');
    let at = 0;
    pictureWait = 500;
    await Promise.all(Array.from({ length: Math.min(VISITORS, list.length) }, async () => {
      const context = await browser.newContext({ colorScheme: 'dark' });
      const page = await context.newPage();
      await page.addInitScript(WATCH);
      const wire = await context.newCDPSession(page);
      await wire.send('Network.enable');
      await wire.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1_250_000, uploadThroughput: 500_000 });
      while (at < list.length) {
        const url = list[at++]!;
        await lookAtMovement(page, url).catch((e) => { findings.push({ page: url, where: 'a slow network', message: `the check could not finish: ${String(e).split('\n')[0]}` }); });
      }
      await context.close();
    }));
    // The indexes of Arabic names, the atlas and the name plates, once more with a font of the device narrower, and wider, than the web font.
    const arabic = list.filter((u) => u.startsWith('/land/arabic/') || u.startsWith(ATLAS) || PLATES.includes(u));
    for (const scale of arabic.length ? DEVICE_SCALES : []) {
      const context = await browser.newContext({ colorScheme: 'dark' });
      const page = await context.newPage();
      await page.addInitScript(WATCH);
      await withDeviceFonts(page, scale);
      const state = `fonts of the device for Arabic and Tifinagh at ${scale}%, then the web fonts`;
      for (const url of arabic) await lookAtMovement(page, url, state).catch((e) => { findings.push({ page: url, where: state, message: `the check could not finish: ${String(e).split('\n')[0]}` }); });
      await context.close();
    }
  }
  pictureWait = 0;
  // Every show, and the way through the museum with a remote control.
  const shows = quick ? [] : (only ?? [...sitemapUrls(), ...trials.keys()]).filter((u) => /^(?:\/trial)?\/(?:story|door)\/[^/]+\/show\/$/.test(u));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(VISITORS, shows.length) }, async () => {
    const context = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const page = await context.newPage();
    while (next < shows.length) await lookAtShow(page, shows[next++]!);
    await context.close();
  }));
  for (const url of RING_PAGES.filter((u) => !only || only.includes(u))) {
    const context = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await lookAtRings(await context.newPage(), url).catch((e) => { findings.push({ page: url, where: 'the focus', message: `the check could not finish: ${String(e).split('\n')[0]}` }); });
    await context.close();
  }
  const htmlOf = (u: string) => trials.get(u) ?? (existsSync(join(DIST, u, 'index.html')) ? readFileSync(join(DIST, u, 'index.html'), 'utf8') : '');
  for (const url of pages.filter((u) => htmlOf(u).includes(' id="see"'))) {
    const context = await browser.newContext();
    await lookOnPaper(await context.newPage(), url).catch((e) => { findings.push({ page: url, where: 'A4 paper, #see', message: `the check could not finish: ${String(e).split('\n')[0]}` }); });
    await context.close();
  }
  if (!only || only.includes('/')) {
    const context = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await lookWithRemote(await context.newPage()).catch((e) => { findings.push({ page: '/', where: 'remote control', message: `the check could not finish: ${String(e).split('\n')[0]}` }); });
    await context.close();
  }
  if (only ? only.some((u) => u.startsWith(CONNECTIONS)) : !quick) {
    for (const line of await lookAtConnections().catch((e) => { findings.push({ page: CONNECTIONS, where: 'the states of the connections', message: `the check could not finish: ${String(e).split('\n')[0]}` }); return []; })) console.log(line);
  }
  if (!only || only.includes(ATLAS)) {
    const context = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await lookAtAtlas(await context.newPage()).catch((e) => { findings.push({ page: ATLAS, where: 'the states of the atlas', message: `the check could not finish: ${String(e).split('\n')[0]}` }); });
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
findings.sort((x, y) => pages.indexOf(x.page.split(' ')[0]) - pages.indexOf(y.page.split(' ')[0]));
// The same problem on many sizes is reported once, with the number of places.
const grouped = new Map<string, { n: number; first: Finding }>();
for (const f of findings) {
  const key = `${f.page}|${f.message.replace(/\d+px/g, 'px').replace(/\d+×\d+/g, '')}`;
  const g = grouped.get(key);
  if (g) g.n++; else grouped.set(key, { n: 1, first: f });
}
for (const { n, first } of grouped.values()) console.log(`FAIL  ${first.page}  [${first.where}${n > 1 ? ` and ${n - 1} more` : ''}]  ${first.message}`);
console.log(findings.length ? `\n${grouped.size} problems (${findings.length} findings).` : '\nNo problem found.');
process.exit(findings.length ? 1 : 0);
