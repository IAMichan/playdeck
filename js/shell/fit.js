/* Fitting a game to a short screen: a phone on its side, or any game in full screen (js/shell/display-settings.js).
   Loaded with the first game that opens, or while the browser is idle (js/core/loader.js), not before the first screen.
   Its styles are here too, so they load with it. */
(function (App) {
  'use strict';
  const S = App.shell;
  const FS = App.fullscreen;
  const doc = document, html = document.documentElement;

  /* ---------- fit a game to a short screen ----------
     A phone on its side (or any game in full screen) has little height. Almost every game puts its play area (a
     board, a canvas) straight in its stage, with bars, buttons and keyboards around it, and follows the width of
     the stage. So on a screen wider than tall that doesn't fit, the stage splits in two (data-split): the play area
     on the left, as large as the height allows, and everything else in a column beside it. Upright in full screen,
     the stage gets the widest width at which the game still fits. Where neither helps (a setup menu, text, a
     canvas that sets its own height) nothing changes and the page scrolls as before. */
  const FIT_MIN = 300, SIDE = 320, SPLIT_MIN = 200, LEDGE = 8;
  const SETUP = '[class*="setup"], .set-card, .wiz';
  const VARS = ['--main-w', '--main-lw', '--main-lh', '--main-z', '--side-n'];
  const shortScreen = () => innerWidth > innerHeight && innerHeight <= 600;
  let fitQueued = 0, fitting = false, fitObs = null, fitStageEl = null;
  function unfit(stage) {
    for (const el of [stage, ...stage.querySelectorAll('[data-split], [data-cols]')]) {
      el.removeAttribute('data-split');
      el.removeAttribute('data-cols');
      VARS.forEach((v) => el.style.removeProperty(v));
    }
    stage.querySelectorAll('[data-fit-main]').forEach((el) => {
      ['data-fit-main', 'data-scaled', 'data-shrunk'].forEach((a) => el.removeAttribute(a));
      VARS.forEach((v) => el.style.removeProperty(v));
    });
    stage.style.removeProperty('max-width');
  }
  // a wrapper with display: contents lays its children out as the box's own
  const items = (el) => [...el.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? items(c) : [c]));
  const shown = (el) => items(el).filter((c) => c.getBoundingClientRect().height > 0 && !/fixed|absolute/.test(getComputedStyle(c).position));
  /** Children that sit one below the other (a column), not an arena of pieces placed by hand. */
  function stacked(el) {
    const kids = shown(el);
    if (kids.length < 2) return false;
    for (let i = 1; i < kids.length; i++) if (kids[i].getBoundingClientRect().top < kids[i - 1].getBoundingClientRect().bottom - 2) return false;
    return true;
  }
  /** Where the parts of the game are: the stage, or the one container a game puts them all in (a party game's card). */
  function boxOf(stage) {
    let box = stage;
    for (let i = 0; i < 2; i++) {
      const all = box.getBoundingClientRect().height || 1;
      const big = shown(box).find((c) => c.getBoundingClientRect().height >= all * 0.8);
      if (!big || big.matches(SETUP) || !stacked(big)) break;
      box = big;
    }
    return box;
  }
  /** The play area: the largest part, if it is shaped like a board or a playing field (not a long menu). */
  function mainOf(box, any) {
    let best = null, area = 0, all = 0;
    const kids = items(box);
    for (const el of kids) {
      if (/fixed|absolute/.test(getComputedStyle(el).position)) continue; // an overlay (a card flying over the table)
      const r = el.getBoundingClientRect(), a = r.width * r.height;
      all += a;
      if (a > area) { area = a; best = el; }
    }
    if (any) return best;
    if (!best || kids.length < 2) return null;
    const r = best.getBoundingClientRect();
    // not a setup menu: a list of choices reads best at full width
    const board = !best.matches(SETUP) && !best.querySelector(SETUP);
    return board && r.width >= SPLIT_MIN && r.height >= 120 && !best.matches('.g-bar, .mode-banner') && r.height <= r.width * 1.7 && area >= all * 0.4 ? best : null;
  }
  function fitStage() {
    fitQueued = 0;
    const stage = doc.querySelector('.game-main:not(.has-sandbox) > .stage:not(.mk-stage)');
    if (stage !== fitStageEl) watchStage(stage);
    if (!stage) return;
    const on = !!S.current() && (FS.active() || shortScreen()) && !stage.querySelector('[data-fit-self]'); // (a game with its own layout for this)
    const root = doc.scrollingElement || html, y = root.scrollTop;
    fitting = true;
    unfit(stage);
    if (on) fitOn(stage, root);
    root.scrollTop = y;
    // the size observer below should only see changes from the game itself, not from this fit
    requestAnimationFrame(() => { fitting = false; });
  }
  /** Wider than the screen: a layout that pushes the game sideways is worse than scrolling down. Checked a moment
      later, once a game that places its pieces itself (cards, tiles) has done so for the new size; that stage then
      keeps to the other layouts. */
  function checkWide(stage, mode) {
    setTimeout(() => {
      const root = doc.scrollingElement || html;
      if (stage.isConnected && (stage.hasAttribute('data-' + mode) || stage.querySelector('[data-' + mode + ']')) && root.scrollWidth > innerWidth + 1) {
        stage.dataset.fitNo = (stage.dataset.fitNo || '') + ' ' + mode;
        fitSoon();
      }
    }, 500);
    return true;
  }
  const allowed = (stage, mode) => !(stage.dataset.fitNo || '').includes(mode);
  function fitOn(stage, root) {
    const avail = innerHeight + 1;
    const cs = getComputedStyle(stage);
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const maxW = FS.active() ? Math.max(FIT_MIN, innerWidth) : 760;
    stage.style.maxWidth = maxW + 'px';
    if (root.scrollHeight <= avail) return;
    const land = innerWidth > innerHeight;
    const box = land ? boxOf(stage) : stage;
    if (land && allowed(stage, 'split') && split(stage, box, root, pad, parseFloat(cs.paddingBottom))) return;
    // no single play area (a drawing and a keyboard, say): the parts in two balanced columns, if that fits; else
    // the play area a little smaller where it stands, if that fits; else the columns if they save much scrolling
    const hOne = root.scrollHeight;
    let hCols = Infinity;
    const cols = (on) => {
      stage.style.maxWidth = (on ? Math.max(maxW, Math.min(innerWidth, 1100)) : maxW) + 'px';
      box.toggleAttribute('data-cols', on);
      return root.scrollHeight;
    };
    if (land && box.children.length > 1 && allowed(stage, 'cols')) {
      hCols = cols(true);
      if (hCols <= avail) return checkWide(stage, 'cols');
      cols(false);
    }
    // one column: the widest stage at which it all fits (narrower only if it then fits: a squeezed game is worse than scrolling)
    const minW = Math.min(maxW, FIT_MIN + pad);
    const tall = (w) => { stage.style.maxWidth = w + 'px'; return root.scrollHeight; };
    if (tall(minW) <= avail) {
      let lo = minW, hi = maxW; // lo fits, hi doesn't
      while (hi - lo > 6) { const mid = Math.round((lo + hi) / 2); if (tall(mid) <= avail) lo = mid; else hi = mid; }
      stage.style.maxWidth = lo + 'px';
      return;
    }
    stage.style.maxWidth = maxW + 'px';
    if (land && shrink(stage, root, avail)) return;
    if (hCols < hOne * 0.85) { cols(true); checkWide(stage, 'cols'); }
  }
  /** Last: a game that is only a little too tall, its play area a little smaller where it stands (not a menu, and
      not below 60 %, 70 % with much text). */
  function shrink(stage, root, avail) {
    const main = mainOf(stage, true);
    if (!main || main.querySelector(SETUP)) return false;
    const h = main.offsetHeight, z = Math.floor((1 - (root.scrollHeight - avail + LEDGE) / h) * 1000) / 1000;
    if (z >= 1 || z < (main.textContent.replace(/\s+/g, '').length > 300 ? 0.7 : 0.6)) return false;
    main.setAttribute('data-fit-main', '');
    main.setAttribute('data-shrunk', '');
    main.style.setProperty('--main-z', String(z));
    main.style.setProperty('--main-lh', h + 'px');
    return true;
  }
  /** Side by side: the play area on the left, the widest at which it stays on screen; where even its narrowest
      doesn't fit (a board with a smallest size, a table with a hand of cards), the play area as a whole is scaled
      down until it fits (transform: scale, so taps still land where they look; not below ZOOM_MIN). */
  function split(stage, box, root, pad, padBottom) {
    const main = mainOf(box), prevMax = stage.style.maxWidth;
    if (!main) return false;
    main.setAttribute('data-fit-main', '');
    box.style.setProperty('--side-n', String(items(box).length - 1));
    box.setAttribute('data-split', '');
    const room = Math.min(box.clientWidth, innerWidth - pad) - SIDE - 20;
    const bottom = innerHeight - padBottom;
    const set = (w) => box.style.setProperty('--main-w', w + 'px');
    // never narrower than what the play area needs (wider content would spill over the column beside it)
    const spills = (w) => { set(w); return main.scrollWidth > main.clientWidth + Math.max(8, main.clientWidth * 0.03); }; // (a ledge or shadow may stick out a little)
    const low = (w) => { set(w); return main.getBoundingClientRect().bottom + root.scrollTop <= bottom - LEDGE; }; // (room for a board's ledge)
    if (room < SPLIT_MIN || spills(room)) { unfit(stage); stage.style.maxWidth = prevMax; return false; }
    let a = SPLIT_MIN, b = room; // a spills (or is the floor), b doesn't
    if (!spills(a)) b = a;
    while (b - a > 6) { const mid = Math.round((a + b) / 2); if (spills(mid)) a = mid; else b = mid; }
    if (low(b)) {
      let lo = b, hi = room;
      if (low(hi)) lo = hi;
      while (hi - lo > 6) { const mid = Math.round((lo + hi) / 2); if (low(mid)) lo = mid; else hi = mid; }
      set(lo);
      return checkWide(stage, 'split');
    }
    // scaled: the width that shows the play area largest, weighing readable text (z twice) above sheer size. A play
    // area with much text (clues, names) stays at 70 % or more; pieces and pegs read smaller (55 %).
    const top = main.getBoundingClientRect().top + root.scrollTop, room2 = bottom - top - LEDGE;
    const ZOOM_MIN = main.textContent.replace(/\s+/g, '').length > 80 ? 0.7 : 0.55;
    let best = null;
    for (let k = 0; k <= 8; k++) {
      const w = Math.round(b + ((room - b) * k) / 8);
      set(w);
      const z = Math.min(1, room2 / main.offsetHeight);
      if (z >= ZOOM_MIN && (!best || w * z * z > best.w * best.z * best.z)) best = { w, z };
    }
    if (!best) { unfit(stage); stage.style.maxWidth = prevMax; return false; } // too small to read: scrolling is better
    const z = Math.floor(best.z * 1000) / 1000;
    set(best.w);
    box.style.setProperty('--main-lw', best.w + 'px');
    box.style.setProperty('--main-lh', main.offsetHeight + 'px');
    box.style.setProperty('--main-z', String(z));
    main.setAttribute('data-scaled', '');
    set(Math.floor(best.w * z));
    return checkWide(stage, 'split');
  }
  function fitSoon() {
    if (fitQueued) return;
    fitQueued = setTimeout(() => requestAnimationFrame(fitStage), 60);
  }
  function watchStage(stage) {
    if (fitObs) fitObs.disconnect();
    fitStageEl = stage;
    if (!stage || typeof ResizeObserver !== 'function') return;
    // a game that changes phase (a setup screen, then the board) changes the height of its stage
    let last = -1;
    // measured in the next frame, not inside the observer: reading the layout there makes WebKit report a "ResizeObserver loop"
    fitObs = new ResizeObserver(() => requestAnimationFrame(() => {
      if (fitting || !stage.isConnected) return;
      const hgt = Math.round(stage.getBoundingClientRect().height);
      if (hgt !== last) { last = hgt; fitSoon(); }
    }));
    fitObs.observe(stage);
  }
  window.addEventListener('resize', fitSoon);
  window.addEventListener('orientationchange', fitSoon);
  S.fitStage = fitSoon;

  App.injectCss('shell-fit', `
/* On its side, a phone has width to spare and little height: a slimmer top bar and less room around the stage. */
@media (orientation: landscape) and (max-height: 600px) {
  .game-top .wrap { height: 48px; }
  .game-top .game-title small { display: none; }
  .game-main > .stage { padding-top: 4px; padding-bottom: calc(4px + var(--safe-b)); gap: 10px; }
  /* the banners above a game (levels, play together) in one slim line */
  .game-main .stage .mode-banner { padding-block: 3px; font-size: 12.5px; line-height: 1.2; }
  .game-main .stage .mode-banner .btn.sm { height: 28px; min-height: 28px; padding-block: 0; }
  .game-main .stage .mode-banner .ui-art { width: 26px; height: 26px; }
  /* the score tiles: label and number on one line */
  .game-main .stage .g-bar .stat { flex-direction: row; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 8px; padding: 6px 12px; }
}
/* Full screen: only the game. The top bar and the score tiles step aside; a tap on the room around the game or the
   small button in the corner (.fs-reveal) brings them back for a moment, over the game (data-fs-ui). */
.fs-reveal { display: none; }
:root[data-fs] .fs-reveal { display: inline-grid; position: fixed; z-index: 40; top: calc(8px + var(--safe-t)); right: calc(8px + env(safe-area-inset-right, 0px));
  width: 36px; height: 36px; opacity: .82; background: var(--surface); }
:root[data-fs] .fs-reveal:hover, :root[data-fs] .fs-reveal:focus-visible { opacity: 1; }
:root[data-fs][data-fs-ui] .fs-reveal { opacity: 0; pointer-events: none; }
:root[data-fs] .game-top { position: fixed; inset: 0 0 auto; z-index: 45; padding-top: var(--safe-t); background: var(--bg);
  border-bottom: 1px solid var(--line); box-shadow: 0 6px 20px rgb(0 0 0 / .14);
  transform: translateY(-105%); visibility: hidden; transition: transform .2s ease, visibility 0s linear .2s; }
:root[data-fs][data-fs-ui] .game-top { transform: none; visibility: visible; transition: transform .2s ease; }
:root[data-fs] .game-main .stage .g-bar { display: none; }
:root[data-fs][data-fs-ui] .game-main .stage .g-bar { display: flex; position: fixed; z-index: 44; left: 50%; top: calc(72px + var(--safe-t));
  width: min(560px, calc(100vw - 24px)); transform: translateX(-50%); margin: 0; animation: fs-ui-in .2s ease; }
@keyframes fs-ui-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  :root[data-fs] .game-top { transition: none; }
  :root[data-fs][data-fs-ui] .game-main .stage .g-bar { animation: none; }
}
/* the game in the middle of the screen: the stage fills the height and centres what it holds (safe: a game taller
   than the screen starts at the top and scrolls, nothing is cut off). The same room above and below, so the middle
   of the game is the middle of the screen. */
:root[data-fs] #app { min-height: 100vh; min-height: 100dvh; }
:root[data-fs] .game-main > .stage { flex: 1; max-width: none; justify-content: safe center; align-content: safe center;
  padding: calc(52px + var(--safe-t)) 12px calc(52px + var(--safe-b)); gap: 10px; }
:root[data-fs] .game-main > .stage > :is(.mode-banner.level, .mode-banner.surprise, .mode-banner.together) { display: none; }
/* on its side, the button sits in the room beside the game instead of above it */
@media (orientation: landscape) {
  :root[data-fs] .game-main > .stage { padding: calc(8px + var(--safe-t)) 56px calc(8px + var(--safe-b)); }
  :root[data-fs][data-fs-ui] .game-main .stage .g-bar { top: calc(60px + var(--safe-t)); }
}
/* nothing to come back from outside a game (it leaves full screen on its own, this is only a safety net) */
:root[data-fs] body:not(:has(.game-main)) .fs-reveal { display: none; }
/* Side by side (data-split on the stage, or on the one container a game puts everything in): the play area
   ([data-fit-main]) on the left at --main-w, every other part in a column beside it, from the top. The last row
   takes what the play area needs beyond the column, so the parts in the column stay together. Scaled ([data-scaled]):
   laid out at --main-lw and shown at --main-z; the negative margins give back the room the scale saves. */
.game-main [data-split] { display: grid !important; justify-content: center; align-items: start; column-gap: 20px; row-gap: 8px;
  grid-template-columns: var(--main-w, 360px) minmax(0, 320px); grid-template-rows: repeat(var(--side-n, 1), auto) 1fr; }
.game-main .stage [data-split], .game-main .stage [data-cols] { width: 100% !important; max-width: none !important; }
.game-main [data-split] > * { grid-column: 2; min-width: 0; width: 100%; max-width: 100%; margin-inline: 0; }
.game-main [data-split] > [data-fit-main], .game-main [data-split] > * > [data-fit-main] { grid-column: 1; grid-row: 1 / -1; justify-self: center; }
.game-main [data-split] [data-fit-main][data-scaled] { width: var(--main-lw) !important; max-width: none !important; justify-self: start;
  transform: scale(var(--main-z)); transform-origin: 0 0;
  margin: 0 calc(var(--main-lw) * (var(--main-z) - 1)) calc(var(--main-lh) * (var(--main-z) - 1)) 0 !important; }
.game-main [data-split] > .g-bar .stat { min-width: 0; }
/* A little smaller where it stands (data-shrunk): centred, the room it saves given back below. */
.game-main [data-fit-main][data-shrunk] { transform: scale(var(--main-z)); transform-origin: 50% 0; margin-bottom: calc(var(--main-lh) * (var(--main-z) - 1)) !important; }
/* Two balanced columns (data-cols): for a game without one large play area, its parts flow over two columns. */
.game-main [data-cols] { display: block !important; columns: 2; column-gap: 24px; }
.game-main [data-cols] > * { break-inside: avoid; margin: 0 auto 10px; }
`);
  fitSoon();
})(window.App);
