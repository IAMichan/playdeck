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
  const TITLES = { daily: T('Daily', 'Dagelijks'), duel: 'Duel', profile: T('Profile', 'Profiel'), group: T('Group', 'Groep'), groups: T('Groups', 'Groepen'), achievements: T('Achievements', 'Prestaties'), friends: T('Friends', 'Vrienden'), party: T('Game night', 'Spelavond'), nearby: T('Nearby', 'Dichtbij'), online: 'Online', join: 'Online', turns: T('At your pace', 'Op je gemak'), turn: T('At your pace', 'Op je gemak'), settings: T('Settings', 'Instellingen'), changelog: T('What\'s new', 'Wat is nieuw'), credits: 'Credits',
    together: T('Together', 'Samen'), make: T('Make', 'Maken'), edit: 'Editor', test: T('Test', 'Testen'), gallery: T('Gallery', 'Galerij'), c: T('Creation', 'Creatie'), play: T('Creation', 'Creatie'),
    build: T('Build with AI', 'Bouwen met AI'), tournament: T('Tournament', 'Toernooi'), replay: T('Replay', 'Herhaling'), relay: 'AirDrop',
    event: T('Weekly event', 'Weekevenement'), stats: T('Statistics', 'Statistieken'), stickers: T('Sticker book', 'Stickerboek'), tv: T('Big screen', 'Groot scherm'), watch: T('Watch', 'Meekijken') };
  Object.assign(TITLES, S.moreTitles); // screens that add their own routes (js/shell/packs.js)
  S.go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  // redraw of the same screen: #app.redraw stops the entry animations replaying (a flicker), see css/app.css
  let redraw = false;
  let countedHash = null;
  function route() {
    if (S.update && S.update.atRoute()) return; // a new version is ready: load it on the way to a calm screen
    root.classList.toggle('redraw', redraw);
    redraw = false;
    wasScrolled = null;
    routeTo();
    syncScrolled();
    S.tabbar.update();
  }
  function routeTo() {
    const old = App.legacy.route(location.hash); // links with old Dutch ids keep working
    if (old) history.replaceState(null, '', location.pathname + location.search + old);
    const path = location.hash.replace(/^#\/?/, '');
    const [head, ...rest] = path.split('/');
    const param = rest.join('/') || null;
    leaveHome();
    S.unmount();
    S.lobbyCleanup && S.lobbyCleanup();
    S.turnsCleanup && S.turnsCleanup();
    S.makeCleanup && S.makeCleanup();
    S.buildCleanup && S.buildCleanup();
    S.studioCleanup && S.studioCleanup();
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
      else showHome();
      if (!game && location.hash !== countedHash) App.usage.screen(screen && TITLES[head] ? head : 'home'); // once, not per redraw
      countedHash = location.hash;
    } catch (e) {
      console.error('[Playdeck] screen ' + head + ' failed', e);
      root.replaceChildren(S.topbar(null, 'home'), S.renderHome());
    }
  }
  /* Home keeps its place: back from a game (or another tab) lands where you were, not at the top.
     The game you opened is the anchor: it comes back at the same height on the screen, also when home has grown
     above it in the meantime (the game now under Continue playing). Without one (a link, the daily card) the
     scroll position itself comes back. Late parts of home can still move things after the first draw, so the place is
     set again on each redraw for a moment, until you scroll yourself. */
  let onHome = false, homeY = 0, anchor = null, settling = false, settleTimer = 0, clicked = null;
  addEventListener('click', (e) => { clicked = e.target instanceof Element ? e.target.closest('[data-warm]') : null; }, { capture: true });
  /** The tiles for one game, apart from those in Continue playing (a row that changes with every game played). */
  const tilesFor = (id, inRecent) => [...root.querySelectorAll('[data-warm]')].filter((el) => el.dataset.warm === id && !!el.closest('.recent-box') === inRecent);
  function leaveHome() {
    if (!onHome) return;
    onHome = false;
    const el = clicked && root.contains(clicked) ? clicked : null;
    anchor = null;
    if (el) {
      const inRecent = !!el.closest('.recent-box');
      anchor = { id: el.dataset.warm, inRecent, nth: tilesFor(el.dataset.warm, inRecent).indexOf(el), top: el.getBoundingClientRect().top };
    }
  }
  function showHome() {
    root.replaceChildren(S.topbar(null, 'home'), S.renderHome());
    onHome = true;
    settling = homeY > 0 || !!anchor;
    clearTimeout(settleTimer);
    if (settling) settleTimer = setTimeout(settled, 2500);
    toHomePlace();
  }
  function toHomePlace() {
    if (!settling) return;
    let y = homeY;
    const el = anchor && tilesFor(anchor.id, anchor.inRecent)[anchor.nth];
    if (el) y = scrollY + el.getBoundingClientRect().top - anchor.top;
    window.scrollTo(0, Math.max(0, y));
  }
  function settled() {
    if (!settling) return;
    settling = false;
    clearTimeout(settleTimer);
    if (onHome) homeY = scrollY;
  }
  addEventListener('wheel', settled, { passive: true, capture: true });
  addEventListener('pointerdown', settled, { passive: true, capture: true });
  addEventListener('touchmove', settled, { passive: true, capture: true });
  addEventListener('keydown', (e) => { if (/^(Arrow|Page|Home$|End$| $)/.test(e.key)) settled(); }, { capture: true });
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
  let wasScrolled = null;
  function syncScrolled() {
    const s = scrollY > 4;
    if (s === wasScrolled) return;
    wasScrolled = s;
    document.querySelectorAll('.topbar').forEach((t) => t.classList.toggle('scrolled', s));
  }
  addEventListener('scroll', () => {
    movedAt = performance.now();
    if (onHome && !settling) homeY = scrollY;
    syncScrolled();
  }, { passive: true, capture: true });
  /** Redraw the home screen (does nothing while a game is open). Coalesces rapid calls from idle loaders
      into one animation frame and waits while the page scrolls (see whenStill). */
  let renderQueued = false;
  S.render = function () {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      whenStill(renderNow);
    });
  };
  function renderNow() {
    if (S.current() || !/^#?\/?$/.test(location.hash)) return;
    const y = scrollY;
    const focus = keepFocus();
    root.classList.add('redraw');
    root.replaceChildren(S.topbar(null, 'home'), S.renderHome());
    S.tabbar.update();
    window.scrollTo(0, y);
    toHomePlace();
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
  window.addEventListener('keydown', (e) => {
    const typingNow = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    const isCmdK = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey;
    if ((isCmdK || (e.key === '/' && !typingNow)) && !S.current() && !S.welcome.active()) {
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
     sw.js installs a new version itself; the page runs the old code until a reload. The browser only looks for one
     when a page opens, so the page also looks when it comes back into view, when the connection returns and every
     half hour (quietCheck). A new version is noticed by updatefound or controllerchange, and loads by itself at a
     calm moment: before the first tap after a start or return (never in the background), or on the way to a calm screen.
     During a game, lobby, editor or dialog a toast with an Update button waits instead. */
  let reg = null, pending = false, version = null, lastCheck = 0, touched = false;
  const swOk = 'serviceWorker' in navigator && location.protocol !== 'file:';
  const startCtl = swOk ? navigator.serviceWorker.controller : null;
  const askVersion = (sw) => new Promise((resolve) => {
    if (!sw) return resolve(null);
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(null), 1500);
    ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data && e.data.version); };
    sw.postMessage({ type: 'version' }, [ch.port2]);
  });
  // screens without anything to lose: a reload there only shows the same screen in the new version
  const CALM = new Set(['', 'settings', 'changelog', 'credits', 'stats', 'achievements', 'stickers', 'event', 'profile', 'groups', 'together', 'daily']);
  const calmAt = (hash) => {
    const [head, ...rest] = (hash || '').replace(/^#\/?/, '').split('/');
    return CALM.has(head) && (head !== 'daily' || !rest.length);
  };
  const typing = () => document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const calmNow = () => calmAt(location.hash) && !S.current() && !S.welcome.active() && !document.querySelector('.modal-bg') && !typing();
  /** Reloads into the new version; the page that opens says so (updated() below). */
  const apply = () => {
    try { sessionStorage.setItem('pd-updated', '1'); } catch (_err) { /* no sessionStorage: no message after the reload */ }
    location.reload();
  };
  /** iPhone and iPad keep an allowed camera or microphone only while the page is open (js/core/clip.js): a reload asks
      again. While the player records them in replays (for all games or for one), a new version waits for the Update
      button, or for the next start of the app, which asks again anyway. */
  const keepsMedia = () => {
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios) return false;
    if (App.store.get('clip:cam', false) || App.store.get('clip:mic', false)) return true;
    try {
      const pre = App.store.PREFIX + 'clip:';
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(pre) && /^(cam|mic):/.test(k.slice(pre.length)) && localStorage.getItem(k) === 'true') return true;
      }
    } catch (_err) { /* no localStorage: nothing per game */ }
    return false;
  };
  /** Loads the new version now; at most once a minute, so a version that doesn't take can never keep reloading. */
  const reload = () => {
    if (keepsMedia()) return false;
    try {
      if (Date.now() - (+sessionStorage.getItem('pd-update-reload') || 0) < 60000) return false;
      sessionStorage.setItem('pd-update-reload', String(Date.now()));
    } catch (_err) { /* no sessionStorage: reload anyway */ }
    apply();
    return true;
  };
  /** Opened by an update (apply): a message with a link to the changelog, also after a reload nobody saw coming. */
  const updated = () => {
    try {
      if (!sessionStorage.getItem('pd-updated')) return;
      sessionStorage.removeItem('pd-updated');
    } catch (_err) { return; }
    App.toast(T('Playdeck has been updated. See what changed.', 'Playdeck is bijgewerkt. Zie hier wat er veranderd is.'), 10000,
      { label: T("What's new", 'Wat is nieuw'), run: () => S.go('#/changelog') });
  };
  let prompted = false;
  /** The toast with the Update button, once. */
  const prompt = () => {
    if (prompted) return;
    prompted = true;
    App.toast(T('A new version is ready.', 'Er staat een nieuwe versie klaar.'), Infinity, { label: T('Update', 'Bijwerken'), run: apply });
    S.render();
  };
  const announce = () => {
    if (pending) return;
    pending = true;
    window.dispatchEvent(new Event('pd-update')); // Settings shows its Update button (settings.js)
    // Never reload in the background: iOS freezes a hidden app (above all one on the Home Screen), and a reload then
    // gets its page but none of its styles and scripts, which stays that way when the player comes back. The update
    // waits until the app is in view again (visibilitychange below).
    if (document.visibilityState === 'hidden') return;
    // nobody tapped yet (just started or back in view): load it straight away
    if (!touched && calmNow() && reload()) return;
    prompt();
  };
  /** A new worker: announce it once it is active (sw.js activates it right after installing). Not on 'installed': a
      reload then still gets its page from the old worker, so it opens the old version, says it was updated and
      finds the same new version again. Not the first install. */
  const track = (nw) => {
    if (!nw || !navigator.serviceWorker.controller) return;
    const done = () => { if (nw.state === 'activated') announce(); };
    nw.addEventListener('statechange', done);
    done();
  };
  S.update = {
    available: () => swOk,
    pending: () => pending,
    /** Version of the code in this page ('pd-…', 'dev' locally, or null without service worker). */
    version: () => version,
    /** Looks for a new version; resolves to 'new' or 'current'. */
    async check() {
      if (!reg) throw new Error('no service worker');
      if (pending) return 'new';
      lastCheck = Date.now();
      await reg.update();
      const nw = reg.installing || reg.waiting;
      if (!nw) return pending ? 'new' : 'current';
      if (nw.state === 'installing') {
        await new Promise((resolve) => {
          const done = () => { if (nw.state !== 'installing') { nw.removeEventListener('statechange', done); resolve(); } };
          nw.addEventListener('statechange', done);
        });
      }
      return nw.state === 'redundant' && !pending ? 'current' : 'new';
    },
    /** Loads the new version now (the Update buttons). */
    apply,
    /** On the way to another screen (route() above): load a waiting version there if that screen is calm. */
    atRoute: () => pending && calmAt(location.hash) && !document.querySelector('.modal-bg') && reload(),
  };
  /** A check in the background, at most once per minGap; a failing one (offline, server away) waits for the next. */
  const quietCheck = (minGap) => {
    if (!reg || pending || !App.link.up() || Date.now() - lastCheck < minGap) return;
    S.update.check().catch(() => {});
  };

  if (swOk) {
    // the controller at startup served this page: that is the version this page runs
    askVersion(startCtl).then((v) => { version = version || v; });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!startCtl) return; // the first install taking over this page: the same version
      askVersion(navigator.serviceWorker.controller).then((v) => { if (v && version && v !== version) announce(); });
    });
    const tap = () => { touched = true; };
    addEventListener('pointerdown', tap, { capture: true, passive: true });
    addEventListener('keydown', tap, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') return; // no reload in the background (see announce)
      // back in view: what is waiting loads first, before the player starts something; else its Update button
      if (pending && calmNow() && reload()) return;
      if (pending) prompt();
      touched = false; // a version found in the next moments loads straight away too, until the first tap
      quietCheck(5 * 60000);
    });
    addEventListener('online', () => quietCheck(60000));
    setInterval(() => { if (document.visibilityState === 'visible') quietCheck(25 * 60000); }, 30 * 60000);
    window.addEventListener('load', () => {
      setTimeout(updated, 600); // after the start screen has settled
      // updateViaCache 'none': the scripts sw.js imports are checked too, never taken from the browser's HTTP cache
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
        reg = r;
        lastCheck = Date.now(); // registering just looked for a new sw.js
        r.addEventListener('updatefound', () => track(r.installing));
        track(r.installing || r.waiting);
        if (!startCtl) navigator.serviceWorker.ready.then((ready) => askVersion(ready.active)).then((v) => { version = version || v; });
      }).catch((e) => console.warn('[Playdeck] service worker not registered', e));
    });
  }
})(window.App);
