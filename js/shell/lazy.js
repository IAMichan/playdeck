/* Lazy screen & feature loader: keeps Playdeck's initial startup fast by loading non-home screens
   (screens.js, make.js, lobby.js, levels.js, settings.js, party.js, welcome.js, login.js, backup.js,
   sharecard.js, and the in-app Game Studio) on demand, on hover/touch, or while the browser is idle.
   Every file is still precached by sw.js, so every route works offline. */
(function (App) {
  'use strict';
  const { h, icon, store, T } = App;
  const S = App.shell;
  S.screens = S.screens || {};
  S.moreTitles = S.moreTitles || {};

  /* ---------- shared layout helpers (available to every screen before screens.js loads) ---------- */
  /** Goes beside a loading state (.loading-game): on a slow connection, after a few seconds, a note that it is still
      loading (css/app.css shows it late, so a quick load never shows it). */
  S.slowNote = () => h('p', { class: 'load-slow', role: 'status' }, T('Slow connection. Still loading, this can take a moment.', 'Trage verbinding. Nog even geduld, het laden duurt wat langer.'));
  S.page = function (root, title, sub, body, opts) {
    opts = opts || {};
    root.replaceChildren(
      h('header', { class: 'topbar game-top' }, h('div', { class: 'wrap' },
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => (opts.back ? opts.back() : S.go('#/')) }, icon('back')),
        h('div', { class: 'game-title' }, h('b', null, title), sub ? h('small', null, sub) : null),
        h('div', { class: 'spacer' }), S.syncChip(), opts.actions || null)),
      h('main', { class: 'page' }, h('div', { class: 'page-wrap' }, body)));
    window.scrollTo(0, 0);
  };
  S.tabPage = function (root, title, sub, body, opts) {
    opts = opts || {};
    root.replaceChildren(
      S.topbar(null),
      h('main', { class: 'page tabpage' }, h('div', { class: 'page-wrap' + (opts.wide ? ' tp-wide' : '') },
        title ? h('section', { class: 'hero' }, h('h1', null, title + '.', sub ? [h('br'), h('span', null, sub)] : null)) : null,
        body)));
    window.scrollTo(0, 0);
  };
  S.seg = function (options, value, onChange) {
    const el = h('div', { class: 'seg scroll' });
    options.forEach(([v, label]) => el.appendChild(h('button', { class: v === value ? 'active' : '', onclick: (e) => {
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === e.currentTarget));
      onChange(v);
    } }, label)));
    return el;
  };
  S.tabs = function (options, value, onChange, label) {
    const el = S.seg(options, value, onChange);
    el.classList.add('tabs');
    el.setAttribute('role', 'tablist');
    if (label) el.setAttribute('aria-label', label);
    const btns = [...el.children];
    const sync = () => btns.forEach((b) => { const on = b.classList.contains('active'); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    btns.forEach((b) => b.setAttribute('role', 'tab'));
    sync();
    if (!btns.some((b) => b.classList.contains('active')) && btns[0]) btns[0].tabIndex = 0;
    el.addEventListener('click', sync);
    el.addEventListener('keydown', (e) => {
      const i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key];
      if (n == null) return;
      e.preventDefault();
      const b = btns[(n + btns.length) % btns.length];
      b.focus();
      b.click();
    });
    return el;
  };

  /* ---------- generic CSS + JS lazy helpers ---------- */
  const cssLoaded = {};
  S.loadCss = function (href, key) {
    if (cssLoaded[href]) return cssLoaded[href];
    const sel = key ? `link[data-lazy="${key}"]` : `link[href="${href}"]`;
    if (document.querySelector(sel)) return (cssLoaded[href] = Promise.resolve(true));
    cssLoaded[href] = new Promise((resolve) => {
      const l = h('link', { rel: 'stylesheet', href, ...(key ? { 'data-lazy': key } : {}) });
      l.onload = () => resolve(true);
      l.onerror = () => { delete cssLoaded[href]; l.remove(); resolve(false); };
      document.head.appendChild(l);
    });
    return cssLoaded[href];
  };

  const showLoading = (root, game) => {
    root.replaceChildren(
      S.topbar(game || null),
      h('main', { class: 'game-main' },
        h('div', { class: 'empty loading-game', 'aria-busy': 'true' },
          game ? S.gameIcon(game) : null,
          h('p', null, T('Loading…', 'Laden…'))),
        S.slowNote()));
  };

  /** Register lazy route stubs for a list of screen keys backed by one or more scripts. */
  function lazyRoutes(keys, loadFn, opts) {
    opts = opts || {};
    keys.forEach((k) => {
      if (S.screens[k]) return;
      const stub = S.screens[k] = function (root, param) {
        const at = App.nav.hash();
        showLoading(root, opts.gameParam ? param : null);
        loadFn().then((ok) => {
          if (App.nav.hash() !== at) return;
          if (ok && S.screens[k] && S.screens[k] !== stub) return S.screens[k](root, param);
          App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'));
          S.go('#/');
        });
      };
    });
  }

  // the admin page (#/admin, js/shell/admin.js)
  lazyRoutes(['admin'], () => Promise.all([S.loadCss('css/admin.css', 'admin'), App.loadScript('js/shell/admin.js')]).then((r) => r[1]));
  S.moreTitles.admin = 'Admin';

  /* ---------- tournaments, replays, relay (S.lazy) ---------- */
  const lazyMod = {};
  S.lazy = function (name) {
    if (lazyMod[name]) return lazyMod[name];
    S.loadCss('css/' + name + '.css', name);
    // tournaments, replays and relays use party.js (S.party.playerPicker, S.pickPlayers): load it first
    lazyMod[name] = S.loadParty().then(() => App.loadScript('js/shell/' + name + '.js')).then((ok) => {
      if (ok && S[name]) return true;
      lazyMod[name] = null;
      return false;
    });
    return lazyMod[name];
  };
  const lazyFeatureScreen = (name) => function (root, param) {
    if (S[name]) return S[name].screen(root, param);
    const at = App.nav.hash();
    showLoading(root);
    S.lazy(name).then((ok) => {
      if (App.nav.hash() !== at) return;
      if (ok) return S[name].screen(root, param);
      App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'));
      S.go('#/');
    });
  };
  S.screens.tournament = lazyFeatureScreen('tournament');
  S.screens.replay = lazyFeatureScreen('replay');
  S.screens.relay = lazyFeatureScreen('relay');

  /** A tournament in progress on this device, as a reminder on the home screen (or null). */
  S.tournamentAlert = function () {
    const t = App.store.get('tournament', null);
    if (!t || t.done || !t.players) return null;
    return h('button', { class: 'turn-alert', onclick: () => S.go('#/tournament') }, S.art('trophy', 'mt-art'),
      h('div', null, h('b', null, T('Tournament in progress', 'Toernooi bezig')),
        h('small', null, T(`${t.players.length} players · continue`, `${t.players.length} spelers · ga verder`))), icon('arrowR', 'chev'));
  };

  /* ---------- "My games" home section (so Home renders without loading make.js) ---------- */
  const TILE_COLORS = ['var(--p-yellow)', 'var(--p-red)', 'var(--p-blue)', 'var(--p-green)', 'var(--p-purple)', 'var(--p-orange)', 'var(--p-teal)', 'var(--p-pink)'];
  function artSrc(art) {
    if (!art || typeof art.data !== 'string') return null;
    if (art.type === 'img') return /^data:image\/(?:jpeg|png|webp);base64,/.test(art.data) ? art.data : null;
    if (art.type === 'svg') return /^<svg\b/.test(art.data) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.data) : null;
    return null;
  }
  function myIcon(r, cls) {
    let n = 0;
    for (const c of r.id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    const src = artSrc(r.art);
    if (src) return h('div', { class: 'gi my-gi has-art ' + (r.art.type === 'svg' ? 'svg ' : '') + (cls || ''), 'aria-hidden': 'true' }, h('img', { class: 'my-art', src, alt: '', draggable: 'false' }));
    const glyph = (r.art && r.art.type === 'emoji' && r.art.data) || (r.shelf && r.shelf.icon) || (r.title || '?').trim().charAt(0).toUpperCase() || '?';
    return h('div', { class: 'gi my-gi ' + (cls || ''), style: { '--c': TILE_COLORS[n % TILE_COLORS.length] }, 'aria-hidden': 'true' }, h('span', { class: 'my-glyph' }, glyph));
  }
  S.myGames = {
    list: () => (App.store.get('build:index', []) || []).filter((r) => r && r.shelf).sort((a, b) => b.shelf.at - a.shelf.at),
    icon: myIcon,
    homeSection() {
      const list = this.list();
      if (!list.length) return null;
      return h('section', { class: 'shelf my-shelf', 'aria-labelledby': 'my-h' },
        h('div', { class: 'section-h' }, h('h2', { id: 'my-h' }, T('My games', 'Mijn spellen')),
          h('button', { class: 'linkish more', onclick: () => S.go('#/build') }, T('Make another', 'Nog een maken'), icon('arrowR'))),
        h('div', { class: 'shelf-row' }, list.map((r) => h('button', { class: 'tile my-tile', onclick: () => S.go('#/my/' + r.id) },
          myIcon(r), h('b', null, r.title), h('small', null, r.best != null ? T('Best ', 'Record ') + r.best : T('Made with AI', 'Gemaakt met AI')),
          h('span', { class: 'badge my-badge' }, 'AI')))));
    },
  };
  S.moreTitles.my = T('My games', 'Mijn spellen');
  S.moreTitles.studio = T('Game Studio', 'Spelstudio');

  /* ---------- lazy loaders for each heavy shell module ---------- */
  S.loadSettings = () => Promise.all([
    App.loadScript('js/shell/display-settings.js'),
    App.loadScript('js/shell/fit.js'),
    App.loadScript('js/core/clip.js'),
    App.loadScript('js/shell/backup.js'),
    App.loadScript('js/shell/settings.js'),
  ]).then((r) => r[0] && r[3] && r[4]);

  S.loadScreens = () => Promise.all([
    App.loadScript('js/shell/settings.js'), // profile renders S.cloudCard()
    App.loadScript('js/shell/screens.js'),
    S.loadCss('css/levels.css', 'levels'), // the Levels tab of the profile
  ]).then((r) => r[1]);

  S.loadMake = () => App.loadScript('js/shell/make.js');
  S.loadLobby = () => Promise.all([
    App.loadScript('js/core/social.js'),
    App.loadScript('js/shell/lobby.js'),
  ]).then((r) => r[1]);
  S.loadLevels = () => App.loadScript('js/shell/levels.js');
  S.loadParty = () => App.loadScript('js/shell/party.js');
  S.loadTurns = () => App.loadScript('js/shell/turns.js');
  S.loadCredits = () => Promise.all([
    App.loadMetaExtra ? App.loadMetaExtra() : Promise.resolve(true),
    App.loadScript('js/shell/credits.js'),
  ]).then((r) => r[1]);

  S.loadStudio = () => Promise.all([
    S.loadCss('css/studio.css', 'studio'),
    App.loadScript('js/packs/rules.js').then((ok) => ok && App.loadScript('js/packs/studio.js')),
  ]).then((r) => r.every(Boolean) && !!S.studio);

  /* ---------- route stubs ---------- */
  lazyRoutes(['daily', 'duel', 'profile', 'groups', 'group', 'achievements', 'friends', 'friendlink', 'stickers'], S.loadScreens);
  lazyRoutes(['make', 'edit', 'test', 'gallery', 'c', 'play', 'build', 'my'], S.loadMake);
  lazyRoutes(['nearby', 'online', 'join', 'tv', 'watch'], S.loadLobby);
  lazyRoutes(['turns', 'turn'], S.loadTurns);
  lazyRoutes(['levels'], S.loadLevels, { gameParam: true });
  lazyRoutes(['settings'], S.loadSettings);
  lazyRoutes(['changelog', 'credits'], S.loadCredits);
  lazyRoutes(['party'], S.loadParty);
  S.screens.studio = function (root, param) {
    if (S.studio) return S.studio.screen(root, param);
    const at = App.nav.hash();
    showLoading(root);
    S.loadStudio().then((ok) => {
      if (App.nav.hash() !== at) return;
      if (ok) return S.studio.screen(root, param);
      App.toast(T("Game Studio couldn't be loaded.", 'Spelstudio kon niet geladen worden.'));
      S.go('#/make');
    });
  };

  /* ---------- method stubs so callers work before their module loads ---------- */
  S.openSettings = () => S.go('#/settings');
  S.feedbackOn = () => !!(App.config && App.config.feedback && App.config.feedback.form);
  S.openFeedback = (kind) => S.loadSettings().then((ok) => { if (ok && S.openFeedback) S.openFeedback(kind); });
  S.pickPlayers = (game, cb, initial) => S.loadParty().then((ok) => { if (ok && S.pickPlayers) S.pickPlayers(game, cb, initial); });
  S.loadBackup = () => App.loadScript('js/shell/backup.js').then((ok) => (ok && S.loadBackup ? S.loadBackup() : false));
  // after an import or undo the app restarted: backup.js says so (and offers Undo), so load it right away
  try { if (sessionStorage.getItem('playdeck-backup:done')) App.loadScript('js/shell/backup.js'); } catch {}
  const openGroupStub = (id) => S.loadScreens().then((ok) => (ok && S.openGroup !== openGroupStub ? S.openGroup(id) : S.go('#/group/' + id)));
  S.openGroup = openGroupStub;
  const outboxCount = () => {
    try {
      const p = App.profile && App.profile.active && App.profile.active();
      const o = p && JSON.parse(localStorage.getItem('playdeck-outbox:' + p.id));
      return o ? Object.values(o).reduce((n, q) => n + (Array.isArray(q) ? q.length : 0), 0) : 0;
    } catch { return 0; }
  };
  const flushStub = () => S.loadTurns().then((ok) => (ok && S.turnsOutbox && S.turnsOutbox.flush !== flushStub ? S.turnsOutbox.flush() : undefined));
  S.turnsOutbox = { count: outboxCount, flush: flushStub };
  const pollStub = () => S.loadTurns().then((ok) => (ok && S.turns && S.turns.poll !== pollStub ? S.turns.poll() : 0));
  S.turns = { count: () => 0, poll: pollStub };
  if (App.cloud && !App.cloud.login) {
    const loginStub = () => App.loadScript('js/shell/login.js').then((ok) => (ok && App.cloud.login && App.cloud.login !== loginStub ? App.cloud.login() : App.cloud.signInHosted()));
    App.cloud.login = loginStub;
  }
  if (!App.shareCard) {
    const sc = (fn) => (o) => App.loadScript('js/core/sharecard.js').then((ok) => (ok && App.shareCard && App.shareCard[fn] !== stub[fn] ? App.shareCard[fn](o) : null));
    const stub = { render: sc('render'), share: sc('share') };
    App.shareCard = stub;
  }
  if (!App.fullscreen) {
    const loadFs = () => App.loadScript('js/shell/display-settings.js');
    App.fullscreen = {
      supported: () => true,
      active: () => document.documentElement.hasAttribute('data-fs'),
      enter: () => loadFs().then(() => (App.fullscreen && App.fullscreen.enter ? App.fullscreen.enter() : undefined)),
      exit: () => Promise.resolve(),
      toggle: () => loadFs().then(() => (App.fullscreen && App.fullscreen.toggle ? App.fullscreen.toggle() : undefined)),
    };
  }

  /* ---------- lightweight welcome controller (welcome.js + welcome.css only load when shown) ---------- */
  const html = document.documentElement;
  let welcomeLoad = null;
  S.loadWelcome = function () {
    if (welcomeLoad) return welcomeLoad;
    welcomeLoad = Promise.all([
      S.loadCss('css/welcome.css', 'welcome'),
      App.loadScript('js/shell/welcome.js'),
    ]).then((r) => r.every(Boolean));
    return welcomeLoad;
  };
  S.welcome = {
    active: () => html.dataset.view === 'welcome',
    show() {
      html.dataset.view = 'welcome';
      window.scrollTo(0, 0);
      if (S.tabbar) S.tabbar.update();
      S.loadWelcome().then((ok) => { if (ok && S.welcome && S.welcome._ready) S.welcome.show(); });
    },
    hide() {
      if (html.dataset.view !== 'welcome') return;
      html.dataset.view = 'app';
      store.set('welcome', true);
      window.scrollTo(0, 0);
      if (S.tabbar) S.tabbar.update();
    },
  };
  if (html.dataset.view === 'welcome') S.loadWelcome();
  else {
    // Returning visitors go straight to the app: drop the ~3,000 hidden SEO game-card nodes from #welcome
    // (keeping one card node so CSS queries still see a .card) so they don't bloat DOM queries, style recalc, or memory.
    // welcome.js rebuilds #wc-games if #/welcome opens.
    const wg = document.getElementById('wc-games');
    if (wg && wg.children.length > 1) wg.replaceChildren(wg.firstElementChild);
  }

  /* ---------- prefetch lazy route chunks on hover / pointerdown so clicks feel instant ---------- */
  const ROUTE_PREFETCH = {
    '#/profile': S.loadScreens, '#/daily': S.loadScreens, '#/groups': S.loadScreens, '#/friends': S.loadScreens, '#/achievements': S.loadScreens,
    '#/settings': S.loadSettings, '#/make': S.loadMake, '#/gallery': S.loadMake, '#/build': S.loadMake,
    '#/party': S.loadParty, '#/nearby': S.loadLobby, '#/online': S.loadLobby, '#/tv': S.loadLobby,
    '#/turns': S.loadTurns, '#/credits': S.loadCredits, '#/changelog': S.loadCredits, '#/studio': S.loadStudio,
  };
  const warmedRoutes = new Set();
  function warmHref(el) {
    if (!el) return;
    const href = el.getAttribute('href') || (el.dataset && el.dataset.prefetch) || '';
    const key = href.replace(/^(#\/[a-z]+).*$/, '$1');
    const fn = ROUTE_PREFETCH[key];
    if (fn && !warmedRoutes.has(key)) { warmedRoutes.add(key); fn(); }
  }
  document.addEventListener('pointerdown', (e) => warmHref(e.target && e.target.closest && e.target.closest('a[href^="#/"], [data-prefetch]')), { passive: true, capture: true });
  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') warmHref(e.target && e.target.closest && e.target.closest('a[href^="#/"], [data-prefetch]')); }, { passive: true });
})(window.App);
