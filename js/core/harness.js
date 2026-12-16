/* Playdeck Game Harness (App.registerGame): build a complete Playdeck game in dozens of lines
   instead of hundreds of lines of boilerplate. Automatically wraps your game with:
   - Responsive HiDPI canvas (or DOM stage with dom: true) styled in Playdeck's look
   - Playdeck HUD bar (score, level, lives, timer hidden in Zen mode, custom status)
   - Unified controls: keyboard (Arrows/WASD/Space/Z/X), on-screen touch controls (tap, lr, dpad), swipe & gamepad
   - Pause-aware clamped dt game loop (respects Referee ctx.hold & tab visibility)
   - Particles, floating text, screen shake, flash, timers, collision & drawing helpers
   - Auto-wired Playdeck contract defaults (tune slider for Sandbox, touch controls doc, score, daily, finish) */
(function (App) {
  'use strict';
  const T = App.T;
  const TILE = { logic: '#7B5CC8', puzzle: '#3A78C9', words: '#4E9F5E', arcade: '#D6453D', board: '#EE8E33', cards: '#2E9C9A', trivia: '#E0679A' };
  const COLORS = Object.freeze({
    paper: '#F4ECDD', ink: '#231F2A', white: '#FFFDF7', yellow: '#F2C641', red: '#D6453D',
    orange: '#EE8E33', green: '#4E9F5E', teal: '#2E9C9A', blue: '#3A78C9', purple: '#7B5CC8',
    pink: '#E0679A', sky: '#9CD3E8', grass: '#8CC46B',
  });

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  function hit(a, b) {
    if (!a || !b) return false;
    const ac = a.r != null, bc = b.r != null;
    if (ac && bc) return dist(a.x, a.y, b.x, b.y) < a.r + b.r;
    if (!ac && !bc) return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const c = ac ? a : b, r = ac ? b : a;
    const nx = clamp(c.x, r.x, r.x + r.w), ny = clamp(c.y, r.y, r.y + r.h);
    return (c.x - nx) * (c.x - nx) + (c.y - ny) * (c.y - ny) < c.r * c.r;
  }

  function defaultArt(cat, glyph) {
    const bg = TILE[cat] || TILE.arcade;
    const label = String(glyph || '★').replace(/[<>&"']/g, '').slice(0, 2);
    return `<rect x="1" y="1" width="46" height="46" rx="11" fill="${bg}" stroke="#231F2A" stroke-width="2"/>`
      + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
      + '<ellipse cx="24" cy="41" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>'
      + `<circle cx="24" cy="23" r="13" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>`
      + `<text x="24" y="28" text-anchor="middle" font-size="14" font-weight="800" fill="#231F2A" stroke="none">${label}</text>`;
  }

  function defaultControls(mode) {
    if (mode === 'lr') return [{ keys: ['←', '→', 'Space'], do: T('Move & action', 'Bewegen & actie'), touch: T('Use the left, right and action buttons', 'Gebruik de links-, rechts- en actieknop') }];
    if (mode === 'dpad') return [{ keys: ['←', '↑', '→', '↓', 'Space'], do: T('Move & action', 'Bewegen & actie'), touch: T('Use the directional pad or swipe', 'Gebruik het richtingspad of veeg') }];
    if (mode === 'tap') return [{ keys: ['Space', 'Enter'], do: T('Action', 'Actie'), touch: T('Tap anywhere on the game', 'Tik ergens op het spel') }];
    return [{ keys: ['Enter'], do: T('Play', 'Spelen'), touch: T('Tap elements on the screen', 'Tik op onderdelen op het scherm') }];
  }

  const HARNESS_CSS = `
.pdh-wrap { width: 100%; max-width: 560px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.pdh-stage { position: relative; width: 100%; border-radius: 16px; overflow: hidden; border: 2px solid var(--edge, #231F2A); box-shadow: 0 4px 0 var(--edge, #231F2A); background: var(--surface, #FFFCF5); touch-action: none; }
.pdh-stage.dom { padding: 14px; box-sizing: border-box; touch-action: manipulation; }
.pdh-stage canvas { display: block; width: 100%; height: auto; }
.pdh-pad { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; user-select: none; -webkit-user-select: none; }
.pdh-pad .pdh-grp { display: flex; gap: 8px; }
.pdh-pad .pdh-dpad { display: grid; grid-template-columns: repeat(3, 52px); grid-template-rows: repeat(2, 48px); gap: 6px; }
.pdh-pad button { min-width: 54px; min-height: 48px; border-radius: 12px; border: 2px solid var(--edge, #231F2A); background: var(--surface, #FFFCF5); color: var(--ink, #231F2A); font: 800 18px/1 inherit; box-shadow: 0 3px 0 var(--edge, #231F2A); cursor: pointer; touch-action: none; }
.pdh-pad button.act { background: var(--hi, #F2C641); color: var(--hi-ink, #231F2A); min-width: 72px; }
.pdh-pad button:active, .pdh-pad button.down { transform: translateY(2px); box-shadow: 0 1px 0 var(--edge, #231F2A); }
@media (hover: hover) and (pointer: fine) { .pdh-pad.touch-only { display: none; } }
`;

  function mountHarness(spec, root, ctx) {
    App.injectCss('pd-harness', HARNESS_CSS);
    const { h } = ctx;
    const isDom = !!spec.dom;
    const W = spec.width || 400;
    const H = spec.height || 560;
    const ctrlMode = spec.controls || (isDom ? 'none' : 'tap');
    const btns = spec.buttons || {};

    const wrap = h('div', { class: 'pdh-wrap' });
    let hudScore = null, hudLevel = null, hudLives = null, hudTime = null, hudStatus = null;
    if (spec.hud !== false) {
      const items = [];
      hudScore = h('b', null, '0');
      items.push(h('div', { class: 'g-stat' }, h('span', null, T('Score', 'Score')), hudScore));
      hudLevel = h('div', { class: 'g-stat', hidden: true }, h('span', null, T('Level', 'Level')), h('b', null, '1'));
      hudLives = h('div', { class: 'g-stat', hidden: true }, h('span', null, T('Lives', 'Levens')), h('b', null, '3'));
      hudTime = h('div', { class: 'g-stat', hidden: true }, h('span', null, T('Time', 'Tijd')), h('b', null, '0:00'));
      hudStatus = h('div', { class: 'g-stat', hidden: true }, h('span', null, T('Status', 'Status')), h('b', null, ''));
      items.push(hudLevel, hudLives, hudTime, hudStatus);
      wrap.appendChild(h('div', { class: 'g-bar' }, items));
    }

    const stage = h('div', { class: 'pdh-stage' + (isDom ? ' dom' : '') });
    let canvas = null, c2d = null;
    if (!isDom) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas = h('canvas', { width: Math.round(W * dpr), height: Math.round(H * dpr), style: { aspectRatio: W + ' / ' + H } });
      c2d = canvas.getContext('2d');
      c2d.scale(dpr, dpr);
      stage.appendChild(canvas);
    }
    wrap.appendChild(stage);

    /* ---------- unified input ---------- */
    const down = new Set();
    const pressed = new Set();
    const KEY_MAP = {
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      Space: 'action', Enter: 'action', KeyZ: 'action',
      KeyX: 'action2', KeyK: 'action2', ShiftLeft: 'action2', ShiftRight: 'action2',
    };
    const setAct = (name, on) => {
      if (on) { if (!down.has(name)) pressed.add(name); down.add(name); }
      else down.delete(name);
    };
    ctx.on(window, 'keydown', (e) => {
      const a = KEY_MAP[e.code] || KEY_MAP[e.key];
      if (!a) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      setAct(a, true);
    });
    ctx.on(window, 'keyup', (e) => {
      const a = KEY_MAP[e.code] || KEY_MAP[e.key];
      if (a) setAct(a, false);
    });
    ctx.on(window, 'blur', () => down.clear());

    /* ---------- pointer & swipe ---------- */
    const pointer = { x: W / 2, y: H / 2, down: false, justDown: false, justUp: false, startX: 0, startY: 0 };
    let swipe = null;
    if (canvas) {
      const toLocal = (e) => {
        const r = canvas.getBoundingClientRect();
        return [((e.clientX - r.left) / (r.width || 1)) * W, ((e.clientY - r.top) / (r.height || 1)) * H];
      };
      ctx.on(canvas, 'pointerdown', (e) => {
        const [x, y] = toLocal(e);
        pointer.x = pointer.startX = x;
        pointer.y = pointer.startY = y;
        pointer.down = true;
        pointer.justDown = true;
        if (ctrlMode === 'tap') setAct('action', true);
      });
      ctx.on(canvas, 'pointermove', (e) => {
        const [x, y] = toLocal(e);
        pointer.x = x;
        pointer.y = y;
      });
      const up = (e) => {
        if (!pointer.down) return;
        const [x, y] = toLocal(e);
        const dx = x - pointer.startX, dy = y - pointer.startY;
        if (Math.hypot(dx, dy) > 28) swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        pointer.down = false;
        pointer.justUp = true;
        if (ctrlMode === 'tap') setAct('action', false);
      };
      ctx.on(window, 'pointerup', up);
      ctx.on(window, 'pointercancel', up);
    }

    /* ---------- touch pad (lr / dpad) ---------- */
    if (ctrlMode === 'lr' || ctrlMode === 'dpad') {
      const mkBtn = (act, label, cls) => {
        const b = h('button', { type: 'button', class: cls || '', 'aria-label': act }, label);
        const on = (e) => { e.preventDefault(); b.classList.add('down'); setAct(act, true); };
        const off = () => { b.classList.remove('down'); setAct(act, false); };
        ctx.on(b, 'pointerdown', on);
        ctx.on(b, 'pointerup', off);
        ctx.on(b, 'pointercancel', off);
        ctx.on(b, 'pointerleave', off);
        return b;
      };
      const leftSide = ctrlMode === 'lr'
        ? h('div', { class: 'pdh-grp' }, mkBtn('left', '◀'), mkBtn('right', '▶'))
        : h('div', { class: 'pdh-dpad' }, h('span'), mkBtn('up', '▲'), h('span'), mkBtn('left', '◀'), mkBtn('down', '▼'), mkBtn('right', '▶'));
      const rightSide = h('div', { class: 'pdh-grp' });
      if (btns.action !== false) rightSide.appendChild(mkBtn('action', btns.action || '●', 'act'));
      if (btns.action2) rightSide.appendChild(mkBtn('action2', btns.action2, 'act'));
      wrap.appendChild(h('div', { class: 'pdh-pad' + (spec.alwaysShowPad ? '' : ' touch-only') }, leftSide, rightSide));
    }

    root.appendChild(wrap);

    /* ---------- effects, timers & game state ---------- */
    const particles = [];
    const floats = [];
    const timers = [];
    let shakeAmt = 0, shakeDur = 0, flashCol = '', flashDur = 0, ended = false;
    let score = 0, level = null, lives = null, status = '', showTimer = !!spec.showTimer;

    function syncHud() {
      if (!hudScore) return;
      hudScore.textContent = String(Math.round(score));
      if (level != null) { hudLevel.hidden = false; hudLevel.lastChild.textContent = String(level); }
      if (lives != null) { hudLives.hidden = false; hudLives.lastChild.textContent = String(lives); }
      if (showTimer && !ctx.zen) {
        hudTime.hidden = false;
        const s = Math.floor(g.time);
        hudTime.lastChild.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      }
      if (status) { hudStatus.hidden = false; hudStatus.lastChild.textContent = status; } else hudStatus.hidden = true;
    }

    const sfxMap = {
      jump: 'soft', coin: 'good', pickup: 'good', power: 'good', levelup: 'good', correct: 'good',
      hit: 'bad', hurt: 'bad', explode: 'bad', wrong: 'bad',
      shoot: 'tap', laser: 'tap', bounce: 'tap', pop: 'tap', click: 'tap', select: 'tap', tick: 'soft', whoosh: 'soft',
      win: 'win', lose: 'lose', tap: 'tap', soft: 'soft', good: 'good', bad: 'bad',
    };

    const g = {
      ctx, T, width: W, height: H, canvas, root: stage, colors: COLORS,
      time: 0, timeScale: 1,
      get score() { return score; },
      set score(v) { score = Number(v) || 0; ctx.liveScore(score); syncHud(); },
      get level() { return level; },
      set level(v) { level = v; syncHud(); },
      get lives() { return lives; },
      set lives(v) { lives = v; syncHud(); },
      get status() { return status; },
      set status(v) { status = String(v || ''); syncHud(); },
      get pointer() { return pointer; },
      get swipe() { return swipe; },
      get finished() { return ended; },
      addScore(n, x, y) {
        g.score = score + n;
        if (x != null && y != null) g.floatText(x, y, (n >= 0 ? '+' : '') + n, { color: n >= 0 ? COLORS.green : COLORS.red });
      },
      down: (a) => down.has(a),
      pressed: (a) => pressed.has(a),
      rng: () => ctx.rng.next(),
      rand: (n) => ctx.rand(n),
      pick: (l) => ctx.pick(l),
      shuffle: (l) => ctx.shuffle(l),
      clamp, lerp, dist, hit,
      sfx(name) { const fn = ctx.sfx[sfxMap[name] || name]; if (fn) fn(); },
      vibrate: (ms) => ctx.vibrate(ms),
      toast: (msg) => ctx.toast(msg),
      tune: (k) => ctx.tune(k),
      burst(x, y, o) {
        o = o || {};
        const n = o.count || 12, cols = Array.isArray(o.color) ? o.color : [o.color || COLORS.yellow];
        for (let i = 0; i < n; i++) {
          const ang = (o.angle != null ? o.angle : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * (o.spread || Math.PI * 2);
          const spd = (o.speed || 150) * (0.4 + Math.random() * 0.7);
          particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: o.life || 0.5, max: o.life || 0.5, size: o.size || 5, color: cols[i % cols.length], gravity: o.gravity || 0 });
        }
      },
      floatText(x, y, text, o) {
        o = o || {};
        floats.push({ x, y, text: String(text), color: o.color || COLORS.ink, size: o.size || 18, life: 0.75, max: 0.75 });
      },
      shake(amt, dur) { shakeAmt = Math.max(shakeAmt, amt || 6); shakeDur = Math.max(shakeDur, dur || 0.2); },
      flash(color, dur) { flashCol = color || '#FFFFFF'; flashDur = dur || 0.14; },
      after(sec, fn) { const t = { t: sec, fn, every: 0 }; timers.push(t); return t; },
      every(sec, fn) { const t = { t: sec, fn, every: sec }; timers.push(t); return t; },
      cancel(t) { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
      circle(x, y, r, fill, stroke) {
        if (!c2d) return;
        c2d.beginPath(); c2d.arc(x, y, r, 0, Math.PI * 2);
        if (fill) { c2d.fillStyle = fill; c2d.fill(); }
        if (stroke) { c2d.strokeStyle = typeof stroke === 'string' ? stroke : COLORS.ink; c2d.lineWidth = 2; c2d.stroke(); }
      },
      rect(x, y, w, hh, fill, o) {
        if (!c2d) return;
        o = o || {};
        c2d.beginPath();
        if (o.radius && c2d.roundRect) c2d.roundRect(x, y, w, hh, o.radius); else c2d.rect(x, y, w, hh);
        if (fill) { c2d.fillStyle = fill; c2d.fill(); }
        if (o.stroke) { c2d.strokeStyle = typeof o.stroke === 'string' ? o.stroke : COLORS.ink; c2d.lineWidth = o.width || 2; c2d.stroke(); }
      },
      text(str, x, y, o) {
        if (!c2d) return;
        o = o || {};
        c2d.save();
        c2d.font = `${o.weight || 800} ${o.size || 20}px ui-rounded, system-ui, sans-serif`;
        c2d.textAlign = o.align || 'center';
        c2d.textBaseline = o.baseline || 'middle';
        if (o.stroke) { c2d.strokeStyle = COLORS.ink; c2d.lineWidth = 4; c2d.strokeText(str, x, y); }
        c2d.fillStyle = o.color || COLORS.ink;
        c2d.fillText(str, x, y);
        c2d.restore();
      },
      emoji(ch, x, y, size) {
        if (!c2d) return;
        c2d.save();
        c2d.font = `${size || 28}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        c2d.textAlign = 'center'; c2d.textBaseline = 'middle';
        c2d.fillText(ch, x, y);
        c2d.restore();
      },
      over(res) {
        if (ended) return;
        ended = true;
        res = res || {};
        ctx.finish({
          win: res.win !== undefined ? !!res.win : true,
          score: res.score !== undefined ? res.score : Math.round(score),
          detail: res.detail,
          options: ctx.options,
        });
      },
      win(detail) { g.over({ win: true, detail }); },
      lose(detail) { g.over({ win: false, detail }); },
    };

    if (typeof spec.init === 'function') spec.init(g);
    syncHud();

    if (!isDom || typeof spec.update === 'function') {
      const speedKey = spec.speedTune !== false && App.tune.item(spec, 'speed') ? 'speed' : null;
      ctx.loop((rawDt) => {
        const dt = Math.min(rawDt, 0.05) * g.timeScale * (speedKey ? ctx.tune(speedKey) : 1);
        if (!ended) {
          g.time += dt;
          for (let i = timers.length - 1; i >= 0; i--) {
            timers[i].t -= dt;
            if (timers[i].t <= 0) {
              const fn = timers[i].fn;
              if (timers[i].every) timers[i].t += timers[i].every; else timers.splice(i, 1);
              fn();
            }
          }
          if (typeof spec.update === 'function') spec.update(dt, g);
          if (showTimer) syncHud();
        }
        // update effects
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= rawDt; p.vy += p.gravity * rawDt; p.x += p.vx * rawDt; p.y += p.vy * rawDt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = floats.length - 1; i >= 0; i--) {
          const f = floats[i];
          f.life -= rawDt; f.y -= 36 * rawDt;
          if (f.life <= 0) floats.splice(i, 1);
        }
        if (shakeDur > 0) shakeDur = Math.max(0, shakeDur - rawDt);
        if (flashDur > 0) flashDur = Math.max(0, flashDur - rawDt);

        if (c2d) {
          c2d.save();
          if (shakeDur > 0) c2d.translate((Math.random() - 0.5) * shakeAmt * 2, (Math.random() - 0.5) * shakeAmt * 2);
          if (spec.background !== 'none') {
            c2d.fillStyle = spec.background || COLORS.paper;
            c2d.fillRect(0, 0, W, H);
          }
          if (typeof spec.draw === 'function') spec.draw(c2d, g);
          for (const p of particles) {
            c2d.globalAlpha = clamp(p.life / p.max, 0, 1);
            c2d.fillStyle = p.color;
            c2d.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          }
          c2d.globalAlpha = 1;
          for (const f of floats) {
            c2d.globalAlpha = clamp(f.life / f.max, 0, 1);
            g.text(f.text, f.x, f.y, { size: f.size, color: f.color, stroke: true });
          }
          c2d.globalAlpha = 1;
          if (flashDur > 0) { c2d.fillStyle = flashCol; c2d.globalAlpha = Math.min(0.45, flashDur * 3); c2d.fillRect(0, 0, W, H); }
          c2d.restore();
        }
        pressed.clear();
        pointer.justDown = false;
        pointer.justUp = false;
        swipe = null;
      });
    }
  }

  const HARNESS_KEYS = new Set(['width', 'height', 'dom', 'buttons', 'background', 'hud', 'speedTune', 'emoji', 'showTimer', 'alwaysShowPad', 'init', 'update', 'draw']);

  /** Register a Playdeck game with the full Playdeck Harness automatically wrapped around it. */
  App.registerGame = function (spec) {
    const out = {};
    for (const k of Object.keys(spec)) if (!HARNESS_KEYS.has(k)) out[k] = spec[k];
    if (!out.icon) out.icon = '<rect x="4" y="4" width="16" height="16" rx="3"/>';
    if (!out.art) out.art = defaultArt(out.cat, spec.emoji || (out.name && String(out.name)[0]));
    out.controls = Array.isArray(spec.controls) ? spec.controls : defaultControls(typeof spec.controls === 'string' ? spec.controls : (spec.dom ? 'none' : 'tap'));
    if (!out.tune || !out.tune.length) {
      out.tune = [{ key: 'speed', name: T('Game speed', 'Spelsnelheid'), min: 0.5, max: 2, step: 0.1, def: 1, fmt: (v) => v.toFixed(1) + '×' }];
    }
    if (!out.score && spec.score !== false) out.score = { unit: 'points', better: 'max' };
    out.mount = (root, ctx) => mountHarness(spec, root, ctx);
    return App.register(out);
  };

  App.harness = Object.freeze({ COLORS, clamp, lerp, dist, hit, defaultArt });
})(window.App);
