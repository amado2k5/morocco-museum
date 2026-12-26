// The atlas: Leaflet over the museum's own drawing of the land (PMTiles) and the points of the place and monument
// records. The page is complete without this script: it is then the list of the lands and the regions, each with a
// small still map. Every file comes from this site. Design: docs/engineering/07-maps.md, section 3.
import { CLOSE, landRings, pointStore, say } from './atlas-points.js';
import { basemapLayer } from './basemap-layer.js';

const box = document.getElementById('atlas');
if (box) { openKey(); start().catch(() => { box.dataset.off = ''; }); }

const NEAREST = 13; // the nearest zoom of the map
const MOST = 1200; // the most points drawn at once

/** The legend stands open beside the map, and closed under it (atlas.css has the same width). */
function openKey() {
  const wide = matchMedia('(min-width: 900px)');
  const set = () => { box.querySelector('.atlas-key').open = wide.matches; };
  set();
  wide.addEventListener('change', set);
  box.dataset.set = '';
}

function loadScript(src) {
  return new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = done;
    s.onerror = fail;
    document.head.append(s);
  });
}
const getJson = async (url) => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer.json();
};
const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
};

async function start() {
  const S = JSON.parse(box.dataset.strings);
  await Promise.all([loadScript('/assets/vendor/leaflet.js'), loadScript('/assets/vendor/pmtiles.js')]);
  const L = window.L;
  const root = document.documentElement;
  const store = pointStore(getJson, box.dataset.index);
  await store.open();

  const [mapEl, listEl, countEl, noteEl, baseNoteEl, landEl] = ['atlas-map', 'atlas-list', 'atlas-count', 'atlas-note', 'atlas-base-note', 'atlas-land'].map((id) => document.getElementById(id));

  // Where to begin: the address may name a view (?at=11/34.0433/-5.0033) or a land (?land=draa).
  const asked = () => {
    const q = new URLSearchParams(location.search);
    const view = /^(\d{1,2}(?:\.\d{1,2})?)\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(q.get('at') ?? '');
    if (view) return { zoom: Number(view[1]), center: [Number(view[2]), Number(view[3])] };
    const land = store.land(q.get('land') ?? '');
    return land ? { land } : null;
  };
  // The frame is the frame of tools/ingest/lib/frame.ts; the index carries it. Without the index the ground still shows.
  const [w, s, e, n] = store.index?.frame ?? [-17.6, 20.4, -0.6, 36.6];
  const frame = L.latLngBounds([[s, w], [n, e]]);
  const map = L.map(mapEl, {
    zoomSnap: 0, maxZoom: NEAREST, fadeAnimation: false, zoomControl: false, attributionControl: false,
    maxBounds: frame, maxBoundsViscosity: 1, bounceAtZoomLimits: false, renderer: L.canvas({ padding: 0.3, tolerance: 8 }),
  });
  const zoomEl = L.control.zoom({ zoomInTitle: S.zoomIn, zoomOutTitle: S.zoomOut }).addTo(map).getContainer();
  map.on('popupopen', ({ popup }) => {
    popup.getElement().querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', S.close);
    keepInside(popup);
  });
  // The box has the shape of the frame, so the whole frame fills it. That is the first view and the widest one.
  const showAll = () => map.fitBounds(frame, { animate: false });
  const atWidest = () => map.getZoom() <= map.getMinZoom();
  const fit = () => {
    const whole = map._loaded && atWidest();
    map.options.minZoom = 0;
    map.setMinZoom(map.getBoundsZoom(frame, true));
    if (whole) showAll();
  };
  fit();
  showAll(); // also what a land without a point shows
  map.on('resize', fit);
  /** The map cannot move beyond the frame, so a popup without room above its point stands under it, inside the box. */
  function keepInside(popup) {
    const node = popup.getElement();
    const put = (x, y) => { popup.options.offset = [x, 7 + y]; popup.update(); };
    node.classList.remove('atlas-moved');
    put(0, 0);
    const m = mapEl.getBoundingClientRect(), r = node.getBoundingClientRect(), gap = 4;
    let y = 0;
    if (r.top < m.top + gap) {
      y = m.top + map.latLngToContainerPoint(popup.getLatLng()).y + 12 - r.top;
      if (r.bottom + y > m.bottom - gap) y = m.top + gap - r.top;
    }
    const buttons = zoomEl.getBoundingClientRect();
    const left = r.top + y < buttons.bottom + gap ? buttons.right + gap : m.left + gap;
    const x = r.left < left ? left - r.left : Math.min(0, m.right - gap - r.right);
    if (!x && !y) return;
    node.classList.add('atlas-moved');
    put(x, y);
  }
  let chosen = '';
  const goTo = (land) => {
    chosen = land ? land.id : '';
    landEl.value = chosen;
    if (!land) showAll();
    else if (land.box) map.fitBounds([[land.box[1], land.box[0]], [land.box[3], land.box[2]]], { padding: [16, 16], animate: false }).panInsideBounds(frame, { animate: false });
  };
  const first = asked();
  if (first?.center) map.setView(first.center, first.zoom).panInsideBounds(frame, { animate: false }); else goTo(first?.land);

  // The plain shape of the land, under the tiles. The sources of the tiles end at 36 degrees north, inside the frame: this
  // shape goes on to its edge. It is also what the visitor sees where no tile comes.
  map.createPane('ground').style.zIndex = 150;
  let ground;
  try {
    const answer = await fetch(box.dataset.land);
    if (answer.ok) ground = L.polygon(landRings(await answer.text(), [w, s, e, n]), { pane: 'ground', renderer: L.canvas({ pane: 'ground', padding: 0.3 }), interactive: false, stroke: false, fillOpacity: 1 });
  } catch { /* The tiles and the points stand without it. */ }
  if (ground) box.dataset.ground = '';
  const paintGround = () => ground?.setStyle({ fillColor: getComputedStyle(box).getPropertyValue('--g-bare').trim() }).addTo(map);

  // The land under the points, in the theme of the page. When the theme changes, the other archive is shown.
  const night = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : night.matches);
  let base;
  let turn = 0;
  const paintBase = async () => {
    const mine = ++turn;
    box.dataset.style = dark() ? 'dark' : 'light';
    paintGround();
    paintRivers();
    const made = await basemapLayer(L, window.pmtiles, dark() ? box.dataset.tilesDark : box.dataset.tilesLight).catch(() => null);
    if (mine !== turn) return;
    if (base) map.removeLayer(base);
    base = made?.layer;
    baseNoteEl.hidden = Boolean(made);
    base?.addTo(map);
  };

  // The rivers: lines of their own between the land and the points, never a part of the picture of the land.
  map.createPane('rivers').style.zIndex = 350;
  const riverPen = L.canvas({ pane: 'rivers', padding: 0.3 });
  let rivers;
  let riverLines;
  try { rivers = store.index ? await getJson(store.index.rivers) : null; } catch { rivers = null; }
  const paintRivers = () => {
    riverLines?.remove();
    if (rivers) riverLines = L.geoJSON(rivers, { pane: 'rivers', renderer: riverPen, interactive: false, style: () => ({ color: getComputedStyle(box).getPropertyValue('--g-river').trim(), weight: 1.75 }) }).addTo(map);
  };
  /** Where the name of a river may stand: on its line, from the middle outwards. */
  const onLine = (river) => {
    const line = river.geometry.coordinates.reduce((a, b) => (b.length > a.length ? b : a));
    return line.map((c, i) => [Math.abs(i - line.length / 2), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => [c[1], c[0]]);
  };

  // The points. The colour of a point is the colour of the family of its land, and its shape is its group.
  const Mark = L.CircleMarker.extend({
    _updatePath() {
      const r = this._renderer, g = this.options.group;
      if (g === 's' || g === 'c' || !r._drawing || this._empty()) { L.CircleMarker.prototype._updatePath.call(this); return; }
      const { x, y } = this._point, k = this._radius * 1.25, c = r._ctx;
      const corners = g === 'm' ? [[0, -k], [k, 0], [0, k], [-k, 0]] : g === 'a' ? [[0, -k], [k, k * 0.8], [-k, k * 0.8]] : [[-k, -k], [k, -k], [k, k], [-k, k]].map(([a, b]) => [a * 0.75, b * 0.75]);
      c.beginPath();
      corners.forEach(([a, b], i) => (i ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b)));
      c.closePath();
      r._fillStroke(c, this);
    },
  });
  const groups = new Set();
  const marks = L.layerGroup().addTo(map);
  const token = (name) => getComputedStyle(root).getPropertyValue(name).trim();
  const words = (p) => [el('a', { href: `/${p[2]}/` }, p[3]), ...(p[7] ? [' ', el('bdi', { lang: 'ar', dir: 'rtl' }, p[7])] : []), el('span', { class: 'meta' }, `${S[`g.${p[4]}`]} · ${store.index.files[p[8]].label}`)];
  // A place in Western Sahara opens with the line of the standing note that its page shows.
  const popup = (p) => el('div', { class: 'atlas-pop' }, ...(p[9] ? [el('p', { class: 'atlas-pop-note' }, el('strong', {}, `${S.noteTitle}. `), S.note)] : []), ...words(p));

  /**
   * Which names the map writes, in the order of their rank, and on which side of the point: right, left, above or
   * below. A name that would cover another name, a well-known point, the buttons or the edge of the map on every
   * side is left out: it comes when the visitor is closer. The names of importance 1 give way to their equals only.
   */
  function nameSides(list) {
    const probe = el('span', { class: 'atlas-label' });
    mapEl.append(probe);
    const type = getComputedStyle(probe);
    const pen = document.createElement('canvas').getContext('2d');
    pen.font = `${type.fontWeight} ${type.fontSize} ${type.fontFamily}`;
    const tall = parseFloat(type.fontSize) * 1.3;
    probe.remove();
    const size = map.getSize();
    const most = Math.max(10, Math.min(60, Math.round((size.x * size.y) / 12000)));
    const at = (p) => map.latLngToContainerPoint([p[0], p[1]]);
    const taken = [[0, 0, zoomEl.offsetLeft + zoomEl.offsetWidth + 6, zoomEl.offsetTop + zoomEl.offsetHeight + 6]]; // the two buttons
    const known = list.filter((p) => p[5] <= 2).map((p) => { const { x, y } = at(p); return { p, box: [x - 5, y - 5, x + 5, y + 5] }; });
    const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const sides = new Map();
    // The names of the rivers come after the places of importance 1 and before all others.
    const onRivers = [];
    let riversDone = false;
    const nameRivers = () => {
      riversDone = true;
      pen.font = `italic ${pen.font}`;
      for (const river of rivers?.features ?? []) {
        const wide = pen.measureText(river.properties.name).width + 4;
        for (const [lat, lon] of onLine(river)) {
          const { x, y } = map.latLngToContainerPoint([lat, lon]);
          const b = [x - wide / 2, y - tall / 2, x + wide / 2, y + tall / 2];
          if (b[0] < 0 || b[1] < 0 || b[2] > size.x || b[3] > size.y || taken.some((o) => hit(b, o)) || known.some((k) => hit(b, k.box))) continue;
          taken.push(b);
          onRivers.push([[lat, lon], river.properties.name]);
          break;
        }
      }
      pen.font = pen.font.replace('italic ', '');
    };
    for (const p of list.slice(0, 300)) {
      if (!riversDone && p[5] > 1) nameRivers();
      if (sides.size >= most) break;
      const { x, y } = at(p);
      const wide = pen.measureText(p[3]).width + 4;
      const places = {
        right: [x + 9, y - tall / 2, x + 9 + wide, y + tall / 2], left: [x - 9 - wide, y - tall / 2, x - 9, y + tall / 2],
        top: [x - wide / 2, y - 9 - tall, x + wide / 2, y - 9], bottom: [x - wide / 2, y + 9, x + wide / 2, y + 9 + tall],
      };
      const side = Object.keys(places).find((k) => {
        const b = places[k];
        return b[0] >= 0 && b[1] >= 0 && b[2] <= size.x && b[3] <= size.y && !taken.some((o) => hit(b, o)) && !known.some((k) => k.p !== p && k.p[5] <= p[5] && hit(b, k.box));
      });
      if (!side) continue;
      taken.push(places[side], [x - 5, y - 5, x + 5, y + 5]);
      sides.set(p, side);
    }
    if (!riversDone) nameRivers();
    return { sides, onRivers };
  }
  // Where a name stands beside its point. Leaflet adds 6 pixels of its own.
  const OFFSET = { right: [4, 0], left: [-4, 0], top: [0, -4], bottom: [0, 4] };

  let round = 0;
  async function draw() {
    const mine = ++round;
    const zoom = map.getZoom();
    const b = map.getBounds().pad(0.05);
    const view = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    const lands = store.near(view, zoom, chosen);
    await store.want(lands);
    if (mine !== round) return; // the visitor moved on while a file came
    const seen = store.seen(view, zoom, groups, chosen);
    const drawn = seen.slice(0, MOST);
    marks.clearLayers();
    const halo = token('--bg-raised');
    const colours = store.index?.files.map((f) => token(`--q-${f.q}`));
    const { sides, onRivers } = nameSides(drawn);
    for (const [at, name] of onRivers) marks.addLayer(L.tooltip(at, { content: name, permanent: true, direction: 'center', offset: [0, 0], className: 'atlas-label atlas-river', interactive: false }));
    // The best known come last, so that their points lie on top.
    for (const p of drawn.slice().reverse()) {
      const open = p[4] === 'c';
      const colour = colours[p[8]];
      const mark = new Mark([p[0], p[1]], { group: p[4], radius: p[5] === 1 ? 7 : p[5] === 2 ? 5.5 : 4.5, color: open ? colour : halo, weight: open ? 2 : 1.5, fillColor: open ? halo : colour, fillOpacity: 1 });
      mark.bindPopup(() => popup(p), { maxWidth: Math.min(280, map.getSize().x - zoomEl.offsetWidth - 90), maxHeight: map.getSize().y - 60, autoPan: false });
      const side = sides.get(p);
      if (side) mark.bindTooltip(p[3], { permanent: true, direction: side, offset: OFFSET[side], className: 'atlas-label', interactive: false });
      marks.addLayer(mark);
    }
    // The same places as a list: the way in for a keyboard or a screen reader.
    const items = drawn.slice(0, 40).map((p) => el('li', { class: 'card', 'data-q': store.index.files[p[8]].q }, ...words(p)));
    listEl.replaceChildren(...(items.length ? [el('ul', { class: 'cards' }, ...items)] : []));
    noteEl.textContent = store.notice(S, lands, chosen, rivers !== null);
    countEl.textContent = !store.index ? '' : seen.length > drawn.length ? say(S.countMost, drawn.length, seen.length) : say(zoom < CLOSE ? S.countZoom : S.count, seen.length);
    // The whole frame has a zoom of its own on every screen, so its address is the plain one.
    const c = map.getCenter();
    history.replaceState(history.state, '', atWidest() ? location.pathname : `?at=${Number(zoom.toFixed(2))}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}`);
  }

  // The switches of the groups.
  for (const input of box.querySelectorAll('input[data-g]')) {
    const set = () => { if (input.checked) groups.add(input.dataset.g); else groups.delete(input.dataset.g); };
    set();
    input.addEventListener('change', () => { set(); draw(); });
  }
  landEl.addEventListener('change', () => { goTo(store.land(landEl.value)); draw(); });

  // The overlays (site/lib/overlays.ts): each is off until the visitor switches it on, also when a browser brings an
  // old state of the page back.
  for (const input of box.querySelectorAll('input[data-overlay]')) {
    let lines;
    input.checked = false;
    input.addEventListener('change', async () => {
      if (!input.checked) { lines?.remove(); return; }
      try {
        lines ??= L.geoJSON(await getJson(input.dataset.overlay), { interactive: false, style: () => ({ color: token('--text'), weight: 2, dashArray: '6 5', fill: false }) });
        if (input.checked) lines.addTo(map);
      } catch { input.checked = false; noteEl.textContent = S.lineFailed; }
    });
  }

  let timer;
  map.on('moveend zoomend', () => { clearTimeout(timer); timer = setTimeout(draw, 120); });
  const repaint = () => { paintBase(); draw(); };
  new MutationObserver(repaint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  night.addEventListener('change', () => { if (!root.dataset.theme) repaint(); });
  await Promise.all([paintBase(), draw()]);
  // A sign for the checks and the screenshots: the first view is drawn.
  box.dataset.ready = '1';
  // A name that was measured in the type of the device can be wider in the type of the museum.
  if (document.fonts.status === 'loading') document.fonts.ready.then(draw);
}
