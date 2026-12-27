// The name plates give each script a line of its own (decision D46). A row that wraps has a number of lines that
// depends on the font, and the page moves when the web font arrives. The measure itself, with a real page, is the
// layout-shift limit of tools/check/browser.ts; this test holds the rule in the style sheets.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { lengthClass, LONGEST_LINE, LONGEST_NAME, longestPlates, plateNames, signs } from '../site/lib/plate.ts';
import { load } from '../site/lib/store.ts';
import { recordPage } from '../site/templates/record.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

/** The declarations of the first rule whose selector is exactly `selector`, comments taken out. */
function rule(file: string, selector: string): string {
  const css = readFileSync(join(ROOT, 'site/styles', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].trim() === selector) return m[2];
  throw new Error(`${file} has no rule for ${selector}`);
}

for (const [file, selector] of [['pages.css', '.home-scripts'], ['record.css', '.plate']] as const) {
  test(`${selector}: each form of the name has its own line, at every width`, () => {
    const body = rule(file, selector);
    assert.match(body, /display:\s*grid/, 'one form to a row of the grid');
    assert.doesNotMatch(body, /flex|grid-template-columns|grid-auto-flow:\s*column/, 'no row that could wrap or share a line');
  });
}

test('no later rule puts the forms of a name plate back in one row', () => {
  for (const file of readdirSync(join(ROOT, 'site/styles')).filter((f) => f.endsWith('.css')).sort()) {
    const css = readFileSync(join(ROOT, 'site/styles', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selectors = m[1].split(',').map((x) => x.trim());
      if (!selectors.some((x) => /(^|\s)(\.home-scripts|\.plate)$/.test(x))) continue;
      assert.doesNotMatch(m[2], /display:\s*(inline-)?flex|grid-template-columns|grid-auto-flow:\s*column/, `${file}: ${m[1].trim()}`);
    }
  }
});

test('the keys of the letters stand in columns of the page, not in a row that wraps with the font', () => {
  for (const selector of ['.az ul', '.az-words ul']) assert.match(rule('parts.css', selector), /grid-template-columns:\s*repeat\(auto-fill/, selector);
  assert.match(rule('parts.css', '.az ul'), /display:\s*grid/);
});

test('on a phone each name of a plate has a line of its own, and a long name keeps two (decision D74)', () => {
  const css = readFileSync(join(ROOT, 'site/styles/record.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const phone = /@media \(max-width: 599\.98px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css)?.[1] ?? '';
  assert.match(phone, /\.plate-name, \.plate-latin \{ display: block; \}/);
  assert.match(phone, /\.plate-name\.long \{[^}]*min-block-size: calc\(2lh/);
  assert.equal(signs('\u0641\u064e\u0627\u0633'), 3, 'a vowel sign takes no room');
  const store = load();
  let long = 0;
  for (const url of longestPlates(store)) {
    const r = [...store.byId.values()].find((x) => x.url === url)!;
    const { ar, tf } = plateNames(r);
    // A place of the ancient world can have a long name and none in Arabic or Tifinagh: it has no plate.
    const plate = /<p class="plate">.*?<\/p>/s.exec(recordPage(store, r).html)?.[0] ?? '';
    const names = [...plate.matchAll(/<span class="plate-name plate-(ar|tf)( long| title lines-\d)?">/g)].map((m) => [m[1], Boolean(m[2])]);
    assert.deepEqual(names, [...(ar ? [['ar', signs(ar.t) > LONGEST_LINE.ar]] : []), ...(tf ? [['tf', signs(tf.t) > LONGEST_LINE.tf]] : [])], 'Arabic first, then Tifinagh, each with its class');
    long += names.filter(([, l]) => l).length;
  }
  assert.ok(long >= 2, 'the longest names are long');
});

test('the browser check measures the plates of the sources too, and a title keeps the lines that it needs', () => {
  const store = load();
  const css = readFileSync(join(ROOT, 'site/styles/record.css'), 'utf8');
  const measured = longestPlates(store);
  const titles = store.byClass.get('source')!.filter((r) => !r.below).map((r) => ({ r, t: plateNames(r).ar?.t ?? '' })).filter((x) => signs(x.t) > LONGEST_NAME).sort((a, b) => signs(b.t) - signs(a.t));
  assert.ok(titles.length > 100);
  assert.equal(measured.filter((u) => u.startsWith('/source/')).length, new Set(titles.map((x) => lengthClass('ar', x.t))).size, 'the longest title for each number of lines');
  assert.ok(measured.includes(titles[0]!.r.url));
  for (const { r, t } of titles) {
    const lines = Number(/^title lines-(\d)$/.exec(lengthClass('ar', t))![1]);
    assert.ok(lines * 34 >= signs(t), `${r.id}: ${lines} lines for ${signs(t)} signs`);
    assert.ok(css.includes(`.lines-${lines} { --lines: ${lines}; }`), r.id);
  }
  // The title has the size of the body text at every width: the same token, and no later rule that changes it.
  const size = (text: string) => /font(?:-size)?:[^;]*?(var\(--t-0\))/.exec(text)?.[1];
  assert.equal(size(rule('record.css', '.plate-ar.title')), 'var(--t-0)');
  assert.equal(size(rule('base.css', 'body')), 'var(--t-0)');
  assert.equal([...css.matchAll(/\.plate-ar\.title[^{]*\{[^}]*font/g)].length, 1);
  assert.match(css, /\.plate:has\(\.title\) \{ width: auto; justify-items: stretch; \}/, 'the edge where the title begins does not move');
  assert.match(css, /\.plate-ar\.title \{[^}]*min-block-size: calc\(var\(--lines\)/);
});
