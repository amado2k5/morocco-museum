// What read wrong on the pages before decision D74, and the head of every page, which is final.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { firstFonts, THEME_COLOURS } from '../site/lib/assets.ts';
import { h } from '../site/lib/html.ts';
import { load, type R } from '../site/lib/store.ts';
import { recordPage } from '../site/templates/record.ts';
import { page } from '../site/templates/shell.ts';
import { machinePath } from '../tools/check/built.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const store = load();
const place = store.byId.get('place/fez')!;

test('the column "Used by" of the names stands only where a source says who used a form', () => {
  const table = (r: R) => /<section class="names"[\s\S]*?<\/section>/.exec(recordPage(store, r).html)![0];
  assert.doesNotMatch(table(place), /Used by/);
  const heads = (s: string) => s.match(/<th /g)!.length, cells = (s: string) => /<tbody><tr>([\s\S]*?)<\/tr>/.exec(s)![1]!.match(/<td>/g)!.length;
  assert.equal(heads(table(place)), cells(table(place)));
  const said = table({ ...place, names: place.names!.map((n, i) => (i ? n : { ...n, by: 'the geographers' })) });
  assert.match(said, /Used by[\s\S]*<td>the geographers<\/td>/);
  assert.equal(heads(said), cells(said));
});

test('a path of the machine or of the harvest is found, and an address of the web is none', () => {
  const V = '/Vol' + 'umes/Disk/a.json';
  assert.equal(machinePath(`from ${V} it`), V);
  assert.ok(machinePath('(/private/tmp/x)'));
  assert.ok(machinePath('"/Users/someone/x"'));
  assert.ok(machinePath('The list (scripts/' + 'countries/a.json) names'));
  assert.equal(machinePath('<a href="https://example.org/Users/12">x</a> https://example.org/private/a'), undefined);
  assert.equal(machinePath('Users of the private library read volumes.'), undefined);
});

test('no word of the interface speaks of a stone vessel', () => {
  assert.doesNotMatch(readFileSync(join(ROOT, 'site/strings/en.json'), 'utf8'), /\bvessels?\b/i);
});

test('the head: the faces of a script are asked for only where the title block shows that script', () => {
  const files = (s: string) => [...s.matchAll(/text\/([a-z0-9-]+?)-(?:var|regular)-/g)].map((m) => m[1]);
  const LATIN = ['source-sans-3', 'source-serif-4'];
  assert.deepEqual(files(firstFonts('<header><h1>Fez</h1></header><p lang="ar">x</p>')), LATIN, 'a word below the title block asks for nothing');
  assert.deepEqual(files(firstFonts('<header><bdi lang="ar">x</bdi></header>')), [...LATIN, 'noto-naskh-arabic']);
  assert.deepEqual(files(firstFonts('<header><bdi lang="zgh">x</bdi></header>')), [...LATIN, 'noto-sans-tifinagh']);
  assert.deepEqual(files(firstFonts('<header><span lang="ar-Latn">x</span></header>')), LATIN, 'a Latin form needs no Arabic face');
});

test('the head: its lines, each once, in their order', () => {
  const html = page(store, { url: '/x/', title: 'X' }, h`<header><h1>X</h1></header>`);
  const head = html.slice(0, html.indexOf('</head>'));
  const order = ['<meta charset', 'name="viewport"', '<title>', 'name="description"', 'rel="canonical"', 'name="color-scheme"', 'media="(prefers-color-scheme: light)"',
    'media="(prefers-color-scheme: dark)"', 'as="font"', 'href="/assets/site.css"', 'src="/assets/theme.js"', 'rel="icon"', 'rel="apple-touch-icon"', 'rel="search"', 'rel="sitemap"', 'property="og:site_name"',
    'property="og:type"', 'property="og:title"', 'property="og:description"', 'property="og:url"', 'property="og:image"', 'property="og:image:width" content="1200"', 'property="og:image:height" content="630"', 'property="og:image:alt"', 'name="twitter:card"'];
  const at = order.map((x) => head.indexOf(x));
  assert.ok(at.every((x) => x >= 0), order.filter((_, i) => at[i]! < 0).join());
  assert.deepEqual(at, at.slice().sort((a, b) => a - b));
  for (const x of order) if (x !== 'as="font"') assert.equal(head.split(x).length, 2, `${x} stands once`);
  assert.match(head, new RegExp(`light\\)" content="${THEME_COLOURS.light}"`));
  assert.notEqual(THEME_COLOURS.light, THEME_COLOURS.dark);
});
