// The browser check looks at the pages of the kinds that the museum has no record for yet; this holds that they are made, and
// that a place in Western Sahara keeps its standing note where "What to see" is printed alone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { SAHARA, trialPages } from '../tools/check/trial-pages.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const store = load();
const pages = trialPages(store);

test('the browser check has a road, a net of roads, a walk, its show, the show of a door and a place in Western Sahara', () => {
  assert.deepEqual([...pages.keys()].sort(), ['/trial/door/medina/show/', `/trial/${SAHARA}/`, '/trial/route/trial-net/', '/trial/route/trial-road/', '/trial/story/trial-walk/', '/trial/story/trial-walk/show/']);
  assert.match(pages.get('/trial/route/trial-road/')!, /<ol class="road-stops"><li><a [^>]*>Fez<\/a><sup class="cite">/);
  assert.match(pages.get('/trial/story/trial-walk/')!, /<div class="ask">[\s\S]*?see first\?<sup class="cite">/);
  const check = readFileSync(join(ROOT, 'tools/check/browser.ts'), 'utf8');
  assert.match(check, /pages\.push\(\.\.\.trials\.keys\(\)\)/);
});

test('"What to see" printed alone keeps the note of a place in Western Sahara', () => {
  const html = pages.get(`/trial/${SAHARA}/`)!;
  assert.ok(store.byId.get(SAHARA)!.flags!.includes('western-sahara'));
  assert.match(html, /<aside class="notice territory"[\s\S]*<section class="see" id="see"/);
  const print = readFileSync(join(ROOT, 'site/styles/print.css'), 'utf8');
  const hidden = /body:has\(#see:target\) :is\(([^{]*)\) \{ display: none/.exec(print)![1]!;
  for (const kept of ['#see', '#see *', '.territory', '.territory *', ':has(#see)', ':has(.territory)']) assert.ok(hidden.split(/main \*:not\(/)[1]!.split(', ').some((x) => x.replace(/\)+$/, '') === kept.replace(/\)$/, '')), kept);
});

test('a citation number in a list or a table has the padding of a target of 24 pixels, and stays inline', () => {
  const css = readFileSync(join(ROOT, 'site/styles/base.css'), 'utf8');
  const [, y, right, , left] = /:is\(li, dt, dd, td, th\) > sup\.cite a \{ padding: (\d+)px (\d+)px (\d+)px (\d+)px;[^}]*\}/.exec(css)!.map(Number);
  assert.ok(y! * 2 >= 12 && right! + left! >= 18, 'a digit is about 6 by 12 pixels');
  assert.doesNotMatch(css, /sup\.cite a \{[^}]*display/);
});
