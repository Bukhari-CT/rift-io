/* RIFT.io boot guard — classic (non-module) script, so it also runs from file://.
   Browsers block ES-module scripts on file://, which used to leave the menu visible but dead
   with no explanation. This shows a clear message instead of failing silently. */
(function () {
  var root = document.documentElement;
  var shown = false;
  function show(title, detail) {
    if (shown || root.dataset.riftBooted === '1') return;
    shown = true;
    var box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(8,12,12,.94);color:#e9f2ef;font:16px/1.5 system-ui,sans-serif;padding:24px';
    var card = document.createElement('div');
    card.style.cssText = 'max-width:640px;border:1px solid #5eead4;background:#0f1a19;padding:28px 32px';
    var h = document.createElement('h2');
    h.style.cssText = 'margin:0 0 12px;font-size:22px;color:#5eead4';
    h.textContent = title;
    var p = document.createElement('p');
    p.style.cssText = 'margin:0;white-space:pre-line';
    p.textContent = detail;
    card.appendChild(h);
    card.appendChild(p);
    box.appendChild(card);
    (document.body || root).appendChild(box);
  }
  var launch = 'Start the game through a local web server instead:\n' +
    '  • Offline build:  python3 tools/play-offline.py   (Windows: py -3 tools/play-offline.py)\n' +
    '  • Source checkout: npm run dev   or   npm run build && npm run preview\n' +
    'Then open the http://127.0.0.1 address it prints.';
  if (location.protocol === 'file:') {
    document.addEventListener('DOMContentLoaded', function () {
      show('RIFT.io cannot run from a file:// address', 'Browsers block the game scripts and models when the page is opened by double-clicking it.\n\n' + launch);
    });
    return;
  }
  function failed(why) {
    show('RIFT.io failed to start', why + '\n\nOpen the browser developer console (F12) for the exact error, and check that WebGL is enabled in this browser.');
  }
  window.addEventListener('error', function (e) {
    if (root.dataset.riftBooted !== '1') failed('A script error stopped start-up: ' + (e && e.message ? e.message : 'unknown error'));
  });
  window.addEventListener('unhandledrejection', function (e) {
    if (root.dataset.riftBooted !== '1') failed('A start-up task failed: ' + (e && e.reason && e.reason.message ? e.reason.message : String(e && e.reason)));
  });
  setTimeout(function () {
    if (root.dataset.riftBooted !== '1') failed('The game script did not finish loading within 15 seconds.');
  }, 15000);
})();
