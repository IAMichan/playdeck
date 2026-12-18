/* Community games (game packs): games that are not (yet) part of Playdeck, installed by the player from a file or
   an address. docs/game-packs.md has the format, the protocol and the security model.

   This file is the small part that loads at startup: the list of installed packs (its own IndexedDB database,
   'playdeck-packs', outside the app's storage: works offline; with an account the games and what they saved go to your
   other devices as pack:<id> and packdata:<id>, see js/core/cloud.js), the "Community games" section on the
   home screen and the routes. Installing and playing (js/packs/rules.js, js/packs/ui.js, css/packs.css) load the
   first time they are needed. A pack's code never runs in this page: only in pack.html, a sandboxed frame.

   The starter collection (packs/index.json, see below) is listed next to the installed games so the section is never
   empty; installing one of those goes through the same consent dialog.

   Routes: #/packs (installed games, add a game) and #/pack/<id> (play). A ?pack=<address> link opens #/packs and
   asks to install from that address, with the usual consent dialog. App.config.packs === false turns it all off. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const on = () => !!(App.config && App.config.packs !== false);

  /* ---------- storage: an IndexedDB database of its own ---------- */
  const DB = 'playdeck-packs', STORES = ['packs', 'data'];
  let opening = null;
  function open() {
    if (!self.indexedDB) return Promise.reject(new Error('no IndexedDB'));
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => STORES.forEach((s) => { if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); });
      req.onsuccess = () => { const db = req.result; db.onversionchange = () => { db.close(); opening = null; }; resolve(db); };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    }).catch((e) => { opening = null; throw e; });
    return opening;
  }
  function run(store, mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('aborted'));
    }));
  }
  /** Key in the cloud sync: pack:<id> for the game, packdata:<id> for what it saved. */
  const cloudKey = (s, k) => (s === 'packs' ? 'pack:' : 'packdata:') + k;
  const touch = (s, k) => { if (App.cloud && App.cloud.touch && typeof k === 'string') App.cloud.touch(cloudKey(s, k)); };
  const raw = {
    get: (s, k) => run(s, 'readonly', (o) => o.get(k)),
    set: (s, k, v) => run(s, 'readwrite', (o) => o.put(v, k)),
    del: (s, k) => run(s, 'readwrite', (o) => o.delete(k)),
  };
  const idb = {
    get: raw.get,
    set: (s, k, v) => raw.set(s, k, v).then((r) => { touch(s, k); return r; }),
    del: (s, k) => raw.del(s, k).then((r) => { touch(s, k); return r; }),
    all: (s) => run(s, 'readonly', (o) => o.getAll()),
    keys: (s) => run(s, 'readonly', (o) => o.getAllKeys()),
  };

  /* ---------- the installed packs ---------- */
  let list = null; // null until read from IndexedDB
  let loaded = null;
  const nameOf = (m) => (App.lang === 'nl' && m.name.nl) || m.name.en;
  const descOf = (m) => (App.lang === 'nl' && m.desc.nl) || m.desc.en;
  function load() {
    if (!on()) return Promise.resolve([]);
    loaded = loaded || idb.all('packs').then((all) => {
      list = (all || []).filter((r) => r && r.manifest && r.manifest.name && typeof r.code === 'string')
        .sort((a, b) => nameOf(a.manifest).localeCompare(nameOf(b.manifest), App.locale));
      return list;
    }).catch(() => (list = []));
    return loaded;
  }
  const reload = () => { loaded = null; return load(); };
  const find = (id) => (list || []).find((r) => r.manifest.id === id) || null;

  /** A pack's icon: text (emoji or letters) or a Playdeck icon by name, never markup from the pack. */
  function packIcon(m, cls) {
    const c = App.CATS[m.cat] ? App.CATS[m.cat].color : 'var(--accent)';
    const named = m.icon && Object.hasOwn(App.ICONS, m.icon);
    return h('div', { class: 'gi pack-gi ' + (cls || ''), style: { '--c': c }, 'aria-hidden': 'true' },
      named ? icon(m.icon) : h('span', { class: 'pack-glyph' }, m.icon || nameOf(m).slice(0, 1).toUpperCase()));
  }
  const badge = () => h('span', { class: 'badge pack-badge' }, T('Community', 'Community'));

  /* ---------- installing and playing: loaded on demand ---------- */
  let ui = null, css = null;
  const loadCss = () => css || (css = new Promise((resolve) => {
    const l = h('link', { rel: 'stylesheet', href: 'css/packs.css', 'data-packs': '' });
    l.onload = () => resolve(true);
    l.onerror = () => { css = null; l.remove(); resolve(false); };
    document.head.appendChild(l);
  }));
  function loadUi() {
    if (ui) return ui;
    const js = (src) => new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false; // rules.js before ui.js
      s.onload = () => resolve(true);
      s.onerror = () => { s.remove(); resolve(false); };
      document.head.appendChild(s);
    });
    ui = Promise.all([loadCss(), js('js/packs/rules.js'), js('js/packs/ui.js')]).then((ok) => {
      if (ok.every(Boolean) && S.packsUi) return true;
      ui = null; // try again next time
      return false;
    });
    return ui;
  }
  function lazy(root, go) {
    if (!on()) return S.go('#/');
    if (S.packsUi) return go();
    const at = App.nav.hash();
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    loadUi().then((ok) => {
      if (App.nav.hash() !== at) return;
      if (ok) return go();
      App.toast(T("Community games couldn't be loaded.", 'Communityspellen konden niet geladen worden.'));
      S.go('#/');
    });
  }
  S.screens = S.screens || {};
  S.screens.packs = (root) => lazy(root, () => S.packsUi.packs(root));
  S.screens.pack = (root, id) => lazy(root, () => S.packsUi.pack(root, id));
  S.moreTitles = Object.assign(S.moreTitles || {}, { packs: T('Community games', 'Communityspellen'), pack: T('Community game', 'Communityspel') });

  /* ---------- the starter collection ----------
     Community games by the Playdeck team (packs/<id>/), served with the site as packs/index.json and
     packs/<id>.pack.json (tools/pack.mjs). They are listed in the section so it is never empty; installing one is the
     same as any other pack: the consent dialog, then it runs in the sandboxed frame. Offline or not served: no list. */
  let starters = null, startersP = null;
  const STARTER_FILE = /^[a-z0-9-]{1,40}\.pack\.json$/;
  const textOk = (v) => v && typeof v.en === 'string' && v.en.length <= 160;
  const starterOk = (s) => s && typeof s.file === 'string' && STARTER_FILE.test(s.file) && s.manifest && typeof s.manifest.id === 'string'
    && s.file === s.manifest.id + '.pack.json' && textOk(s.manifest.name) && textOk(s.manifest.desc)
    && typeof s.manifest.author === 'string' && typeof s.manifest.version === 'string' && typeof s.manifest.cat === 'string';
  function loadStarters() {
    if (!on()) return Promise.resolve([]);
    startersP = startersP || fetch('packs/index.json').then((r) => (r.ok ? r.json() : null))
      .then((d) => (starters = d && d.playdeck === 'starters' && Array.isArray(d.packs) ? d.packs.filter(starterOk).slice(0, 24) : []))
      .catch(() => (starters = []));
    return startersP;
  }
  /** The starter games that aren't installed yet. */
  const offers = () => (starters || []).filter((s) => !find(s.manifest.id));
  /** Install a starter game (the consent dialog first). */
  const getStarter = (s) => loadUi().then((ok) => {
    if (ok) return S.packsUi.installStarter(s);
    App.toast(T("Community games couldn't be loaded.", 'Communityspellen konden niet geladen worden.'));
  });

  /* ---------- home screen: Community games ---------- */
  let pending = null;
  S.packs = {
    on, idb, load, reload, find, nameOf, descOf, packIcon, badge, loadStarters, offers, getStarter,
    starters: () => starters || [],
    list: () => list || [],
    /** The address from a ?pack= link, once. */
    takePending() { const u = pending; pending = null; return u; },
    /** How many messages from packs were dropped since the start (tests, docs/game-packs.md). */
    dropped: () => (S.packsUi ? S.packsUi.dropped() : 0),
    /** The section on the home screen: null when packs are off or the list isn't read yet. */
    homeSection() {
      if (!on() || !list) return null;
      const head = h('div', { class: 'section-h' }, h('h2', { id: 'packs-h' }, T('Community games', 'Communityspellen')),
        h('button', { class: 'linkish more', onclick: () => S.go('#/packs') }, list.length ? T('Manage', 'Beheren') : T('Add a game', 'Spel toevoegen'), icon('arrowR')));
      // the installed games first, then the starter games that aren't installed yet
      const more = offers();
      const body = list.length || more.length
        ? h('div', { class: 'shelf-row' },
          list.map((r) => h('button', { class: 'tile pack-tile', onclick: () => S.go('#/pack/' + r.manifest.id) },
            packIcon(r.manifest), h('b', null, nameOf(r.manifest)), h('small', null, T('by ', 'door ') + r.manifest.author), badge())),
          more.map((s) => h('button', { class: 'tile pack-get', title: descOf(s.manifest), onclick: () => getStarter(s) },
            packIcon(s.manifest), h('b', null, nameOf(s.manifest)), h('small', null, T('by ', 'door ') + s.manifest.author),
            h('span', { class: 'badge pack-try' }, icon('download'), T('Get', 'Ophalen')))))
        : h('button', { class: 'pack-invite', onclick: () => S.go('#/packs') }, S.art('dice', 'pack-invite-art'),
          h('span', null, h('b', null, T('Try games made by others', 'Probeer spellen van anderen')),
            h('small', null, T('They run isolated and cannot see your progress.', 'Ze draaien afgeschermd en zien je voortgang niet.'))), icon('arrowR'));
      return h('section', { class: 'shelf pack-shelf', 'aria-labelledby': 'packs-h' }, head, body);
    },
  };

  App.packs = S.packs;

  /* ---------- cloud sync: installed games and their saved values ---------- */
  const PACK_KEY = /^(pack|packdata):(.+)$/;
  if (App.cloud && App.cloud.source) {
    App.cloud.source({
      test: (k) => PACK_KEY.test(k),
      async get(k) { const m = PACK_KEY.exec(k); const v = await raw.get(m[1] === 'pack' ? 'packs' : 'data', m[2]); return v == null ? null : v; },
      async set(k, v) { const m = PACK_KEY.exec(k), s = m[1] === 'pack' ? 'packs' : 'data'; if (v == null) await raw.del(s, m[2]); else await raw.set(s, m[2], v); },
      async keys() {
        if (!self.indexedDB) return [];
        const [p, d] = await Promise.all([idb.keys('packs'), idb.keys('data')]);
        return p.filter((k) => typeof k === 'string').map((k) => 'pack:' + k).concat(d.filter((k) => typeof k === 'string').map((k) => 'packdata:' + k));
      },
    });
    App.cloud.onRemote((keys) => {
      if (keys.some((k) => k.startsWith('pack:'))) reload().then(() => { if (S.refresh) S.refresh(); });
    });
  }

  /* ---------- start ---------- */
  // ?pack=<address>: open the install screen for it (the same consent as always). Removed from the address at once.
  const params = new URLSearchParams(location.search);
  if (params.has('pack')) {
    const u = params.get('pack');
    params.delete('pack');
    const q = params.toString();
    if (on()) pending = u;
    // the query alone in the real address (the app on an iPhone home screen keeps its screen in App.nav, js/boot.js)
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + window.location.hash);
    if (on()) App.nav.replace('#/packs');
  }
  // the home section (with its styles) once the list is read
  if (on()) App.ready.then(() => Promise.all([load(), loadCss(), loadStarters()])).then(() => { if (S.render) S.render(); });
})(window.App);
