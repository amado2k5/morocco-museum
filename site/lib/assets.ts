// The stylesheet, the scripts, the fonts and the static files. Their names are stable (decision D14).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { frameRatio } from './atlas-frame.ts';
import type { Out } from './out.ts';
import type { Store } from './store.ts';

/** The line of the head that asks early for the file of a typeface. `crossorigin` is needed even for our own files. */
const FONTS = JSON.parse(readFileSync(join(ROOT, 'site', 'fonts', 'text', 'fonts.json'), 'utf8')) as { family: string; weight: string; style: string; subset: string; file: string }[];
function preload(family: string, subset: string): string {
  const font = FONTS.find((f) => f.family === family && f.style === 'normal' && f.subset === subset && f.weight.startsWith('400'));
  if (!font) throw new Error(`site/fonts/text/fonts.json has no ${subset} file of ${family}`);
  return `<link rel="preload" href="/assets/fonts/text/${font.file}" as="font" type="font/woff2" crossorigin>`;
}
/**
 * The two typefaces that every page uses above the fold, asked for in the head: they arrive with the style sheet, so the
 * words stand in their final form from the first paint and do not jump.
 */
export const FIRST_FONTS = [preload('Source Sans 3', 'latin'), preload('Source Serif 4', 'latin')].join('\n');
const ARABIC_FONT = preload('Noto Naskh Arabic', 'arabic');
const TIFINAGH_FONT = preload('Noto Sans Tifinagh', 'tifinagh');
/**
 * The typefaces of the head of one page: the two Latin ones, and the Arabic or the Tifinagh one where the title block of the
 * page (the first <header> of its <main>) holds a word in that script. A page without such a word loads no file for it.
 */
export function firstFonts(body: string): string {
  const at = body.indexOf('<header');
  const head = at < 0 ? '' : body.slice(at, body.indexOf('</header>', at));
  return [FIRST_FONTS, /\slang="(?:ar|ary|fa|ota)"/.test(head) ? ARABIC_FONT : '', /\slang="(?:zgh|ber|shi|rif|tzm)"/.test(head) ? TIFINAGH_FONT : ''].filter(Boolean).join('\n');
}
/** The colour of the browser's own bar: the background of the page in each theme, read from the tokens (site/styles/tokens.css). */
export const THEME_COLOURS = (() => {
  const css = readFileSync(join(ROOT, 'site', 'styles', 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const bg = (block: RegExp): string => { const c = block.exec(css)?.[1]; if (!c) throw new Error('site/styles/tokens.css has no --bg for a theme'); return c; };
  return { light: bg(/:root \{[^}]*?--bg: (#[0-9a-f]{6});/), dark: bg(/data-theme="dark"\] \{[^}]*?--bg: (#[0-9a-f]{6});/) };
})();

const SITE = join(ROOT, 'site');
// The order of the style files in the one stylesheet.
const STYLE_ORDER = ['tokens.css', 'fonts.css', 'base.css', 'shell.css', 'parts.css', 'record.css', 'placemap.css',
  'turns.css', 'pages.css', 'calendar.css', 'room.css', 'print.css'];
// Style files that are served on their own, to the pages that need them.
const OWN_FILES = ['story.css', 'connections.css', 'av.css', 'time.css', 'atlas.css', 'perspectives.css'];
// Files of other makers that the atlas loads: Leaflet (BSD 2-Clause) and PMTiles (BSD 3-Clause), as their packages
// give them. The museum serves them itself, so the page asks no other host for anything.
const VENDOR: [string, string][] = [
  ['assets/vendor/leaflet.js', 'node_modules/leaflet/dist/leaflet.js'],
  ['assets/vendor/leaflet.css', 'node_modules/leaflet/dist/leaflet.css'],
  ['assets/vendor/pmtiles.js', 'node_modules/pmtiles/dist/pmtiles.js'],
];
// The licence of each script travels with it: <name>.LICENSE.txt beside <name>.js. The package of PMTiles has no licence
// file, so its text is in site/vendor/. The script of PMTiles holds a second program, fflate, whose licence stands below it.
const VENDOR_LICENCES: [string, string[]][] = [
  ['assets/vendor/leaflet.LICENSE.txt', ['node_modules/leaflet/LICENSE']],
  ['assets/vendor/pmtiles.LICENSE.txt', ['site/vendor/pmtiles.LICENSE.txt', 'node_modules/fflate/LICENSE']],
];

/** The scripts of other makers in a build that have no text of a licence beside them. */
export function unlicensed(files: Iterable<string>, read: (file: string) => string): string[] {
  const all = new Set(files);
  return [...all].filter((f) => /^assets\/vendor\/.*\.m?js$/.test(f)).filter((f) => {
    const beside = f.replace(/\.m?js$/, '.LICENSE.txt');
    return !all.has(beside) || !/Redistribution and use in source and binary forms|Permission is hereby granted/.test(read(beside));
  }).sort();
}
/** Removes comments and needless space from CSS. Strings are kept as they are. It renames and reorders nothing. */
export function squeezeCss(css: string): string {
  const strings: string[] = [];
  const held = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (m) => { strings.push(m); return `\u0000${strings.length - 1}\u0000`; });
  const small = held.replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/;\}/g, '}').replace(/\}/g, '}\n').trim();
  return small.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => strings[Number(i)]) + '\n';
}

function walk(dir: string, base = ''): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const f of readdirSync(dir).sort()) {
    if (f.startsWith('.')) continue;
    const full = join(dir, f);
    if (statSync(full).isDirectory()) out.push(...walk(full, `${base}${f}/`));
    else out.push(`${base}${f}`);
  }
  return out;
}

export function buildAssets(store: Store, out: Out): void {
  const dir = join(SITE, 'styles');
  const have = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.css')) : [];
  const unknown = have.filter((f) => !STYLE_ORDER.includes(f) && !OWN_FILES.includes(f));
  if (unknown.length) throw new Error(`Style files not in STYLE_ORDER or OWN_FILES of site/lib/assets.ts: ${unknown.join(', ')}`);
  // A tool that writes a style file names its fonts from the source folder (../fonts/); the site serves them
  // under /assets/fonts/.
  // The box of the atlas has the shape of the frame of the maps, which is computed. The site allows no style in a page.
  const served = (css: string) => css.replaceAll('url(../fonts/', 'url(/assets/fonts/').replaceAll('FRAME_RATIO', frameRatio().toFixed(5));
  for (const f of OWN_FILES) if (have.includes(f)) out.write(`assets/${f}`, squeezeCss(served(readFileSync(join(dir, f), 'utf8'))));
  let css = '';
  for (const f of STYLE_ORDER) if (have.includes(f)) css += readFileSync(join(dir, f), 'utf8') + '\n';
  // The colour of each land is the colour of its quarter: the schema says which.
  const slug = (id: string) => id.slice(id.indexOf('/') + 1);
  css += store.quarters.map((q) => `${store.lands.filter((l) => l.quarter === q.id).map((l) => `[data-l="${slug(l.id)}"]`).join(',')}{--land:var(--${q.token})}`).join('\n') + '\n';
  out.write('assets/site.css', squeezeCss(served(css)));
  for (const f of walk(join(SITE, 'scripts'))) {
    if (f.endsWith('.js')) out.write(`assets/${f}`, readFileSync(join(SITE, 'scripts', f)));
  }
  for (const [to, from] of VENDOR) {
    let body = readFileSync(join(ROOT, from));
    // The source maps are not served, so the lines that name them are taken out.
    if (to.endsWith('.js')) body = Buffer.from(body.toString('utf8').replace(/\n\/\/# sourceMappingURL=\S+\s*$/, '\n'));
    out.write(to, body);
  }
  for (const [to, from] of VENDOR_LICENCES) {
    out.write(to, from.map((f) => readFileSync(join(ROOT, f), 'utf8').trim()).join(`\n\n${'-'.repeat(78)}\n\nThis script also holds fflate, under this licence:\n\n`) + '\n');
  }
  for (const f of walk(join(SITE, 'fonts'))) {
    if (f.endsWith('.woff2')) out.write(`assets/fonts/${f}`, readFileSync(join(SITE, 'fonts', f)));
  }
  for (const f of walk(join(SITE, 'static'))) out.write(f, readFileSync(join(SITE, 'static', f)));
}
