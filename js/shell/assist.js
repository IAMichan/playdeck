/* Assist: the shell's Undo and Hint buttons, and Zen mode.

   Undo / Hint (contract fields `undo: true` and `hints: true | { max?, cost? }`): the top bar of a game gets an Undo
   and/or Hint button as soon as the game registers what they do with ctx.onUndo(fn) / ctx.onHint(fn). ctx.canUndo(b) and
   ctx.canHint(b) grey them out. Keys: Ctrl/Cmd+Z for Undo, H for Hint. Hints taken this way are counted and passed to
   ctx.finish as `hints` when the game does not pass its own count. Other input methods (a gamepad's shoulder buttons,
   for example) use the same actions through App.view.undo() / App.view.hint().

   Zen (contract field `zen: true | { hide?: [bar keys] }`): a relaxed solo round, switched on per game behind the gear.
   The shell hides the clock (bar items with the key 'time', or the keys in zen.hide), keeps sound effects quiet unless
   'Sounds in Zen' is on, gives XP but never touches records, duels or leaderboards, and the game reads ctx.zen to drop
   its fail states (time limits, mistake limits, mines). See docs/game-contract.md. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  App.ICONS.leaf = App.ICONS.leaf || '<path d="M5.5 19.5C4 11 9 4.5 19.5 4.5c.6 9.6-4.6 15-12.4 14.4"/><path d="M5.5 19.5c2.6-4.6 5.8-7.6 9.5-9.5"/>';

  /* ---------- Undo and Hint ---------- */
  const hintCfg = (g) => (g && g.hints && typeof g.hints === 'object' ? g.hints : {});
  /** The running game's assist state, or null. */
  function live() {
    const cur = S.current && S.current();
    if (!cur || !cur.ctx || !cur.ctx.assist) return null;
    return { game: cur.game, ctx: cur.ctx, a: cur.ctx.assist };
  }
  const left = (x) => { const max = hintCfg(x.game).max; return max ? Math.max(0, max - x.a.hints) : Infinity; };
  const can = {
    undo: (x) => !!(x && x.game.undo && x.a.undo && x.a.canUndo && !x.ctx.finished),
    // an explained hint that is still open (App.hintCoach) can always be taken further: its next steps are free
    hint: (x) => !!(x && x.game.hints && x.a.hint && x.a.canHint && !x.ctx.finished && (left(x) > 0 || x.a.hintOpen)),
  };

  App.view = {
    /** Undo the last move of the running game. Returns true when the game had an undo to run. */
    undo() {
      const x = live();
      if (!can.undo(x)) return false;
      try { x.a.undo(); } catch (e) { console.error('[Playdeck] undo failed', e); }
      S.assistSync();
      return true;
    },
    /** Ask the running game for a hint; counted unless the game's handler returns false. */
    hint() {
      const x = live();
      if (!can.hint(x)) return false;
      let r;
      try { r = x.a.hint(); } catch (e) { console.error('[Playdeck] hint failed', e); return false; }
      if (r !== false) x.a.hints++;
      S.assistSync();
      return r !== false;
    },
    canUndo: () => can.undo(live()),
    canHint: () => can.hint(live()),
    /** { undo, hint, hints, left } for the running game (left: hints still allowed, Infinity without a maximum). */
    state() {
      const x = live();
      return x ? { undo: can.undo(x), hint: can.hint(x), hints: x.a.hints, left: left(x) } : { undo: false, hint: false, hints: 0, left: 0 };
    },
  };

  /* ---------- Explained hints (contract `hints: { explain: true }`) ----------
     A hint in three taps: the first marks where to look with a short nudge, the second explains the deduction with the
     cells that prove it, the third applies it. Only the first tap counts as a hint (the handler returns false for the
     others), so hint counting, stars and XP stay as they were. The player can switch it off behind the gear ("Explain
     hints"); then a hint applies the step at once, as before. See docs/game-contract.md, "Zen mode, Undo and Hint". */
  const explainKey = (id) => 'hintx:' + id;
  S.hintExplain = {
    available: (game) => !!(game && game.hints && typeof game.hints === 'object' && game.hints.explain),
    on: (game) => App.profile.get(explainKey(game.id), true) !== false,
    set: (game, on) => App.profile.set(explainKey(game.id), !!on),
  };
  const RANK = { zone: 1, why: 2, goal: 3 };
  /**
   * App.hintCoach(ctx, { cell, find, reveal, key, allow? }) → { el, hint, check, close }
   *  cell(i)  the board element of cell i (it gets data-hx="zone" | "why" | "goal" while the hint is open)
   *  find()   the easiest logical step for the board as it is, or null when there is none:
   *           { name, nudge, text, zone: [i], why: [i], goal: [i], apply() }
   *  reveal() the plain reveal for when find() has nothing: { goal: [i], apply() }, or null
   *  key()    a string that changes whenever the board changes (an open hint closes when it does)
   *  allow()  optional: false refuses a new hint (the game says why), e.g. when its own hint allowance is used up
   *  counted() optional: called once per counted hint, before anything is applied (for the game's own hint count)
   * Register `hint` with ctx.onHint, put `el` under the board, and call `check()` from the game's render.
   */
  App.hintCoach = function (ctx, o) {
    const game = ctx.game;
    let open = null; // { step, stage, key, marked: Map }
    const sr = h('p', { class: 'hx-sr', role: 'status', 'aria-live': 'polite' });
    const name = h('b', { class: 'hx-name' });
    const text = h('p', { class: 'hx-text' });
    const next = h('button', { class: 'btn sm primary hx-next', onclick: () => step() });
    const shut = h('button', { class: 'btn sm ghost hx-close', onclick: () => close(true) }, T('Close', 'Sluiten'));
    const panel = h('div', { class: 'hx-panel', hidden: true }, h('div', { class: 'hx-head' }, icon('bulb'), name), text, h('div', { class: 'hx-acts' }, next, shut));
    const el = h('div', { class: 'hx' }, sr, panel);
    const explainOn = () => S.hintExplain.on(game);
    function unmark() {
      if (!open) return;
      open.marked.forEach((_, i) => { const c = o.cell(i); if (c) c.removeAttribute('data-hx'); });
      open.marked.clear();
    }
    function mark(list, kind) {
      for (const i of list || []) {
        if ((RANK[open.marked.get(i)] || 0) >= RANK[kind]) continue;
        open.marked.set(i, kind);
        const c = o.cell(i);
        if (c) c.setAttribute('data-hx', kind);
      }
    }
    function sync() { ctx.assist.hintOpen = !!open; S.assistSync(); }
    function show() {
      const s = open.step, two = open.stage === 2 || s.none;
      unmark();
      mark(s.zone, 'zone');
      if (two) { mark(s.why, 'why'); if (!s.none) mark(s.goal, 'goal'); }
      name.textContent = s.name;
      text.textContent = two ? s.text : s.nudge;
      next.textContent = s.none ? T('Reveal a square', 'Toon een vakje') : two ? T('Fill it in', 'Vul het in') : T('Why?', 'Waarom?');
      panel.hidden = false;
      panel.dataset.stage = s.none ? 'none' : open.stage;
      sr.textContent = '';
      sr.textContent = s.name + '. ' + text.textContent;
      sync();
    }
    function close(user) {
      if (!open) return;
      const inside = el.contains(document.activeElement);
      unmark();
      open = null;
      panel.hidden = true;
      sr.textContent = '';
      sync();
      if (inside) { const b = document.querySelector('.game-top .tb-hint'); if (b && !b.hidden) b.focus(); }
      if (user) ctx.sfx.tap();
    }
    /** The second and third tap: explain, then apply. */
    function step() {
      if (!open) return;
      if (open.stage === 1 && !open.step.none) { open.stage = 2; show(); return; }
      const s = open.step;
      close();
      s.apply();
    }
    function none() {
      const r = o.reveal();
      if (!r) return null;
      return Object.assign({ none: true, name: T('No step found', 'Geen stap gevonden'), zone: [], why: [],
        nudge: '', text: T('I can’t find a step that follows from the rules alone right now. You can reveal a square instead.', 'Ik vind nu geen stap die alleen uit de regels volgt. Je kunt in plaats daarvan een vakje laten zien.') }, r);
    }
    /** For ctx.onHint: true when a new hint was given (counted), false for the free follow-up taps. */
    function hint() {
      check();
      if (open) { step(); return false; }
      if (o.allow && o.allow() === false) return false;
      const found = o.find();
      if (!explainOn()) {
        const s = found || o.reveal();
        if (!s) return false;
        if (o.counted) o.counted();
        s.apply();
        return true;
      }
      const s = found || none();
      if (!s) return false;
      if (o.counted) o.counted();
      open = { step: s, stage: 1, key: o.key(), marked: new Map() };
      show();
      return true;
    }
    /** Call from the game's render: closes an open hint once the board has changed under it. */
    function check() { if (open && o.key() !== open.key) close(); }
    ctx.cleanup(() => { open = null; ctx.assist.hintOpen = false; });
    return { el, hint, check, close: () => close() };
  };

  /** Buttons for the top bar of a game (hidden until the game registers its handler). */
  S.assistButtons = function (game) {
    if (!game || (!game.undo && !game.hints)) return null;
    const cost = hintCfg(game).cost;
    return h('span', { class: 'tb-assist' },
      game.undo ? h('button', { class: 'icon-btn tb-undo', hidden: true, title: T('Undo (Ctrl+Z)', 'Ongedaan maken (Ctrl+Z)'), 'aria-label': T('Undo', 'Ongedaan maken'), 'aria-keyshortcuts': 'Control+Z Meta+Z', onclick: () => App.view.undo() }, icon('undo')) : null,
      game.hints ? h('button', { class: 'icon-btn tb-hint', hidden: true, title: T('Hint (H)', 'Hint (H)') + (cost ? ' · ' + cost : ''), 'aria-label': 'Hint' + (cost ? ' (' + cost + ')' : ''), 'aria-keyshortcuts': 'H', onclick: () => App.view.hint() }, icon('bulb'), h('b', { class: 'tb-n', hidden: true })) : null);
  };
  /** Brings the buttons in line with the game's state (called by ctx.onUndo/onHint/canUndo/canHint and after a press). */
  S.assistSync = function () {
    const x = live();
    const u = document.querySelector('.game-top .tb-undo'), hb = document.querySelector('.game-top .tb-hint');
    if (u) { u.hidden = !(x && x.a.undo); u.disabled = !can.undo(x); }
    if (hb) {
      hb.hidden = !(x && x.a.hint);
      hb.disabled = !can.hint(x);
      const n = x ? left(x) : Infinity, badge = hb.querySelector('.tb-n');
      badge.hidden = n === Infinity;
      if (n !== Infinity) { badge.textContent = n; hb.setAttribute('aria-label', 'Hint, ' + T(`${n} left`, `nog ${n}`)); }
    }
  };
  /** Ctrl/Cmd+Z and H, for every game with the fields; never while typing or with a dialog open. */
  window.addEventListener('keydown', (e) => {
    const x = live();
    if (!x || e.defaultPrevented || e.altKey) return;
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if (typing || document.querySelector('.modal-bg')) return;
    const k = e.key && e.key.toLowerCase();
    if (k === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey && x.game.undo && x.a.undo) { e.preventDefault(); App.view.undo(); }
    else if (k === 'h' && !e.ctrlKey && !e.metaKey && x.game.hints && x.a.hint) { e.preventDefault(); App.view.hint(); }
  });

  /* ---------- statistics (#/stats, js/shell/stats.js): loaded the first time it opens ---------- */
  let statsJs = null;
  S.screens = S.screens || {};
  S.screens.stats = function (root, param) {
    const stub = S.screens.stats, at = App.nav.hash();
    statsJs = statsJs || new Promise((resolve) => {
      const s = h('script', { src: 'js/shell/stats.js' });
      s.onload = () => resolve(true);
      s.onerror = () => { s.remove(); statsJs = null; resolve(false); };
      document.head.appendChild(s);
    });
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    statsJs.then((ok) => {
      if (App.nav.hash() !== at) return;
      if (ok && S.screens.stats !== stub) return S.screens.stats(root, param);
      App.toast(T("Statistics couldn't be loaded.", 'Statistieken konden niet geladen worden.'));
      S.go('#/');
    });
  };

  /* ---------- Zen ---------- */
  const zenKey = (id) => 'zen:' + id;
  S.zen = {
    /** Can this game be played in Zen in this session? Only alone, outside daily, duels, levels and Make. */
    available: (game, session) => !!(game && game.zen && (!session || !session.mode || session.mode === 'solo') && !(session && session.probe)),
    on: (game) => !!App.profile.get(zenKey(game.id), false),
    set(game, on) {
      App.profile.set(zenKey(game.id), !!on);
      const cur = S.current && S.current();
      if (cur && cur.game.id === game.id) { const root = cur.root; S.unmount(); S.mount(game, root, { mode: 'solo' }); }
    },
  };
  /** Turns a solo session into a Zen session when Zen is on for this game. */
  S.zenSession = function (game, session) {
    if (!S.zen.available(game, session) || !S.zen.on(game)) { if (session.zen) { session = Object.assign({}, session); delete session.zen; } return session; }
    return Object.assign({}, session, { zen: true });
  };
  S.zenBanner = (game) => h('div', { class: 'mode-banner zen-banner' }, S.art('leaf', null, '#4E9F5E'),
    h('span', null, h('b', null, 'Zen'), T(' · no clock, no losing, no records. Take your time.', ' · geen klok, niet verliezen, geen records. Neem de tijd.')),
    h('button', { class: 'btn sm', onclick: () => S.zen.set(game, false) }, T('Leave Zen', 'Zen uit')));

  /** Extra rows in a game's settings (gear), as rows for S.openGameOptions (js/shell/view.js):
      play holds Zen and sounds in Zen, more the game's statistics. */
  S.gameOptionsExtra = function (game, close) {
    const cur = S.current && S.current();
    const zenHere = S.zen.available(game, cur && cur.game.id === game.id ? cur.session : null);
    const zenOn = S.zen.on(game);
    const flip = (onChange) => function () { const on = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', String(on)); onChange(on); };
    return {
      play: [
        zenHere ? S.gsRow({ icon: '<path d="M5 19c0-8.5 5.5-14 14-14 0 8.5-5.5 14-14 14z"/><path d="M5 19l8-8"/>', cls: 'gs-zen', label: T('Zen mode', 'Zen-modus'), pressed: zenOn,
          sub: T('No clock, no losing, no records: just play. Starts a new round.', 'Geen klok, niet verliezen, geen records: gewoon spelen. Start een nieuw potje.'),
          onclick: flip((on) => { close(); S.zen.set(game, on); }) }) : null,
        zenHere && zenOn ? S.gsRow({ icon: 'volume', label: T('Sounds in Zen', 'Geluid in Zen'), pressed: !!App.store.get('zenSound', false),
          onclick: flip((on) => App.store.set('zenSound', on)) }) : null,
        S.hintExplain.available(game) ? S.gsRow({ icon: 'bulb', cls: 'gs-hintx', label: T('Explain hints', 'Hints uitleggen'), pressed: S.hintExplain.on(game),
          sub: T('A hint first shows where to look, then why, and only then fills it in.', 'Een hint wijst eerst aan waar je moet kijken, legt dan uit waarom en vult het pas daarna in.'),
          onclick: flip((on) => S.hintExplain.set(game, on)) }) : null,
      ],
      more: [
        S.gsRow({ icon: 'chart', cls: 'gs-stats', label: T('Statistics', 'Statistieken'), sub: T('Your rounds, records and progress', 'Je potjes, records en voortgang'),
          onclick: () => { close(); S.go('#/stats/' + game.id); } }),
      ],
    };
  };
})(window.App);
