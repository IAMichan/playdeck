(function () {
  const T = App.T;
  const LV = { easy: [9, 9, 10, T('Easy', 'Makkelijk')], normal: [12, 12, 24, T('Normal', 'Normaal')], hard: [16, 16, 48, T('Hard', 'Moeilijk')] };
  const INK = '#231F2A';
  const FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="11" cy="20.2" rx="6.2" ry="2" fill="#8A5A33" stroke="' + INK + '" stroke-width="1.4"/><path d="M8.6 20V4.2" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><path d="M9.2 4.4h9.4l-2.5 3.6 2.5 3.6H9.2z" fill="#D6453D" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/><path d="M10.8 6.2h3.2" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".55"/></svg>';
  const MINE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"><path d="M12 2.6v3.2M12 18.2v3.2M2.6 12h3.2M18.2 12h3.2M5.4 5.4l2.2 2.2M16.4 16.4l2.2 2.2M5.4 18.6l2.2-2.2M16.4 7.6l2.2-2.2"/></g><circle cx="12" cy="12" r="6.4" fill="#3B3546" stroke="' + INK + '" stroke-width="1.6"/><circle cx="9.8" cy="9.8" r="1.7" fill="#fff" opacity=".8"/></svg>';
  // A few tufts of grass on closed cells (fixed spread, purely decorative).
  const TUFT = "url(\"data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M8 17l-1.4-4M11 17l.2-5M14 17l1.6-4" stroke="#2F7140" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>') + "\")";

  const css = `
  .ms-wrap { width: min(100%, var(--ms-max)); display: flex; flex-direction: column; gap: 14px; align-items: center; }
  .ms-frame { width: 100%; padding: var(--ms-pad); border-radius: 12px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow);
    background-color: var(--p-wood-d);
    background-image: repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 3px, transparent 3px 11px, rgba(0,0,0,.07) 11px 13px, transparent 13px 22px); }
  .ms { display: grid; width: 100%; aspect-ratio: var(--ms-ar); gap: 0; border-radius: 6px; overflow: hidden; border: 2px solid var(--ill-ink); background: #6E4A2C; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; container-type: inline-size; }
  .ms > button { all: unset; box-sizing: border-box; display: grid; place-items: center; cursor: pointer; font-weight: 800; font-size: var(--ms-fs); line-height: 1; font-variant-numeric: tabular-nums; position: relative; min-width: 0; min-height: 0;
    background: #6DB255; box-shadow: inset 0 2px 0 rgba(255,255,255,.22), inset 0 -3px 0 rgba(20,60,30,.22); transition: background-color .12s, filter .12s; }
  .ms > button[data-k="1"] { background-color: #5FA34B; }
  .ms > button[data-g]:not(.open):not(.flag):not(.mine):not(.boom) { background-image: ${TUFT}; background-size: 70% 70%; background-repeat: no-repeat; background-position: var(--ms-gp, 50% 60%); }
  .ms:not(.lost):not(.won) > button:not(.open):hover { filter: brightness(1.1); }
  .ms > button:not(.open):active { filter: brightness(.95); }
  .ms > button:focus-visible, .ms > button.cur { outline: 2.5px solid var(--p-yellow); outline-offset: -3px; z-index: 1; }
  .ms > button.open, .ms > button.mine, .ms > button.wrong.open { background: #EBCF9C; box-shadow: inset 0 2px 0 rgba(110,74,44,.18); cursor: default; }
  .ms > button.open[data-k="1"], .ms > button.mine[data-k="1"] { background-color: #E2C38C; }
  .ms > button.open { animation: mvOpen .2s var(--ease) both; }
  .ms > button svg { width: 74%; height: 74%; overflow: visible; }
  .ms > button.flag svg { animation: pop .2s var(--ease); }
  .ms > button.open.shake { animation: shake .35s; }
  .ms > button.boom, .ms > button.boom:hover { background: #D6453D; box-shadow: inset 0 0 0 2px var(--ill-ink); filter: none; }
  .ms > button.boom svg { animation: mvBoom .45s var(--ease); }
  .ms > button.boom::before { content: ""; position: absolute; inset: 6%; background: #F2C641; clip-path: polygon(50% 0, 61% 30%, 95% 18%, 72% 45%, 100% 62%, 66% 66%, 72% 100%, 50% 76%, 26% 100%, 32% 68%, 0 64%, 28% 46%, 6% 16%, 39% 31%); }
  .ms > button.boom svg { position: relative; }
  .ms > button.wrong::after { content: ""; position: absolute; inset: 18%; background: linear-gradient(45deg, transparent 43%, var(--ill-ink) 43%, var(--ill-ink) 57%, transparent 57%), linear-gradient(-45deg, transparent 43%, var(--ill-ink) 43%, var(--ill-ink) 57%, transparent 57%); }
  .ms > button.n1 { color: #2F64B4; } .ms > button.n2 { color: #2E7D43; } .ms > button.n3 { color: #C2342C; }
  .ms > button.n4 { color: #5B3FA6; } .ms > button.n5 { color: #A8521A; } .ms > button.n6 { color: #1F7F7D; }
  .ms > button.n7 { color: #231F2A; } .ms > button.n8 { color: #6B6372; }
  .ms.lost > button:not(.open):not(.mine):not(.boom):not(.flag) { filter: saturate(.45) brightness(.92); }
  .ms.won > button.flag { animation: mvWave .5s var(--ease) both; }
  @keyframes mvOpen { from { transform: scale(.7); opacity: .3; } to { transform: none; opacity: 1; } }
  @keyframes mvBoom { 0% { transform: scale(.4); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
  @keyframes mvWave { 0%, 100% { transform: none; } 50% { transform: translateY(-12%); } }
  .ms-tools { display: flex; gap: 8px; align-items: center; justify-content: space-between; width: 100%; }
  .ms-hint { font-size: 12.5px; color: var(--muted); text-align: center; }
  .ms > button.void, .ms > button.void:hover { background: transparent; box-shadow: none; cursor: default; pointer-events: none; filter: none;
    background-image: radial-gradient(circle at 50% 50%, rgba(0,0,0,.16) 0 18%, transparent 19%); }
  .ms-race { width: 100%; height: 12px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); overflow: hidden; box-shadow: 0 2px 0 var(--ill-shadow); }
  .ms-race i { display: block; height: 100%; background: var(--p-green); border-right: 2px solid var(--ill-ink); transition: width .25s linear;
    background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,.28) 0 6px, transparent 6px 12px); }
  .ms-race.low i { background-color: var(--p-red); }
  `;

  // Variants selectable in solo. The default is not part of the record key, so old records stay valid.
  const variant = (ctx, k, d, ok) => {
    const lk = ctx.session && ctx.session.options;
    if (lk && k in lk) return ctx.option(k, d);
    if (ctx.mode !== 'solo') return d;
    const v = ctx.setting(k, d);
    return v === d || (ok && !ok.includes(v)) ? d : ctx.option(k, d);
  };
  const variantSeg = (ctx, k, opts, d) => ctx.mode !== 'solo' ? null : ctx.choice(opts, (opts.find((o) => o[0] === ctx.setting(k, d)) || [d])[0], (nv) => { ctx.setSetting(k, nv); ctx.clearSave(); ctx.restart(); }, k);

  const SHAPES = { rect: T('Rectangle', 'Rechthoek'), diamond: T('Diamond', 'Ruit'), cross: T('Cross', 'Kruis'), donut: 'Donut', grid: T('Grid', 'Rooster') };
  /** Cells that do not exist (1) for a shape. */
  function shapeMask(shape, W, H) {
    const m = new Uint8Array(W * H);
    const cr = (H - 1) / 2, cc = (W - 1) / 2;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const i = r * W + c, dr = Math.abs(r - cr) / (H / 2), dc = Math.abs(c - cc) / (W / 2);
      if (shape === 'diamond' && dr + dc > 1.08) m[i] = 1;
      if (shape === 'cross' && dr > 0.36 && dc > 0.36) m[i] = 1;
      if (shape === 'donut' && dr < 0.3 && dc < 0.3) m[i] = 1;
      if (shape === 'grid' && r % 4 === 2 && c % 4 === 2 && r < H - 1 && c < W - 1) m[i] = 1;
    }
    return m;
  }
  const RACE = { easy: 60, normal: 150, hard: 330 };
  /* Sandbox values (docs/game-contract.md). They only shape the easy, normal and hard fields: levels and made fields keep
     their own size and mines. Mines are capped so the first square can always open a 3×3 patch at the default zone. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grow', name: T('Field size', 'Veldgrootte'), desc: T('Squares added to (or taken from) the width and height of the field.', 'Vakjes erbij (of eraf) in de breedte en hoogte van het veld.'), min: -4, max: 4, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' : '') + v },
    { key: 'dens', name: T('Mines', 'Mijnen'), desc: T('How many mines, compared to the normal field.', 'Hoeveel mijnen, vergeleken met het gewone veld.'), min: 0.4, max: 2, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'zone', name: T('Safe start', 'Veilige start'), desc: T('How far around your first square there are no mines: 0 only the square itself, 2 a patch of 5 by 5.', 'Hoe ver rond je eerste vakje geen mijnen liggen: 0 alleen het vakje zelf, 2 een stuk van 5 bij 5.'), min: 0, max: 2, step: 1, def: 1, restart: true },
    { key: 'race', name: T('Race time', 'Racetijd'), desc: T('The time for a time race.', 'De tijd voor een tijdrace.'), min: 0.3, max: 3, step: 0.05, def: 1, fmt: pct(1) },
  ];

  /* ---------- Make: a minefield of your own (js/core/creator.js) ----------
     data: { v: 1, w: 5..16, h: 5..16, mines: [cells], holes: [cells that don't exist], start: the cell that is open at the start }
     The check: the rules, and a proof that the field can be cleared by logic alone from the start square (the same rules as
     No guessing: single numbers, pairs of numbers, and the mine count). 'unique' here means: one way through, no guessing. */
  const MK_SIZES = [['8x8', '8×8'], ['9x9', '9×9'], ['10x10', '10×10'], ['12x12', '12×12'], ['16x10', '16×10'], ['16x16', '16×16']];
  const parseSize = (v) => { const m = /^(\d+)x(\d+)$/.exec(String(v)); const w = m ? +m[1] : 9, h = m ? +m[2] : 9; return w >= 5 && w <= 16 && h >= 5 && h <= 16 ? [w, h] : [9, 9]; };
  const isCells = (a, N) => Array.isArray(a) && a.every((x) => Number.isInteger(x) && x >= 0 && x < N) && new Set(a).size === a.length;
  /** Neighbour lists and numbers of a field. */
  function fieldOf(d) {
    const W = d.w, H = d.h, N = W * H, hole = new Uint8Array(N), mine = new Uint8Array(N);
    d.holes.forEach((i) => { hole[i] = 1; });
    d.mines.forEach((i) => { mine[i] = 1; });
    const nbs = [];
    for (let i = 0; i < N; i++) {
      const r = (i / W) | 0, c = i % W, o = [];
      if (!hole[i]) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((dr || dc) && rr >= 0 && rr < H && cc >= 0 && cc < W && !hole[rr * W + cc]) o.push(rr * W + cc);
      }
      nbs.push(o);
    }
    const num = nbs.map((o, i) => (hole[i] ? 0 : o.reduce((s, j) => s + mine[j], 0)));
    return { W, H, N, hole, mine, nbs, num, safe: N - d.holes.length - d.mines.length };
  }
  /** Clear the field by logic from the start square: { ok, unknown: safe squares logic never reaches, first: squares the start opens }. */
  function fieldSolve(d) {
    const F = fieldOf(d), { N, hole, nbs, num, W } = F, M = d.mines.length;
    const st = new Uint8Array(N); // 0 unknown, 1 open, 2 mine
    let known = 0, marked = 0;
    const openAt = (k0) => {
      const stack = [k0];
      while (stack.length) {
        const k = stack.pop();
        if (st[k]) continue;
        st[k] = 1; known++;
        if (!num[k]) for (const j of nbs[k]) if (!st[j]) stack.push(j);
      }
    };
    const mark = (j) => { if (!st[j]) { st[j] = 2; marked++; } };
    openAt(d.start);
    const first = known;
    let changed = true;
    while (changed && known < F.safe) {
      changed = false;
      const front = [];
      for (let i = 0; i < N; i++) {
        if (st[i] !== 1 || !num[i]) continue;
        const U = nbs[i].filter((j) => !st[j]);
        if (!U.length) continue;
        const rem = num[i] - nbs[i].filter((j) => st[j] === 2).length;
        if (rem === 0) { U.forEach((j) => { if (!st[j]) { openAt(j); changed = true; } }); }
        else if (rem === U.length) { U.forEach(mark); changed = true; }
        else front.push([i, U, rem]);
      }
      if (changed) continue;
      for (let a = 0; a < front.length && !changed; a++) {
        const [ia, Ua, ra] = front[a], sa = new Set(Ua);
        for (let b = 0; b < front.length; b++) {
          if (a === b) continue;
          const [ib, Ub, rb] = front[b];
          if (Math.abs(((ia / W) | 0) - ((ib / W) | 0)) > 2 || Math.abs((ia % W) - (ib % W)) > 2) continue;
          if (!Ua.every((j) => Ub.includes(j))) continue;
          const diff = Ub.filter((j) => !sa.has(j));
          if (!diff.length) continue;
          if (rb - ra === 0) { diff.forEach((j) => { if (!st[j]) openAt(j); }); changed = true; break; }
          if (rb - ra === diff.length) { diff.forEach(mark); changed = true; break; }
        }
      }
      if (changed) continue;
      // the mine counter: all mines found, or every square left is a mine
      const unknown = [];
      for (let i = 0; i < N; i++) if (!hole[i] && !st[i]) unknown.push(i);
      if (unknown.length && M - marked === 0) { unknown.forEach((j) => { if (!st[j]) openAt(j); }); changed = true; }
      else if (unknown.length && M - marked === unknown.length) { unknown.forEach(mark); changed = true; }
    }
    const unknown = [];
    for (let i = 0; i < N; i++) if (!hole[i] && !st[i] && !F.mine[i]) unknown.push(i);
    return { ok: known >= F.safe, unknown, first };
  }
  function validateField(d) {
    if (!d || typeof d !== 'object' || !Number.isInteger(d.w) || !Number.isInteger(d.h) || d.w < 5 || d.w > 16 || d.h < 5 || d.h > 16) return [T('The field must be 5 to 16 squares wide and high.', 'Het veld moet 5 tot 16 vakjes breed en hoog zijn.')];
    const N = d.w * d.h;
    if (!isCells(d.mines, N) || !isCells(d.holes, N) || !Number.isInteger(d.start) || d.start < 0 || d.start >= N) return [T('This field is damaged.', 'Dit veld is beschadigd.')];
    const holes = new Set(d.holes);
    if (d.mines.some((i) => holes.has(i))) return [T('This field is damaged.', 'Dit veld is beschadigd.')];
    const e = [];
    if (N - holes.size < 16) e.push(T('Keep at least 16 squares in the field.', 'Houd minstens 16 vakjes in het veld.'));
    if (holes.has(d.start)) e.push(T('The start square cannot be a hole.', 'Het beginvakje kan geen gat zijn.'));
    if (d.mines.includes(d.start)) e.push(T('The start square cannot be a mine.', 'Het beginvakje kan geen mijn zijn.'));
    if (!d.mines.length) e.push(T('Place at least one mine.', 'Leg minstens één mijn.'));
    if (d.mines.length > (N - holes.size) * 0.4) e.push(T('Too many mines: at most 40% of the squares.', 'Te veel mijnen: hoogstens 40% van de vakjes.'));
    if (!e.length) {
      const F = fieldOf(d), r = fieldSolve(d);
      if (r.first >= F.safe) e.push(T('The start square opens the whole field at once: there is nothing left to solve. Add mines or move the start.', 'Het beginvakje opent het hele veld in één keer: er valt niets meer op te lossen. Leg meer mijnen of verplaats het begin.'));
    }
    return e;
  }
  function solveField(d) {
    const r = fieldSolve(d);
    return r.ok ? { count: 1 } : { count: 2, at: r.unknown, msg: T(`A player would have to guess: ${r.unknown.length} safe ${r.unknown.length === 1 ? 'square' : 'squares'} (marked) can't be worked out from the start. Move or remove mines near them, or move the start.`, `Een speler zou moeten gokken: ${r.unknown.length} veilige ${r.unknown.length === 1 ? 'vakje' : 'vakjes'} (gemarkeerd) ${r.unknown.length === 1 ? 'is' : 'zijn'} vanaf het begin niet te beredeneren. Verplaats of haal mijnen in de buurt weg, of verplaats het begin.`) };
  }
  /** Random mines that can be cleared without guessing (as far as it finds one). */
  function randomMines(d, rng) {
    const N = d.w * d.h, holes = new Set(d.holes), F0 = fieldOf(Object.assign({}, d, { mines: [] }));
    const avoid = new Set([d.start].concat(F0.nbs[d.start]));
    const pool = App.range(N).filter((i) => !holes.has(i) && !avoid.has(i));
    const M = Math.max(1, Math.round((N - holes.size) * 0.15));
    let best = null;
    for (let t = 0; t < 150; t++) {
      const mines = rng.shuffle(pool.slice()).slice(0, M).sort((a, b) => a - b);
      best = mines;
      if (fieldSolve(Object.assign({}, d, { mines })).ok) break;
    }
    return best;
  }
  function blankField(size) {
    const [w, h] = parseSize(size);
    const d = { v: 1, w, h, mines: [], holes: [], start: ((h / 2) | 0) * w + ((w / 2) | 0) };
    d.mines = randomMines(d, App.makeRng(App.randomSeed()));
    return d;
  }
  const START = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#4E9F5E" stroke="' + INK + '" stroke-width="1.8"/><path d="M10 8l6 4-6 4z" fill="#fff" stroke="' + INK + '" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  function fieldEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, W = d.w, H = d.h, N = W * H;
    let tool = ed.setting('mk-tool', 'mine'), paintTo = null, guess = new Set();
    const sizeCh = ed.choice(MK_SIZES, W + 'x' + H, (v) => {
      const [w2, h2] = parseSize(v);
      const map = (i) => { const r = (i / W) | 0, c = i % W; return r < h2 && c < w2 ? r * w2 + c : -1; };
      const nd = { v: 1, w: w2, h: h2, mines: d.mines.map(map).filter((i) => i >= 0), holes: d.holes.map(map).filter((i) => i >= 0), start: map(d.start) };
      if (nd.start < 0) nd.start = ((h2 / 2) | 0) * w2 + ((w2 / 2) | 0);
      ed.reset(nd);
    }, 'size');
    const toolSeg = ed.seg([['mine', T('Mines', 'Mijnen')], ['start', T('Start', 'Begin')], ['hole', T('Holes', 'Gaten')]], tool, (v) => { tool = v; ed.setSetting('mk-tool', v); renderNote(); });
    const note = ed.hint('');
    const board = h('div', { class: 'ms board', style: { gridTemplateColumns: `repeat(${W}, 1fr)`, gridTemplateRows: `repeat(${H}, 1fr)`, '--ms-ar': W + ' / ' + H, '--ms-fs': (W > 12 ? 4.4 : W > 9 ? 5.6 : 7) + 'cqw' } });
    const cells = App.range(N).map((i) => {
      const b = h('button', { type: 'button', dataset: { i, k: (((i / W) | 0) + (i % W)) % 2 } });
      ed.on(b, 'pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); act(i, true); });
      ed.on(b, 'click', (e) => { if (e.detail === 0) act(i, true); });
      board.appendChild(b);
      return b;
    });
    ed.on(window, 'pointerup', () => { paintTo = null; });
    ed.on(board, 'pointermove', (e) => {
      if (paintTo == null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY), i = cells.indexOf(el && el.closest('button'));
      if (i >= 0) act(i, false);
    });
    ed.on(board, 'contextmenu', (e) => e.preventDefault());
    function act(i, first) {
      const mines = new Set(d.mines), holes = new Set(d.holes);
      if (tool === 'start') {
        if (!first || holes.has(i)) return;
        mines.delete(i); d.start = i;
      } else {
        const set = tool === 'mine' ? mines : holes;
        if (first) paintTo = !set.has(i);
        if (paintTo == null || set.has(i) === paintTo || i === d.start) return;
        if (paintTo) { set.add(i); (tool === 'mine' ? holes : mines).delete(i); } else set.delete(i);
      }
      d.mines = [...mines].sort((a, b) => a - b); d.holes = [...holes].sort((a, b) => a - b);
      ed.data.mines = d.mines; ed.data.holes = d.holes;
      guess = new Set();
      ed.tone(tool === 'mine' ? 300 : 600, 0.04, 'triangle', 0.03);
      ed.change(); render();
    }
    const status = h('p', { class: 'ms-mk-status', 'aria-live': 'polite' });
    function render() {
      const F = fieldOf(d);
      cells.forEach((b, i) => {
        let cls, html = '', label;
        if (F.hole[i]) { cls = 'void mk'; label = T('Hole', 'Gat'); }
        else if (F.mine[i]) { cls = 'mine'; html = MINE; label = T('Mine', 'Mijn'); }
        else if (i === d.start) { cls = 'open mk-start'; html = START; label = T('Start', 'Begin'); }
        else { cls = 'open' + (F.num[i] ? ' n' + F.num[i] : ''); html = F.num[i] ? String(F.num[i]) : ''; label = F.num[i] ? String(F.num[i]) : T('Empty', 'Leeg'); }
        if (guess.has(i)) cls += ' mk-guess';
        if (b.className !== cls) b.className = cls;
        if (b._html !== html) { b.innerHTML = html; b._html = html; }
        b.setAttribute('aria-label', label);
      });
      status.textContent = T(`${d.mines.length} mines · ${F.safe} safe squares`, `${d.mines.length} mijnen · ${F.safe} veilige vakjes`);
    }
    function renderNote() {
      note.textContent = tool === 'start' ? T('Tap the square that is open when the game starts. Players work out the rest from there.', 'Tik op het vakje dat open is als het spel begint. Vanaf daar beredeneren spelers de rest.')
        : tool === 'hole' ? T('Tap or drag to cut holes in the field and give it a shape of your own.', 'Tik of sleep om gaten in het veld te maken en het een eigen vorm te geven.')
          : T('Tap or drag to place and remove mines. The numbers show what players will see.', 'Tik of sleep om mijnen te leggen en weg te halen. De cijfers laten zien wat spelers zien.');
    }
    ed.onCheck((res) => {
      guess = new Set(res.solve && res.solve.count === 2 && res.solve.at ? res.solve.at : []);
      render();
    });
    const max = W > 12 ? 600 : W > 9 ? 520 : 440;
    root.append(h('div', { class: 'ms-mk' + (W > 12 ? ' big' : ''), style: { '--ms-max': max + 'px' } },
      h('div', { class: 'ms-mk-main' },
        h('div', { class: 'ms-wrap', style: { '--ms-pad': (W > 12 ? 7 : 10) + 'px' } }, h('div', { class: 'ms-frame' }, board))),
      h('div', { class: 'ms-mk-side' },
        ed.panel(T('Draw', 'Tekenen'),
          status,
          toolSeg,
          note),
        ed.panel(T('Field and mines', 'Veld en mijnen'),
          sizeCh,
          ed.tools(
            ed.btn(T('Random', 'Willekeurig'), () => { d.mines = randomMines(d, App.makeRng(App.randomSeed())); ed.data.mines = d.mines; guess = new Set(); ed.change(); render(); }, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => { d.mines = []; ed.data.mines = d.mines; guess = new Set(); ed.change(); render(); }, 'ghost', 'erase'))))));
    renderNote(); render();
  }
  function fromField(d) {
    if (validateField(d).length) return null;
    const hole = new Uint8Array(d.w * d.h);
    d.holes.forEach((i) => { hole[i] = 1; });
    return { w: d.w, h: d.h, hole, mines: d.mines.slice(), start: d.start };
  }
  function thumbField(d) {
    if (!d || !Number.isInteger(d.w) || !Number.isInteger(d.h) || d.w < 5 || d.h < 5 || d.w > 16 || d.h > 16 || !Array.isArray(d.holes)) return '';
    // the mines stay secret: the shape of the field and the open start square
    const s = 44 / Math.max(d.w, d.h), ox = (48 - s * d.w) / 2, oy = (48 - s * d.h) / 2, holes = new Set(d.holes);
    let out = `<rect x="${(ox - 2).toFixed(2)}" y="${(oy - 2).toFixed(2)}" width="${(s * d.w + 4).toFixed(2)}" height="${(s * d.h + 4).toFixed(2)}" rx="3" fill="#8A5A35"/>`;
    for (let i = 0; i < d.w * d.h; i++) {
      if (holes.has(i)) continue;
      const x = ox + (i % d.w) * s, y = oy + ((i / d.w) | 0) * s;
      out += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(s + 0.05).toFixed(2)}" height="${(s + 0.05).toFixed(2)}" fill="${i === d.start ? '#EBCF9C' : ((((i / d.w) | 0) + (i % d.w)) % 2 ? '#5FA34B' : '#6DB255')}"/>`;
    }
    return out;
  }
  const CREATE = {
    check: 'unique',
    sizes: MK_SIZES,
    blank: (size) => blankField(size),
    editor: fieldEditor,
    validate: validateField,
    solve: solveField,
    summary: (d) => T(`${d.w}×${d.h} · ${d.mines.length} mines`, `${d.w}×${d.h} · ${d.mines.length} mijnen`),
    thumb: thumbField,
    css: `
    .ms-mk { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
    .ms-mk-main { display: flex; justify-content: center; width: 100%; max-width: var(--ms-max); }
    .ms-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .ms-mk-side .choice { align-self: flex-start; }
    @container mk-stage (min-width: 740px) {
      .ms-mk:not(.big) { display: grid; grid-template-columns: minmax(0, var(--ms-max)) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    @container mk-stage (min-width: 940px) {
      .ms-mk.big { display: grid; grid-template-columns: minmax(0, var(--ms-max)) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    .ms-mk .ms { touch-action: none; }
    .ms-mk .ms > button, .ms-mk .ms > button.open { animation: none; cursor: pointer; }
    .ms-mk .ms > button.void.mk { pointer-events: auto; cursor: pointer; }
    .ms-mk .ms > button.mine { background: #6DB255; }
    .ms-mk .ms > button.mine[data-k="1"] { background-color: #5FA34B; }
    .ms-mk .ms > button.mk-guess::after { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-orange) 55%, transparent); box-shadow: inset 0 0 0 2px var(--p-red); }
    .ms-mk-status { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    `,
  };

  // Levels: five worlds with growing fields, more mines, shapes and time races. Never any guessing.
  const WORLDS = [[T('Meadow', 'Weiland'), 1], [T('Orchard', 'Boomgaard'), 13], [T('Dunes', 'Duinen'), 25], [T('Swamp', 'Moeras'), 37], [T('Volcano', 'Vulkaan'), 49]];
  /* Endless levels (after 60) keep the biggest field and every shape in turn; the mine density rises from 20.5% towards
     22.5% (no-guess fields stay solvable) and every third level is a race with less and less time per safe square. */
  function levelCfg(n) {
    const k = Math.max(0, n - 60), t = Math.min(1, (n - 1) / 59), G = App.levels;
    const size = Math.min(16, 8 + Math.round(t * 8 + (n % 3 === 0 ? 1 : 0)));
    const W = size, H = n % 4 === 2 && size > 9 ? size - 2 : size;
    const shapes = ['rect', 'rect', 'diamond', 'rect', 'cross', 'rect', 'donut', 'rect', 'grid'];
    const shape = n <= 12 ? 'rect' : n <= 24 ? ['rect', 'diamond', 'cross'][n % 3] : k ? G.cycle(k, ['rect', 'diamond', 'cross', 'donut', 'grid']) : shapes[n % shapes.length];
    const mask = shapeMask(shape, W, H);
    const cells = W * H - mask.reduce((a, b) => a + b, 0);
    const dens = k ? G.grow(k, 0.205, 0.225, 30) : 0.11 + t * 0.095 + (n % 5 === 0 ? 0.01 : 0);
    const mines = Math.max(6, Math.round(cells * dens));
    const safe = cells - mines;
    const race = k ? k % 3 === 0 : n >= 25 && n % 4 === 1;
    const limit = race ? Math.ceil(safe * (k ? G.grow(k, 1.1, 0.85, 30) : 1.1) / 5) * 5 : 0;
    const t3 = Math.ceil(safe * 0.45), t2 = Math.ceil(safe * 0.9);
    const word = shape === 'rect' ? T('the field', 'het veld') : T('the ' + SHAPES[shape].toLowerCase() + ' field', 'het ' + SHAPES[shape].toLowerCase() + 'veld');
    return {
      options: { level: 'custom', w: W, h: H, mines, shape, mode: race ? 'race' : 'noguess', limit },
      goal: race ? T('Clear ' + word + ' within ' + App.fmtTime(limit), 'Ruim ' + word + ' binnen ' + App.fmtTime(limit)) : T('Clear ' + word + ' (' + mines + ' mines)', 'Ruim ' + word + ' (' + mines + ' mijnen)'),
      stars: [99999, t2, t3],
    };
  }

  App.register({
    id: 'minesweeper', name: T('Minesweeper', 'Mijnenveger'), cat: 'logic',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('A guided first round.', 'Een begeleid eerste potje.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the field size, the number of mines, the safe start and the race time.', 'Zandbak: speel met de veldgrootte, het aantal mijnen, de veilige start en de racetijd.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tutorial: {
      options: { level: 'easy', mode: 'noguess', shape: 'rect' },
      seed: 909,
      steps: [
        { target: '.ms-frame', text: T('This is the minefield. Open every square that has no mine under it. Your first square is always safe.', 'Dit is het mijnenveld. Open elk vakje zonder mijn eronder. Je eerste vakje is altijd veilig.') },
        { target: '.ms.board', waitFor: 'open', text: T('Tap any square to open it.', 'Tik op een vakje om het te openen.') },
        { target: '.ms.board', text: T('Each number tells how many mines lie in the eight squares around it. An empty square opens its neighbours by itself.', 'Elk cijfer zegt hoeveel mijnen er in de acht vakjes eromheen liggen. Een leeg vakje opent zijn buren vanzelf.') },
        { target: '.ms-flag', waitFor: 'flag', text: T('Sure a square hides a mine? Turn on Flag and tap it, or long press or right-click the square.', 'Zeker dat er een mijn ligt? Zet Vlag aan en tik erop, of druk lang of klik rechts op het vakje.') },
        { target: '.g-bar', text: T('The counter shows how many mines are left. Now clear the rest of the field!', 'De teller laat zien hoeveel mijnen er nog over zijn. Ruim nu de rest van het veld!') },
      ],
    },
    tune: TUNE,
    desc: T('Avoid the mines, using the numbers as clues.', 'Ontwijk de mijnen met de cijfers als aanwijzing.'),
    tags: 'minesweeper mijnen mijnenveger',
    daily: true,
    score: { unit: 'time', better: 'min' },
    icon: '<circle cx="12" cy="12" r="5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    bestLabel: (rec) => { const v = rec.get('rec:level=normal', null) ?? rec.get('rec:level=easy', null); return v != null ? App.fmtTime(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vakje') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap a square', 'Tik op een vakje'), do: T('Open a square', 'Vak openen') },
      { keys: 'F', pad: 'X', touch: T('Tap and hold, or Flag then tap', 'Tik en houd vast, of Vlag en tik'), do: T('Place or remove a flag', 'Vlag zetten of weghalen') },
    ],
    help: T(`<p>Open every square without a mine. A number tells you how many mines are in the eight squares around it. Your first square is always safe.</p>
      <h3>Controls</h3><ul>
      <li><b>Tap</b> or click to open a square.</li>
      <li><b>Long press</b>, <b>right-click</b> or the <b>Flag</b> button puts a flag on a suspected mine.</li>
      <li>Tap a number with as many flags around it to open the other neighbours in one go.</li>
      <li>Keyboard: arrows, Space or Enter to open, F for a flag.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>No guessing</b>: the field can always be solved with logic, without guessing.</li>
      <li><b>Time race</b>: clear the field before the clock hits zero.</li>
      <li><b>Shape</b>: play on a diamond, cross, donut or grid instead of a rectangle.</li></ul>
      <h3>Levels</h3><p>Sixty levels in five worlds, from a small meadow to a volcano full of mines. Levels can always be solved without guessing. Finishing fast earns more stars.</p>`, `<p>Open alle vakjes zonder mijn. Een cijfer zegt hoeveel mijnen er in de acht vakjes eromheen liggen. Je eerste vakje is altijd veilig.</p>
      <h3>Bediening</h3><ul>
      <li><b>Tik</b> of klik om een vakje te openen.</li>
      <li><b>Lang drukken</b>, <b>rechtsklik</b> of de knop <b>Vlag</b> zet een vlag op een vermoedelijke mijn.</li>
      <li>Tik op een cijfer met evenveel vlaggen eromheen om de overige buren in één keer te openen.</li>
      <li>Toetsenbord: pijltjes, Spatie of Enter om te openen, F voor een vlag.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Geen gok</b>: het veld is altijd op te lossen met logica, zonder te gokken.</li>
      <li><b>Tijdrace</b>: ruim het veld voordat de klok op nul staat.</li>
      <li><b>Vorm</b>: speel op een ruit, kruis, donut of rooster in plaats van een rechthoek.</li></ul>
      <h3>Levels</h3><p>Zestig levels in vijf werelden, van een klein weiland tot een vulkaan vol mijnen. Levels zijn altijd zonder gokken op te lossen. Snel klaar geeft meer sterren.</p>`),
    css,
    levels: { count: 60, get: levelCfg, endless: (k, n) => levelCfg(n), worlds: WORLDS },
    achievements: [
      { id: 'fast', name: T('Lightning sweeper', 'Bliksemveger'), desc: T('Clear an easy field within 20 seconds.', 'Ruim een makkelijk veld binnen 20 seconden.'), icon: 'bolt', test: (e) => e.win && e.mode !== 'level' && e.options && e.options.level === 'easy' && e.score <= 20 },
      { id: 'hard', name: T('Mine master', 'Mijnenmeester'), desc: T('Clear a hard 16 by 16 field.', 'Ruim een moeilijk veld van 16 bij 16.'), icon: 'crown', test: (e) => e.win && e.options && e.options.level === 'hard' },
      { id: 'noflags', name: T('No flags', 'Zonder vlaggen'), desc: T('Clear a field with at least 20 mines without a single flag.', 'Ruim een veld met minstens 20 mijnen zonder één vlag.'), icon: 'flag', test: (e) => e.win && e.data && e.data.flags === 0 && e.data.mines >= 20 },
      { id: 'race', name: T('Against the clock', 'Tegen de klok'), desc: T('Win a time race.', 'Win een tijdrace.'), icon: 'clock', test: (e) => e.win && e.data && e.data.mode === 'race' },
      { id: 'shapes', name: T('Shape shifter', 'Vormvast'), desc: T('Clear a field in all four shapes.', 'Ruim een veld in alle vier de vormen.'), icon: 'star', test: () => App.records('minesweeper').get('stat:shapes', []).length >= 4 },
      { id: 'logic', name: T('No gambler', 'Geen gokker'), desc: T('Clear 10 fields without guessing.', 'Ruim 10 velden zonder gokken.'), icon: 'bulb', test: () => App.records('minesweeper').get('stat:noguess', 0) >= 10 },
      { id: 'springclean', name: T('Spring clean', 'Grote schoonmaak'), desc: T('Open 5,000 safe squares in total.', 'Open in totaal 5000 veilige vakjes.'), icon: 'medal', test: () => App.records('minesweeper').get('stat:opened', 0) >= 5000 },
    ],
    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      const made = ctx.custom ? fromField(ctx.custom) : null; // Make: a field someone made themselves
      if (ctx.custom && !made) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This field is damaged.', 'Dit veld is beschadigd.') })); return; }
      const lvOpt = made ? 'easy' : ctx.option('level', 'easy');
      const custom = lvOpt === 'custom' && ctx.mode === 'level';
      const level = custom ? 'custom' : LV[lvOpt] ? lvOpt : 'easy';
      const shape = made ? 'rect' : custom ? ctx.option('shape', 'rect') : variant(ctx, 'shape', 'rect', Object.keys(SHAPES));
      const mode = made ? 'noguess' : custom ? ctx.option('mode', 'noguess') : variant(ctx, 'mode', 'classic', ['classic', 'noguess', 'race']);
      const grow = made || custom ? 0 : ctx.tune('grow'); // 5×5 up to 20×20: still fits a phone, the cells just get small
      const W = made ? made.w : custom ? ctx.option('w', 9) : LV[level][0] + grow, H = made ? made.h : custom ? ctx.option('h', 9) : LV[level][1] + grow;
      const total = W * H;
      const hole = made ? made.hole : shapeMask(shape, W, H);
      const holes = hole.reduce((a, b) => a + b, 0);
      // the level's density (times the Sandbox's), at most all squares but a 3×3 patch, so a safe first square always fits
      const M = made ? made.mines.length : custom ? ctx.option('mines', 10)
        : Math.min(Math.max(4, Math.round(LV[level][2] * ctx.tune('dens') * (total - holes) / (LV[level][0] * LV[level][1]))), Math.max(1, total - holes - 9));
      const label = made ? T('this field', 'dit veld') : custom ? 'level ' + ctx.session.level : LV[level][3];
      const safeTotal = total - holes - M;
      const fair = mode === 'noguess' || custom;
      const baseLimit = mode === 'race' ? (custom ? ctx.option('limit', 120) : RACE[level]) : 0;
      const raceLimit = () => Math.max(5, Math.round(baseLimit * ctx.tune('race'))); // read every second: the slider works at once
      const limit = baseLimit ? raceLimit() : 0;
      const mine = new Uint8Array(total), open = new Uint8Array(total), flag = new Uint8Array(total), num = new Uint8Array(total);
      let placed = false, over = false, flagMode = false, opened = 0, flags = 0, cur = -1;

      const nb = (i) => {
        const r = (i / W) | 0, c = i % W, out = [];
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < H && cc >= 0 && cc < W && !hole[rr * W + cc]) out.push(rr * W + cc);
        }
        return out;
      };

      const bar = ctx.bar([{ key: 'm', label: T('Mines', 'Mijnen'), value: M, hl: true }, { key: 't', label: limit ? T('Left', 'Over') : T('Time', 'Tijd'), value: limit ? ctx.fmtTime(limit) : '0:00' }, { key: 'lv', label: T('Field', 'Veld'), value: W + '×' + H }]);
      const raceEl = limit ? h('div', { class: 'ms-race' }, h('i', { style: { width: '100%' } })) : null;
      const timer = ctx.timer((s) => {
        if (!limit) return bar.set('t', ctx.fmtTime(s));
        const lim = raceLimit(), left = Math.max(0, lim - s);
        bar.set('t', ctx.fmtTime(left));
        raceEl.firstChild.style.width = (left / lim) * 100 + '%';
        raceEl.classList.toggle('low', left <= 10);
        if (left <= 0 && !over) timeUp();
      });
      const seg = custom || made ? null : ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'easy');
      const modeSeg = variantSeg(ctx, 'mode', [['classic', T('Classic', 'Klassiek')], ['noguess', T('No guessing', 'Geen gok')], ['race', T('Time race', 'Tijdrace')]], 'classic');
      const shapeSeg = variantSeg(ctx, 'shape', Object.entries(SHAPES), 'rect');
            const board = h('div', { class: 'ms board', role: 'grid', 'aria-label': T('Minefield ' + W + ' by ' + H, 'Mijnenveld ' + W + ' bij ' + H), style: { gridTemplateColumns: `repeat(${W}, 1fr)`, gridTemplateRows: `repeat(${H}, 1fr)`, '--ms-ar': W + ' / ' + H, '--ms-fs': (W > 16 ? 3.8 : W > 12 ? 4.4 : W > 9 ? 5.6 : 7) + 'cqw' } });
      const cells = ctx.range(total).map((i) => {
        const r = (i / W) | 0, c = i % W, ds = { i, k: (r + c) % 2 };
        if ((r * r * 5 + c * c * 3 + r * c * 7 + c) % 7 === 0) ds.g = 1;
        if (hole[i]) { const v = h('button', { class: 'void', tabindex: '-1', 'aria-hidden': 'true', dataset: { i } }); board.appendChild(v); return v; }
        const b = h('button', { 'aria-label': T('Closed', 'Dicht'), dataset: ds });
        if (ds.g) b.style.setProperty('--ms-gp', (30 + (r * 17 + c * 29) % 40) + '% ' + (40 + (r * 11 + c * 5) % 30) + '%');
        board.appendChild(b); return b;
      });
      const flagBtn = ctx.btn(T('Flag', 'Vlag'), () => setFlagMode(!flagMode), '', 'flag');
      flagBtn.setAttribute('aria-pressed', 'false');
      flagBtn.classList.add('ms-flag');
      const wrap = h('div', { class: 'ms-wrap', style: { '--ms-max': (W > 12 ? 600 : W > 9 ? 520 : 440) + 'px', '--ms-pad': (W > 12 ? 7 : 10) + 'px' } },
        raceEl,
        h('div', { class: 'ms-frame' }, board),
        h('div', { class: 'ms-tools' }, ctx.btn(made || ctx.locked ? T('Again', 'Opnieuw') : T('New', 'Nieuw'), () => ctx.restart(), 'ghost', 'restart'), flagBtn),
        h('div', { class: 'ms-hint' }, T('Long press or right-click to place a flag', 'Lang drukken of rechtsklik zet een vlag')));

      function setFlagMode(v) { flagMode = v; flagBtn.classList.toggle('on', v); flagBtn.setAttribute('aria-pressed', String(v)); }

      function placeOnce(safe) {
        mine.fill(0);
        const zone = ctx.tune('zone'), sr = (safe / W) | 0, sc = safe % W, avoid = new Set([safe]);
        for (let dr = -zone; dr <= zone; dr++) for (let dc = -zone; dc <= zone; dc++) {
          const rr = sr + dr, cc = sc + dc;
          if (rr >= 0 && rr < H && cc >= 0 && cc < W) avoid.add(rr * W + cc);
        }
        let pool = ctx.range(total).filter((i) => !avoid.has(i) && !hole[i]);
        if (pool.length < M) pool = ctx.range(total).filter((i) => i !== safe && !hole[i]);
        ctx.shuffle(pool).slice(0, M).forEach((i) => (mine[i] = 1));
        for (let i = 0; i < total; i++) num[i] = hole[i] ? 0 : nb(i).reduce((s, j) => s + mine[j], 0);
      }
      function placeMines(safe) {
        placeOnce(safe);
        if (fair) {
          for (let k = 0; k < 300 && !solvable(safe); k++) placeOnce(safe);
        }
        placed = true;
      }
      // Solves the field with logic only (single-cell rules and subsets) from the first cell.
      function solvable(start) {
        const st = new Uint8Array(total); // 0 unknown, 1 open, 2 mine
        let known = 0;
        const openAt = (k0) => {
          const stack = [k0];
          while (stack.length) {
            const k = stack.pop();
            if (st[k]) continue;
            st[k] = 1; known++;
            if (!num[k]) for (const j of nb(k)) if (!st[j]) stack.push(j);
          }
        };
        openAt(start);
        const nbs = ctx.range(total).map((i) => (hole[i] ? [] : nb(i)));
        let changed = true;
        while (changed && known < safeTotal) {
          changed = false;
          const front = [];
          for (let i = 0; i < total; i++) {
            if (st[i] !== 1 || !num[i]) continue;
            const U = nbs[i].filter((j) => !st[j]);
            if (!U.length) continue;
            const rem = num[i] - nbs[i].filter((j) => st[j] === 2).length;
            if (rem === 0) { U.forEach((j) => { if (!st[j]) { openAt(j); changed = true; } }); }
            else if (rem === U.length) { U.forEach((j) => { st[j] = 2; }); changed = true; }
            else front.push([i, U, rem]);
          }
          if (changed) continue;
          for (let a = 0; a < front.length && !changed; a++) {
            const [ia, Ua, ra] = front[a], sa = new Set(Ua);
            for (let b = 0; b < front.length; b++) {
              if (a === b) continue;
              const [ib, Ub, rb] = front[b];
              if (Math.abs(((ia / W) | 0) - ((ib / W) | 0)) > 2 || Math.abs((ia % W) - (ib % W)) > 2) continue;
              if (!Ua.every((j) => Ub.includes(j))) continue;
              const diff = Ub.filter((j) => !sa.has(j));
              if (!diff.length) continue;
              if (rb - ra === 0) { diff.forEach((j) => { if (!st[j]) openAt(j); }); changed = true; break; }
              if (rb - ra === diff.length) { diff.forEach((j) => { st[j] = 2; }); changed = true; break; }
            }
          }
        }
        return known >= safeTotal;
      }

      function paint(i) {
        const b = cells[i];
        if (hole[i]) { b.className = 'void' + (i === cur ? ' cur' : ''); return; }
        if (open[i]) {
          b.className = 'open' + (num[i] ? ' n' + num[i] : '');
          b.textContent = num[i] ? String(num[i]) : '';
          b.setAttribute('aria-label', num[i] ? T(num[i] + (num[i] === 1 ? ' mine nearby' : ' mines nearby'), num[i] + ' mijnen in de buurt') : T('Empty', 'Leeg'));
        } else if (flag[i]) {
          b.className = 'flag'; b.innerHTML = FLAG; b.setAttribute('aria-label', T('Flag', 'Vlag'));
        } else { b.className = ''; b.textContent = ''; b.setAttribute('aria-label', T('Closed', 'Dicht')); }
        if (i === cur) b.classList.add('cur');
      }

      function reveal(i) {
        if (over || flag[i] || hole[i]) return;
        if (!placed) { placeMines(i); timer.start(); }
        else if (made && !timer.running) timer.start();
        if (open[i]) return chord(i);
        if (mine[i]) return lose(i);
        // flood fill
        const stack = [i];
        let n = 0;
        while (stack.length) {
          const k = stack.pop();
          if (open[k] || flag[k]) continue;
          open[k] = 1; opened++; n++;
          paint(k);
          if (n > 1) cells[k].style.animationDelay = Math.min(220, n * 4) + 'ms';
          if (!num[k]) for (const j of nb(k)) if (!open[j] && !mine[j]) stack.push(j);
        }
        ctx.tone(n > 1 ? 520 : 680, 0.04, 'sine', 0.03);
        ctx.tutorialStep('open');
        checkWin();
      }

      function chord(i) {
        if (!num[i]) return;
        const around = nb(i);
        const f = around.filter((j) => flag[j]).length;
        const closed = around.filter((j) => !open[j] && !flag[j]);
        if (f !== num[i] || !closed.length) { if (closed.length) { cells[i].classList.remove('shake'); void cells[i].offsetWidth; cells[i].classList.add('shake'); } return; }
        const hit = closed.find((j) => mine[j]);
        if (hit != null) return lose(hit);
        closed.forEach((j) => { if (!open[j]) reveal(j); });
      }

      function toggleFlag(i) {
        if (over || open[i] || hole[i]) return;
        flag[i] ^= 1; flags += flag[i] ? 1 : -1; if (flag[i]) { flagsUsed++; ctx.tutorialStep('flag'); }
        paint(i);
        bar.set('m', M - flags);
        ctx.vibrate(12); ctx.tone(flag[i] ? 900 : 600, 0.04, 'triangle', 0.03);
      }

      let flagsUsed = 0;
      function countOpened() { ctx.setStat('opened', ctx.stat('opened', 0) + opened); }
      function checkWin() {
        if (over || opened !== safeTotal) return;
        over = true; timer.stop(); board.classList.add('won');
        for (let i = 0; i < total; i++) if (mine[i] && !flag[i]) { flag[i] = 1; paint(i); }
        bar.set('m', 0);
        const t = Math.max(1, timer.get());
        countOpened();
        const sh = ctx.stat('shapes', []);
        if (shape !== 'rect' && !sh.includes(shape)) ctx.setStat('shapes', sh.concat(shape));
        if (fair) ctx.setStat('noguess', ctx.stat('noguess', 0) + 1);
        const where = custom || made ? label : T(label, 'niveau ' + label.toLowerCase());
        ctx.timeout(() => ctx.finish({ win: true, score: t, title: T('Field cleared', 'Veld geruimd'), text: T('All mines avoided on ' + where + (shape !== 'rect' ? ', on a ' + SHAPES[shape].toLowerCase() : '') + '.', 'Alle mijnen ontweken in ' + where + (shape !== 'rect' ? ', op een ' + SHAPES[shape].toLowerCase() : '') + '.'), data: { flags: flagsUsed, mines: M, mode, shape }, stats: [[T('Time', 'Tijd'), ctx.fmtTime(t)], [T('Field', 'Veld'), W + '×' + H], [T('Mines', 'Mijnen'), M]] }), 350);
      }
      function timeUp() {
        over = true; timer.stop(); board.classList.add('lost');
        for (let k = 0; k < total; k++) if (mine[k] && !flag[k]) { cells[k].className = 'mine'; cells[k].innerHTML = MINE; }
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        countOpened();
        ctx.timeout(() => ctx.finish({ win: false, title: T("Time's up", 'Tijd is om'), text: T((safeTotal - opened) + ' safe squares to go.', 'Nog ' + (safeTotal - opened) + ' veilige vakjes te gaan.'), data: { mode, shape }, stats: [[T('Opened', 'Geopend'), Math.round((opened / safeTotal) * 100) + '%']] }), 900);
      }

      function lose(i) {
        over = true; timer.stop();
        board.classList.add('lost');
        for (let k = 0; k < total; k++) {
          if (mine[k] && !flag[k]) { cells[k].className = 'mine'; cells[k].innerHTML = MINE; }
          else if (!mine[k] && flag[k]) cells[k].classList.add('wrong');
        }
        cells[i].className = 'boom'; cells[i].innerHTML = MINE;
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        const left = safeTotal - opened;
        countOpened();
        ctx.timeout(() => ctx.finish({ win: false, title: T('Boom', 'Boem'), text: T('You hit a mine. ' + left + (left === 1 ? ' safe square to go.' : ' safe squares to go.'), 'Je raakte een mijn. Nog ' + left + ' veilige vakjes te gaan.'), data: { mode, shape }, stats: [[T('Time', 'Tijd'), ctx.fmtTime(timer.get())], [T('Opened', 'Geopend'), Math.round((opened / safeTotal) * 100) + '%']] }), 1100);
      }

      function act(i, asFlag) {
        if (hole[i]) return;
        if (asFlag) { if (!open[i]) toggleFlag(i); else chord(i); }
        else reveal(i);
      }

      // pointer: tap = open (or flag in flag mode), long press = flag
      let press = null, lastLong = 0;
      const idx = (e) => { const b = e.target.closest('.ms > button'); return b ? +b.dataset.i : -1; };
      ctx.on(board, 'pointerdown', (e) => {
        if (e.button !== 0 || over) return;
        const i = idx(e); if (i < 0) return;
        const p = { i, x: e.clientX, y: e.clientY, long: false };
        p.t = setTimeout(() => { p.long = true; lastLong = performance.now(); if (!open[i]) toggleFlag(i); else chord(i); }, 450);
        press = p;
      });
      const cancel = () => { if (press) clearTimeout(press.t); press = null; };
      ctx.on(board, 'pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancel(); });
      ctx.on(board, 'pointercancel', cancel);
      ctx.on(board, 'pointerleave', cancel);
      ctx.on(board, 'pointerup', (e) => {
        if (!press) return;
        const p = press; cancel();
        if (p.long || idx(e) !== p.i) return;
        setCur(-1);
        act(p.i, flagMode);
      });
      ctx.on(board, 'contextmenu', (e) => { e.preventDefault(); if (performance.now() - lastLong < 1000) return; cancel(); const i = idx(e); if (i >= 0) act(i, true); });
      ctx.cleanup(cancel);

      function setCur(i) { const old = cur; cur = i; if (old >= 0) paint(old); if (i >= 0) paint(i); }
      ctx.keys((e) => {
        const d = { ArrowUp: -W, ArrowDown: W, ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (d) {
          e.preventDefault();
          if (cur < 0) return setCur(((H / 2) | 0) * W + ((W / 2) | 0));
          const r = (cur / W) | 0, c = cur % W;
          const nr = e.key === 'ArrowUp' ? (r + H - 1) % H : e.key === 'ArrowDown' ? (r + 1) % H : r;
          const nc = e.key === 'ArrowLeft' ? (c + W - 1) % W : e.key === 'ArrowRight' ? (c + 1) % W : c;
          setCur(nr * W + nc);
        } else if ((e.key === ' ' || e.key === 'Enter') && cur >= 0) { e.preventDefault(); act(cur, flagMode); }
        else if ((e.key === 'f' || e.key === 'F') && cur >= 0) act(cur, true);
      });

      if (made) {
        // the mines lie where the maker put them, and the start square is open from the beginning
        made.mines.forEach((i) => { mine[i] = 1; });
        for (let i = 0; i < total; i++) num[i] = hole[i] ? 0 : nb(i).reduce((s, j) => s + mine[j], 0);
        placed = true;
        const stack = [made.start];
        while (stack.length) {
          const k = stack.pop();
          if (open[k]) continue;
          open[k] = 1; opened++; paint(k);
          if (!num[k]) for (const j of nb(k)) if (!open[j] && !mine[j]) stack.push(j);
        }
      }
      root.append(...[bar, seg || modeSeg || shapeSeg ? h('div', { class: 'g-row' }, seg, modeSeg, shapeSeg) : null, wrap].filter(Boolean));
    },
  });
})();
