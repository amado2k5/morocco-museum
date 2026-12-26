// The remote control of Room mode: four arrows, Enter and Back. The page is complete without this script; site.js
// loads it when Room mode is on.
//   Left and right   earlier and later, the pages of a list, or the show of a story. On the home page right starts the walk.
//   Up and down      read on. On the page of a land in a chapter, down at the foot goes to the next land and up at
//                    the head goes to the land before it.
//   Enter            chooses a link on the screen; then the arrows move from link to link, and Enter opens one.
//                    The header is a part of every page: arrow up leads from the page to the line "where and when",
//                    to the seven halls and to the link "Search".
//   In a search box  the keys type: left and right move in the text, Enter sends it. Up, down, Escape or Back leave the box.
//   Escape or Back   closes an open list of the lands or of the chapters, leaves the choice, and then goes up one level.
// A quiet line at the foot of the screen names what each key does on this page and at this moment.
// A test reads the rules of the keys with no page (tests/room.test.js), so nothing here needs a page before room() runs.
const page = typeof document === 'undefined' ? null : document;
const root = page?.documentElement;
const main = page?.getElementById('main');
const home = Boolean(page?.body.classList.contains('p-home'));
const calm = page ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const smooth = () => (calm?.matches ? 'auto' : 'smooth');
const ARROW = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
/** A box that the visitor types in. */
const FIELD = 'input:not([type="hidden"])';
/** What a visitor can choose, and what keeps every key for itself. */
const CHOICE = `a[href], button, summary, ${FIELD}`;
const OWN_KEYS = 'textarea, select, video, audio, model-viewer, .leaflet-container, [contenteditable="true"]';
/** The keys that leave a box. Every other key belongs to its text: the arrows left and right move in it, Enter sends it. */
const LEAVES = new Set(['ArrowUp', 'ArrowDown', 'Escape', 'GoBack', 'BrowserBack']);
/** True when a key that is pressed in a box is left to the box. */
export const typed = (key) => !LEAVES.has(key);

/** The links behind the four directions, the strongest first. */
const WAYS = {
  left: ['.compass a[data-go="e"]', 'main a[rel~="prev"]'],
  right: ['.compass a[data-go="l"]', 'main a[rel~="next"]', '.to-show a'],
  up: ['.compass a[data-go="u"]'],
  down: ['.compass a[data-go="d"]'],
};
const way = (dir) => {
  for (const s of WAYS[dir]) { const el = document.querySelector(s); if (el) return el; }
  // The home page names what comes next in its body.
  const { next, nextTitle } = document.body.dataset;
  return dir === 'right' && next ? Object.assign(document.createElement('a'), { href: next, title: nextTitle }) : null;
};
const words = (el) => {
  const dir = el.querySelector?.('.dir')?.textContent.trim();
  const to = (el.querySelector?.('.to')?.textContent ?? el.title ?? '').trim() || el.textContent.trim();
  return [dir && dir !== to ? dir : '', to];
};
const open = (el) => { location.href = el.href; };

const atTop = () => scrollY < 8;
const atFoot = () => scrollY + innerHeight >= root.scrollHeight - 8;
const box = (el) => el.getBoundingClientRect();
const chosen = () => { const el = document.activeElement; return el && el !== document.body && el !== main && el.matches(CHOICE) ? el : null; };
/** The open list of the lands or of the chapters. It lies over the page. */
const openList = () => document.querySelector('.ww details[open]');

const choices = () => {
  // What lies under an open list cannot be seen: the arrows then stay in the list, in its line and in the header.
  const over = openList();
  return [...document.querySelectorAll(CHOICE)].filter((el) => {
    if (el.closest('.skip, .room-keys, [aria-hidden="true"]') || (over && el.closest('main, .site-foot'))) return false;
    // The links of a list that is closed have no place on the screen, whatever size the browser reports for them.
    if (el.closest('details:not([open]) > :not(summary)')) return false;
    const r = box(el);
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
};

const choose = (el) => {
  el.focus({ preventScroll: true });
  // An open list scrolls by itself: its link comes into the part of the list that is seen.
  if (el.closest('.ww-panel')) el.scrollIntoView({ block: 'nearest' });
  const r = box(el);
  if (r.top < innerHeight * .12 || r.bottom > innerHeight * .82) el.scrollIntoView({ behavior: smooth(), block: 'center' });
  paint();
};

/**
 * The nearest box in one direction: its place in `boxes`, or -1. One beside the line of the arrow counts as farther
 * away than one on it. Left and right stay in their row: a box that shares the row comes before a box of the row
 * above or below it, however near that one is (the mark of the header stands above the first hall, and the arrow
 * right leads from it to the link "Search", not down to the halls). A box has left, right, top, bottom and height,
 * as the browser gives them.
 */
export function nearestOf(a, boxes, dir) {
  const across = dir === 'left' || dir === 'right';
  const pick = (sameRow) => {
    let best = -1;
    let least = Infinity;
    boxes.forEach((b, i) => {
      const gap = { left: a.left - b.right, right: b.left - a.right, up: a.top - b.bottom, down: b.top - a.bottom }[dir];
      const side = across ? Math.max(b.top - a.bottom, a.top - b.bottom, 0) : Math.max(b.left - a.right, a.left - b.right, 0);
      // Two lines of text touch: a small overlap is still "below".
      if (gap < -Math.min(a.height, b.height) / 2) return;
      // Left and right do not leave their row by more than one row.
      if (across && side > Math.max(a.height, b.height)) return;
      // Two boxes share a row when a quarter of the lower one, or more, stands beside the other.
      if (sameRow && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < Math.min(a.height, b.height) / 4) return;
      const far = Math.max(gap, 0) + side * 3;
      if (far < least) { least = far; best = i; }
    });
    return best;
  };
  const inRow = across ? pick(true) : -1;
  return inRow >= 0 ? inRow : pick(false);
}

/** The nearest choice in one direction. */
const nearest = (from, dir) => {
  const list = choices().filter((el) => el !== from);
  return list[nearestOf(box(from), list.map(box), dir)] ?? null;
};

const firstInView = () => {
  const seen = choices().filter((el) => { const r = box(el); return r.top >= 0 && r.bottom <= innerHeight * .92; });
  return seen.find((el) => main.contains(el)) ?? seen[0] ?? choices().find((el) => main.contains(el));
};

/** The first choice of the home page: the first of the eight doors, else the first of the ways in. */
const door = () => ['.rosette a[href]', '.home-ways a[href], .home-halls a[href]'].map((s) => [...document.querySelectorAll(s)]
  .filter((el) => box(el).width > 0).sort((a, b) => box(a).top - box(b).top)[0]).find(Boolean) ?? firstInView();

const read = (sign) => scrollBy({ top: sign * innerHeight * .7, behavior: smooth() });

let bar;
const key = (sign, say, to) => {
  const span = document.createElement('span');
  const k = document.createElement('kbd');
  k.textContent = sign;
  span.append(k, ` ${say}`);
  if (to) { const b = document.createElement('b'); b.textContent = to; span.append(say ? ': ' : ' ', b); }
  return span;
};
let said = '';
function paint() {
  if (!bar || !root.hasAttribute('data-room')) return;
  const line = [];
  const at = chosen();
  if (at?.matches(FIELD)) line.push(['← →', 'Move in the text'], ['Enter', at.form?.querySelector('button')?.textContent.trim() || 'Send'], ['↑ ↓', 'Leave the box']);
  else if (at) line.push(['← ↑ ↓ →', 'Move'], ['Enter', 'Open'], ['Back', openList() ? 'Close the list' : 'Read on']);
  else {
    const [left, right, up, down] = ['left', 'right', 'up', 'down'].map(way);
    if (left) line.push(['←', ...words(left)]);
    if (right) line.push(['→', ...words(right)]);
    if (home) line.push(['↓', 'Choose a door']);
    else if (atTop() && up) line.push(['↑', ...words(up)], ['↓', 'Read']);
    else if (atFoot() && down) line.push(['↓', ...words(down)], ['↑', 'Read']);
    else line.push([atTop() ? '↓' : '↑ ↓', 'Read']);
    line.push(['Enter', home ? 'Look around' : 'Choose a link']);
  }
  const now = JSON.stringify(line);
  if (now === said) return;
  said = now;
  bar.replaceChildren(...line.map((x) => key(...x)));
}

function press(ev) {
  if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.defaultPrevented) return;
  if (ev.target instanceof Element && ev.target.closest(OWN_KEYS)) return;
  const dir = ARROW[ev.key];
  const now = chosen();
  // In a box the visitor types: only the keys that leave it are taken from it.
  if (now?.matches(FIELD) && typed(ev.key)) return;
  if (ev.key === 'Enter') {
    if (now) return;
    const el = home && atTop() ? door() : firstInView();
    if (el) { ev.preventDefault(); choose(el); }
    return;
  }
  if (ev.key === 'Escape' || ev.key === 'GoBack' || ev.key === 'BrowserBack') {
    // Escape closes an open list in site.js, for every visitor. The Back key of a remote control does the same here.
    const list = openList();
    if (list) { ev.preventDefault(); list.open = false; list.querySelector('summary').focus({ preventScroll: true }); paint(); return; }
    if (now) { ev.preventDefault(); now.blur(); paint(); return; }
    const level = [...document.querySelectorAll('.crumbs a')].at(-1);
    if (ev.key === 'Escape' && level) { ev.preventDefault(); open(level); }
    return;
  }
  if (!dir) return;
  ev.preventDefault();
  if (now) {
    const to = nearest(now, dir);
    const r = to && box(to);
    // A long text between two links is read on the way, one part of the screen after the other.
    if (r && (dir === 'left' || dir === 'right' || (r.top < innerHeight * 1.3 && r.bottom > -innerHeight * .3))) choose(to);
    // The page does not move under an open list. A box is left when the page reads on: the keys then read again.
    else if ((dir === 'up' || dir === 'down') && !openList()) {
      if (now.matches(FIELD)) now.blur();
      read(dir === 'up' ? -1 : 1);
    }
    return;
  }
  if (home && dir === 'down') { choose(door()); return; }
  if ((dir === 'down' && !atFoot()) || (dir === 'up' && !atTop())) { read(dir === 'up' ? -1 : 1); return; }
  // A key that is held down reads to the end of the page and stops there.
  const el = ev.repeat ? null : way(dir);
  if (el) open(el);
}

let on = false;
/** Starts or stops the remote control. A show has keys of its own (show.js). */
export function room(want) {
  if (want === on || document.body.classList.contains('p-show')) return;
  on = want;
  if (!on) { bar?.remove(); removeEventListener('keydown', press); return; }
  bar ??= Object.assign(document.createElement('p'), { className: 'room-keys' });
  said = '';
  document.body.append(bar);
  addEventListener('keydown', press);
  let wait = 0;
  const later = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(paint); };
  for (const name of ['scroll', 'resize', 'focusin', 'focusout']) addEventListener(name, later, { passive: true });
  // A list of the line "where and when" opens and closes: the line of the keys says what Back does now.
  for (const d of document.querySelectorAll('.ww details')) d.addEventListener('toggle', later);
  paint();
}
