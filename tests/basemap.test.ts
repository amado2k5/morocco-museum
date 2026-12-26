// The land under the atlas: the tool that draws it, its colours, and the names of the archives. The tool itself runs
// on the build machine (tools/maps/README.md); here its numbers are compared with the ones of the site.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { hex, quarterTokens, ratio, readTokens } from '../tools/check/contrast.ts';
import { MAP_FRAME } from '../tools/ingest/lib/frame.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { load } from '../site/lib/store.ts';
import { t } from '../site/lib/strings.ts';
import { atlasBody, GROUND, TILES } from '../site/templates/atlas.ts';

const read = (...parts: string[]) => readFileSync(join(ROOT, ...parts), 'utf8');
const tool = read('tools', 'maps', 'build_basemap.py');
type Ramp = { shadow: string; flat: string; light: string; relief: number };
type Style = { theme: 'light' | 'dark'; background: string; water: string } & Record<'bare' | 'scrub' | 'crops' | 'forest' | 'built', Ramp>;
const styles = JSON.parse(read('tools', 'maps', 'styles.json')) as Record<'limewash' | 'night', Style>;
const tokens = readTokens(read('site', 'styles', 'tokens.css'));
const atlasCss = read('site', 'styles', 'atlas.css');

const light = (colour: string): number => {
  const [r, g, b] = hex(colour).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => ratio(light(a), light(b));
/** Every colour that the ground of one style can take, with the shading at its full strength. */
const groundOf = (s: Style): [string, string][] => GROUND.flatMap((k): [string, string][] => (k === 'water' ? [['water', s.water]] : [['shadow', s[k].shadow], ['flat', s[k].flat], ['light', s[k].light]].map(([n, c]) => [`${k}, ${n}`, c!])));

test('the tool draws the frame of the museum, and its ground is the ground of the legend', () => {
  const frame = /^WEST, EAST, SOUTH, NORTH = (-?[\d.]+), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)$/m.exec(tool);
  assert.ok(frame);
  assert.deepEqual(frame.slice(1).map(Number), [MAP_FRAME.west, MAP_FRAME.east, MAP_FRAME.south, MAP_FRAME.north]);
  const kinds = /^GROUND = \{(.*)\}$/m.exec(tool);
  assert.ok(kinds);
  assert.deepEqual([...kinds[1]!.matchAll(/"([a-z]+)": \(/g)].map((m) => m[1]), [...GROUND]);
});

test('the land cover has a source record, and its credit is the same line in the table, on the atlas and in the archives', () => {
  const source = load().byId.get('source/esa-worldcover')!;
  const { credit, terms } = source.x as { credit: string; terms: string };
  assert.deepEqual([source.lic, terms], ['cc-by', 'CC BY 4.0']);
  assert.equal(t('atlas.credit.cover'), `Land cover: ${credit}, CC BY 4.0.`);
  const written = tool.slice(tool.indexOf('ATTRIBUTION = ('), tool.indexOf('\n)', tool.indexOf('ATTRIBUTION = ('))).replace(/"\n\s*"/g, '');
  assert.ok(written.includes(`Land cover: ${credit}, CC BY 4.0.`));
  assert.ok(read('content', 'en', 'pages', 'licences.md').includes(`The credit of the source: ${credit}.`));
});

/** What a drawing tool reads or draws beside the heights and the land cover. An empty list is the rule of D68. */
function beyondTheGround(source: string): string[] {
  const folders = [...source.matchAll(/["']((?:datasets|places|requests)\/[^"']+)["']/g)].map((m) => m[1]!);
  const words = source.match(/shapefile|shapely|fiona|osmium|geojson|natural-?earth|admin|ImageDraw|ImageFont|urllib|requests|https?:/gi) ?? [];
  return [...folders.filter((f) => !['datasets/elevation/copernicus-dem-glo30', 'datasets/landcover/esa-worldcover-2021'].includes(f)), ...words];
}

test('the tool reads the heights and the land cover and nothing else: no boundary, no road, no name can be in the picture', () => {
  const folders = [...tool.matchAll(/^[A-Z]+ = "(datasets\/[^"]+)"$/gm)].map((m) => m[1]);
  assert.deepEqual(folders, ['datasets/elevation/copernicus-dem-glo30', 'datasets/landcover/esa-worldcover-2021']);
  assert.deepEqual(beyondTheGround(tool), []);
  // The faulty cases: the same tool with a file of boundaries, a third folder, a drawn line, a name and a download.
  for (const [what, line] of Object.entries({
    'a file of boundaries': 'BORDERS = "datasets/boundaries/adm1.gpkg"', 'the borders of Natural Earth': 'read("places/natural-earth-git/10m_cultural")', 'a GeoJSON file': 'json.load(open("line.geojson"))',
    'a drawn line': 'from PIL import ImageDraw', 'a written name': 'from PIL import ImageFont', 'a download': 'urlopen("https://example.org/tiles")',
  })) assert.notDeepEqual(beyondTheGround(`${tool}\n${line}\n`), [], what);
});

test('the names on the map are readable on every ground, in both themes, and a point stands out from it', () => {
  for (const s of [styles.limewash, styles.night]) {
    assert.equal(s.background, tokens.bg![s.theme], 'the archive names the colour of the page');
    for (const [what, colour] of groundOf(s)) {
      const r = contrast(tokens.text![s.theme], colour);
      assert.ok(r >= 4.5, `${s.theme}: a name on ${what} is ${r.toFixed(2)}:1; it needs 4.5:1`);
      for (const q of quarterTokens()) {
        const p = contrast(tokens[q]![s.theme], colour);
        assert.ok(p >= 3, `${s.theme}: --${q} on ${what} is ${p.toFixed(2)}:1; it needs 3:1`);
      }
    }
    for (const q of quarterTokens()) assert.ok(contrast(tokens[q]![s.theme], tokens['bg-raised']![s.theme]) >= 3, `${s.theme}: --${q} against its ring`);
  }
});

test('a river stands out from every flat ground', () => {
  const [day, night] = [...atlasCss.matchAll(/--g-river: (#[0-9a-f]{6});/g)].map((m) => m[1]!);
  for (const [river, s] of [[day!, styles.limewash], [night!, styles.night]] as const) {
    for (const [what, colour] of groundOf(s).filter(([w]) => !/shadow|light/.test(w))) assert.ok(contrast(river, colour) >= 3, `${s.theme}: a river on ${what} is ${contrast(river, colour).toFixed(2)}:1; it needs 3:1`);
  }
});

test('the legend shows the colours of the drawing', () => {
  for (const [selector, s] of [['.atlas {', styles.limewash], ['.atlas[data-style="dark"] {', styles.night]] as const) {
    const i = atlasCss.indexOf(`\n${selector}`);
    assert.ok(i >= 0, selector);
    const rule = atlasCss.slice(i, atlasCss.indexOf('}', i));
    for (const k of GROUND) assert.match(rule, new RegExp(`--g-${k}: ${k === 'water' ? s.water : s[k].flat};`), `${selector} ${k}`);
  }
});

test('an archive has the name of its style and an edition, and the page asks for one edition', () => {
  const edition = (name: string, style: string) => new RegExp(`^/tiles/${style}-([a-z0-9-]+)\\.pmtiles$`).exec(name)?.[1];
  assert.ok(edition(TILES.light, 'limewash'));
  assert.equal(edition(TILES.light, 'limewash'), edition(TILES.dark, 'night'));
});

const LICENCE = JSON.parse(read('tests', 'fixtures', 'copernicus-dem-licence.json')) as { page: number; '6b': string; '6c': string };

test('the credit and the notice of the heights are the words of their licence, wherever they stand', () => {
  const [credit, notice] = [LICENCE['6b'], LICENCE['6c']];
  assert.ok(credit.startsWith('produced using Copernicus WorldDEM-30 ©') && notice.startsWith('The organisations in charge'));
  const cls = (JSON.parse(read('schema', 'licences.json')) as { classes: Record<string, { label: string; credit?: string; liability?: string; passes_on?: boolean }> }).classes['copernicus-dem']!;
  assert.deepEqual([cls.credit, cls.liability, cls.passes_on], [credit, notice, true]);
  // The tool writes both into the archives.
  assert.ok(tool.includes(`RELIEF_CREDIT = "${credit}"\n`) && tool.includes(`RELIEF_LIABILITY = "${notice}"\n`));
  assert.match(tool, /f"Relief: \{RELIEF_CREDIT\}\. "/);
  assert.match(tool, /"attribution": ATTRIBUTION, "legal_notice": f"\{RELIEF_LIABILITY\}\."/);
  const page = read('content', 'en', 'pages', 'licences.md');
  assert.ok(page.includes(`: ${credit}.\n`) && page.includes(`: ${notice}.\n`));
  for (const file of [['site', 'static', 'map-land.svg'], ['tools', 'maps', 'build_locator.py']]) assert.ok(read(...file).includes(`Heights: ${credit} (see`), file.join('/'));
});

test('no Creative Commons licence stands beside the heights: not on the atlas, not in the tables, not on the page of the licences', () => {
  const store = load();
  const source = store.byId.get('source/copernicus-dem')!;
  assert.equal(source.lic, 'copernicus-dem');
  assert.doesNotMatch(JSON.stringify([source, store.schema.licences['copernicus-dem']!.label]), /CC BY/);
  const credits = [...atlasBody(store, 1, []).s.matchAll(/<p class="atlas-credit">(.*?)<\/p>/g)].map((m) => m[1]!);
  assert.deepEqual(credits.filter((c) => c.includes('WorldDEM')), [`Relief: ${LICENCE['6b']}.`]);
  assert.equal(credits.filter((c) => c.includes('CC BY')).length, 1);
  for (const line of read('content', 'en', 'pages', 'licences.md').split('\n').filter((l) => /WorldDEM|Copernicus DEM/.test(l))) assert.doesNotMatch(line, /CC BY/);
});

test('no edge of the drawing lies in the frame but the one in the north, and there the tiles become clear', () => {
  const drawn = /^DRAWN = (\{.*\})$/m.exec(tool);
  assert.ok(drawn);
  const d = JSON.parse(drawn[1]!) as Record<'west' | 'south' | 'east' | 'north', number>;
  assert.ok(d.west < MAP_FRAME.west && d.south < MAP_FRAME.south && d.east > MAP_FRAME.east);
  assert.equal(d.north, 36);
  assert.match(tool, /np\.concatenate\(\[out, seen\], axis=2\)/);
  assert.match(read('site', 'scripts', 'atlas.js'), /createPane\('ground'\)\.style\.zIndex = 150/, 'the plain land goes on under the clear part');
});

test('the edges of the tiles add up, so that no straight line stands on the ground between two whole zooms', () => {
  assert.match(atlasCss, /\.atlas-map canvas\.leaflet-tile \{ mix-blend-mode: plus-lighter; \}/);
});
