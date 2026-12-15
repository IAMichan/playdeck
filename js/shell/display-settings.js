/* Accessibility and display: the group in Settings, the fullscreen button in a game's top bar, and keeping the
   screen on during games. The settings themselves live in js/core/display.js (applied before the first paint);
   see docs/accessibility.md. */
(function (App) {
  'use strict';
  const { h, T } = App;
  const S = App.shell;
  const D = App.display;

  /* ---------- full screen ----------
     html[data-fs]: only the game, without the top bar and the score tiles (styles in js/shell/fit.js). A tap on the
     empty room around the game, the small button in the corner, the mouse at the top edge or Tab brings both back
     for a moment over the game (html[data-fs-ui]). Works everywhere, also on iPhone; where the browser has the
     Fullscreen API (webkit names for older iPads) it also hides the browser's own bars. */
  const doc = document, html = document.documentElement;
  let viaApi = false; // we asked the browser for full screen: leaving it there (Esc) ends the mode too
  const api = {
    supported: () => !!((doc.fullscreenEnabled || doc.webkitFullscreenEnabled) && (html.requestFullscreen || html.webkitRequestFullscreen)),
    active: () => !!(doc.fullscreenElement || doc.webkitFullscreenElement),
  };
  function changed() {
    repaint();
    // games that size themselves from the window measure again
    try { window.dispatchEvent(new Event('resize')); } catch { /* old browsers */ }
  }
  const FS = {
    supported: () => true, // without the Fullscreen API the game still gets the whole page
    active: () => html.hasAttribute('data-fs'),
    enter() {
      if (FS.active()) return Promise.resolve();
      html.setAttribute('data-fs', '');
      App.loadScript('js/shell/fit.js');
      cornerBtn();
      changed();
      if (!api.supported() || api.active()) return Promise.resolve();
      const f = html.requestFullscreen || html.webkitRequestFullscreen;
      try {
        return Promise.resolve(f && f.call(html, { navigationUI: 'hide' })).then(() => { viaApi = api.active() || viaApi; }, () => {});
      } catch { return Promise.resolve(); }
    },
    exit() {
      if (!FS.active()) return Promise.resolve();
      html.removeAttribute('data-fs');
      hideUi();
      changed();
      doc.querySelector('.fs-reveal')?.remove();
      const was = viaApi;
      viaApi = false;
      const f = doc.exitFullscreen || doc.webkitExitFullscreen;
      try { return Promise.resolve(was && api.active() && f && f.call(doc)).catch(() => {}); } catch { return Promise.resolve(); }
    },
    toggle: () => (FS.active() ? FS.exit() : FS.enter()),
  };
  App.fullscreen = FS;

  const ICON_ENTER = '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>';
  const ICON_EXIT = '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>';
  function paintFs(b) {
    const on = FS.active(), label = on ? T('Exit full screen', 'Volledig scherm sluiten') : T('Full screen', 'Volledig scherm');
    b.title = label;
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(on));
    b.replaceChildren(App.svg(on ? ICON_EXIT : ICON_ENTER));
  }
  /** The button for the top bar of a game (js/shell/chrome.js). */
  S.fullscreenBtn = function () {
    const b = h('button', { class: 'icon-btn fs-btn', onclick: () => FS.toggle() });
    paintFs(b);
    return b;
  };
  /* ---------- the controls over the game, for a moment ---------- */
  const UI_MS = 3500;
  let uiTimer = 0;
  const uiOn = () => html.hasAttribute('data-fs-ui');
  const topBar = () => doc.querySelector('#app .game-top');
  /** Hide again after a while, unless the pointer or the focus is on the controls, or a dialog is open. */
  function armHide() {
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => {
      const bar = topBar(), stats = doc.querySelector('.game-main .stage .g-bar');
      const busy = [bar, stats].some((el) => el && (el.matches(':hover') || el.contains(doc.activeElement)));
      if (busy || doc.querySelector('.modal-bg, .modal')) armHide();
      else hideUi();
    }, UI_MS);
  }
  function showUi() {
    if (!FS.active()) return;
    html.setAttribute('data-fs-ui', '');
    armHide();
  }
  function hideUi() {
    clearTimeout(uiTimer);
    if (!uiOn()) return;
    const bar = topBar(), had = bar && bar.contains(doc.activeElement);
    html.removeAttribute('data-fs-ui');
    if (had) doc.querySelector('.fs-reveal')?.focus(); // the focus may not vanish with the bar
  }
  /** One small button in the corner shows the controls (the top bar, with the button to leave full screen). */
  function cornerBtn() {
    if (doc.querySelector('.fs-reveal')) return;
    const label = T('Show controls', 'Bediening tonen');
    const b = h('button', { type: 'button', class: 'icon-btn fs-reveal', title: label, 'aria-label': label, onclick: () => {
      showUi();
      // from the keyboard: on to the first button of the bar
      if (b.matches(':focus-visible')) requestAnimationFrame(() => topBar()?.querySelector('button')?.focus());
    } }, App.svg('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'));
    doc.body.appendChild(b);
  }
  // a tap on the empty room around the game (not on the game itself: that is playing) shows or hides the controls
  doc.addEventListener('click', (e) => {
    if (!FS.active() || e.defaultPrevented || doc.querySelector('.modal-bg, .modal')) return;
    const t = e.target;
    if (!(t instanceof Element) || !t.matches('html, body, #app, .game-main, .game-main > .stage, .game-main [data-split], .game-main [data-cols]')) return;
    if (uiOn()) hideUi(); else showUi();
  });
  // the mouse at the top edge; using the bar keeps it there
  doc.addEventListener('pointermove', (e) => {
    if (!FS.active() || e.pointerType !== 'mouse') return;
    if (e.clientY < 24) showUi();
    else if (uiOn()) armHide();
  }, { passive: true });
  doc.addEventListener('focusin', (e) => {
    if (FS.active() && e.target instanceof Element && e.target.closest('#app .game-top, .game-main .stage .g-bar')) showUi();
  });
  const repaint = () => document.querySelectorAll('.fs-btn').forEach(paintFs);
  function apiChange() {
    if (api.active()) return repaint();
    // the browser left full screen (Esc): leave the mode with it
    if (viaApi) { viaApi = false; FS.exit(); }
    else repaint();
  }
  doc.addEventListener('fullscreenchange', apiChange);
  doc.addEventListener('webkitfullscreenchange', apiChange);
  // Esc leaves it without the Fullscreen API too, unless a dialog is open
  // (first Esc with the controls shown only hides them)
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !FS.active() || doc.querySelector('.modal-bg, .modal')) return;
    if (uiOn()) { e.preventDefault(); hideUi(); return; }
    if (api.active()) return;
    e.preventDefault(); // used: the game menu (js/shell/controls.js) stays closed
    FS.exit();
  });

  /* ---------- keep the screen on during games ---------- */
  let unhold = null;
  function syncWake() {
    const want = D.get().wake && !!S.current();
    if (want && !unhold) unhold = App.wake.hold();
    else if (!want && unhold) { unhold(); unhold = null; }
  }
  // fitting a game to a short screen (a phone on its side, full screen): js/shell/fit.js, loaded with the first game
  const fit = () => App.loadScript('js/shell/fit.js').then(() => { if (S.fitStage) { S.fitStage(); setTimeout(S.fitStage, 400); } });
  // mount and unmount (js/shell/view.js): hold the lock while a game is open; after leaving the games, also leave
  // full screen (the button to undo it lives in the game's top bar). A restart unmounts and mounts at once: both wait a tick.
  const mount = S.mount, unmount = S.unmount;
  S.mount = function (...a) { const r = mount.apply(this, a); syncWake(); fit(); return r; };
  S.unmount = function (...a) {
    const r = unmount.apply(this, a);
    setTimeout(() => { syncWake(); if (!S.current() && FS.active()) FS.exit(); }, 0);
    return r;
  };
  D.on(syncWake);

  /* ---------- the keep-screen-on button (top bar of a game) and both buttons in a game's Settings dialog ---------- */
  // the common "keep awake" sign: a cup of coffee. On: it steams; off: it has gone cold (no steam).
  // (not a sun and moon: those are the theme toggle, js/shell/chrome.js)
  const ICON_WAKE = '<path d="M3.5 9h13v5.5a5.5 5.5 0 0 1-5.5 5.5H9a5.5 5.5 0 0 1-5.5-5.5z"/><path d="M16.5 10.5h1.5a3 3 0 0 1 0 6h-1.5"/><path d="M7.5 6.5c-1.2-1.2 1.2-2.3 0-4.5M11.5 6.5c-1.2-1.2 1.2-2.3 0-4.5" stroke-width="2"/>';
  const ICON_SLEEP = '<path d="M3.5 9h13v5.5a5.5 5.5 0 0 1-5.5 5.5H9a5.5 5.5 0 0 1-5.5-5.5z"/><path d="M16.5 10.5h1.5a3 3 0 0 1 0 6h-1.5"/>';
  const wakeIcon = (on) => App.svg(on ? ICON_WAKE : ICON_SLEEP);
  function paintWake(b) {
    const on = D.get().wake, label = on ? T('Screen stays on (tap to turn off)', 'Scherm blijft aan (tik om uit te zetten)') : T('Keep screen on', 'Scherm aan houden');
    b.title = label;
    b.setAttribute('aria-label', T('Keep screen on', 'Scherm aan houden'));
    b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('on', on);
    if (b.dataset.on !== String(on)) { b.dataset.on = String(on); b.replaceChildren(wakeIcon(on)); }
  }
  /** Toggles "Keep screen on" (the same setting as in Settings); null where the browser has no Screen Wake Lock. */
  S.wakeBtn = function () {
    if (!App.wake.supported()) return null;
    const b = h('button', { class: 'icon-btn wake-btn', onclick: () => {
      const on = !D.get().wake;
      D.set({ wake: on });
      App.toast(on ? T('The screen stays on during games', 'Het scherm blijft aan tijdens spellen') : T('The screen may dim again', 'Het scherm mag weer dimmen'));
    } });
    paintWake(b);
    return b;
  };
  D.on(() => document.querySelectorAll('.wake-btn').forEach(paintWake));
  /** Full screen and Keep screen on in a game's Settings dialog (js/shell/view.js): on a narrow phone the top bar
      puts both behind More (⋯), so they are always here too. The menu behind More (S.openGameMenu in js/shell/chrome.js)
      shows them as well and passes its close: full screen then closes the menu first, so the game has the screen. */
  S.gameDisplay = function (close) {
    const wk = App.wake.supported();
    const fsBtn = S.gsRow({ icon: ICON_ENTER, cls: 'gd-fs', label: T('Full screen', 'Volledig scherm'), pressed: FS.active(),
      onclick: () => {
        if (close) close();
        FS.toggle();
        fsBtn.setAttribute('aria-pressed', String(FS.active()));
      } });
    // the row says which it is: a steaming or a cold cup, and the state under the name (as the button in the top bar)
    const wkState = (on) => (on ? T('Screen stays on', 'Scherm blijft aan') : T('Screen may dim', 'Scherm mag dimmen'));
    const wkBtn = wk ? S.gsRow({ icon: wakeIcon(D.get().wake), cls: 'gd-wake', label: T('Keep screen on', 'Scherm aan houden'), pressed: D.get().wake,
      sub: wkState(D.get().wake),
      onclick: () => {
        D.set({ wake: !D.get().wake });
        const on = D.get().wake;
        wkBtn.setAttribute('aria-pressed', String(on));
        wkBtn.querySelector('.gs-ri').replaceChildren(wakeIcon(on));
        wkBtn.querySelector('.gs-rl small').textContent = wkState(on);
      } }) : null;
    return S.gsGroup(T('Screen', 'Scherm'), [fsBtn, wkBtn], 'gs-display');
  };

  /* ---------- the group in Settings (js/shell/settings.js) ---------- */
  const row = (title, sub, ctrl, key) => h('div', { class: 'settings-row', dataset: { display: key } }, h('div', null, h('b', null, title), h('small', null, sub)), ctrl);
  const toggle = (key, label) => {
    const i = h('input', { type: 'checkbox', name: 'display-' + key, checked: D.get()[key], 'aria-label': label, onchange: () => D.set({ [key]: i.checked }) });
    return h('label', { class: 'toggle' }, i, h('i'));
  };
  const seg = (key, opts, label, cls) => {
    const box = h('div', { class: 'seg' + (cls ? ' ' + cls : ''), role: 'group', 'aria-label': label });
    const paint = () => box.querySelectorAll('button').forEach((b) => {
      const on = String(D.get()[key]) === b.dataset.v;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    opts.forEach(([v, text, aria]) => box.appendChild(h('button', { type: 'button', dataset: { v: String(v) }, 'aria-label': aria || null, title: aria || null,
      onclick: () => { D.set({ [key]: v }); paint(); } }, text)));
    paint();
    return box;
  };

  /** Rows for the Accessibility and display group in Settings. */
  S.displayRows = function () {
    const sizes = [T('Default', 'Standaard'), T('Large', 'Groot'), T('Larger', 'Groter'), T('Largest', 'Grootst')];
    return [
      row(T('Colour-blind friendly', 'Kleurenblindvriendelijk'),
        T('Symbols on coloured pieces and orange/blue letter hints', 'Symbolen op gekleurde stukken en oranje/blauwe letterhints'),
        toggle('cb', T('Colour-blind friendly', 'Kleurenblindvriendelijk')), 'cb'),
      row(T('High contrast', 'Hoog contrast'), T('Darker text and stronger lines', 'Donkerdere tekst en sterkere lijnen'),
        toggle('contrast', T('High contrast', 'Hoog contrast')), 'contrast'),
      row(T('Text size', 'Tekstgrootte'), T('In the menus and in most games', 'In de menu\'s en in de meeste spellen'),
        seg('text', sizes.map((l, i) => [i, h('span', { class: 'ts-' + i, 'aria-hidden': 'true' }, 'A'), l]), T('Text size', 'Tekstgrootte'), 'ts-seg'), 'text'),
      row(T('Reduce motion', 'Minder beweging'), T('Fewer animations; System follows your device', 'Minder animaties; Systeem volgt je apparaat'),
        seg('motion', [['system', T('System', 'Systeem')], ['reduce', T('On', 'Aan')], ['full', T('Off', 'Uit')]], T('Reduce motion', 'Minder beweging')), 'motion'),
      App.wake.supported() ? row(T('Keep screen on', 'Scherm aan houden'), T('During games the screen does not dim or lock', 'Tijdens spellen dimt of vergrendelt het scherm niet'),
        toggle('wake', T('Keep screen on during games', 'Scherm aan houden tijdens spellen')), 'wake') : null,
    ];
  };
})(window.App);
