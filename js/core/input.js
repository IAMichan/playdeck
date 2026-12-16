/* Input: keyboard and game controller as one stream of actions (App.input, and ctx.input in a game).

   - Game controller: the Gamepad API is polled (requestAnimationFrame) only while a controller is connected and the
     page is visible. Its buttons become ordinary key presses on the focused element, so every game that already
     works with the keyboard also works with a controller:
       d-pad / left stick → arrow keys (held: repeats), A → Enter, B → Escape,
       X, Y, LB, RB, LT, RT, Select, Start → 'GamepadX' … 'GamepadStart', or the key a game gives that button in its
       `controls` (e.g. { keys: 'F', pad: 'X', do: 'Flag' } makes X press F).
     A on a focused button clicks it (as Enter does).
   - ctx.input (one per game, cleaned up with the game):
       on([action,] fn, opts?)   semantic actions: up, down, left, right, confirm, back, secondary, tertiary, menu,
                                 select, undo, hint, prev, next. fn({ action, repeat, pad, event }) → return false
                                 when you did not use it. opts.keys maps extra keys: { f: 'secondary', u: 'undo' }.
       grid(container, selector, opts?)  arrow keys move a focus ring over the cells, Enter/A presses the cell as a
                                 tap would (pointer events and click), X / opts.keys presses 'secondary'
                                 (default: right-click). Cells are looked up again on every key, so a game may redraw.
       buttons(map)              hold/press state for arcade games: buttons({ left: ['ArrowLeft', 'a'], fire: [' '] })
                                 → b.held('left'), b.pressed('fire') (true once per press).
       padKeys({ X: 'f' })       give controller buttons a key (the same as `controls` in the game contract).
     Nothing reacts while you type in a field or while a dialog or menu is open.
   - App.input.nav(dir, scope)   move the real focus to the nearest focusable element in a direction (the shell uses
     it for screens, dialogs and games without keys of their own, see js/shell/controls.js).
   See docs/game-contract.md (controls) and docs/architecture.md. */
(function (App) {
  'use strict';
  const { h } = App;

  const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const KEY_ACTION = Object.assign({
    Enter: 'confirm', ' ': 'confirm', Escape: 'back',
    GamepadX: 'secondary', GamepadY: 'tertiary', GamepadStart: 'menu', GamepadSelect: 'select',
    GamepadLB: 'undo', GamepadRB: 'hint', GamepadLT: 'prev', GamepadRT: 'next',
  }, ARROWS);
  /** Standard Gamepad mapping (https://w3c.github.io/gamepad/#remapping): button index → name. */
  const PAD_INDEX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', null, null, 'Up', 'Down', 'Left', 'Right'];
  const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'Up', 'Down', 'Left', 'Right'];
  const DIRS = new Set(['Up', 'Down', 'Left', 'Right']);
  const PAD_KEY = { A: 'Enter', B: 'Escape', Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight' };
  ['X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start'].forEach((n) => (PAD_KEY[n] = 'Gamepad' + n));
  /** Key names as written in `controls` → KeyboardEvent.key. */
  const KEY_VALUE = { space: ' ', enter: 'Enter', esc: 'Escape', escape: 'Escape', backspace: 'Backspace', delete: 'Delete', del: 'Delete', tab: 'Tab',
    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', pageup: 'PageUp', pagedown: 'PageDown', home: 'Home', end: 'End' };
  const keyValue = (name) => {
    if (typeof name !== 'string' || !name) return null;
    if (name.length === 1) return name.toLowerCase();
    return KEY_VALUE[name.toLowerCase()] || null;
  };
  const CODE = { ' ': 'Space', Enter: 'Enter', Escape: 'Escape', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', Backspace: 'Backspace', Delete: 'Delete', Tab: 'Tab' };
  const codeOf = (k) => CODE[k] || (/^[a-z]$/i.test(k) ? 'Key' + k.toUpperCase() : /^\d$/.test(k) ? 'Digit' + k : '');

  /** Typing in a field: keys belong to the field. */
  const isTyping = (el) => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'
    || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|color|file)$/i.test(el.type)));
  /** A dialog or a drop-down menu is open: games don't get keys. */
  const blocked = () => !!document.querySelector('.modal-bg, .choice-menu');
  const activatable = (el) => !!el && el !== document.body && !el.disabled && (/^(BUTTON|A|SUMMARY|LABEL)$/.test(el.tagName)
    || (el.tagName === 'INPUT' && /^(checkbox|radio|button|submit|reset)$/i.test(el.type)) || /^(button|option|tab|menuitem|link|checkbox|radio|switch)$/.test(el.getAttribute('role') || ''));
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };

  /* ---------- focus ring (toy style: ink, yellow, ink; reads on paper and on night) ---------- */
  App.injectCss('input', `
  .kb-ring { position: fixed; z-index: 130; pointer-events: none; border-radius: 12px; border: 3px solid var(--edge, #231F2A);
    box-shadow: 0 0 0 3px var(--hi, #F2C641), 0 0 0 5px var(--edge, #231F2A), inset 0 0 0 2px var(--hi, #F2C641); transition: left .08s, top .08s, width .08s, height .08s; }
  .kb-ring[hidden] { display: none; }
  @media (prefers-reduced-motion: reduce) { .kb-ring { transition: none; } }
  .pad-focus:focus { outline: none; }
  `);
  const ring = { el: null, get: null, raf: 0, owner: null, lastEl: null, lastBr: 4, lastKey: '' };
  /** Show the ring around get() (an element, looked up every frame so redraws don't lose it). */
  function showRing(get, owner) {
    if (!ring.el) { ring.el = h('div', { class: 'kb-ring', 'aria-hidden': 'true', hidden: true }); document.body.appendChild(ring.el); }
    if (!ring.el.isConnected) document.body.appendChild(ring.el);
    ring.get = get; ring.owner = owner || null; ring.lastKey = '';
    place();
    if (!ring.raf) ring.raf = requestAnimationFrame(tick);
  }
  function hideRing(owner) {
    if (owner && ring.owner !== owner) return;
    if (ring.raf) cancelAnimationFrame(ring.raf);
    ring.raf = 0; ring.get = null; ring.owner = null; ring.lastEl = null; ring.lastKey = '';
    if (ring.el) ring.el.hidden = true;
  }
  /** A focused button that gets disabled (a square that was just played) swallows every key press in some browsers:
      give the focus back to the page so the arrow keys keep working. */
  function unstick() { const a = document.activeElement; if (a && a !== document.body && a.disabled) a.blur(); }
  function tick() { ring.raf = 0; if (!ring.get) return; unstick(); place(); if (ring.get) ring.raf = requestAnimationFrame(tick); }
  function place() {
    const t = ring.get && ring.get();
    if (!t || !t.isConnected) { ring.el.hidden = true; ring.lastEl = null; ring.lastKey = ''; return; }
    const modal = document.querySelector('.choice-menu') || [...document.querySelectorAll('.modal-bg')].pop();
    const r = t.getBoundingClientRect();
    if ((modal && !modal.contains(t)) || (!r.width && !r.height)) { ring.el.hidden = true; ring.lastKey = ''; return; }
    if (t !== ring.lastEl) {
      ring.lastEl = t;
      ring.lastBr = t instanceof HTMLElement ? parseFloat(getComputedStyle(t).borderTopLeftRadius) || 0 : 4;
    }
    const pad = 4, l = r.left - pad, top = r.top - pad, w = r.width + pad * 2, hgt = r.height + pad * 2;
    const rad = Math.min(r.width / 2 + pad, ring.lastBr + pad);
    const key = l + ',' + top + ',' + w + ',' + hgt + ',' + rad;
    if (key !== ring.lastKey) {
      ring.lastKey = key;
      const s = ring.el.style;
      s.left = l + 'px'; s.top = top + 'px'; s.width = w + 'px'; s.height = hgt + 'px';
      s.borderRadius = rad + 'px';
    }
    if (ring.el.hidden) ring.el.hidden = false;
  }
  // A real tap or click hides the ring: it is for keys and controllers only.
  let synthetic = false, epoch = 0;
  window.addEventListener('pointerdown', (e) => { if (e.isTrusted && !synthetic) { epoch++; hideRing(); } }, true);

  /* ---------- spatial navigation ---------- */
  const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  /** The element of list nearest to `from` in direction dir ('up' | 'down' | 'left' | 'right'); wrap: around the edge. */
  function nearest(from, list, dir, wrap) {
    const fr = from.getBoundingClientRect(), c = center(fr), horiz = dir === 'left' || dir === 'right';
    let best = null, bestScore = Infinity, far = null, farScore = -Infinity;
    for (const el of list) {
      if (el === from) continue;
      const r = el.getBoundingClientRect(), p = center(r);
      const dx = p.x - c.x, dy = p.y - c.y;
      const main = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
      const overlap = horiz ? r.top < fr.bottom - 2 && r.bottom > fr.top + 2 : r.left < fr.right - 2 && r.right > fr.left + 2;
      if (main > 2) {
        const score = (overlap ? 0 : 1e6) + main + (horiz ? Math.abs(dy) : Math.abs(dx)) * 2;
        if (score < bestScore) { bestScore = score; best = el; }
      } else if (wrap && overlap && main < -2 && -main > farScore) { farScore = -main; far = el; }
    }
    return best || far;
  }
  const FOCUSABLE = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
  /** Focusable, visible elements in scope (the open dialog or menu wins over the page). */
  function focusables(scope) {
    scope = scope || document.querySelector('.choice-menu') || [...document.querySelectorAll('.modal-bg')].pop() || document.body;
    return [...scope.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && !el.closest('[hidden], [inert], [aria-hidden="true"]') && visible(el));
  }
  /** Move the real focus one step in a direction; returns the new element or null. */
  function nav(dir, scope) {
    const list = focusables(scope);
    if (!list.length) return null;
    const cur = document.activeElement;
    let next;
    if (!cur || cur === document.body || !list.includes(cur)) {
      // nothing focused yet: the first element that is on screen
      next = list.find((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }) || list[0];
    } else next = nearest(cur, list, dir, false);
    if (!next) return null;
    next.classList.add('pad-focus');
    next.addEventListener('blur', () => next.classList.remove('pad-focus'), { once: true });
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    showRing(() => (document.activeElement === next ? next : null), 'nav');
    return next;
  }

  /* ---------- game controller ---------- */
  const pad = { raf: 0, on: false, prev: {}, next: {}, held: {} };
  const pads = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected !== false); } catch (_e) { return []; } };
  const currentCtx = () => { const S = App.shell, c = S && S.current && S.current(); return c ? c.ctx : null; };
  function keyFor(name) {
    const ctx = currentCtx(), map = (ctx && ctx.input && ctx.input._padMap) || null;
    return (map && map[name]) || PAD_KEY[name];
  }
  function keyEvent(type, key, repeat) {
    const ev = new KeyboardEvent(type, { key, code: codeOf(key), bubbles: true, cancelable: true, repeat: !!repeat });
    ev.fromPad = true;
    return ev;
  }
  const padTarget = () => { const a = document.activeElement; return a && a !== document.body && a.isConnected ? a : document.body; };
  /** Click an element, also an SVG one (no .click()). */
  const click = (el) => (typeof el.click === 'function' ? el.click() : el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })));
  function press(name, repeat) {
    const key = keyFor(name), target = padTarget();
    App.input.lastSource = 'pad';
    const confirm = key === 'Enter' || key === ' ';
    // A on a button you moved to with the d-pad (or in a dialog): just press it, so a game that uses Enter for
    // something else (submit a word) doesn't get it
    if (confirm && !repeat && activatable(target) && (target.classList.contains('pad-focus') || target.closest('.modal-bg, .choice-menu'))) {
      pad.held[name] = null;
      click(target);
      return;
    }
    pad.held[name] = { key, target };
    const ok = target.dispatchEvent(keyEvent('keydown', key, repeat));
    // A (or the key it is mapped to) on a focused button: press it, as a real Enter would
    if (ok && !repeat && confirm && activatable(target) && target.isConnected) click(target);
  }
  function release(name) {
    const was = pad.held[name];
    if (!was) return;
    delete pad.held[name];
    (was.target.isConnected ? was.target : padTarget()).dispatchEvent(keyEvent('keyup', was.key, false));
  }
  function poll(t) {
    pad.raf = 0;
    const list = pads();
    const down = {};
    for (const p of list) {
      (p.buttons || []).forEach((b, i) => { const n = PAD_INDEX[i]; if (n && b && (b.pressed || b.value > 0.5)) down[n] = true; });
      const ax = (p.axes && p.axes[0]) || 0, ay = (p.axes && p.axes[1]) || 0;
      if (ax < -0.5) down.Left = true; else if (ax > 0.5) down.Right = true;
      if (ay < -0.5) down.Up = true; else if (ay > 0.5) down.Down = true;
    }
    for (const n of PAD_NAMES) {
      const was = !!pad.prev[n], is = !!down[n];
      if (is && !was) { press(n, false); pad.next[n] = t + 380; }
      else if (is && DIRS.has(n) && t >= pad.next[n]) { press(n, true); pad.next[n] = t + 110; }
      else if (!is && was) release(n);
    }
    pad.prev = down;
    if (!list.length) { stop(); return; }
    schedule();
  }
  function schedule() { if (pad.on && !pad.raf && !document.hidden) pad.raf = requestAnimationFrame(poll); }
  function start() { pad.on = true; schedule(); }
  function stop() {
    pad.on = false;
    if (pad.raf) cancelAnimationFrame(pad.raf);
    pad.raf = 0;
    PAD_NAMES.forEach(release);
    pad.prev = {};
  }
  window.addEventListener('gamepadconnected', start);
  window.addEventListener('gamepaddisconnected', () => { if (!pads().length) stop(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (pad.raf) cancelAnimationFrame(pad.raf); pad.raf = 0; } else if (pads().length) start(); });
  if (pads().length) start();

  /* ---------- pressing a cell as a tap would ---------- */
  function tapAt(cell, kind) {
    const r = cell.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const at = document.elementFromPoint(x, y);
    const t = at && cell.contains(at) ? at : cell;
    const base = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window };
    synthetic = true;
    try {
      if (kind === 'secondary') {
        t.dispatchEvent(new MouseEvent('contextmenu', Object.assign({ button: 2, buttons: 2 }, base)));
        return;
      }
      const pe = (type, buttons) => new PointerEvent(type, Object.assign({ pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons, width: 1, height: 1, pressure: buttons ? 0.5 : 0 }, base));
      const okDown = t.dispatchEvent(pe('pointerdown', 1));
      if (okDown) t.dispatchEvent(new MouseEvent('mousedown', Object.assign({ button: 0, buttons: 1 }, base)));
      t.dispatchEvent(pe('pointerup', 0));
      if (okDown) t.dispatchEvent(new MouseEvent('mouseup', Object.assign({ button: 0, buttons: 0 }, base)));
      if (!cell.disabled) t.dispatchEvent(new MouseEvent('click', Object.assign({ button: 0, buttons: 0, detail: 1 }, base)));
    } finally { synthetic = false; }
  }

  /* ---------- ctx.input ---------- */
  App.input = {
    lastSource: 'keyboard',
    isTyping, blocked, nearest, focusables, nav, showRing, hideRing, tapAt, keyValue,
    PAD_NAMES,
    /** Connected controllers. */
    pads,
    /** The pad → key map from a game's `controls` (X, Y, LB, RB, LT, RT, Select, Start and A/B may get a key). */
    padMapOf(controls) {
      const map = {};
      (Array.isArray(controls) ? controls : []).forEach((c) => {
        const keys = [].concat(c.keys || []), padList = [].concat(c.pad || []);
        // as many buttons as keys (keys: ['Q', 'E'], pad: ['LT', 'RT']): each button its own key; otherwise the first key
        const pair = padList.length > 1 && padList.length === keys.length;
        padList.forEach((p, i) => {
          const k = keyValue(keys[pair ? i : 0]);
          if (k && PAD_KEY[p] && !DIRS.has(p) && !(p in map)) map[p] = k;
        });
      });
      return map;
    },
    /** One per game context; everything it adds is cleaned up with the game. */
    attach(ctx) {
      const st = { listeners: [], grids: [], buttons: [], usesKeys: false, bound: false };
      // the shell's fallback (arrow keys between buttons) stays out of games whose own key handler reads the arrows
      const keys0 = ctx.keys, on0 = ctx.on;
      const arrows = (fn) => { try { return /Arrow|keyCode|\.code\b/.test(String(fn)); } catch (_e) { return true; } };
      ctx.on = function (target, ev, fn, o) { if ((ev === 'keydown' || ev === 'keyup') && arrows(fn)) st.usesKeys = true; return on0.call(this, target, ev, fn, o); };
      ctx.keys = function (fn) { if (arrows(fn)) st.usesKeys = true; return keys0.call(this, fn); };
      const activeGrid = () => { for (let i = st.grids.length - 1; i >= 0; i--) { const g = st.grids[i]; if (!g.dead && g.container.isConnected && visible(g.container)) return g; } return null; };
      function onKey(e) {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || blocked()) return;
        const grid = activeGrid();
        if (grid && e.key in grid.keys && !grid.keys[e.key]) return; // a key the game keeps for itself (keys: { ' ': false })
        let action = (grid && grid.keys[e.key]) || null;
        if (!action) for (const l of st.listeners) if (l.keys && l.keys[e.key]) { action = l.keys[e.key]; break; }
        if (!action) action = KEY_ACTION[e.key] || (e.key.length === 1 && KEY_ACTION[e.key.toLowerCase()]) || null;
        if (!action) return;
        const a = { action, repeat: !!e.repeat, pad: !!e.fromPad, event: e };
        let used = false;
        if (grid && grid.handle(a)) used = true;
        else for (const l of st.listeners.slice()) {
          if (l.action && l.action !== action) continue;
          if (l.fn(a) !== false) { used = true; break; }
        }
        if (used) e.preventDefault();
      }
      // on document, so it runs before the shell (window): a key it used is defaultPrevented there
      function bind() { if (st.bound) return; st.bound = true; on0.call(ctx, document, 'keydown', onKey); }
      ctx.cleanup(() => { st.grids.forEach((g) => (g.dead = true)); hideRing(st); st.listeners.length = 0; });

      const api = {
        _st: st,
        _padMap: App.input.padMapOf(ctx.game && ctx.game.controls),
        /** The game reads keys itself (ctx.keys, keydown listeners, buttons()): the shell leaves the arrows alone. */
        get usesKeys() { return st.usesKeys; },
        /** Does the game listen to this action by name (on('undo', fn))? Then the shell leaves it alone. A catch-all
            listener (on(fn)) doesn't count: a key it did not use is not defaultPrevented and still reaches the shell. */
        handles(action) { return st.listeners.some((l) => l.action === action); },
        on(action, fn, opts) {
          if (typeof action === 'function') { opts = fn; fn = action; action = null; }
          const l = { action, fn, keys: (opts && opts.keys) || null };
          st.listeners.push(l);
          bind();
          return () => { const i = st.listeners.indexOf(l); if (i >= 0) st.listeners.splice(i, 1); };
        },
        padKeys(map) { Object.assign(api._padMap, map); },
        /** Arrow keys and the d-pad move over the cells; Enter/A presses one. See the header for opts. */
        grid(container, selector, opts) {
          opts = opts || {};
          bind();
          const cells = () => [...container.querySelectorAll(selector)].filter((c) => !(opts.skip && opts.skip(c)) && visible(c));
          const g = {
            container, idx: -1, dead: false, seen: -1,
            get shown() { return g.seen === epoch; },
            set shown(v) { g.seen = v ? epoch : -1; },
            keys: Object.assign({ x: 'secondary' }, opts.keys), // X on the keyboard = X on the controller
            cell() { const list = cells(); return list.length ? list[Math.min(list.length - 1, Math.max(0, g.idx))] : null; },
            show() { g.shown = true; showRing(() => (g.dead || !g.shown ? null : g.cell()), st); },
            set(i) { g.idx = i; if (g.shown) g.show(); },
            move(dir) {
              const list = cells();
              if (!list.length) return false;
              const focused = list.indexOf(document.activeElement);
              if (focused >= 0 && focused !== g.idx) { g.idx = focused; if (!g.shown) { g.show(); return true; } } // came in with Tab or the shell
              if (!g.shown || g.idx < 0) {
                if (g.idx < 0) g.idx = Math.min(list.length - 1, Math.max(0, typeof opts.start === 'function' ? opts.start(list) : opts.start || 0));
              } else {
                const cur = list[Math.min(g.idx, list.length - 1)];
                let next = null;
                const cols = typeof opts.cols === 'function' ? opts.cols() : opts.cols;
                if (cols) {
                  const i = list.indexOf(cur), n = list.length, rows = Math.ceil(n / cols), r = Math.floor(i / cols), c = i % cols;
                  let j = -1;
                  if (dir === 'left') j = c > 0 ? i - 1 : opts.wrap ? Math.min(n - 1, r * cols + cols - 1) : -1;
                  else if (dir === 'right') j = c < cols - 1 && i + 1 < n ? i + 1 : opts.wrap ? r * cols : -1;
                  else if (dir === 'up') j = r > 0 ? i - cols : opts.wrap ? Math.min(n - 1, (rows - 1) * cols + c) : -1;
                  else j = i + cols < n ? i + cols : opts.wrap ? c : -1;
                  next = j >= 0 ? list[j] : null;
                } else next = nearest(cur, list, dir, opts.wrap !== false);
                if (next) g.idx = list.indexOf(next);
                // at the edge, with focusable cells: the shell moves the focus on to the buttons around the board
                else if (!st.usesKeys && document.activeElement === cur) return false;
              }
              const el = list[g.idx];
              // keep the real focus with the cell (screen readers), or away from a button elsewhere
              if (el && el.matches(FOCUSABLE) && !el.disabled) el.focus({ preventScroll: true });
              else if (document.activeElement && document.activeElement !== document.body && !container.contains(document.activeElement)) document.activeElement.blur();
              if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              g.show();
              if (opts.onMove && el) opts.onMove(el, g.idx);
              return true;
            },
            handle(a) {
              const t = a.event.target;
              if (!g.cell()) return false; // no board on screen (a start or turn screen)
              // a button outside the grid has the focus: Enter is for that button
              if ((a.action === 'confirm' || a.action === 'secondary') && t && t !== document.body && !container.contains(t) && activatable(t)) return false;
              if (ARROWS[a.event.key] || ['up', 'down', 'left', 'right'].includes(a.action)) {
                // the focus is on a button next to the board: the shell moves between those (unless the game reads keys itself)
                if (t && t !== document.body && !container.contains(t) && activatable(t) && !st.usesKeys) return false;
                return g.move(a.action);
              }
              if (a.action === 'confirm' || a.action === 'secondary') {
                if (a.repeat) return true;
                if (!g.shown) { g.move(a.action); return true; } // the first key only shows where you are
                const el = g.cell();
                if (!el) return false;
                const fn = a.action === 'confirm' ? opts.activate : opts.secondary;
                if (fn) fn(el, g.idx, a); else tapAt(el, a.action);
                unstick();
                return true;
              }
              return false;
            },
            destroy() { g.dead = true; hideRing(st); },
          };
          st.grids.push(g);
          return {
            get index() { return g.idx; },
            get cell() { return g.cell(); },
            set: g.set, show: g.show, destroy: g.destroy,
            hide() { g.shown = false; hideRing(st); },
          };
        },
        /** Hold/press state for arcade games. map: { name: [keys] }; pad buttons arrive as their keys. */
        buttons(map) {
          if (Object.values(map).some((k) => [].concat(k).some((x) => ARROWS[x]))) st.usesKeys = true;
          const byKey = {}, held = {}, hits = {};
          for (const [name, keys] of Object.entries(map)) [].concat(keys).forEach((k) => { (byKey[k] = byKey[k] || []).push(name); if (k.length === 1) (byKey[k.toUpperCase()] = byKey[k.toUpperCase()] || []).push(name); });
          const down = (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || blocked()) return;
            const names = byKey[e.key];
            if (!names) return;
            e.preventDefault();
            names.forEach((n) => { if (!held[n]) hits[n] = (hits[n] || 0) + 1; held[n] = true; });
          };
          const up = (e) => { (byKey[e.key] || []).forEach((n) => (held[n] = false)); };
          const reset = () => { for (const k in held) held[k] = false; };
          on0.call(ctx, window, 'keydown', down);
          on0.call(ctx, window, 'keyup', up);
          on0.call(ctx, window, 'blur', reset);
          return {
            held: (n) => !!held[n],
            pressed(n) { const v = hits[n] > 0; hits[n] = 0; return v; },
            any: () => Object.values(held).some(Boolean),
            reset() { reset(); for (const k in hits) hits[k] = 0; },
          };
        },
      };
      return api;
    },
  };
})(window.App);
