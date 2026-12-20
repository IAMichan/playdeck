/* Color Blast: tap a group of two or more touching blocks of one colour to pop it. Blocks fall down; in the free game
   empty columns slide together and the board never refills, in levels new blocks drop in from the top. Big groups
   leave a power-up behind: a rocket clears its row or column, a bomb the blocks around it.
   The rules are pure functions on a flat board, exposed as App.colorBlastRules for the tests (tests/color-blast.spec.mjs). */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- rules ----------
     A board is a flat list (index y * w + x, y = 0 at the top) of tiles or null:
     { id, k: 'b', c } a block of colour c · { id, k: 'r', d: 'h' | 'v' } a rocket · { id, k: 'm', big } a bomb ·
     { id, k: 'x', hp } a crate (levels): it falls like a block, never pops in a group and breaks when a group next to it
     pops or a blast hits it. */
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function group(b, w, h, i) {
    const t = b[i];
    if (!t || t.k !== 'b') return [];
    const seen = new Set([i]), st = [i];
    while (st.length) {
      const k = st.pop(), x = k % w, y = (k / w) | 0;
      for (const [dx, dy] of NB) {
        const xx = x + dx, yy = y + dy, j = yy * w + xx;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && !seen.has(j) && b[j] && b[j].k === 'b' && b[j].c === t.c) { seen.add(j); st.push(j); }
      }
    }
    return [...seen];
  }
  const isPower = (t) => !!t && (t.k === 'r' || t.k === 'm');
  /** Is there anything to tap: a power-up, or two touching blocks of one colour? */
  function hasMove(b, w, h) {
    for (let i = 0; i < b.length; i++) {
      const t = b[i];
      if (isPower(t)) return true;
      if (!t || t.k !== 'b') continue;
      const x = i % w;
      if (x + 1 < w && b[i + 1] && b[i + 1].k === 'b' && b[i + 1].c === t.c) return true;
      if (i + w < b.length && b[i + w] && b[i + w].k === 'b' && b[i + w].c === t.c) return true;
    }
    return false;
  }
  /** Tap cell i. Mutates b and returns null (nothing happens) or what happened:
      { popped: [{ id, k, c, i }], made: tile | null, fired: [{ k, i, d, big }], hits: [crate id], gained, size, cleared }.
      o: { refill: bool, colours, rnd(n), nextId(), power: group size for a rocket } */
  function tap(b, w, h, i, o) {
    const t = b[i];
    if (!t || t.k === 'x') return null;
    const clear = new Set(), hit = new Map(), fired = [], queue = [];
    let made = null, gained = 0, size = 0;
    const POW = o.power || 5;
    const hitCrate = (k) => { hit.set(k, (hit.get(k) || 0) + 1); };
    if (t.k === 'b') {
      const g = group(b, w, h, i);
      if (g.length < 2) return null;
      size = g.length;
      g.forEach((k) => clear.add(k));
      gained += size * (size - 1) * 5;
      if (size >= POW) {
        const xs = g.map((k) => k % w), ys = g.map((k) => (k / w) | 0);
        const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
        made = size >= POW + 4 ? { k: 'm', big: true } : size >= POW + 2 ? { k: 'm', big: false } : { k: 'r', d: bw >= bh ? 'h' : 'v' };
      }
      // crates next to the group take one hit each
      const near = new Set();
      g.forEach((k) => { const x = k % w, y = (k / w) | 0; for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy, j = yy * w + xx; if (xx >= 0 && yy >= 0 && xx < w && yy < h && b[j] && b[j].k === 'x') near.add(j); } });
      near.forEach(hitCrate);
    } else queue.push(i);
    const firedSet = new Set();
    while (queue.length) {
      const j = queue.shift(), p = b[j];
      if (!isPower(p) || firedSet.has(j)) continue;
      firedSet.add(j); clear.add(j);
      const x = j % w, y = (j / w) | 0, area = [];
      if (p.k === 'r') { for (let k = 0; k < (p.d === 'h' ? w : h); k++) area.push(p.d === 'h' ? y * w + k : k * w + x); }
      else { const r = p.big ? 2 : 1; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) area.push(yy * w + xx); } }
      fired.push({ k: p.k, i: j, d: p.d, big: !!p.big });
      for (const k of area) {
        const q = b[k];
        if (!q || k === j) continue;
        if (q.k === 'x') hitCrate(k);
        else if (isPower(q)) queue.push(k);
        else if (!clear.has(k)) { clear.add(k); gained += 10; }
      }
    }
    const popped = [];
    clear.forEach((k) => { const q = b[k]; popped.push({ id: q.id, k: q.k, c: q.c, i: k }); b[k] = null; });
    const hits = [];
    hit.forEach((n, k) => {
      const q = b[k];
      if (!q) return;
      q.hp -= n; hits.push(q.id);
      if (q.hp <= 0) { popped.push({ id: q.id, k: 'x', i: k }); b[k] = null; gained += 20; }
    });
    if (made) { made.id = o.nextId(); b[i] = made; }
    settle(b, w, h, o);
    return { popped, made, fired, hits, gained, size, cleared: !b.some(Boolean) };
  }
  /** Everything falls down; then empty columns slide together (no refill) or new blocks drop in (refill). */
  function settle(b, w, h, o) {
    for (let x = 0; x < w; x++) {
      const col = [];
      for (let y = h - 1; y >= 0; y--) if (b[y * w + x]) col.push(b[y * w + x]);
      for (let y = h - 1, k = 0; y >= 0; y--, k++) b[y * w + x] = col[k] || null;
    }
    if (!o.refill) {
      let to = 0;
      for (let x = 0; x < w; x++) {
        if (!b[(h - 1) * w + x]) continue; // an empty column (the bottom is the last to empty)
        if (to !== x) for (let y = 0; y < h; y++) { b[y * w + to] = b[y * w + x]; b[y * w + x] = null; }
        to++;
      }
      return;
    }
    for (let i = 0; i < b.length; i++) if (!b[i]) b[i] = { id: o.nextId(), k: 'b', c: o.rnd(o.colours) };
  }
  /** A fresh board of random blocks (and crates in levels) that has a move. */
  function fill(rnd, w, h, colours, nextId, crates) {
    const b = [];
    for (let i = 0; i < w * h; i++) b.push({ id: nextId(), k: 'b', c: rnd(colours) });
    // crates in the lower half, never side by side or above each other (so a group can always reach one), as far as they fit
    const spots = [];
    for (let i = Math.floor(h / 2) * w; i < w * h; i++) spots.push(i);
    const crateAt = (i) => b[i] && b[i].k === 'x';
    for (let n = 0; n < (crates || 0) && spots.length; n++) {
      const free = spots.filter((i) => { const x = i % w; return !(x > 0 && crateAt(i - 1)) && !(x + 1 < w && crateAt(i + 1)) && !crateAt(i - w) && !(i + w < w * h && crateAt(i + w)); });
      const from = free.length ? free : spots;
      const k = from[rnd(from.length)];
      spots.splice(spots.indexOf(k), 1);
      b[k] = { id: nextId(), k: 'x', hp: n % 3 === 2 ? 2 : 1 };
    }
    if (!hasMove(b, w, h)) { const k = b.findIndex((t, i) => t && t.k === 'b' && (i % w) + 1 < w && b[i + 1] && b[i + 1].k === 'b'); if (k >= 0) b[k + 1].c = b[k].c; }
    return b;
  }

  /* blocks: colour plus a symbol, so they read without colour vision too */
  const K = '#231F2A';
  const COLS = [
    ['#D6453D', '<circle cx="20" cy="20" r="7.5"/>', T('red circle', 'rood rondje'), T('circles', 'rondjes')],
    ['#3A78C9', '<rect x="13" y="13" width="14" height="14" rx="2"/>', T('blue square', 'blauw vierkantje'), T('squares', 'vierkantjes')],
    ['#4E9F5E', '<path d="M20 11.5l8.5 15h-17z"/>', T('green triangle', 'groen driehoekje'), T('triangles', 'driehoekjes')],
    ['#F2C641', '<path d="M20 10.5l2.9 6 6.6.8-4.9 4.5 1.3 6.6L20 25.2l-5.9 3.2 1.3-6.6-4.9-4.5 6.6-.8z"/>', T('yellow star', 'gele ster'), T('stars', 'sterren')],
    ['#7B5CC8', '<path d="M20 10.5l8.5 9.5-8.5 9.5-8.5-9.5z"/>', T('purple diamond', 'paarse ruit'), T('diamonds', 'ruiten')],
    ['#2E9C9A', '<path d="M20 11l7.8 4.5v9L20 29l-7.8-4.5v-9z"/>', T('teal hexagon', 'blauwgroene zeshoek'), T('hexagons', 'zeshoeken')],
  ];
  function tileSvg(t) {
    if (t.k === 'b') {
      const [col, sym] = COLS[t.c];
      return `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="2.5" y="4.5" width="35" height="34" rx="8" fill="${K}"/><rect x="2.5" y="2" width="35" height="34" rx="8" fill="${col}" stroke="${K}" stroke-width="2.4"/>` +
        `<g fill="rgba(35,31,42,.4)">${sym}</g><path d="M8.5 8.5h6" stroke="rgba(255,255,255,.7)" stroke-width="2.6" stroke-linecap="round"/></svg>`;
    }
    if (t.k === 'r') {
      const rot = t.d === 'h' ? 0 : 90;
      return `<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(${rot} 20 20)"><path d="M3 20l6-5v10z" fill="#F2C641" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M8 13.5h18c5 0 9 3 11 6.5-2 3.5-6 6.5-11 6.5H8z" fill="#FBF6EA" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="24" cy="20" r="3.2" fill="#3A78C9" stroke="${K}" stroke-width="2"/>` +
        `<path d="M10 13.5l-3-5h7l4 5M10 26.5l-3 5h7l4-5" fill="#D6453D" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M36 9l2-2M36 31l2 2M2 9l-1-2M2 31l-1 2" stroke="${K}" stroke-width="2" stroke-linecap="round"/></g></svg>`;
    }
    if (t.k === 'm') {
      const r = t.big ? 13.5 : 11.5;
      return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="19" cy="23" r="${r}" fill="#3B3A4A" stroke="${K}" stroke-width="2.4"/><rect x="22.5" y="7.5" width="7" height="6" rx="1.5" transform="rotate(35 26 10.5)" fill="#8C8496" stroke="${K}" stroke-width="2"/>` +
        `<path d="M28 8c2-3 5-3 7-1" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/><path d="M35.5 4.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#F2C641" stroke="${K}" stroke-width="1.2"/>` +
        `<path d="M12.5 18.5a8 8 0 0 1 5-4" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.6" stroke-linecap="round"/>${t.big ? `<text x="19" y="28" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="900" font-size="12" fill="#F2C641">×2</text>` : ''}</svg>`;
    }
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="5" width="34" height="33" rx="5" fill="${K}"/><rect x="3" y="3" width="34" height="33" rx="5" fill="#D9A86C" stroke="${K}" stroke-width="2.4"/>` +
      `<path d="M3 13h34M3 26h34" stroke="#A8743F" stroke-width="2"/>${t.hp > 1 ? `<path d="M8 8l24 23M32 8L8 31" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>` : `<path d="M8 8l24 23" stroke="#A8743F" stroke-width="2.6" stroke-linecap="round"/>`}<rect x="3" y="3" width="34" height="33" rx="5" fill="none" stroke="${K}" stroke-width="2.4"/></svg>`;
  }
  const tileName = (t) => (!t ? T('empty', 'leeg') : t.k === 'b' ? COLS[t.c][2] : t.k === 'r' ? (t.d === 'h' ? T('rocket, clears the row', 'raket, ruimt de rij op') : T('rocket, clears the column', 'raket, ruimt de kolom op'))
    : t.k === 'm' ? (t.big ? T('big bomb', 'grote bom') : T('bomb', 'bom')) : t.hp > 1 ? T('strong crate', 'sterke krat') : T('crate', 'krat'));

  /* ---------- levels ----------
     Every level: an 8 × 9 board that refills, a fixed number of moves and a goal: blocks of one, two or three colours to
     collect, and from world two crates to break. Measured with a bot that pops the biggest group of a colour it still
     needs: it passes every level with moves to spare; a person who saves up for power-ups does better. */
  const LV = [
    // [colours, moves, [[colour, count], ...], crates]
    [4, 20, [[0, 22]], 0], [4, 20, [[1, 26]], 0], [4, 22, [[2, 18], [3, 18]], 0], [4, 22, [[0, 32]], 0], [5, 22, [[4, 24]], 0],
    [5, 22, [[1, 18], [2, 18]], 0], [5, 24, [[3, 30]], 0], [5, 24, [[0, 14], [4, 14], [1, 14]], 0], [5, 24, [[2, 30]], 0], [5, 25, [[0, 22], [3, 22]], 0],
    [4, 22, [], 6], [4, 22, [[1, 18]], 6], [5, 24, [], 10], [5, 24, [[2, 20]], 8], [5, 25, [[0, 16], [4, 16]], 6],
    [5, 26, [], 13], [5, 26, [[3, 22]], 10], [5, 26, [[1, 16], [2, 16]], 10], [5, 28, [], 16], [5, 28, [[0, 22]], 14],
    [6, 24, [[5, 20]], 0], [6, 26, [[0, 14], [1, 14]], 5], [6, 26, [], 9], [6, 26, [[2, 20]], 8], [6, 28, [[3, 12], [4, 12], [5, 12]], 5],
    [6, 28, [], 12], [6, 28, [[0, 20]], 8], [6, 30, [[1, 18], [5, 18]], 10], [6, 30, [], 14], [6, 32, [[2, 18], [4, 18]], 10],
  ];
  function levelCfg(o) {
    const parts = [];
    if (o.col.length) parts.push(T('Collect ', 'Verzamel ') + o.col.map(([c, n]) => n + ' ' + COLS[c][3]).join(T(' and ', ' en ')));
    if (o.crates) parts.push(T('Break ' + o.crates + ' crates', 'Breek ' + o.crates + ' kratten'));
    const t3 = Math.max(2, Math.round(o.moves * 0.3)), t2 = Math.max(1, Math.round(o.moves * 0.12));
    return {
      options: o,
      goal: parts.join(' · ') + T(' in ' + o.moves + ' moves', ' in ' + o.moves + ' zetten'),
      stars: (r) => { if (!r.win) return 0; const left = (r.data && r.data.left) || 0; return left >= t3 ? 3 : left >= t2 ? 2 : 1; },
      starsText: T('Stars: 3★ with ' + t3 + ' moves left · 2★ with ' + t2 + ' left', 'Sterren: 3★ met ' + t3 + ' zetten over · 2★ met ' + t2 + ' over'),
    };
  }
  function blastLevel(n) {
    const [colours, moves, col, crates] = LV[n - 1] || LV[0];
    return levelCfg({ colours, moves, col: col.map((g) => g.slice()), crates });
  }
  /** Endless level k: one colour, two colours, crates, or crates and a colour in turn; asks a little more each time. */
  function blastEndless(k) {
    const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 30)), a = (k * 5) % 6, b = (k * 5 + 3) % 6;
    const o = { colours: 6, moves: up(30, 24), col: [], crates: 0 };
    switch ((k - 1) % 4) {
      case 0: o.col = [[a, up(26, 34)]]; break;
      case 1: o.col = [[a, up(18, 24)], [b, up(18, 24)]]; break;
      case 2: o.crates = up(12, 18); break;
      default: o.crates = up(7, 12); o.col = [[a, up(14, 20)]];
    }
    return levelCfg(o);
  }

  const TUNE = [
    { key: 'cols', name: T('Columns', 'Kolommen'), min: 5, max: 12, step: 1, def: 9, restart: true },
    { key: 'rows', name: T('Rows', 'Rijen'), min: 5, max: 12, step: 1, def: 10, restart: true },
    { key: 'colours', name: T('Colours', 'Kleuren'), desc: T('Fewer colours make bigger groups.', 'Met minder kleuren maak je grotere groepen.'), min: 2, max: 6, step: 1, def: 4, restart: true },
    { key: 'power', name: T('Rocket at', 'Raket vanaf'), desc: T('How big a group must be to leave a rocket; two more makes a bomb.', 'Hoe groot een groep moet zijn voor een raket; twee meer geeft een bom.'), min: 3, max: 9, step: 1, def: 5, fmt: (v) => T(v + ' blocks', v + ' blokken') },
  ];

  const css = `
  .cb-wrap { width: min(100%, 440px); display: flex; flex-direction: column; gap: 12px; align-items: center; }
  .cb { --cb-sh: var(--ill-shadow); --g: clamp(5px, 1.6vw, 8px); position: relative; width: 100%; box-sizing: border-box; border-radius: 16px; border: 2px solid var(--ill-ink); padding: var(--g); overflow: hidden;
    background: linear-gradient(180deg, #2B3A5C, var(--p-navy)); box-shadow: 0 4px 0 var(--cb-sh), inset 0 -4px 0 rgba(0, 0, 0, .25); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .cb { --cb-sh: rgba(0, 0, 0, .6); }
  .cb-in { position: relative; width: 100%; }
  .cb-t { position: absolute; left: 0; top: 0; width: calc(100% / var(--w)); height: calc(100% / var(--h)); transform: translate(calc(var(--x) * 100%), calc(var(--y) * 100%)); transition: transform var(--fd, .2s) cubic-bezier(.4, 0, .9, .6); pointer-events: none; }
  .cb-t.still { transition: none; }
  .cb-t svg { position: absolute; inset: 4%; width: 92%; height: 92%; overflow: visible; }
  .cb-t.pop svg { animation: cb-pop .2s ease-in forwards; }
  .cb-t.born svg { animation: pop .25s var(--ease); }
  .cb-t.hurt svg { animation: cb-shake .25s; }
  .cb-t.lit svg { filter: brightness(1.18) drop-shadow(0 0 4px rgba(255, 255, 255, .9)); }
  @keyframes cb-pop { 0% { transform: scale(1.12); filter: brightness(1.7); } 100% { transform: scale(0); opacity: 0; } }
  @keyframes cb-shake { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
  .cb-hit { position: absolute; inset: 0; display: grid; z-index: 2; }
  .cb-hit button { border: 0; margin: 0; padding: 0; background: transparent; cursor: pointer; border-radius: 8px; -webkit-tap-highlight-color: transparent; }
  .cb-hit button:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: -3px; }
  .cb-beam { position: absolute; z-index: 3; pointer-events: none; background: linear-gradient(90deg, transparent, #fff 30%, #FFF3B0 50%, #fff 70%, transparent); animation: cb-fade .32s ease-out forwards; }
  .cb-beam.v { background: linear-gradient(180deg, transparent, #fff 30%, #FFF3B0 50%, #fff 70%, transparent); }
  .cb-boom { position: absolute; z-index: 3; pointer-events: none; border-radius: 50%; background: radial-gradient(circle, #fff 0 20%, rgba(255, 220, 120, .8) 45%, transparent 70%); animation: cb-boom .35s ease-out forwards; }
  @keyframes cb-fade { to { opacity: 0; } }
  @keyframes cb-boom { 0% { transform: scale(.3); opacity: 1; } 100% { transform: scale(1.2); opacity: 0; } }
  .cb-fx { position: absolute; z-index: 4; pointer-events: none; transform: translate(-50%, -50%); font: 850 clamp(16px, 5vw, 22px) var(--round); color: #fff; white-space: nowrap;
    text-shadow: 0 2px 0 var(--ill-ink), 2px 0 0 var(--ill-ink), -2px 0 0 var(--ill-ink), 0 -2px 0 var(--ill-ink); animation: cb-up .8s ease-out forwards; }
  .cb-fx.big { font-size: clamp(22px, 7vw, 30px); color: var(--p-yellow); }
  @keyframes cb-up { 0% { opacity: 0; margin-top: 8px; } 20% { opacity: 1; } 100% { opacity: 0; margin-top: -40px; } }
  .cb-goal { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; font: 800 14px var(--round); color: var(--ink); }
  .cb-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 5px; border-radius: 99px; border: 2px solid var(--line-2); background: var(--surface-2); font-variant-numeric: tabular-nums; }
  .cb-chip.done { border-color: var(--ok); }
  .cb-chip svg { width: 24px; height: 24px; }
  .cb-hint { font-size: 12.5px; color: var(--muted); text-align: center; }
  @media (prefers-reduced-motion: reduce) { .cb-t { transition: none; } .cb-t.pop svg, .cb-t.born svg, .cb-t.hurt svg { animation: none; } .cb-t.pop { opacity: 0; } }
  `;

  const O = 'stroke="#231F2A" stroke-width="2" stroke-linejoin="round"';
  const blk = (x, y, col, sym) => `<rect x="${x}" y="${y + 2}" width="12" height="12" rx="3" fill="#231F2A"/><rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${col}" ${O}/><g transform="translate(${x - 0.8} ${y - 0.8}) scale(.34)" fill="rgba(35,31,42,.4)">${sym}</g>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="42" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    blk(6, 26, '#D6453D', COLS[0][1]) + blk(18, 26, '#F2C641', COLS[3][1]) + blk(30, 26, '#4E9F5E', COLS[2][1]) + blk(6, 14, '#4E9F5E', COLS[2][1]) + blk(30, 14, '#D6453D', COLS[0][1]) +
    '<path d="M24 20.5l2.2-5.2 1.3 4.1 4.3-2.6-1.9 4.5 4.6.9-4.5 1.9 2.6 4.3-4.1-1.3-1.1 4.7-2.1-4.4-3.3 3.4.6-4.8-4.8-.6 4.4-2.1-3.6-3.2 4.7.5z" fill="#F2C641" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
    `<path d="M10 9h7" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round"/>`;

  App.colorBlastRules = { group, hasMove, tap, settle, fill };

  App.register({
    id: 'color-blast',
    name: T('Color Blast', 'Kleurknaller'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Tap groups of coloured blocks to pop them; big groups leave rockets and bombs behind.', 'Tik groepen gekleurde blokken weg; grote groepen laten raketten en bommen achter.'),
    tags: 'blocks colours pop collapse groups rockets bombs blokken kleuren knallen groepen same game toon blast',
    icon: '<rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/><rect x="3" y="3" width="8" height="8" rx="2"/><path d="M17 3v3M17 9v1.5M13.5 6.5h-1.5M22 6.5h-1.5M14.5 4l1 1M19.5 9l-1-1"/>',
    art,
    score: { unit: 'points', better: 'max' },
    daily: true,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v != null ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a block', 'Kies een blok') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a group', 'Tik op een groep'), do: T('Pop the group or set off the power-up', 'Laat de groep knallen of zet de krachtsteen af') },
    ],
    help: T(`<p>Tap a group of <b>two or more</b> touching blocks of the same colour (each colour has its own symbol) to pop it. Blocks above fall down, and empty columns slide together.</p>
      <p>Big groups leave a power-up where you tapped: <b>5 blocks</b> make a <b>rocket</b> that clears its row or column, <b>7</b> make a <b>bomb</b> that clears the blocks around it, and <b>9</b> a big bomb. Tap a power-up to set it off; it sets off other power-ups it hits.</p>
      <p>The bigger the group, the more points: a group of n blocks is worth n × (n − 1) × 5. The game is over when no group is left; clearing the whole board gives a bonus of 1,000.</p>
      <h3>Levels</h3><p>Collect blocks of the colours shown and break every <b>crate</b> within the moves you have. A crate breaks when a group next to it pops or a blast hits it; crossed crates need two hits. New blocks drop in from the top. The more moves you have left, the more stars.</p>`,
    `<p>Tik op een groep van <b>twee of meer</b> aanrakende blokken van dezelfde kleur (elke kleur heeft een eigen symbool) om hem te laten knallen. Blokken erboven vallen naar beneden en lege kolommen schuiven tegen elkaar aan.</p>
      <p>Grote groepen laten een krachtsteen achter waar je tikte: <b>5 blokken</b> geven een <b>raket</b> die zijn rij of kolom leegmaakt, <b>7</b> een <b>bom</b> die de blokken eromheen opruimt, en <b>9</b> een grote bom. Tik op een krachtsteen om hem af te zetten; hij zet andere krachtstenen die hij raakt ook af.</p>
      <p>Hoe groter de groep, hoe meer punten: een groep van n blokken is n × (n − 1) × 5 waard. Het spel is voorbij als er geen groep meer is; een helemaal leeg bord geeft 1.000 bonuspunten.</p>
      <h3>Levels</h3><p>Verzamel blokken van de getoonde kleuren en breek elke <b>krat</b> binnen je zetten. Een krat breekt als er een groep naast knalt of een ontploffing hem raakt; kratten met een kruis moeten twee keer geraakt worden. Nieuwe blokken vallen er van boven in. Hoe meer zetten je overhoudt, hoe meer sterren.</p>`),
    levels: {
      count: LV.length,
      get: blastLevel,
      endless: (k) => blastEndless(k),
      worlds: [[T('Paint box', 'Verfdoos'), 1], [T('Crate yard', 'Krattenwerf'), 11], [T('Rainbow', 'Regenboog'), 21]],
    },
    achievements: [
      { id: 'clear', name: T('Clean board', 'Schoon bord'), desc: T('Pop every block in the free game.', 'Laat in het vrije spel elk blok knallen.'), icon: 'trophy', test: (e) => e.data && e.data.cleared },
      { id: 'big15', name: T('Big bang', 'Oerknal'), desc: T('Pop a group of 15 blocks.', 'Laat een groep van 15 blokken knallen.'), icon: 'bolt', test: (e) => e.data && e.data.biggest >= 15 },
      { id: 'chain3', name: T('Chain reaction', 'Kettingreactie'), desc: T('Set off three power-ups with one tap.', 'Zet met één tik drie krachtstenen af.'), icon: 'flame', test: (e) => e.data && e.data.maxFired >= 3 },
      { id: 'lv30', name: T('Rainbow master', 'Regenboogmeester'), desc: T('Pass level 30.', 'Haal level 30.'), icon: 'crown', test: (e) => e.mode === 'level' && e.win && e.level === 30 },
    ],
    tutorial: {
      seed: 3,
      steps: [
        { target: '.cb', text: T('Blocks of one colour that touch form a group. Every colour has its own symbol.', 'Blokken van één kleur die elkaar raken vormen een groep. Elke kleur heeft een eigen symbool.') },
        { target: '.cb', waitFor: 'pop', text: T('Tap a group of two or more to pop it.', 'Tik op een groep van twee of meer om hem te laten knallen.') },
        { text: T('Groups of five or more leave a rocket or a bomb. Tap it to set it off. Big groups score the most!', 'Groepen van vijf of meer laten een raket of bom achter. Tik erop om hem af te zetten. Grote groepen scoren het meest!') },
      ],
    },
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const W = lvl ? 8 : ctx.tune('cols'), H = lvl ? 9 : ctx.tune('rows');
      const CN = lvl ? Math.max(3, Math.min(6, +ctx.option('colours', 5))) : ctx.tune('colours');
      const goalCol = lvl ? (ctx.option('col', []) || []).filter((g) => Array.isArray(g) && g[0] < CN) : [];
      const CRATES = lvl ? +ctx.option('crates', 0) : 0;
      const MOVES = lvl ? +ctx.option('moves', 25) : 0;
      let nid = 1;
      const nextId = () => nid++;
      const opt = { refill: lvl, colours: CN, rnd: ctx.rand, nextId, power: lvl ? 5 : ctx.tune('power') };
      const b = fill(ctx.rand, W, H, CN, nextId, CRATES);
      const best = lvl ? 0 : ctx.best('score') || 0;
      const got = goalCol.map(() => 0);
      let score = 0, moves = 0, busy = false, over = false, biggest = 0, maxFired = 0, cratesLeft = b.filter((t) => t && t.k === 'x').length;

      const bar = lvl
        ? ctx.bar([{ key: 'm', label: T('Moves', 'Zetten'), value: MOVES, hl: true }, { key: 's', label: 'Score', value: 0 }])
        : ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'l', label: T('Blocks', 'Blokken'), value: W * H }, { key: 'b', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' }]);
      const inner = h('div', { class: 'cb-in', style: { '--w': W, '--h': H, aspectRatio: W + ' / ' + H } });
      const hits = ctx.range(W * H).map((i) => h('button', { type: 'button', 'data-i': i }));
      const hitLayer = h('div', { class: 'cb-hit', style: { gridTemplateColumns: `repeat(${W}, 1fr)`, gridTemplateRows: `repeat(${H}, 1fr)` } }, hits);
      inner.appendChild(hitLayer);
      const board = h('div', { class: 'cb board', role: 'group', 'aria-label': T('Blocks', 'Blokken') }, inner);
      const goalRow = lvl ? h('div', { class: 'cb-goal', 'aria-live': 'polite' }) : null;
      const newBtn = lvl ? ctx.btn(T('Start over', 'Opnieuw'), () => { if (!over) ctx.restart(); }, 'ghost', 'restart')
        : ctx.btn(T('New game', 'Nieuw spel'), () => { if (score && !over) end(T('Stopped', 'Gestopt')); else ctx.restart(); }, 'ghost', 'restart');
      root.append(bar, h('div', { class: 'cb-wrap' }, goalRow, board, h('div', { class: 'g-row' }, newBtn), h('div', { class: 'cb-hint' }, T('Tap a group of two or more blocks of one colour', 'Tik op een groep van twee of meer blokken van één kleur'))));

      // tiles on screen, by id
      const els = new Map();
      const place = (el, i, still) => { if (still) el.classList.add('still'); el.style.setProperty('--x', i % W); el.style.setProperty('--y', (i / W) | 0); };
      function make(t, i, fromY) {
        const el = h('div', { class: 'cb-t', html: tileSvg(t) });
        el.tile = t;
        if (fromY != null) { el.classList.add('still'); el.style.setProperty('--x', i % W); el.style.setProperty('--y', fromY); }
        else place(el, i);
        inner.insertBefore(el, hitLayer);
        els.set(t.id, el);
        return el;
      }
      b.forEach((t, i) => { if (t) make(t, i); });

      function sync() {
        // move every tile to its cell; new ones (refill) drop in from above
        const seen = new Set(), dropping = [], perCol = {};
        b.forEach((t, i) => {
          if (!t) return;
          seen.add(t.id);
          let el = els.get(t.id);
          const x = i % W, y = (i / W) | 0;
          if (!el) { perCol[x] = (perCol[x] || 0) + 1; el = make(t, i, y - H); dropping.push([el, i]); return; }
          if (el.tile !== t || el.dataset.hp !== String(t.hp || '')) { el.innerHTML = tileSvg(t); el.tile = t; el.dataset.hp = String(t.hp || ''); }
          const oy = +el.style.getPropertyValue('--y');
          el.style.setProperty('--fd', (0.12 + Math.max(0, y - oy) * 0.04) + 's');
          place(el, i);
        });
        requestAnimationFrame(() => requestAnimationFrame(() => dropping.forEach(([el, i]) => { el.classList.remove('still'); el.style.setProperty('--fd', (0.14 + H * 0.03) + 's'); place(el, i); })));
        els.forEach((el, id) => { if (!seen.has(id)) { el.remove(); els.delete(id); } });
        hits.forEach((btn, i) => {
          const x = i % W, y = (i / W) | 0, t = b[i];
          const g = t && t.k === 'b' ? group(b, W, H, i).length : 0;
          btn.setAttribute('aria-label', T('Row ' + (y + 1) + ', column ' + (x + 1), 'Rij ' + (y + 1) + ', kolom ' + (x + 1)) + ': ' + tileName(t) + (g > 1 ? T(', group of ' + g, ', groep van ' + g) : ''));
        });
      }
      function update() {
        if (lvl) { bar.set('m', Math.max(0, MOVES - moves)); bar.set('s', App.fmtNum(score)); renderGoal(); }
        else { bar.set('s', App.fmtNum(score)); bar.set('l', b.filter((t) => t && t.k === 'b').length); if (score > best && best) bar.set('b', App.fmtNum(score)); }
      }
      function renderGoal() {
        if (!goalRow) return;
        const chips = goalCol.map(([c, n], j) => h('span', { class: 'cb-chip' + (got[j] >= n ? ' done' : ''), title: COLS[c][3] }, h('span', { html: tileSvg({ k: 'b', c }) }), Math.min(got[j], n) + '/' + n));
        if (CRATES) chips.push(h('span', { class: 'cb-chip' + (!cratesLeft ? ' done' : ''), title: T('Crates', 'Kratten') }, h('span', { html: tileSvg({ k: 'x', hp: 1 }) }), String(cratesLeft)));
        goalRow.replaceChildren(...chips);
        goalRow.setAttribute('aria-label', T('Goal', 'Doel') + ': ' + goalCol.map(([c, n], j) => COLS[c][3] + ' ' + Math.min(got[j], n) + '/' + n).concat(CRATES ? [T('crates left ', 'kratten over ') + cratesLeft] : []).join(', '));
      }
      const goalMet = () => goalCol.every(([, n], j) => got[j] >= n) && !cratesLeft;

      const wait = (ms) => new Promise((res) => ctx.timeout(res, App.reducedMotion() ? 30 : ms));
      const pct = (i) => ({ x: ((i % W) + 0.5) / W * 100, y: (((i / W) | 0) + 0.5) / H * 100 });
      function fx(text, i, big) { const p = pct(i); const el = h('div', { class: 'cb-fx' + (big ? ' big' : ''), style: { left: Math.max(12, Math.min(88, p.x)) + '%', top: Math.max(6, p.y) + '%' } }, text); inner.appendChild(el); ctx.timeout(() => el.remove(), 820); }
      function blastFx(f) {
        const x = f.i % W, y = (f.i / W) | 0;
        let el;
        if (f.k === 'r') el = h('div', { class: 'cb-beam' + (f.d === 'v' ? ' v' : ''), style: f.d === 'h' ? { left: 0, right: 0, top: (y / H) * 100 + 1 + '%', height: 100 / H - 2 + '%' } : { top: 0, bottom: 0, left: (x / W) * 100 + 1 + '%', width: 100 / W - 2 + '%' } });
        else { const r = f.big ? 2 : 1; el = h('div', { class: 'cb-boom', style: { left: ((x - r) / W) * 100 + '%', top: ((y - r) / H) * 100 + '%', width: ((2 * r + 1) * 100) / W + '%', height: ((2 * r + 1) * 100) / H + '%' } }); }
        inner.appendChild(el); ctx.timeout(() => el.remove(), 380);
      }

      async function press(i) {
        if (busy || over) return;
        const before = b.slice();
        const res = tap(b, W, H, i, opt);
        if (!res) {
          const el = before[i] && els.get(before[i].id);
          if (el) { el.classList.remove('hurt'); void el.offsetWidth; el.classList.add('hurt'); }
          ctx.sfx.soft();
          return;
        }
        busy = true; moves++;
        ctx.tutorialStep('pop');
        // count what was collected
        res.popped.forEach((p) => { if (p.k === 'b') goalCol.forEach(([c], j) => { if (p.c === c) got[j]++; }); if (p.k === 'x') cratesLeft--; });
        score += res.gained;
        biggest = Math.max(biggest, res.size); maxFired = Math.max(maxFired, res.fired.length);
        // pop: the popped tiles shrink where they were, crates that took a hit shake
        res.fired.forEach(blastFx);
        res.popped.forEach((p) => { const el = els.get(p.id); if (el) el.classList.add('pop'); });
        res.hits.forEach((id) => { const el = els.get(id); if (el && b.some((t) => t && t.id === id)) { el.classList.remove('hurt'); void el.offsetWidth; el.classList.add('hurt'); } });
        if (res.made) { const el = make(res.made, i); el.classList.add('born'); }
        ctx.tone(res.fired.length ? 180 : 420 + Math.min(res.size, 12) * 40, res.fired.length ? 0.2 : 0.08, res.fired.length ? 'sawtooth' : 'triangle', res.fired.length ? 0.05 : 0.06);
        ctx.vibrate(res.fired.length ? [20, 30, 20] : 10);
        if (res.gained) fx('+' + App.fmtNum(res.gained), i, res.size >= 8 || res.fired.length > 1);
        update();
        await wait(210);
        res.popped.forEach((p) => { const el = els.get(p.id); if (el) { el.remove(); els.delete(p.id); } });
        sync();
        await wait(260 + H * 25);
        if (lvl && !hasMove(b, W, H)) await reshuffle();
        busy = false;
        check(res);
      }
      async function reshuffle() {
        ctx.toast(T('No groups left: shuffling', 'Geen groepen meer: schudden'));
        const spots = b.map((t, i) => (t && t.k === 'b' ? i : -1)).filter((i) => i >= 0);
        for (let n = 0; n < 60 && !hasMove(b, W, H); n++) {
          const cs = ctx.shuffle(spots.map((i) => b[i].c));
          spots.forEach((i, k) => { b[i].c = cs[k]; });
        }
        if (!hasMove(b, W, H) && spots.length > 1) b[spots[1]].c = b[spots[0]].c; // last resort (one colour left over)
        els.forEach((el) => { el.innerHTML = tileSvg(el.tile); });
        sync();
        await wait(250);
      }
      function check(res) {
        if (lvl) {
          if (goalMet()) return end(T('Goal reached', 'Doel gehaald'), true);
          if (moves >= MOVES) return end(T('Out of moves', 'Zetten op'), false);
          return;
        }
        if (res && res.cleared) { score += 1000; update(); return end(T('Board cleared!', 'Bord leeg!'), true, true); }
        if (!hasMove(b, W, H)) return end(T('No groups left', 'Geen groepen meer'), true);
      }
      function end(title, won, cleared) {
        if (over) return;
        over = true;
        const left = b.filter((t) => t && t.k === 'b').length;
        if (lvl) {
          if (!won) ctx.sfx.lose();
          const short = goalCol.map(([c, n], j) => (got[j] < n ? (n - got[j]) + ' ' + COLS[c][3] : '')).filter(Boolean).concat(cratesLeft ? [T(cratesLeft + ' crates', cratesLeft + ' kratten')] : []);
          ctx.finish({
            win: !!won, score, data: { left: MOVES - moves, biggest, maxFired },
            title, text: won ? T('With ' + (MOVES - moves) + ' moves to spare.', 'Met ' + (MOVES - moves) + ' zetten over.') : T('Still to go: ', 'Nog te gaan: ') + short.join(', ') + '.',
            stats: [['Score', App.fmtNum(score)], [T('Moves left', 'Zetten over'), MOVES - moves], [T('Biggest group', 'Grootste groep'), biggest]],
          });
          return;
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: score > 0 ? true : undefined, score, data: { cleared: !!cleared, biggest, maxFired, left },
          title: score > best && best ? T('New best', 'Nieuw record') : title,
          text: cleared ? T('Not a single block left. Brilliant!', 'Geen enkel blok meer over. Briljant!') : T(left + (left === 1 ? ' block was' : ' blocks were') + ' left.', 'Er bleven ' + left + (left === 1 ? ' blok' : ' blokken') + ' over.'),
          stats: [['Score', App.fmtNum(score)], [T('Blocks left', 'Blokken over'), left], [T('Biggest group', 'Grootste groep'), biggest]],
        });
      }

      // light up the group under the mouse
      let lit = [];
      const unlight = () => { lit.forEach((el) => el.classList.remove('lit')); lit = []; };
      function light(i) {
        unlight();
        if (busy || over) return;
        const g = group(b, W, H, i);
        if (g.length >= 2) lit = g.map((k) => els.get(b[k].id)).filter(Boolean);
        else if (isPower(b[i])) lit = [els.get(b[i].id)].filter(Boolean);
        lit.forEach((el) => el.classList.add('lit'));
      }
      ctx.on(hitLayer, 'click', (e) => { const btn = e.target.closest('button'); if (btn) { unlight(); press(+btn.dataset.i); } });
      ctx.on(hitLayer, 'pointermove', (e) => { if (e.pointerType !== 'mouse') return; const btn = e.target.closest('button'); if (btn) light(+btn.dataset.i); });
      ctx.on(hitLayer, 'pointerleave', unlight);
      ctx.input.grid(hitLayer, 'button', { cols: W, onMove: (el) => light(+el.dataset.i), activate: (el) => { unlight(); press(+el.dataset.i); } });

      sync(); update();
      if (!lvl && !hasMove(b, W, H)) ctx.timeout(() => end(T('No groups left', 'Geen groepen meer'), true), 300);
    },
  });
})(window.App);
