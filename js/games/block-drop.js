/* Block Drop: chunky toy blocks rain from a cloud into a 10×20 well. Steer them, turn them and fill whole rows to clear
   them. Seven shapes of four squares come from a shuffled bag of seven, with a ghost, a hold slot and three next
   pieces. Rotation uses the usual wall kicks, a piece on the ground waits a moment before it locks, and the rain gets
   faster every ten rows.
   The bag and the rubble come from their own generators seeded by ctx.rng, so daily challenges, duels and levels get
   the same pieces in the same order for everyone, however fast they play. */
(function (App) {
  'use strict';
  const T = App.T;

  const COLS = 10, ROWS = 20, HID = 2, TOT = ROWS + HID; // two hidden rows above the well where pieces appear
  const C = 26, WX = 8, WY = 26, PX = WX + COLS * C + 10, PW = 70, W = PX + PW + 8, H = WY + ROWS * C + 8;
  const INK = '#231F2A';
  const BLITZ = 120; // seconds in a Blitz round (and the daily challenge)

  /* ---------- the pieces ---------- */
  // types 1..7 in this order; 8 is rubble. Cells are [x, y] in a box of n×n, y pointing down (state 0 = spawn).
  const NAMES = 'IJLOSTZ';
  const BOX = { I: 4, J: 3, L: 3, O: 2, S: 3, T: 3, Z: 3 };
  const BASE = {
    I: [[0, 1], [1, 1], [2, 1], [3, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]],
    O: [[0, 0], [1, 0], [0, 1], [1, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]],
    Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  };
  // all four rotations: turning right maps (x, y) to (n - 1 - y, x) inside the box
  const SHAPES = [null];
  for (const k of NAMES) {
    const n = BOX[k], rots = [BASE[k]];
    for (let r = 1; r < 4; r++) rots.push(rots[r - 1].map(([x, y]) => [n - 1 - y, x]));
    SHAPES.push(k === 'O' ? [BASE.O, BASE.O, BASE.O, BASE.O] : rots);
  }
  const TYPE_I = 1, TYPE_O = 4, TYPE_T = 6, JUNK = 8;
  // wall kicks per turn (from state, to state): offsets tried in order, x right and y UP (as in the usual tables)
  const KICK = {
    '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '10': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '21': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '32': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '03': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  };
  const KICK_I = {
    '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '10': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '21': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '32': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '03': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  };

  /** The rules without any drawing: also what the tests check (wrap.bd.lib). */
  const lib = {
    COLS, ROWS, HID, TOT, NAMES,
    cells: (type, rot) => SHAPES[type][((rot % 4) + 4) % 4],
    emptyBoard: () => Array.from({ length: TOT }, () => new Array(COLS).fill(0)),
    /** One bag: the seven pieces in a shuffled order, from rng.next(). */
    bag(rng) {
      const a = [1, 2, 3, 4, 5, 6, 7];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    sequence(rng, n) { const out = []; while (out.length < n) out.push(...lib.bag(rng)); return out.slice(0, n); },
    fits(board, type, rot, x, y) {
      for (const [cx, cy] of lib.cells(type, rot)) {
        const bx = x + cx, by = y + cy;
        if (bx < 0 || bx >= COLS || by >= TOT) return false;
        if (by >= 0 && board[by][bx]) return false;
      }
      return true;
    },
    /** Turn piece p (dir 1 = right, -1 = left): the new { rot, x, y, kick } or null when every kick is blocked. */
    rotate(board, p, dir) {
      if (p.type === TYPE_O) return null;
      const to = (p.rot + (dir > 0 ? 1 : 3)) % 4;
      const kicks = (p.type === TYPE_I ? KICK_I : KICK)['' + p.rot + to];
      for (let i = 0; i < kicks.length; i++) {
        const x = p.x + kicks[i][0], y = p.y - kicks[i][1];
        if (lib.fits(board, p.type, to, x, y)) return { rot: to, x, y, kick: i };
      }
      return null;
    },
    dropY(board, p) { let y = p.y; while (lib.fits(board, p.type, p.rot, p.x, y + 1)) y++; return y; },
    fullRows(board) { const out = []; for (let r = 0; r < TOT; r++) if (board[r].every((v) => v)) out.push(r); return out; },
    /** Removes the rows (in place) and lets everything above come down. */
    removeRows(board, rows) {
      for (const r of rows.slice().sort((a, b) => a - b)) { board.splice(r, 1); board.unshift(new Array(COLS).fill(0)); }
    },
    /** How many of the four corners around a T piece's centre are taken (walls and floor count). */
    corners(board, x, y) {
      let n = 0;
      for (const [cx, cy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
        const bx = x + cx, by = y + cy;
        if (bx < 0 || bx >= COLS || by >= TOT || (by >= 0 && board[by][bx])) n++;
      }
      return n;
    },
    /** Points for a lock: lines cleared, T-spin or not, level, back-to-back already running, combo count after it. */
    points(lines, tspin, level, b2b, combo) {
      let base = tspin ? [400, 800, 1200, 1600][lines] : [0, 100, 300, 500, 800][lines];
      const hard = lines === 4 || (tspin && lines > 0);
      if (hard && b2b) base *= 1.5;
      let pts = base * level;
      if (lines > 0 && combo > 0) pts += 50 * combo * level;
      return { pts: Math.round(pts), hard };
    },
    /** Seconds per row at a level (1 at level 1, faster every level, the curve flattens at 20). */
    gravity: (level) => { const l = Math.max(1, Math.min(20, level)); return (0.8 - (l - 1) * 0.007) ** (l - 1); },
  };

  /* ---------- tune (docs/game-contract.md) ---------- */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Rain speed', 'Regensnelheid'), desc: T('How fast the blocks fall at every level.', 'Hoe snel de blokken vallen op elk level.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'lock', name: T('Lock delay', 'Vastzetvertraging'), desc: T('How long a block waits on the ground before it locks.', 'Hoe lang een blok op de grond wacht voor het vastzit.'), min: 0.2, max: 1, step: 0.05, def: 0.5, fmt: (v) => v.toFixed(2) + ' s' },
    { key: 'next', name: T('Next pieces shown', 'Volgende blokken in beeld'), min: 1, max: 5, step: 1, def: 3, restart: true },
    { key: 'soft', name: T('Soft drop speed', 'Snelheid zacht laten vallen'), desc: T('Rows per second while you hold down.', 'Rijen per seconde terwijl je omlaag vasthoudt.'), min: 5, max: 60, step: 1, def: 20, feel: true },
    { key: 'das', name: T('Slide delay', 'Schuifvertraging'), desc: T('How long you hold left or right before the block slides on its own.', 'Hoe lang je links of rechts vasthoudt voor het blok vanzelf doorschuift.'), min: 80, max: 300, step: 10, def: 160, feel: true, fmt: (v) => v + ' ms' },
    { key: 'arr', name: T('Slide speed', 'Schuifsnelheid'), desc: T('Time per square while sliding; 0 slides straight to the wall.', 'Tijd per vakje tijdens het schuiven; 0 schuift meteen tot de muur.'), min: 0, max: 80, step: 1, def: 33, feel: true, fmt: (v) => v + ' ms' },
    { key: 'drag', name: T('Drag sensitivity', 'Gevoeligheid slepen'), desc: T('How far a block moves for a drag on a touch screen.', 'Hoe ver een blok meegaat als je sleept op een touchscreen.'), min: 0.6, max: 1.6, step: 0.05, def: 1, feel: true, fmt: pct },
  ];

  /* ---------- levels: four worlds of ten, then endless ---------- */
  const KINDS = ['lines', 'lines', 'sprint', 'dig', 'lines', 'survive', 'blitz', 'dig', 'sprint', 'survive'];
  const ENDLESS = ['dig', 'sprint', 'survive', 'blitz', 'lines'];
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
  const byTime = (par, slow) => (r) => (r.data && r.data.t <= par ? 3 : r.data && r.data.t <= slow ? 2 : 1);
  function dropLevel(n, k) {
    const G = App.levels;
    const kind = k ? G.cycle(k, ENDLESS) : KINDS[(n - 1) % 10];
    const d = k ? G.grow(k, 4, 7, 30) : Math.floor((n - 1) / 10) + ((n - 1) % 10) / 10; // 0 … 3.9, endless 4 → 7
    const sp = Math.min(10, 1 + Math.round(d * 1.8)), calm = Math.min(6, 1 + Math.round(d));
    const o = { mode: kind };
    let goal, stars, starsText;
    if (kind === 'lines') {
      o.sp = sp; o.n = 8 + Math.round(d * 4);
      const par = o.n * 6;
      goal = T(`Clear ${o.n} rows`, `Ruim ${o.n} rijen op`);
      stars = byTime(par, Math.round(par * 1.5));
      starsText = T(`Stars: 3★ within ${mmss(par)} · 2★ within ${mmss(par * 1.5)}`, `Sterren: 3★ binnen ${mmss(par)} · 2★ binnen ${mmss(par * 1.5)}`);
    } else if (kind === 'sprint') {
      o.sp = sp; o.n = 10 * Math.min(4, 1 + Math.floor(d)); o.t = Math.round(o.n * Math.max(5, 9 - d));
      const a = Math.round(o.t * 0.6), b = Math.round(o.t * 0.8);
      goal = T(`Sprint: ${o.n} rows within ${mmss(o.t)}`, `Sprint: ${o.n} rijen binnen ${mmss(o.t)}`);
      stars = byTime(a, b);
      starsText = T(`Stars: 3★ within ${mmss(a)} · 2★ within ${mmss(b)}`, `Sterren: 3★ binnen ${mmss(a)} · 2★ binnen ${mmss(b)}`);
    } else if (kind === 'dig') {
      o.sp = calm; o.rows = Math.min(12, 3 + Math.round(d * 1.6));
      const par = o.rows * 10;
      goal = T(`Dig away ${o.rows} rows of rubble`, `Graaf ${o.rows} rijen puin weg`);
      stars = byTime(par, Math.round(par * 1.6));
      starsText = T(`Stars: 3★ within ${mmss(par)} · 2★ within ${mmss(par * 1.6)}`, `Sterren: 3★ binnen ${mmss(par)} · 2★ binnen ${mmss(par * 1.6)}`);
    } else if (kind === 'survive') {
      o.sp = calm; o.t = 60 + Math.round(Math.min(d, 5) * 12); o.rows = Math.min(8, 2 + Math.round(d));
      o.rise = Math.max(4.5, Math.round((10 - d * 1.2) * 2) / 2);
      const a = Math.round(o.t / 8), b = Math.round(o.t / 14);
      goal = T(`Survive ${o.t} s of rising rubble`, `Overleef ${o.t} s stijgend puin`);
      stars = (r) => (r.data && r.data.lines >= a ? 3 : r.data && r.data.lines >= b ? 2 : 1);
      starsText = T(`Stars: 3★ with ${a} rows cleared · 2★ with ${b}`, `Sterren: 3★ met ${a} rijen opgeruimd · 2★ met ${b}`);
    } else {
      o.sp = sp; o.t = 90; o.target = Math.round(sp * (8 + d * 3)) * 100;
      goal = T(`Score ${o.target} points within ${o.t} s`, `Haal ${o.target} punten binnen ${o.t} s`);
      stars = byTime(50, 70);
      starsText = T('Stars: 3★ within 50 s · 2★ within 70 s', 'Sterren: 3★ binnen 50 s · 2★ binnen 70 s');
    }
    return { options: o, goal, stars, starsText };
  }

  /* ---------- drawing helpers ---------- */
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  const PAL = [null, '#47B8D6', '#3A78C9', '#EE8E33', '#F2C641', '#4E9F5E', '#7B5CC8', '#D6453D', '#A39DA8'];
  /** The mark on every square of a shape, so the shapes never rest on colour alone. */
  function mark(g, type, cx, cy, s) {
    const u = s * 0.14;
    g.strokeStyle = 'rgba(35, 31, 42, .45)'; g.fillStyle = 'rgba(35, 31, 42, .45)';
    g.lineWidth = Math.max(1, s * 0.09); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    if (type === 1) { g.moveTo(cx - u, cy); g.lineTo(cx + u, cy); g.stroke(); }
    else if (type === 2) { g.arc(cx, cy, u, 0, 7); g.stroke(); }
    else if (type === 3) { g.moveTo(cx - u, cy); g.lineTo(cx + u, cy); g.moveTo(cx, cy - u); g.lineTo(cx, cy + u); g.stroke(); }
    else if (type === 4) { g.arc(cx, cy, u * 0.7, 0, 7); g.fill(); }
    else if (type === 5) { g.moveTo(cx - u, cy + u * 0.6); g.quadraticCurveTo(cx, cy - u * 1.6, cx + u, cy + u * 0.6); g.stroke(); }
    else if (type === 6) { g.moveTo(cx, cy - u); g.lineTo(cx + u, cy + u * 0.8); g.lineTo(cx - u, cy + u * 0.8); g.closePath(); g.stroke(); }
    else if (type === 7) { g.moveTo(cx - u, cy - u); g.lineTo(cx + u, cy + u); g.moveTo(cx + u, cy - u); g.lineTo(cx - u, cy + u); g.stroke(); }
    else { g.arc(cx - u * 0.8, cy - u * 0.4, u * 0.4, 0, 7); g.arc(cx + u * 0.7, cy + u * 0.5, u * 0.45, 0, 7); g.fill(); }
  }
  /** A chunky toy block: rounded, a darker edge underneath, an ink outline and a glint. */
  function paintBlock(g, x, y, s, type) {
    const lw = Math.max(1.4, s * 0.08), r = s * 0.24;
    g.save();
    rr(g, x + lw / 2, y + lw / 2, s - lw, s - lw, r); g.fillStyle = PAL[type]; g.fill(); g.clip();
    g.fillStyle = 'rgba(35, 31, 42, .26)'; g.fillRect(x, y + s * 0.76, s, s);
    g.restore();
    g.strokeStyle = INK; g.lineWidth = lw; rr(g, x + lw / 2, y + lw / 2, s - lw, s - lw, r); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .6)'; rr(g, x + s * 0.2, y + s * 0.16, s * 0.3, s * 0.13, s * 0.065); g.fill();
    mark(g, type, x + s / 2, y + s * 0.47, s);
  }
  function cloud(g, x, y, s) {
    const puffs = [[0, 0, 1], [0.9, -0.35, 1.2], [1.9, 0, 0.95], [1, 0.3, 1]];
    g.fillStyle = INK;
    for (const [dx, dy, r] of puffs) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s + 2, 0, 7); g.fill(); }
    g.fillStyle = '#FBF6EA';
    for (const [dx, dy, r] of puffs) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255, 255, 255, .9)'; g.beginPath(); g.arc(x + 0.7 * s, y - 0.6 * s, s * 0.3, 0, 7); g.fill();
  }

  const css = `
  .bd-wrap { max-width: min(400px, calc((100vh - 250px) * ${W} / ${H} + 20px)); min-width: min(100%, 250px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--p-blue); box-shadow: 0 4px 0 var(--bd-sh); --bd-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  .bd-wrap.with-pad { max-width: min(400px, calc((100vh - 420px) * ${W} / ${H} + 20px)); }
  [data-theme="dark"] .bd-wrap { --bd-sh: rgba(0, 0, 0, .6); }
  .bd-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 8px; }
  .bd-wrap .overlay { inset: 8px; border-radius: 8px; background: rgba(35, 31, 42, .3); backdrop-filter: none; }
  .bd-wrap .overlay > div { max-width: 82%; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 18px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .bd-wrap .overlay p { color: #5b5560; }
  .bd-pad { display: grid; grid-template-columns: repeat(4, minmax(0, 76px)); gap: 8px; justify-content: center; width: min(100%, 344px); --bd-sh: var(--ill-shadow); }
  [data-theme="dark"] .bd-pad { --bd-sh: rgba(0, 0, 0, .6); }
  .bd-pad[hidden] { display: none; }
  .bd-pad button { height: 46px; border: 2px solid var(--ill-ink); background: var(--p-cream); border-radius: 12px; color: var(--ill-ink); display: grid; place-items: center; cursor: pointer; touch-action: none; box-shadow: 0 4px 0 var(--bd-sh); transition: transform .06s, box-shadow .06s; font: inherit; font-weight: 800; font-size: 13px; }
  .bd-pad button:active, .bd-pad button.on { transform: translateY(3px); box-shadow: 0 1px 0 var(--bd-sh); }
  .bd-pad button svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
  .bd-pad .soft { grid-column: span 2; }
  .bd-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 360px; }
  @media (prefers-reduced-motion: reduce) { .bd-pad button { transition: none; } .bd-wrap .overlay > div { animation: none; } }
  `;

  App.register({
    id: 'block-drop',
    name: T('Block Drop', 'Blokkenregen'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Toy blocks rain from a cloud: turn them, slide them and fill whole rows to clear the well.', 'Speelgoedblokken regenen uit een wolk: draai ze, schuif ze en maak hele rijen vol om de put leeg te houden.'),
    tags: 'falling blocks stack rows lines puzzle rain bag hold sprint tetris',
    icon: '<path d="M4 4h15v5h-5v5H9V9H4z"/><path d="M4 20h16"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M9 15h30v11H29.5v11h-11V26H9z" fill="#C99A1F" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M9 12h30v11H29.5v11h-11V23H9z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M18.5 12v11M29.5 12v11M18.5 23h11" stroke="rgba(35,31,42,.35)" stroke-width="1.6"/>' +
      '<rect x="11.5" y="14.5" width="5" height="2.4" rx="1.2" fill="#fff" opacity=".75"/>' +
      '<path d="M14 4v4M24 3v5M34 4v4" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round"/>',
    help: T(`<p>Blocks of four squares rain into the well. Fill a whole row from wall to wall and it clears; the stack must not reach the cloud at the top.</p>
      <ul><li>Slide and turn each block before it lands. The see-through <b>ghost</b> shows where it will land.</li>
      <li><b>Soft drop</b> speeds it up; a <b>hard drop</b> slams it down at once. Both earn a few points.</li>
      <li><b>Hold</b> puts the block aside for later, once per block. The column on the right shows the next blocks; every seven blocks bring each shape once.</li>
      <li>More rows at once score more: 100, 300, 500, and 800 for four (a <b>Downpour</b>), times the level. Clear rows with block after block for a <b>combo</b>; two Downpours in a row are <b>back-to-back</b> and worth half as much again. A T-shape turned into a tight spot is a <b>T-spin</b>.</li>
      <li>Every ten rows the level goes up and the rain falls faster.</li></ul>
      <p><b>Marathon</b> lasts until the well is full; <b>Blitz</b> gives you two minutes. The <b>levels</b> have other goals: clear rows, sprint against the clock, dig through rubble or survive rubble that keeps rising. In <b>Zen</b> the well never fills up: the cloud clears the top for you.</p>`,
    `<p>Blokken van vier vakjes regenen de put in. Maak een hele rij vol van muur tot muur en hij verdwijnt; de stapel mag de wolk bovenin niet raken.</p>
      <ul><li>Schuif en draai elk blok voor het landt. De doorzichtige <b>schaduw</b> laat zien waar het terechtkomt.</li>
      <li>Met <b>zacht laten vallen</b> gaat het sneller; met <b>hard laten vallen</b> ligt het er meteen. Allebei leveren een paar punten op.</li>
      <li><b>Vasthouden</b> legt het blok opzij voor later, één keer per blok. De kolom rechts toont de volgende blokken; elke zeven blokken komt elke vorm één keer.</li>
      <li>Meer rijen tegelijk levert meer op: 100, 300, 500 en 800 voor vier (een <b>Stortbui</b>), keer het level. Ruim met blok na blok rijen op voor een <b>combo</b>; twee Stortbuien achter elkaar zijn <b>back-to-back</b> en de helft meer waard. Een T-vorm die je in een krap gat draait is een <b>T-spin</b>.</li>
      <li>Elke tien rijen gaat het level omhoog en valt de regen sneller.</li></ul>
      <p><b>Marathon</b> duurt tot de put vol is; <b>Blitz</b> geeft je twee minuten. De <b>levels</b> hebben andere doelen: rijen opruimen, een sprint tegen de klok, je door puin heen graven of puin overleven dat blijft stijgen. In <b>Zen</b> loopt de put nooit vol: de wolk ruimt de bovenkant voor je op.</p>`),
    controls: [
      { keys: ['Left', 'Right', 'A', 'D'], pad: 'dpad', touch: T('Drag left or right', 'Sleep naar links of rechts'), do: T('Slide the block', 'Blok schuiven') },
      { keys: ['Up', 'X', 'W'], pad: 'X', touch: T('Tap the right half', 'Tik op de rechterhelft'), do: T('Turn right', 'Rechtsom draaien') },
      { keys: ['Z'], pad: 'Y', touch: T('Tap the left half', 'Tik op de linkerhelft'), do: T('Turn left', 'Linksom draaien') },
      { keys: ['Down', 'S'], pad: 'dpad', touch: T('Drag down', 'Sleep omlaag'), do: T('Soft drop', 'Zacht laten vallen') },
      { keys: ['Space'], pad: 'A', touch: T('Flick down quickly', 'Veeg snel omlaag'), do: T('Hard drop', 'Hard laten vallen') },
      { keys: ['C', 'Shift'], pad: ['LB', 'RB'], touch: T('Swipe up or tap Hold', 'Veeg omhoog of tik op Vast'), do: T('Hold the block', 'Blok vasthouden') },
      { keys: ['P'], touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Pause', 'Pauze') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    zen: { hide: ['time'] },
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? v + T(' points', ' punten') : null; },
    css,
    tune: TUNE,
    levels: {
      count: 40,
      get: dropLevel,
      endless: (k, n) => dropLevel(n, k),
      worlds: [[T('Drizzle', 'Motregen'), 1], [T('Showers', 'Buien'), 11], [T('Downpour', 'Stortbui'), 21], [T('Thunderstorm', 'Onweer'), 31]],
    },
    achievements: [
      { id: 'quad', name: T('Downpour', 'Stortbui'), desc: T('Clear four rows with one block.', 'Ruim vier rijen op met één blok.'), icon: 'bolt', test: (e) => e.data && e.data.quads >= 1 },
      { id: 'b2b', name: T('Back to Back', 'Back-to-back'), desc: T('Clear four rows twice in a row.', 'Ruim twee keer achter elkaar vier rijen op.'), icon: 'starFill', test: (e) => e.data && e.data.b2b >= 1 },
      { id: 'tspin', name: T('Twist and Drop', 'Draaien en vallen'), desc: T('Clear a row with a T-spin.', 'Ruim een rij op met een T-spin.'), icon: 'restart', test: (e) => e.data && e.data.tspins >= 1 },
      { id: 'combo5', name: T('Chain Reaction', 'Kettingreactie'), desc: T('Make a combo of 5.', 'Maak een combo van 5.'), icon: 'chart', test: (e) => e.data && e.data.combo >= 5 },
      { id: 'lines100', name: T('Rain Maker', 'Regenmaker'), desc: T('Clear 100 rows in one Marathon.', 'Ruim 100 rijen op in één Marathon.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.data && e.data.lines >= 100 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const zen = !!ctx.zen;
      const mode = lvl ? ctx.option('mode', 'lines') : zen ? 'marathon' : ctx.option('mode', ctx.locked ? 'blitz' : 'marathon');
      const goalN = lvl ? ctx.option('n', 10) : 0, limit = lvl ? ctx.option('t', 90) : mode === 'blitz' ? BLITZ : 0;
      const startLv = lvl ? ctx.option('sp', 1) : 1;
      const junkRows = lvl ? ctx.option('rows', 0) : 0, rise = lvl ? ctx.option('rise', 8) : 0, target = lvl ? ctx.option('target', 1000) : 0;
      const NEXT = ctx.tune('next');
      const best = ctx.best('score') || 0;
      const calm = App.reducedMotion();
      // their own generators, seeded from ctx.rng: the order of the pieces never depends on when rubble rises
      const bagRng = App.makeRng(Math.floor(ctx.rng.next() * 4294967296));
      const junkRng = App.makeRng(Math.floor(ctx.rng.next() * 4294967296));

      /* ---------- the bar ---------- */
      const countdown = mode === 'blitz' || mode === 'sprint' || mode === 'survive';
      const items = [{ key: 's', label: 'Score', value: 0, hl: true }];
      if (mode === 'marathon' || mode === 'survive' || (!lvl && mode === 'blitz')) items.push({ key: 'l', label: T('Rows', 'Rijen'), value: 0 });
      if (lvl && mode !== 'survive') items.push({ key: 'g', label: mode === 'dig' ? T('Rubble', 'Puin') : T('To go', 'Te gaan'), value: 0 });
      if (!lvl) items.push({ key: 'v', label: 'Level', value: startLv });
      if (lvl || mode === 'blitz') items.push({ key: 'time', label: countdown ? T('Left', 'Over') : T('Time', 'Tijd'), value: countdown ? App.fmtTime(limit) : App.fmtTime(0) });
      const bar = ctx.bar(items);
      root.appendChild(bar);

      let padOn = !!ctx.setting('pad', false);
      const row = h('div', { class: 'g-row' });
      if (!lvl && !zen) row.appendChild(ctx.optionSeg('mode', [['marathon', 'Marathon'], ['blitz', T('Blitz · 2 min', 'Blitz · 2 min')]], 'marathon'));
      row.appendChild(ctx.toggle(T('Buttons', 'Knoppen'), padOn, (v) => { padOn = v; ctx.setSetting('pad', v); pad.hidden = !v; wrap.classList.toggle('with-pad', v); }));
      if (zen) row.appendChild(ctx.btn(T('Finish', 'Afronden'), () => { if (state !== 'over') end(true, 'zen'); }));
      root.appendChild(row);

      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('bd-wrap');
      wrap.classList.toggle('with-pad', padOn);
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', T('The well with falling blocks', 'De put met vallende blokken'));

      /* ---------- state ---------- */
      const board = lib.emptyBoard();
      const queue = [];
      const refill = () => { while (queue.length < Math.max(7, NEXT + 1)) queue.push(...lib.bag(bagRng)); };
      let cur = null, hold = 0, canHold = true;
      let state = 'ready', stateT = 0, t = 0, playT = 0;
      let score = 0, lines = 0, level = startLv, pieces = 0, combo = -1, maxCombo = 0, b2b = false, b2bCount = 0, quads = 0, tspins = 0;
      let fallAcc = 0, lockT = 0, resets = 0, lowest = 0, lastRot = false, riseT = 0, lastHole = -1, digLeft = 0, endReason = '', won = false;
      let clr = null, flash = null, trail = null, shake = 0;
      const parts = [], floats = [];
      let pseed = 7; // particles only: never ctx.rng, so effects do not change the game
      const prand = () => (pseed = (pseed * 16807) % 2147483647) / 2147483647;

      function junkRow(fresh) {
        if (fresh || lastHole < 0 || junkRng.next() < 0.3) lastHole = Math.floor(junkRng.next() * COLS);
        const r = new Array(COLS).fill(JUNK); r[lastHole] = 0;
        return r;
      }
      const countJunk = () => board.reduce((n, r) => n + (r.includes(JUNK) ? 1 : 0), 0);
      if (junkRows) {
        for (let i = 0; i < junkRows; i++) board[TOT - 1 - i] = junkRow(mode === 'dig');
        digLeft = countJunk();
      }
      refill();

      /* ---------- overlay, pause and the screen lock ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      const hideOverlay = () => ov.remove();
      const touch = matchMedia('(pointer: coarse)').matches;
      const howTo = touch ? T('Drag to slide · tap to turn · flick down to drop · swipe up to hold', 'Sleep om te schuiven · tik om te draaien · veeg omlaag om te laten vallen · veeg omhoog om vast te houden')
        : T('Arrows slide · Up turns · Space drops · C holds', 'Pijltjes schuiven · omhoog draait · spatie laat vallen · C houdt vast');
      const levelGoal = lvl && ctx.session.goal ? String(ctx.session.goal) : null;
      showOverlay(levelGoal || (mode === 'blitz' ? T('Two minutes: score all you can', 'Twee minuten: scoor zoveel je kunt') : T('Tap to start', 'Tik om te starten')), howTo);
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); go(); });
      let unwake = null;
      const wakeOn = () => { if (!unwake && App.wake && App.wake.hold) unwake = App.wake.hold(); };
      const wakeOff = () => { if (unwake) { unwake(); unwake = null; } };
      ctx.cleanup(wakeOff);
      function go() {
        if (state !== 'ready' && state !== 'paused') return false;
        if (state === 'ready') spawnNext();
        if (state !== 'over' && state !== 'dead') state = 'play';
        hideOverlay(); wakeOn(); ctx.sfx.tap();
        if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
        return true;
      }
      function pause() {
        if (state !== 'play') return;
        state = 'paused'; wakeOff();
        showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
      }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      /* ---------- moving the piece ---------- */
      const fits = (p, rot, x, y) => lib.fits(board, p.type, rot, x, y);
      const grounded = () => cur && !fits(cur, cur.rot, cur.x, cur.y + 1);
      function moved() {
        // a move on the ground restarts the lock timer, but only 15 times per block (until it drops lower)
        if (cur.y > lowest) { lowest = cur.y; resets = 0; }
        if (grounded() && resets < 15) { lockT = 0; resets++; }
      }
      function shift(dx) {
        if (!cur || !fits(cur, cur.rot, cur.x + dx, cur.y)) return false;
        cur.x += dx; lastRot = false; moved();
        ctx.tone(330, 0.03, 'triangle', 0.012);
        return true;
      }
      function softStep() {
        if (!cur || !fits(cur, cur.rot, cur.x, cur.y + 1)) return false;
        cur.y++; lastRot = false; addScore(1); moved();
        return true;
      }
      function turn(dir) {
        if (!cur) return false;
        const r = lib.rotate(board, cur, dir);
        if (!r) return false;
        cur.rot = r.rot; cur.x = r.x; cur.y = r.y; lastRot = true; moved();
        ctx.tone(dir > 0 ? 560 : 500, 0.04, 'triangle', 0.015);
        return true;
      }
      function hardDrop() {
        if (!cur) return;
        const y0 = cur.y, y1 = lib.dropY(board, cur);
        if (y1 > y0) lastRot = false;
        cur.y = y1;
        addScore(2 * (y1 - y0));
        if (!calm && y1 > y0) trail = { cells: lib.cells(cur.type, cur.rot).map(([cx, cy]) => [cur.x + cx, cur.y + cy, y0 + cy]), t: 0 };
        if (!calm && y1 - y0 > 4) shake = 0.12;
        lock();
      }
      function doHold() {
        if (!cur || !canHold) return;
        const was = cur.type;
        if (hold) { const h0 = hold; hold = was; spawn(h0); } else { hold = was; spawnNext(); }
        canHold = false;
        ctx.tone(700, 0.05, 'sine', 0.02);
      }
      function spawn(type) {
        cur = { type, rot: 0, x: type === TYPE_O ? 4 : 3, y: 1 };
        if (!fits(cur, 0, cur.x, 1)) cur.y = 0;
        fallAcc = 0; lockT = 0; resets = 0; lowest = cur.y; lastRot = false;
        if (!fits(cur, 0, cur.x, cur.y)) topOut();
      }
      function spawnNext() { refill(); const type = queue.shift(); refill(); canHold = true; spawn(type); }

      /* ---------- locking, clearing and scoring ---------- */
      function addScore(n) { if (!n) return; score += n; bar.set('s', score); }
      function say(text, sub, big) { floats.push({ text, sub, big, t: 0 }); if (floats.length > 3) floats.shift(); }
      function lock() {
        const p = cur; cur = null;
        const cells = lib.cells(p.type, p.rot).map(([cx, cy]) => [p.x + cx, p.y + cy]);
        let above = true;
        for (const [x, y] of cells) { if (y >= 0) board[y][x] = p.type; if (y >= HID) above = false; }
        flash = { cells, t: 0 };
        pieces++;
        const ts = p.type === TYPE_T && lastRot && lib.corners(board, p.x, p.y) >= 3;
        const full = lib.fullRows(board), n = full.length;
        const wasB2b = b2b, res = lib.points(n, ts, level, b2b, n ? combo + 1 : -1);
        if (n) {
          combo++; maxCombo = Math.max(maxCombo, combo);
          if (res.hard) { if (b2b) b2bCount++; b2b = true; } else b2b = false;
          if (n === 4) quads++;
          if (ts) tspins++;
        } else combo = -1;
        addScore(res.pts);
        const NAME = [null, T('Single', 'Enkel'), T('Double', 'Dubbel'), T('Triple', 'Driedubbel'), T('Downpour!', 'Stortbui!')];
        if (n || ts) {
          const main = ts ? 'T-spin' + (n ? ' ' + NAME[n].replace('!', '') : '') : NAME[n];
          const sub = [res.hard && wasB2b ? T('Back-to-back', 'Back-to-back') : null, combo > 0 ? T(`Combo ×${combo}`, `Combo ×${combo}`) : null].filter(Boolean).join(' · ');
          say(main, sub, n === 4 || ts);
        }
        if (n === 4 || ts) { ctx.tone(660, 0.08, 'triangle', 0.04); ctx.timeout(() => ctx.tone(880, 0.08, 'triangle', 0.04), 80); ctx.timeout(() => ctx.tone(1175, 0.14, 'triangle', 0.04), 160); ctx.vibrate([15, 30, 15]); }
        else if (n) { ctx.sfx.good(); ctx.vibrate(10); }
        else ctx.tone(150, 0.06, 'triangle', 0.03);
        if (above && !n) return topOut();
        if (n) {
          lines += n;
          clr = { rows: full, t: 0, dur: calm ? 0.12 : 0.36 };
          if (!calm) for (const r of full) for (let c = 0; c < COLS; c++) {
            parts.push({ x: WX + c * C + C / 2, y: WY + (r - HID) * C + C / 2, vx: (prand() - 0.5) * 240, vy: -80 - prand() * 220, type: board[r][c], s: 7 + prand() * 6, a: prand() * 6, va: (prand() - 0.5) * 12, t: 0 });
          }
          if (!calm && n === 4) shake = 0.22;
          bar.set('l', lines);
        } else spawnNext();
      }
      function finishClear() {
        lib.removeRows(board, clr.rows);
        clr = null;
        const lv = startLv + Math.floor(lines / 10);
        if (lv > level) { level = lv; if (!lvl) bar.set('v', level); say(T(`Level ${level}`, `Level ${level}`), T('The rain falls faster', 'De regen valt sneller'), false); ctx.tone(990, 0.12, 'sine', 0.03); }
        if (mode === 'dig') { digLeft = countJunk(); }
        updGoal();
        checkGoals();
        if (state === 'play') spawnNext();
      }
      function updGoal() {
        if (!lvl) return;
        if (mode === 'lines' || mode === 'sprint') bar.set('g', Math.max(0, goalN - lines));
        else if (mode === 'dig') bar.set('g', digLeft);
        else if (mode === 'blitz') bar.set('g', Math.max(0, target - score));
      }
      function addRubble() {
        if (board[0].some((v) => v) || board[1].some((v) => v)) return topOut();
        board.shift(); board.push(junkRow(false));
        if (cur && !fits(cur, cur.rot, cur.x, cur.y)) { cur.y--; if (!fits(cur, cur.rot, cur.x, cur.y)) topOut(); }
        ctx.tone(120, 0.08, 'square', 0.02);
      }
      function topOut() {
        if (zen) {
          // Zen: the cloud clears the top half of the well instead
          board.splice(HID, 10);
          for (let i = 0; i < 10; i++) board.unshift(new Array(COLS).fill(0));
          say(T('The cloud cleared the top', 'De wolk ruimde de bovenkant op'), '', false);
          if (cur && !fits(cur, cur.rot, cur.x, cur.y)) cur = null;
          if (!cur && !clr) spawnNext();
          return;
        }
        end(false, 'top');
      }
      function checkGoals() {
        if (state !== 'play') return;
        if (!lvl) { if (mode === 'blitz' && playT >= limit) end(score > 0, 'time'); return; }
        if (mode === 'lines' && lines >= goalN) end(true, 'goal');
        else if (mode === 'sprint') { if (lines >= goalN) end(true, 'goal'); else if (playT >= limit) end(false, 'time'); }
        else if (mode === 'dig' && digLeft === 0) end(true, 'goal');
        else if (mode === 'survive' && playT >= limit) end(true, 'goal');
        else if (mode === 'blitz') { if (score >= target) end(true, 'goal'); else if (playT >= limit) end(false, 'time'); }
      }
      function end(win, reason) {
        if (state === 'over' || state === 'dead' || state === 'won') return;
        won = win; endReason = reason; cur = null; clr = null;
        state = win && reason !== 'top' ? 'won' : 'dead'; stateT = 0;
        wakeOff(); hideOverlay();
        if (state === 'dead' && reason === 'top') { ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); }
        else ctx.sfx.good();
      }
      function finish() {
        state = 'over';
        const data = { t: Math.round(playT), lines, pieces, quads, tspins, combo: maxCombo, b2b: b2bCount, level };
        const stats = [['Score', score], [T('Rows', 'Rijen'), lines], ['Level', level], [T('Blocks', 'Blokken'), pieces]];
        if (quads) stats.push([T('Downpours', 'Stortbuien'), quads]);
        if (lvl) {
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('Level cleared', 'Level gehaald') : endReason === 'time' ? T('Time is up', 'De tijd is om') : T('The well is full', 'De put is vol'),
            text: won ? T(`Done in ${App.fmtTime(Math.round(playT))}.`, `Klaar in ${App.fmtTime(Math.round(playT))}.`)
              : mode === 'dig' ? T(`${digLeft} rows of rubble left.`, `Nog ${digLeft} rijen puin over.`)
                : mode === 'blitz' ? T(`${Math.max(0, target - score)} points short.`, `${Math.max(0, target - score)} punten tekort.`)
                  : mode === 'survive' ? T(`You held out for ${Math.round(playT)} s.`, `Je hield het ${Math.round(playT)} s vol.`)
                    : T(`${Math.max(0, goalN - lines)} rows to go.`, `Nog ${Math.max(0, goalN - lines)} rijen te gaan.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: zen || score > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : endReason === 'time' ? T('Time is up', 'De tijd is om') : endReason === 'zen' ? T('Nice and calm', 'Lekker rustig') : T('The well is full', 'De put is vol'),
          text: T(`You cleared ${lines} ${lines === 1 ? 'row' : 'rows'} for ${score} points.`, `Je ruimde ${lines} ${lines === 1 ? 'rij' : 'rijen'} op voor ${score} punten.`),
        });
      }

      /* ---------- input: keyboard and controller ---------- */
      const b = ctx.input ? ctx.input.buttons({
        left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], soft: ['ArrowDown', 's'], hard: [' '],
        cw: ['ArrowUp', 'x', 'w'], ccw: ['z'], hold: ['c', 'Shift'], pause: ['p'],
      }) : { held: () => false, pressed: () => false, reset() {} };
      // the on-screen buttons and the canvas add to the same hold/press state
      const vHeld = {}, vHits = {};
      const vDown = (n) => { if (!vHeld[n]) vHits[n] = (vHits[n] || 0) + 1; vHeld[n] = true; };
      const vUp = (n) => { vHeld[n] = false; };
      const held = (n) => b.held(n) || !!vHeld[n];
      const pressed = (n) => { const a = b.pressed(n), v = vHits[n] > 0; vHits[n] = 0; return a || v; };
      const ACTIONS = ['left', 'right', 'soft', 'hard', 'cw', 'ccw', 'hold', 'pause'];

      /* ---------- input: touch on the well ---------- */
      const holdBox = { x: PX, y: WY, w: PW, h: 62 };
      let gest = null;
      ctx.on(cv, 'pointerdown', (e) => {
        if (state === 'ready' || state === 'paused') { go(); gest = null; return; }
        if (state !== 'play') return;
        const p = pt(e);
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not every browser */ }
        gest = { id: e.pointerId, sx: p.x, sy: p.y, lx: p.x, ly: p.y, t0: performance.now(), lt: performance.now(), x0: cur ? cur.x : 0, piece: cur, axis: null, down: 0, vy: 0 };
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (!gest || e.pointerId !== gest.id || state !== 'play') return;
        const p = pt(e), now = performance.now();
        const dx = p.x - gest.sx, dy = p.y - gest.sy;
        const dtm = Math.max(1, now - gest.lt);
        gest.vy = gest.vy * 0.5 + ((p.y - gest.ly) / dtm) * 0.5;
        gest.lx = p.x; gest.ly = p.y; gest.lt = now;
        if (!gest.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 9) gest.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
        if (cur !== gest.piece) { gest.piece = cur; gest.x0 = cur ? cur.x : 0; gest.sx = p.x; gest.sy = p.y; gest.down = 0; return; }
        if (!cur) return;
        const sens = ctx.tune('drag');
        if (gest.axis === 'h') {
          const want = gest.x0 + Math.round((dx * sens) / C);
          let guard = COLS;
          while (cur.x !== want && guard-- > 0) if (!shift(want > cur.x ? 1 : -1)) break;
        } else if (gest.axis === 'v' && dy > 0) {
          const want = Math.floor((dy * sens) / C);
          while (gest.down < want && softStep()) gest.down++;
        }
      });
      const gestEnd = (e) => {
        if (!gest || e.pointerId !== gest.id) return;
        const gs = gest; gest = null;
        if (state !== 'play') return;
        const p = pt(e), dy = p.y - gs.sy, dur = performance.now() - gs.t0;
        if (!gs.axis) {
          if (dur > 400) return;
          if (p.x >= holdBox.x && p.y >= holdBox.y && p.y <= holdBox.y + holdBox.h) return vDown('hold'), vUp('hold');
          const n = p.x >= WX + (COLS * C) / 2 ? 'cw' : 'ccw';
          vDown(n); vUp(n);
        } else if (gs.axis === 'v') {
          if (dy < -C * 1.2) { vDown('hold'); vUp('hold'); }
          else if (dy > C * 1.5 && gs.vy > 0.8 && cur === gs.piece) { vDown('hard'); vUp('hard'); }
        }
      };
      ctx.on(cv, 'pointerup', gestEnd);
      ctx.on(cv, 'pointercancel', () => { gest = null; });

      /* ---------- on-screen buttons (a setting) ---------- */
      const ICON = {
        left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', soft: 'M6 9l6 6 6-6', hard: 'M6 6l6 6 6-6M6 12l6 6 6-6',
        ccw: 'M9 7H5V3M5.6 7A8 8 0 1 1 4 13', cw: 'M15 7h4V3M18.4 7A8 8 0 1 0 20 13',
      };
      const LABEL = { left: T('Left', 'Links'), right: T('Right', 'Rechts'), soft: T('Soft drop', 'Zacht laten vallen'), hard: T('Hard drop', 'Hard laten vallen'), ccw: T('Turn left', 'Linksom draaien'), cw: T('Turn right', 'Rechtsom draaien'), hold: T('Hold', 'Vast') };
      const padBtn = (n) => {
        const btn = h('button', { class: n, type: 'button', 'aria-label': LABEL[n], html: n === 'hold' ? '' : `<svg viewBox="0 0 24 24"><path d="${ICON[n]}"/></svg>` }, n === 'hold' ? T('Hold', 'Vast') : null);
        const up = () => { vUp(n); btn.classList.remove('on'); };
        ctx.on(btn, 'pointerdown', (e) => { e.preventDefault(); if (state === 'ready' || state === 'paused') { go(); return; } vDown(n); btn.classList.add('on'); });
        ctx.on(btn, 'pointerup', up); ctx.on(btn, 'pointerleave', up); ctx.on(btn, 'pointercancel', up);
        return btn;
      };
      const pad = h('div', { class: 'bd-pad' }, ['hold', 'ccw', 'cw', 'hard', 'left', 'soft', 'right'].map(padBtn));
      pad.hidden = !padOn;
      root.appendChild(pad);
      root.appendChild(h('div', { class: 'bd-hint' }, howTo + T(' · P pauses', ' · P pauzeert')));

      /* ---------- the loop ---------- */
      let dasDir = 0, dasT = 0, arrT = 0, lastSec = -1;
      function step(dt) {
        playT += dt;
        const p = {};
        for (const n of ACTIONS) p[n] = pressed(n);
        if (p.pause) return pause();
        // the clock in the bar
        if (lvl || mode === 'blitz') {
          const sec = countdown ? Math.max(0, Math.ceil(limit - playT)) : Math.floor(playT);
          if (sec !== lastSec) { lastSec = sec; bar.set('time', App.fmtTime(sec)); }
        }
        if (mode === 'survive' && !clr) { riseT += dt; if (riseT >= rise) { riseT -= rise; addRubble(); if (state !== 'play') return; } }
        checkGoals();
        if (state !== 'play') return;
        if (clr) { clr.t += dt; if (clr.t >= clr.dur) finishClear(); return; }
        if (!cur) return;
        if (p.hold) { doHold(); if (!cur) return; }
        if (p.cw) turn(1);
        if (p.ccw) turn(-1);
        // left and right: one square at once, then sliding after the delay
        if (p.left) { dasDir = -1; dasT = 0; arrT = 0; shift(-1); }
        if (p.right) { dasDir = 1; dasT = 0; arrT = 0; shift(1); }
        const hl = held('left'), hr = held('right');
        if (dasDir === -1 && !hl) { dasDir = hr ? 1 : 0; dasT = 0; arrT = 0; }
        if (dasDir === 1 && !hr) { dasDir = hl ? -1 : 0; dasT = 0; arrT = 0; }
        if (dasDir) {
          dasT += dt * 1000;
          const das = ctx.tune('das'), arr = ctx.tune('arr');
          if (dasT >= das) {
            if (arr <= 0) { let guard = COLS; while (guard-- > 0 && shift(dasDir)); }
            else { arrT += dt * 1000; while (arrT >= arr) { arrT -= arr; if (!shift(dasDir)) { arrT = 0; break; } } }
          }
        }
        if (p.hard) return hardDrop();
        if (p.soft) softStep();
        // gravity, faster while soft dropping
        const soft = held('soft');
        let rate = ctx.tune('speed') / lib.gravity(level);
        if (soft) rate = Math.max(rate, ctx.tune('soft'));
        fallAcc += dt * rate;
        let guard = TOT;
        while (fallAcc >= 1 && guard-- > 0) {
          if (!fits(cur, cur.rot, cur.x, cur.y + 1)) { fallAcc = 0; break; }
          cur.y++; fallAcc -= 1; lastRot = false;
          if (soft) addScore(1);
          if (cur.y > lowest) { lowest = cur.y; resets = 0; }
        }
        if (grounded()) { lockT += dt; if (lockT >= ctx.tune('lock')) lock(); }
        else lockT = 0;
        if (lvl && mode === 'blitz') { updGoal(); checkGoals(); }
      }

      ctx.loop((dt) => {
        if (state === 'play' && document.querySelector('.modal-bg')) pause();
        t += dt;
        if (state === 'ready' || state === 'paused') {
          const any = ACTIONS.map(pressed).some(Boolean);
          if (any && !document.querySelector('.modal-bg')) go();
        } else if (state === 'play') step(dt);
        else if (state === 'dead' || state === 'won') {
          for (const n of ACTIONS) pressed(n);
          stateT += dt;
          if (stateT > (state === 'dead' ? 1.1 : 0.7)) finish();
        }
        if (clr && state !== 'play') clr = null;
        if (flash) { flash.t += dt; if (flash.t > 0.15) flash = null; }
        if (trail) { trail.t += dt; if (trail.t > 0.2) trail = null; }
        if (shake > 0) shake = Math.max(0, shake - dt);
        for (const q of parts) { q.t += dt; q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; }
        while (parts.length && parts[0].t > 0.9) parts.shift();
        for (const f of floats) f.t += dt;
        while (floats.length && floats[0].t > 1.3) floats.shift();
        draw();
      });

      /* ---------- drawing ---------- */
      const sprites = {};
      function sprite(type, s) {
        const k = type + ':' + s;
        if (sprites[k]) return sprites[k];
        const dpr = Math.min(3, devicePixelRatio || 1), oc = document.createElement('canvas');
        oc.width = oc.height = Math.ceil(s * dpr);
        const og = oc.getContext('2d'); og.scale(dpr, dpr);
        paintBlock(og, 0, 0, s, type);
        return (sprites[k] = oc);
      }
      const cellY = (r) => WY + (r - HID) * C;
      function drawPieceAt(type, rot, x, y, alpha) {
        g.globalAlpha = alpha;
        for (const [cx, cy] of lib.cells(type, rot)) if (y + cy >= HID) g.drawImage(sprite(type, C), WX + (x + cx) * C, cellY(y + cy), C, C);
        g.globalAlpha = 1;
      }
      function drawMini(type, cx, cy, s, dim) {
        const cells = lib.cells(type, 0);
        const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        const ox = cx - ((maxX - minX + 1) * s) / 2, oy = cy - ((maxY - minY + 1) * s) / 2;
        g.globalAlpha = dim ? 0.4 : 1;
        for (const [x, y] of cells) g.drawImage(sprite(type, s), ox + (x - minX) * s, oy + (y - minY) * s, s, s);
        g.globalAlpha = 1;
      }
      function panelBox(x, y, w, hh, label) {
        g.fillStyle = 'rgba(35, 31, 42, .2)'; rr(g, x + 1, y + 3, w, hh, 9); g.fill();
        g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2; rr(g, x, y, w, hh, 9); g.fill(); g.stroke();
        if (label) { g.fillStyle = '#5b5560'; g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(label.toUpperCase(), x + w / 2, y + 5); }
      }
      function draw() {
        g.save();
        g.clearRect(0, 0, W, H);
        if (shake > 0) g.translate(Math.sin(t * 90) * 3 * (shake / 0.22), Math.cos(t * 70) * 2 * (shake / 0.22));
        // sky
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#8EC9EA'); sky.addColorStop(1, '#C9E6F4');
        g.fillStyle = sky; g.fillRect(-6, -6, W + 12, H + 12);
        // the well
        const ww = COLS * C, wh = ROWS * C;
        g.fillStyle = 'rgba(35, 31, 42, .25)'; rr(g, WX - 2, WY + 2, ww + 4, wh + 4, 8); g.fill();
        g.fillStyle = '#22324F'; g.strokeStyle = INK; g.lineWidth = 2.5; rr(g, WX - 2, WY - 2, ww + 4, wh + 4, 8); g.fill(); g.stroke();
        g.save(); g.beginPath(); g.rect(WX, WY, ww, wh); g.clip();
        g.fillStyle = 'rgba(255, 255, 255, .05)';
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if ((r + c) % 2) g.fillRect(WX + c * C, WY + r * C, C, C);
        g.fillStyle = 'rgba(255, 255, 255, .13)';
        for (let r = 1; r < ROWS; r++) for (let c = 1; c < COLS; c++) g.fillRect(WX + c * C - 1, WY + r * C - 1, 2, 2);
        // danger: the stack is close to the cloud
        let top = TOT;
        for (let r = 0; r < TOT; r++) if (board[r].some((v) => v)) { top = r; break; }
        if (top < HID + 4 && state !== 'over') {
          const a = calm ? 0.22 : 0.16 + Math.sin(t * 6) * 0.08;
          const grd = g.createLinearGradient(0, WY, 0, WY + 5 * C);
          grd.addColorStop(0, `rgba(214, 69, 61, ${a + 0.15})`); grd.addColorStop(1, 'rgba(214, 69, 61, 0)');
          g.fillStyle = grd; g.fillRect(WX, WY, ww, 5 * C);
        }
        // the stack
        const clearing = clr ? new Set(clr.rows) : null, k = clr ? clr.t / clr.dur : 0;
        const grey = state === 'dead' && endReason === 'top' ? Math.min(TOT, Math.floor(stateT * 30)) : 0;
        for (let r = HID; r < TOT; r++) {
          for (let c = 0; c < COLS; c++) {
            const v = board[r][c];
            if (!v) continue;
            const x = WX + c * C, y = cellY(r);
            if (clearing && clearing.has(r)) {
              if (calm) continue;
              const delay = (Math.abs(c - 4.5) / 4.5) * 0.35, kk = Math.max(0, Math.min(1, (k - delay) / 0.65));
              const s = C * (1 - kk * kk);
              if (s > 1) g.drawImage(sprite(v, C), x + (C - s) / 2, y + (C - s) / 2, s, s);
              continue;
            }
            g.drawImage(sprite(TOT - r <= grey ? JUNK : v, C), x, y, C, C);
          }
        }
        if (clearing) {
          g.fillStyle = `rgba(255, 255, 255, ${Math.max(0, 0.75 * (1 - k))})`;
          for (const r of clr.rows) g.fillRect(WX, cellY(r), ww, C);
        }
        // the hard-drop trail, the ghost and the falling block
        if (trail) {
          const a = 1 - trail.t / 0.2;
          for (const [x, y, from] of trail.cells) {
            const y0 = cellY(Math.max(HID, from));
            const grd = g.createLinearGradient(0, y0, 0, cellY(y));
            grd.addColorStop(0, 'rgba(255, 255, 255, 0)'); grd.addColorStop(1, `rgba(255, 255, 255, ${0.35 * a})`);
            g.fillStyle = grd; g.fillRect(WX + x * C + 4, y0, C - 8, cellY(y) - y0);
          }
        }
        if (cur && state === 'play') {
          const gy = lib.dropY(board, cur);
          if (gy !== cur.y) {
            g.lineWidth = 2; g.strokeStyle = PAL[cur.type]; g.fillStyle = PAL[cur.type];
            for (const [cx, cy] of lib.cells(cur.type, cur.rot)) {
              if (gy + cy < HID) continue;
              const x = WX + (cur.x + cx) * C, y = cellY(gy + cy);
              g.globalAlpha = 0.18; rr(g, x + 3, y + 3, C - 6, C - 6, 6); g.fill();
              g.globalAlpha = 0.9; g.stroke();
            }
            g.globalAlpha = 1;
          }
          // a block about to lock fades a little, so the timer can be seen
          drawPieceAt(cur.type, cur.rot, cur.x, cur.y, grounded() ? 1 - Math.min(0.3, (lockT / ctx.tune('lock')) * 0.3) : 1);
        }
        if (flash) {
          g.fillStyle = `rgba(255, 255, 255, ${0.55 * (1 - flash.t / 0.15)})`;
          for (const [x, y] of flash.cells) if (y >= HID) { rr(g, WX + x * C + 1, cellY(y) + 1, C - 2, C - 2, 6); g.fill(); }
        }
        g.restore();
        // the cloud the blocks rain from
        const drift = calm ? 0 : Math.sin(t * 0.6) * 4;
        cloud(g, WX + 18 + drift, WY - 6, 11);
        cloud(g, WX + ww / 2 - 20 - drift, WY - 9, 13);
        cloud(g, WX + ww - 50 + drift, WY - 5, 10);
        // the panel: hold and next
        panelBox(holdBox.x, holdBox.y, holdBox.w, holdBox.h, T('Hold', 'Vast'));
        if (hold) drawMini(hold, holdBox.x + holdBox.w / 2, holdBox.y + 37, 13, !canHold);
        const ny = holdBox.y + holdBox.h + 12, slot = 44;
        panelBox(PX, ny, PW, 20 + slot * NEXT, T('Next', 'Volgende'));
        for (let i = 0; i < NEXT; i++) if (queue[i]) drawMini(queue[i], PX + PW / 2, ny + 18 + slot * i + slot / 2, i ? 12 : 14);
        // the level and rows under the panel
        const iy = ny + 20 + slot * NEXT + 12;
        if (iy + 52 < WY + ROWS * C) {
          panelBox(PX, iy, PW, 52, 'Level');
          g.fillStyle = INK; g.font = '800 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(level), PX + PW / 2, iy + 33);
        }
        // particles and words
        for (const q of parts) {
          g.save(); g.globalAlpha = Math.max(0, 1 - q.t / 0.9); g.translate(q.x, q.y); g.rotate(q.a);
          g.drawImage(sprite(q.type || JUNK, C), -q.s / 2, -q.s / 2, q.s, q.s); g.restore();
        }
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        floats.forEach((f, i) => {
          const a = Math.max(0, Math.min(1, (1.3 - f.t) / 0.4)), y = WY + ROWS * C * 0.32 + i * 46 - (calm ? 0 : f.t * 24);
          const sz = f.big ? 26 : 20;
          g.globalAlpha = a;
          g.font = `800 ${sz}px system-ui, sans-serif`; g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(f.text, WX + ww / 2, y);
          g.fillStyle = f.big ? '#F2C641' : '#FBF6EA'; g.fillText(f.text, WX + ww / 2, y);
          if (f.sub) { g.font = '800 13px system-ui, sans-serif'; g.lineWidth = 4; g.strokeText(f.sub, WX + ww / 2, y + sz * 0.85); g.fillStyle = '#FBF6EA'; g.fillText(f.sub, WX + ww / 2, y + sz * 0.85); }
        });
        g.globalAlpha = 1;
        if (state === 'won' && !calm && Math.floor(stateT * 6) % 2 === 0) { g.fillStyle = 'rgba(251, 246, 234, .2)'; g.fillRect(WX, WY, ww, wh); }
        g.restore();
      }

      // for tests and tools: the running game and the rules
      wrap.bd = {
        lib, board, queue,
        get state() { return state; }, get cur() { return cur; }, get holding() { return hold; }, get score() { return score; },
        get lines() { return lines; }, get level() { return level; }, get combo() { return combo; }, get b2b() { return b2b; },
        get digLeft() { return digLeft; }, get mode() { return mode; },
        start: go, left: () => shift(-1), right: () => shift(1), cw: () => turn(1), ccw: () => turn(-1), soft: softStep, hard: hardDrop, hold: doHold,
      };
      draw();
    },
  });
})(window.App);
