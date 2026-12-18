/* Game view: mount, unmount and restart of a game, plus the help dialog.
   A game only gets an empty 'stage' and a ctx; the shell handles the rest. */
(function (App) {
  'use strict';
  const { h, store } = App;
  const S = App.shell;
  const T = App.T;
  let current = null; // { game, ctx }
  let waiting = 0; // increases with every mount and unmount: a game that finishes loading late doesn't start any more

  S.current = () => current;

  /** A game that isn't loaded yet (js/core/loader.js): a short loading state, then the real mount.
      If the game file can't be fetched (offline before it was ever cached) the player gets a clear message. */
  function mountLater(game, root, session) {
    const ticket = ++waiting;
    root.replaceChildren(S.topbar(game, session), h('main', { class: 'game-main' }, h('div', { class: 'stage' },
      h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, S.gameIcon(game), h('p', null, T('Loading…', 'Laden…'))), S.slowNote())));
    const needLevels = needsLevels(game, session);
    const needDisplay = !S.fullscreenBtn;
    Promise.all([
      App.loaded(game) ? Promise.resolve(game) : App.loadGame(game.id),
      needLevels ? S.loadLevels() : Promise.resolve(true),
      needDisplay ? App.loadScript('js/shell/display-settings.js') : Promise.resolve(true),
    ]).then(([real]) => {
      if (ticket !== waiting || current) return;
      if (real) return S.mount(real, root, session);
      root.querySelector('.load-slow')?.remove(); // the message below says what happened
      root.querySelector('.loading-game')?.replaceChildren(S.gameIcon(game),
        h('p', null, App.link.up() ? T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.') : T("This game isn't on this device yet. Connect to the internet once to download it.", 'Dit spel staat nog niet op dit toestel. Maak één keer verbinding met internet om het te downloaden.')),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => mountLater(game, root, session) }, T('Try again', 'Opnieuw proberen')),
          h('button', { class: 'btn', onclick: () => S.go('#/') }, T('Back to menu', 'Terug naar menu'))));
    });
  }

  /** Whether this round shows the level bar (S.levelBar, js/shell/levels.js) and that file is not there yet: a level,
      or free play of a game with levels; not a duel, a custom game, a replay or the Sandbox. */
  function needsLevels(game, session) {
    if (!App.levels.has(game) || S.levelBar || !S.loadLevels) return false;
    const s = session || {};
    return s.mode === 'level' || !((s.mode === 'duel' && s.duel) || s.mode === 'custom' || s.mode === 'replay' || s.sandbox);
  }

  /** Full screen and Keep screen on (js/shell/display-settings.js) are not worth waiting for: the game starts, and
      they join its top bar, before How to play, once that file is there. */
  function addDisplayButtons(root) {
    App.loadScript('js/shell/display-settings.js').then((ok) => {
      const help = ok && S.fullscreenBtn && root.querySelector('.game-bar .tb-help');
      if (!help || help.parentNode.querySelector('.fs-btn')) return;
      [S.wakeBtn && S.wakeBtn(), S.fullscreenBtn()].forEach((el) => { if (el) { el.classList.add('tb-extra'); help.before(el); } });
    });
  }

  /** session: { mode, seed?, options?, date?, duel?, players?, net? } (solo by default) */
  S.mount = function (game, root, session) {
    if (!App.loaded(game) || needsLevels(game, session)) return mountLater(game, root, session);
    waiting++;
    // 'Surprise me' on the home screen picks the game and then routes here: that round earns a bonus
    session = session || (S.pendingSurprise === game.id ? { mode: 'solo', surprise: true } : { mode: 'solo' });
    S.pendingSurprise = null;
    session = rankedAttempt(game, session);
    if (S.zenSession) session = S.zenSession(game, session); // Zen: js/shell/assist.js
    App.injectCss(game.id, game.css);
    const stage = h('div', { class: 'stage' });
    const main = h('main', { class: 'game-main' }, stage);
    root.replaceChildren(S.topbar(game, session), main);
    const hooks = {
      session,
      restart: S.remount,
      home: () => S.go('#/'),
      played: (win) => S.meta.played(game.id, win),
      // a replay of this round (js/core/clip.js): the end screen links to it, also for a board game with the camera or
      // microphone on (its moves are kept as well, App.replays)
      finish: (o) => S.finish(game, ctx, clip && o ? Object.assign({}, o, { replayClip: clip.finish(o) }) : o, hooks),
      assist: () => S.assistSync && S.assistSync(), // Undo/Hint buttons in the top bar (js/shell/assist.js)
      // daily: remember the clock of the attempt, so leaving and resuming never gives back time
      onTime: session.ranked && session.mode === 'daily' ? trackTime(game, session) : null,
    };
    const ctx = App.makeContext(game, stage, hooks);
    // every game is recorded as a clip, a board game (it replays from its moves) only with the camera or microphone on,
    // see js/core/clip.js
    // (loaded with the first game or while idle; a round that starts before it is in is recorded from then on)
    let clip = null, gone = false;
    const record = () => {
      if (gone || clip || !App.clips) return;
      try { clip = App.clips.start(game, stage, session); } catch (e) { console.warn('[Playdeck] clip', e); }
    };
    if (App.clips) record();
    else App.loadScript('js/core/clip.js').then(record, () => {});
    ctx.cleanup(() => { gone = true; if (clip) clip.stop(); });
    ctx.cleanup(App.usage.open(game, session)); // which game, how and how long (js/core/usage.js)
    current = { game, ctx, root, session, clip: () => clip };
    if (S.tabbar) S.tabbar.update(); // no tab bar over a game
    if (session.surprise) stage.appendChild(h('div', { class: 'mode-banner surprise' }, S.art('dice'), h('span', null, h('b', null, T('Surprise!', 'Verrassing!')), T(` · +${App.progress.SURPRISE_XP} XP bonus when you finish this round`, ` · +${App.progress.SURPRISE_XP} XP bonus als je dit potje uitspeelt`)),
      h('button', { class: 'btn sm', onclick: () => (S.surpriseRoll || S.surprise)() }, T('Another one', 'Een andere'))));
    if (session.zen && S.zenBanner) { stage.classList.add('zen'); stage.appendChild(S.zenBanner(game)); }
    if (session.mode === 'level') stage.appendChild(S.levelBar(game, session));
    else if (session.mode !== 'solo') stage.appendChild(S.modeBanner(game, session, ctx));
    // the Sandbox panel sits beside the game (wide screens) or docked at the bottom (phones), never above it
    if (session.sandbox) { main.classList.add('has-sandbox'); main.appendChild(S.sandboxPanel(game, ctx)); }
    // reactions, spectators and the room menu for games played over Nearby and Online (js/core/social.js)
    if ((session.mode === 'nearby' || session.mode === 'online') && (session.room || session.net)) {
      const mountSocial = () => {
        if (gone || !App.social || !stage.isConnected) return;
        const sx = App.social.bar(session.room || session.net, { scope: stage, opponent: session.opponent, host: session.host, big: session.big });
        stage.appendChild(sx.el);
        ctx.cleanup(sx.destroy);
      };
      if (App.social) mountSocial();
      else App.loadScript('js/core/social.js').then(mountSocial, () => {});
    }
    if (session.mode === 'duel' && session.duel) { const gh = S.ghostHud(game, session.duel, ctx); if (gh) stage.appendChild(gh); }
    else if (App.levels.has(game) && session.mode !== 'custom' && session.mode !== 'replay' && !session.sandbox) { if (session.mode !== 'level') stage.appendChild(S.levelBar(game, session)); } // level mode has its bar above
    // every game keeps its settings (size, difficulty, variant) behind the gear, so the screen holds only the game
    if (session.mode !== 'duel' && session.mode !== 'custom' && session.mode !== 'replay' && !session.sandbox) trackOptions(stage, ctx);
    if (session.mode === 'solo' && !session.sandbox && game.players && game.players.max >= 2 && !game.setup)
      stage.appendChild(h('div', { class: 'mode-banner together' }, S.art('friends'), h('span', null, T('Play with ' + (game.players.max > 2 ? 'up to ' + game.players.max + ' players' : 'two players') + ' on this device', 'Speel met ' + (game.players.max > 2 ? 'maximaal ' + game.players.max : 'z\'n tweeën') + ' op dit toestel')),
        h('button', { class: 'btn sm', onclick: () => S.pickPlayers(game, (players) => { S.unmount(); S.mount(game, root, { mode: 'local', players }); }) }, T('Play together', 'Samen spelen'))));
    if (!session.sandbox) S.meta.touch(game.id); // the Sandbox leaves no trace, also not under Recently played
    try {
      game.mount(stage, ctx);
    } catch (e) {
      console.error('[Playdeck] error in ' + game.id + '.mount()', e);
      stage.replaceChildren(S.placeholder({ big: true, alert: true, art: 'x', text: T("This game couldn't start.", 'Dit spel kon niet starten.'), actions: h('button', { class: 'btn', onclick: () => S.go('#/') }, T('Back to menu', 'Terug naar menu')) }));
    }
    window.scrollTo(0, 0);
    if (!S.fullscreenBtn) addDisplayButtons(root);
    if (S.fitStage) S.fitStage();
    else App.loadScript('js/shell/fit.js').catch(() => {});
    if ((game.help || game.tutorial) && !store.get('seen:' + game.id) && !session.tutorial && session.mode !== 'replay') {
      store.set('seen:' + game.id, true);
      // a game with a tutorial offers it (js/shell/tutorial.js); otherwise the rules
      setTimeout(() => (S.offersTutorial && S.offersTutorial(game, session) ? S.offerTutorial(game) : S.openHelp(game)), 250);
    }
  };

  /** Daily and duel results go on leaderboards and the head-to-head score, so only the first attempt
      counts. Opening the puzzle is that attempt: quit it and come back without a saved position (or
      restart it) and it counts as not completed; whatever you play after that is practice. Games that
      save their progress continue the same attempt, with the clock where you left it.
      Solo, levels and records are for yourself: there you can retry as often as you like. */
  function rankedAttempt(game, session) {
    const s = Object.assign({}, session);
    delete s.ranked; delete s.timeFloor;
    if (s.probe) return s;
    if (s.mode === 'duel') { s.ranked = true; return s; } // the duel screen marks it played on start
    if (s.mode !== 'daily') return s;
    const PR = App.progress, date = s.date;
    if (PR.dailyResult(game.id, date)) return s; // already counted: this is practice
    const att = PR.dailyAttempt(game.id, date);
    if (!att) {
      PR.setDailyAttempt(game.id, { at: Date.now(), time: 0 }, date);
      s.ranked = true;
      return s;
    }
    if (store.get(App.profile.key('g:' + game.id + ':save:daily:' + date), null) != null) {
      s.ranked = true;
      s.timeFloor = att.time || 0;
      return s;
    }
    PR.forfeitDaily(game, date);
    setTimeout(() => App.toast(T('You had already started this challenge. It counts as not completed; this round is practice.', 'Je was al aan deze uitdaging begonnen. Die telt als niet gehaald; dit potje is oefenen.')), 400);
    return s;
  }
  function trackTime(game, session) {
    let last = -1;
    return (sec) => {
      if (sec === last) return;
      last = sec;
      const PR = App.progress, att = PR.dailyAttempt(game.id, session.date);
      if (att && !PR.dailyResult(game.id, session.date)) PR.setDailyAttempt(game.id, Object.assign({}, att, { time: sec }), session.date);
    };
  }

  /** The replay of a game in a sandboxed frame (a community game, a game made with AI): App.clips.framed(game)
      (js/core/clip.js), usable straight away while that file still loads. begin(send) as a round starts, finish(o)
      gives the clip's id or null, close() as the player leaves. */
  S.frameClip = function (game) {
    let real = null, began = null, closed = false;
    const ready = () => (App.clips && App.clips.framed ? Promise.resolve() : App.loadScript('js/core/clip.js'));
    ready().then(() => {
      if (closed || !App.clips || !App.clips.framed) return;
      real = App.clips.framed(game);
      if (began) real.begin(began.send);
    }, () => {});
    return {
      /** send(message, transfer): posts to the game's frame, which runs the recorder (see App.clips.framed). */
      begin(send) { began = { send }; if (real) real.begin(send); },
      finish(o) { began = null; return real ? real.finish(o) : null; },
      close() { closed = true; if (real) real.close(); },
    };
  };

  /* ---------- the referee: look back during a round (js/shell/replay.js, loaded on first use) ---------- */
  /** Whether a round has the referee button: everywhere something is recorded (clips, or a board game's moves). */
  S.refereeFor = (game, session) => !!(game && session && game.replay !== false && !session.sandbox && !session.tutorial && !session.probe && !/^(replay|tv)$/.test(session.mode || ''));
  S.openReferee = function () {
    const cur = current;
    if (!cur || document.querySelector('.rf-modal')) return;
    S.lazy('replay').then((ok) => {
      if (!ok) return App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'));
      if (current === cur) S.replay.referee(cur);
    });
  };

  S.unmount = function () {
    waiting++;
    if (current) { current.ctx._cleanup(); current = null; }
    document.querySelectorAll('.modal-bg').forEach((m) => m.remove());
  };

  /** fresh: a Sandbox restart value changed, so the round must not resume the Sandbox save made with the old one.
      Only the Sandbox save is cleared; a normal save is never thrown away for a slider. */
  S.remount = function (fresh) {
    if (!current) return;
    const { game, root, session, ctx } = current;
    if (fresh === true && session.sandbox) ctx.clearSave();
    S.unmount();
    // a daily/duel puzzle restarts with the same seed; solo gets a new one
    S.mount(game, root, session);
  };

  /* ---------- settings behind the gear ---------- */
  /** Rows that consist only of choice buttons (ctx.choice/optionSeg). */
  const optionRows = (stage) => Array.from(stage.querySelectorAll('.g-row:not(.setup-opts)')).filter((r) => r.children.length && Array.from(r.children).every((c) => c.classList.contains('choice')));
  /** Every setting in the game's rows, also one that shares its row with buttons (a size next to New puzzle).
      A start screen that asks for its settings before the round (.g-row.setup-opts) keeps them in view. */
  const optionChoices = (stage) => Array.from(stage.querySelectorAll('.g-row:not(.setup-opts) > .choice'));
  /** The settings live behind the gear: hide their rows in the game, also when a game (re)draws them later. */
  function trackOptions(stage, ctx) {
    stage.classList.add('opts-in-menu');
    let queued = false;
    const scan = () => {
      queued = false;
      const rows = optionRows(stage), choices = optionChoices(stage);
      rows.forEach((r) => r.classList.add('opt-row'));
      choices.forEach((c) => c.classList.add('opt-row'));
      stage.classList.toggle('has-opts', choices.length > 0);
    };
    const hasOpt = (nodes) => {
      for (const n of nodes) {
        if (n.nodeType !== 1) continue;
        if (n.classList.contains('choice') || n.classList.contains('g-row') || (n.firstElementChild && n.querySelector('.choice'))) return true;
      }
      return false;
    };
    const mo = new MutationObserver((records) => {
      if (queued) return;
      for (const r of records) {
        if (hasOpt(r.addedNodes) || hasOpt(r.removedNodes)) { queued = true; queueMicrotask(scan); return; }
      }
    });
    mo.observe(stage, { childList: true, subtree: true });
    ctx.cleanup(() => mo.disconnect());
    queueMicrotask(scan);
  }

  /* ---------- tune: feel settings and the Sandbox (App.tune in js/core/context.js) ---------- */
  /** One slider for a tune value. where 'sandbox' changes the Sandbox copy, 'feel' the player's feel setting.
      A change applies at once to the running game; values with restart: true start a new round when you let go. */
  S.tuneSlider = function (game, t, where) {
    const v0 = App.tune.get(game, t, where);
    const id = 'tune-' + game.id + '-' + t.key;
    const out = h('output', { for: id }, App.tune.label(t, v0));
    const step = t.step || (t.max - t.min) / 100;
    const input = h('input', { type: 'range', id, min: t.min, max: t.max, step, value: v0, 'data-key': t.key });
    const reset = h('button', { type: 'button', class: 'tune-reset', hidden: v0 === t.def, title: T('Back to standard', 'Terug naar standaard'), 'aria-label': T('Back to standard: ', 'Terug naar standaard: ') + t.name }, App.icon('undo'));
    // how far along the slider is (0 to 1): the track is filled up to the thumb (--p in css/shell.css)
    const fill = (v) => input.style.setProperty('--p', String(Math.max(0, Math.min(1, (v - t.min) / (t.max - t.min || 1)))));
    let row = null;
    const show = (v) => { out.textContent = App.tune.label(t, v); reset.hidden = v === t.def; fill(v); if (row) row.classList.toggle('changed', v !== t.def); };
    fill(v0);
    let dirty = false;
    input.addEventListener('input', () => { show(App.tune.set(game, t, where, input.value)); dirty = true; });
    const commit = () => { if (dirty && t.restart) S.remount(true); dirty = false; };
    input.addEventListener('change', commit);
    reset.addEventListener('click', () => { input.value = t.def; show(App.tune.set(game, t, where, t.def)); dirty = true; commit(); });
    row = h('div', { class: 'tune-row' + (v0 !== t.def ? ' changed' : ''), 'data-key': t.key },
      h('label', { for: id }, h('span', { class: 'tune-name' }, t.name,
        t.restart ? h('span', { class: 'tune-new', title: T('Letting go starts a new round', 'Loslaten start een nieuw potje') }, App.icon('restart'), T('new round', 'nieuw potje')) : null), out),
      h('div', { class: 'tune-ctl' }, input, reset),
      t.desc ? h('small', null, t.desc) : null);
    return row;
  };
  /** The Sandbox: every value of the game on sliders, next to the game so you see what a value does while you change it.
      Wide screens: a sticky side panel with its own scroll. Phones: a dock at the bottom that opens into a sheet; while
      you hold a slider the sheet turns see-through except that one row, so the game underneath stays visible.
      A restart value remounts the round (and this panel): whether the sheet was open and where it was scrolled survive. */
  let sbKeep = { id: null, open: false, scroll: 0 };
  S.sandboxPanel = function (game, ctx) {
    const items = App.tune.items(game);
    if (sbKeep.id !== game.id) sbKeep = { id: game.id, open: false, scroll: 0 };
    const list = h('div', { class: 'tune-list' }, items.map((t) => S.tuneSlider(game, t, 'sandbox')));
    const count = h('span', { class: 'sb-count' });
    const recount = () => {
      const n = items.filter((t) => App.tune.get(game, t, 'sandbox') !== t.def).length;
      count.textContent = n ? T(`${n} changed`, `${n} aangepast`) : T('all standard', 'alles standaard');
      count.classList.toggle('on', n > 0);
      all.disabled = n === 0;
    };
    const all = h('button', { class: 'btn sm', type: 'button', onclick: () => {
      items.forEach((t) => App.tune.set(game, t, 'sandbox', t.def));
      list.replaceChildren(...items.map((t) => S.tuneSlider(game, t, 'sandbox')));
      recount();
      if (items.some((t) => t.restart)) S.remount(true);
    } }, App.icon('restart'), T('All standard', 'Alles standaard'));
    const toggle = h('button', { type: 'button', class: 'sb-toggle', 'aria-controls': 'sb-body-' + game.id },
      h('span', null, T('Values', 'Waarden')), App.icon('chevD'));
    const body = h('div', { class: 'sb-body', id: 'sb-body-' + game.id }, list,
      h('div', { class: 'sb-foot' }, all, h('button', { class: 'btn sm', type: 'button', onclick: () => S.go('#/' + game.id) }, App.icon('back'), T('Normal game', 'Normaal spel'))));
    const panel = h('aside', { class: 'sandbox-panel', 'aria-label': T('Sandbox values', 'Zandbakwaarden') },
      h('div', { class: 'sb-head' },
        S.art('star'),
        h('span', { class: 'sb-title' }, h('b', null, T('Sandbox', 'Zandbak')),
          h('small', null, T("Records, XP and achievements don't count", 'Records, XP en prestaties tellen niet'))),
        count, toggle),
      body);
    const setOpen = (open) => {
      sbKeep.open = open;
      panel.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    setOpen(sbKeep.open);
    toggle.addEventListener('click', () => setOpen(!sbKeep.open));
    recount();
    panel.addEventListener('input', recount);
    panel.addEventListener('click', (e) => { if (e.target.closest('.tune-reset')) recount(); });
    body.addEventListener('scroll', () => { sbKeep.scroll = body.scrollTop; }, { passive: true });
    requestAnimationFrame(() => { body.scrollTop = sbKeep.scroll; });
    // peek: holding a slider shows only that row, so the game under the sheet stays in view (only where the panel is docked)
    const docked = () => getComputedStyle(panel).position === 'fixed';
    const unpeek = () => { panel.classList.remove('peek'); panel.querySelectorAll('.tune-row.held').forEach((r) => r.classList.remove('held')); };
    panel.addEventListener('pointerdown', (e) => {
      const r = e.target.closest('input[type=range]');
      if (!r || !docked()) return;
      r.closest('.tune-row').classList.add('held');
      panel.classList.add('peek');
    });
    ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.addEventListener(ev, unpeek));
    // the page leaves room under the game for the dock, however tall it is
    const ro = window.ResizeObserver ? new ResizeObserver(() => requestAnimationFrame(() => { if (panel.isConnected) document.documentElement.style.setProperty('--sb-h', (docked() ? panel.offsetHeight : 0) + 'px'); })) : null;
    if (ro) ro.observe(panel);
    if (ctx) ctx.cleanup(() => { if (ro) ro.disconnect(); document.documentElement.style.removeProperty('--sb-h'); ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.removeEventListener(ev, unpeek)); });
    return panel;
  };

  /* ---------- rows in a game's Settings dialog (the same toy menu as the Studio's ⋯ menu) ---------- */
  const CHEV_R = '<path d="M9.5 6l6 6-6 6"/>';
  /** One row: an outlined icon tile, a name with an optional line below it, and on the right a chevron
      (it opens something) or, with pressed set, a switch (a toggle button with aria-pressed). */
  S.gsRow = function (o) {
    const b = h('button', { type: 'button', class: 'gs-row' + (o.cls ? ' ' + o.cls : ''), 'aria-pressed': o.pressed == null ? null : String(!!o.pressed), onclick: o.onclick },
      h('span', { class: 'gs-ri', 'aria-hidden': 'true' }, typeof o.icon === 'string' ? App.icon(o.icon) : o.icon),
      h('span', { class: 'gs-rl' }, h('b', null, o.label), o.sub ? h('small', null, o.sub) : null),
      o.pressed == null ? App.svg(CHEV_R, 'gs-rc') : h('span', { class: 'gs-sw', 'aria-hidden': 'true' }));
    return b;
  };
  /** A labelled group of rows in one outlined box; nothing when it has no rows. */
  S.gsGroup = function (label, rows, cls) {
    rows = [].concat(rows || []).flat().filter(Boolean);
    return rows.length ? h('section', { class: 'gs-sec' + (cls ? ' ' + cls : ''), 'aria-label': label },
      h('span', { class: 'opt-label' }, label), h('div', { class: 'gs-menu' }, rows)) : null;
  };

  /** Settings of a game, behind the gear at the top: each setting as a group of buttons (all options
      visible at once; a choice restarts the game, which closes the dialog), the feel sliders, then rows
      grouped as in the app's own menus (ways to play, more, screen), and who made the game and
      everyone who changed it since (S.gameCredits). */
  S.openGameOptions = function (game, stage) {
    const choices = [];
    const cur = S.current(), inSandbox = !!(cur && cur.game === game && cur.session.sandbox);
    const feel = App.tune.items(game).filter((t) => t.feel);
    if (stage) choices.push(...optionChoices(stage).filter((c) => c.choose));
    App.modal((close) => {
      const extra = S.gameOptionsExtra ? S.gameOptionsExtra(game, close) : { play: [], more: [] }; // Zen and statistics: js/shell/assist.js
      const go = (hash) => () => { close(); S.go(hash); };
      const make = App.creator && App.creator.has(game);
      return [
        h('div', { class: 'gs-head' }, S.gameIcon(game), h('div', null, h('h2', null, game.name), h('small', null, T('Settings', 'Instellingen')))),
        choices.length ? h('div', { class: 'gs-opts' },
          h('div', { class: 'opt-list' }, choices.map((c) => h('div', { class: 'opt-group', role: 'group', 'aria-label': c.dataset.label || null },
            c.dataset.label ? h('span', { class: 'opt-label' }, c.dataset.label) : null,
            h('div', { class: 'opt-pills' }, c.options.map(([v, label]) => h('button', { type: 'button', class: v === c.value ? 'on' : '', 'aria-pressed': String(v === c.value),
              onclick: () => { if (v === c.value) return; close(); c.choose(v); } }, label)))))),
          h('p', { class: 'gs-note' }, App.icon('restart'), T('Changing a setting starts a new game.', 'Een andere keuze start een nieuw potje.'))) : null,
        // in the Sandbox its own panel shows every value; elsewhere the feel settings, which count everywhere
        feel.length && !inSandbox ? h('section', { class: 'gs-sec gs-feel', 'aria-label': T('Feel', 'Gevoel') },
          h('span', { class: 'opt-label' }, T('Feel', 'Gevoel')), h('div', { class: 'tune-list gs-box' }, feel.map((t) => S.tuneSlider(game, t, 'feel')))) : null,
        S.gsGroup(T('Ways to play', 'Speelwijze'), [
          ...extra.play,
          App.tune.hasSandbox(game) && !inSandbox ? S.gsRow({ icon: 'flask', label: T('Sandbox', 'Zandbak'),
            sub: T('Play with the rules; records and XP don\'t count', 'Speel met de regels; records en XP tellen niet'), onclick: go('#/' + game.id + '/sandbox') }) : null,
        ]),
        S.gsGroup(T('More', 'Meer'), [
          ...extra.more,
          make ? S.gsRow({ icon: 'pencil', label: T('Make your own', 'Maak je eigen'), sub: T('Build your own version and share it', 'Bouw je eigen versie en deel die'), onclick: go('#/make/' + game.id) }) : null,
          make ? S.gsRow({ icon: 'globe', label: T('Gallery', 'Galerij'), sub: T('Play what others made', 'Speel wat anderen maakten'), onclick: go('#/gallery/' + game.id) }) : null,
        ]),
        App.clips && App.clips.rows ? App.clips.rows(game) : null, // what its replays record (js/core/clip.js)
        S.gameVote ? S.gameVote(game) : null, // what you and other players think of it (js/shell/votes.js)
        S.gameDisplay ? S.gameDisplay() : null,
        S.gameCredits ? S.gameCredits(game) : lateCredits(game), // js/shell/credits.js, loaded while idle
        h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: close }, T('Done', 'Klaar'))),
      ];
    }, { wide: true });
  };

  /** The makers of a game when js/shell/credits.js is not there yet (it loads while idle): filled in once it is. */
  function lateCredits(game) {
    const slot = h('div');
    S.loadCredits().then((ok) => { if (ok && S.gameCredits) slot.replaceWith(S.gameCredits(game)); }); // with the changes (meta-extra.js)
    return slot;
  }

  /** Bar above the game showing which mode you are playing in. */
  S.modeBanner = function (game, s, ctx) {
    const lv = Object.values(s.options || {}).join(' · ');
    const n = s.room && s.room.players ? s.room.players.length : 2;
    const link = s.room || s.net;
    const connBadge = () => {
      if (!link || !link.onStatus) return null;
      const badge = h('span', { class: 'mb-conn', hidden: link.status !== 'reconnecting' }, T('Reconnecting…', 'Opnieuw verbinden…'));
      const off = link.onStatus((st) => { badge.hidden = st !== 'reconnecting'; });
      if (ctx && ctx.cleanup && typeof off === 'function') ctx.cleanup(off);
      return badge;
    };
    if (s.mode === 'daily') return h('div', { class: 'mode-banner daily' }, S.art('calendar'), h('span', null, h('b', null, T('Daily challenge #', 'Dagelijkse uitdaging #') + App.dayNumber()),
      s.ranked ? T(' · everyone plays this puzzle today; only your first attempt counts', ' · iedereen speelt vandaag deze puzzel; alleen je eerste poging telt') : T(' · practice, your first attempt already counts', ' · oefenen, je eerste poging telt al')));
    if (s.mode === 'duel') return h('div', { class: 'mode-banner duel' }, S.art('swords'), h('span', null, h('b', null, App.profile.who(s.duel)), T(' challenges you: ', ' daagt je uit: '), h('b', null, s.duel.win ? App.progress.formatScore(game, s.duel.score) : T('not solved', 'niet gehaald'))));
    if (s.mode === 'nearby') return h('div', { class: 'mode-banner net' }, S.art('nearby'), h('span', null, h('b', null, T('Nearby', 'Dichtbij')), n > 2 ? T(` · ${n} players`, ` · ${n} spelers`) : T(' · connected to ', ' · verbonden met ') + (s.opponent || T('opponent', 'tegenstander'))), connBadge());
    if (s.mode === 'async') return h('div', { class: 'mode-banner net async' }, S.art('clock'), h('span', null, h('b', null, T('At your pace', 'Op je gemak')), T(' · against ', ' · tegen '), App.profile.who({ avatar: s.opponentAvatar, name: s.opponent || T('opponent', 'tegenstander') })),
      s.async && s.async.status !== 'done' ? h('button', { class: 'btn sm', onclick: () => S.turns.resign() }, T('Resign', 'Opgeven')) : null);
    if (s.mode === 'online') return h('div', { class: 'mode-banner net' }, S.art('online'), h('span', null, h('b', null, 'Online'), n > 2 ? T(` · ${n} players`, ` · ${n} spelers`) : T(' · against ', ' · tegen ') + (s.opponent || T('opponent', 'tegenstander'))), connBadge());
    if (s.mode === 'party') return h('div', { class: 'mode-banner party' }, S.art('trophy'), h('span', null, h('b', null, T('Game night', 'Spelavond')), s.player ? [' · ', App.profile.who(s.player), T("'s turn", ' is aan de beurt')] : null));
    if (s.mode === 'race') return h('div', { class: 'mode-banner net' }, S.art('bolt'), h('span', null, h('b', null, 'Race'), n > 2 ? T(` · ${n} players, same puzzle`, ` · ${n} spelers, dezelfde puzzel`) : [T(' · against ', ' · tegen '), App.profile.who({ avatar: s.opponentAvatar, name: s.opponent || T('opponent', 'tegenstander') }), T(', same puzzle', ', dezelfde puzzel')]), connBadge());
    if (s.mode === 'custom' && s.creation) return h('div', { class: 'mode-banner custom' }, S.art('star'), h('span', null, h('b', null, s.creation.title || T('Untitled', 'Zonder naam')),
      s.test ? T(' · test round of your draft', ' · testronde van je concept') : s.creation.author ? T(' · made by ', ' · gemaakt door ') + s.creation.author : ''));
    if (s.mode === 'replay') return h('div', { class: 'mode-banner' }, S.art('play'), h('span', null, h('b', null, T('Replay', 'Herhaling')), ' · ' + (s.replay ? s.replay.p.map((p) => p.n).join(T(' vs ', ' tegen ')) : '')));
    if (s.mode === 'local') return h('div', { class: 'mode-banner' }, S.art('friends'), h('span', null, h('b', null, T('Together', 'Samen')), ' · ' + (s.players || []).map((p) => p.name).join(', ')));
    return h('div', { class: 'mode-banner' }, lv);
  };

  /** Ghost duel: while you play, your challenger's round runs alongside. Points games with a ghost in the duel code
      show their score at the same moment; points games without one show the score to beat; time games show their
      finishing time against your clock. The clock starts at your first tap or key, like it did for the challenger. */
  S.ghostHud = function (game, d, ctx) {
    const unit = game.score && game.score.unit, PR = App.progress;
    if (!d.win || (unit !== 'points' && unit !== 'time') || game.score.better !== (unit === 'time' ? 'min' : 'max')) return null;
    const ghost = unit === 'points' ? d.ghost : null, target = d.score;
    const meBar = h('i', { class: 'gh-me' }), themBar = h('i', { class: 'gh-them' });
    const line = h('span', { class: 'gh-line' });
    const el = h('div', { class: 'ghost-hud', role: 'status', 'aria-live': 'off' },
      h('div', { class: 'gh-top' }, h('span', { class: 'gh-av', 'aria-hidden': 'true' }, App.profile.avatar(d.avatar, 22)), line),
      h('div', { class: 'gh-track' }, themBar, meBar));
    const fmt = (v) => PR.formatScore(game, v);
    const draw = () => {
      if (ctx.finished) return;
      const t = ctx.elapsed(), me = ctx.liveScore || 0;
      let them, max, state, text;
      if (unit === 'time') {
        max = target; them = target; const mine = Math.min(t, target);
        meBar.style.width = (100 * mine) / Math.max(1, max) + '%'; themBar.style.width = '100%';
        state = t > target ? 'behind' : 'even';
        text = t > target ? T(`${d.name} finished in ${fmt(target)}: you are past that time`, `${d.name} was klaar in ${fmt(target)}: die tijd ben je voorbij`)
          : T(`${d.name}: ${fmt(target)} · ${fmt(Math.ceil(target - t))} left to beat it`, `${d.name}: ${fmt(target)} · nog ${fmt(Math.ceil(target - t))} om dat te verslaan`);
      } else if (ghost) {
        const end = ghost[ghost.length - 1][0];
        them = App.duel.ghostAt(ghost, t); max = Math.max(target, me, 1);
        state = me > them ? 'ahead' : me < them ? 'behind' : 'even';
        const diff = me - them, sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
        text = t >= end ? T(`${d.name} ended with ${fmt(target)} · you ${fmt(me)}`, `${d.name} eindigde op ${fmt(target)} · jij ${fmt(me)}`)
          : T(`${d.name} ${fmt(them)} · you ${fmt(me)} (${sign}${fmt(Math.abs(diff))})`, `${d.name} ${fmt(them)} · jij ${fmt(me)} (${sign}${fmt(Math.abs(diff))})`);
      } else {
        them = target; max = Math.max(target, me, 1);
        state = me > target ? 'ahead' : 'even';
        text = me > target ? T(`You beat ${d.name}'s ${fmt(target)}!`, `Je bent ${d.name} voorbij (${fmt(target)})!`) : T(`To beat: ${fmt(target)} · you ${fmt(me)}`, `Te verslaan: ${fmt(target)} · jij ${fmt(me)}`);
      }
      if (unit !== 'time') { meBar.style.width = (100 * me) / max + '%'; themBar.style.width = (100 * them) / max + '%'; }
      el.dataset.state = state;
      if (line.textContent !== text) line.textContent = text;
    };
    draw();
    ctx.interval(draw, 200);
    return el;
  };

  S.openHelp = function (game) {
    // the controls first (what you look for when you open it), then the rules; the buttons stay at the bottom while the rest scrolls
    App.modal((close) => [
      h('div', { class: 'gs-head' }, S.gameIcon(game), h('div', null, h('h2', null, game.name), h('small', null, App.catLabel(game.cat) + ' · ' + T('How to play', 'Uitleg')))),
      S.controlsHelp ? S.controlsHelp(game) : null,
      h('div', { class: 'help help-rules' }, h('h3', null, T('How it works', 'Zo werkt het')), h('div', { html: game.help || '<p>' + game.desc + '</p>' })),
      h('div', { class: 'actions help-go' }, S.tutorialButton ? S.tutorialButton(game, close) : null, h('button', { class: 'btn primary', onclick: close }, T('Got it', 'Begrepen'))),
    ], { wide: true, cls: 'help-modal' });
  };
})(window.App);
