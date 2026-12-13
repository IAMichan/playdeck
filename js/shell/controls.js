/* Controls in the shell: keyboard and game controller outside the game itself (see js/core/input.js).
   - Arrow keys and the d-pad move the focus between buttons on every screen and in dialogs (keyboard: once
     something has the focus; controller: always), and in games that don't read keys themselves. Enter/A presses.
   - Escape, B and Start in a game open the game menu (continue, how to play, settings, restart, leave), unless the
     game used the key itself. Outside a game Escape and B go back.
   - LB and RB press the game's Undo and Hint buttons (ctx.btn with the 'undo' or 'bulb' icon), unless the game
     maps those buttons itself.
   - S.controlsHelp(game): the 'Controls' section of the help, from the game's `controls` (js/core/registry.js). */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const I = App.input;
  const DIR = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

  App.injectCss('controls', `
  .ctl-help { margin: 0 0 4px; }
  .ctl-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
  .help .ctl-top h3 { margin: 0; }
  .ctl-auto { font-size: 12px; color: var(--muted); text-align: right; }
  /* the devices as equal columns, so every tab stays in view, however narrow the screen */
  .ctl-help .seg.tabs { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); overflow: visible; margin-bottom: 10px; }
  .ctl-help .seg.tabs button { min-width: 0; height: auto; min-height: 44px; padding: 6px 8px; display: flex; align-items: center; justify-content: center; gap: 7px; white-space: normal; line-height: 1.1; text-align: center; }
  .ctl-help .seg.tabs button span { min-width: 0; overflow-wrap: anywhere; }
  .ctl-help .seg svg { width: 19px; height: 19px; flex: none; }
  @media (max-width: 520px) { .ctl-help .seg.tabs button { flex-direction: column; gap: 4px; min-height: 56px; padding: 6px 4px; } }
  .ctl { display: grid; gap: 8px; }
  .ctl-row { display: flex; align-items: center; gap: 12px; min-height: 60px; padding: 10px 12px 10px 14px; box-sizing: border-box;
    background: var(--surface-2, var(--surface)); border: 2px solid var(--line); border-radius: 14px; }
  .ctl-what { flex: 1; min-width: 0; }
  .ctl-do { display: block; font: 800 15px/1.25 var(--round, inherit); color: var(--ink); }
  .ctl-hint { display: block; margin-top: 2px; font-size: 12.5px; line-height: 1.35; color: var(--muted); }
  .ctl-in { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; align-items: center; max-width: 58%; }
  .ctl-or { color: var(--muted); font-size: 12px; }
  .ctl kbd, .ctl-pad { font: 800 13px/1 var(--round, inherit); color: #231F2A; background: #FFFCF5; border: 2px solid var(--edge, #231F2A);
    border-bottom-width: 5px; border-radius: 8px; min-width: 34px; height: 36px; padding: 0 10px; display: inline-grid; place-items: center; white-space: nowrap; box-sizing: border-box; }
  .ctl-pad { border-radius: 99px; border-bottom-width: 4px; }
  .ctl .round { padding: 0; width: 36px; font-weight: 900; font-size: 14px; color: #FFFFFF; }
  .ctl .pa { background: #2F7A40; } .ctl .pb { background: #C23A33; } .ctl .px { background: #2F68B3; } .ctl .py { background: #F2C641; color: #231F2A; }
  .ctl-tap { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 5px 12px 5px 8px; box-sizing: border-box; border-radius: 18px;
    background: var(--hi, #F2C641); color: var(--hi-ink, #231F2A); border: 2px solid var(--edge, #231F2A); border-bottom-width: 4px; font: 800 13px/1.2 var(--round, inherit); }
  .ctl-tap svg { width: 20px; height: 20px; flex: none; }
  .gm-list { display: grid; gap: 10px; margin-top: 14px; }
  .gm-list .btn { justify-content: flex-start; }
  `);

  /* ---------- the Controls section in the help ---------- */
  const KEY_LABEL = () => ({ arrows: '↑ ↓ ← →', space: T('Space', 'Spatie'), enter: 'Enter', esc: 'Esc', escape: 'Esc', backspace: '⌫', delete: 'Delete', tab: 'Tab', shift: 'Shift',
    up: '↑', down: '↓', left: '←', right: '→' });
  const PAD_LABEL = () => ({ dpad: T('D-pad', 'D-pad'), stick: T('Stick', 'Stick') });
  const kbd = (k) => h('kbd', null, KEY_LABEL()[k.toLowerCase().replace(/^arrow(?=up|down|left|right)/, '')] || (k.length === 1 ? k.toUpperCase() : k));
  const padChip = (p) => h('span', { class: 'ctl-pad' + (/^[ABXY]$/.test(p) ? ' round p' + p.toLowerCase() : '') }, PAD_LABEL()[p] || p);
  const list = (items, make) => [].concat(items || []).flatMap((x, i) => (i ? [h('span', { class: 'ctl-or' }, '/'), make(x)] : [make(x)]));
  const DEVICES = () => [['k', 'keyboard', T('Keyboard', 'Toetsenbord')], ['p', 'gamepad', 'Controller'], ['t', 'phone', T('Touch', 'Aanraken')]];
  const cell = (k, c) => (k === 'k' ? list(c.keys, kbd) : k === 'p' ? list(c.pad, padChip) : c.touch ? [h('span', { class: 'ctl-tap' }, icon('tap'), c.touch)] : []);
  // the device the help opens on: the one picked before, else the controller just used, else a touch screen, else the keyboard
  const detected = () => [I.lastSource === 'pad' && 'p', matchMedia('(pointer: coarse)').matches && 't'].filter(Boolean);
  const guess = (ks) => [App.store.get('ctlDevice', null), ...detected(), 'k'].find((k) => ks.includes(k)) || ks[0];

  /** The rows a game shows: its own `controls`, otherwise the general ones, plus Undo/Hint and the game menu. */
  S.controlsFor = function (game) {
    const own = Array.isArray(game.controls) ? game.controls : null;
    const rows = own ? own.slice() : [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between buttons', 'Tussen knoppen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap', 'Tikken'), do: T('Press the button', 'Knop indrukken') },
    ];
    const pads = new Set(rows.flatMap((c) => [].concat(c.pad || [])));
    const stage = S.current && S.current() && S.current().game === game ? document.querySelector('.game-main .stage') : null;
    // the game's own buttons, or the shell's Undo and Hint in the top bar (contract fields undo and hints, js/shell/assist.js)
    if (!pads.has('LB') && (game.undo || (stage && stage.querySelector('[data-icon="undo"]')))) rows.push({ pad: 'LB', touch: T('Undo button', 'Knop Ongedaan'), do: T('Undo', 'Ongedaan maken') });
    if (!pads.has('RB') && (game.hints || (stage && stage.querySelector('[data-icon="bulb"]')))) rows.push({ pad: 'RB', touch: T('Hint button', 'Hintknop'), do: T('Hint', 'Hint') });
    rows.push({ keys: 'Esc', pad: ['Start', 'B'], do: T('Game menu', 'Spelmenu'), hint: T('Pause, settings, restart', 'Pauze, instellingen, opnieuw') });
    return rows;
  };
  S.controlsHelp = function (game) {
    const rows = S.controlsFor(game);
    const own = Array.isArray(game.controls) ? game.controls : null;
    // Touch only once the game says how its own controls work on a touch screen
    const devs = DEVICES().filter(([k]) => (k === 't' ? !own || own.some((c) => c.touch) : rows.some((c) => cell(k, c).length)));
    const box = h('div', { class: 'ctl', role: 'tabpanel' });
    // each action a card: what it does (and a short note) on the left, the key, button or gesture on the right
    const show = (k) => box.replaceChildren(...rows.filter((c) => cell(k, c).length).map((c) =>
      h('div', { class: 'ctl-row' },
        h('span', { class: 'ctl-what' }, h('span', { class: 'ctl-do' }, c.do), c.hint ? h('span', { class: 'ctl-hint' }, c.hint) : null),
        h('span', { class: 'ctl-in' }, cell(k, c)))));
    const first = guess(devs.map((d) => d[0]));
    show(first);
    // say why this tab is open when it was picked for the device, not by the player
    const auto = devs.length > 1 && !App.store.get('ctlDevice', null) && detected().includes(first)
      ? h('span', { class: 'ctl-auto' }, T('Picked for this device', 'Gekozen voor dit apparaat')) : null;
    return h('div', { class: 'help ctl-help' }, h('div', { class: 'ctl-top' }, h('h3', null, T('Controls', 'Besturing')), auto),
      devs.length > 1 ? S.tabs(devs.map(([k, ic, name]) => [k, [icon(ic), h('span', null, name)]]), first, (k) => { App.store.set('ctlDevice', k); if (auto) auto.remove(); show(k); }, T('Controls for', 'Besturing voor')) : null, box);
  };

  /* ---------- the game menu (Escape, B or Start in a game) ---------- */
  const pinRing = () => setTimeout(() => {
    const a = document.activeElement;
    if (a && a !== document.body) I.showRing(() => (document.activeElement === a ? a : null), 'nav');
  }, 80);
  S.gameMenu = function () {
    const cur = S.current && S.current();
    if (!cur || document.querySelector('.modal-bg, .choice-menu')) return;
    const { game } = cur;
    const top = document.querySelector('#app .game-top');
    const restart = top && top.querySelector('[aria-label="' + T('Restart', 'Opnieuw') + '"]');
    const back = top && top.querySelector('.icon-btn.bordered');
    App.modal((close) => [
      h('div', { class: 'gs-head' }, S.gameIcon(game), h('div', null, h('h2', null, game.name), h('small', null, T('Game menu', 'Spelmenu')))),
      h('div', { class: 'gm-list' },
        h('button', { class: 'btn primary', onclick: close }, icon('play'), T('Continue', 'Verder spelen')),
        h('button', { class: 'btn', onclick: () => { close(); S.openHelp(game); } }, icon('help'), T('How to play', 'Uitleg')),
        h('button', { class: 'btn', onclick: () => { close(); S.openGameOptions(game, document.querySelector('.game-main .stage')); } }, icon('settings'), T('Settings', 'Instellingen')),
        restart ? h('button', { class: 'btn', onclick: () => { close(); restart.click(); } }, icon('restart'), T('Restart', 'Opnieuw')) : null,
        back ? h('button', { class: 'btn', onclick: () => { close(); back.click(); } }, icon('back'), T('Leave game', 'Spel verlaten')) : null),
    ], { wide: false });
    if (I.lastSource === 'pad') pinRing();
  };

  /** Back on a screen outside a game: the back button at the top, if there is one. */
  function back() {
    if (S.welcome && S.welcome.active && S.welcome.active()) return;
    const b = document.querySelector('#app .topbar .icon-btn.bordered');
    if (b) b.click();
  }
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  /* The shell reacts after the game: the capture listener adds `late` for this key press, and a listener added
     during the dispatch runs after every listener the game put on window. So `defaultPrevented` tells whether the
     game used the key. */
  let modalAtStart = false;
  window.addEventListener('keydown', (e) => {
    modalAtStart = !!document.querySelector('.modal-bg, .choice-menu');
    if (!e.fromPad && e.isTrusted) I.lastSource = 'keyboard';
    window.addEventListener('keydown', late, { once: true });
  }, true);
  function late(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key, fromPad = !!e.fromPad, cur = S.current && S.current();
    if (I.isTyping(e.target)) { if (fromPad && key === 'Escape') e.target.blur(); return; }
    const dir = DIR[key];
    if (dir) {
      if (e.defaultPrevented) return;
      const open = document.querySelector('.modal-bg, .choice-menu');
      if (open) { if ((modalAtStart || fromPad) && I.nav(dir)) e.preventDefault(); return; }
      if (cur) {
        // a game that reads the arrows itself owns them
        if (cur.ctx.input && cur.ctx.input.usesKeys) return;
        if (I.nav(dir, document.getElementById('app'))) e.preventDefault();
        return;
      }
      if (fromPad || (document.activeElement && document.activeElement !== document.body)) { if (I.nav(dir)) e.preventDefault(); }
      return;
    }
    if (key === 'Escape' || key === 'GamepadStart') {
      if (modalAtStart) {
        // Start in a dialog closes it, like Escape
        if (key === 'GamepadStart') { const x = [...document.querySelectorAll('.modal-bg .modal-x')].pop(); if (x) x.click(); }
        return;
      }
      // a game that used Escape itself (deselect, close a picker) keeps it
      if (document.querySelector('.modal-bg, .choice-menu') || (key === 'Escape' && e.defaultPrevented)) return;
      if (cur) { e.preventDefault(); S.gameMenu(); }
      else if (key === 'Escape') back();
      return;
    }
    if (cur && !modalAtStart && !e.defaultPrevented && (key === 'GamepadLB' || key === 'GamepadRB')) {
      const action = key === 'GamepadLB' ? 'undo' : 'hint';
      if (cur.ctx.input && cur.ctx.input.handles(action)) return;
      const sel = '.game-main .stage [data-icon="' + (action === 'undo' ? 'undo' : 'bulb') + '"], .tb-' + action;
      const b = [...document.querySelectorAll(sel)].find((x) => !x.disabled && !x.hidden && visible(x));
      if (b) { e.preventDefault(); b.click(); }
    }
  }
})(window.App);
