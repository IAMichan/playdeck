/* Game context: the only API a game needs.
   - lifecycle: on/interval/timeout/loop/keys are cleaned up automatically
   - random:    ctx.rng (seeded); ctx.rand/pick/shuffle use it too
   - mode:      ctx.mode ('solo' | 'daily' | 'duel' | 'level' | 'local' | 'nearby' | 'online' | 'custom'), ctx.session
   - make:      ctx.custom: a creation from the editor or the gallery to play (see js/core/creator.js)
   - options:   ctx.option()/ctx.optionSeg() (locked in daily/duel)
   - tune:      ctx.tune(key): a value from the game's tune list, always within its range (see App.tune below)
   - end:       ctx.finish({ win, score }) handles XP, records, duel and the end screen
   - zen:       ctx.zen: relaxed round (no timer shown, no fail state, no records), see docs/game-contract.md
   - assist:    ctx.onUndo(fn)/ctx.onHint(fn) + ctx.canUndo(b)/ctx.canHint(b): the shell's Undo and Hint buttons
   - input:     ctx.input: keyboard and game controller as actions, grid focus, arcade buttons (js/core/input.js)
   See docs/game-contract.md for the full contract. */
(function (App) {
  'use strict';
  const { h, append } = App;
  const T = App.T;
  /* Setting names, for the settings dialog. */
  const OPT_LABEL = { size: T('Size', 'Formaat'), level: T('Level', 'Niveau'), lvl: T('Level', 'Niveau'), var: 'Variant', mode: 'Variant', theme: T('Theme', 'Thema'), shape: T('Shape', 'Vorm'), len: T('Word length', 'Woordlengte'), kind: T('Game', 'Spel'), draw: T('Draw', 'Trekken'), walls: T('Board', 'Speelveld'), ai: T('Opponent', 'Tegenstander'), set: T('Challenges', 'Opdrachten'), goal: T('Play to', 'Spelen tot'), aim: T('Aim', 'Richten'), out: T('Finish', 'Uitgooien'), rule: T('Rules', 'Regels'), board: T('Board', 'Bord'), line: T('In a row', 'Op een rij'), start: T('Start', 'Begin'), fleet: T('Fleet', 'Vloot'), sea: T('Sea', 'Zee'), hand: T('Hand', 'Hand'), trump: T('Trump', 'Troef'), match: T('Match', 'Partij'), bots: T('Computers', 'Computers'),
    diff: T('Level', 'Niveau'), play: T('Play', 'Spelen'), layout: T('Layout', 'Indeling'), hands: T('Hands', 'Handen'), myst: 'Variant', course: T('Course', 'Baan'), map: T('Map', 'Kaart'), suits: T('Suits', 'Kleuren') };
  /* ---------- tune: values players may change ----------
     A game lists them in its 'tune' field (checked by App.tuneErrors in js/core/registry.js). Every value is kept within
     the range the maker chose, also when storage holds something else, so no setting can break a game.
     - feel values (feel: true): the player's own setting, in every mode (they never change how hard a game is)
     - the other values: only in the Sandbox (#/<id>/sandbox: a solo round with session.sandbox); everywhere else the
       maker's default
     The Sandbox has its own copy of every value, so playing with it never changes the normal game. */
  App.tune = {
    items: (game) => (game && Array.isArray(game.tune) ? game.tune : []),
    item: (game, k) => App.tune.items(game).find((t) => t.key === k) || null,
    /** Has values only the Sandbox changes (so a Sandbox is worth offering). A game only played with other devices has
        no Sandbox: that is a round of your own. */
    hasSandbox: (game) => !(game && game.multiplayer && game.multiplayer.devicesOnly) && App.tune.items(game).some((t) => !t.feel),
    /** A value within the range of t, on its step. */
    clean(t, v) {
      if (v == null || v === '' || typeof v === 'boolean') return t.def;
      v = Number(v);
      if (!Number.isFinite(v)) return t.def;
      v = Math.max(t.min, Math.min(t.max, v));
      if (t.step) v = Math.min(t.max, t.min + Math.round((v - t.min) / t.step) * t.step);
      return Math.round(v * 1e6) / 1e6;
    },
    key: (game, where, k) => App.profile.key('g:' + game.id + ':' + (where === 'sandbox' ? 'sandbox:' : 'tune:') + k),
    /** The value of t. where 'sandbox' reads the Sandbox copy; anything else the feel setting, or the default. */
    get(game, t, where) {
      if (where === 'sandbox') return App.tune.clean(t, App.store.get(App.tune.key(game, 'sandbox', t.key), t.def));
      return t.feel ? App.tune.clean(t, App.store.get(App.tune.key(game, 'feel', t.key), t.def)) : t.def;
    },
    set(game, t, where, v) {
      v = App.tune.clean(t, v);
      where = where === 'sandbox' ? 'sandbox' : 'feel';
      if (where === 'feel' && !t.feel) return t.def;
      if (v === t.def) App.store.del(App.tune.key(game, where, t.key)); else App.store.set(App.tune.key(game, where, t.key), v);
      App.tune.changed.forEach((fn) => fn(game, t, v, where));
      return v;
    },
    /** Shown next to a slider: the game's own format, or the number. */
    label: (t, v) => (t.fmt ? String(t.fmt(v)) : String(v)),
    changed: new Set(), // running contexts listen here, so a change applies at once
  };

  /* ---------- game context ---------- */
  /** js/core/wizard.js and css/wizard.css (ctx.wizard, ctx.cards), once: not before the first screen (the startup
      budget in tools/check.mjs) but while idle (js/core/loader.js) or on first use. Resolves to true when loaded;
      a failed load can be tried again. */
  let wizardLoad = null;
  App.loadWizard = function () {
    if (App.wizardKit) return Promise.resolve(true);
    if (wizardLoad) return wizardLoad;
    const load = (el) => new Promise((resolve) => {
      el.onload = () => resolve(true);
      el.onerror = () => { el.remove(); resolve(false); };
      document.head.appendChild(el);
    });
    const css = document.querySelector('link[data-lazy="wizard"]');
    wizardLoad = Promise.all([
      css ? true : load(h('link', { rel: 'stylesheet', href: 'css/wizard.css', 'data-lazy': 'wizard' })),
      load(h('script', { src: 'js/core/wizard.js' })),
    ]).then(() => {
      if (!App.wizardKit) wizardLoad = null;
      return !!App.wizardKit;
    });
    return wizardLoad;
  };
  App.makeContext = function (game, root, hooks) {
    const cleanups = [];
    const key = (k) => App.profile.key('g:' + game.id + ':' + k);
    const session = hooks.session || { mode: 'solo' };
    const seed = session.seed != null ? session.seed >>> 0 : App.randomSeed();
    const rng = App.makeRng(seed);
    const locked = session.options || null; // daily/duel: options are fixed
    const usedOptions = {};
    const saveKey = session.probe || session.tutorial ? null : session.sandbox ? 'save:sandbox' : session.zen ? 'save:zen' : session.mode === 'solo' || !session.mode ? 'save' : session.mode === 'daily' ? 'save:daily:' + session.date : session.mode === 'level' ? 'save:level:' + session.level : null;
    let finished = false;
    const sandbox = !!session.sandbox; // the Sandbox: a solo round where the tune values change and nothing counts
    // the values of ctx.tune(), read once and kept up to date while the game runs
    const tuned = {};
    App.tune.items(game).forEach((t) => { tuned[t.key] = App.tune.get(game, t, sandbox ? 'sandbox' : 'feel'); });
    const onTune = (g, t, v, where) => { if (g === game && (where === 'sandbox') === sandbox && (sandbox || t.feel)) tuned[t.key] = v; };
    App.tune.changed.add(onTune);
    cleanups.push(() => App.tune.changed.delete(onTune));
    let timeFloor = session.timeFloor || 0; // daily: clock of the attempt you are resuming
    // Live score for ghost duels: the clock starts at the first tap or key (or the first score), pauses while the app
    // is hidden, and every score change is a sample [seconds, score]. See js/shell/ghost.js.
    const live = { t0: null, acc: 0, hidden: false, score: null, samples: [] };
    // held: the game stands still while the player looks back (ctx.hold, the referee in js/shell/replay.js)
    let held = false, referee = null;
    const holders = []; // timers that stop and start with it
    const elapsed = () => (live.t0 == null ? live.acc : live.acc + (live.hidden ? 0 : (performance.now() - live.t0) / 1000));
    const startClock = () => { if (live.t0 == null && !finished) live.t0 = performance.now(); };
    const pointsGame = !!(game.score && game.score.unit === 'points');
    // Zen (js/shell/assist.js): bar items to hide (the clock by default) and quiet sound effects unless turned on
    const zen = !!session.zen;
    const zenHide = zen ? [].concat((game.zen && game.zen.hide) || ['time']) : [];
    const sfx = zen && !App.store.get('zenSound', false) ? Object.fromEntries(Object.keys(App.sfx).map((k) => [k, () => {}])) : App.sfx;
    // Undo and Hint as shell buttons (contract fields undo / hints): the game registers what they do
    const assist = { undo: null, hint: null, canUndo: true, canHint: true, hints: 0 };
    const assistChanged = () => { if (hooks.assist) hooks.assist(); };
    // ctx.wizard() and ctx.cards() (js/core/wizard.js): the real element when the file is there, else a placeholder
    // that becomes it as soon as it has loaded
    let kit = null;
    const wizardPart = (make) => {
      if (App.wizardKit) return make(kit || (kit = App.wizardKit(ctx)));
      const box = h('div', { class: 'wiz-wait', 'aria-busy': 'true' });
      App.loadWizard().then((ok) => {
        if (!box.isConnected) return;
        box.replaceWith(ok ? make(kit || (kit = App.wizardKit(ctx))) : h('p', { class: 'empty' }, T("The setup couldn't be loaded. Check your connection and open the game again.", 'Het instellen kon niet geladen worden. Controleer je verbinding en open het spel opnieuw.')));
      });
      return box;
    };
    const ctx = {
      game, root, h, put(el, ...kids) { el.replaceChildren(); App.append(el, kids); return el; }, svg: App.svg, icon: App.icon,
      /** Placeholder for something empty, missing or damaged (S.placeholder in js/shell/uiart.js). */
      placeholder: (o) => App.shell.placeholder(o),
      session, mode: session.mode || 'solo', seed, rng, locked: !!locked, zen,
      players: session.players || null, net: session.net || session.room || null, room: session.room || null,
      /** Drop-in 2..6 player Nearby + Online multiplayer component (js/core/room.js). */
      multiplayer(cfg, container) {
        // the Sandbox is a round of your own: no rooms, or other players would get rules they never chose (and results that count)
        if (sandbox) {
          const el = App.shell.placeholder({ big: true, art: 'users', color: '#2E9C9A', text: T("Playing together isn't possible in the Sandbox: there everything is only for you.", 'Samen spelen kan niet in de zandbak: daar is alles alleen voor jou.'),
            actions: h('button', { class: 'btn', onclick: () => App.go('#/' + game.id) }, T('Normal game', 'Normaal spel')) });
          (container || root).appendChild(el);
          return { showLobby() {}, stop() {} };
        }
        return App.room.mount(container || root, ctx, cfg);
      },
      /** Make: the data of a player's own creation to play instead of a generated round (js/core/creator.js). */
      custom: session.custom || null,
      /** Tutorials (js/core/tutorial.js): report that the player did a step, e.g. ctx.tutorialStep('placed'). No-op otherwise. */
      tutorialStep(name) { if (session.tutorial && App.coach) App.coach.signal(name); },
      rand: rng.int, pick: rng.pick, range: App.range, shuffle: rng.shuffle,
      fmtTime: App.fmtTime, toast: App.toast, sfx, vibrate: App.vibrate, tone: App.tone,
      css: App.cssVar,
      cleanup(fn) { cleanups.push(fn); },
      on(target, ev, fn, o) { target.addEventListener(ev, fn, o); cleanups.push(() => target.removeEventListener(ev, fn, o)); },
      interval(fn, ms) { const id = setInterval(() => { if (!held) fn(); }, ms); cleanups.push(() => clearInterval(id)); return id; }, // skipped while held
      timeout(fn, ms) { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id; },
      loop(fn) {
        let id, last = performance.now(), alive = true;
        // while held (the referee looks back, js/shell/replay.js) the loop waits, and carries on without a jump.
        // No check on document.hidden: a hidden tab gets no animation frames anyway, and some browsers (headless
        // WebKit) report a page that is on screen as hidden, which froze every game.
        const step = (t) => { if (!alive) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!held) fn(dt, t); id = requestAnimationFrame(step); };
        id = requestAnimationFrame(step);
        const stop = () => { alive = false; cancelAnimationFrame(id); };
        cleanups.push(stop);
        return stop;
      },
      keys(fn) { ctx.on(window, 'keydown', (e) => { if (e.target.tagName === 'INPUT' || document.querySelector('.modal-bg')) return; fn(e); }); },
      setting(k, d) { return App.store.get(key('set:' + k), d); },
      setSetting(k, v) { App.store.set(key('set:' + k), v); },
      /** Option fixed by daily/duel; otherwise the saved preference. */
      option(k, d) {
        // locked (daily/duel/level): anything not fixed gets the default value, so everyone plays the same game
        const v = locked ? (k in locked ? locked[k] : d) : App.store.get(key('set:' + k), d);
        usedOptions[k] = v;
        return v;
      },
      /** Segmented control for an option. When locked: a fixed label. Changing it restarts the game. */
      optionSeg(k, options, d) {
        const v = ctx.option(k, d);
        if (locked) {
          const o = options.find((x) => (Array.isArray(x) ? x[0] : x) === v);
          return h('div', { class: 'choice locked', dataset: { label: OPT_LABEL[k] || '' } }, h('span', { class: 'choice-btn' }, App.icon('lock'), h('span', null, Array.isArray(o) ? o[1] : String(v))));
        }
        const el = ctx.choice(options, v, (nv) => { App.store.set(key('set:' + k), nv); ctx.clearSave(); ctx.restart(); }, k);
        el.optKey = k; // lets the lobby offer this setting before an online or Nearby match
        return el;
      },
      get options() { return Object.assign({}, usedOptions); },
      /** A value from the game's tune list (see App.tune): read it where you use it, e.g. every frame, and a change
          applies at once. Always within the range the game declared. */
      tune(k) { return k in tuned ? tuned[k] : undefined; },
      /** True in the Sandbox: records, XP and achievements don't count there. */
      sandbox,
      save(state) { if (saveKey) App.store.set(key(saveKey), state); },
      load() { return saveKey ? App.store.get(key(saveKey), null) : null; },
      clearSave() { if (saveKey) App.store.del(key(saveKey)); },
      best(k) { return App.store.get(key('best:' + k), null); },
      setBest(k, v, mode) {
        if (zen || sandbox) return false; // Zen rounds and the Sandbox never set records
        const cur = ctx.best(k);
        const better = cur == null || (mode === 'min' ? v < cur : v > cur);
        if (better) App.store.set(key('best:' + k), v);
        return better;
      },
      stat(k, d) { return App.store.get(key('stat:' + k), d); },
      setStat(k, v) { if (!sandbox) App.store.set(key('stat:' + k), v); },
      restart() { hooks.restart(); },
      /** Holds the game while the player looks back at what just happened (the referee, js/shell/replay.js): every
          ctx.loop waits, every ctx.interval skips, every ctx.timer stops and the play clock too; hold(false) carries on. A game with its own
          requestAnimationFrame or setInterval can read ctx.held. */
      hold(on) {
        if (held === !!on) return;
        held = !!on;
        holders.slice().forEach((f) => f());
      },
      get held() { return held; },
      /** Board games (js/core/turnbased.js): fn() → the round so far as a replay ({ g, s, o, p, m }), for the referee.
          A method, not a field: games often pass on Object.create(ctx). */
      onReferee(fn) { referee = fn; },
      get referee() { return referee; },
      /** Undo/Hint in the top bar (game fields undo / hints): fn runs on the button, Ctrl/Cmd+Z or H.
          A hint fn that returns false did not give a hint (nothing to reveal) and is not counted. */
      onUndo(fn) { assist.undo = fn; assistChanged(); },
      onHint(fn) { assist.hint = fn; assistChanged(); },
      canUndo(v) { if (assist.canUndo !== (v !== false)) { assist.canUndo = v !== false; assistChanged(); } },
      canHint(v) { if (assist.canHint !== (v !== false)) { assist.canHint = v !== false; assistChanged(); } },
      /** Hints taken with the shell's Hint button this round. */
      get hintsUsed() { return assist.hints; },
      get assist() { return assist; },
      onRestart: null,
      /** Seconds of play so far (from the first tap or key, without time the app was hidden). */
      elapsed,
      /** Report the current score during play, for ghost duels. Games with a points score whose highlighted bar item
          (ctx.bar hl: true) shows the score do not need this: that item reports itself. */
      live(v) {
        v = Number(v);
        if (!Number.isFinite(v) || v === live.score || finished) return;
        startClock();
        live.score = v;
        const t = Math.round(elapsed() * 10) / 10, sm = live.samples, last = sm[sm.length - 1];
        if (last && t - last[0] < 0.3) last[1] = v; else sm.push([t, v]);
        if (sm.length > 600) live.samples = sm.filter((x, i) => i % 2 === 0 || i === sm.length - 1);
      },
      get liveScore() { return live.score; },
      /** The score over time [[seconds, score], ...] up to the end, or null if it does not match the final score. */
      timeline(score) {
        const sm = live.samples.slice();
        if (!pointsGame || !sm.length || score == null || live.score !== score || sm.some((x) => x[1] > score)) return null;
        sm.push([Math.round(elapsed() * 10) / 10, score]);
        return sm;
      },
      bar(items) {
        const els = {};
        let scoreKey = null;
        const el = h('div', { class: 'g-bar' }, items.map((it) => {
          if (!it) return null;
          const b = h('b', null, it.value == null ? '–' : it.value);
          els[it.key] = b;
          if (it.hl && pointsGame && scoreKey == null) scoreKey = it.key;
          return h('div', { class: 'stat' + (it.hl ? ' hl' : '') + (zenHide.includes(it.key) ? ' zen-off' : ''), dataset: it.key != null ? { key: it.key } : null }, h('span', null, it.label), b);
        }));
        el.set = (k, v) => {
          if (els[k]) {
            const sv = v == null ? '' : String(v);
            if (els[k].textContent !== sv) els[k].textContent = sv;
          }
          // '1.240', '1,240' and '12/40' (score/target) all read as the score
          if (k === scoreKey && v != null) { const n = String(v).split('/')[0].replace(/[^\d]/g, ''); if (n) ctx.live(+n); }
        };
        el.label = (k, v) => { if (els[k]) els[k].previousSibling.textContent = v; };
        return el;
      },
      /** Settings card (App.settingsCard): one row per setting, name left, control right. */
      settings(rows) { return App.settingsCard(rows); },
      seg(options, value, onChange) {
        // a group of toggle buttons (not a tablist: there are no tab panels), the chosen one aria-pressed
        const el = h('div', { class: 'seg', role: 'group' });
        const btns = options.map((o) => {
          const [v, label] = Array.isArray(o) ? o : [o, o];
          const b = h('button', { type: 'button', class: v === value ? 'active' : '', 'aria-pressed': String(v === value), onclick: () => {
            btns.forEach((x) => { x.classList.remove('active'); x.setAttribute('aria-pressed', 'false'); });
            b.classList.add('active');
            b.setAttribute('aria-pressed', 'true');
            el.value = v;
            onChange(v);
          } }, label);
          return b;
        });
        el.value = value;
        append(el, btns);
        return el;
      },
      /** Compact choice button with a drop-down menu, for settings such as size, level and variant.
          label: name or key of the setting (e.g. 'size'), shown in the settings dialog. */
      choice(options, value, onChange, label) {
        const opts = options.map((o) => (Array.isArray(o) ? o : [o, o]));
        const labelOf = (v) => { const o = opts.find((x) => x[0] === v); return o ? String(o[1]) : String(v); };
        const text = h('span', null, labelOf(value));
        const btn = h('button', { class: 'choice-btn', type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }, text, App.icon('chevD', 'choice-chev'));
        const el = h('div', { class: 'choice', dataset: { label: OPT_LABEL[label] || label || '' } }, btn);
        el.value = value;
        let menu = null;
        const close = (focus) => {
          if (!menu) return;
          menu.remove(); menu = null;
          btn.setAttribute('aria-expanded', 'false');
          document.removeEventListener('pointerdown', outside, true);
          document.removeEventListener('keydown', onKey, true);
          window.removeEventListener('resize', closeNow);
          window.removeEventListener('scroll', closeNow, true);
          if (focus) btn.focus();
        };
        const closeNow = () => close(false);
        const outside = (e) => { if (!menu.contains(e.target) && !btn.contains(e.target)) close(false); };
        const items = () => Array.from(menu.querySelectorAll('[role=option]'));
        const onKey = (e) => {
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
          if (e.key === 'Tab') { close(false); return; }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const list = items(), i = list.indexOf(document.activeElement);
            list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus();
          }
        };
        /** Pick a value, also from outside (the shell's settings dialog). */
        el.options = opts;
        el.choose = (v) => {
          if (v === el.value) return;
          el.value = v; text.textContent = labelOf(v);
          onChange(v);
        };
        const pick = (v) => { close(true); el.choose(v); };
        const open = () => {
          menu = h('div', { class: 'choice-menu', role: 'listbox' }, opts.map(([v, label]) =>
            h('button', { type: 'button', role: 'option', 'aria-selected': String(v === el.value), class: v === el.value ? 'on' : '', onclick: () => pick(v) },
              h('span', null, label), v === el.value ? App.icon('check') : null)));
          document.body.appendChild(menu);
          const r = btn.getBoundingClientRect(), mw = Math.max(menu.offsetWidth, r.width), mh = menu.offsetHeight;
          const left = Math.max(8, Math.min(r.left, innerWidth - mw - 8));
          const below = r.bottom + 6 + mh <= innerHeight - 8 || r.top < mh + 14;
          Object.assign(menu.style, { minWidth: r.width + 'px', left: left + 'px', top: (below ? r.bottom + 6 : r.top - 6 - mh) + 'px' });
          btn.setAttribute('aria-expanded', 'true');
          document.addEventListener('pointerdown', outside, true);
          document.addEventListener('keydown', onKey, true);
          window.addEventListener('resize', closeNow);
          window.addEventListener('scroll', closeNow, true);
          (menu.querySelector('.on') || menu.firstChild).focus({ preventScroll: true });
        };
        btn.addEventListener('click', () => (menu ? close(true) : open()));
        cleanups.push(closeNow);
        return el;
      },
      /* ctx.cards() and ctx.wizard() (step-by-step setup) live in js/core/wizard.js, which is not loaded before the
         first screen: until it is there they give a placeholder that becomes the real element once it has loaded. */
      cards: (...a) => wizardPart((kit) => kit.cards(...a)),
      wizard: (o) => wizardPart((kit) => kit.wizard(o)),
      toggle(label, checked, onChange) {
        const input = h('input', { type: 'checkbox', checked, onchange: () => onChange(input.checked) });
        return h('label', { class: 'toggle' }, input, h('i'), label);
      },
      btn(label, onClick, cls, iconName) {
        // data-icon lets the controller's LB/RB find Undo and Hint (js/shell/controls.js)
        const b = h('button', { class: 'btn sm ' + (cls || ''), onclick: onClick, dataset: iconName ? { icon: iconName } : null }, iconName ? App.icon(iconName) : null, label);
        if (iconName === 'restart') ctx.again = b; // a level: gets 'Level N+1' beside it once passed (js/shell/levels.js)
        return b;
      },
      timer(onTick) {
        let start = 0, acc = 0, running = false, id = null, lastS = -1;
        const tick = (force) => {
          const s = t.get();
          if (!force && s === lastS) return;
          lastS = s;
          if (onTick) onTick(s);
          if (hooks.onTime) hooks.onTime(s);
        };
        const t = {
          get() { return Math.floor((acc + (running ? performance.now() - start : 0)) / 1000); },
          start() { if (running) return; running = true; start = performance.now(); id = setInterval(tick, 250); tick(true); },
          stop() { if (!running) return; acc += performance.now() - start; running = false; clearInterval(id); },
          reset(sec) {
            t.stop();
            // resuming a daily attempt: the clock never goes back to before you left
            if (timeFloor) { sec = Math.max(sec || 0, timeFloor); timeFloor = 0; }
            acc = (sec || 0) * 1000;
            lastS = -1;
            if (onTick) onTick(t.get());
          },
          get running() { return running; },
        };
        cleanups.push(() => t.stop());
        const vis = () => { if ((document.hidden || held) && running) { t.stop(); t._paused = true; } else if (!document.hidden && !held && t._paused) { t._paused = false; t.start(); } };
        ctx.on(document, 'visibilitychange', vis);
        holders.push(vis);
        cleanups.push(() => holders.splice(holders.indexOf(vis), 1));
        return t;
      },
      /** Finish a round. score: number in the unit of game.score (time in seconds, points, moves).
          The shell handles sound, XP, records, achievements, daily/duel and the end screen. */
      finish(o) {
        if (finished) return;
        finished = true;
        o = Object.assign({}, o || {});
        o.options = Object.assign({}, usedOptions, o.options);
        if (o.hints == null && assist.hints) o.hints = assist.hints;
        if (o.ghost === undefined) o.ghost = ctx.timeline(o.score);
        return hooks.finish(o);
      },
      /** @deprecated use finish(); keeps working for older games. */
      end(o) { return ctx.finish(o); },
      get finished() { return finished; },
      /** For games with several rounds in one session (board games): allows another finish(). */
      finishedReset() { finished = false; },
      canvas(w, hgt, parent) {
        const wrap = h('div', { class: 'canvas-wrap' });
        const cv = h('canvas');
        wrap.appendChild(cv);
        (parent || root).appendChild(wrap);
        const g = cv.getContext('2d');
        let rect = null;
        const clearRect = () => { rect = null; };
        ctx.on(window, 'resize', clearRect, { passive: true });
        ctx.on(window, 'scroll', clearRect, { passive: true });
        ctx.on(cv, 'pointerdown', clearRect, { passive: true, capture: true });
        const fit = () => {
          const dpr = Math.min(2, devicePixelRatio || 1);
          cv.width = w * dpr; cv.height = hgt * dpr;
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        /** Another logical size, for a game that fills the screen in full screen (js/games/spiral-bounce.js). */
        const resize = (nw, nh) => {
          w = nw; hgt = nh;
          clearRect();
          fit();
          cv.style.aspectRatio = w + ' / ' + hgt;
        };
        resize(w, hgt);
        // convert client coords to logical coords without forcing layout on every pointermove
        const pt = (e) => {
          const r = rect || (rect = cv.getBoundingClientRect());
          if (!r.width || !r.height) { rect = null; return { x: 0, y: 0 }; }
          return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * hgt };
        };
        return { wrap, cv, g, w, h: hgt, pt, resize };
      },
      swipe(el, fn) {
        let sx = 0, sy = 0, active = false;
        ctx.on(el, 'pointerdown', (e) => { sx = e.clientX; sy = e.clientY; active = true; });
        ctx.on(el, 'pointerup', (e) => {
          if (!active) return; active = false;
          const dx = e.clientX - sx, dy = e.clientY - sy;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return fn(null, e);
          fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up', e);
        });
        ctx.on(el, 'pointercancel', () => (active = false));
      },
    };
    const first = () => startClock();
    ctx.on(root, 'pointerdown', first, true);
    ctx.on(window, 'keydown', first, true);
    const liveVis = () => {
      if (live.t0 == null) return;
      const away = document.hidden || held;
      if (away && !live.hidden) { live.acc += (performance.now() - live.t0) / 1000; live.hidden = true; }
      else if (!away && live.hidden) { live.t0 = performance.now(); live.hidden = false; }
    };
    ctx.on(document, 'visibilitychange', liveVis);
    holders.push(liveVis);
    /** Keyboard and game controller as actions, a focus grid and arcade buttons (js/core/input.js). */
    ctx.input = App.input ? App.input.attach(ctx) : null;
    ctx._cleanup = () => { while (cleanups.length) { try { cleanups.pop()(); } catch (e) { console.error(e); } } };
    return ctx;
  };
})(window.App);
