// Runs in the head, before the first paint: applies the theme and the Room mode that the visitor chose.
// Without this script the page follows the device (prefers-color-scheme) and Room mode is off.
(function () {
  var root = document.documentElement;
  // The style sheet keeps room for the switches, and leaves out the lines that only help a page without scripts.
  root.setAttribute('data-js', '');
  // The page keeps room for what its script will write (a map, the results of a search), so that nothing moves when it
  // comes. A script that does not arrive gives the room back. The script of the page says when the answer is there
  // (data-answered) and when it is empty (data-empty).
  addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') root.setAttribute('data-broken', ''); }, true);
  try {
    var asked = new URLSearchParams(location.search);
    // The words of a search stand behind the "#", so that no server gets them. An old link to the search has them in its query.
    var old = location.pathname === '/search/' && (asked.get('q') || '').trim();
    if (new URLSearchParams(location.hash.slice(1)).get('q') || old || asked.get('id')) root.setAttribute('data-asked', '');
    var theme = localStorage.getItem('theme');
    if (theme === 'dark' || theme === 'light') root.setAttribute('data-theme', theme);
    var q = asked.get('room');
    if (q === '1') sessionStorage.setItem('room', '1');
    if (q === '0') { sessionStorage.removeItem('room'); localStorage.removeItem('room'); }
    if (sessionStorage.getItem('room') === '1' || localStorage.getItem('room') === '1') root.setAttribute('data-room', '');
  } catch (e) { /* Storage can be blocked; the page then follows the device. */ }
  // The bar of the browser takes the colour of the theme that the visitor chose, now and when the switch changes it.
  if (typeof MutationObserver !== 'function') return;
  var bars = Array.prototype.slice.call(document.querySelectorAll('meta[name="theme-color"]'));
  var own = bars.map(function (m) { return m.getAttribute('content'); });
  var paint = function () {
    var chosen = root.getAttribute('data-theme');
    bars.forEach(function (m, i) { m.setAttribute('content', own[chosen === 'dark' ? 1 : chosen === 'light' ? 0 : i]); });
  };
  paint();
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
})();
