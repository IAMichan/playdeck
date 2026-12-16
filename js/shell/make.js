/* Make & Gallery: build your own puzzles, levels and maps, test them, publish them, and play what others made.
   Routes: #/make (start, your drafts and published creations) · #/make/<game> (new draft) · #/edit/<draft>
           #/test/<draft> (play your draft) · #/gallery[/<game>] · #/c/<code> (one creation; ~... = carried in the link)
           #/play/<code> (play it) · #/build[/<project>[/play]] (Build with AI, loaded on demand from js/builder/)
           #/my/<project> (a game made with AI that the player put in "My games", the section on the home screen)
   The editor and the check come from the game (game.create, see js/core/creator.js). */
(function (App) {
  'use strict';
  const { h, icon, T } = App;
  const S = App.shell;
  const C = App.creator;
  const PR = App.progress;
  S.screens = S.screens || {};

  let cleanup = null;
  S.makeCleanup = () => { if (cleanup) { const c = cleanup; cleanup = null; try { c(); } catch (e) { console.error(e); } } };

  /* ---------- #/build: Build with AI ----------
     The chat, the studio and their styles (js/builder/*.js, css/builder.css) load the first time one of these
     routes opens, so they cost nothing at startup. */
  let builder = null;
  S.loadBuilder = function () {
    if (builder) return builder;
    const css = new Promise((resolve) => {
      if (document.querySelector('link[data-builder]')) return resolve(true);
      const l = h('link', { rel: 'stylesheet', href: 'css/builder.css', 'data-builder': '' });
      l.onload = () => resolve(true);
      l.onerror = () => resolve(false);
      document.head.appendChild(l);
    });
    const js = (src) => new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false; // api.js before studio.js
      s.onload = () => resolve(true);
      s.onerror = () => { s.remove(); resolve(false); };
      document.head.appendChild(s);
    });
    builder = Promise.all([css, js('js/builder/api.js'), js('js/builder/studio.js')]).then((ok) => {
      if (ok.every(Boolean) && S.builder) return true;
      builder = null; // try again next time
      return false;
    });
    return builder;
  };
  S.screens.build = function (root, param) {
    if (S.builder) return S.builder.screen(root, param);
    const at = location.hash;
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    S.loadBuilder().then((ok) => {
      if (location.hash !== at) return;
      if (ok) return S.builder.screen(root, param);
      App.toast(App.link.up() ? T("Build with AI couldn't be loaded.", 'Bouwen met AI kon niet geladen worden.') : T('Connect to the internet once to use Build with AI.', 'Maak één keer verbinding met internet om Bouwen met AI te gebruiken.'));
      S.go('#/make');
    });
  };

  /* ---------- #/my/<id> and the home section "My games" ----------
     Games made with Build with AI that the player added with "Add to my games" in the studio. They run in the same
     sandboxed player (sandbox.html); the list comes from build:index, so the home screen doesn't load the builder. */
  S.screens.my = function (root, param) {
    if (!param) { S.go('#/'); return; }
    if (S.builder) return S.builder.mine(root, param);
    const at = location.hash;
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    S.loadBuilder().then((ok) => {
      if (location.hash !== at) return;
      if (ok) return S.builder.mine(root, param);
      App.toast(T("This game couldn't be loaded. Connect to the internet once and try again.", 'Dit spel kon niet geladen worden. Maak één keer verbinding met internet en probeer het opnieuw.'));
      S.go('#/');
    });
  };
  S.moreTitles = Object.assign(S.moreTitles || {}, { my: T('My games', 'Mijn spellen') });
  const TILE_COLORS = ['var(--p-yellow)', 'var(--p-red)', 'var(--p-blue)', 'var(--p-green)', 'var(--p-purple)', 'var(--p-orange)', 'var(--p-teal)', 'var(--p-pink)'];
  /** An <img> src for the icon the player chose (r.art, js/builder/api.js), or null. Always an image, never markup in
      the page, so nothing in an SVG can run. */
  function artSrc(art) {
    if (!art || typeof art.data !== 'string') return null;
    if (art.type === 'img') return /^data:image\/(?:jpeg|png|webp);base64,/.test(art.data) ? art.data : null;
    if (art.type === 'svg') return /^<svg\b/.test(art.data) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.data) : null;
    return null;
  }
  /** The picture of a game made with AI: the icon the player chose, else its emoji (as text), else its first letter,
      on a colour of its own. */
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
    /** The section on the home screen, or null when the player has no games there. */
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

  const KIND = {
    unique: () => T('Puzzle with exactly one solution', 'Puzzel met precies één oplossing'),
    beaten: () => T('Map you must beat yourself first', 'Kaart die je eerst zelf uitspeelt'),
    valid: () => T('Your own content', 'Je eigen inhoud'),
  };
  /* Games made with Build with AI (js/builder/) are in the gallery too, as game 'ai': their HTML comes from the
     server (sk_ai_game) and plays in the builder's sandbox. */
  const isAI = (r) => !!r && r.game === 'ai';
  const AI_NAME = () => T('Made with AI', 'Gemaakt met AI');
  const known = (r) => isAI(r) || (!!r && !!App.byId[r.game] && C.has(App.byId[r.game]));
  const gameName = (r) => isAI(r) ? AI_NAME() : App.byId[r.game].name;
  /** The icon of an AI game in the gallery (data.art, checked with the game: server/migrations/2026-12-ai-gallery-icon.sql). */
  const aiArt = (data, cls) => {
    const art = data && data.art;
    if (art && art.type === 'emoji' && typeof art.data === 'string') return h('span', { class: 'mk-ai-ic emoji ' + (cls || ''), 'aria-hidden': 'true' }, art.data);
    const src = artSrc(art && art.type === 'svg' ? art : null);
    return src ? h('img', { class: 'mk-ai-art ' + (cls || ''), src, alt: '', draggable: 'false' }) : null;
  };
  const rowIcon = (r) => isAI(r) ? aiArt(r.data) || h('span', { class: 'mk-ai-ic' }, S.art('sparkle', null, '#F2C641')) : S.gameIcon(App.byId[r.game]);
  const SORTS = () => [['trending', T('Trending', 'Trending')], ['rated', T('Best rated', 'Best beoordeeld')], ['likes', T('Most liked', 'Meeste likes')], ['played', T('Most played', 'Meest gespeeld')], ['new', T('Newest', 'Nieuwste')]];
  const section = (title, ...kids) => h('section', { class: 'pg-sec' }, title ? h('h2', { class: 'pg-h' }, title) : null, ...kids);
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000);
    if (s < 3600) return T(Math.max(1, Math.round(s / 60)) + ' min ago', Math.max(1, Math.round(s / 60)) + ' min geleden');
    if (s < 86400) return T(Math.round(s / 3600) + ' h ago', Math.round(s / 3600) + ' uur geleden');
    const d = Math.round(s / 86400);
    return d < 30 ? T(d + (d === 1 ? ' day ago' : ' days ago'), d + (d === 1 ? ' dag geleden' : ' dagen geleden')) : new Date(t).toLocaleDateString(App.locale);
  };
  /** Small picture of a creation: the game's own thumbnail, else its icon. */
  function thumb(game, data, cls) {
    if (!game) { const art = aiArt(data); return h('div', { class: 'mk-thumb ai ' + (art ? 'has-art ' : '') + (cls || '') }, art || S.art('sparkle', null, '#F2C641')); }
    let svg = null;
    try { svg = game.create.thumb && data ? game.create.thumb(data) : null; } catch (e) { svg = null; }
    return svg ? h('div', { class: 'mk-thumb ' + (cls || '') }, App.svg(svg, null, '0 0 48 48')) : h('div', { class: 'mk-thumb icon ' + (cls || '') }, S.gameIcon(game));
  }
  const summary = (game, data) => { if (!game) return ''; try { return game.create.summary ? game.create.summary(data) || '' : ''; } catch (e) { return ''; } };
  const stat = (ic, n, label) => h('span', { class: 'mk-stat', title: label, 'aria-label': n + ' ' + label }, icon(ic), String(n || 0));
  const errorText = S.makeError = (e) => {
    const m = String((e && e.message) || '');
    if (/sign in required/.test(m)) return T('Sign in to do this.', 'Log in om dit te doen.');
    if (/too many/.test(m)) return T('You published a lot today. Try again tomorrow.', 'Je hebt vandaag al veel gepubliceerd. Probeer het morgen weer.');
    if (/not found/.test(m)) return T('This creation no longer exists.', 'Deze creatie bestaat niet meer.');
    if (/offline|Failed to fetch|NetworkError/.test(m)) return T('No connection to the server.', 'Geen verbinding met de server.');
    return T('Something went wrong. Please try again.', 'Er ging iets mis. Probeer het opnieuw.');
  };
  /** Sign in first (publishing is for signed-in players): explains why, then opens the sign-in dialog. */
  function needSignIn(what) {
    App.modal((close) => [
      S.art('star', 'ico-art'),
      h('h2', null, T('Sign in to publish', 'Log in om te publiceren')),
      h('p', { class: 'sub' }, what || T('Everyone can play what is in the gallery, but only signed-in players can publish there. That keeps it fun and free of spam.', 'Iedereen kan spelen wat in de galerij staat, maar alleen ingelogde spelers kunnen daar publiceren. Zo blijft het leuk en vrij van spam.')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: close }, T('Not now', 'Niet nu')),
        h('button', { class: 'btn primary', onclick: () => { close(); App.cloud.login(); } }, icon('user'), T('Sign in', 'Inloggen'))),
    ]);
  }

  /** Lazy loading (js/core/loader.js): the editor, check and thumbnails live in the game files. When some of these
      games aren't loaded yet, show "Loading…", load them and call again(); returns true while that happens. */
  function waitFor(root, ids, again) {
    const need = [...new Set(ids)].filter((id) => App.byId[id] && App.loaded && !App.loaded(App.byId[id]));
    if (!need.length) return false;
    const at = location.hash;
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    Promise.all(need.map(App.loadGame)).then((games) => {
      if (location.hash !== at) return;
      if (games.every(Boolean)) return again();
      App.toast(App.link.up() ? T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.') : T("This game isn't on this device yet. Connect to the internet once to download it.", 'Dit spel staat nog niet op dit toestel. Maak één keer verbinding met internet om het te downloaden.'));
      S.go(at.startsWith('#/make') ? '#/' : '#/make');
    });
    return true;
  }
  /** The two ways to make something: a brand-new game with AI (#/build), or your own puzzle, level or map for one of
      the games (the list further down). */
  function paths(games) {
    const ai = (App.store.get('build:index', []) || []).length;
    const bubble = (cls, text) => h('span', { class: 'mk-bubble ' + cls }, text);
    return h('div', { class: 'mk-paths' },
      h('button', { class: 'mk-path ai', onclick: () => S.go('#/build') },
        h('span', { class: 'mk-path-top' }, S.art('sparkle', 'mk-path-art', '#231F2A'), h('span', { class: 'mk-path-tag' }, T('New', 'Nieuw'))),
        h('small', { class: 'mk-path-kicker' }, T('A brand-new game', 'Een heel nieuw spel')),
        h('b', { class: 'mk-path-title' }, T('Build it with AI', 'Bouw het met AI')),
        h('span', { class: 'mk-path-text' }, T('Describe your idea in a chat, or photograph a drawing. The AI makes a game that didn\'t exist yet, and you change it until it\'s just right.', 'Beschrijf je idee in een chat, of maak een foto van een tekening. De AI maakt een spel dat nog niet bestond, en jij past het aan tot het precies goed is.')),
        h('span', { class: 'mk-chat', 'aria-hidden': 'true' },
          bubble('me', T('A frog that jumps from leaf to leaf', 'Een kikker die van blad naar blad springt')),
          bubble('ai', T('Done! Play version 1', 'Klaar! Speel versie 1'))),
        h('span', { class: 'mk-path-foot' },
          h('span', { class: 'mk-path-cta' }, T('Start with AI', 'Start met AI'), icon('play')),
          ai ? h('small', null, ai === 1 ? T('1 game made', '1 spel gemaakt') : T(ai + ' games made', ai + ' spellen gemaakt')) : null)),
      h('button', { class: 'mk-path remix', onclick: () => S.go('#/studio') },
        h('span', { class: 'mk-path-top' }, S.art('plus', 'mk-path-art', '#D6453D'), h('span', { class: 'mk-path-tag' }, T('Fast', 'Snel'))),
        h('small', { class: 'mk-path-kicker' }, T('Code or wrap any game', 'Codeer of verpak elk spel')),
        h('b', { class: 'mk-path-title' }, T('Game Studio', 'Spelstudio')),
        h('span', { class: 'mk-path-text' }, T('Start from a Playdeck template or paste existing HTML/JS code. The Playdeck harness wraps right around it, ready to play and share as a pack.', 'Start met een Playdeck-sjabloon of plak bestaande HTML/JS-code. Het Playdeck-harnas gaat er direct omheen, klaar om te spelen en delen als pack.')),
        h('span', { class: 'mk-path-foot' }, h('span', { class: 'mk-path-cta' }, T('Open Studio', 'Open Studio'), icon('play')))),
      h('button', { class: 'mk-path remix', onclick: () => { const el = document.getElementById('mk-pick'); if (el) el.scrollIntoView({ behavior: App.reducedMotion() ? 'auto' : 'smooth' }); } },
        h('span', { class: 'mk-path-top' }, h('span', { class: 'mk-path-icons', 'aria-hidden': 'true' }, games.slice(0, 3).map((g) => S.gameIcon(g)))),
        h('small', { class: 'mk-path-kicker' }, T('Your own version of a game', 'Je eigen versie van een spel')),
        h('b', { class: 'mk-path-title' }, T('Puzzles, levels and maps', 'Puzzels, levels en kaarten')),
        h('span', { class: 'mk-path-text' }, T(`Pick one of ${games.length} games and design your own puzzle or level. Test it, share it with a link or publish it in the gallery.`, `Kies een van de ${games.length} spellen en ontwerp je eigen puzzel of level. Test hem, deel hem met een link of publiceer hem in de galerij.`)),
        h('span', { class: 'mk-path-foot' }, h('span', { class: 'mk-path-cta' }, T('Pick a game', 'Kies een spel'), icon('back', 'down')))));
  }
  /** Load these games quietly, then call done (for lists that fill in later, like the gallery). */
  const ensure = (ids) => Promise.all([...new Set(ids)].filter((id) => App.byId[id] && App.loaded && !App.loaded(App.byId[id])).map(App.loadGame));

  /* ---------- #/make ---------- */
  S.screens.make = function (root, param) {
    if (param) {
      const game = App.byId[param];
      if (!game || !C.has(game)) { S.go('#/make'); return; }
      return startDraft(root, game);
    }
    if (waitFor(root, C.drafts().map((d) => d.game), () => S.screens.make(root, param))) return;
    const games = C.games();
    const drafts = C.drafts();
    const mine = h('div', { class: 'mk-list' });
    const body = [
      paths(games),
      lotwBlock(),
      drafts.length ? section(T('Your drafts', 'Je concepten'), h('div', { class: 'mk-list' }, drafts.map((d) => draftRow(d)))) : null,
      section(T('Published in the gallery', 'Gepubliceerd in de galerij'), mine, C.online.canPublish() && S.makerPushRow ? S.makerPushRow() : null), // js/shell/grow.js
      h('section', { class: 'pg-sec', id: 'mk-pick' },
        h('h2', { class: 'pg-h' }, T('Your own version of a game', 'Je eigen versie van een spel')),
        h('p', { class: 'pg-note mk-pick-note' }, T('Pick a game and design your own puzzle, level or map for it. Playdeck checks that it works: logic puzzles must have exactly one solution, and maps must be beaten by you first.', 'Kies een spel en ontwerp er je eigen puzzel, level of kaart voor. Playdeck controleert of hij werkt: logicapuzzels moeten precies één oplossing hebben en kaarten moet je eerst zelf uitspelen.')),
        h('div', { class: 'mk-games' }, games.map((g) => h('button', { class: 'mk-game', onclick: () => S.go('#/make/' + g.id) },
          S.gameIcon(g), h('div', null, h('b', null, g.name), h('small', null, KIND[g.create.check]())), icon('plus', 'chev'))))),
    ];
    S.page(root, T('Make', 'Maken'), T('A new game, or your own version of one', 'Een nieuw spel, of je eigen versie van een spel'), body);
    // published creations come from the server
    if (!C.online.enabled()) mine.appendChild(S.placeholder({ art: 'wifi', text: T('Offline: your published creations show up here when you are connected.', 'Offline: je gepubliceerde creaties verschijnen hier zodra je verbonden bent.') }));
    else if (!C.online.canPublish()) mine.appendChild(S.placeholder({ art: 'user', color: '#3A78C9', text: T('Sign in to publish in the gallery. You can already make, test and share creations with a link.', 'Log in om in de galerij te publiceren. Maken, testen en delen met een link kan al.'),
      actions: h('button', { class: 'btn sm', onclick: () => App.cloud.login() }, T('Sign in', 'Inloggen')) }));
    else {
      mine.appendChild(h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
      C.online.mine().then((rows) => {
        mine.replaceChildren();
        const list = (rows || []).filter((r) => isAI(r) || App.byId[r.game]);
        if (!list.length) mine.appendChild(S.placeholder({ art: 'star', title: T('Nothing published yet', 'Nog niets gepubliceerd'),
          text: T('Make a puzzle, level or map and share it in the gallery. Your creations and how often they are played show up here.', 'Maak een puzzel, level of kaart en deel hem in de galerij. Je creaties en hoe vaak ze gespeeld worden verschijnen hier.'),
          actions: h('button', { class: 'btn sm primary', onclick: () => document.getElementById('mk-pick').scrollIntoView({ behavior: 'smooth', block: 'start' }) }, icon('plus'), T('Make something', 'Iets maken')) }));
        list.forEach((r) => mine.appendChild(h('button', { class: 'mk-row', onclick: () => S.go('#/c/' + r.code) },
          rowIcon(r),
          h('div', { class: 'mk-row-main' }, h('b', null, r.title), h('small', null, gameName(r) + ' · ' + ago(r.created_at) + (r.hidden ? T(' · hidden after reports', ' · verborgen na meldingen') : ''))),
          h('div', { class: 'mk-stats' }, stat('play', r.plays, T('played', 'gespeeld')), stat('check', r.finishes, T('finished', 'uitgespeeld')), r.ratings ? stat('starFill', r.rating, T('stars on average', 'sterren gemiddeld')) : null, stat('star', r.likes, 'likes')))));
      }).catch((e) => { mine.replaceChildren(S.placeholder({ art: 'x', alert: true, text: errorText(e) })); });
    }
  };
  function draftRow(d) {
    const game = App.byId[d.game];
    const res = C.check(game, d);
    const pub = d.published && d.published.hash === C.fingerprint(d.data);
    const state = pub ? ['pub', T('Published', 'Gepubliceerd')] : res.ok ? ['ok', T('Ready to publish', 'Klaar om te publiceren')] : ['wip', T('In progress', 'Mee bezig')];
    return h('div', { class: 'mk-row' },
      thumb(game, d.data),
      h('button', { class: 'mk-row-main linkcard', onclick: () => S.go('#/edit/' + d.id) },
        h('b', null, d.title || T('Untitled', 'Zonder naam')),
        h('small', null, game.name + ' · ' + ago(d.updated))),
      h('span', { class: 'mk-chip ' + state[0] }, state[1]),
      h('button', { class: 'icon-btn', 'aria-label': T('Delete draft', 'Concept verwijderen'), title: T('Delete', 'Verwijderen'), onclick: () => confirmDelete(d, () => S.go('#/make')) }, icon('x')));
  }
  function confirmDelete(d, done) {
    App.modal((close) => [
      h('h2', null, T('Delete this draft?', 'Dit concept verwijderen?')),
      h('p', { class: 'sub' }, T('It is gone from this device. What you already published stays in the gallery.', 'Het verdwijnt van dit toestel. Wat je al publiceerde blijft in de galerij.')),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
        h('button', { class: 'btn danger', onclick: () => { C.deleteDraft(d.id); close(); done(); } }, T('Delete', 'Verwijderen'))),
    ]);
  }
  function startDraft(root, game) {
    const sizes = game.create.sizes;
    if (!sizes || !sizes.length) { const d = C.newDraft(game); history.replaceState(null, '', '#/edit/' + d.id); S.go('#/edit/' + d.id); return; }
    S.page(root, game.name, T('New creation', 'Nieuwe creatie'), [
      section(T('Pick a size to start with', 'Kies een formaat om mee te beginnen'),
        h('div', { class: 'mk-sizes' }, sizes.map(([v, label]) => h('button', { class: 'btn block lg', onclick: () => { const d = C.newDraft(game, v); history.replaceState(null, '', '#/make'); S.go('#/edit/' + d.id); } }, label)))),
    ], { back: () => S.go('#/make') });
  }

  /* ---------- #/edit/<draft> ---------- */
  S.screens.edit = function (root, id) {
    const d = C.draft(id);
    const game = d && App.byId[d.game];
    if (!d || !game || !C.has(game)) { App.toast(T('This draft no longer exists', 'Dit concept bestaat niet meer')); S.go('#/make'); return; }
    if (waitFor(root, [d.game], () => S.screens.edit(root, id))) return;
    App.injectCss(game.id, game.css);
    if (game.create.css) App.injectCss(game.id + ':create', game.create.css);

    const title = h('input', { class: 'input mk-title', id: 'mk-name', value: d.title || '', maxlength: 40, placeholder: T('Name of your creation', 'Naam van je creatie'),
      oninput: () => { d.title = title.value; changed(false); } });
    const stage = h('div', { class: 'stage mk-stage' });
    const checklist = h('ul', { class: 'mk-check', 'aria-live': 'polite' });
    const oks = h('ul', { class: 'mk-oks' });
    const count = h('span', { class: 'mk-count' });
    const meter = h('i');
    const testBtn = h('button', { class: 'btn', onclick: () => { flush(); S.go('#/test/' + d.id); } }, icon('play'), T('Test', 'Testen'));
    const linkBtn = h('button', { class: 'btn', onclick: () => shareLink() }, icon('share'), T('Share link', 'Deel link'));
    const pubBtn = h('button', { class: 'btn primary lg block', onclick: () => publish() }, icon('globe'), T('Publish', 'Publiceren'));
    const pubNote = h('p', { class: 'pg-note mk-pubnote' });

    // the workbench: the game's editor on the left, and beside it (below it on a phone) one card with the name, the
    // check and what you can do with it once everything is fine
    S.page(root, T('Editor', 'Editor'), game.name, [
      h('div', { class: 'mk-bench' },
        stage,
        h('aside', { class: 'mk-aside' },
          h('section', { class: 'mk-box' },
            h('div', { class: 'mk-box-game' }, S.gameIcon(game), h('div', null, h('small', null, KIND[game.create.check]()), h('b', null, game.name))),
            h('label', { class: 'mk-label', for: 'mk-name' }, T('Name', 'Naam')),
            title),
          h('section', { class: 'mk-box mk-panel' },
            h('div', { class: 'mk-panel-head' }, h('h2', { class: 'mk-label' }, T('Check', 'Controle')), count),
            h('span', { class: 'mk-meter' }, meter),
            checklist,
            oks,
            pubNote,
            h('div', { class: 'mk-actions' }, pubBtn, h('div', { class: 'mk-actions-2' }, testBtn, linkBtn))))),
    ], {
      back: () => { flush(); S.go('#/make'); },
      actions: h('button', { class: 'icon-btn', 'aria-label': T('Delete draft', 'Concept verwijderen'), title: T('Delete', 'Verwijderen'), onclick: () => confirmDelete(d, () => S.go('#/make')) }, icon('x')),
    });

    root.querySelector('.page-wrap').classList.add('mk-wide'); // room for a board with its tools beside it
    root.querySelector('.topbar').classList.add('mk-top');
    let ctx = null, saveT = null, checkT = null, last = null;
    const listeners = [];
    function mountEditor() {
      if (ctx) ctx._cleanup();
      listeners.length = 0;
      stage.replaceChildren();
      ctx = App.makeContext(game, stage, { session: { mode: 'edit', probe: true }, restart: mountEditor, finish: () => {} });
      const ed = Object.assign(ctx, {
        data: d.data,
        /** Call after every change to ed.data. */
        change() { changed(true); },
        /** Replace all data (a new size, say) and rebuild the editor. */
        reset(data) { d.data = data; changed(true); mountEditor(); },
        onCheck(fn) { listeners.push(fn); if (last) fn(last); },
        /* building blocks so every editor looks the same (css/shell.css, .mk-*):
           panel: a card of tools with a small heading; tools: buttons in an even grid; hint: a line of explanation */
        panel(heading, ...kids) { return h('section', { class: 'mk-tool' }, heading ? h('h3', { class: 'mk-tool-h' }, heading) : null, ...kids); },
        tools(...btns) { return h('div', { class: 'mk-tools' }, ...btns); },
        hint(text) { return h('p', { class: 'mk-hint' }, text); },
      });
      try { game.create.editor(stage, ed); }
      catch (e) { console.error('[Playdeck] create.editor of ' + game.id, e); stage.replaceChildren(S.placeholder({ big: true, alert: true, art: 'x', text: T('The editor could not start.', 'De editor kon niet starten.') })); }
    }
    function changed(dataChanged) {
      clearTimeout(saveT); saveT = setTimeout(flush, 300);
      clearTimeout(checkT); checkT = setTimeout(runCheck, dataChanged ? 350 : 120);
    }
    function flush() { clearTimeout(saveT); if (C.draft(d.id)) C.saveDraft(d); }
    function runCheck() {
      last = C.check(game, d);
      // what still needs work as rows (errors first), what is fine as small chips underneath
      const open = last.items.filter((it) => it.state !== 'ok').sort((a, b) => (a.state === 'fail' ? 0 : 1) - (b.state === 'fail' ? 0 : 1));
      const done = last.items.filter((it) => it.state === 'ok');
      checklist.replaceChildren(...open.map((it) => h('li', { class: 'mk-ci ' + it.state },
        h('span', { class: 'mk-ci-ico' }, icon(it.state === 'todo' ? 'clock' : 'x')),
        h('div', null, h('b', null, it.label), it.msg ? h('small', null, it.msg) : null))));
      checklist.hidden = !open.length;
      oks.replaceChildren(...done.map((it) => h('li', { class: 'mk-ci ok' }, icon('check'), h('b', null, it.label))));
      count.textContent = done.length + '/' + last.items.length;
      count.classList.toggle('all', last.ok);
      meter.style.width = (100 * done.length) / last.items.length + '%';
      const pub = d.published && d.published.hash === C.fingerprint(d.data);
      pubBtn.disabled = !last.ok || !!pub;
      linkBtn.disabled = !last.ok;
      pubNote.textContent = pub ? T('Published. Change something to publish a new version.', 'Gepubliceerd. Verander iets om een nieuwe versie te publiceren.')
        : last.ok ? (C.online.canPublish() ? T('Everything checks out. Publish it in the gallery, or share it with a link.', 'Alles klopt. Publiceer hem in de galerij, of deel hem met een link.') : T('Everything checks out. Share it with a link; sign in to publish it in the gallery.', 'Alles klopt. Deel hem met een link; log in om hem in de galerij te publiceren.'))
          : '';
      pubNote.hidden = !pubNote.textContent;
      listeners.forEach((fn) => { try { fn(last); } catch (e) { console.error(e); } });
    }
    function shareLink() {
      flush();
      if (!C.check(game, d).ok) return;
      const url = C.link(game, d);
      App.share({ title: d.title, text: T(`Can you solve "${d.title}"? I made it myself in Playdeck.`, `Kun jij "${d.title}" oplossen? Zelf gemaakt in Playdeck.`), url });
    }
    async function publish() {
      flush();
      const res = C.check(game, d);
      if (!res.ok) return;
      if (!C.online.enabled()) { App.toast(T('You are offline', 'Je bent offline')); return; }
      if (!C.online.canPublish()) { needSignIn(); return; }
      pubBtn.disabled = true;
      try {
        const proof = C.proofFor(d);
        const r = await C.online.publish(game, d, proof ? { score: proof.score == null ? null : proof.score } : null);
        d.published = { code: r.code, at: Date.now(), hash: C.fingerprint(d.data) };
        C.saveDraft(d);
        App.sfx.win(); App.confetti();
        App.toast(T('Published in the gallery', 'Gepubliceerd in de galerij'));
        S.go('#/c/' + r.code);
      } catch (e) {
        pubBtn.disabled = false;
        App.toast(errorText(e));
      }
    }
    cleanup = () => { flush(); clearTimeout(checkT); if (ctx) ctx._cleanup(); };
    mountEditor();
    runCheck();
  };

  /* ---------- #/test/<draft>: play your own draft; finishing it is the proof for 'beaten' ---------- */
  S.screens.test = function (root, id) {
    const d = C.draft(id);
    const game = d && App.byId[d.game];
    if (!d || !game) { S.go('#/make'); return; }
    if (waitFor(root, [d.game], () => S.screens.test(root, id))) return;
    const errors = (() => { try { return game.create.validate(d.data) || []; } catch (e) { return ['?']; } })();
    if (errors.length) { App.toast(T('Fix the rules first', 'Los eerst de regels op')); S.go('#/edit/' + id); return; }
    const hash = C.fingerprint(d.data);
    S.mount(game, root, C.session(game, { data: d.data, title: d.title }, {
      test: true,
      options: options(game, d.data),
      onFinish(o) {
        const win = o.win !== false;
        if (win) { d.proof = { hash, win: true, score: o.score == null ? null : o.score, at: Date.now() }; C.saveDraft(d); App.sfx.win(); App.confetti(); }
        else App.sfx.lose();
        App.modal((close) => [
          S.art(win ? 'trophy' : 'x', 'ico-art'),
          h('h2', null, win ? T('You beat it', 'Uitgespeeld') : T('Not this time', 'Deze keer niet')),
          h('p', { class: 'sub' }, win ? (game.create.check === 'beaten' ? T('That is the proof it can be done: you can publish it now.', 'Dat is het bewijs dat het kan: je kunt hem nu publiceren.') : T('It plays well. Back to the editor to finish it.', 'Hij speelt goed. Terug naar de editor om hem af te maken.'))
            : T('Try again, or change it in the editor.', 'Probeer het nog eens, of pas hem aan in de editor.')),
          o.score != null && game.score ? h('div', { class: 'stats' }, h('div', null, h('span', null, T('Score', 'Score')), h('b', null, PR.formatScore(game, o.score)))) : null,
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: () => { close(); S.remount(); } }, icon('restart'), T('Again', 'Opnieuw')),
            h('button', { class: 'btn primary', onclick: () => { close(); S.go('#/edit/' + id); } }, icon('pencil'), T('Editor', 'Editor'))),
        ], { dismiss: false });
      },
    }));
  };
  const options = (game, data) => { try { return game.create.options ? game.create.options(data) || {} : {}; } catch (e) { return {}; } };

  /* ---------- the level of the week (js/shell/votes.js): from the cache at once, refreshed in the background ---------- */
  const weekLabel = (w) => T('Week of ', 'Week van ') + new Date(w + 'T12:00:00').toLocaleDateString(App.locale, { day: 'numeric', month: 'long' });
  function lotwBlock() {
    const slot = h('div', { class: 'lotw-slot' });
    const draw = () => {
      const L = App.votes && App.votes.lotw, cur = L && L.current(), past = L ? L.archive() : [];
      if (!cur && !past.length) return slot.replaceChildren();
      const game = cur && App.byId[cur.game];
      if (game && !App.loaded(game)) ensure([game.id]).then(() => { if (slot.isConnected && App.loaded(game)) draw(); });
      const done = L.done();
      slot.replaceChildren(h('section', { class: 'lotw', 'aria-label': T('Level of the week', 'Level van de week') },
        cur ? h('div', { class: 'lotw-top' }, h('h2', { class: 'lotw-h' }, icon('trophy'), T('Level of the week', 'Level van de week')), h('small', null, weekLabel(cur.week))) : null,
        cur ? h('button', { class: 'lotw-main', onclick: () => { cache[cur.code] = cache[cur.code] || cur; S.go('#/c/' + cur.code); } },
          App.loaded(game) ? thumb(game, cur.data) : h('div', { class: 'mk-thumb icon' }, S.gameIcon(game)),
          h('span', { class: 'lotw-body' },
            h('b', null, cur.title),
            h('small', null, game.name + T(' · by ', ' · door ') + cur.author),
            S.ratingLine(cur.rating, +cur.ratings || 0),
            h('span', { class: 'lotw-xp' + (done ? ' done' : '') }, done ? T('You finished it this week', 'Je hebt hem deze week uitgespeeld') : T(`Finish it this week: +${PR.LOTW_XP} XP`, `Speel hem deze week uit: +${PR.LOTW_XP} XP`))),
          icon('arrowR', 'chev')) : null,
        past.length ? h('details', { class: 'lotw-past' }, h('summary', null, T('Previous weeks', 'Vorige weken')),
          h('ul', null, past.map((a) => h('li', null, h('button', { class: 'lotw-row', onclick: () => S.go('#/c/' + a.code) },
            S.gameIcon(App.byId[a.game]),
            h('span', null, h('b', null, a.title), h('small', null, weekLabel(a.week) + ' · ' + App.byId[a.game].name + T(' · by ', ' · door ') + a.author))))))) : null));
    };
    draw();
    // js/shell/votes.js loads while idle after the start: when it is not there yet, load it now
    (App.votes ? Promise.resolve(true) : App.loadScript('js/shell/votes.js')).then((ok) => ok && App.votes && App.votes.lotw.refresh())
      .then((changed) => { if (slot.isConnected && (changed || !slot.childElementCount)) draw(); });
    return slot;
  }

  /* ---------- #/gallery[/<game>] ---------- */
  S.screens.gallery = function (root, param) {
    const filter = param === 'ai' || (param && App.byId[param] && C.has(App.byId[param])) ? param : '';
    let sort = App.store.get('gallerySort', 'trending');
    let offset = 0, busy = false;
    const grid = h('div', { class: 'mk-grid' });
    const more = h('button', { class: 'btn block', hidden: true, onclick: () => load(false) }, T('Load more', 'Meer laden'));
    const games = C.games();
    const pick = h('select', { class: 'input mk-filter', 'aria-label': T('Game', 'Spel'), onchange: () => S.go('#/gallery' + (pick.value ? '/' + pick.value : '')) },
      h('option', { value: '' }, T('All games', 'Alle spellen')),
      h('option', { value: 'ai', selected: filter === 'ai' }, AI_NAME()),
      games.map((g) => h('option', { value: g.id, selected: g.id === filter }, g.name)));
    S.page(root, T('Gallery', 'Galerij'), T('Made by players', 'Gemaakt door spelers'), [
      lotwBlock(),
      h('div', { class: 'mk-bar' }, S.seg(SORTS(), sort, (v) => { sort = v; App.store.set('gallerySort', v); load(true); }), pick),
      grid, more,
    ], { actions: h('button', { class: 'btn sm primary', onclick: () => S.go('#/make') }, icon('plus'), T('Make', 'Maken')) });

    function load(reset) {
      if (busy) return;
      if (reset) { offset = 0; grid.replaceChildren(); }
      if (!C.online.enabled()) {
        grid.replaceChildren(S.placeholder({ big: true, art: 'wifi', title: T('You are offline', 'Je bent offline'), text: T('The gallery needs a connection. You can still make and test your own creations.', 'De galerij heeft een verbinding nodig. Zelf maken en testen kan wel.'),
          actions: h('button', { class: 'btn', onclick: () => S.go('#/make') }, T('Make something', 'Iets maken')) }));
        return;
      }
      busy = true; more.hidden = true;
      if (!offset) grid.replaceChildren(h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
      C.online.gallery(sort, filter, offset).then((rows) => {
        const list = (rows || []).filter(known);
        return ensure(list.map((r) => r.game)).then(() => list.filter((r) => isAI(r) || App.loaded(App.byId[r.game]))).then((list) => {
        if (!offset) grid.replaceChildren();
        list.forEach((r, i) => grid.appendChild(card(r, i)));
        if (!offset && !list.length) grid.appendChild(S.placeholder({ big: true, art: 'star', title: T('Nothing here yet', 'Hier staat nog niets'), text: T('Be the first! Make a puzzle, level or map and share it here.', 'Wees de eerste! Maak een puzzel, level of kaart en deel hem hier.'),
          actions: h('button', { class: 'btn primary', onclick: () => S.go(filter === 'ai' ? '#/build' : filter ? '#/make/' + filter : '#/make') }, icon('plus'), T('Make one', 'Maak er een')) }));
        offset += (rows || []).length;
        more.hidden = (rows || []).length < 24;
        });
      }).catch((e) => { grid.replaceChildren(S.placeholder({ big: true, alert: true, art: 'x', text: errorText(e), actions: h('button', { class: 'btn', onclick: () => load(true) }, T('Try again', 'Opnieuw proberen')) })); })
        .finally(() => { busy = false; });
    }
    function card(r, i) {
      const game = isAI(r) ? null : App.byId[r.game];
      return h('button', { class: 'mk-card', style: { animationDelay: Math.min(i * 25, 300) + 'ms' }, onclick: () => { cache[r.code] = r; S.go('#/c/' + r.code); } },
        thumb(game, r.data),
        h('div', { class: 'mk-card-body' },
          h('b', null, r.title),
          h('small', null, gameName(r) + (summary(game, r.data) ? ' · ' + summary(game, r.data) : '')),
          h('span', { class: 'mk-author' }, App.profile.avatar(r.avatar, 20), r.author),
          S.ratingLine ? S.ratingLine(r.rating, +r.ratings || 0) : null,
          h('div', { class: 'mk-stats' }, stat('play', r.plays, T('played', 'gespeeld')), stat('check', r.finishes, T('finished', 'uitgespeeld')), stat('star', r.likes, 'likes'))));
    }
    load(true);
  };
  const cache = {}; // code → row from the gallery, so the detail screen shows right away

  /* ---------- #/c/<code> ---------- */
  S.screens.c = function (root, code) {
    code = decodeURIComponent(code || '');
    if (code.startsWith('~')) return showLocal(root, code);
    const box = h('div');
    S.page(root, T('Creation', 'Creatie'), null, [box], { back: () => S.go('#/gallery') });
    if (known(cache[code])) render(cache[code], null);
    else box.replaceChildren(h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
    if (!C.online.enabled()) { if (!cache[code]) box.replaceChildren(S.placeholder({ big: true, art: 'wifi', title: T('You are offline', 'Je bent offline'), text: T('Opening a creation from the gallery needs a connection.', 'Een creatie uit de galerij openen heeft een verbinding nodig.') })); return; }
    const g0 = cache[code] && (isAI(cache[code]) ? C.AI : App.byId[cache[code].game]);
    C.online.get(code, g0).then((c) => {
      if (!known(c)) { box.replaceChildren(S.placeholder({ big: true, art: 'x', text: T('This creation no longer exists.', 'Deze creatie bestaat niet meer.'), actions: h('button', { class: 'btn', onclick: () => S.go('#/gallery') }, T('To the gallery', 'Naar de galerij')) })); return; }
      cache[code] = c;
      if (!g0 && (isAI(c) || App.byId[c.game].score)) return C.online.get(code, isAI(c) ? C.AI : App.byId[c.game]).then((c2) => { cache[code] = c2 || c; render(cache[code], null); return loadMe(); });
      render(c, null);
      return loadMe();
    }).catch((e) => { if (!cache[code]) box.replaceChildren(S.placeholder({ big: true, alert: true, art: 'x', text: errorText(e) })); });
    function loadMe() {
      if (!(App.cloud && App.cloud.available())) return;
      return C.online.me(code).then((me) => { if (box.isConnected) render(cache[code], me); }).catch(() => {});
    }

    function render(c, me) {
      const ai = isAI(c);
      const game = ai ? null : App.byId[c.game];
      const fmt = (v) => ai ? String(v) : PR.formatScore(game, v);
      if (!ai && !App.loaded(game)) { App.loadGame(game).then((g) => { if (g && box.isConnected) render(c, me); }); return; }
      if (ai && !S.builder) { S.loadBuilder().then((ok) => { if (ok && box.isConnected) render(c, me); }); return; } // its badges and remix
      const likes = h('span', null, String(c.likes || 0));
      let liked = !!(me && me.liked);
      const likeBtn = h('button', { class: 'btn' + (liked ? ' on' : ''), 'aria-pressed': String(liked), onclick: async () => {
        if (!C.online.enabled()) return;
        liked = !liked;
        likeBtn.classList.toggle('on', liked); likeBtn.setAttribute('aria-pressed', String(liked));
        likes.textContent = String(Math.max(0, (+likes.textContent || 0) + (liked ? 1 : -1)));
        try { const r = await C.online.like(code, liked); likes.textContent = String(r.likes); c.likes = r.likes; App.sfx.tap(); }
        catch (e) { App.toast(errorText(e)); }
      } }, icon(liked ? 'starFill' : 'star'), T('Like', 'Like'), likes);
      const pct = c.plays ? Math.round((c.finishes / c.plays) * 100) : null;
      const board = Array.isArray(c.board) ? c.board : null;
      // ratings: only on a server that has them (sk_creation_get then returns 'ratings'), and only after playing it
      const rated = c.ratings !== undefined && S.rateBox;
      const ratingEl = h('b', null, c.ratings ? Number(c.rating).toFixed(1) + ' (' + c.ratings + ')' : '–');
      const tagsEl = h('div', null, rated ? S.tagChips(c.tags) : null);
      const lotwNow = App.votes && App.votes.lotw.current();
      box.replaceChildren(...[ // replaceChildren would show a null as the text "null"
        h('div', { class: 'mk-detail' },
          thumb(game, c.data, 'lg'),
          h('div', { class: 'mk-detail-main' },
            h('h1', { class: 'mk-h1' }, c.title),
            h('p', { class: 'sub' }, gameName(c) + (summary(game, c.data) ? ' · ' + summary(game, c.data) : '')),
            h('p', { class: 'mk-author' }, App.profile.avatar(c.avatar, 20), T('Made by ', 'Gemaakt door ') + c.author + ' · ' + ago(c.created_at)),
            lotwNow && lotwNow.code === code ? h('p', { class: 'lotw-badge' }, icon('trophy'), T('Level of the week', 'Level van de week') + (App.votes.lotw.done() ? T(' · finished', ' · uitgespeeld') : T(` · +${PR.LOTW_XP} XP the first time this week`, ` · +${PR.LOTW_XP} XP de eerste keer deze week`))) : null,
            ai ? S.builder.tested(c.proof) : null,
            c.hidden ? h('p', { class: 'pg-note warn' }, T('Hidden from the gallery after reports. The team will take a look.', 'Verborgen uit de galerij na meldingen. Het team kijkt ernaar.')) : null)),
        h('div', { class: 'stats mk-detail-stats' },
          h('div', null, h('span', null, T('Played', 'Gespeeld')), h('b', null, String(c.plays || 0))),
          h('div', null, h('span', null, T('Finished', 'Uitgespeeld')), h('b', null, String(c.finishes || 0) + (pct != null ? ' (' + pct + '%)' : ''))),
          rated ? h('div', null, h('span', null, T('Rating', 'Beoordeling')), ratingEl) : null,
          h('div', null, h('span', null, 'Likes'), h('b', null, String(c.likes || 0)))),
        tagsEl,
        me && me.finished ? h('p', { class: 'pg-note' }, icon('check'), ' ', T('You finished this one', 'Jij hebt deze uitgespeeld') + (me.score != null && (ai || game.score) ? ' · ' + fmt(me.score) : '')) : null,
        h('div', { class: 'actions mk-actions' },
          h('button', { class: 'btn primary lg', onclick: () => S.go('#/play/' + code) }, icon('play'), T('Play', 'Spelen')),
          likeBtn,
          h('button', { class: 'btn', onclick: () => App.share({ title: c.title, text: T(`Play "${c.title}" in Playdeck, made by ${c.author}`, `Speel "${c.title}" in Playdeck, gemaakt door ${c.author}`), url: location.origin + location.pathname + '#/c/' + code }) }, icon('share'), T('Share', 'Delen'))),
        rated && me ? (me.played ? S.rateBox(me, (stars, tags) => C.online.rate(code, stars, tags), (r) => {
          if (!r) return;
          Object.assign(c, { rating: r.rating, ratings: r.ratings, tags: r.tags });
          ratingEl.textContent = r.ratings ? Number(r.rating).toFixed(1) + ' (' + r.ratings + ')' : '–';
          tagsEl.replaceChildren(S.tagChips(r.tags) || '');
        }) : h('p', { class: 'pg-note' }, T('Play it to rate it.', 'Speel hem om hem te beoordelen.'))) : null,
        board && board.length ? section(T('Leaderboard', 'Ranglijst'), h('ol', { class: 'mk-board' }, board.map((b, i) => h('li', null, h('span', { class: 'rk' }, String(i + 1)), App.profile.avatar(b.avatar, 20), h('b', null, b.name), h('span', { class: 'sc' }, fmt(b.score)))))) : null,
        h('div', { class: 'mk-foot' },
          h('button', { class: 'linkish', onclick: () => ai ? S.builder.remixShared(c) : S.go('#/edit/' + C.remix(game, c.data, c.title).id) }, icon('copy'), T('Make your own version', 'Maak je eigen versie')),
          me && me.mine ? h('button', { class: 'linkish danger', onclick: () => removeOwn(code) }, icon('x'), T('Remove from gallery', 'Uit de galerij halen'))
            : C.reported(code) ? h('span', { class: 'pg-note' }, T('You reported this', 'Je hebt dit gemeld'))
              : h('button', { class: 'linkish', onclick: () => report(code) }, icon('flag'), T('Report', 'Melden'))),
      ].filter(Boolean));
    }
  };
  function report(code) {
    if (!C.online.enabled()) { App.toast(T('You are offline', 'Je bent offline')); return; }
    const reasons = [['offensive', T('Offensive name or text', 'Aanstootgevende naam of tekst')], ['broken', T('Does not work or cannot be solved', 'Werkt niet of is niet op te lossen')], ['spam', 'Spam'], ['other', T('Something else', 'Iets anders')]];
    App.modal((close) => [
      h('h2', null, T('Report this creation', 'Deze creatie melden')),
      h('p', { class: 'sub' }, T('After reports from several signed-in players it disappears from the gallery until the team has looked at it.', 'Na meldingen van meerdere ingelogde spelers verdwijnt hij uit de galerij tot het team ernaar heeft gekeken.')),
      h('div', { class: 'actions col' }, reasons.map(([v, label]) => h('button', { class: 'btn block', onclick: async () => {
        close();
        try { await C.online.report(code, v); C.setReported(code); App.toast(T('Thanks, reported', 'Bedankt, gemeld')); S.go('#/c/' + code); }
        catch (e) { App.toast(errorText(e)); }
      } }, label))),
    ]);
  }
  function removeOwn(code) {
    App.modal((close) => [
      h('h2', null, T('Remove from the gallery?', 'Uit de galerij halen?')),
      h('p', { class: 'sub' }, T('Nobody can play it anymore, also not with a link. Your draft on this device stays.', 'Niemand kan hem dan nog spelen, ook niet via een link. Je concept op dit toestel blijft.')),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
        h('button', { class: 'btn danger', onclick: async () => {
          close();
          try { await C.online.remove(code); delete cache[code]; App.toast(T('Removed', 'Verwijderd')); S.go('#/make'); }
          catch (e) { App.toast(errorText(e)); }
        } }, T('Remove', 'Verwijderen'))),
    ]);
  }
  /** A creation carried in the link itself: not in the gallery, so no counts or likes. */
  function showLocal(root, code) {
    const c = C.fromLink(code);
    if (!c) {
      S.page(root, T('Creation', 'Creatie'), null, [S.placeholder({ big: true, alert: true, art: 'x', text: T('This link is invalid or damaged.', 'Deze link klopt niet of is beschadigd.'), actions: h('button', { class: 'btn', onclick: () => S.go('#/gallery') }, T('To the gallery', 'Naar de galerij')) })]);
      return;
    }
    const game = App.byId[c.game];
    if (game && waitFor(root, [c.game], () => showLocal(root, code))) return;
    if (!game || !C.has(game)) { S.go('#/gallery'); return; }
    const check = C.check(game, { title: c.title, data: c.data, proof: null });
    // a link can be made by hand: only the rules and the solution count; 'beaten' cannot be proven from a link
    const broken = check.items.some((i) => i.state === 'fail' && i.id !== 'title');
    S.page(root, T('Creation', 'Creatie'), null, [
      h('div', { class: 'mk-detail' },
        thumb(game, c.data, 'lg'),
        h('div', { class: 'mk-detail-main' },
          h('h1', { class: 'mk-h1' }, c.title || T('Untitled', 'Zonder naam')),
          h('p', { class: 'sub' }, game.name + (summary(game, c.data) ? ' · ' + summary(game, c.data) : '')),
          c.author ? h('p', { class: 'mk-author' }, T('Shared by ', 'Gedeeld door ') + c.author) : null,
          h('p', { class: 'pg-note' }, T('Shared with a link, not in the gallery.', 'Gedeeld met een link, niet in de galerij.')))),
      broken ? h('p', { class: 'pg-note warn' }, T('This creation does not pass the check: ', 'Deze creatie komt niet door de controle: ') + check.items.filter((i) => i.state === 'fail').map((i) => i.msg).join(' ')) : null,
      h('div', { class: 'actions mk-actions' },
        h('button', { class: 'btn primary lg', disabled: broken, onclick: () => { localPlay = c; S.go('#/play/' + code); } }, icon('play'), T('Play', 'Spelen'))),
      h('div', { class: 'mk-foot' }, h('button', { class: 'linkish', onclick: () => { const d = C.remix(game, c.data, c.title); S.go('#/edit/' + d.id); } }, icon('copy'), T('Make your own version', 'Maak je eigen versie'))),
    ], { back: () => S.go('#/gallery') });
  }
  let localPlay = null;

  /* ---------- #/play/<code> ---------- */
  S.screens.play = function (root, code) {
    code = decodeURIComponent(code || '');
    const local = code.startsWith('~') ? (localPlay && C.fromLink(code)) || C.fromLink(code) : null;
    const c = local || cache[code];
    if (!c || !c.data) {
      if (code.startsWith('~')) { S.go('#/c/' + code); return; }
      // opened directly: fetch it first
      if (!C.online.enabled()) { S.go('#/c/' + code); return; }
      root.replaceChildren(h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
      C.online.get(code).then((x) => { if (x && x.data) { cache[code] = x; S.screens.play(root, code); } else S.go('#/c/' + code); }).catch(() => S.go('#/c/' + code));
      return;
    }
    if (isAI(c)) return playAI(root, c, code);
    const game = App.byId[c.game];
    if (!game || !C.has(game)) { S.go('#/gallery'); return; }
    if (waitFor(root, [c.game], () => S.screens.play(root, code))) return;
    // a link carries the creation itself and can be made by hand: play it only when it passes the check
    if (local && C.check(game, { title: c.title || '--', data: c.data }).items.some((i) => i.state === 'fail')) { S.go('#/c/' + code); return; }
    if (!local && C.online.enabled()) C.online.play(code).catch(() => {});
    S.mount(game, root, C.session(game, { data: c.data, title: c.title, author: c.author }, {
      options: options(game, c.data),
      onFinish(o, ctx) { finishCustom(game, ctx, o, c, local ? null : code); },
    }));
  };

  /** An AI game from the gallery: the builder's player (loaded on demand) runs its HTML from the server. */
  function playAI(root, c, code) {
    const at = location.hash;
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    Promise.all([S.loadBuilder(), C.online.aiGame(code)]).then(([ok, g]) => {
      if (location.hash !== at) return;
      if (!ok || !g || !g.html) throw new Error(ok ? 'not found' : 'offline');
      S.builder.playShared(root, c, g.html, code);
    }).catch((e) => {
      if (location.hash !== at) return;
      App.toast(errorText(e));
      S.go('#/c/' + code);
    });
  }

  /** The end of a round of someone's creation: XP like a normal round, the result to the gallery, and a like. */
  function finishCustom(game, ctx, o, c, code) {
    const hasScore = game.score && o.score != null;
    const win = o.win === undefined && hasScore ? true : !!o.win;
    // the level of the week: a bonus the first time you finish it in its week (js/shell/votes.js)
    const lotw = !!(win && code && App.votes && App.votes.lotw.claim(code));
    const prog = PR.record({ game: game.id, mode: 'custom', win, score: o.score, hints: o.hints || 0, options: o.options, lotw });
    S.meta.played(game.id, win);
    if (win) { App.sfx.win(); App.confetti(); App.vibrate([10, 40, 10]); } else App.sfx.lose();
    if (win && code && C.online.enabled()) C.online.finish(code, game, hasScore ? o.score : null).catch(() => {});
    // rate it right away, on a server that has ratings (its data then carries 'ratings'), with your earlier rating filled in
    let rate = null;
    if (code && c.ratings !== undefined && S.rateBox && C.online.enabled()) {
      rate = S.rateBox(null, (stars, tags) => C.online.rate(code, stars, tags), (r) => { if (r && cache[code]) Object.assign(cache[code], { rating: r.rating, ratings: r.ratings, tags: r.tags }); });
      C.online.me(code).then((m) => { if (m && rate.isConnected) rate.set(m); }).catch(() => {});
    }
    App.modal((close) => [
      S.art(win ? 'trophy' : 'x', 'ico-art'),
      h('h2', null, win ? T('Solved!', 'Gelukt!') : T('Not this time', 'Deze keer niet')),
      h('p', { class: 'sub' }, '"' + c.title + '"' + (c.author ? T(' by ', ' van ') + c.author : '')),
      o.text ? h('p', { class: 'sub', html: o.text }) : null,
      hasScore ? h('div', { class: 'stats' }, h('div', null, h('span', null, T('Score', 'Score')), h('b', null, PR.formatScore(game, o.score)))) : null,
      S.xpBar ? S.xpBar(prog) : null,
      lotw ? h('p', { class: 'sub lotw-note' }, icon('trophy'), T(`Level of the week: includes a bonus of +${PR.LOTW_XP} XP`, `Level van de week: inclusief een bonus van +${PR.LOTW_XP} XP`)) : null,
      prog.newAch && prog.newAch.length ? h('div', { class: 'ach-new' }, prog.newAch.map((a) => h('div', { class: 'ach-chip' }, S.medal(a.icon || 'medal'), h('div', null, h('b', null, a.name), h('small', null, a.desc))))) : null,
      S.stickerLine ? S.stickerLine(prog) : null, // sticker book (js/shell/results.js)
      rate,
      win && c.data && C.has(game) ? h('button', { class: 'linkish gw-remix', onclick: () => { close(); S.go('#/edit/' + C.remix(game, c.data, c.title).id); } }, icon('copy'), T('Make your own version', 'Maak je eigen versie')) : null,
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => { close(); S.remount(); } }, icon('restart'), T('Again', 'Opnieuw')),
        h('button', { class: 'btn primary', onclick: () => { close(); S.go(code ? '#/c/' + code : '#/gallery'); } }, code ? T('Like or share', 'Liken of delen') : T('Gallery', 'Galerij'))),
    ], { dismiss: false });
  }
})(window.App);
