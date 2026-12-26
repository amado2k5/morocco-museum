// Adds to a page that is already complete: the theme switch, the Room switch, the remote control of Room mode,
// the line "where and when" that closes again, and the current hall brought into view on a narrow screen.
const root = document.documentElement;
const store = (name) => { try { return window[name]; } catch { return null; } };
const local = store('localStorage');
const session = store('sessionStorage');

const switches = document.querySelector('.switches');
if (switches) {
  const themeBtn = switches.querySelector('[data-switch="theme"]');
  const roomBtn = switches.querySelector('[data-switch="room"]');
  const dark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  const paint = () => {
    // The button names the theme that a press will give.
    const name = dark() ? themeBtn.dataset.light : themeBtn.dataset.dark;
    themeBtn.querySelector('.sw-t').textContent = name;
    themeBtn.title = name;
    roomBtn.setAttribute('aria-pressed', String(root.hasAttribute('data-room')));
  };
  themeBtn.addEventListener('click', () => {
    const next = dark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { local?.setItem('theme', next); } catch { /* not stored */ }
    paint();
  });
  roomBtn.addEventListener('click', () => {
    const on = !root.hasAttribute('data-room');
    root.toggleAttribute('data-room', on);
    try {
      if (on) local?.setItem('room', '1'); else { local?.removeItem('room'); session?.removeItem('room'); }
    } catch { /* not stored */ }
    paint();
    room();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  paint();
  switches.hidden = false;
}

// The search forms of every page. Their fields have no name, so a form alone sends no words: the words go behind the "#" of the
// address of the search page, which a browser sends to no server. The search page answers its own form itself.
addEventListener('submit', (ev) => {
  const form = ev.target;
  if (ev.defaultPrevented || !form.matches('form.find')) return;
  const q = form.querySelector('input').value.trim();
  if (!q) return;
  ev.preventDefault();
  location.href = `/search/#${new URLSearchParams({ q, ...(form.dataset.in ? { in: form.dataset.in } : {}) })}`;
});

// A picture of human remains is not fetched before the visitor opens its notice. The page holds a link to the
// picture; when the notice opens, the picture takes the place of the link. Without this script the link stays.
for (const veil of document.querySelectorAll('.veil details')) {
  veil.addEventListener('toggle', () => {
    const link = veil.querySelector('.veil-open a');
    if (!veil.open || !link) return;
    const img = new Image(Number(link.dataset.w) || undefined, Number(link.dataset.h) || undefined);
    img.alt = link.dataset.alt ?? '';
    img.decoding = 'async';
    img.src = link.href;
    link.parentElement.replaceWith(img);
  });
}

// The line "How to cite" says which state of the museum was read. The day is in one small file, not in the pages:
// a day in the HTML would change every page with every build.
const cite = document.querySelector('.cite-line cite');
if (cite) {
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((x) => x.isIntersecting)) return;
    watch.disconnect();
    fetch('/about/cite/edition.json').then((r) => r.json()).then(({ words }) => { cite.after(`, state of ${words}`); }).catch(() => { /* the line stands without the day */ });
  }, { rootMargin: '600px' }).observe(cite);
}

// The line "where and when" holds two lists that open one at a time (the browser sees to that). Escape and a press
// outside the line close the open one, and the keyboard goes back to the word that opened it.
const ww = document.querySelector('.ww');
if (ww) {
  const openOne = () => ww.querySelector('details[open]');
  addEventListener('keydown', (ev) => {
    const d = ev.key === 'Escape' ? openOne() : null;
    if (!d) return;
    d.open = false;
    if (d.contains(document.activeElement)) d.querySelector('summary').focus();
    ev.stopImmediatePropagation();
  });
  addEventListener('pointerdown', (ev) => { const d = openOne(); if (d && !ww.contains(ev.target)) d.open = false; });
  // The current chapter is in view when the list of the chapters opens.
  for (const d of ww.querySelectorAll('details')) d.addEventListener('toggle', () => { if (d.open) d.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); });
}

// On a narrow screen the halls scroll sideways: bring the current one into view.
for (const now of document.querySelectorAll('.halls [aria-current]')) {
  const strip = now.closest('ol, ul');
  if (strip && strip.scrollWidth > strip.clientWidth) {
    const a = now.getBoundingClientRect(), b = strip.getBoundingClientRect();
    strip.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
  }
}

// Room mode is read from a sofa: the arrow keys and Enter of a remote control lead through the museum.
const room = () => import('/assets/room.js').then((m) => m.room(root.hasAttribute('data-room')));
if (root.hasAttribute('data-room')) room();
