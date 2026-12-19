/* Runs in <head> before the first paint (a plain script, no defer): theme and start view.
   Not inline in index.html, so the Content-Security-Policy can forbid inline scripts.
   locales/index.js (the translated languages, tools/i18n.mjs) runs just before it. */
// Plain http (an old link or a typed address) goes to https; the host doesn't redirect itself. Local stays http.
// Only the protocol changes (a fixed value): same host, path and hash, so no URL from outside is followed.
if (location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) location.protocol = 'https:';

/* The address of a screen: '#/<route>'. Read it with App.nav.hash(), go there with App.nav.go(hash) (or S.go), change it
   without going there with App.nav.replace(hash).
   The app on the home screen of an iPhone or iPad forgets an allowed camera and microphone at every change of the
   address, the hash too (WebKit bug 215884), so it asked again for every new game. There the address stays as it was
   at the start and the screen's address lives here only (virtual): going somewhere sends the same hashchange event a
   browser does, links to '#/…' are followed here, and a reload (an update) comes back to the same screen
   (sessionStorage). Everywhere else this is location.hash. */
(function () {
  var App = (window.App = window.App || {});
  var KEY = 'playdeck:nav:hash';
  var force = null;
  try { force = localStorage.getItem('playdeck:nav:virtual'); } catch (e) { /* no storage */ }
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var virtual = force != null ? force === 'true' : ios && navigator.standalone === true;
  var cur = location.hash;
  if (virtual) {
    try { var kept = sessionStorage.getItem(KEY); if (kept != null && /^#\//.test(kept)) cur = kept; } catch (e) { /* no storage */ }
  }
  var base = function () { return location.href.replace(/#.*$/, ''); };
  var keep = function () { try { sessionStorage.setItem(KEY, cur); } catch (e) { /* no storage */ } };
  var norm = function (hash) { hash = String(hash == null ? '' : hash); return hash && hash.charAt(0) !== '#' ? '#' + hash : hash; };
  App.nav = {
    virtual: virtual,
    /** The address of the screen that is open, as location.hash gives it. */
    hash: function () { return virtual ? cur : location.hash; },
    /** Goes to hash; now: the hashchange event is sent before this returns (a browser sends it a moment later). */
    go: function (hash, now) {
      hash = norm(hash);
      if (!virtual && !now) { location.hash = hash; return; }
      var old = App.nav.hash();
      if (hash === old) return;
      if (virtual) { cur = hash; keep(); } else history.pushState(null, '', location.pathname + location.search + hash);
      var send = function () { window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: base() + old, newURL: base() + hash })); };
      // a browser sends it a moment later, after the code that went there has finished
      if (now) send(); else setTimeout(send, 0);
    },
    /** Changes the address without going there: no hashchange. */
    replace: function (hash) {
      hash = norm(hash);
      if (virtual) { cur = hash; keep(); } else history.replaceState(history.state, '', location.pathname + location.search + hash);
    },
  };
  if (!virtual) return;
  keep();
  // something that still changes the real address (an old link, the browser): this follows it, before any screen reads it
  window.addEventListener('hashchange', function (e) { if (e.isTrusted) { cur = location.hash; keep(); } });
  // a link to a screen: followed here, so the real address stays put
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a || (a.target && a.target !== '_self')) return;
    e.preventDefault();
    App.nav.go(a.getAttribute('href'));
  });
})();

(function () {
  try {
    var t = JSON.parse(localStorage.getItem('playdeck:theme') || localStorage.getItem('speelkamer:theme') || '"auto"');
    if (t === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
  } catch (e) { document.documentElement.dataset.theme = 'light'; }
  // Language, so the English welcome HTML stays hidden until js/shell/welcome.js has made it Dutch (css/welcome.css).
  // A ?lang= link (the static game pages) wins; js/core/i18n.js saves it and removes it from the address.
  var l = 'en';
  try {
    l = JSON.parse(localStorage.getItem('playdeck:lang') || localStorage.getItem('speelkamer:lang') || '"en"');
  } catch (e) { /* English */ }
  var q = /[?&]lang=([a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*)(?:&|$)/.exec(location.search);
  if (q) l = q[1];
  if (l === 'nl') document.documentElement.dataset.lang = 'nl';
  // A language other than English and Dutch: its catalog (locales/<lang>.js, generated by tools/i18n.mjs from
  // locales/<lang>.json) must be there before any T() runs, so it is written into the page here and runs before the
  // scripts in <body>. Only a language listed in locales/index.js, so the name is never taken from the address as is.
  var L = self.PLAYDECK_LOCALES;
  if (typeof l === 'string' && l !== 'en' && l !== 'nl' && L && Object.prototype.hasOwnProperty.call(L, l) && /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(l)) {
    document.write('<script defer src="locales/' + l + '.js"></script>');
  }
  // Only load the active language's slim game metadata (~150 kB instead of ~417 kB for both languages + changelog).
  // defer keeps document order with the deferred body scripts while never blocking <head> parsing.
  document.write('<script defer src="js/games/meta-' + (l === 'nl' ? 'nl' : 'en') + '.js"></script>');
  // New visitors (and search engines) see the welcome page first; anyone who already plays or has
  // installed the app goes straight to the home screen. See js/shell/welcome.js.
  // Theme and language alone don't count: they can be set on the welcome page itself.
  var view = 'app';
  try {
    var h = App.nav.hash().replace(/^#\/?/, '');
    var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    var known = false;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      // 'speelkamer:' is the prefix from before the rename (js/core/legacy.js migrates it after this script)
      var m = k && /^(?:playdeck|speelkamer):(.*)$/.exec(k);
      if (m && m[1] !== 'theme' && m[1] !== 'lang' && m[1] !== 'migrated') { known = true; break; }
    }
    if (h === 'welcome' || h === 'welkom' || (h === '' && !standalone && !known)) view = 'welcome';
  } catch (e) { /* no storage: welcome page only via #/welcome */ }
  document.documentElement.dataset.view = view;
  if (view === 'welcome') document.write('<link rel="stylesheet" href="css/welcome.css" data-welcome="">');
})();

/* The loading screen (#boot, index.html) until js/shell/main.js draws the first screen. A first visit downloads the
   whole app, slow on a slow connection: after SLOW a note (slow), after STUCK a button to try again (stuck), and a
   file of the page that failed to load with the app still not started: the error and the button (failed). */
(function () {
  var SLOW = 6000, STUCK = 30000, GRACE = 4000;
  var failed = false, parsed = false;
  var mark = function (state) {
    var box = document.getElementById('boot');
    if (!box) return false; // started
    box.classList.add(state);
    if (state === 'failed') box.removeAttribute('aria-busy');
    return true;
  };
  var check = function () { if (failed && parsed) mark('failed'); };
  // a <script> or <link> that failed; after the start (no #boot) it changes nothing
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || (t.tagName !== 'SCRIPT' && t.tagName !== 'LINK') || !document.getElementById('boot')) return;
    failed = true;
    check();
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    var retry = document.getElementById('boot-retry');
    if (retry) retry.addEventListener('click', function () { location.reload(); });
    // the deferred scripts ran; the start waits for the stored values (at most 2 s, js/core/store.js)
    setTimeout(function () { parsed = true; check(); }, GRACE);
  });
  setTimeout(function () { mark('slow'); }, SLOW);
  setTimeout(function () { mark('stuck'); }, STUCK);
})();

// Clicking quickly two or three times must not zoom in or select text (a word or the whole line).
// Text fields keep their own double and triple click. iOS Safari ignores user-scalable=no, so pinch is stopped here too.
(function () {
  function editable(t) { return t && t.closest && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'); }
  document.addEventListener('mousedown', function (e) { if (e.detail > 1 && !editable(e.target)) e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { if (!editable(e.target)) e.preventDefault(); }, { passive: false });
  ['gesturestart', 'gesturechange'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
})();
