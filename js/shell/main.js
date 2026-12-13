/* Main: router, PWA install, service worker and startup. */
(function (App) {
  'use strict';
  const T = App.T;
  const { h } = App;
  const S = App.shell;
  const root = document.getElementById('app');

  /* ---------- PWA ---------- */
  let deferred = null;
  S.pwa = {
    canInstall: () => !!deferred,
    async install() { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; S.render(); },
  };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; S.render(); });
  window.addEventListener('appinstalled', () => { deferred = null; App.toast(T('Playdeck is installed', 'Playdeck is geïnstalleerd')); S.render(); });

  /* ---------- router ----------
     #/ home · #/<id> game · #/<id>/sandbox (the game's values on sliders, see App.tune) · #/<id>/levels · #/<id>/level/<n> · #/daily[/<id>] · #/duel/<code> · #/profile[/groups] · #/groups · #/group/<id> · #/group/join/<code> · #/achievements[/games|/<id>] · #/friends[/<code>]
     #/party · #/nearby[/<id>] · #/online[/<id>] · #/join/<code> · #/turns[/new[/<id>]|/join/<code>] · #/turn/<id>
     #/settings (see settings.js) · #/changelog · #/credits (who made which game, see credits.js)
     #/together (every way to play with others, see nav.js)
     #/make[/<id>] · #/edit/<draft> · #/test/<draft> · #/gallery[/<id>] · #/c/<code> · #/play/<code> (Make & Gallery, see make.js)
     #/build[/<project>[/play]] (Build with AI: chat with an AI that makes a game, see js/builder/studio.js)
     #/welcome (welcome page, see welcome.js)
     #/tournament · #/replay[/<code>|/local/<id>] · #/relay[/<code>] (tournaments, replays and board games via AirDrop, loaded on demand, see party.js)
     #/event (weekly event and season, see event.js) · #/stats[/<id>] (statistics per game, see stats.js)
     #/stickers (the sticker book, see stickers.js) */
  const TITLES = { daily: T('Daily', 'Dagelijks'), duel: 'Duel', profile: T('Profile', 'Profiel'), group: T('Group', 'Groep'), groups: T('Groups', 'Groepen'), achievements: T('Achievements', 'Prestaties'), friends: T('Friends', 'Vrienden'), party: T('Game night', 'Spelavond'), nearby: T('Nearby', 'Dichtbij'), online: 'Online', join: 'Online', turns: T('At your pace', 'Op je gemak'), turn: T('At your pace', 'Op je gemak'), settings: T('Settings', 'Instellingen'), changelog: T('Changelog', 'Wijzigingen'), credits: 'Credits',
    together: T('Together', 'Samen'), make: T('Make', 'Maken'), edit: 'Editor', test: T('Test', 'Testen'), gallery: T('Gallery', 'Galerij'), c: T('Creation', 'Creatie'), play: T('Creation', 'Creatie'),
    build: T('Build with AI', 'Bouwen met AI'), tournament: T('Tournament', 'Toernooi'), replay: T('Replay', 'Herhaling'), relay: 'AirDrop',
    event: T('Weekly event', 'Weekevenement'), stats: T('Statistics', 'Statistieken'), stickers: T('Sticker book', 'Stickerboek'), tv: T('Big screen', 'Groot scherm'), watch: T('Watch', 'Meekijken') };
  Object.assign(TITLES, S.moreTitles); // screens that add their own routes (js/shell/packs.js)
  S.go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  // redraw of the same screen: #app.redraw stops the entry animations replaying (a flicker), see css/app.css
  let redraw = false;
  function route() {
    root.classList.toggle('redraw', redraw);
    redraw = false;
    routeTo();
    S.tabbar.update();
  }
  function routeTo() {
    const old = App.legacy.route(location.hash); // links with old Dutch ids keep working
    if (old) history.replaceState(null, '', location.pathname + location.search + old);
    const path = location.hash.replace(/^#\/?/, '');
    const [head, ...rest] = path.split('/');
    const param = rest.join('/') || null;
    S.unmount();
    S.lobbyCleanup && S.lobbyCleanup();
    S.turnsCleanup && S.turnsCleanup();
    S.makeCleanup && S.makeCleanup();
    S.buildCleanup && S.buildCleanup();
    if (head === 'welcome') { S.welcome.show(); root.replaceChildren(S.topbar(null, 'home'), S.renderHome()); return; }
    // the welcome page stays when opened without a hash; every other route goes to the app
    if (!(S.welcome.active() && path === '')) S.welcome.hide();
    // a route that names a game which isn't loaded yet (#/chess/levels, #/online/chess, #/turns/new/chess …):
    // load it first, so every screen gets the real game. A game route itself shows its loading state (S.mount).
    const need = path.split('/').filter((p, i) => (i > 0 || rest[0]) && App.byId[p] && !App.loaded(App.byId[p]));
    if (need.length) {
      const at = location.hash;
      root.replaceChildren(S.topbar(App.byId[need[0]]), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
      Promise.all(need.map(App.loadGame)).then((games) => {
        if (location.hash !== at) return;
        if (games.every(Boolean)) return route();
        App.toast(App.link.up() ? T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.') : T("This game isn't on this device yet. Connect to the internet once to download it.", 'Dit spel staat nog niet op dit toestel. Maak één keer verbinding met internet om het te downloaden.'));
        S.go('#/');
      });
      return;
    }
    const game = App.byId[head];
    const screen = head === 'friends' && param ? S.screens.friendlink : S.screens[head];
    document.title = (game ? game.name : TITLES[head] || '') + (game || TITLES[head] ? ' · ' : '') + 'Playdeck';
    try {
      if (game && rest[0] === 'levels' && App.levels.has(game)) S.screens.levels(root, game);
      else if (game && rest[0] === 'level' && App.levels.has(game)) {
        const n = Math.max(1, Math.min(App.levels.max(game), parseInt(rest[1], 10) || 1));
        if (n > App.levels.unlocked(game)) { App.toast(T('This level is still locked', 'Dit level is nog op slot')); S.go('#/' + game.id + '/levels'); }
        else S.mount(game, root, App.levels.session(game, n));
      } else if (game && rest[0] === 'sandbox') {
        // a game only played with other devices has no Sandbox (App.tune.hasSandbox): the normal game instead
        if (App.tune.hasSandbox(game)) S.mount(game, root, { mode: 'solo', sandbox: true });
        else { history.replaceState(null, '', location.pathname + location.search + '#/' + game.id); S.mount(game, root); }
      }
      else if (game) S.mount(game, root);
      else if (screen && TITLES[head]) screen(root, param);
      else root.replaceChildren(S.topbar(null, 'home'), S.renderHome());
    } catch (e) {
      console.error('[Playdeck] screen ' + head + ' failed', e);
      root.replaceChildren(S.topbar(null, 'home'), S.renderHome());
    }
  }
  /* A redraw while a finger is down or the page still glides from a swipe stops the glide (scrollTo) and, on iOS,
     paints the fixed tab bar at the old scroll position: it drifts up with the page until the glide ends.
     Late data (scores, votes, suggestions) waits until the page stands still; one redraw then covers them all. */
  let touching = 0, movedAt = 0;
  const waiting = new Set(); // a Set: the same redraw asked for ten times runs once
  const still = () => !touching && performance.now() - movedAt > 180;
  function whenStill(fn) {
    if (still()) return fn();
    if (!waiting.size) (function check() {
      if (!still()) { setTimeout(check, 120); return; }
      const fns = [...waiting]; waiting.clear(); fns.forEach((f) => f());
    })();
    waiting.add(fn);
  }
  addEventListener('touchstart', (e) => { touching = e.touches.length; }, { passive: true, capture: true });
  const lift = (e) => { touching = e.touches.length; movedAt = performance.now(); };
  addEventListener('touchend', lift, { passive: true, capture: true });
  addEventListener('touchcancel', lift, { passive: true, capture: true });
  addEventListener('scroll', () => { movedAt = performance.now(); }, { passive: true, capture: true });
  /** Redraw the home screen (does nothing while a game is open). Waits while the page scrolls, see whenStill. */
  S.render = function () { whenStill(renderNow); };
  function renderNow() {
    if (S.current() || !/^#?\/?$/.test(location.hash)) return;
    const y = scrollY;
    const focus = keepFocus();
    root.classList.add('redraw');
    root.replaceChildren(S.topbar(null, 'home'), S.renderHome());
    S.tabbar.update();
    window.scrollTo(0, y);
    focus();
  }
  /** A redraw replaces the focused button too (late parts of home redraw it): give the same button the focus back. */
  function keepFocus() {
    const old = document.activeElement;
    if (!old || old === document.body || !root.contains(old)) return () => {};
    const sig = (el) => [el.tagName, [...el.classList].filter((c) => c !== 'pad-focus').join(' '), el.dataset.warm || '', el.getAttribute('aria-label') || '', (el.textContent || '').trim().slice(0, 60)].join('|');
    const want = sig(old), byPad = old.classList.contains('pad-focus');
    const same = (scope) => [...scope.querySelectorAll(old.tagName)].filter((el) => sig(el) === want);
    const nth = same(root).indexOf(old);
    return () => {
      if (document.activeElement && document.activeElement !== document.body) return; // the focus already moved on
      const el = same(root)[nth];
      if (!el) return;
      if (byPad) {
        el.classList.add('pad-focus');
        el.addEventListener('blur', () => el.classList.remove('pad-focus'), { once: true });
      }
      el.focus({ preventScroll: true });
      if (byPad && App.input) App.input.showRing(() => (document.activeElement === el ? el : null), 'nav');
    };
  }
  /** Data came in from another device: redraw the home or profile screen, unless a game or dialog is open. */
  S.refresh = function () {
    if (S.current() || document.querySelector('.modal-bg')) return;
    if (/^#\/?(profile|groups$|group\/)/.test(location.hash) && !/^#\/?group\/join\//.test(location.hash)) {
      const at = location.hash;
      whenStill(() => {
        if (location.hash !== at || S.current() || document.querySelector('.modal-bg')) return;
        const y = scrollY; redraw = true; route(); window.scrollTo(0, y);
      });
      return;
    }
    S.render();
  };
  App.go = S.go;

  window.addEventListener('hashchange', route);
  window.addEventListener('online', S.render);
  window.addEventListener('offline', S.render);
  window.addEventListener('scroll', () => { document.querySelectorAll('.topbar').forEach((t) => t.classList.toggle('scrolled', scrollY > 4)); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && !S.current() && !S.welcome.active() && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      // from any tab the search field in the tab bar (js/shell/nav.js), else this screen's own one (credits)
      if (document.body.classList.contains('has-tabs')) { S.findGame(); return; }
      const i = document.querySelector('#app .search input');
      if (i) i.focus();
    }
  });
  /** The home screen's search field in view and focused (the search button in the top bar; the "/" key opens the one in
      the tab bar). Focus in the same tap, so a phone opens its keyboard. */
  S.focusSearch = function () {
    const i = document.querySelector('.home .search input');
    if (!i) return;
    i.closest('.search').scrollIntoView({ block: 'start', behavior: App.reducedMotion() ? 'auto' : 'smooth' });
    i.focus({ preventScroll: true });
  };

  /* ---------- start ---------- */
  S.theme.apply();
  App.ready.then(route).then(() => {
    // the avatar drawings after the first screen and the page load, so they never hold up the start
    if (document.readyState === 'complete') App.profile.loadArt();
    else window.addEventListener('load', () => App.profile.loadArt(), { once: true });
  });

  /* ---------- offline: is everything on this device? ----------
     ask('status') or ask('repair') (fetches what is missing) → Promise<{ total, missing: [urls] }>,
     or null without a service worker. Every start quietly fills any gaps while there is a connection,
     and asks the browser to keep the files (otherwise it may clear them when space runs low). */
  App.offline = {
    supported: () => 'serviceWorker' in navigator && location.protocol !== 'file:',
    async ask(kind) {
      if (!App.offline.supported()) return null;
      const reg = await navigator.serviceWorker.ready;
      const sw = reg.active;
      if (!sw) return null;
      return await new Promise((resolve) => {
        const ch = new MessageChannel();
        const t = setTimeout(() => resolve(null), kind === 'repair' ? 120000 : 10000);
        ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data); };
        sw.postMessage({ offline: kind || 'status' }, [ch.port2]);
      });
    },
  };

  if (App.offline.supported()) {
    navigator.serviceWorker.ready.then(() => {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      if (App.link.up()) setTimeout(() => App.offline.ask('repair').catch(() => {}), 4000);
    });
  }

  /* ---------- updates ----------
     sw.js installs a new version itself (skipWaiting); the page keeps running the old code until a reload.
     S.update: the version this page runs, and a manual check for Settings. */
  let reg = null, pending = false, version = null;
  const swOk = 'serviceWorker' in navigator && location.protocol !== 'file:';
  const askVersion = (sw) => new Promise((resolve) => {
    if (!sw) return resolve(null);
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(null), 1500);
    ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data && e.data.version); };
    sw.postMessage({ type: 'version' }, [ch.port2]);
  });
  const announce = () => {
    if (pending) return;
    pending = true;
    App.toast(T('A new version is ready.', 'Er staat een nieuwe versie klaar.'), Infinity, { label: T('Update', 'Bijwerken'), run: () => location.reload() });
    S.render();
  };
  const watch = (r) => r.addEventListener('updatefound', () => {
    const nw = r.installing;
    nw && nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) announce(); });
  });
  S.update = {
    available: () => swOk,
    pending: () => pending,
    /** Version of the code in this page ('pd-…', 'dev' locally, or null without service worker). */
    version: () => version,
    /** Looks for a new version; resolves to 'new' or 'current'. */
    async check() {
      if (!reg) throw new Error('no service worker');
      if (pending) return 'new';
      await reg.update();
      const nw = reg.installing || reg.waiting;
      if (!nw) return pending ? 'new' : 'current';
      if (nw.state !== 'installed' && nw.state !== 'activated') {
        await new Promise((resolve) => {
          const done = () => { if (nw.state !== 'installing') { nw.removeEventListener('statechange', done); resolve(); } };
          nw.addEventListener('statechange', done);
        });
      }
      return nw.state === 'redundant' ? 'current' : 'new';
    },
  };

  if (swOk) {
    // the controller at startup served this page: that is the version this page runs
    askVersion(navigator.serviceWorker.controller).then((v) => { version = v; });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((r) => {
        reg = r;
        watch(r);
        if (!navigator.serviceWorker.controller) navigator.serviceWorker.ready.then((ready) => askVersion(ready.active)).then((v) => { version = version || v; });
      }).catch((e) => console.warn('[Playdeck] service worker not registered', e));
    });
  }
})(window.App);
