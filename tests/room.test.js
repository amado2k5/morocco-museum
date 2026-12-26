// The rules of the remote control of Room mode that need no page (site/scripts/room.js): which keys a search box
// keeps, and which choice an arrow leads to. The walk itself, with a real page, is in tools/check/browser.ts.
// A plain script, because it reads a script of the site.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearestOf, typed } from '../site/scripts/room.js';

/** The choices of a record page in Room mode on a television of 1920 by 1080, as a browser measured them. */
const PAGE = [
  ['mark', 96, 43, 300, 114], ['Search', 1271, 43, 1380, 114], ['theme', 1399, 43, 1650, 114], ['Room mode', 1663, 43, 1824, 114],
  ['Time', 77, 114, 178, 183], ['Land', 178, 114, 279, 183], ['Doors', 279, 114, 390, 183], ['People', 390, 114, 515, 183],
  ['Collection', 515, 114, 680, 183], ['Library', 680, 114, 809, 183], ['Stories', 809, 114, 933, 183],
  ['Where', 96, 184, 348, 255], ['When', 373, 184, 579, 255],
  ['Home', 96, 294, 155, 342], ['crumb 2', 189, 294, 259, 342], ['crumb 3', 293, 294, 371, 342],
].map(([name, left, top, right, bottom]) => ({ name, left, top, right, bottom, height: bottom - top }));
const HALLS = ['Time', 'Land', 'Doors', 'People', 'Collection', 'Library', 'Stories'];

/** The names of the choices that a row of keys leads through, from one choice. */
function walk(from, keys) {
  let at = PAGE.find((b) => b.name === from);
  const seen = [];
  for (const key of keys) {
    const rest = PAGE.filter((b) => b !== at);
    const to = rest[nearestOf(at, rest, key)];
    if (to) at = to;
    seen.push(at.name);
  }
  return seen;
}

test('in a search box the keys type; only up, down, Escape and Back leave it', () => {
  // The arrows left and right move in the text, Enter sends it, and every letter is a letter.
  for (const key of ['ArrowLeft', 'ArrowRight', 'Enter', 'Backspace', 'Home', 'End', ' ', 'a', 'ف', 'ⴼ']) assert.equal(typed(key), true, key);
  for (const key of ['ArrowUp', 'ArrowDown', 'Escape', 'GoBack', 'BrowserBack']) assert.equal(typed(key), false, key);
});

test('from a record page the arrow up leads to the line, to a hall and to the first line of the header', () => {
  assert.deepEqual(walk('Home', ['up', 'up', 'up']), ['Where', 'Time', 'mark']);
  // Every hall is reached along its row, in both directions.
  assert.deepEqual(walk('Time', Array(6).fill('right')), HALLS.slice(1));
  assert.deepEqual(walk('Stories', Array(6).fill('left')), HALLS.slice(0, 6).reverse());
  assert.deepEqual(walk('Home', ['up', 'up', ...Array(6).fill('right')]).slice(1), HALLS);
});

test('the arrow right leads from the mark to the link "Search", not down to the halls', () => {
  // The first hall to the right of the mark touches it from below and is much nearer than the link: the row decides.
  assert.deepEqual(walk('mark', ['right']), ['Search']);
  assert.deepEqual(walk('Home', ['up', 'up', 'up', 'right']), ['Where', 'Time', 'mark', 'Search']);
  // From the right end of the header the same link is one or two steps to the left.
  assert.deepEqual(walk('Room mode', ['left', 'left']), ['theme', 'Search']);
  assert.deepEqual(walk('Search', ['left']), ['mark']);
  // And down again: from the link to the halls, to the line and into the page.
  assert.deepEqual(walk('Search', ['down', 'down', 'down']), ['Stories', 'When', 'crumb 3']);
});

test('a row that ends lets the arrow go on to the row beside it, and an arrow with nothing ahead stays', () => {
  // No choice stands to the right of the last hall in its row: the arrow goes up to the first line, as before.
  assert.deepEqual(walk('Stories', ['right']), ['Search']);
  assert.equal(nearestOf(PAGE[0], PAGE.slice(1), 'left'), -1);
  assert.equal(nearestOf(PAGE[0], PAGE.slice(1), 'up'), -1);
  assert.equal(nearestOf(PAGE[0], [], 'down'), -1);
});
