/* Balloon Guard: a balloon rises through the sky; move a little shield to push everything out of its way. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .bg-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-blue); box-shadow: 0 4px 0 var(--bg-sh); --bg-sh: var(--ill-shadow); cursor: grab; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .bg-wrap { --bg-sh: rgba(0, 0, 0, .6); }
  .bg-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .bg-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .bg-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .bg-wrap .overlay p { color: var(--ill-ink); opacity: .75; }
  .bg-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, BY = 430, BR = 22, PX_M = 20, STAR = 5, VMAX = 700;
  /* Sandbox values (docs/game-contract.md). Everything moves in small substeps (at most 6 px of the shield or a body
     per step), so even the smallest shield and the fastest drag never tunnel through anything; patterns never overlap
     at the start, at any spacing. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'rise', name: T('Rising speed', 'Stijgsnelheid'), desc: T('How fast the balloon climbs at the start.', 'Hoe snel de ballon aan het begin stijgt.'), min: 40, max: 130, step: 5, def: 70, fmt: pct(70) },
    { key: 'shield', name: T('Shield size', 'Grootte van het schild'), min: 16, max: 34, step: 1, def: 22, fmt: pct(22) },
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), desc: T('How fast things fall once you have pushed them.', 'Hoe snel dingen vallen als je ze een duw gaf.'), min: 200, max: 900, step: 20, def: 480, fmt: pct(480) },
    { key: 'space', name: T('Room between obstacles', 'Ruimte tussen obstakels'), min: 180, max: 440, step: 10, def: 250, fmt: pct(250) },
    { key: 'sens', name: T('Sensitivity', 'Gevoeligheid'), desc: T('How far the shield moves for a move of your finger or mouse.', 'Hoe ver het schild beweegt als je je vinger of muis beweegt.'), min: 0.5, max: 2, step: 0.05, def: 1.2, feel: true, fmt: pct(1.2) },
  ];

  /* Patterns: r = a row of balls across the sky, c = a cluster, p = a pyramid of crates, l = a long plank,
     b = a spinning bar, f = crates falling from above, w = wind (a world, not a pattern). */
  const LV = [
    // Garden: balls
    { t: 40, p: 'c', sp: 60 }, { t: 60, p: 'c', sp: 62 }, { t: 70, p: 'cr', sp: 64 }, { t: 80, p: 'r', sp: 66 }, { t: 90, p: 'cr', sp: 68 },
    { t: 100, p: 'cr' }, { t: 110, p: 'cr' }, { t: 120, p: 'rc', sp: 72 }, { t: 130, p: 'rcc', sp: 74 }, { t: 150, p: 'rc', sp: 76 },
    // Workshop: crates and planks
    { t: 80, p: 'p' }, { t: 90, p: 'pl' }, { t: 100, p: 'plc' }, { t: 110, p: 'lp', sp: 72 }, { t: 120, p: 'plr', sp: 72 },
    { t: 130, p: 'pp l', sp: 74 }, { t: 140, p: 'plc', sp: 76 }, { t: 150, p: 'plr', sp: 78 }, { t: 160, p: 'pplc', sp: 80 }, { t: 180, p: 'plrc', sp: 80 },
    // Spinning bars
    { t: 80, p: 'b' }, { t: 90, p: 'bc' }, { t: 100, p: 'bl' }, { t: 110, p: 'bp', sp: 72 }, { t: 120, p: 'bcr', sp: 74 },
    { t: 130, p: 'bbl', sp: 76 }, { t: 140, p: 'bpc', sp: 78 }, { t: 150, p: 'bbr', sp: 80 }, { t: 160, p: 'bplc', sp: 82 }, { t: 180, p: 'bplr', sp: 84 },
    // Storm: falling crates and wind
    { t: 90, p: 'f', w: 1 }, { t: 100, p: 'fc', w: 1 }, { t: 110, p: 'fb', w: 1, sp: 74 }, { t: 120, p: 'fp', w: 1, sp: 76 }, { t: 130, p: 'fcr', w: 1, sp: 78 },
    { t: 140, p: 'fbl', w: 1, sp: 80 }, { t: 150, p: 'fpc', w: 1, sp: 82 }, { t: 160, p: 'fbr', w: 1, sp: 84 }, { t: 180, p: 'fbpc', w: 1, sp: 86 }, { t: 200, p: 'fbplrc', w: 1, sp: 88 },
  ];
  /* Endless level k (after 40): every pattern with the wind on every other level, a higher target (towards 400 m) and a
     faster climb (towards 100 px a second). */
  function bgEndless(k) {
    const G = App.levels;
    const p = G.cycle(k, ['fbplrc', 'bplrc', 'fbpc', 'fplr', 'bbplc']);
    return { t: Math.round(G.grow(k, 200, 400, 40) / 10) * 10, p, w: k % 2 ? 1 : 0, sp: Math.round(G.grow(k, 86, 100, 40)) };
  }
  function bgLevel(n, k) {
    const L = k ? bgEndless(k) : LV[n - 1] || LV[0];
    const d = (r) => (r && r.data) || {};
    return {
      options: { target: L.t, pat: L.p.replace(/ /g, ''), wind: L.w || 0, sp: L.sp || 70 },
      goal: T('Climb ' + L.t + ' m', 'Stijg ' + L.t + ' m') + (L.w ? T(' · windy', ' · wind') : ''),
      stars: (r) => { const q = d(r).starsMax ? d(r).stars / d(r).starsMax : 1; return q >= 0.7 ? 3 : q >= 0.4 ? 2 : 1; },
      starsText: T('Stars: 3★ with 70% of the stars in the sky · 2★ with 40%', 'Sterren: 3★ met 70% van de sterren in de lucht · 2★ met 40%'),
    };
  }

  /* ---------- collisions: circles and boxes (centre, half sizes, angle) ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** A circle against a box: the normal from the box to the circle and how deep they overlap, or null. */
  function circBox(cx, cy, r, b) {
    const c = Math.cos(b.a), s = Math.sin(b.a), dx = cx - b.x, dy = cy - b.y;
    const lx = dx * c + dy * s, ly = -dx * s + dy * c;
    const qx = clamp(lx, -b.hw, b.hw), qy = clamp(ly, -b.hh, b.hh);
    const ex = lx - qx, ey = ly - qy, dist = Math.hypot(ex, ey);
    let nx, ny, pen;
    if (dist > 1e-6) { if (dist >= r) return null; nx = ex / dist; ny = ey / dist; pen = r - dist; }
    else {
      const px = b.hw - Math.abs(lx), py = b.hh - Math.abs(ly);
      if (px < py) { nx = Math.sign(lx) || 1; ny = 0; pen = px + r; } else { nx = 0; ny = Math.sign(ly) || 1; pen = py + r; }
    }
    return { nx: nx * c - ny * s, ny: nx * s + ny * c, pen };
  }
  /** Two boxes (separating axes): the normal from A to B and the overlap, or null. */
  function boxBox(A, B) {
    const ca = Math.cos(A.a), sa = Math.sin(A.a), cb = Math.cos(B.a), sb = Math.sin(B.a);
    const dx = B.x - A.x, dy = B.y - A.y;
    let best = Infinity, bx = 0, by = 0;
    for (const [ax, ay] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) {
      const ra = A.hw * Math.abs(ca * ax + sa * ay) + A.hh * Math.abs(-sa * ax + ca * ay);
      const rb = B.hw * Math.abs(cb * ax + sb * ay) + B.hh * Math.abs(-sb * ax + cb * ay);
      const d = dx * ax + dy * ay, o = ra + rb - Math.abs(d);
      if (o <= 0) return null;
      if (o < best) { best = o; bx = d < 0 ? -ax : ax; by = d < 0 ? -ay : ay; }
    }
    return { nx: bx, ny: by, pen: best };
  }
  /** Body A against body B: the normal from A to B. */
  function collide(A, B) {
    if (A.r && B.r) {
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
      if (d >= A.r + B.r || d < 1e-6) return null;
      return { nx: dx / d, ny: dy / d, pen: A.r + B.r - d };
    }
    if (A.r) { const c = circBox(A.x, A.y, A.r, B); return c && { nx: -c.nx, ny: -c.ny, pen: c.pen }; }
    if (B.r) return circBox(B.x, B.y, B.r, A);
    return boxBox(A, B);
  }
  /** How far a body reaches from its centre. */
  const reach = (b) => b.r || Math.hypot(b.hw, b.hh);

  App.register({
    id: 'balloon-guard',
    name: T('Balloon Guard', 'Ballonwacht'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Guard a rising balloon by pushing everything out of its way with your shield.', 'Bescherm een stijgende ballon door alles met je schild uit de weg te duwen.'),
    tags: 'ballon schild duwen omhoog physics balloon shield push rise sky',
    icon: '<ellipse cx="12" cy="14" rx="4.5" ry="5.5"/><path d="M12 19.5v2.5"/><circle cx="12" cy="4.5" r="2.5"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="25" cy="43" rx="8" ry="2.2" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M25 33.5c-1.5 2.5 1.5 4 0 7" fill="none" stroke="#231F2A" stroke-width="1.6" stroke-linecap="round"/>' +
      '<ellipse cx="26" cy="25.5" rx="8.4" ry="10" fill="#B5302A"/>' +
      '<ellipse cx="25" cy="24" rx="8.4" ry="10" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M23.4 33.6h3.2l-1.6 2.4z" fill="#F2C641" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M20.4 20.4a5 5 0 0 1 3-3.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="18" cy="9.5" r="5.2" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><circle cx="18" cy="9.5" r="2.2" fill="none" stroke="#7FCFC4" stroke-width="1.6"/>' +
      '<rect x="33" y="5" width="8" height="8" rx="1.5" transform="rotate(18 37 9)" fill="#D9A15E" stroke="#231F2A" stroke-width="1.8"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: 'Arrows', pad: ['dpad', 'stick'], touch: T('Drag anywhere', 'Sleep waar je wilt'), do: T('Move the shield', 'Schild bewegen') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap', 'Tikken'), do: T('Start or continue', 'Starten of verdergaan') },
    ],
    help: T(`<p>Your balloon rises by itself. It can't steer, so it is up to you: move the <b>shield</b> and push everything out of its way before it touches the balloon.</p>
      <p>Drag anywhere on the screen: the shield moves along with your finger, so your finger never hides it. With a keyboard or controller you move it with the arrows.</p>
      <p>Balls, crates, planks and spinning bars float still until you push them; then they tumble down. In the storm crates fall from above. Every metre is a point; push a <b>star</b> into the balloon for ${STAR} more.</p>
      <p><b>Easy</b>: a slower climb. <b>Hard</b>: faster and a smaller shield. In the <b>levels</b> you climb to a set height.</p>`,
    `<p>Je ballon stijgt vanzelf. Hij kan niet sturen, dus het hangt van jou af: beweeg het <b>schild</b> en duw alles uit de weg voordat het de ballon raakt.</p>
      <p>Sleep waar je wilt op het scherm: het schild beweegt mee met je vinger, zodat je vinger het nooit bedekt. Met toetsenbord of controller beweeg je het met de pijlen.</p>
      <p>Ballen, kisten, planken en draaiende balken hangen stil tot je ze een duw geeft; dan tuimelen ze naar beneden. In de storm vallen er kisten van boven. Elke meter is een punt; duw een <b>ster</b> tegen de ballon voor ${STAR} extra.</p>
      <p><b>Makkelijk</b>: langzamer stijgen. <b>Moeilijk</b>: sneller en een kleiner schild. In de <b>levels</b> stijg je naar een vaste hoogte.</p>`),
    levels: {
      count: LV.length,
      get: (n) => bgLevel(n),
      endless: (k, n) => bgLevel(n, k),
      worlds: [[T('Garden', 'Tuin'), 1], [T('Workshop', 'Werkplaats'), 11], [T('Spinning Bars', 'Draaiende balken'), 21], [T('Storm', 'Storm'), 31]],
    },
    achievements: [
      { id: 'm200', name: T('Above the clouds', 'Boven de wolken'), desc: T('Climb 200 m in one flight.', 'Stijg 200 m in één vlucht.'), icon: 'flag', test: (e) => e.data && e.data.height >= 200 },
      { id: 'm500', name: T('Space balloon', 'Ruimteballon'), desc: T('Climb 500 m in one flight.', 'Stijg 500 m in één vlucht.'), icon: 'crown', test: (e) => e.data && e.data.height >= 500 },
      { id: 'stars10', name: T('Star feeder', 'Sterrenvoerder'), desc: T('Push 10 stars into the balloon in one flight.', 'Duw 10 sterren tegen de ballon in één vlucht.'), icon: 'starFill', test: (e) => e.data && e.data.stars >= 10 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const target = lvl ? opt('target', 100) : 0;
      const pats = lvl ? opt('pat', 'cr') : 'crplbf';
      const windy = lvl ? opt('wind', 0) : 0;
      const lv = lvl ? 'normal' : ctx.option('level', 'normal');
      const DIFF = { easy: { rise: 0.8, sh: 3 }, normal: { rise: 1, sh: 0 }, hard: { rise: 1.2, sh: -3 } }[lv] || { rise: 1, sh: 0 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = lvl ? 0 : ctx.best(bestKey) || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }];
      if (lvl) items.push({ key: 'g', label: T('Height', 'Hoogte'), value: '0/' + target + ' m' });
      items.push({ key: 'st', label: T('Stars', 'Sterren'), value: 0 });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('bg-wrap');
      root.appendChild(h('div', { class: 'bg-hint' }, T('Drag anywhere to move the shield, or use the arrow keys', 'Sleep waar je wilt om het schild te bewegen, of gebruik de pijltjestoetsen')));
      const calm = App.reducedMotion();

      const bodies = []; // { kind: 'ball' | 'box' | 'bar' | 'star', x, y, vx, vy, a, va, r | hw, hh, loose, m, col }
      const shield = { x: W / 2, y: 290, tx: W / 2, ty: 290 };
      const SR = () => ctx.tune('shield') + DIFF.sh;
      let state = 'ready', paused = false, t = 0, dist = 0, nextSpawn = 140, stars = 0, starsMax = 0, sparks = [], pop = null, popped = null, bx = W / 2;
      const height = () => Math.floor(dist / PX_M);
      const score = () => height() + stars * STAR;
      const riseSpeed = () => (lvl ? opt('sp', 70) * (ctx.tune('rise') / 70) : ctx.tune('rise') * DIFF.rise) * (1 + 0.5 * Math.min(1, height() / 500));
      // effects use their own little generator, so ctx.rng (the patterns) never depends on how you play
      let fxs = 7 + ctx.rand(100000);
      const fx = () => (fxs = (fxs * 16807) % 2147483647) / 2147483647;
      const COLS = ['#E8604C', '#7FCFC4', '#9FD8F2', '#B57EDC', '#F29E6D', '#8FD07A'];
      const clouds = Array.from({ length: 6 }, (_, i) => ({ x: ctx.rand(W), y: i * 100, s: 0.6 + ctx.rng.next() * 0.6 }));
      const starsBg = Array.from({ length: 50 }, () => ({ x: ctx.rand(W), y: ctx.rand(H), r: 0.6 + ctx.rng.next() * 1.2 }));

      /* ---------- patterns ---------- */
      const R = (a, b) => a + ctx.rng.next() * (b - a);
      const ball = (x, y, r) => ({ kind: 'ball', x, y, vx: 0, vy: 0, a: 0, va: 0, r, m: r * r, loose: false, col: ctx.pick(COLS) });
      const box = (x, y, hw, hh, a, kind) => ({ kind: kind || 'box', x, y, vx: 0, vy: 0, a: a || 0, va: 0, hw, hh, m: hw * hh * 1.3, loose: false });
      /** Adds a pattern whose lowest point is at y (above the top of the screen); returns its height. */
      function spawn(y) {
        const d = Math.min(1, height() / 300);
        const kind = pats[ctx.rand(pats.length)];
        const list = [];
        let tall = 60;
        if (kind === 'r') {
          // a row of balls across the sky, one gap away from the middle
          const n = 6, gap = ctx.rand(2) ? 0 : n - 1, r = R(15, 18);
          for (let i = 0; i < n; i++) if (i !== gap) list.push(ball(30 + i * ((W - 60) / (n - 1)), y - r, r));
          tall = 40;
        } else if (kind === 'c') {
          const n = 3 + ctx.rand(2 + Math.round(d * 3));
          for (let k = 0; k < n * 4 && list.length < n; k++) {
            const r = R(12, 20), x = W / 2 + R(-90, 90), yy = y - r - R(0, 110);
            if (list.every((o) => Math.hypot(o.x - x, o.y - yy) > o.r + r + 4)) list.push(ball(x, yy, r));
          }
          tall = 130;
        } else if (kind === 'p') {
          const s = 16 + ctx.rand(4), cx = W / 2 + R(-40, 40), rows = d > 0.4 ? 3 : 2;
          for (let row = 0; row < rows; row++) for (let i = 0; i <= rows - 1 - row; i++) list.push(box(cx + (i - (rows - 1 - row) / 2) * (2 * s + 1), y - s - row * (2 * s + 1), s, s));
          tall = rows * (2 * s + 1) + 10;
        } else if (kind === 'l') {
          list.push(box(W / 2 + R(-40, 40), y - 10, R(70, 100), 8, R(-0.25, 0.25)));
          tall = 50;
        } else if (kind === 'b') {
          const b = box(W / 2 + R(-30, 30), y - 80, R(58, 78), 6, R(0, Math.PI), 'bar');
          b.va = (ctx.rand(2) ? 1 : -1) * R(1.2, 1.8 + d);
          list.push(b);
          tall = 170;
        } else {
          // crates falling from above
          const n = 2 + ctx.rand(2 + Math.round(d * 2));
          for (let i = 0; i < n; i++) { const b = box(W / 2 + R(-80, 80), y - 20 - i * 70, 14 + ctx.rand(6), 14 + ctx.rand(6), R(-0.4, 0.4)); b.loose = true; b.vy = -20; b.va = R(-1, 1); list.push(b); }
          tall = n * 70 + 20;
        }
        // now and then a star near the balloon's path
        if (ctx.rng.next() < 0.45) {
          const s = { kind: 'star', x: W / 2 + R(-70, 70), y: y - tall - 30, vx: 0, vy: 0, a: 0, va: 0, r: 12, m: 100, loose: false };
          list.push(s);
          if (!lvl || (dist + (BY - s.y)) / PX_M < target) starsMax++;
          tall += 50;
        }
        bodies.push(...list);
        return tall;
      }

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to rise', 'Tik om op te stijgen'), lvl ? ctx.session.goal || T('Keep the balloon safe', 'Houd de ballon veilig') : T('Drag to move the shield', 'Sleep om het schild te bewegen'));

      function go() {
        if (paused) { paused = false; ov.remove(); return true; }
        if (state === 'ready') { state = 'play'; ov.remove(); ctx.sfx.tap(); return true; }
        return false;
      }
      let drag = null;
      ctx.on(wrap, 'pointerdown', (e) => {
        e.preventDefault();
        try { wrap.setPointerCapture(e.pointerId); } catch { /* not supported */ }
        go();
        const p = pt(e);
        drag = { px: p.x, py: p.y, sx: shield.tx, sy: shield.ty };
      });
      ctx.on(wrap, 'pointermove', (e) => {
        if (!drag || state !== 'play' || paused) return;
        const p = pt(e), s = ctx.tune('sens');
        shield.tx = clamp(drag.sx + (p.x - drag.px) * s, SR(), W - SR());
        shield.ty = clamp(drag.sy + (p.y - drag.py) * s, SR() + 30, H - SR());
        // past an edge: start the drag again from here, so moving back responds at once
        if (shield.tx !== drag.sx + (p.x - drag.px) * s || shield.ty !== drag.sy + (p.y - drag.py) * s) drag = { px: p.x, py: p.y, sx: shield.tx, sy: shield.ty };
      });
      const up = () => { drag = null; };
      ctx.on(wrap, 'pointerup', up);
      ctx.on(wrap, 'pointercancel', up);
      const keys = ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'], go: [' ', 'Enter'] });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play' && !paused) { paused = true; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      const data = () => ({ height: height(), stars, starsMax });
      function burst() {
        state = 'dead';
        popped = { x: bx, y: BY, t: 0 };
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        if (!calm) for (let k = 0; k < 18; k++) sparks.push({ x: bx, y: BY, vx: Math.cos(k / 18 * Math.PI * 2) * (120 + fx() * 80), vy: Math.sin(k / 18 * Math.PI * 2) * (120 + fx() * 80), life: 0.6, col: '#E8604C' });
        const sc = score();
        if (!lvl) ctx.setBest(bestKey, sc, 'max');
        ctx.timeout(() => ctx.finish({
          win: lvl ? false : sc > 0 ? true : undefined, score: sc, data: data(),
          title: lvl ? T('Pop!', 'Pang!') : sc > best && best ? T('New best', 'Nieuw record') : T('Pop!', 'Pang!'),
          text: lvl ? T('Your balloon got to ' + height() + ' of ' + target + ' m.', 'Je ballon kwam tot ' + height() + ' van de ' + target + ' m.')
            : T('Your balloon climbed ' + height() + ' m and caught ' + stars + (stars === 1 ? ' star.' : ' stars.'), 'Je ballon steeg ' + height() + ' m en ving ' + stars + (stars === 1 ? ' ster.' : ' sterren.')),
          stats: [[T('Height', 'Hoogte'), height() + ' m'], [T('Stars', 'Sterren'), stars], [T('Points', 'Punten'), sc]],
        }), 1100);
      }
      function win() {
        state = 'won';
        ctx.sfx.good(); ctx.vibrate(20);
        ctx.timeout(() => ctx.finish({
          win: true, score: score(), data: data(),
          title: T('Goal reached', 'Doel gehaald'),
          text: T('Your balloon climbed ' + target + ' m and caught ' + stars + (stars === 1 ? ' star.' : ' stars.'), 'Je ballon steeg ' + target + ' m en ving ' + stars + (stars === 1 ? ' ster.' : ' sterren.')),
          stats: [[T('Height', 'Hoogte'), target + ' m'], [T('Stars', 'Sterren'), stars + '/' + starsMax], [T('Points', 'Punten'), score()]],
        }), 800);
      }

      // for tests
      wrap.bg = { bodies, shield, get state() { return state; }, get height() { return height(); }, get stars() { return stars; }, get dist() { return dist; }, set dist(v) { dist = v; }, go, collide, circBox };

      /* ---------- physics ---------- */
      function hitShield(b, sx, sy, svx, svy) {
        const c = b.r ? (() => { const dx = b.x - sx, dy = b.y - sy, d = Math.hypot(dx, dy); return d < b.r + SR() && d > 1e-6 ? { nx: dx / d, ny: dy / d, pen: b.r + SR() - d } : null; })() : circBox(sx, sy, SR(), b);
        if (!c) return;
        const nx = b.r ? c.nx : -c.nx, ny = b.r ? c.ny : -c.ny; // from the shield to the body
        b.x += nx * c.pen; b.y += ny * c.pen;
        const rel = (b.vx - svx) * nx + (b.vy - svy) * ny;
        if (rel < 0) { b.vx -= 1.4 * rel * nx; b.vy -= 1.4 * rel * ny; if (b.kind !== 'ball' && b.kind !== 'star') b.va += clamp(((sx - b.x) * ny - (sy - b.y) * nx) * rel * 0.0006, -4, 4); }
        if (!b.loose) { b.loose = true; if (b.kind !== 'star') ctx.tone(260 + fx() * 80, 0.04, 'triangle', 0.035); }
      }
      function pair(A, B) {
        if (!A.loose && !B.loose) return;
        if (A.kind === 'star' || B.kind === 'star') { if (A.kind !== B.kind) return; }
        const c = collide(A, B);
        if (!c) return;
        const ia = A.loose ? 1 / A.m : 0, ib = B.loose ? 1 / B.m : 0, sum = ia + ib;
        A.x -= c.nx * c.pen * ia / sum; A.y -= c.ny * c.pen * ia / sum;
        B.x += c.nx * c.pen * ib / sum; B.y += c.ny * c.pen * ib / sum;
        const rel = (B.vx - A.vx) * c.nx + (B.vy - A.vy) * c.ny;
        if (rel < 0) {
          const j = -1.3 * rel / sum;
          A.vx -= j * ia * c.nx; A.vy -= j * ia * c.ny; B.vx += j * ib * c.nx; B.vy += j * ib * c.ny;
          // a hard knock sets a resting thing loose
          if (rel < -60) { A.loose = true; B.loose = true; }
        }
      }
      function step(dt, sdx, sdy) {
        const sx0 = shield.x, sy0 = shield.y;
        shield.x += sdx; shield.y += sdy;
        // the shield never sits in the balloon
        const dx = shield.x - bx, dy = shield.y - BY, d = Math.hypot(dx, dy), min = SR() + BR + 2;
        if (d < min) { const k = d > 1e-6 ? min / d : 1; shield.x = bx + (d > 1e-6 ? dx * k : 0); shield.y = BY + (d > 1e-6 ? dy * k : -min); }
        const svx = (shield.x - sx0) / dt, svy = (shield.y - sy0) / dt, grav = ctx.tune('grav'), rise = riseSpeed();
        const wind = windy ? Math.sin(t * 0.35) * 90 : 0;
        for (const b of bodies) {
          if (b.loose) {
            if (b.kind !== 'star') b.vy += grav * dt;
            b.vx += wind * dt;
            const damp = Math.exp(-(b.kind === 'star' ? 1.6 : 0.4) * dt);
            b.vx *= damp; b.vy *= damp; b.va *= Math.exp(-0.8 * dt);
            const v = Math.hypot(b.vx, b.vy);
            if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; }
          }
          b.x += b.vx * dt; b.y += (b.vy + rise) * dt; b.a += b.va * dt;
          hitShield(b, shield.x, shield.y, svx, svy);
        }
        for (let i = 0; i < bodies.length; i++) {
          const A = bodies[i], ra = reach(A);
          for (let j = i + 1; j < bodies.length; j++) {
            const B = bodies[j];
            if (Math.abs(A.x - B.x) > ra + reach(B) || Math.abs(A.y - B.y) > ra + reach(B)) continue;
            pair(A, B);
          }
        }
        // the balloon: a star is caught, anything else pops it
        for (let i = bodies.length - 1; i >= 0; i--) {
          const b = bodies[i];
          if (Math.abs(b.x - bx) > reach(b) + BR || Math.abs(b.y - BY) > reach(b) + BR + 6) continue;
          const hit = b.r ? Math.hypot(b.x - bx, b.y - BY) < b.r + BR - 3 : !!circBox(bx, BY - 2, BR - 3, b);
          if (!hit) continue;
          if (b.kind === 'star') {
            bodies.splice(i, 1); stars++;
            bar.set('st', stars); bar.set('s', score());
            pop = { text: '+' + STAR, t: 1 };
            ctx.tone(988, 0.1, 'triangle', 0.07); ctx.vibrate(10);
            if (!calm) for (let k = 0; k < 10; k++) sparks.push({ x: b.x, y: b.y, vx: Math.cos(k / 10 * Math.PI * 2) * 90, vy: Math.sin(k / 10 * Math.PI * 2) * 90, life: 0.5, col: '#F2C641' });
          } else return burst();
        }
      }

      ctx.loop((dt) => {
        if (paused) { draw(); return; }
        t += dt;
        if (keys.pressed('go')) go();
        bx = W / 2 + (calm ? 0 : Math.sin(t * 0.7) * 10);
        if (state === 'play') {
          const sp = 430 * ctx.tune('sens');
          const kx = (keys.held('right') ? 1 : 0) - (keys.held('left') ? 1 : 0), ky = (keys.held('down') ? 1 : 0) - (keys.held('up') ? 1 : 0);
          if (kx || ky) {
            shield.tx = clamp(shield.tx + kx * sp * dt, SR(), W - SR()); shield.ty = clamp(shield.ty + ky * sp * dt, SR() + 30, H - SR());
            if (drag) drag = null;
          }
          const sdx = shield.tx - shield.x, sdy = shield.ty - shield.y;
          let fast = Math.hypot(sdx, sdy);
          for (const b of bodies) fast = Math.max(fast, Math.hypot(b.vx, b.vy + riseSpeed()) * dt);
          const n = Math.min(16, Math.max(1, Math.ceil(fast / 6)));
          for (let k = 0; k < n && state === 'play'; k++) step(dt / n, sdx / n, sdy / n);
          shield.tx = shield.x; shield.ty = shield.y; // the balloon may have pushed the shield back
          dist += riseSpeed() * dt;
          if (dist >= nextSpawn) nextSpawn += spawn(-40) + (lvl ? 260 : ctx.tune('space')) * (1 - 0.25 * Math.min(1, height() / 400));
          for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; if (b.y > H + 90 || b.x < -140 || b.x > W + 140) bodies.splice(i, 1); }
          bar.set('s', score());
          if (lvl) bar.set('g', Math.min(height(), target) + '/' + target + ' m'); else if (score() > best && best) bar.set('b', score());
          if (lvl && height() >= target) win();
        } else if (state === 'dead' || state === 'won') {
          for (const b of bodies) { if (b.loose && b.kind !== 'star') b.vy += ctx.tune('grav') * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; }
          if (popped) popped.t += dt;
        }
        for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
        sparks = sparks.filter((s) => s.life > 0);
        if (pop) { pop.t -= dt * 1.2; if (pop.t <= 0) pop = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      const outlined = (text, x, y, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = '#231F2A'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
      function starPath(cx, cy, r, rot) {
        g.beginPath();
        for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); }
        g.closePath();
      }
      function drawBody(b) {
        g.lineWidth = 2; g.strokeStyle = '#231F2A';
        if (b.kind === 'ball') {
          g.fillStyle = b.col; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(b.x, b.y, b.r * 0.62, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
          return;
        }
        if (b.kind === 'star') {
          const s = calm ? 0 : Math.sin(t * 3 + b.x) * 0.15;
          g.fillStyle = 'rgba(242,198,65,.25)'; g.beginPath(); g.arc(b.x, b.y, b.r + 6, 0, 7); g.fill();
          starPath(b.x, b.y, b.r + 2, s); g.fillStyle = '#F2C641'; g.fill(); g.stroke();
          return;
        }
        g.save(); g.translate(b.x, b.y); g.rotate(b.a);
        if (b.kind === 'bar') {
          g.fillStyle = '#9AA0B8'; g.beginPath(); g.roundRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2, b.hh); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-b.hw + 6, -b.hh + 2, b.hw * 2 - 12, 2);
          g.fillStyle = '#231F2A'; for (const x of [-b.hw + 7, 0, b.hw - 7]) { g.beginPath(); g.arc(x, 0, 2, 0, 7); g.fill(); }
        } else {
          g.fillStyle = '#D9A15E'; g.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
          g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(-b.hw, b.hh - 4, b.hw * 2, 4);
          g.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
          if (b.hh > 10) { g.strokeStyle = 'rgba(35,31,42,.55)'; g.lineWidth = 1.6; g.strokeRect(-b.hw + 4, -b.hh + 4, b.hw * 2 - 8, b.hh * 2 - 8); g.beginPath(); g.moveTo(-b.hw + 4, -b.hh + 4); g.lineTo(b.hw - 4, b.hh - 4); g.stroke(); }
          else { g.strokeStyle = 'rgba(35,31,42,.4)'; g.lineWidth = 1.4; for (let x = -b.hw + 24; x < b.hw - 10; x += 24) { g.beginPath(); g.moveTo(x, -b.hh + 2); g.lineTo(x, b.hh - 2); g.stroke(); } }
        }
        g.restore();
      }
      function drawBalloon() {
        if (popped) {
          // a few shreds
          g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.fillStyle = '#E8604C';
          const k = Math.min(1, popped.t * 3);
          for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3, r = 10 + k * 26; g.beginPath(); g.ellipse(popped.x + Math.cos(a) * r, popped.y + Math.sin(a) * r + popped.t * 60, 6, 3, a, 0, 7); g.fill(); g.stroke(); }
          return;
        }
        // the string, waving a little
        g.strokeStyle = '#231F2A'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx, BY + BR + 6);
        for (let k = 1; k <= 6; k++) g.lineTo(bx + Math.sin(t * 3 + k) * (calm ? 0 : 3), BY + BR + 6 + k * 10);
        g.stroke();
        g.fillStyle = '#B5302A'; g.beginPath(); g.ellipse(bx + 2, BY + 2, BR, BR + 5, 0, 0, 7); g.fill();
        g.fillStyle = '#E8604C'; g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.beginPath(); g.ellipse(bx, BY, BR, BR + 5, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#E8604C'; g.beginPath(); g.moveTo(bx - 4, BY + BR + 7); g.lineTo(bx + 4, BY + BR + 7); g.lineTo(bx, BY + BR + 3); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.ellipse(bx - 7, BY - 8, 6, 10, 0.4, Math.PI * 1.05, Math.PI * 1.55); g.stroke(); g.lineCap = 'butt';
      }
      function drawShield() {
        const r = SR();
        g.fillStyle = 'rgba(159,216,242,.35)'; g.beginPath(); g.arc(shield.x, shield.y, r + 6, 0, 7); g.fill();
        g.fillStyle = '#FBF6EA'; g.strokeStyle = '#231F2A'; g.lineWidth = 2.5; g.beginPath(); g.arc(shield.x, shield.y, r, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = '#7FCFC4'; g.lineWidth = 3; g.beginPath(); g.arc(shield.x, shield.y, r * 0.55, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.arc(shield.x, shield.y, r * 0.8, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
      }
      function draw() {
        const k = Math.min(1, height() / 600);
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, `hsl(${205 + k * 35}, ${62 - k * 22}%, ${72 - k * 58}%)`); grad.addColorStop(1, `hsl(${198 + k * 30}, ${60 - k * 20}%, ${88 - k * 56}%)`);
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        if (k > 0.3) { g.fillStyle = `rgba(255,255,255,${(k - 0.3) * 1.2})`; for (const s of starsBg) { g.beginPath(); g.arc(s.x, (s.y + dist * 0.05) % H, s.r, 0, 7); g.fill(); } }
        g.fillStyle = `rgba(255,255,255,${0.75 - k * 0.6})`;
        for (const c of clouds) {
          const y = ((c.y + dist * 0.4) % (H + 160)) - 80;
          g.beginPath(); g.ellipse(c.x, y, 40 * c.s, 14 * c.s, 0, 0, 7); g.moveTo(c.x + 48 * c.s, y - 9 * c.s); g.ellipse(c.x + 24 * c.s, y - 9 * c.s, 24 * c.s, 14 * c.s, 0, 0, 7); g.moveTo(c.x, y + 2); g.ellipse(c.x - 22 * c.s, y + 2, 22 * c.s, 10 * c.s, 0, 0, 7); g.fill();
        }
        // the ground at the start
        const gy = BY + 70 + dist;
        if (gy < H + 10) { g.fillStyle = '#6EAD4F'; g.fillRect(0, gy, W, H - gy + 10); g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke(); }
        // the finish ribbon of a level
        if (lvl) {
          const fy = BY - (target * PX_M - dist);
          if (fy > -20 && fy < H + 20) {
            for (let x = 0; x < W; x += 16) { g.fillStyle = (x / 16) % 2 ? '#231F2A' : '#FBF6EA'; g.fillRect(x, fy - 5, 16, 10); }
            g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(0, fy - 5, W, 10);
          }
        }
        for (const b of bodies) drawBody(b);
        drawBalloon();
        if (state !== 'dead') drawShield();
        for (const s of sparks) { g.fillStyle = s.col; g.globalAlpha = Math.max(0, s.life / 0.6); g.beginPath(); g.arc(s.x, s.y, 3, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        if (state !== 'ready') {
          outlined(String(score()), W / 2, 56, 40, '#FBF6EA');
          outlined(height() + ' m', W / 2, 80, 15, '#E6F3F5');
        }
        if (pop) outlined(pop.text, bx, BY - 50 - (calm ? 0 : (1 - pop.t) * 20), 22, '#F2C641');
      }
      draw();
    },
  });
})(window.App);
