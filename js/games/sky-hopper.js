/* Sky Hopper: tap to keep your little copter in the air and fly through the gaps. */
(function () {
  const T = App.T;
  const css = `
  .sh-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--sh-sh); --sh-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .sh-wrap { --sh-sh: rgba(0, 0, 0, .6); }
  .sh-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .sh-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .2); backdrop-filter: none; }
  .sh-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .sh-wrap .overlay p { color: #5b5560; }
  .sh-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, GROUND = 64, R = 13, PX = 100, PW = 58, SPACING = 205;
  const GRAV = 1500, FLAP = -440;
  /* Sandbox values (docs/game-contract.md). Only a running round reads them; the editor and its check keep the constants
     above. At the fastest wind a frame moves 235 × 1.15 × 2 × 0.05 = 27 px, less than a post is wide (PW), and the
     widest gap still leaves 70 px of post above and below it. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 800, max: 2600, step: 50, def: GRAV, fmt: pct(GRAV) },
    { key: 'flap', name: T('Boost', 'Duwtje omhoog'), desc: T('How hard a tap pushes the copter up.', 'Hoe hard een tik de copter omhoog duwt.'), min: 300, max: 600, step: 10, def: -FLAP, fmt: pct(-FLAP) },
    { key: 'wind', name: T('Wind speed', 'Windsnelheid'), desc: T('How fast the posts come at you.', 'Hoe snel de palen op je af komen.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'gap', name: T('First gaps', 'Eerste openingen'), desc: T('How high the gaps are at the start.', 'Hoe hoog de openingen aan het begin zijn.'), min: 110, max: 260, step: 2, def: 168, fmt: pct(168) },
    { key: 'gapMin', name: T('Narrowest gap', 'Smalste opening'), desc: T('The gaps never get narrower than this.', 'Smaller dan dit worden de openingen nooit.'), min: 100, max: 240, step: 2, def: 124, fmt: pct(124) },
    { key: 'spacing', name: T('Distance between posts', 'Afstand tussen palen'), min: 130, max: 400, step: 5, def: SPACING, fmt: pct(SPACING) },
  ];

  /* ---------- drawing (the game and the editor) ---------- */
  const cloudPath = (g, x, y, rx, ry) => { g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
  function starPath(g, cx, cy, r, rot) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); }
    g.closePath();
  }
  function drawPost(g, x, y0, hgt, capAtBottom) {
    g.fillStyle = '#A8743F'; g.fillRect(x + 4, y0, PW - 8, hgt);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 10, y0, 6, hgt);
    g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(x + 4, y0, PW - 8, hgt);
    const cy = capAtBottom ? y0 + hgt - 20 : y0;
    g.fillStyle = '#D9A86C'; g.fillRect(x, cy, PW, 20);
    g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x, cy + 14, PW, 6);
    g.strokeRect(x + 1, cy + 1, PW - 2, 18);
  }
  /** A pair of posts with the gap between them (top: where the gap starts). */
  const drawGate = (g, x, top, gap) => { drawPost(g, x, -4, top + 4, true); drawPost(g, x, top + gap, H - GROUND - top - gap, false); };
  function drawStar(g, x, y, t) { starPath(g, x, y, 12, Math.sin(t * 2) * 0.2); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.stroke(); }
  /** The finish: a chequered banner across the whole sky at x. */
  function drawFinish(g, x) {
    const s = 14;
    for (let y = 0; y < H - GROUND; y += s) for (let k = 0; k < 2; k++) { g.fillStyle = (y / s + k) % 2 ? '#231F2A' : '#FBF6EA'; g.fillRect(x + k * s, y, s, Math.min(s, H - GROUND - y)); }
    g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(x, 0, 2 * s, H - GROUND);
  }
  function drawGround(g, dist, w = W) {
    g.fillStyle = '#6EAD4F'; g.fillRect(0, H - GROUND, w, GROUND);
    g.fillStyle = '#5C9A40';
    const off = ((dist % 28) + 28) % 28;
    for (let x = -off; x < w; x += 28) g.fillRect(x, H - GROUND + 8, 14, 6);
    g.fillStyle = '#C99A5E'; g.fillRect(0, H - GROUND + 22, w, GROUND - 22);
    g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, H - GROUND); g.lineTo(w, H - GROUND); g.moveTo(0, H - GROUND + 22); g.lineTo(w, H - GROUND + 22); g.stroke();
  }
  function drawSkyBack(g, w = W) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#8FCBEA'); grad.addColorStop(1, '#DDF0F5');
    g.fillStyle = grad; g.fillRect(0, 0, w, H);
    g.fillStyle = '#F8DC72'; g.beginPath(); g.arc(w - 70, 80, 30, 0, 7); g.fill();
  }
  function drawCopter(g, y, tilt, prop) {
    g.save();
    g.translate(PX, y);
    g.rotate(tilt);
    g.lineWidth = 2; g.strokeStyle = '#231F2A';
    g.fillStyle = '#D6453D'; g.beginPath(); g.moveTo(-R + 2, -2); g.lineTo(-R - 12, -8); g.lineTo(-R - 10, 4); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F2C641'; g.beginPath(); g.ellipse(0, 0, R + 3, R, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#BFE3F2'; g.beginPath(); g.ellipse(5, -3, 6, 5, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-9, -7, 6, 2.5);
    g.beginPath(); g.moveTo(0, -R); g.lineTo(0, -R - 6); g.stroke();
    const span = Math.abs(Math.cos(prop)) * 18 + 2;
    g.fillStyle = '#231F2A'; g.fillRect(-span, -R - 9, span * 2, 3.5);
    g.restore();
  }

  /* ---------- Make: a course of your own (js/core/creator.js) ----------
     data: { v: 1, wind: 0-3 (speed), gates: [[x, top, gap, star], ...] }: x is the distance from the start (the copter flies at
     x = 100 and the first gate may come at 280), top where the gap starts, gap its height, star 0/1. After the last gate comes the finish.
     The check: every gate within range, wide enough, not too close together, every gap reachable from the one before, and the
     maker flew to the finish in Test. */
  const WINDS = [130, 160, 190, 220], START_Y = 190, FINISH = 80, MAX_GATES = 80, MIN_GAP = 100, MAX_GAP = 320, MIN_DX = PW + 50, MAX_DX = 900;
  const GATE_LO = 40, GATE_HI = H - GROUND - 40; // the gap stays between these heights
  /** How far up or down the copter can get per pixel flown (it climbs about 200 px a second). */
  const climb = (wind) => 200 / WINDS[wind];
  const isNum = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  /** What is wrong with gate i (its neighbours are assumed fine), or null. */
  function gateProblem(d, i) {
    const [x, top, gap, star] = d.gates[i], n = i + 1, before = d.gates[i - 1];
    if (star !== 0 && star !== 1) return T(`Gate ${n} is damaged.`, `Poort ${n} is beschadigd.`);
    if (!isNum(gap, MIN_GAP, MAX_GAP)) return T(`The gap of gate ${n} must be ${MIN_GAP} to ${MAX_GAP} high.`, `De opening van poort ${n} moet ${MIN_GAP} tot ${MAX_GAP} hoog zijn.`);
    if (!isNum(top, GATE_LO, GATE_HI - gap)) return T(`Gate ${n} sticks out of the sky.`, `Poort ${n} steekt buiten de lucht.`);
    if (!before && !isNum(x, 280, 280 + MAX_DX)) return T('The first gate must come 280 to 1180 from the start.', 'De eerste poort moet 280 tot 1180 van de start staan.');
    if (before && !isNum(x - before[0], MIN_DX, MAX_DX)) return T(`Gate ${n} is too close to or too far from the one before.`, `Poort ${n} staat te dicht bij of te ver van de vorige.`);
    // the middle of the gap must be reachable from the middle of the one before (or the start)
    const fx = before ? before[0] + PW : PX, fy = before ? before[1] + before[2] / 2 : START_Y;
    if (Math.abs(top + gap / 2 - fy) > (x - fx) * climb(d.wind) + gap / 2 - 30) return T(`Gate ${n} is too high or too low to reach from the one before.`, `Poort ${n} is te hoog of te laag om vanaf de vorige te halen.`);
    return null;
  }
  function validateCourse(d) {
    if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.gates) || !d.gates.every((q) => Array.isArray(q) && q.length === 4 && q.every((v) => isNum(v, -1e6, 1e6)))) return [T('This course is damaged.', 'Deze baan is beschadigd.')];
    const e = [];
    if (![0, 1, 2, 3].includes(d.wind)) e.push(T('Choose a wind speed.', 'Kies een windkracht.'));
    if (!d.gates.length) e.push(T('Place at least one gate.', 'Zet minstens één poort neer.'));
    if (d.gates.length > MAX_GATES) e.push(T(`At most ${MAX_GATES} gates.`, `Maximaal ${MAX_GATES} poorten.`));
    if (e.length) return e;
    d.gates.forEach((q, i) => { const msg = gateProblem(d, i); if (msg) e.push(msg); });
    return e.slice(0, 3);
  }
  const blankCourse = () => ({ v: 1, wind: 1, gates: [[480, 150, 170, 0], [685, 200, 170, 1], [890, 120, 170, 0], [1095, 230, 160, 0], [1300, 170, 160, 1], [1505, 260, 160, 0]] });
  /** A random course, like the endless game makes them. */
  function randomCourse(n, wind, rng) {
    const out = [];
    let x = 480, prev = (H - GROUND) / 2 - 80;
    for (let i = 0; i < n; i++) {
      const gap = Math.round(Math.max(124, 168 - i * 1.4) / 2) * 2;
      const lo = Math.max(70, prev - 150), hi = Math.min(H - GROUND - 70 - gap, prev + 150);
      const top = Math.round(lo + rng() * (hi - lo));
      out.push([x, top, gap, rng() < 0.35 ? 1 : 0]);
      prev = top; x += SPACING;
    }
    return { v: 1, wind, gates: out };
  }
  /** Where the finish line starts, and how long the course is. */
  const finishOf = (d) => (d.gates.length ? d.gates[d.gates.length - 1][0] + PW + FINISH : 400);
  const lengthOf = (d) => finishOf(d) + 120;
  function thumbCourse(d) {
    const len = lengthOf(d) + 40, sx = 48 / len, sy = 48 / H, f = (v) => v.toFixed(2);
    let out = `<rect width="48" height="48" fill="#A9D8EE"/><rect y="${f((H - GROUND) * sy)}" width="48" height="${f(GROUND * sy)}" fill="#6EAD4F"/>`;
    for (const [x, top, gap] of d.gates) {
      const w = Math.max(0.8, PW * sx);
      out += `<rect x="${f(x * sx)}" y="0" width="${f(w)}" height="${f(top * sy)}" fill="#A8743F"/><rect x="${f(x * sx)}" y="${f((top + gap) * sy)}" width="${f(w)}" height="${f((H - GROUND - top - gap) * sy)}" fill="#A8743F"/>`;
    }
    out += `<rect x="${f(finishOf(d) * sx)}" y="0" width="1.5" height="${f((H - GROUND) * sy)}" fill="#231F2A"/><circle cx="${f(PX * sx + 1)}" cy="${f(START_Y * sy)}" r="2" fill="#F2C641" stroke="#231F2A" stroke-width=".5"/>`;
    return out;
  }
  /** The editor: the course side-on; scroll sideways, drag a gate to move it, its edges to size the gap. */
  function courseEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    const EW = 520; // the editor shows a wider stretch of sky than the game
    let sel = d.gates.length ? 0 : -1, drag = null, dirty = true, camX = 40, errAt = new Set();
    const clampCam = () => { camX = Math.max(-40, Math.min(Math.max(0, lengthOf(d) - EW + 40), camX)); };
    const snapV = (v) => Math.round(v / 5) * 5;
    const changed = () => { ed.change(); showSel(); dirty = true; };
    const selName = h('p', { class: 'sh-ed-selname', 'aria-live': 'polite' });
    const bStar = ed.btn(T('Star', 'Ster'), () => { if (sel < 0) return; d.gates[sel][3] = d.gates[sel][3] ? 0 : 1; changed(); }, '', 'star');
    const bDel = ed.btn(T('Delete', 'Weg'), () => { if (sel < 0) return; d.gates.splice(sel, 1); sel = Math.min(sel, d.gates.length - 1); changed(); }, 'ghost', 'x');
    const bAdd = ed.btn(T('Gate', 'Poort'), () => addGate(), '', 'plus');
    // the course and its strip in the main column, the tools in cards beside it (below it on a phone)
    const mainCol = h('div', { class: 'sh-mk-main' });
    const main = ed.canvas(EW, H, mainCol);
    main.wrap.classList.add('sh-wrap', 'sh-ed');
    const strip = ed.canvas(EW, 56, mainCol);
    strip.wrap.classList.add('sh-ed-strip');
    const gateTools = ed.tools(bAdd, bStar, bDel);
    gateTools.classList.add('sh-ed-gates');
    root.append(h('div', { class: 'sh-mk' },
      mainCol,
      h('div', { class: 'sh-mk-side' },
        ed.panel(T('Gates', 'Poorten'),
          selName,
          gateTools,
          ed.hint(T('Drag a gate to move it, drag the edge of a gap to make it wider or narrower, and drag the sky to scroll. The strip below shows the whole course.', 'Sleep een poort om hem te verplaatsen, sleep de rand van een opening om hem breder of smaller te maken, en sleep de lucht om te scrollen. De strook eronder toont de hele baan.'))),
        ed.panel(T('Wind', 'Wind'),
          ed.seg([[0, T('Calm', 'Kalm')], [1, T('Breeze', 'Bries')], [2, T('Strong', 'Stevig')], [3, T('Storm', 'Storm')]], d.wind, (v) => { d.wind = v; changed(); })),
        ed.panel(T('Start from a random course', 'Begin met een willekeurige baan'),
          ed.tools(
            ed.btn(T('Random', 'Willekeurig'), () => replace(() => { let a = (Date.now() % 2147483647) || 1; return randomCourse(15, d.wind, () => ((a = (a * 48271) % 2147483647) / 2147483647)); }), '', 'bolt'),
            ed.btn(T('Empty', 'Leeg'), () => replace(() => ({ v: 1, wind: d.wind, gates: [] })), 'ghost', 'erase'))))));
    function replace(make) {
      App.modal((close) => [h('h2', null, T('Replace your course?', 'Je baan vervangen?')), h('p', { class: 'sub' }, T('This replaces all the gates you placed.', 'Dit vervangt alle poorten die je neerzette.')),
        h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
          h('button', { class: 'btn primary', onclick: () => { close(); ed.reset(make()); } }, T('Replace', 'Vervangen')))]);
    }
    function addGate() {
      if (d.gates.length >= MAX_GATES) { ed.toast(T('That is the maximum of ' + MAX_GATES + ' gates.', 'Dat is het maximum van ' + MAX_GATES + ' poorten.')); return; }
      const i = sel >= 0 ? sel : d.gates.length - 1, q = d.gates[i];
      const next = d.gates[i + 1];
      let x = q ? q[0] + SPACING : 480;
      if (next && next[0] - q[0] < 2 * MIN_DX) { x = next[0] + SPACING; for (let j = i + 1; j < d.gates.length; j++) d.gates[j][0] += SPACING; }
      else if (next) x = Math.round((q[0] + next[0]) / 2);
      const gap = q ? q[2] : 170, top = q ? q[1] : 150;
      d.gates.splice(i + 1, 0, [x, top, gap, 0]);
      sel = i + 1;
      camX = x - EW / 2; clampCam();
      changed();
    }
    function showSel() {
      const q = d.gates[sel];
      selName.textContent = q ? T(`Gate ${sel + 1} of ${d.gates.length} · gap ${q[2]}`, `Poort ${sel + 1} van ${d.gates.length} · opening ${q[2]}`) : T('Tap a gate to change it', 'Tik op een poort om hem te veranderen');
      selName.classList.toggle('none', !q);
      bStar.hidden = bDel.hidden = !q;
      bStar.classList.toggle('on', !!(q && q[3]));
      bStar.setAttribute('aria-pressed', String(!!(q && q[3])));
      // mark the gates the rules complain about
      errAt = new Set(d.gates.map((g, i) => (gateProblem(d, i) ? i : -1)).filter((i) => i >= 0));
    }
    const at = (e) => { const p = main.pt(e); return { x: p.x + camX, y: p.y, sx: p.x }; };
    function pick(p) {
      for (let i = d.gates.length - 1; i >= 0; i--) {
        const [x, top, gap] = d.gates[i];
        if (p.x < x - 8 || p.x > x + PW + 8) continue;
        if (Math.abs(p.y - top) < 16) return { t: 'top', i };
        if (Math.abs(p.y - top - gap) < 16) return { t: 'bot', i };
        return { t: 'move', i };
      }
      return null;
    }
    ed.on(main.cv, 'pointerdown', (e) => {
      e.preventDefault();
      try { main.cv.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ }
      const p = at(e), hit = pick(p);
      drag = { hit, x0: p.sx, y0: p.y, cam0: camX, moved: false };
      if (hit) { sel = hit.i; const q = d.gates[hit.i]; drag.ox = p.x - q[0]; drag.oy = p.y - q[1]; }
      showSel(); dirty = true;
    });
    ed.on(main.cv, 'pointermove', (e) => {
      if (!drag) return;
      const p = at(e);
      if (!drag.moved && Math.hypot(p.sx - drag.x0, p.y - drag.y0) < 4) return;
      drag.moved = true;
      const hit = drag.hit;
      if (!hit) { camX = drag.cam0 - (p.sx - drag.x0); clampCam(); dirty = true; return; }
      const q = d.gates[hit.i], prev = d.gates[hit.i - 1], next = d.gates[hit.i + 1];
      if (hit.t === 'move') {
        const lo = prev ? prev[0] + MIN_DX : 280, hi = next ? next[0] - MIN_DX : Infinity;
        q[0] = Math.max(lo, Math.min(hi, snapV(p.x - drag.ox)));
        q[1] = Math.max(GATE_LO, Math.min(GATE_HI - q[2], snapV(p.y - drag.oy)));
      } else if (hit.t === 'top') {
        const bottom = q[1] + q[2], top = Math.max(GATE_LO, Math.min(bottom - MIN_GAP, snapV(p.y)));
        q[1] = Math.max(top, bottom - MAX_GAP); q[2] = bottom - q[1];
      } else { q[2] = Math.max(MIN_GAP, Math.min(MAX_GAP, GATE_HI - q[1], snapV(p.y - q[1]))); }
      showSel(); dirty = true;
    });
    const up = () => { if (!drag) return; const { hit, moved } = drag; drag = null; if (hit && moved) changed(); else if (!hit && !moved) { sel = -1; showSel(); } dirty = true; };
    ed.on(main.cv, 'pointerup', up);
    ed.on(main.cv, 'pointercancel', up);
    ed.on(main.cv, 'wheel', (e) => { e.preventDefault(); camX += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY); clampCam(); dirty = true; }, { passive: false });
    ed.keys((e) => {
      if (sel < 0 || !d.gates[sel]) return;
      const q = d.gates[sel], k = e.shiftKey ? 25 : 5;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); q[1] = Math.max(GATE_LO, Math.min(GATE_HI - q[2], q[1] + (e.key === 'ArrowUp' ? -k : k))); changed(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); sel = Math.max(0, Math.min(d.gates.length - 1, sel + (e.key === 'ArrowLeft' ? -1 : 1))); camX = d.gates[sel][0] - EW / 2; clampCam(); showSel(); dirty = true; }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); bDel.click(); }
    });
    // the strip: the whole course; tap or drag to scroll there
    let stripDown = false;
    const stripScale = () => EW / (lengthOf(d) + 40);
    const stripGo = (e) => { camX = strip.pt(e).x / stripScale() - EW / 2; clampCam(); dirty = true; };
    ed.on(strip.cv, 'pointerdown', (e) => { e.preventDefault(); stripDown = true; try { strip.cv.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } stripGo(e); });
    ed.on(strip.cv, 'pointermove', (e) => { if (stripDown) stripGo(e); });
    ed.on(strip.cv, 'pointerup', () => (stripDown = false));
    ed.on(strip.cv, 'pointercancel', () => (stripDown = false));

    ed.loop(() => { if (dirty) { dirty = false; draw(); } });
    function draw() {
      const g = main.g;
      drawSkyBack(g, EW);
      d.gates.forEach(([x, top, gap, star], i) => {
        const sx = x - camX;
        if (sx < -PW - 20 || sx > EW + 20) return;
        drawGate(g, sx, top, gap);
        if (star) drawStar(g, sx + PW / 2, top + gap / 2, 0);
        if (errAt.has(i)) { g.fillStyle = 'rgba(214,69,61,.3)'; g.fillRect(sx - 4, top, PW + 8, gap); }
        g.fillStyle = 'rgba(35,31,42,.55)'; g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), sx + PW / 2, H - GROUND + 40);
        if (i === sel) {
          g.save(); g.strokeStyle = '#FBF6EA'; g.lineWidth = 2.5; g.setLineDash([6, 4]); g.strokeRect(sx - 5, -2, PW + 10, H - GROUND + 4); g.restore();
          for (const y of [top, top + gap]) { g.fillStyle = '#FBF6EA'; g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.beginPath(); g.roundRect(sx + PW / 2 - 16, y - 6, 32, 12, 6); g.fill(); g.stroke(); g.beginPath(); g.moveTo(sx + PW / 2 - 7, y); g.lineTo(sx + PW / 2 + 7, y); g.stroke(); }
        }
      });
      const fx = finishOf(d) - camX;
      if (d.gates.length && fx > -40 && fx < EW + 10) drawFinish(g, fx);
      drawGround(g, camX, EW);
      if (PX - camX > -30) { g.save(); g.translate(-camX, 0); drawCopter(g, START_Y, 0, 0.6); g.restore(); }
      drawStrip();
    }
    function drawStrip() {
      const g = strip.g, s = stripScale(), hs = 56 / H;
      g.fillStyle = '#A9D8EE'; g.fillRect(0, 0, EW, 56);
      g.fillStyle = '#6EAD4F'; g.fillRect(0, (H - GROUND) * hs, EW, GROUND * hs);
      d.gates.forEach(([x, top, gap], i) => {
        g.fillStyle = errAt.has(i) ? '#D6453D' : i === sel ? '#231F2A' : '#A8743F';
        const w = Math.max(2, PW * s);
        g.fillRect(x * s, 0, w, top * hs); g.fillRect(x * s, (top + gap) * hs, w, (H - GROUND - top - gap) * hs);
      });
      g.fillStyle = '#F2C641'; g.beginPath(); g.arc(PX * s, START_Y * hs, 3, 0, 7); g.fill();
      g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(camX * s + 1, 1, EW * s - 2, 54);
    }
    showSel();
  }
  const CREATE = {
    check: 'beaten',
    blank: blankCourse,
    editor: courseEditor,
    validate: validateCourse,
    summary: (d) => T(`${d.gates.length} gates · ${d.gates.filter((q) => q[3]).length} stars`, `${d.gates.length} poorten · ${d.gates.filter((q) => q[3]).length} sterren`),
    thumb: thumbCourse,
    css: `
    .sh-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .sh-mk-main { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; max-width: 470px; }
    .sh-wrap.sh-ed { max-width: min(100%, calc((100vh - 260px) * 520 / 560 + 20px)); cursor: grab; touch-action: none; }
    .sh-ed-strip { max-width: min(100%, calc((100vh - 260px) * 520 / 560 + 20px)); min-width: min(100%, 260px); border: 2px solid var(--ill-ink); border-radius: 10px; touch-action: none; cursor: pointer; }
    .sh-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .sh-ed-selname { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .sh-ed-selname.none { font-weight: 700; color: var(--muted); }
    .mk-tools.sh-ed-gates { grid-template-columns: repeat(auto-fit, minmax(76px, 1fr)); }
    .sh-ed-gates .btn.on { background: var(--hi); color: var(--hi-ink); }
    @container mk-stage (min-width: 740px) {
      .sh-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  /* ---------- levels: 40 fixed courses in four worlds ----------
     Each level is a course with a finish line after the last gate. The posts come from ctx.rng (fixed per level); the
     rest is in the options: gates, gap height, wind speed, distance between posts, a star on every `star`-th gate,
     stars needed (`need`), how far the posts sway up and down (`move`) and how hard the gusts push (`gust`). */
  const SH_WORLDS = [[T('First Flight', 'Eerste vlucht'), 1], [T('Star Trail', 'Sterrenpad'), 11], [T('Swaying Posts', 'Wiebelpalen'), 21], [T('Storm Front', 'Stormfront'), 31]];
  function skyOptions(n) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    const o = { gates: 8, gap: 190, wind: 140, spacing: 225, star: 3, need: 0, move: 0, gust: 0 };
    if (w === 0) { o.gates = 6 + Math.round(i * 1.4); o.gap = 196 - i * 4; o.wind = 132 + i * 3; o.spacing = 230 - i * 2; }
    else if (w === 1) { o.gates = 10 + i; o.gap = 176 - i * 3; o.wind = 145 + i * 3; o.spacing = 215; o.star = i < 5 ? 2 : 1; }
    else if (w === 2) { o.gates = 10 + i; o.gap = 180 - Math.round(i * 2.5); o.wind = 145 + i * 3; o.spacing = 220; o.move = 14 + i * 4; o.star = 3; }
    else { o.gates = 12 + i; o.gap = 168 - i * 3; o.wind = 160 + i * 4; o.spacing = 215 - i * 3; o.gust = 160 + i * 20; o.move = i >= 4 ? 15 + (i - 4) * 5 : 0; o.star = 2; }
    const max = Math.floor(o.gates / o.star);
    if (w === 1) o.need = Math.ceil(max * (0.4 + i * 0.05));
    else if (w === 2) o.need = i < 5 ? 0 : Math.ceil(max * 0.3);
    else if (w === 3) o.need = Math.ceil(max * (0.25 + i * 0.03));
    return o;
  }
  const starsMaxOf = (o) => Math.floor(o.gates / o.star);
  /* Endless level k (after 40): longer courses (towards 36 gates), narrower gaps (towards 132), more wind (towards 225)
     and posts closer together (towards 188), with stars, swaying posts, gusts or all of it in turn. The posts stay within
     reach (see mount) and the gaps fit with the sway at every k. */
  function skyEndless(k) {
    const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 40)), kind = G.cycle(k, ['stars', 'sway', 'storm', 'mix']);
    const o = { gates: up(20, 36), gap: up(150, 132), wind: up(180, 225), spacing: up(205, 188), star: 2, need: 0, move: 0, gust: 0 };
    if (kind === 'stars') { o.star = 1; o.gap += 10; }
    if (kind === 'sway' || kind === 'mix') { o.move = kind === 'sway' ? up(25, 50) : up(15, 35); o.star = 3; }
    if (kind === 'storm' || kind === 'mix') o.gust = kind === 'storm' ? up(200, 360) : up(160, 300);
    o.need = Math.ceil(starsMaxOf(o) * (kind === 'sway' || kind === 'mix' ? 0.3 : G.grow(k, 0.35, 0.55, 40)));
    return o;
  }
  function skyLevel(n, k) {
    const o = k ? skyEndless(k) : skyOptions(n), max = starsMaxOf(o);
    const two = Math.max(o.need, Math.ceil(max * 0.6));
    return {
      options: o,
      goal: o.need
        ? T(`Fly through ${o.gates} gates and catch ${o.need} stars`, `Vlieg door ${o.gates} poorten en vang ${o.need} sterren`)
        : T(`Fly through all ${o.gates} gates`, `Vlieg door alle ${o.gates} poorten`),
      pass: (r) => !!r.win && (!o.need || (r.data && r.data.stars >= o.need)),
      // score = gates + 2 per star: more stars caught, more level stars
      stars: [o.gates + 2 * o.need, o.gates + 2 * two, o.gates + 2 * max],
    };
  }

  App.register({
    id: 'sky-hopper', name: 'Sky Hopper', cat: 'arcade',
    by: 'IAMichan', added: '2026-12-07',
    desc: T('Tap to stay in the air and fly through the gaps.', 'Tik om in de lucht te blijven en vlieg door de openingen.'),
    tags: 'vliegen tikken one tap fly copter arcade gaten gaps flappy bird helicopter helikopter',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<circle cx="11" cy="14" r="5"/><path d="M11 9V6M6 6h10M16 14h4M18 12v4"/>',
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Up', 'W'], pad: 'A', touch: T('Tap', 'Tikken'), do: T('Flap', 'Fladderen') },
    ],
    help: T(`<p>Tap (or press space) to give your copter a little boost upward. Let go and it drops. Fly through the gaps between the posts without touching anything.</p>
      <ul><li>Every gap you pass is worth 1 point.</li><li>Grab the <b>stars</b> for 2 extra points.</li><li>The further you get, the narrower the gaps and the faster the wind.</li></ul>
      <p><b>Easy</b>: wider gaps and less wind. <b>Hard</b>: narrower gaps and more wind.</p>
      <p>In the <b>levels</b> you fly a fixed course to the finish. Later levels ask for stars, have posts that sway up and down, and gusts that push you up or down (the arrow shows which way).</p>`,
    `<p>Tik (of druk op spatie) om je helikoptertje een zetje omhoog te geven. Laat je los, dan zakt het. Vlieg door de openingen tussen de palen zonder iets te raken.</p>
      <ul><li>Elke opening levert 1 punt op.</li><li>Pak de <b>sterren</b> voor 2 extra punten.</li><li>Hoe verder je komt, hoe smaller de openingen en hoe harder de wind.</li></ul>
      <p><b>Makkelijk</b>: bredere openingen en minder wind. <b>Moeilijk</b>: smallere openingen en meer wind.</p>
      <p>In de <b>levels</b> vlieg je een vaste baan naar de finish. Latere levels vragen om sterren, hebben palen die op en neer wiebelen en windstoten die je omhoog of omlaag duwen (de pijl wijst de richting aan).</p>`),
    achievements: [
      { id: 's10', name: T('Take-off', 'Opgestegen'), desc: T('Score 10 points.', 'Haal 10 punten.'), icon: 'flag', test: (e) => e.score >= 10 },
      { id: 's50', name: T('Ace pilot', 'Topvlieger'), desc: T('Score 50 points.', 'Haal 50 punten.'), icon: 'star', test: (e) => e.score >= 50 },
      { id: 's100', name: T('Sky king', 'Koning van de lucht'), desc: T('Score 100 points.', 'Haal 100 punten.'), icon: 'crown', test: (e) => e.score >= 100 },
      { id: 'stars10', name: T('Stargazer', 'Sterrenvanger'), desc: T('Catch 10 stars in one flight.', 'Vang 10 sterren in één vlucht.'), icon: 'bolt', test: (e) => e.data && e.data.stars >= 10 },
      { id: 'lvall', name: T('Star Collector', 'Sterrenverzamelaar'), desc: T('Catch every star in a level.', 'Vang alle sterren in een level.'), icon: 'starFill', test: (e) => e.mode === 'level' && e.win && e.data && e.data.starsMax > 0 && e.data.stars >= e.data.starsMax },
      { id: 'lvstorm', name: T('Storm Chaser', 'Stormjager'), desc: T('Pass a Storm Front level.', 'Haal een level in de Stormfront.'), icon: 'flame', test: (e) => e.mode === 'level' && e.win && e.level >= 31 },
    ],
    css,
    tune: TUNE,
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Build your own maps in the editor and share them in the gallery.', 'Bouw je eigen kaarten in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with gravity, the boost, the wind, the gaps and the distance between posts.', 'Zandbak: speel met de zwaartekracht, het duwtje omhoog, de wind, de openingen en de afstand tussen de palen.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('40 levels in four worlds: fly to the finish, catch stars, dodge swaying posts and ride out the gusts.', '40 levels in vier werelden: vlieg naar de finish, vang sterren, ontwijk wiebelende palen en trotseer de windstoten.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    create: CREATE,
    levels: { count: 40, get: (n) => skyLevel(n), endless: (k, n) => skyLevel(n, k), worlds: SH_WORLDS },
    mount(root, ctx) {
      const { h } = ctx;
      // Make: a course someone built themselves (checked again here: it can come from a link)
      const custom = ctx.custom ? (validateCourse(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This course is damaged and cannot be played.', 'Deze baan is beschadigd en kan niet gespeeld worden.') })); return; }
      // a level: a fixed course to the finish (see skyOptions)
      const LV = ctx.mode === 'level' && !custom ? Object.assign(skyOptions(ctx.session.level || 1), ctx.session.options) : null;
      const course = !!(custom || LV); // a course with a finish instead of an endless flight
      const goalGates = custom ? custom.gates.length : LV ? LV.gates : 0;
      // difficulty: width of the gaps and speed of the wind (daily/duel without it: normal)
      const lv = course ? 'normal' : ctx.option('level', 'normal');
      const DIFF = { easy: { gap: 26, speed: 0.85 }, normal: { gap: 0, speed: 1 }, hard: { gap: -18, speed: 1.15 } }[lv] || { gap: 0, speed: 1 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = course ? 0 : ctx.best(bestKey) || 0;
      const starText = () => (LV && LV.need ? stars + '/' + LV.need : stars);
      const bar = ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'st', label: T('Stars', 'Sterren'), value: LV && LV.need ? '0/' + LV.need : 0 }, course ? { key: 'b', label: T('Gates', 'Poorten'), value: '0/' + goalGates } : { key: 'b', label: T('Best', 'Record'), value: best || '–' }]);
      root.appendChild(bar);
      if (!course && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('sh-wrap');
      root.appendChild(h('div', { class: 'sh-hint' }, T('Tap the sky or press space to fly', 'Tik in de lucht of druk op spatie om te vliegen')));

      let y = 190, vy = 0, state = 'ready', t = 0, dist = 0, score = 0, stars = 0, gates = 0, prop = 0;
      let posts = [], pops = [];
      const hills = Array.from({ length: 6 }, (_, i) => ({ x: i * 90 + ctx.rand(40), r: 50 + ctx.rand(40) }));
      const clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 90 + ctx.rand(60), y: 40 + ctx.rand(220), s: 0.6 + ctx.rng.next() * 0.6 }));
      let nextX = W + 120;
      // Make: every gate is known from the start, and the finish comes after the last one
      if (custom) posts = custom.gates.map(([x, top, gap, st]) => ({ x, top, gap, passed: false, star: st ? { got: false, dy: gap / 2 } : null }));
      // a level: the posts come from ctx.rng, each one within reach of the one before (also while they sway)
      if (LV) {
        const gap = LV.gap, mv = LV.move, minY = 70 + mv, maxY = H - GROUND - 70 - gap - mv;
        const reach = Math.max(40, Math.min(150, ((LV.spacing - PW) / LV.wind) * 200 * 0.75) - mv);
        let x = 480, prev = (H - GROUND) / 2 - gap / 2;
        for (let i = 0; i < LV.gates; i++) {
          const lo = Math.max(minY, prev - reach), hi = Math.min(maxY, prev + reach);
          const top = Math.round(lo + ctx.rng.next() * (hi - lo));
          posts.push({ x, top, base: top, ph: ctx.rng.next() * Math.PI * 2, gap, passed: false, star: (i + 1) % LV.star === 0 ? { got: false, dy: gap / 2 } : null });
          prev = top; x += LV.spacing;
        }
      }
      const starsMax = LV ? posts.filter((p) => p.star).length : 0;
      let finishX = custom ? finishOf(custom) : LV ? posts[posts.length - 1].x + PW + FINISH : Infinity, won = false, flyT = 0;

      // the tune values are read where they are used, so the Sandbox sliders apply at once
      const gapFor = () => Math.max(ctx.tune('gapMin'), ctx.tune('gap') - gates * 1.4) + DIFF.gap;
      const speedFor = () => (custom ? WINDS[custom.wind] : LV ? LV.wind : Math.min(235, 150 + gates * 2) * DIFF.speed * ctx.tune('wind'));
      function addPost() {
        const gap = gapFor();
        const minY = 70, maxY = H - GROUND - 70 - gap;
        const prev = posts.length ? posts[posts.length - 1].top : (H - GROUND) / 2 - gap / 2;
        // not too far from the previous gap, so it's always reachable (closer posts: a smaller step up or down)
        const reach = 170 * (ctx.tune('spacing') / SPACING);
        const lo = Math.max(minY, prev - reach), hi = Math.min(maxY, prev + reach);
        // (the clamp only matters when a Sandbox slider widened the gaps since the last post)
        const top = Math.min(maxY, lo + ctx.rng.next() * (hi - lo));
        posts.push({ x: nextX, top, gap, passed: false, star: ctx.rng.next() < 0.35 ? { got: false, dy: gap / 2 } : null });
        nextX += ctx.tune('spacing');
      }

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to fly', 'Tik om te vliegen'), LV ? ctx.session.goal || T('Fly to the finish', 'Vlieg naar de finish') : T('Keep tapping to stay up', 'Blijf tikken om in de lucht te blijven'));

      function flap() {
        if (state === 'dead' || state === 'won') return;
        if (state === 'ready' || state === 'paused') { if (state === 'ready' && !course) { while (nextX < W + ctx.tune('spacing') * 3) addPost(); } state = 'play'; ov.remove(); }
        vy = -ctx.tune('flap');
        ctx.tone(700, 0.04, 'sine', 0.03);
      }
      function crash() {
        if (state !== 'play') return;
        state = 'dead';
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        if (course) {
          ctx.timeout(() => ctx.finish({
            win: false, score, data: { stars, gates, starsMax },
            title: T('Crash landing', 'Noodlanding'),
            text: T('You flew through ' + gates + ' of the ' + goalGates + ' gates.', 'Je vloog door ' + gates + ' van de ' + goalGates + ' poorten.'),
            stats: [['Score', score], [T('Gates', 'Poorten'), gates + '/' + goalGates], [T('Stars', 'Sterren'), stars]],
          }), 1000);
          return;
        }
        ctx.setBest(bestKey, score, 'max');
        ctx.timeout(() => ctx.finish({
          win: score > 0 ? true : undefined, score,
          data: { stars, gates },
          title: score > best && best ? T('New best', 'Nieuw record') : T('Crash landing', 'Noodlanding'),
          text: T('You flew through ' + gates + (gates === 1 ? ' gap' : ' gaps') + ' and caught ' + stars + (stars === 1 ? ' star.' : ' stars.'), 'Je vloog door ' + gates + (gates === 1 ? ' opening' : ' openingen') + ' en ving ' + stars + (stars === 1 ? ' ster.' : ' sterren.')),
          stats: [['Score', score], [T('Gaps', 'Openingen'), gates], [T('Stars', 'Sterren'), stars]],
        }), 1000);
      }

      function finishLine() {
        if (won) return;
        won = true; state = 'won';
        // a level that asks for stars is only passed with enough of them
        const short = LV && stars < LV.need;
        if (short) ctx.sfx.bad(); else ctx.sfx.win();
        ctx.vibrate([20, 40, 20, 40, 60]);
        ctx.timeout(() => ctx.finish({
          win: !short, score, data: { stars, gates, starsMax },
          title: short ? T('Not enough stars', 'Te weinig sterren') : T('Made it to the finish!', 'De finish gehaald!'),
          text: short ? T('You caught ' + stars + ' of the ' + LV.need + ' stars you needed.', 'Je ving ' + stars + ' van de ' + LV.need + ' sterren die nodig waren.')
            : T('You flew through all ' + gates + ' gates and caught ' + stars + (stars === 1 ? ' star.' : ' stars.'), 'Je vloog door alle ' + gates + ' poorten en ving ' + stars + (stars === 1 ? ' ster.' : ' sterren.')),
          stats: [['Score', score], [T('Gates', 'Poorten'), gates], [T('Stars', 'Sterren'), LV ? stars + '/' + starsMax : stars]],
        }), 900);
      }

      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); flap(); });
      ctx.keys((e) => { if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') && !e.repeat) { e.preventDefault(); flap(); } });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      // Storm Front: a gust that slowly turns from down to up and back (positive pushes down)
      const gust = () => (LV && LV.gust ? LV.gust * Math.sin(flyT * 0.9) : 0);
      const hit = (cx, cy, rx, ry, rw, rh) => { const nx = Math.max(rx, Math.min(cx, rx + rw)), ny = Math.max(ry, Math.min(cy, ry + rh)); return (cx - nx) ** 2 + (cy - ny) ** 2 < (R - 2) ** 2; };

      ctx.loop((dt) => {
        t += dt;
        prop += dt * (state === 'dead' ? 4 : 30);
        if (state === 'ready') y = 190 + Math.sin(t * 3) * 8;
        if (state === 'play') {
          const v = speedFor() * dt;
          dist += v;
          flyT += dt;
          vy = Math.min(620, vy + (ctx.tune('grav') + gust()) * dt);
          y += vy * dt;
          for (const p of posts) p.x -= v;
          nextX -= v; finishX -= v;
          for (const c of clouds) { c.x -= v * 0.2; if (c.x < -80) c.x = W + 60; }
          for (const hl of hills) { hl.x -= v * 0.45; if (hl.x < -120) hl.x = W + 60; }
          if (posts.length && posts[0].x < -PW - 10) posts.shift();
          if (!course) while (nextX < W + ctx.tune('spacing') * 2) addPost();
          if (y < R) { y = R; vy = 0; }
          if (LV && LV.move) for (const p of posts) p.top = p.base + Math.sin(flyT * 1.3 + p.ph) * LV.move;
          for (const p of posts) {
            if (!p.passed && p.x + PW < PX - R) { p.passed = true; gates++; score++; ctx.tone(880, 0.05, 'triangle', 0.04); }
            if (p.star && !p.star.got && Math.hypot(p.x + PW / 2 - PX, p.top + p.star.dy - y) < R + 12) {
              p.star.got = true; stars++; score += 2;
              pops.push({ x: p.x + PW / 2, y: p.top + p.star.dy, life: 0.6 });
              ctx.tone(1180, 0.08, 'sine', 0.06); ctx.timeout(() => ctx.tone(1480, 0.08, 'sine', 0.05), 60);
            }
            if (hit(PX, y, p.x, -10, PW, p.top + 10) || hit(PX, y, p.x, p.top + p.gap, PW, H)) crash();
          }
          if (y > H - GROUND - R) { y = H - GROUND - R; crash(); }
          bar.set('s', score); bar.set('st', starText());
          if (course) { bar.set('b', gates + '/' + goalGates); if (state === 'play' && finishX + 14 < PX) finishLine(); }
          else if (score > best && best) bar.set('b', score);
        } else if (state === 'won') {
          // glide on past the finish
          const v = speedFor() * dt;
          dist += v; finishX -= v;
          for (const p of posts) p.x -= v;
          vy *= 0.9; y += (START_Y - y) * Math.min(1, dt * 2);
        } else if (state === 'dead') {
          vy = Math.min(700, vy + ctx.tune('grav') * dt);
          y = Math.min(H - GROUND - R, y + vy * dt);
        }
        for (const p of pops) { p.life -= dt; p.y -= 40 * dt; }
        pops = pops.filter((p) => p.life > 0);
        draw();
      });

      function draw() {
        drawSkyBack(g);
        // clouds, hills
        g.fillStyle = 'rgba(255,255,255,.9)';
        for (const c of clouds) { g.beginPath(); cloudPath(g, c.x, c.y, 30 * c.s, 11 * c.s); cloudPath(g, c.x + 18 * c.s, c.y - 7 * c.s, 18 * c.s, 12 * c.s); g.fill(); }
        g.fillStyle = '#9FCF86';
        for (const hl of hills) { g.beginPath(); g.arc(hl.x, H - GROUND + 10, hl.r, Math.PI, 0); g.fill(); }
        // posts and stars
        for (const p of posts) {
          if (p.x < -PW - 20 || p.x > W + 20) continue;
          drawGate(g, p.x, p.top, p.gap);
          if (p.star && !p.star.got) drawStar(g, p.x + PW / 2, p.top + p.star.dy + Math.sin(t * 4 + p.x * 0.05) * 4, t);
        }
        if (finishX < W + 10 && finishX > -40) drawFinish(g, finishX);
        for (const p of pops) { g.globalAlpha = p.life / 0.6; g.font = '800 18px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#231F2A'; g.strokeText('+2', p.x, p.y); g.fillStyle = '#F2C641'; g.fillText('+2', p.x, p.y); g.globalAlpha = 1; }
        // ground with scrolling stripes
        drawGround(g, dist);
        if (LV && LV.gust) drawGust();
        // the copter, tilted with its speed
        drawCopter(g, y, Math.max(-0.45, Math.min(state === 'dead' ? 1.4 : 0.9, vy / 900)), prop);
        if (state !== 'ready') {
          g.font = '800 44px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = 6; g.strokeStyle = '#231F2A'; g.strokeText(String(score), W / 2, 66);
          g.fillStyle = '#FBF6EA'; g.fillText(String(score), W / 2, 66);
        }
      }
      /** The gust: an arrow that points the way it pushes, longer when it pushes harder. */
      function drawGust() {
        const f = gust() / LV.gust, x = 34, y = 92, len = 10 + Math.abs(f) * 26, dir = f >= 0 ? 1 : -1;
        if (Math.abs(f) < 0.08) return;
        g.save();
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y - (dir * len) / 2); g.lineTo(x, y + (dir * len) / 2);
        g.moveTo(x - 9, y + (dir * len) / 2 - dir * 9); g.lineTo(x, y + (dir * len) / 2); g.lineTo(x + 9, y + (dir * len) / 2 - dir * 9);
        g.strokeStyle = '#231F2A'; g.lineWidth = 7; g.stroke();
        g.strokeStyle = '#FBF6EA'; g.lineWidth = 3.5; g.stroke();
        g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#231F2A';
        const label = T('Gust', 'Windstoot');
        g.strokeText(label, x + 4, y - 30); g.fillStyle = '#FBF6EA'; g.fillText(label, x + 4, y - 30);
        g.restore();
      }
      draw();
    },
  });
})();
