/* Build with AI, the screens. Loaded lazily (S.loadBuilder in js/shell/make.js) with js/builder/api.js and
   css/builder.css, the first time someone opens one of these routes:
     #/build              start: describe a game (or photograph a drawing), ideas, your games
     #/build/<id>         the studio: chat on the left (a tab on phones), the game on the right, versions
     #/build/<id>/play    the game on the whole screen
     #/my/<id>            the copy in "My games" (home screen), with XP for a finished round (route in js/shell/make.js)
   Games run in sandbox.html (served at /sandbox) inside <iframe sandbox="allow-scripts …"> (no same origin, no network); the page talks to
   it with postMessage only (see the comment in sandbox.html). */
(function (App) {
  'use strict';
  const { h, icon, T } = App;
  const S = App.shell;
  const B = App.builder;

  Object.assign(App.ICONS, {
    send: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    widen: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
    narrow: '<path d="M3 12h7M21 12h-7M6 8l4 4-4 4M18 8l-4 4 4 4"/>',
    more: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
    chat: '<path d="M4.5 5.5h15a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17.5h-1A1.5 1.5 0 0 1 3 16V7a1.5 1.5 0 0 1 1.5-1.5z"/>',
    gamepad: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="18" cy="14" r="1"/>',
    layers: '<path d="M12 3.5l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1-2-2z"/>',
    chevR: '<path d="M9.5 6l6 6-6 6"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/>',
  });

  let cleanup = null;
  S.buildCleanup = () => { if (cleanup) { const c = cleanup; cleanup = null; try { c(); } catch (e) { console.error(e); } } };
  const coarse = () => matchMedia('(pointer: coarse)').matches;
  const wide = () => matchMedia('(min-width: 900px)').matches;
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 45) return T('just now', 'zojuist');
    if (s < 3600) return T(Math.max(1, Math.round(s / 60)) + ' min ago', Math.max(1, Math.round(s / 60)) + ' min geleden');
    if (s < 86400) return T(Math.round(s / 3600) + ' h ago', Math.round(s / 3600) + ' uur geleden');
    return new Date(t).toLocaleDateString(App.locale, { day: 'numeric', month: 'long' });
  };
  const slug = (s) => (s || 'game').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'game';
  /** A coloured tile with the game's icon (B.setArt) or first letter, so every project is recognisable in a list. */
  const COLORS = ['var(--p-yellow)', 'var(--p-red)', 'var(--p-blue)', 'var(--p-green)', 'var(--p-purple)', 'var(--p-orange)', 'var(--p-teal)', 'var(--p-pink)'];
  const tile = (p, cls) => {
    let n = 0;
    for (const c of p.id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    const src = B.artUrl(p.art);
    if (src) return h('span', { class: 'bd-tile has-art ' + (p.art.type === 'svg' ? 'svg ' : '') + (cls || ''), 'aria-hidden': 'true' }, h('img', { src, alt: '', draggable: 'false' }));
    const letter = (p.art && p.art.type === 'emoji' && p.art.data) || (p.title || '?').trim().charAt(0).toUpperCase() || '?';
    return h('span', { class: 'bd-tile ' + (cls || ''), style: { '--t': COLORS[n % COLORS.length] }, 'aria-hidden': 'true' }, letter);
  };

  const IDEAS = () => [
    [T('Space dodger', 'Ruimteontwijker'), T('A space game where I steer a little rocket between asteroids, collect stars and it gets faster and faster.', 'Een ruimtespel waarin ik een raketje tussen planetoïden door stuur, sterren verzamel en het steeds sneller gaat.')],
    [T('Paper plane', 'Papieren vliegtuig'), T('A one-button game: tap to keep a paper plane in the air and fly through gaps between clouds.', 'Een spel met één knop: tik om een papieren vliegtuigje in de lucht te houden en door gaten tussen wolken te vliegen.')],
    [T('Snack snake', 'Snoepslang'), T('A snake that eats fruit and grows, with power-ups that slow time and walls that move.', 'Een slang die fruit eet en langer wordt, met power-ups die de tijd vertragen en muren die bewegen.')],
    [T('Emoji memory', 'Emoji-memory'), T('A memory game with emoji cards, three levels and a timer, for two players on one phone.', 'Een memoryspel met emoji-kaarten, drie niveaus en een timer, voor twee spelers op één telefoon.')],
    [T('Tower builder', 'Torenbouwer'), T('Stack swinging blocks as high as possible; a perfect drop makes the block bigger again.', 'Stapel slingerende blokken zo hoog mogelijk; een perfecte landing maakt het blok weer groter.')],
    [T('Platformer', 'Platformspel'), T('A short platformer with a cat that jumps over gaps and collects fish, with three levels.', 'Een korte platformgame met een kat die over gaten springt en vissen verzamelt, met drie levels.')],
    [T('Quiz night', 'Quizavond'), T('A quiz about animals with 15 questions, multiple choice, a timer per question and a final score.', 'Een quiz over dieren met 15 vragen, meerkeuze, een timer per vraag en een eindscore.')],
    [T('Duel', 'Duel'), T('A two-player game on one screen: each player has a button and whoever taps fastest when the light turns green wins.', 'Een spel voor twee op één scherm: iedereen heeft een knop en wie het snelst tikt als het licht groen wordt, wint.')],
  ];
  const TWEAKS = () => [
    T('Make it a bit harder', 'Maak het iets moeilijker'),
    T('Add sound effects', 'Voeg geluidseffecten toe'),
    T('Add power-ups', 'Voeg power-ups toe'),
    T('Bigger buttons on my phone', 'Grotere knoppen op mijn telefoon'),
    T('Add levels that get harder', 'Voeg levels toe die moeilijker worden'),
    T('Make it look more colourful', 'Maak het kleurrijker'),
    T('Add a two-player mode', 'Voeg een modus voor twee spelers toe'),
  ];

  /** Something to send right after opening the studio (from the start screen). */
  let pendingStart = null;

  /* ---------- router entry ---------- */
  S.builder = {
    screen(root, param) {
      S.buildCleanup();
      const [id, sub] = (param || '').split('/');
      if (!id || id === 'new') return home(root, id === 'new');
      const p = B.get(id);
      if (!p) { App.toast(T('This game no longer exists', 'Dit spel bestaat niet meer')); S.go('#/build'); return; }
      if (sub === 'play') return player(root, p);
      return studio(root, p);
    },
    mine(root, id) {
      S.buildCleanup();
      return mine(root, id);
    },
    /** A game from the gallery (#/play/<code>, js/shell/make.js), full screen like #/build/<id>/play. Its storage
        lives only while the app is open. A round's end goes to the gallery, with a dialog to play again or like. */
    playShared(root, c, text, code) {
      S.buildCleanup();
      document.title = c.title + ' · Playdeck';
      const C = App.creator;
      const leave = () => S.go('#/c/' + code);
      C.online.play(code).catch(() => {});
      let open = false;
      const stage = h('div', { class: 'bd-stage' });
      const pl = makePlayer(stage, { id: 'c:' + c.code, title: c.title }, {
        clip: S.frameClip({ id: 'ai:c:' + c.code, name: c.title, href: '#/play/' + code }),
        ready: () => pl.focus(),
        over: (d, clipId) => {
          if (open) return;
          const hasScore = typeof d.score === 'number' && isFinite(d.score);
          const win = d.win !== false;
          if (C.online.enabled()) C.online.finish(code, C.AI, hasScore ? d.score : null).catch(() => {});
          if (win) { App.sfx.win(); App.confetti(); } else App.sfx.lose();
          open = true;
          App.modal((close) => [
            S.art(win ? 'trophy' : 'x', 'ico-art'),
            h('h2', null, win ? T('Well played!', 'Goed gespeeld!') : T('Game over', 'Afgelopen')),
            h('p', { class: 'sub' }, '"' + c.title + '"' + (c.author ? T(' by ', ' van ') + c.author : '')),
            hasScore ? h('div', { class: 'stats' }, h('div', null, h('span', null, T('Score', 'Score')), h('b', null, String(d.score)))) : null,
            clipId && S.screens.replay ? h('button', { class: 'btn block', onclick: () => { close(); S.go('#/replay/clip/' + clipId); } }, icon('play'), T('Watch replay', 'Kijk de herhaling')) : null,
            h('div', { class: 'actions' },
              h('button', { class: 'btn', onclick: () => { close(); pl.restart(); } }, icon('restart'), T('Again', 'Opnieuw')),
              h('button', { class: 'btn primary', onclick: () => { close(); leave(); } }, T('Like or share', 'Liken of delen'))),
          ], { dismiss: false, onClose: () => { open = false; } });
        },
        fail: () => stage.replaceChildren(failNote()),
      });
      const width = widthToggle();
      const wrap = h('div', { class: 'bd-full' },
        stage,
        h('div', { class: 'bd-full-bar' },
          h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), title: T('Back', 'Terug'), onclick: leave }, icon('back')),
          h('b', { class: 'bd-full-title' }, c.title), width,
          h('button', { class: 'icon-btn bordered', 'aria-label': T('Restart', 'Opnieuw'), title: T('Restart', 'Opnieuw'), onclick: () => pl.restart() }, icon('restart'))));
      width.bind(wrap);
      root.replaceChildren(wrap);
      const unfit = fitViewport(wrap);
      const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement && !document.querySelector('.modal-bg')) leave(); };
      document.addEventListener('keydown', onKey);
      pl.run(text);
      cleanup = () => { pl.destroy(); unfit(); document.removeEventListener('keydown', onKey); };
    },
    /** The tests an AI game passed before it was published (its proof), as badges on its gallery page. */
    tested(proof) {
      const pr = proof || {};
      const chip = (ok, text) => ok ? h('li', null, icon('check'), text) : null;
      return h('ul', { class: 'mk-tested', 'aria-label': T('Tested before publishing', 'Getest voor publicatie') },
        chip(pr.works, T('Works', 'Werkt')), chip(pr.played, T('Played to the end', 'Uitgespeeld')), h('li', null, icon('check'), T('Checked by AI', 'Gecontroleerd door AI')));
    },
    /** Your own copy of a game from the gallery, as a new project (version 1 is the game as it was published). */
    remixShared(c) {
      const C = App.creator;
      if (!C.online.enabled()) { App.toast(T('You are offline', 'Je bent offline')); return; }
      App.toast(T('Copying…', 'Kopiëren…'), 1500);
      C.online.aiGame(c.code).then(async (g) => {
        if (!g || !g.html) throw new Error('not found');
        const p = B.create(c.title);
        p.art = B.galleryArt(c.data && c.data.art);
        await B.addVersion(p, { html: g.html, title: c.title, kind: 'copy', note: T('From the gallery: ', 'Uit de galerij: ') + c.title + (c.author ? T(' by ', ' van ') + c.author : '') });
        p.chat.push({ id: B.uid(), role: 'note', text: T('Your own version of “' + c.title + '” from the gallery. Ask for changes to make it yours.', 'Je eigen versie van “' + c.title + '” uit de galerij. Vraag om wijzigingen en maak hem van jou.'), at: Date.now() });
        B.save(p);
        S.go('#/build/' + p.id);
      }).catch((e) => App.toast(S.makeError(e)));
    },
  };

  /* ---------- #/build ---------- */
  function home(root, focus) {
    document.title = T('Build with AI', 'Bouwen met AI') + ' · Playdeck';
    let photo = null;
    const idea = h('textarea', { class: 'input bd-idea', rows: 3, maxlength: 2000, enterkeyhint: 'go', 'aria-label': T('Describe your game', 'Beschrijf je spel'),
      placeholder: T('For example: a game where a frog jumps from lily pad to lily pad and must not fall in the water…', 'Bijvoorbeeld: een spel waarin een kikker van blad naar blad springt en niet in het water mag vallen…'),
      oninput: () => sync(), onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !coarse()) { e.preventDefault(); start(); } } });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (f) attach(f); } });
    const preview = h('div', { class: 'bd-attach', hidden: true });
    const go = h('button', { class: 'btn primary lg bd-go', onclick: () => start() }, icon('sparkle'), T('Build it', 'Bouw het'));
    const photoBtn = h('button', { class: 'btn lg bd-photo', type: 'button', onclick: () => file.click(), title: T('Add a drawing or photo', 'Voeg een tekening of foto toe') }, icon('camera'), h('span', null, T('Drawing', 'Tekening')));
    async function attach(f) {
      try {
        photo = await B.readImage(f);
        preview.hidden = false;
        preview.replaceChildren(h('img', { src: photo.thumb, alt: '' }), h('span', null, T('Your picture goes along', 'Je foto gaat mee')),
          h('button', { class: 'icon-btn', 'aria-label': T('Remove picture', 'Foto weghalen'), onclick: () => { photo = null; preview.hidden = true; sync(); } }, icon('x')));
        sync();
      } catch (e) { App.toast(T("Couldn't read that picture", 'Kon die foto niet lezen')); }
    }
    const sync = () => { go.disabled = !idea.value.trim() && !photo; };
    function start() {
      const text = idea.value.trim();
      if (!text && !photo) { idea.focus(); return; }
      if (!B.available()) { App.toast(B.errorInfo('not_configured').text, 3500); return; }
      const title = text ? text.replace(/\s+/g, ' ').slice(0, 32).replace(/\s\S*$/, '') || text.slice(0, 32) : T('My drawing', 'Mijn tekening');
      const p = B.create(title.charAt(0).toUpperCase() + title.slice(1));
      pendingStart = { id: p.id, text: text || T('Make a game from this drawing.', 'Maak een spel van deze tekening.'), image: photo && photo.image, thumb: photo && photo.thumb };
      S.go('#/build/' + p.id);
    }
    const ideas = h('div', { class: 'chips bd-ideas' }, IDEAS().map(([label, text]) => h('button', { class: 'chip', type: 'button', onclick: () => { idea.value = text; sync(); idea.focus(); } }, label)));
    const list = h('div', { class: 'mk-list bd-list' });
    const count = h('span', { class: 'bd-count', hidden: true });
    const renderList = () => {
      const rows = B.list();
      count.hidden = !rows.length;
      count.textContent = rows.length;
      list.replaceChildren(...(rows.length ? rows.map((r) => projectRow(r)) : [h('p', { class: 'bd-none' }, icon('plus'), T('Your games show up here. They stay on this device.', 'Je spellen verschijnen hier. Ze blijven op dit toestel.'))]));
    };
    function projectRow(r) {
      const busy = !!B.job(r.id);
      return h('div', { class: 'mk-row bd-row' + (busy ? ' busy' : '') },
        tile(r),
        h('button', { class: 'mk-row-main linkcard', onclick: () => S.go('#/build/' + r.id) },
          h('b', null, r.title),
          h('small', null, [busy ? T('Building…', 'Bezig…') : r.v ? T('Version ', 'Versie ') + r.v : T('No game yet', 'Nog geen spel'), ago(r.updated), r.best != null ? T('best ', 'record ') + r.best : null, r.shelf ? T('in My games', 'in Mijn spellen') : null].filter(Boolean).join(' · '))),
        r.v ? h('button', { class: 'btn sm', onclick: () => S.go('#/build/' + r.id + '/play'), 'aria-label': T('Play ', 'Speel ') + r.title }, icon('play'), h('span', { class: 'btn-label' }, T('Play', 'Speel'))) : null,
        h('button', { class: 'icon-btn bd-row-more', 'aria-label': T('More for ', 'Meer voor ') + r.title, title: T('More', 'Meer'), 'aria-haspopup': 'dialog', onclick: () => rowMenu(r) }, icon('more')));
    }
    /* the menu behind a row's more button: rename, copy or delete without opening the game */
    function rowMenu(r) {
      const p = B.get(r.id);
      if (!p) return;
      const item = (ic, label, run, o) => h('button', { class: 'bd-menu-item' + (o && o.danger ? ' danger' : ''), onclick: run },
        h('span', { class: 'bd-mi' }, icon(ic)), h('span', { class: 'bd-ml' }, label), o && o.next ? icon('chevR', 'bd-mc') : null);
      App.modal((close) => [
        h('div', { class: 'bd-mhead' }, tile(r), h('div', null, h('h2', null, p.title),
          h('small', null, r.v ? T('Version ', 'Versie ') + r.v + ' · ' + ago(r.updated) : T('No game yet', 'Nog geen spel')))),
        h('div', { class: 'bd-menu' },
          item('chat', T('Open', 'Openen'), () => { close(); S.go('#/build/' + p.id); }, { next: true }),
          item('pencil', T('Rename', 'Hernoemen'), () => { close(); renameRow(p.id); }, { next: true }),
          r.v ? item('copy', T('Make a copy', 'Kopie maken'), async () => { close(); await B.duplicate(p.id); }) : null),
        h('div', { class: 'bd-menu' }, item('trash', T('Delete', 'Verwijderen'), () => { close(); deleteRow(p.id); }, { danger: true })),
      ]);
    }
    function renameRow(id) {
      const p = B.get(id);
      if (!p) return;
      const field = h('input', { class: 'input', value: p.title, maxlength: 40, 'aria-label': T('Name', 'Naam') });
      App.modal((close) => {
        const ok = () => { const v = field.value.trim(); const q = B.get(id); if (v && q) { q.title = v.slice(0, 40); B.save(q, false); } close(); };
        field.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
        setTimeout(() => { field.focus(); field.select(); }, 60);
        return [h('h2', null, T('Name of your game', 'Naam van je spel')), field,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')), h('button', { class: 'btn primary', onclick: ok }, T('Save', 'Opslaan')))];
      });
    }
    function deleteRow(id) {
      const p = B.get(id);
      if (!p) return;
      App.modal((close) => [
        h('h2', null, T('Delete “' + p.title + '”?', '“' + p.title + '” verwijderen?')),
        h('p', { class: 'sub' }, p.shelf ? T('The game, its versions and the chat are removed from this device, and it leaves My games.', 'Het spel, de versies en de chat verdwijnen van dit toestel, en het gaat uit Mijn spellen.')
          : T('The game, its versions and the chat are removed from this device.', 'Het spel, de versies en de chat verdwijnen van dit toestel.')),
        h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
          h('button', { class: 'btn danger', onclick: async () => { close(); await B.remove(id); } }, T('Delete', 'Verwijderen'))),
      ]);
    }
    /** one card under "Good to know": an icon tile, a short title and the explanation */
    const fact = (ic, title, text) => h('li', null, h('span', { class: 'bd-fact-ic', 'aria-hidden': 'true' }, icon(ic)), h('div', null, h('b', null, title), h('p', null, text)));
    renderList();
    const off = B.onList(renderList);
    cleanup = () => off();

    const unavailable = !B.available();
    S.page(root, T('Build with AI', 'Bouwen met AI'), T('Describe it, play it, change it', 'Beschrijf het, speel het, verander het'), [
      h('section', { class: 'bd-hero' },
        h('div', { class: 'bd-hero-head' }, S.art('sparkle', 'bd-hero-art', '#231F2A'),
          h('div', null, h('small', { class: 'bd-kicker' }, T('A brand-new game', 'Een heel nieuw spel')), h('h2', null, T('What do you want to play?', 'Wat wil je spelen?')),
            h('p', null, T('Describe a game in your own words, or photograph a drawing. The AI builds it, you play it right away, and you keep asking for changes until it is just right.', 'Beschrijf een spel in je eigen woorden, of maak een foto van een tekening. De AI bouwt het, je speelt het meteen en je vraagt om wijzigingen tot het precies goed is.')))),
        idea, preview,
        h('div', { class: 'bd-hero-actions' }, photoBtn, file, h('div', { class: 'spacer' }), go),
        unavailable ? h('p', { class: 'pg-note bd-warn' }, B.errorInfo('not_configured').text) : null,
        h('p', { class: 'bd-ideas-h' }, T('Need an idea?', 'Een idee nodig?')), ideas),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h bd-h' }, T('Your games', 'Je spellen'), count), list),
      h('section', { class: 'pg-sec bd-how' }, h('h2', { class: 'pg-h bd-h' }, T('Good to know', 'Goed om te weten')),
        h('ul', null,
          fact('lock', T('Safe to play', 'Veilig om te spelen'), T('Every game runs in a closed box: it has no internet and cannot see your account or your other games.', 'Elk spel draait in een afgesloten doos: zonder internet, en zonder toegang tot je account of je andere spellen.')),
          fact('sparkle', T('Daily credits', 'Dagelijks tegoed'), T('Every message to the AI uses one credit. Signed-in players get more credits per day.', 'Elk bericht aan de AI kost één tegoed. Ingelogde spelers krijgen meer tegoed per dag.')),
          fact('globe', T('Your words go to the AI', 'Je tekst gaat naar de AI'), T('What you type (and a picture you add) is sent to an outside AI service, such as Google Gemini or Claude by Anthropic, to build the game. Don\'t share names, addresses or other personal details.', 'Wat je typt (en een foto die je toevoegt) gaat naar een externe AI-dienst, zoals Google Gemini of Claude van Anthropic, om het spel te bouwen. Deel geen namen, adressen of andere persoonlijke gegevens.')),
          fact('phone', T('On this device', 'Op dit toestel'), T('Your games and their versions stay here. Download a game as an HTML file to keep or share it.', 'Je spellen en hun versies blijven hier. Download een spel als HTML-bestand om het te bewaren of te delen.')))),
    ], { back: () => S.go('#/make') });
    sync();
    if (focus && !coarse()) setTimeout(() => idea.focus(), 50);
  }

  /* ---------- the game in a sandboxed frame ---------- */
  /** hooks: { ready(), error({ msg, line }), score(n), over({ score, win }, clipId), fail() }. With hooks.clip (a
      replay, S.frameClip in js/shell/view.js) a round is recorded from 'ready' to 'over'; a game that starts its next
      round itself (its own "Play again") is recorded again a moment after. */
  function makePlayer(stage, p, hooks) {
    let frame = null, booted = false, timer = null, htmlText = '', next = null;
    const clip = hooks.clip || null;
    // the recorder of a replay goes to the frame that plays now (js/core/clip.js, frameRecorder)
    const toFrame = (msg, transfer) => { if (frame && frame.contentWindow) frame.contentWindow.postMessage(Object.assign({ pd: 'rec' }, msg), '*', transfer); };
    const mine = new WeakSet(); // every frame this player made: a replaced frame still sends its last storage
    const onMsg = (e) => {
      if (!e.data || e.data.pd !== 1 || !e.source || !mine.has(e.source)) return;
      const d = e.data;
      if (d.t === 'store') { if (d.data && typeof d.data === 'object') B.saveGameStore(p, d.data); return; }
      if (!frame || e.source !== frame.contentWindow) return;
      switch (d.t) {
        case 'boot': booted = true; clearTimeout(timer); frame.contentWindow.postMessage({ pd: 'run', html: htmlText, store: B.gameStore(p.id) }, '*'); break;
        case 'ready': clearTimeout(next); if (clip) clip.begin(toFrame); hooks.ready && hooks.ready(); break;
        case 'error': hooks.error && hooks.error({ msg: String(d.msg || ''), line: d.line | 0 }); break;
        case 'score': hooks.score && hooks.score(d.score); break;
        case 'over': {
          const id = clip ? clip.finish({ win: d.win === true ? true : d.win === false ? false : undefined, score: Number.isFinite(d.score) ? d.score : undefined }) : null;
          if (clip) { const f = frame; clearTimeout(next); next = setTimeout(() => { if (frame === f) clip.begin(toFrame); }, 1500); }
          hooks.over && hooks.over(d, id);
          break;
        }
        case 'alert': if (d.msg) App.toast(d.msg, 2600); break;
      }
    };
    window.addEventListener('message', onMsg);
    return {
      run(text) {
        htmlText = text;
        booted = false;
        clearTimeout(timer);
        frame = h('iframe', { class: 'bd-frame', src: 'sandbox', title: p.title, sandbox: 'allow-scripts allow-pointer-lock', allow: 'fullscreen; gamepad; autoplay; accelerometer; gyroscope', referrerpolicy: 'no-referrer' });
        stage.replaceChildren(frame);
        if (frame.contentWindow) mine.add(frame.contentWindow);
        timer = setTimeout(() => { if (!booted) hooks.fail && hooks.fail(); }, 9000);
      },
      restart() { if (htmlText) this.run(htmlText); },
      focus() { if (frame) try { frame.focus(); } catch (e) { /* ignore */ } },
      get frame() { return frame; },
      destroy() { clearTimeout(timer); clearTimeout(next); window.removeEventListener('message', onMsg); if (frame) frame.remove(); frame = null; if (clip) clip.close(); },
    };
  }
  /** A toast's button to the replay of the round that just ended (js/core/clip.js). */
  const replayAction = (clipId) => (clipId && S.screens.replay ? { label: T('Watch replay', 'Kijk de herhaling'), run: () => S.go('#/replay/clip/' + clipId) } : undefined);
  /** The bar's button to the replay of the last round: hidden until a round is recorded (set(clipId)). Every round
      is recorded, so it sits here instead of a toast after every round; a toast that has something to say (a new best,
      XP) still offers the replay too. */
  function replayBtn(cls) {
    let id = null;
    const label = T('Watch the replay of the last round', 'Kijk de herhaling van het laatste potje');
    const b = h('button', { class: cls + ' bd-replay', hidden: true, 'aria-label': label, title: label, onclick: () => { if (id) S.go('#/replay/clip/' + id); } }, icon('rewind'));
    b.set = (clipId) => { if (!clipId || !S.screens.replay) return; id = clipId; b.hidden = false; };
    return b;
  }
  const failNote = () => S.placeholder({ big: true, alert: true, cls: 'bd-empty', art: App.link.up() ? 'x' : 'wifi',
    title: T("The game player didn't start", 'De speler voor het spel startte niet'),
    text: App.link.up() ? T('Reload the page and try again.', 'Laad de pagina opnieuw en probeer het nog eens.') : T('Connect to the internet once to open games made with AI.', 'Maak één keer verbinding met internet om spellen die met AI zijn gemaakt te openen.') });

  /* ---------- the width of a game on the whole screen ----------
     By default a game made with AI is as wide as the other games in the app (css: .bd-full.bd-narrow); the
     button in its bar makes it fill the width, and that choice is remembered for every AI game. */
  function widthToggle() {
    let wrap = null;
    const btn = h('button', { class: 'icon-btn bordered bd-width', onclick: () => { App.store.set('build:wide', !wide); paint(); } });
    let wide = false;
    const paint = () => {
      wide = !!App.store.get('build:wide', false);
      if (wrap) wrap.classList.toggle('bd-narrow', !wide);
      const label = wide ? T('Normal width', 'Normale breedte') : T('Full width', 'Volle breedte');
      btn.setAttribute('aria-label', label); btn.title = label;
      btn.setAttribute('aria-pressed', String(wide));
      btn.replaceChildren(icon(wide ? 'narrow' : 'widen'));
    };
    paint();
    /** the whole-screen element whose width the button sets */
    btn.bind = (el) => { wrap = el; paint(); };
    return btn;
  }

  /* ---------- keep the layout inside the visible area (the keyboard on phones) ---------- */
  function fitViewport(el) {
    const vv = window.visualViewport;
    const fit = () => {
      const hgt = vv ? vv.height : window.innerHeight;
      el.style.setProperty('--bd-vh', hgt + 'px');
      el.style.setProperty('--bd-top', (vv ? vv.offsetTop : 0) + 'px');
      if (window.scrollY) window.scrollTo(0, 0);
    };
    fit();
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    window.addEventListener('resize', fit);
    document.body.classList.add('bd-lock');
    return () => {
      if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); }
      window.removeEventListener('resize', fit);
      document.body.classList.remove('bd-lock');
    };
  }

  /* ---------- #/build/<id>/play ---------- */
  function player(root, p) {
    document.title = p.title + ' · Playdeck';
    const v = B.version(p);
    if (!v) { S.go('#/build/' + p.id); return; }
    const stage = h('div', { class: 'bd-stage' });
    const best = h('span', { class: 'bd-best', hidden: p.best == null }, T('Best ', 'Record ') + (p.best ?? ''));
    const replay = replayBtn('icon-btn bordered');
    const pl = makePlayer(stage, p, {
      clip: S.frameClip({ id: 'ai:' + p.id, name: p.title, href: '#/build/' + p.id + '/play' }),
      ready: () => pl.focus(),
      over: (d, clipId) => {
        B.markPlayed(p, v.n);
        replay.set(clipId);
        const better = B.recordScore(p, d.score);
        if (better) { best.hidden = false; best.textContent = T('Best ', 'Record ') + d.score; App.sfx.win(); }
        if (better) App.toast(T('New best: ', 'Nieuw record: ') + d.score, clipId ? 4000 : 1800, replayAction(clipId));
      },
      fail: () => stage.replaceChildren(failNote()),
    });
    const leave = () => S.go('#/build/' + p.id);
    const width = widthToggle();
    const wrap = h('div', { class: 'bd-full' },
      stage,
      h('div', { class: 'bd-full-bar' },
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Back to the chat', 'Terug naar de chat'), title: T('Back', 'Terug'), onclick: leave }, icon('back')),
        h('b', { class: 'bd-full-title' }, p.title), best, width, replay,
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Restart', 'Opnieuw'), title: T('Restart', 'Opnieuw'), onclick: () => pl.restart() }, icon('restart'))));
    width.bind(wrap);
    root.replaceChildren(wrap);
    const unfit = fitViewport(wrap);
    const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) leave(); };
    document.addEventListener('keydown', onKey);
    B.html.get(p.id, v.n).then((text) => { if (text) pl.run(text); else stage.replaceChildren(failNote()); });
    cleanup = () => {
      pl.destroy(); unfit();
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    };
  }

  /* ---------- #/my/<id>: a game from My games ----------
     The copy the player put on the home screen (B.shelve), on the whole screen like #/build/<id>/play, but it plays
     like the other games in the app: back goes home, and a finished round (window.playdeck.gameOver, which the kit
     calls) gives a little XP and can set a new best score. */
  function mine(root, id) {
    const p = B.get(id);
    if (!p || !p.shelf) { App.toast(T('This game is no longer in My games', 'Dit spel staat niet meer bij Mijn spellen')); S.go('#/'); return; }
    document.title = p.title + ' · Playdeck';
    const stage = h('div', { class: 'bd-stage' });
    const best = h('span', { class: 'bd-best', hidden: p.best == null }, T('Best ', 'Record ') + (p.best ?? ''));
    let roundAt = Date.now(), toldCap = false;
    const replay = replayBtn('icon-btn bordered');
    const pl = makePlayer(stage, p, {
      clip: S.frameClip({ id: 'ai:' + p.id, name: p.title, href: '#/my/' + p.id }),
      ready: () => { roundAt = Date.now(); pl.focus(); },
      over: (d, clipId) => {
        const now = Date.now();
        const res = B.awardRound(d.win === true, now - roundAt);
        roundAt = now; // "Play again" in the game starts the next round without a new page
        replay.set(clipId);
        const better = B.recordScore(p, d.score);
        if (better) { best.hidden = false; best.textContent = T('Best ', 'Record ') + d.score; App.sfx.win(); }
        const said = [res.xp ? '+' + res.xp + ' XP' : null, better ? T('New best: ', 'Nieuw record: ') + d.score : null].filter(Boolean).join(' · ');
        if (said) App.toast(said, clipId ? 4000 : 2200, replayAction(clipId));
        else if (res.capped && !toldCap) { toldCap = true; App.toast(T("Today's XP for your own games is used up.", 'De XP van vandaag voor je eigen spellen is op.'), 2600); }
      },
      fail: () => stage.replaceChildren(failNote()),
    });
    const leave = () => S.go('#/');
    const width = widthToggle();
    const wrap = h('div', { class: 'bd-full bd-mine' },
      stage,
      h('div', { class: 'bd-full-bar' },
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Back to the menu', 'Terug naar het menu'), title: T('Back', 'Terug'), onclick: leave }, icon('back')),
        h('div', { class: 'bd-full-title' }, h('b', null, p.title), h('small', null, T('Made with AI', 'Gemaakt met AI'))), best,
        width, replay,
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Change with AI', 'Aanpassen met AI'), title: T('Change with AI', 'Aanpassen met AI'), onclick: () => S.go('#/build/' + p.id) }, icon('pencil')),
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Restart', 'Opnieuw'), title: T('Restart', 'Opnieuw'), onclick: () => { App.sfx.soft(); pl.restart(); } }, icon('restart'))));
    width.bind(wrap);
    root.replaceChildren(wrap);
    const unfit = fitViewport(wrap);
    const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement && !document.querySelector('.modal')) leave(); };
    document.addEventListener('keydown', onKey);
    B.html.get(p.id, 'home').then((text) => { if (text) pl.run(text); else stage.replaceChildren(failNote()); });
    cleanup = () => { pl.destroy(); unfit(); document.removeEventListener('keydown', onKey); };
  }

  /* ---------- #/build/<id>: the studio ---------- */
  function studio(root, p) {
    document.title = p.title + ' · Playdeck';
    let view = 'chat', photo = null, liveEl = null, offJob = null, tick = null, wake = null;
    const signedIn = () => !!(App.cloud && App.cloud.signedIn && App.cloud.signedIn());
    const fresh = () => { const q = B.get(p.id); if (q) p = q; return p; };

    /* top bar */
    const titleBtn = h('button', { class: 'bd-title', onclick: () => rename(), title: T('Rename', 'Hernoemen') }, h('b', null, p.title), h('small', null));
    const credits = h('button', { class: 'bd-credits', hidden: true, onclick: () => creditsInfo() }, icon('sparkle'), h('span'));
    const top = h('header', { class: 'topbar game-top bd-top' }, h('div', { class: 'wrap' },
      h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => S.go('#/build') }, icon('back')),
      titleBtn, h('div', { class: 'spacer' }), credits,
      h('button', { class: 'icon-btn', 'aria-label': T('More', 'Meer'), title: T('More', 'Meer'), 'aria-haspopup': 'dialog', onclick: () => menu() }, icon('more'))));

    /* tabs (phones) */
    const tabChat = h('button', { role: 'tab', class: 'on', onclick: () => show('chat') }, icon('chat'), T('Chat', 'Chat'));
    const tabPlay = h('button', { role: 'tab', onclick: () => show('play') }, icon('gamepad'), T('Game', 'Spel'), h('i', { class: 'bd-dot', hidden: true }));
    const tabs = h('nav', { class: 'bd-tabs', role: 'tablist', 'aria-label': T('Chat or game', 'Chat of spel') }, tabChat, tabPlay);

    /* chat */
    const log = h('div', { class: 'bd-log', role: 'log', 'aria-live': 'polite', 'aria-label': T('Chat with the AI', 'Chat met de AI') });
    const suggest = h('div', { class: 'chips bd-suggest' });
    const input = h('textarea', { class: 'bd-input', rows: 1, maxlength: 3800, enterkeyhint: 'send', 'aria-label': T('Message to the AI', 'Bericht aan de AI'),
      oninput: () => { grow(); syncSend(); },
      onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !coarse()) { e.preventDefault(); submit(); } },
      onfocus: () => setTimeout(() => scrollLog(true), 250),
      onpaste: (e) => { const it = [...((e.clipboardData && e.clipboardData.items) || [])].find((i) => i.type.startsWith('image/')); if (it) { e.preventDefault(); attach(it.getAsFile()); } } });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = file.files[0]; file.value = ''; if (f) attach(f); } });
    const attachBox = h('div', { class: 'bd-attach', hidden: true });
    const sendBtn = h('button', { class: 'bd-send', type: 'submit', 'aria-label': T('Send', 'Versturen') }, icon('send'));
    const photoBtn = h('button', { class: 'icon-btn bd-clip', type: 'button', 'aria-label': T('Add a drawing or photo', 'Tekening of foto toevoegen'), title: T('Add a drawing or photo', 'Tekening of foto toevoegen'), onclick: () => file.click() }, icon('camera'));
    const form = h('form', { class: 'bd-compose', onsubmit: (e) => { e.preventDefault(); if (B.job(p.id)) B.job(p.id).stop(); else submit(); } },
      attachBox, h('div', { class: 'bd-compose-row' }, photoBtn, file, input, sendBtn));
    const chat = h('section', { class: 'bd-chat', role: 'tabpanel' }, log, suggest, form);

    /* game */
    const stage = h('div', { class: 'bd-stage' });
    const verBtn = h('button', { class: 'btn sm bd-ver', onclick: () => versions() }, icon('layers'), h('span'));
    const score = h('span', { class: 'bd-score', hidden: true });
    const shelfBtn = h('button', { class: 'btn sm bd-shelf', hidden: true, onclick: () => shelfAction() }, icon('plus'), h('span', { class: 'btn-label' }));
    const undoBtn = h('button', { class: 'icon-btn', 'aria-label': T('Previous version', 'Vorige versie'), title: T('Previous version', 'Vorige versie'), onclick: () => undo() }, icon('undo'));
    const replay = replayBtn('icon-btn');
    const restartBtn = h('button', { class: 'icon-btn', 'aria-label': T('Restart', 'Opnieuw'), title: T('Restart', 'Opnieuw'), onclick: () => { App.sfx.soft(); pl.restart(); } }, icon('restart'));
    const fullBtn = h('button', { class: 'icon-btn', 'aria-label': T('Full screen', 'Volledig scherm'), title: T('Full screen', 'Volledig scherm'), onclick: () => full() }, icon('expand'));
    const errBox = h('div', { class: 'bd-err', role: 'alert', hidden: true });
    const bar = h('div', { class: 'bd-bar' }, verBtn, score, h('div', { class: 'spacer' }), shelfBtn, undoBtn, replay, restartBtn, fullBtn);
    const play = h('section', { class: 'bd-play', role: 'tabpanel' }, bar, h('div', { class: 'bd-stage-wrap' }, stage, errBox));

    const app = h('div', { class: 'bd-app', 'data-view': 'chat' }, top, tabs, h('main', { class: 'bd-studio' }, chat, play));
    root.replaceChildren(app);
    const unfit = fitViewport(app);

    const pl = makePlayer(stage, p, {
      // what is played here is recorded too, like everywhere else (the round's replay: the button in the bar)
      clip: S.frameClip({ id: 'ai:' + p.id, name: p.title, href: '#/build/' + p.id }),
      ready: () => { if (document.activeElement !== input && (wide() ? false : view === 'play')) pl.focus(); },
      error: (e) => showError(e),
      score: (n) => { score.hidden = false; score.textContent = T('Score ', 'Score ') + n; },
      over: (d, clipId) => {
        if (shownVersion != null) B.markPlayed(p, shownVersion);
        replay.set(clipId);
        if (B.recordScore(p, d.score)) { App.toast(T('New best: ', 'Nieuw record: ') + d.score, clipId ? 4000 : 2200, replayAction(clipId)); App.sfx.win(); }
        renderBar();
      },
      fail: () => stage.replaceChildren(failNote()),
    });

    // side by side on wide screens: the game's buttons sit in the top bar, so chat and game start at the same height
    function layout() {
      const both = wide();
      app.dataset.view = both ? 'both' : view;
      if (both && bar.parentNode !== top.firstChild) top.firstChild.insertBefore(bar, credits);
      else if (!both && bar.parentNode !== play) play.prepend(bar);
    }
    function show(v) {
      view = v;
      layout();
      tabChat.classList.toggle('on', v === 'chat'); tabChat.setAttribute('aria-selected', String(v === 'chat'));
      tabPlay.classList.toggle('on', v === 'play'); tabPlay.setAttribute('aria-selected', String(v === 'play'));
      if (v === 'play') { tabPlay.querySelector('.bd-dot').hidden = true; setTimeout(() => pl.focus(), 50); }
      else scrollLog(true);
    }

    /* the game: load the current version */
    let shownVersion = null;
    /* A version the AI just made that breaks right after it starts is sent back to the AI once, by itself: the
       player shouldn't have to press "Fix with AI" for a game that never worked. Not for a fix that was itself
       automatic, so it can't loop. { v: version, at: when it started running } */
    let autoFix = null, firstError = null; // firstError: { v, e }, the first error of the version on screen
    const AUTO_FIX_MS = 15000;
    function tryAutoFix(e) {
      if (!autoFix || autoFix.v !== shownVersion || Date.now() - autoFix.at > AUTO_FIX_MS || !e.msg || B.job(p.id) || !B.available()) return false;
      autoFix = null;
      hideError();
      // Safari only says "Script error." about code that runs while the page loads
      const hidden = /^Script error\.?$/i.test(e.msg);
      send(hidden ? T("The game stopped with an error right after it started; the browser didn't say which. Check the code that runs when the page loads and when a round starts, find the mistake and fix it.", 'Het spel liep meteen na het starten vast op een fout; de browser zei niet welke. Controleer de code die draait als de pagina laadt en als een ronde begint, zoek de fout en los hem op.')
        : T('The game hit an error right after it started: "' + e.msg + '"' + (e.line ? ' at line ' + e.line : '') + '. Please find the cause and fix it.', 'Het spel liep meteen na het starten vast op een fout: "' + e.msg + '"' + (e.line ? ' op regel ' + e.line : '') + '. Zoek de oorzaak en los het op.'), null, true);
      return true;
    }
    async function loadGame(force) {
      fresh();
      const v = B.version(p);
      renderBar();
      if (!v) {
        shownVersion = null;
        stage.replaceChildren(S.placeholder({ big: true, cls: 'bd-empty', art: 'gamepad', color: '#3A78C9',
          title: T('Your game appears here', 'Hier verschijnt je spel'),
          text: B.job(p.id) ? T('The AI is building it. This takes about a minute.', 'De AI bouwt het. Dat duurt ongeveer een minuut.') : T('Tell the AI what to build in the chat.', 'Vertel de AI in de chat wat hij moet bouwen.') }));
        return;
      }
      if (!force && shownVersion === v.n) return;
      shownVersion = v.n;
      hideError();
      score.hidden = true;
      const text = await B.html.get(p.id, v.n);
      if (shownVersion !== v.n) return;
      firstError = null;
      if (text) pl.run(text); else stage.replaceChildren(failNote());
    }
    function renderBar() {
      const v = B.version(p);
      verBtn.hidden = !v;
      verBtn.querySelector('span').textContent = v ? T('Version ', 'Versie ') + v.n : '';
      undoBtn.disabled = !v || p.versions.indexOf(v) <= 0 || !!B.job(p.id);
      restartBtn.disabled = fullBtn.disabled = !v;
      renderShelf(v);
      titleBtn.firstChild.textContent = p.title;
      titleBtn.lastChild.textContent = v ? T('Version ', 'Versie ') + v.n + (p.best != null ? T(' · best ', ' · record ') + p.best : '') : T('New game', 'Nieuw spel');
      document.title = p.title + ' · Playdeck';
    }

    /* My games: the version that is playing goes on the home screen (a copy, see B.shelve) */
    function renderShelf(v) {
      shelfBtn.hidden = !v;
      if (!v) return;
      const on = !!p.shelf, same = on && p.shelf.n === v.n;
      const [ic, label, title] = !on ? ['plus', T('My games', 'Mijn spellen'), T('Add to My games on the home screen', 'Zet in Mijn spellen op het startscherm')]
        : same ? ['check', T('In My games', 'In Mijn spellen'), T('In My games on the home screen', 'Staat in Mijn spellen op het startscherm')]
          : ['restart', T('Update', 'Bijwerken'), T('My games has version ' + p.shelf.n + ': replace it with version ' + v.n, 'Mijn spellen heeft versie ' + p.shelf.n + ': vervang die door versie ' + v.n)];
      shelfBtn.replaceChildren(icon(ic), h('span', { class: 'btn-label' }, label));
      shelfBtn.classList.toggle('on', same);
      shelfBtn.classList.toggle('primary', !same);
      shelfBtn.title = title;
      shelfBtn.setAttribute('aria-label', title);
    }
    async function shelve() {
      const had = !!p.shelf;
      const q = await B.shelve(p.id);
      if (!q) return;
      p = q;
      renderBar();
      renderSuggest();
      App.sfx.good();
      if (had) App.toast(T('My games now plays version ' + q.shelf.n, 'Mijn spellen speelt nu versie ' + q.shelf.n), 2400);
      else App.toast(T('Added to My games on the home screen', 'Toegevoegd aan Mijn spellen op het startscherm'), 3500, { label: T('Show', 'Bekijk'), run: () => S.go('#/') });
    }
    async function unshelve() {
      await B.unshelve(p.id);
      fresh();
      renderBar();
      renderSuggest();
      App.toast(T('Removed from My games. The game stays here.', 'Weggehaald uit Mijn spellen. Het spel blijft hier.'), 2600);
    }
    function shelfAction() {
      fresh();
      const v = B.version(p);
      if (!v) return;
      if (!p.shelf || p.shelf.n !== v.n) { shelve(); return; }
      App.modal((close) => [
        h('div', { class: 'bd-shelf-head' }, S.myGames ? h('button', { class: 'bd-icon-edit', 'aria-label': T('Change icon', 'Icoon wijzigen'), title: T('Change icon', 'Icoon wijzigen'), onclick: () => { close(); iconPicker(); } },
          S.myGames.icon({ id: p.id, title: p.title, shelf: p.shelf, art: p.art }, 'lg'), h('span', { class: 'bd-icon-pen' }, icon('pencil'))) : null,
          h('div', null, h('h2', null, p.title), h('p', { class: 'sub' }, T('In My games on the home screen. Changes you make here only go there when you update it.', 'Staat in Mijn spellen op het startscherm. Wat je hier verandert komt daar pas als je bijwerkt.')))),
        h('div', { class: 'actions' },
          h('button', { class: 'btn', onclick: () => { close(); unshelve(); } }, T('Remove', 'Weghalen')),
          h('button', { class: 'btn primary', onclick: () => { close(); S.go('#/my/' + p.id); } }, icon('play'), T('Play', 'Spelen'))),
      ]);
    }

    /* errors from the running game */
    function showError(e) {
      if (!firstError) firstError = { v: shownVersion, e };
      if (tryAutoFix(e)) return;
      const busy = !!B.job(p.id);
      errBox.hidden = false;
      errBox.replaceChildren(
        h('div', { class: 'bd-err-text' }, h('b', null, T('The game hit an error', 'Het spel liep vast op een fout')), h('code', null, e.msg + (e.line ? ' · ' + T('line ', 'regel ') + e.line : ''))),
        h('button', { class: 'btn sm primary', disabled: busy || !B.available(), onclick: () => { hideError(); send(T('The game hit an error: "' + e.msg + '"' + (e.line ? ' at line ' + e.line : '') + '. Please find the cause and fix it.', 'Het spel liep vast op een fout: "' + e.msg + '"' + (e.line ? ' op regel ' + e.line : '') + '. Zoek de oorzaak en los het op.')); } }, icon('wrench'), T('Fix with AI', 'Laat AI het oplossen')),
        h('button', { class: 'icon-btn', 'aria-label': T('Hide', 'Verbergen'), onclick: () => hideError() }, icon('x')));
    }
    const hideError = () => { errBox.hidden = true; };

    /* chat */
    const atBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    function scrollLog(force) { if (force || atBottom()) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; }); }
    function bubble(m) {
      if (m.role === 'note') return h('div', { class: 'bd-note' }, m.text);
      if (m.role === 'user') {
        return h('div', { class: 'bd-msg me' },
          m.thumb ? h('img', { class: 'bd-thumb', src: m.thumb, alt: T('Your picture', 'Je foto') }) : null,
          m.text ? h('p', null, m.text) : null);
      }
      const job = B.job(p.id);
      const live = job && m.state === 'busy';
      const el = h('div', { class: 'bd-msg ai' + (live ? ' live' : '') },
        h('span', { class: 'bd-ai-mark', 'aria-hidden': 'true' }, icon('sparkle')),
        h('div', { class: 'bd-msg-body' },
          h('p', { class: 'bd-text' }, m.text || ''),
          !live && m.model && (m.text || m.v) ? h('small', { class: 'bd-model' }, m.model) : null,
          live ? h('div', { class: 'bd-status' }) : null,
          m.v && p.versions.some((v) => v.n === m.v) ? h('button', { class: 'bd-vchip' + (B.version(p) && B.version(p).n === m.v ? ' cur' : ''), onclick: () => playVersion(m.v) }, icon('play'), T('Version ', 'Versie ') + m.v) : null,
          !live && m.error ? errorCard(m) : null));
      if (live) liveEl = el;
      return el;
    }
    function errorCard(m) {
      const info = B.errorInfo(m.error, signedIn());
      return h('div', { class: 'bd-fail' }, h('p', null, info.text),
        h('div', { class: 'bd-fail-actions' },
          info.retry ? h('button', { class: 'btn sm', onclick: () => retry(m) }, icon('restart'), T('Try again', 'Opnieuw proberen')) : null,
          info.login ? h('button', { class: 'btn sm primary', onclick: () => App.cloud.signIn() }, icon('user'), T('Sign in', 'Inloggen')) : null));
    }
    function renderLog() {
      fresh();
      liveEl = null;
      const items = p.chat.map(bubble);
      if (!p.chat.length) {
        items.push(h('div', { class: 'bd-welcome' }, S.art('sparkle', 'bd-welcome-art', '#F2C641'),
          h('b', null, T('What shall we build?', 'Wat gaan we bouwen?')),
          h('p', null, T('Describe your game: what you control, the goal, what makes it hard. Or add a photo of a drawing.', 'Beschrijf je spel: wat je bestuurt, het doel, wat het moeilijk maakt. Of voeg een foto van een tekening toe.'))));
      }
      log.replaceChildren(...items);
      renderSuggest();
      updateLive();
      scrollLog(true);
    }
    function renderSuggest() {
      const busy = !!B.job(p.id);
      const has = !!B.version(p);
      suggest.hidden = busy || !B.available();
      const list = has ? TWEAKS().map((t) => [t, t]) : IDEAS().slice(0, 5);
      // a game that works can go on the home screen: offered first, until it is there
      const shelfChip = has && !p.shelf ? h('button', { class: 'chip bd-chip-shelf', type: 'button', onclick: () => shelve() }, icon('plus'), T('Add to My games', 'Zet in Mijn spellen')) : null;
      // and an icon of its own, so it is easy to find there
      const iconChip = has && !p.art ? h('button', { class: 'chip bd-chip-icon', type: 'button', onclick: () => iconPicker() }, icon('image'), T('Make an icon', 'Maak een icoon')) : null;
      suggest.replaceChildren(...[shelfChip, iconChip].filter(Boolean), ...list.map(([label, text]) => h('button', { class: 'chip', type: 'button', onclick: () => { input.value = text; grow(); syncSend(); input.focus(); } }, label)));
    }
    function statusText(s) {
      const secs = Math.round((Date.now() - s.started) / 1000);
      const t = (s.model ? ' · ' + s.model.label : '') + (secs >= 5 ? ' · ' + secs + ' s' : '');
      if (s.phase === 'connecting') return s.model ? T('Asking ', 'Vragen aan ') + s.model.label + '…' : T('Sending…', 'Versturen…');
      if (s.phase === 'thinking') return (s.versions.length ? T('Checking the game…', 'Spel nakijken…') : T('Thinking about your game…', 'Nadenken over je spel…')) + t;
      if (s.phase === 'fixing') return T('Fixing a small mistake…', 'Een foutje herstellen…') + t;
      if (s.phase === 'writing') {
        const lines = s.lines ? ' · ' + s.lines + T(' lines', ' regels') : '';
        return (s.tool === 'edit_game' ? T('Changing the game', 'Spel aanpassen') : T('Writing the game', 'Spel schrijven')) + lines + t;
      }
      return '';
    }
    function updateLive() {
      const job = B.job(p.id);
      if (!job || !liveEl) return;
      const s = job.state;
      liveEl.querySelector('.bd-text').textContent = s.text;
      const st = liveEl.querySelector('.bd-status');
      if (st) {
        st.replaceChildren(h('span', { class: 'bd-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', null, statusText(s)));
        st.dataset.phase = s.phase;
      }
      scrollLog();
    }

    /* the job: follow a running one (also one started before this screen opened) */
    function follow(job) {
      if (offJob) offJob();
      let seen = job.state.versions.length;
      offJob = job.on((s) => {
        if (s.versions.length > seen) {
          seen = s.versions.length;
          fresh();
          loadGame();
          renderLog();
          if (!wide() && view !== 'play') {
            if (p.versions.length === 1) show('play');
            else tabPlay.querySelector('.bd-dot').hidden = false;
          }
          App.vibrate([10, 40, 10]);
        }
        if (s.phase === 'done' || s.phase === 'error') finished(s);
        else updateLive();
      });
      clearInterval(tick);
      tick = setInterval(updateLive, 1000);
      busyUi(true);
      keepAwake(true);
    }
    function finished(s) {
      if (offJob) { offJob(); offJob = null; }
      const asked = fresh().chat.filter((m) => m.role === 'user').pop();
      autoFix = s.phase === 'done' && s.versions.length && !(asked && asked.auto) ? { v: s.versions[s.versions.length - 1], at: Date.now() } : null;
      clearInterval(tick);
      busyUi(false);
      keepAwake(false);
      setTimeout(() => {
        renderLog(); loadGame(); renderBar();
        // it may have broken while the AI was still finishing its answer
        if (autoFix && firstError && firstError.v === autoFix.v) tryAutoFix(firstError.e);
        if (s.phase === 'done' && s.versions.length) { App.sfx.good(); if (document.hidden) App.toast(T('Your game is ready', 'Je spel is klaar')); }
      }, 0);
    }
    function busyUi(busy) {
      sendBtn.classList.toggle('stop', busy);
      sendBtn.replaceChildren(icon(busy ? 'stop' : 'send'));
      sendBtn.setAttribute('aria-label', busy ? T('Stop', 'Stoppen') : T('Send', 'Versturen'));
      photoBtn.disabled = busy;
      input.placeholder = busy ? T('The AI is working…', 'De AI is bezig…') : B.version(p) ? T('What should change?', 'Wat moet er anders?') : T('Describe your game…', 'Beschrijf je spel…');
      suggest.hidden = busy || !B.available();
      renderBar();
      syncSend();
    }
    /** wake: release() of the shared screen wake lock (js/core/display.js App.wake) while the AI works. */
    function keepAwake(on) {
      if (on && !wake) wake = App.wake.hold();
      else if (!on && wake) { wake(); wake = null; }
    }
    const syncSend = () => { sendBtn.disabled = !B.job(p.id) && ((!input.value.trim() && !photo) || !B.available()); };
    function grow() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, Math.round(window.innerHeight * 0.3)) + 'px'; }
    async function attach(f) {
      if (!f) return;
      try {
        photo = await B.readImage(f);
        attachBox.hidden = false;
        attachBox.replaceChildren(h('img', { src: photo.thumb, alt: '' }), h('span', null, T('Picture added', 'Foto toegevoegd')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': T('Remove picture', 'Foto weghalen'), onclick: () => { photo = null; attachBox.hidden = true; syncSend(); } }, icon('x')));
        syncSend();
      } catch (e) { App.toast(T("Couldn't read that picture", 'Kon die foto niet lezen')); }
    }
    function submit() {
      const text = input.value.trim();
      if (!text && !photo) return;
      send(text || T('Make a game from this drawing.', 'Maak een spel van deze tekening.'), photo);
      input.value = ''; photo = null; attachBox.hidden = true; grow();
    }
    function send(text, pic, auto) {
      if (B.job(p.id)) return;
      if (!B.available()) { App.toast(B.errorInfo('not_configured').text, 3500); return; }
      fresh();
      autoFix = null;
      const job = B.send(p, { text, image: pic && pic.image, thumb: pic && pic.thumb, auto: !!auto });
      renderLog();
      follow(job);
      if (!wide()) show('chat');
      if (coarse()) input.blur();
    }
    /** Try a failed message again: the failed answer and its question go, the same question is sent again. */
    function retry(m) {
      fresh();
      const i = p.chat.findIndex((x) => x.id === m.id);
      if (i < 0) return;
      let q = null;
      for (let j = i - 1; j >= 0; j--) if (p.chat[j].role === 'user') { q = p.chat[j]; break; }
      p.chat = p.chat.filter((x) => x !== m && x !== q);
      B.save(p);
      send(q ? q.text : T('Please try again.', 'Probeer het opnieuw.'), null);
    }
    function playVersion(n) {
      fresh();
      if (!B.version(p) || B.version(p).n !== n) { if (B.job(p.id)) { App.toast(T('Wait until the AI is done', 'Wacht tot de AI klaar is')); return; } B.restore(p, n); fresh(); renderLog(); }
      loadGame();
      if (!wide()) show('play');
    }
    function undo() {
      fresh();
      const v = B.version(p);
      const i = p.versions.indexOf(v);
      if (i > 0) { playVersion(p.versions[i - 1].n); App.toast(T('Back to version ', 'Terug naar versie ') + p.versions[i - 1].n); }
    }
    function full() {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      S.go('#/build/' + p.id + '/play');
    }

    /* menus */
    function versions() {
      fresh();
      const cur = B.version(p);
      App.modal((close) => [
        h('h2', null, T('Versions', 'Versies')),
        h('p', { class: 'sub' }, T('Every change by the AI is a new version. Go back to any of them; the next change builds on the one you pick.', 'Elke wijziging van de AI is een nieuwe versie. Ga terug naar welke je wilt; de volgende wijziging bouwt verder op die versie.')),
        h('div', { class: 'bd-versions' }, p.versions.slice().reverse().map((v) => h('button', { class: 'bd-vrow' + (v === cur ? ' cur' : ''), onclick: () => { close(); playVersion(v.n); } },
          h('b', null, T('Version ', 'Versie ') + v.n), h('small', null, [ago(v.at), Math.round(v.size / 1024) + ' kB', v === cur ? T('playing', 'speelt nu') : null].filter(Boolean).join(' · ')),
          v.note ? h('span', null, v.note) : null))),
      ]);
    }
    function rename() {
      const field = h('input', { class: 'input', value: p.title, maxlength: 40, 'aria-label': T('Name', 'Naam') });
      App.modal((close) => {
        const ok = () => { const v = field.value.trim(); if (v) { fresh(); p.title = v.slice(0, 40); B.save(p); renderBar(); } close(); };
        field.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
        setTimeout(() => { field.focus(); field.select(); }, 60);
        return [h('h2', null, T('Name of your game', 'Naam van je spel')), field,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')), h('button', { class: 'btn primary', onclick: ok }, T('Save', 'Opslaan')))];
      });
    }
    /* ---------- the game's icon: drawn by the AI (one credit), an emoji, or a photo or drawing ---------- */
    function iconPicker() {
      fresh();
      let art = p.art || null, busy = false, note = '';
      const prev = h('div', { class: 'bd-icon-prev', 'aria-live': 'polite' });
      const wish = h('input', { class: 'input', maxlength: 200, placeholder: T('What should it show? (optional)', 'Wat moet erop staan? (mag leeg)'), 'aria-label': T('What should the icon show?', 'Wat moet er op het icoon staan?') });
      const drawBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => draw() });
      const emoji = h('input', { class: 'input bd-emoji-in', maxlength: 8, placeholder: '🐸', 'aria-label': T('Emoji', 'Emoji'), value: art && art.type === 'emoji' ? art.data : '' });
      const pic = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
        const f = pic.files[0]; pic.value = '';
        if (!f) return;
        try { art = await B.readIcon(f); note = ''; } catch (e) { note = T("That picture couldn't be read. Try another one.", 'Die foto kon niet gelezen worden. Probeer een andere.'); }
        render();
      } });
      const msg = h('p', { class: 'bd-icon-note', role: 'status' });
      const reset = h('button', { class: 'linkish bd-icon-reset', type: 'button', onclick: () => { art = null; emoji.value = ''; note = ''; render(); } }, icon('undo'), T('Back to the default', 'Terug naar standaard'));
      /* three ways, one at a time: tabs over a single panel */
      let way = art && art.type === 'emoji' ? 'emoji' : art && art.type === 'img' ? 'photo' : 'ai';
      const QUICK = ['🐸', '🚀', '⭐', '🐉', '⚽', '👾', '🍕', '🦄', '🌈', '🔥', '🎯', '🐱'];
      const panels = {
        ai: h('div', { class: 'bd-icon-panel' },
          h('p', null, T('The AI looks at your game and draws an icon. Say what you want to see, or leave it empty.', 'De AI kijkt naar je spel en tekent een icoon. Zeg wat je wilt zien, of laat het leeg.')),
          wish, drawBtn),
        emoji: h('div', { class: 'bd-icon-panel' },
          h('p', null, T('Type an emoji or pick one.', 'Typ een emoji of kies er een.')),
          h('div', { class: 'bd-icon-emo' }, emoji,
            h('div', { class: 'bd-icon-quick' }, QUICK.map((e) => h('button', { type: 'button', 'aria-label': e, onclick: () => { emoji.value = e; useEmoji(); } }, e))))),
        photo: h('div', { class: 'bd-icon-panel' },
          h('p', null, T('A photo or a drawing on paper. It is kept with your game, on your own devices.', 'Een foto, of een tekening op papier. Die wordt bij je spel bewaard, op je eigen apparaten.')),
          h('button', { class: 'btn', type: 'button', onclick: () => pic.click() }, icon('camera'), T('Choose a photo or drawing', 'Kies een foto of tekening'))),
      };
      const tabBtn = (k, ic, label) => h('button', { type: 'button', 'data-way': k, onclick: () => { way = k; note = ''; render(); if (k === 'ai') wish.focus(); else if (k === 'emoji') emoji.focus(); } }, ic, label);
      const tabs = h('div', { class: 'seg tabs bd-icon-tabs', role: 'group', 'aria-label': T('How to make the icon', 'Hoe maak je het icoon') },
        tabBtn('ai', icon('sparkle'), 'AI'), tabBtn('emoji', h('span', { class: 'bd-icon-tabemo', 'aria-hidden': 'true' }, '🙂'), T('Emoji', 'Emoji')), tabBtn('photo', icon('camera'), T('Photo', 'Foto')));
      const panel = h('div', { class: 'bd-icon-body' });
      const render = () => {
        prev.replaceChildren(S.myGames.icon({ id: p.id, title: p.title, shelf: p.shelf, art }, 'xl'));
        prev.classList.toggle('busy', busy);
        reset.hidden = !art || busy;
        drawBtn.disabled = busy || !B.available();
        drawBtn.replaceChildren(icon('sparkle'), busy ? T('The AI is drawing…', 'De AI tekent…') : art && art.type === 'svg' ? T('Draw another', 'Teken een andere') : T('Let AI draw it', 'Laat AI tekenen'),
          busy ? null : h('span', { class: 'bd-icon-cost' }, T('1 credit', '1 tegoed')));
        for (const b of tabs.children) { const on = b.dataset.way === way; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }
        if (panel.firstChild !== panels[way]) panel.replaceChildren(panels[way]);
        msg.textContent = note;
        msg.hidden = !note;
      };
      async function draw() {
        if (busy) return;
        busy = true; note = ''; render();
        try { art = await B.drawIcon(fresh(), wish.value); App.sfx.good(); }
        catch (e) { note = B.errorInfo(e.code, signedIn()).text; }
        busy = false; render();
      }
      const useEmoji = () => {
        const v = emoji.value.trim();
        if (!v) return;
        if (B.isEmoji(v)) { art = { type: 'emoji', data: v }; note = ''; } else note = T('Type one emoji, like 🐸 or 🚀.', 'Typ één emoji, zoals 🐸 of 🚀.');
        render();
      };
      emoji.addEventListener('input', useEmoji);
      wish.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); draw(); } });
      render();
      App.modal((close) => {
        const ok = () => { if (busy) return; const q = B.setArt(p.id, art); if (q) p = q; renderBar(); renderSuggest(); close(); App.toast(T('Icon saved', 'Icoon opgeslagen'), 1800); };
        return [
          h('h2', null, T('Icon for your game', 'Icoon voor je spel')),
          h('div', { class: 'bd-icon-top' }, prev, reset),
          tabs, panel,
          msg, pic,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')), h('button', { class: 'btn primary', onclick: ok }, T('Save', 'Opslaan'))),
        ];
      });
    }
    async function fileFor() {
      const v = B.version(p);
      const text = v && (await B.html.get(p.id, v.n));
      return text ? new File([text], slug(p.title) + '.html', { type: 'text/html' }) : null;
    }
    async function exportAsPack() {
      const v = B.version(p);
      const text = v && (await B.html.get(p.id, v.n));
      if (!text) return;
      const ok = await S.loadStudio();
      if (!ok || !S.studio) return App.toast(T("Couldn't export pack.", 'Kon pack niet exporteren.'));
      const profile = App.profile.active();
      const ic = (p.art && p.art.type === 'emoji' && p.art.data) || (p.shelf && p.shelf.icon) || '🎮';
      S.studio.exportAiAsPack(p.title, text, ic, (profile && profile.name) || 'Playdeck creator');
      App.toast(T('Exported as Playdeck Pack (.pack.json)!', 'Geëxporteerd als Playdeck Pack (.pack.json)!'), 3000);
    }
    async function download() {
      const f = await fileFor();
      if (!f) return;
      const url = URL.createObjectURL(f);
      const a = h('a', { href: url, download: f.name, hidden: true });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    async function shareFile() {
      const f = await fileFor();
      if (!f) return;
      try { await navigator.share({ files: [f], title: p.title, text: T('A game I made with Playdeck', 'Een spel dat ik maakte met Playdeck') }); }
      catch (e) { if (e && e.name !== 'AbortError') download(); }
    }
    function menu() {
      fresh();
      const cur = B.version(p);
      const has = !!cur;
      const canShare = has && navigator.canShare && (() => { try { return navigator.canShare({ files: [new File(['x'], 'x.html', { type: 'text/html' })] }); } catch (e) { return false; } })();
      /* a row: icon tile, label, an optional value on the right and a chevron when it opens a next step */
      const item = (ic, label, run, o) => {
        o = o || {};
        return h('button', { class: 'bd-menu-item' + (o.danger ? ' danger' : ''), 'aria-label': o.value != null ? label + ': ' + o.value : null, onclick: run },
          h('span', { class: 'bd-mi' }, icon(ic)), h('span', { class: 'bd-ml' }, label),
          o.value != null ? h('span', { class: 'bd-mv' }, o.value) : null, o.next ? icon('chevR', 'bd-mc') : null);
      };
      const group = (...rows) => { rows = rows.filter(Boolean); return rows.length ? h('div', { class: 'bd-menu' }, rows) : null; };
      const meta = has ? T('Version ', 'Versie ') + cur.n + ' · ' + ago(cur.at) : T('No version yet', 'Nog geen versie');
      App.modal((close) => [
        h('div', { class: 'bd-mhead' }, tile(p), h('div', null, h('h2', null, p.title), h('small', null, meta))),
        group(
          item('pencil', T('Rename', 'Hernoemen'), () => { close(); rename(); }, { next: true }),
          item('image', T('Icon', 'Icoon'), () => { close(); iconPicker(); }, { next: true }),
          (B.models() || []).length > 1 ? item('sparkle', T('AI model', 'AI-model'), () => { close(); pickModel(); }, { value: modelName(B.model()), next: true }) : null,
          has ? item('layers', T('Versions', 'Versies'), () => { close(); versions(); }, { value: String(p.versions.length), next: true }) : null),
        has ? group(published(cur) ? item('star', T('In the gallery', 'In de galerij'), () => { close(); S.go('#/c/' + published(cur).code); }, { next: true })
          : item('globe', T('Publish in the gallery', 'Publiceren in de galerij'), () => { close(); publish(); }, { next: true })) : null,
        group(
          has ? item('expand', T('Play full screen', 'Volledig scherm spelen'), () => { close(); full(); }) : null,
          has && !p.shelf ? item('plus', T('Add to My games', 'Toevoegen aan Mijn spellen'), () => { close(); shelve(); }) : null,
          p.shelf ? item('home', T('Remove from My games', 'Weghalen uit Mijn spellen'), () => { close(); unshelve(); }) : null,
          canShare ? item('share', T('Share game file', 'Spelbestand delen'), () => { close(); shareFile(); }) : null,
          has ? item('download', T('Export as Playdeck Pack (.pack.json)', 'Exporteer als Playdeck Pack (.pack.json)'), () => { close(); exportAsPack(); }) : null,
          has ? item('download', T('Download as HTML', 'Downloaden als HTML'), () => { close(); download(); }) : null,
          item('copy', T('Make a copy', 'Kopie maken'), async () => { close(); const c = await B.duplicate(p.id); if (c) S.go('#/build/' + c.id); })),
        group(item('trash', T('Delete', 'Verwijderen'), () => { close(); confirmDelete(); }, { danger: true })),
      ]);
    }
    /* ---------- publish in the gallery, after three tests ----------
       1. works: the game runs once in a visible test frame (sandbox.html in probe mode): it starts, shows something,
          changes when it is tapped, clicked and played with keys, and reports no errors. A start screen is fine: the probe
          presses its Play/Start button first, like a player would;
       2. played: the maker played this version to the end (window.playdeck.gameOver, B.markPlayed);
       3. review: the game-builder function lets an AI read it (one credit) and gives a ticket only when it passes;
          sk_ai_publish checks that ticket (server/migrations/2026-12-ai-gallery.sql). */
    const published = (v) => v && (p.published || []).find((x) => x.v === v.n) || null;
    function publish() {
      fresh();
      const v = B.version(p);
      if (!v) return;
      const C = App.creator;
      const st = { works: 'todo', works2: '', played: v.played ? 'ok' : 'todo', review: 'todo', problems: [], note: '', busy: false, result: null, done: null };
      let stopProbe = () => {};
      const body = h('div', { class: 'bd-pub' });
      const close = App.modal(() => [
        h('div', { class: 'bd-mhead' }, S.art('globe', 'bd-pub-art'), h('div', null, h('h2', null, T('Publish in the gallery', 'Publiceren in de galerij')),
          h('small', null, T('Version ', 'Versie ') + v.n + ' · ' + p.title))),
        body,
      ], { wide: true, onClose: () => stopProbe() });
      const fix = (text) => { close(); send(text); show('chat'); };
      const KIND = { unsuitable: T('Not for everyone', 'Niet voor iedereen'), personal_data: T('Personal details', 'Persoonlijke gegevens'), network: T('Internet or links', 'Internet of links'),
        deceptive: T('Misleading', 'Misleidend'), technical: T('Does not run in Playdeck', 'Werkt niet in Playdeck'), other: T('Something else', 'Iets anders') };
      function row(state, ic, title, text, ...actions) {
        return h('li', { class: 'bd-test ' + state },
          h('span', { class: 'bd-test-ic', role: 'img', 'aria-label': state === 'ok' ? T('Passed', 'Geslaagd') : state === 'fail' ? T('Not passed', 'Niet geslaagd') : state === 'run' ? T('Busy', 'Bezig') : T('To do', 'Nog te doen') }, icon(state === 'ok' ? 'check' : state === 'fail' ? 'x' : ic)),
          h('div', { class: 'bd-test-main' },
            h('b', null, title),
            text ? h('p', null, text) : null,
            actions.filter(Boolean).length ? h('div', { class: 'bd-test-act' }, actions.filter(Boolean)) : null));
      }
      const stage = h('li', { class: 'bd-probe', hidden: true, 'aria-hidden': 'true' });
      function render() {
        if (st.done) {
          const url = location.origin + location.pathname + '#/c/' + st.done;
          body.replaceChildren(h('div', { class: 'bd-pub-done' }, S.art('trophy', 'ico-art'),
            h('b', null, T('Your game is in the gallery!', 'Je spel staat in de galerij!')),
            h('p', null, T('Everyone can play it now. You can see how often it is played and liked.', 'Iedereen kan het nu spelen. Je ziet hoe vaak het gespeeld en geliket wordt.'))),
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: () => App.share({ title: p.title, text: T(`Play "${p.title}", a game I made in Playdeck`, `Speel "${p.title}", een spel dat ik maakte in Playdeck`), url }) }, icon('share'), T('Share', 'Delen')),
            h('button', { class: 'btn primary', onclick: () => { close(); S.go('#/c/' + st.done); } }, T('View', 'Bekijken'))));
          return;
        }
        const online = C && C.online.enabled(), canPub = C && C.online.canPublish();
        const ready = st.works === 'ok' && st.played === 'ok' && !st.busy;
        const worksText = { todo: T('Playdeck plays your game for a moment (and presses Play on a start screen): it must start, show something, respond to taps and keys, and run without errors.', 'Playdeck speelt je spel even zelf (en drukt op Spelen bij een startscherm): het moet starten, iets laten zien, reageren op tikken en toetsen, en zonder fouten draaien.'),
          run: T('Playing it now…', 'Nu aan het spelen…'), ok: T('It starts, shows something, responds and runs without errors.', 'Het start, laat iets zien, reageert en draait zonder fouten.'), fail: st.works2 }[st.works];
        const reviewText = { todo: T('When you publish, the AI reads your game: suitable for everyone, no personal details, no links to other sites, nothing hidden. This costs 1 AI credit.', 'Bij publiceren leest de AI je spel na: geschikt voor iedereen, geen persoonlijke gegevens, geen links naar andere sites, niets verborgen. Dit kost 1 AI-tegoed.'),
          run: T('The AI is reading your game…', 'De AI leest je spel na…'), ok: T('Approved.', 'Goedgekeurd.'), fail: T('The AI found something to change first:', 'De AI vond iets dat eerst anders moet:') }[st.review];
        body.replaceChildren(...[
          h('p', { class: 'sub' }, T('Before everyone can play your game, Playdeck tests it. All three must pass.', 'Voordat iedereen je spel kan spelen, test Playdeck het. Alle drie moeten slagen.')),
          h('ol', { class: 'bd-tests' },
            row(st.works, 'gamepad', T('The game works', 'Het spel werkt'), worksText,
              st.works === 'fail' ? h('button', { class: 'btn sm', onclick: () => runWorks() }, icon('restart'), T('Test again', 'Opnieuw testen')) : null,
              st.works === 'fail' && st.fixText ? h('button', { class: 'btn sm primary', disabled: !!B.job(p.id), onclick: () => fix(st.fixText) }, icon('wrench'), T('Fix with AI', 'Laat AI het oplossen')) : null),
            stage,
            row(st.played, 'flag', T('You played it to the end', 'Je hebt het zelf uitgespeeld'),
              st.played === 'ok' ? T('You played version ' + v.n + ' until the round was over.', 'Je speelde versie ' + v.n + ' tot het potje voorbij was.')
                : T('Play this version until a round is over (you win or lose). Then you know it can be finished.', 'Speel deze versie tot een potje voorbij is (winnen of verliezen). Dan weet je dat het af te spelen is.'),
              st.played === 'ok' ? null : h('button', { class: 'btn sm primary', onclick: () => { close(); show('play'); pl.restart(); } }, icon('play'), T('Play now', 'Nu spelen')),
              st.played === 'ok' ? null : h('button', { class: 'btn sm', disabled: !!B.job(p.id), onclick: () => fix(T('The game never tells Playdeck that a round is over. Call window.playdeck.gameOver({ score, win }) when the player wins or loses, so a round can end.', 'Het spel laat Playdeck nooit weten dat een potje voorbij is. Roep window.playdeck.gameOver({ score, win }) aan als de speler wint of verliest, zodat een potje kan eindigen.')) }, icon('wrench'), T('No end? Let AI add one', 'Geen einde? Laat AI er een maken'))),
            row(st.review, 'sparkle', T('The AI checked the content', 'De AI heeft de inhoud gecontroleerd'), reviewText,
              st.review === 'fail' ? h('ul', { class: 'bd-problems' }, st.problems.map((x) => h('li', null, h('b', null, KIND[x.kind] || KIND.other), x.text ? ' ' + x.text : ''))) : null,
              st.review === 'fail' ? h('button', { class: 'btn sm primary', disabled: !!B.job(p.id), onclick: () => fix(T('Change the game so it can go into the gallery for everyone: ', 'Pas het spel aan zodat het in de galerij voor iedereen kan: ') + st.problems.map((x) => (KIND[x.kind] || KIND.other) + (x.text ? ': ' + x.text : '')).join(' · ')) }, icon('wrench'), T('Let AI change this', 'Laat AI dit aanpassen')) : null)),
          h('p', { class: 'bd-pub-name' }, T('Name in the gallery: ', 'Naam in de galerij: '), h('b', null, p.title), ' ', h('button', { class: 'linkish', onclick: () => { close(); rename(); } }, T('Change', 'Wijzigen'))),
          h('div', { class: 'bd-pub-icon' }, S.myGames.icon({ id: p.id, title: p.title, art: B.galleryArt(p.art) }),
            h('p', null, B.galleryArt(p.art) ? T('This icon goes along. The AI checks it with the game.', 'Dit icoon gaat mee. De AI controleert het samen met het spel.')
              : p.art && p.art.type === 'img' ? T('A photo stays on your device: the gallery shows the standard icon. Let the AI draw one or pick an emoji to take one along.', 'Een foto blijft op je toestel: de galerij toont het standaardicoon. Laat de AI er een tekenen of kies een emoji om er een mee te nemen.')
                : T('No icon yet: the gallery shows the standard icon.', 'Nog geen icoon: de galerij toont het standaardicoon.'),
              ' ', h('button', { class: 'linkish', onclick: () => { close(); iconPicker(); } }, p.art ? T('Change', 'Wijzigen') : T('Make one', 'Maak er een')))),
          st.note ? h('p', { class: 'pg-note bd-warn', role: 'alert' }, st.note) : null,
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
            !online ? h('button', { class: 'btn primary', disabled: true }, T('Needs a connection', 'Verbinding nodig'))
              : !canPub ? h('button', { class: 'btn primary', onclick: () => { close(); App.cloud.signIn(); } }, icon('user'), T('Sign in to publish', 'Log in om te publiceren'))
                : h('button', { class: 'btn primary', disabled: !ready, onclick: () => go() }, icon('globe'), st.busy ? T('Publishing…', 'Publiceren…') : T('Publish', 'Publiceren'))),
        ].filter(Boolean));
      }
      /* test 1: one run in a visible frame (a hidden one would get no animation frames) */
      async function runWorks() {
        st.works = 'run'; stage.hidden = false; render();
        const text = await B.html.get(p.id, v.n);
        const r = text ? await new Promise((resolve) => {
          const res = { started: false, done: false, errors: [], seen: false, changed: false };
          const frame = h('iframe', { class: 'bd-probe-frame', src: 'sandbox', title: T('Test run of your game', 'Testrun van je spel'), sandbox: 'allow-scripts', referrerpolicy: 'no-referrer', tabindex: '-1' });
          let over = false;
          const end = () => { if (over) return; over = true; clearTimeout(timer); window.removeEventListener('message', onMsg); frame.remove(); resolve(res); };
          const onMsg = (e) => {
            if (e.source !== frame.contentWindow || !e.data || e.data.pd !== 1) return;
            const d = e.data;
            if (d.t === 'boot') frame.contentWindow.postMessage({ pd: 'run', html: text, store: {}, probe: true }, '*');
            else if (d.t === 'ready') res.started = true;
            else if (d.t === 'error') res.errors.push({ msg: String(d.msg || ''), line: d.line | 0 });
            else if (d.t === 'probe') { res.started = true; res.done = true; res.seen = !!d.seen; res.changed = !!d.changed; setTimeout(end, 250); }
          };
          window.addEventListener('message', onMsg);
          // the probe waits up to 4 s for a first picture and then plays for about 3 s
          const timer = setTimeout(end, 20000);
          stopProbe = end;
          stage.replaceChildren(frame);
          // in view: a browser stops the animation frames of a frame scrolled out of sight, and a game drawn in them looks empty
          try { stage.scrollIntoView({ block: 'nearest' }); } catch { /* old browser */ }
        }) : null;
        stage.hidden = true;
        stopProbe = () => {};
        if (!body.isConnected) return;
        st.fixText = '';
        if (!r || !r.started) { st.works = 'fail'; st.works2 = T("The game didn't start.", 'Het spel startte niet.'); st.fixText = T("The game doesn't start: nothing happens when the page loads. Find the cause and fix it.", 'Het spel start niet: er gebeurt niets als de pagina laadt. Zoek de oorzaak en los het op.'); }
        else if (!r.done && !r.errors.length) { st.works = 'fail'; st.works2 = T("The test run didn't finish. Keep this window open and test again.", 'De testrun werd niet afgemaakt. Houd dit venster open en test opnieuw.'); }
        else if (r.errors.length) { const e = r.errors[0]; st.works = 'fail'; st.works2 = T('It hit an error: ', 'Het liep vast op een fout: ') + e.msg + (e.line ? ' (' + T('line ', 'regel ') + e.line + ')' : ''); st.fixText = T('The game hit an error: "' + e.msg + '"' + (e.line ? ' at line ' + e.line : '') + '. Please find the cause and fix it.', 'Het spel liep vast op een fout: "' + e.msg + '"' + (e.line ? ' op regel ' + e.line : '') + '. Zoek de oorzaak en los het op.'); }
        else if (!r.seen) { st.works = 'fail'; st.works2 = T('There was nothing to see.', 'Er was niets te zien.'); st.fixText = T('When the game starts the screen stays empty. Make sure it shows the game (or a start screen) right away.', 'Als het spel start blijft het scherm leeg. Zorg dat het meteen het spel (of een startscherm) laat zien.'); }
        else if (!r.changed) { st.works = 'fail'; st.works2 = T("Nothing changed when it was tapped, clicked or played with the keys.", 'Er veranderde niets bij tikken, klikken of de pijltjestoetsen.'); st.fixText = T('The game does not respond to taps, clicks or the arrow keys and space. Make it react to the player, also on a phone.', 'Het spel reageert niet op tikken, klikken of de pijltjes en spatie. Laat het op de speler reageren, ook op een telefoon.'); }
        else { st.works = 'ok'; st.proof = { seen: r.seen, changed: r.changed }; }
        render();
      }
      /* test 3 and the publish itself */
      async function go() {
        if (st.busy) return;
        if ((p.title || '').trim().length < 2) { st.note = T('Give your game a name of at least 2 letters first.', 'Geef je spel eerst een naam van minstens 2 letters.'); render(); return; }
        st.busy = true; st.note = ''; st.review = 'run'; render();
        const text = await B.html.get(p.id, v.n);
        let r = null;
        const art = B.galleryArt(p.art);
        try { r = await B.review(text, p.title.trim(), art); }
        catch (e) { st.busy = false; st.review = 'todo'; st.note = B.errorInfo(e.code, signedIn()).text; render(); return; }
        if (!r.ok) { st.busy = false; st.review = 'fail'; st.problems = r.problems || []; render(); return; }
        st.review = 'ok'; render();
        const test = { v: v.n, works: true, played: true, seen: true, changed: true, errors: 0, at: new Date().toISOString().slice(0, 10) };
        try {
          const res = await C.online.aiPublish(p.title, text, test, r.ticket, art);
          B.markPublished(p, v.n, res.code);
          st.done = res.code;
          App.sfx.win(); App.confetti();
        } catch (e) {
          const m = /already published (\w+)/.exec(String(e && e.message));
          if (m) { B.markPublished(p, v.n, m[1]); st.done = m[1]; }
          else st.note = publishError(e);
        }
        st.busy = false;
        if (body.isConnected) render();
      }
      render();
      runWorks();
    }
    function publishError(e) {
      const m = String((e && e.message) || '');
      if (/sign in required/.test(m)) return T('Sign in to publish.', 'Log in om te publiceren.');
      if (/too many/.test(m)) return T('You published 5 games today. Try again tomorrow.', 'Je hebt vandaag al 5 spellen gepubliceerd. Probeer het morgen weer.');
      if (/copy of a gallery game/.test(m)) return T('This game is already in the gallery, made by someone else. Change it first to make it your own.', 'Dit spel staat al in de galerij, gemaakt door iemand anders. Verander het eerst zodat het van jou is.');
      if (/review expired/.test(m)) return T('That took too long. Publish again.', 'Dat duurde te lang. Publiceer opnieuw.');
      if (/not configured/.test(m)) return T('Publishing is not set up on this server yet.', 'Publiceren is nog niet ingesteld op deze server.');
      if (/offline|timeout|Failed to fetch|NetworkError/.test(m)) return T('No connection to the server.', 'Geen verbinding met de server.');
      return T('Something went wrong. Please try again.', 'Er ging iets mis. Probeer het opnieuw.');
    }
    function modelName(id) {
      const m = id !== 'auto' && (B.models() || []).find((x) => x.id === id);
      return m ? m.label : T('Automatic', 'Automatisch');
    }
    function pickModel() {
      const cur = B.model();
      const free = h('span', { class: 'bd-tag' }, T('free', 'gratis'));
      const row = (id, label, note, isFree) => h('button', { class: 'bd-vrow' + (id === cur ? ' cur' : ''), 'aria-pressed': String(id === cur), onclick: () => { B.setModel(id); done(); } },
        h('b', null, label, isFree ? free.cloneNode(true) : null), note ? h('span', null, note) : null);
      let done = () => {};
      App.modal((close) => {
        done = close;
        return [
          h('h2', null, T('AI model', 'AI-model')),
          h('p', { class: 'sub' }, T('Free models have a daily limit for everyone together. On Automatic, Playdeck switches to the next model when one is busy or out of credits.', 'Gratis modellen hebben een daglimiet voor iedereen samen. Op Automatisch stapt Playdeck over op het volgende model als er een druk is of geen tegoed meer heeft.')),
          h('div', { class: 'bd-versions' },
            row('auto', T('Automatic', 'Automatisch'), T('Recommended: always the first model with credits left', 'Aanbevolen: steeds het eerste model met tegoed'), false),
            B.models().map((m) => row(m.id, m.label, m.id === cur ? T('Others take over when this one is busy', 'Andere nemen het over als dit model druk is') : '', m.free))),
        ];
      });
    }
    function confirmDelete() {
      App.modal((close) => [
        h('h2', null, T('Delete this game?', 'Dit spel verwijderen?')),
        h('p', { class: 'sub' }, p.shelf ? T('The game, its versions and the chat are removed from this device, and it leaves My games.', 'Het spel, de versies en de chat verdwijnen van dit toestel, en het gaat uit Mijn spellen.')
          : T('The game, its versions and the chat are removed from this device.', 'Het spel, de versies en de chat verdwijnen van dit toestel.')),
        h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
          h('button', { class: 'btn danger', onclick: async () => { close(); await B.remove(p.id); S.go('#/build'); } }, T('Delete', 'Verwijderen'))),
      ]);
    }
    function creditsInfo() {
      const q = B.quota();
      if (!q) return;
      App.modal((close) => [
        S.art('sparkle', 'ico-art', '#F2C641'),
        h('h2', null, T(q.left + ' AI credits left today', 'Nog ' + q.left + ' AI-tegoed vandaag')),
        h('p', { class: 'sub' }, T('Every message to the AI uses one credit, out of ' + q.limit + ' a day.', 'Elk bericht aan de AI kost één tegoed, van de ' + q.limit + ' per dag.') + ' ' +
          (signedIn() ? T('New credits come at midnight (UTC).', 'Om middernacht (UTC) komt er nieuw tegoed.') : T('Sign in to get more credits every day.', 'Log in voor meer tegoed per dag.'))),
        h('div', { class: 'actions' }, signedIn() ? h('button', { class: 'btn primary', onclick: close }, T('OK', 'Oké'))
          : [h('button', { class: 'btn', onclick: close }, T('Not now', 'Niet nu')), h('button', { class: 'btn primary', onclick: () => { close(); App.cloud.signIn(); } }, icon('user'), T('Sign in', 'Inloggen'))]),
      ]);
    }
    const showQuota = (q) => {
      if (!q || q.left == null) { credits.hidden = true; return; }
      credits.hidden = false;
      credits.classList.toggle('low', q.left <= 2);
      credits.querySelector('span').textContent = q.left;
      credits.setAttribute('aria-label', T(q.left + ' AI credits left today', 'Nog ' + q.left + ' AI-tegoed vandaag'));
      credits.title = credits.getAttribute('aria-label');
    };
    const offQuota = B.onQuota(showQuota);
    showQuota(B.quota());
    if (B.available() && App.link.up()) B.fetchQuota().catch(() => {});

    /* start */
    renderLog();
    loadGame(true);
    busyUi(!!B.job(p.id));
    if (B.job(p.id)) follow(B.job(p.id));
    if (!B.available()) form.classList.add('off');
    if (wide() && !pendingStart && !coarse()) setTimeout(() => input.focus(), 60);
    if (pendingStart && pendingStart.id === p.id) {
      const s = pendingStart;
      pendingStart = null;
      send(s.text, s.image ? { image: s.image, thumb: s.thumb } : null);
    }
    // side by side ('both') on wide screens, one tab at a time on phones
    const onWide = () => layout();
    const mq = matchMedia('(min-width: 900px)');
    onWide();
    mq.addEventListener ? mq.addEventListener('change', onWide) : mq.addListener(onWide);

    cleanup = () => {
      if (offJob) offJob();
      clearInterval(tick);
      keepAwake(false);
      offQuota();
      pl.destroy();
      unfit();
      mq.removeEventListener ? mq.removeEventListener('change', onWide) : mq.removeListener(onWide);
    };
  }
})(window.App);
