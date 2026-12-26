// The name plates give each script a line of its own (decision D46). A row that wraps has a number of lines that
// depends on the font, and the page moves when the web font arrives. The measure itself, with a real page, is the
// layout-shift limit of tools/check/browser.ts; this test holds the rule in the style sheets.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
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
