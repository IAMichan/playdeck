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
  const VARS = ['--main-w', '--main-lw', '--main-lh', '--main-z', '--side-n', '--fs-gap'];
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
  /* ---------- a canvas game from edge to edge ----------
     In full screen a game drawn on a canvas (ctx.canvas) takes the whole screen, without the page around it. Its
     scene keeps its size and shape, as large as fits and in the middle, so the game plays the same and taps land
     where they look. The room around it shows the game's own background, carried on to the edges of the screen:
     whatever the game draws over the whole width or height of its scene (a sky, a table, a floor, a picture) is
     drawn again on a canvas behind it (data-edge), stretched to the edges, while the game draws. A game that draws
     more of its world for the shape of the screen does that itself, with data-fill="own" on its canvas-wrap
     (js/games/spiral-bounce.js). */
  const fillers = new WeakMap(), filling = new Set();
  let safeProbe = null;
  function insets() {
    if (!safeProbe) {
      safeProbe = doc.createElement('div');
      safeProbe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;'
        + 'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      doc.body.appendChild(safeProbe);
    }
    const cs = getComputedStyle(safeProbe), n = (v) => parseFloat(v) || 0;
    return { t: n(cs.paddingTop), r: n(cs.paddingRight), b: n(cs.paddingBottom), l: n(cs.paddingLeft) };
  }
  /** Does a picture change much along its edges? Measured once per picture (a background is drawn every frame). */
  const looks = new WeakMap();
  let probe = null;
  function textured(img, sx, sy, sw, sh) {
    const key = [sx, sy, sw, sh, img.width, img.height].join();
    const known = looks.get(img);
    if (known && known.key === key) return known.val;
    let val = false;
    try {
      const N = 32;
      probe = probe || doc.createElement('canvas');
      probe.width = probe.height = N;
      const p = probe.getContext('2d', { willReadFrequently: true });
      p.clearRect(0, 0, N, N);
      p.drawImage(img, sx, sy, sw, sh, 0, 0, N, N);
      const d = p.getImageData(0, 0, N, N).data;
      const lum = (x, y) => { const i = (y * N + x) * 4; return 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; };
      const rough = (f) => { let s = 0; for (let t = 1; t < N; t++) s += Math.abs(f(t) - f(t - 1)); return s / (N - 1); };
      // the outer rows and columns: how much the colour jumps from one point to the next (a gradient barely does)
      val = Math.max(rough((t) => lum(t, 0)), rough((t) => lum(t, N - 1)), rough((t) => lum(0, t)), rough((t) => lum(N - 1, t))) > 6;
    } catch { /* a picture from elsewhere can't be read: stretched */ }
    looks.set(img, { key, val });
    return val;
  }
  function filler(wrap, cv) {
    const g = cv.getContext('2d');
    if (!g) return null;
    const bg = doc.createElement('canvas');
    bg.className = 'edge-bg';
    bg.setAttribute('aria-hidden', 'true');
    const b = bg.getContext('2d');
    let on = false, k = 1, left = 0, top = 0, cw = 0, ch = 0, dpr = 1, kept = null, path = [];
    const STYLE = ['position', 'left', 'top', 'width', 'height'];
    /** A rect in the game's units: does it span the scene's width or height? Then where it goes, in the room of the
        wrapper, with b set to draw in the game's units there. */
    function reach(x, y, w, hh) {
      const m = g.getTransform();
      if (Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || !m.a || !m.d) return null; // turned: not a background
      let x0 = m.a * x + m.e, x1 = m.a * (x + w) + m.e, y0 = m.d * y + m.f, y1 = m.d * (y + hh) + m.f;
      if (x0 > x1) [x0, x1] = [x1, x0];
      if (y0 > y1) [y0, y1] = [y1, y0];
      const W = cv.width, H = cv.height, e = Math.max(2, Math.min(W, H) * 0.02); // (a screen shake moves it a little)
      const L = x0 <= e, R = x1 >= W - e, T = y0 <= e, B = y1 >= H - e;
      if (!((L && R) || (T && B))) return null;
      b.setTransform(dpr * k * m.a, 0, 0, dpr * k * m.d, dpr * (left + k * m.e), dpr * (top + k * m.f));
      b.globalAlpha = g.globalAlpha;
      b.globalCompositeOperation = g.globalCompositeOperation;
      b.fillStyle = g.fillStyle;
      // the wrapper's edges (css px) in the game's units
      const ux = (X) => ((X - left) / k - m.e) / m.a, uy = (Y) => ((Y - top) / k - m.f) / m.d;
      const X0 = L ? 0 : left + x0 * k, X1 = R ? cw : left + x1 * k, Y0 = T ? 0 : top + y0 * k, Y1 = B ? ch : top + y1 * k;
      const a = ux(X0), c = ux(X1), d = uy(Y0), f = uy(Y1);
      return { x: Math.min(a, c), y: Math.min(d, f), w: Math.abs(c - a), h: Math.abs(f - d), L, R, T, B, up: m.a > 0 && m.d > 0 };
    }
    function rect(kind, x, y, w, hh) {
      const r = reach(x, y, w, hh);
      if (r) b[kind](r.x, r.y, r.w, r.h);
    }
    /** A picture: drawn where it is, its outer rows and columns stretched to the edges (a, the room it may fill). */
    function stretch(img, sx, sy, sw, sh, dx, dy, dw, dh, a) {
      const x1 = dx + dw, y1 = dy + dh, ax1 = a.x + a.w, ay1 = a.y + a.h, sr = sx + sw - 1, sb = sy + sh - 1;
      b.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      const part = (px, py, pw, ph, qx, qy, qw, qh) => { if (qw > 0.01 && qh > 0.01) b.drawImage(img, px, py, pw, ph, qx, qy, qw, qh); };
      if (a.L) part(sx, sy, 1, sh, a.x, dy, dx - a.x, dh);
      if (a.R) part(sr, sy, 1, sh, x1, dy, ax1 - x1, dh);
      if (a.T) part(sx, sy, sw, 1, dx, a.y, dw, dy - a.y);
      if (a.B) part(sx, sb, sw, 1, dx, y1, dw, ay1 - y1);
      if (a.L && a.T) part(sx, sy, 1, 1, a.x, a.y, dx - a.x, dy - a.y);
      if (a.R && a.T) part(sr, sy, 1, 1, x1, a.y, ax1 - x1, dy - a.y);
      if (a.L && a.B) part(sx, sb, 1, 1, a.x, y1, dx - a.x, ay1 - y1);
      if (a.R && a.B) part(sr, sb, 1, 1, x1, y1, ax1 - x1, ay1 - y1);
    }
    /** A textured picture (grass, a maze): mirrored copies outward from its edges instead, as stretched rows would
        show as streaks; blurred and a little darker, so they read as the world around the game, not more of it to
        play. Made once and then reused (a background is drawn every frame), again after a second for a picture
        that changes. */
    let echo = null;
    function reflect(img, sx, sy, sw, sh, dx, dy, dw, dh, a) {
      const i0 = a.L ? Math.floor((a.x - dx) / dw) : 0, i1 = a.R ? Math.ceil((a.x + a.w - dx) / dw) - 1 : 0;
      const j0 = a.T ? Math.floor((a.y - dy) / dh) : 0, j1 = a.B ? Math.ceil((a.y + a.h - dy) / dh) - 1 : 0;
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 49) return stretch(img, sx, sy, sw, sh, dx, dy, dw, dh, a);
      const m = b.getTransform(), now = performance.now();
      const key = [sx, sy, sw, sh, dx, dy, dw, dh, a.x, a.y, a.w, a.h, m.a, m.d, m.e, m.f, bg.width, bg.height].join();
      if (!echo || echo.img !== img || echo.key !== key || now - echo.at > 1000) {
        const make = (c) => { c = c || doc.createElement('canvas'); c.width = bg.width; c.height = bg.height; return c; };
        const flat = make(echo && echo.flat), out = make(echo && echo.out);
        const f = flat.getContext('2d'), o = out.getContext('2d');
        f.setTransform(m);
        for (let i = i0; i <= i1; i++) {
          for (let j = j0; j <= j1; j++) {
            const fx = i % 2 ? -1 : 1, fy = j % 2 ? -1 : 1, tx = dx + i * dw, ty = dy + j * dh;
            f.save();
            f.translate(fx < 0 ? tx + dw : tx, fy < 0 ? ty + dh : ty);
            f.scale(fx, fy);
            f.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
            f.restore();
          }
        }
        o.filter = 'blur(' + Math.round(6 * dpr) + 'px)';
        o.drawImage(flat, 0, 0);
        o.filter = 'none';
        o.setTransform(m);
        o.fillStyle = 'rgba(20, 16, 28, .22)';
        o.fillRect(a.x, a.y, a.w, a.h);
        echo = { img, key, at: now, flat, out };
      }
      b.save();
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.drawImage(echo.out, 0, 0);
      b.restore();
      b.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    }
    function image(args) {
      const img = args[0], iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
      let sx = 0, sy = 0, sw = iw, sh = ih, dx, dy, dw = iw, dh = ih;
      if (args.length === 3) [, dx, dy] = args;
      else if (args.length === 5) [, dx, dy, dw, dh] = args;
      else if (args.length === 9) [, sx, sy, sw, sh, dx, dy, dw, dh] = args;
      else return;
      if (!(iw > 0 && ih > 0 && sw >= 1 && sh >= 1 && dw > 0 && dh > 0)) return;
      const r = reach(dx, dy, dw, dh);
      if (r && r.up) (textured(img, sx, sy, sw, sh) ? reflect : stretch)(img, sx, sy, sw, sh, dx, dy, dw, dh, r);
    }
    const draw = { fillRect: g.fillRect, clearRect: g.clearRect, drawImage: g.drawImage };
    g.fillRect = function (x, y, w, hh) { draw.fillRect.call(g, x, y, w, hh); if (on) try { rect('fillRect', x, y, w, hh); } catch { /* never in the game's way */ } };
    g.clearRect = function (x, y, w, hh) { draw.clearRect.call(g, x, y, w, hh); if (on) try { rect('clearRect', x, y, w, hh); } catch { /* idem */ } };
    g.drawImage = function (...args) { draw.drawImage.apply(g, args); if (on) try { image(args); } catch { /* idem */ } };
    function layout() {
      if (!on || !wrap.isConnected) return;
      cw = wrap.clientWidth; ch = wrap.clientHeight;
      if (!cw || !ch || !cv.width || !cv.height) return;
      // the scene clear of a notch and rounded corners; the background goes under them
      const s = insets(), aw = Math.max(1, cw - s.l - s.r), ah = Math.max(1, ch - s.t - s.b);
      k = Math.min(aw / cv.width, ah / cv.height);
      left = s.l + (aw - cv.width * k) / 2;
      top = s.t + (ah - cv.height * k) / 2;
      Object.assign(cv.style, { position: 'absolute', left: left + 'px', top: top + 'px', width: cv.width * k + 'px', height: cv.height * k + 'px' });
      dpr = Math.min(2, devicePixelRatio || 1); // (a background needs less detail than the game)
      const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
      if (bg.width === bw && bg.height === bh) return;
      bg.width = bw; bg.height = bh;
      // until the game draws again (a game that waits for a move), the edges of what it shows now
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      b.globalAlpha = 1;
      b.globalCompositeOperation = 'source-over';
      stretch(cv, 0, 0, cv.width, cv.height, left, top, cv.width * k, cv.height * k, { x: 0, y: 0, w: cw, h: ch, L: true, R: true, T: true, B: true });
    }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => requestAnimationFrame(layout)) : null;
    // a game that sets the size of its canvas itself (turned on a wide screen, say)
    const mo = new MutationObserver(() => requestAnimationFrame(layout));
    return {
      wrap,
      set(v) {
        if (v === on) { if (v) layout(); return; }
        on = v;
        const stage = wrap.closest('.stage');
        if (on) {
          path = [];
          for (let el = wrap.parentElement; el && el !== stage; el = el.parentElement) path.push(el);
          kept = STYLE.map((p) => cv.style.getPropertyValue(p));
          wrap.insertBefore(bg, cv);
          ro?.observe(wrap);
          mo.observe(cv, { attributes: true, attributeFilter: ['width', 'height'] });
        } else {
          bg.remove();
          ro?.disconnect();
          mo.disconnect();
          if (kept) STYLE.forEach((p, i) => (kept[i] ? cv.style.setProperty(p, kept[i]) : cv.style.removeProperty(p)));
          bg.width = bg.height = 0;
        }
        wrap.toggleAttribute('data-edge', on);
        path.forEach((el) => el.toggleAttribute('data-edge-path', on));
        stage?.toggleAttribute('data-edge', on);
        if (on) layout();
      },
    };
  }
  /** In full screen, the one canvas of the game in the stage from edge to edge; everywhere else as the game made it. */
  function fillCanvases(stage) {
    let wraps = [];
    if (stage && FS.active() && S.current()) {
      wraps = [...stage.querySelectorAll('.canvas-wrap')].filter((w) => w.dataset.fill !== 'own' && w.querySelector(':scope > canvas') && w.getClientRects().length);
      if (wraps.length !== 1) wraps = [];
    }
    for (const f of [...filling]) {
      if (wraps.includes(f.wrap) && f.wrap.isConnected) continue;
      f.set(false);
      filling.delete(f);
    }
    for (const wrap of wraps) {
      if (!fillers.has(wrap)) fillers.set(wrap, filler(wrap, wrap.querySelector(':scope > canvas')));
      const f = fillers.get(wrap);
      if (!f) continue;
      filling.add(f);
      f.set(true);
    }
  }
  function fitStage() {
    fitQueued = 0;
    const stage = doc.querySelector('.game-main:not(.has-sandbox) > .stage:not(.mk-stage)');
    if (stage !== fitStageEl) watchStage(stage);
    fillCanvases(stage);
    if (!stage) return;
    const on = !!S.current() && (FS.active() || shortScreen()) && !stage.querySelector('[data-fit-self], [data-edge]'); // (a game with its own layout for this)
    const root = doc.scrollingElement || html, y = root.scrollTop;
    fitting = true;
    unfit(stage);
    if (on) { fitOn(stage, root); snug(stage, root); }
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
  /** In full screen on its side the stage keeps a margin above and below (--fs-gap). Where a game (or its setup
      menu) is only a little too tall for that, the margin gets smaller, the same above and below (not under 8 px),
      so it fits without a scroll of a few pixels. */
  function snug(stage, root) {
    if (!FS.active() || innerWidth <= innerHeight) return;
    const over = root.scrollHeight - innerHeight;
    if (over <= 0) return;
    const gap = parseFloat(getComputedStyle(stage).paddingTop) - insets().t, less = gap - Math.ceil(over / 2);
    if (less >= 8) stage.style.setProperty('--fs-gap', less + 'px');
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
    // (room for a board's ledge; in full screen, where only the game is on the page, also for what a game puts under
    // its play area, a button say: no scroll for that either)
    const fs = FS.active();
    const low = (w) => { set(w); return main.getBoundingClientRect().bottom + root.scrollTop <= bottom - LEDGE && (!fs || root.scrollHeight <= innerHeight + 1); };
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
    const mr = main.getBoundingClientRect(), top = mr.top + root.scrollTop;
    const tail = fs ? Math.max(0, root.scrollHeight - padBottom - (mr.bottom + root.scrollTop)) : 0; // what stands under the play area
    const room2 = bottom - top - LEDGE - tail;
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
/* on its side (a phone turned, a laptop, a monitor), the button sits in the room beside the game instead of above
   it; above and below the game a calm margin that grows with the screen, so a board never touches the edge */
@media (orientation: landscape) {
  :root[data-fs] { --fs-gap: clamp(14px, 4.5vh, 44px); }
  :root[data-fs] .game-main > .stage { padding: calc(var(--fs-gap) + var(--safe-t)) 56px calc(var(--fs-gap) + var(--safe-b)); }
  :root[data-fs][data-fs-ui] .game-main .stage .g-bar { top: calc(60px + var(--safe-t)); }
}
/* side by side in full screen: as tall as its parts, in the middle of the screen (not pinned to the top with the
   room left over below it) */
:root[data-fs] .game-main > .stage[data-split] { flex: 0 0 auto; margin-block: auto; }
/* a canvas game from edge to edge (data-edge, see fillCanvases): the stage as tall as the screen, the canvas-wrap
   (and what holds it) taking the room the rest of the game leaves, without its card; the scene placed in it from
   the script, the background canvas behind it */
:root[data-fs] .game-main > .stage[data-edge] { height: 100vh; height: 100dvh; padding: 0; gap: 0; justify-content: flex-start; overflow: hidden; }
:root[data-fs] .stage [data-edge-path] { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; align-self: stretch;
  width: 100% !important; max-width: none !important; height: auto !important; margin: 0 !important; padding: 0 !important; }
:root[data-fs] .canvas-wrap[data-edge] { flex: 1 1 0; min-height: 0; align-self: stretch; width: 100% !important; max-width: none !important;
  height: auto !important; aspect-ratio: auto !important; margin: 0 !important; padding: 0 !important; border: 0 !important;
  border-radius: 0 !important; box-shadow: none !important; transform: none !important; }
:root[data-fs] .canvas-wrap[data-edge] > canvas { max-width: none; max-height: none; aspect-ratio: auto; margin: 0 !important;
  border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
/* the keys to press, under the game: they would take a strip of page there */
:root[data-fs] .stage[data-edge] > [class*="-hint"]:not(:has(button, input, select, a)),
:root[data-fs] .stage[data-edge] [data-edge-path] > [class*="-hint"]:not(:has(button, input, select, a)) { display: none !important; }
:root[data-fs] .canvas-wrap[data-edge] > .overlay { inset: 0 !important; border-radius: 0 !important; }
:root[data-fs] .canvas-wrap[data-edge] > .edge-bg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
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
