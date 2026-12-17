/* Dodgem (Colin Vout, 1972; made known by Winning Ways): a race of little cars across a small board.
   Squares i = r * n + c, row 0 at the top. Blue (seat 0) starts with n - 1 cars in the left column (every square but
   the bottom one) and drives right, or up and down. Red (seat 1) starts with n - 1 cars in the bottom row (every square
   but the left one) and drives up, or left and right. A car only leaves the board over its own far edge (Blue: the
   right edge, Red: the top edge), and never moves backwards. Blue moves first.
   The first player to get all their cars off the board wins. Whoever leaves the other player without a move loses.
   A draw: the same position `rep` times (3), or `quiet` half-moves in a row in which no car drives forward (40).
   A move is [from, to], to = -1 when the car leaves the board.
   State (JSON): n, b (0 empty, 1 blue car, 2 red car), off ([blue, red] cars off the board), turn, ply, hm (half-moves
   without a forward move), h (position keys since the last forward move), tn (Sandbox values).
   The computer: on 3×3 a table of every position (solved backwards, so it plays perfectly when hard), on 4×4 and 5×5
   an alpha-beta search with iterative deepening. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- Sandbox values (tune): copied into the state, the rules stay pure ---------- */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'rep', name: T('Repetitions for a draw', 'Herhalingen voor remise'), desc: T('The game is a draw when the same position comes back this many times.', 'Het is remise als dezelfde stand zo vaak terugkomt.'), min: 2, max: 6, step: 1, def: 3, restart: true },
    { key: 'quiet', name: T('Moves without progress', 'Zetten zonder vooruitgang'), desc: T('A draw after this many moves in a row in which no car drives forward.', 'Remise na zoveel zetten achter elkaar waarin geen auto vooruit rijdt.'), min: 16, max: 100, step: 2, def: 40, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the computer may think about a move on the bigger boards.', 'Hoe lang de computer op de grotere borden over een zet mag nadenken.'), min: 0.25, max: 2, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- moves ---------- */
  /** Legal moves of seat p on board b (forward moves first): [from, to], to = -1 off the board. */
  function gen(b, n, p) {
    const out = [], side = [], me = p + 1;
    for (let i = 0; i < n * n; i++) {
      if (b[i] !== me) continue;
      const r = (i / n) | 0, c = i % n;
      if (p === 0) {
        if (c === n - 1) out.push([i, -1]); else if (!b[i + 1]) out.push([i, i + 1]);
        if (r > 0 && !b[i - n]) side.push([i, i - n]);
        if (r < n - 1 && !b[i + n]) side.push([i, i + n]);
      } else {
        if (r === 0) out.push([i, -1]); else if (!b[i - n]) out.push([i, i - n]);
        if (c > 0 && !b[i - 1]) side.push([i, i - 1]);
        if (c < n - 1 && !b[i + 1]) side.push([i, i + 1]);
      }
    }
    return out.concat(side);
  }
  const forward = (m, n, p) => m[1] < 0 || (p === 0 ? m[1] === m[0] + 1 : m[1] === m[0] - n);
  const key = (b, turn) => b.join('') + turn;
  const cars = (b, p) => { let k = 0; for (const v of b) if (v === p + 1) k++; return k; };

  const rules = {
    setup(rng, o) {
      const n = [3, 4, 5].includes(+(o && o.size)) ? +o.size : 3;
      const b = Array(n * n).fill(0);
      for (let r = 0; r < n - 1; r++) b[r * n] = 1;
      for (let c = 1; c < n; c++) b[(n - 1) * n + c] = 2;
      return { n, b, off: [0, 0], turn: 0, ply: 0, hm: 0, h: [key(b, 0)], tn: tuneOf(o) };
    },
    moves: (s) => (rules.result(s) ? [] : gen(s.b, s.n, s.turn)),
    apply(s, m) {
      const p = s.turn, n = s.n, b = s.b.slice(), off = s.off.slice(), fw = forward(m, n, p);
      b[m[0]] = 0;
      if (m[1] < 0) off[p]++; else b[m[1]] = p + 1;
      const turn = 1 - p, k = key(b, turn);
      const out = { n, b, off, turn, ply: s.ply + 1, hm: fw ? 0 : s.hm + 1, h: fw ? [k] : s.h.concat(k) };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      for (const p of [0, 1]) if (s.off[p] >= s.n - 1) return { winner: p, reason: 'out' };
      // the player to move is boxed in: whoever did that loses
      if (!gen(s.b, s.n, s.turn).length) return { winner: s.turn, reason: 'blocked' };
      const last = s.h[s.h.length - 1];
      let reps = 0;
      for (const x of s.h) if (x === last) reps++;
      if (reps >= tn(s, 'rep')) return { winner: -1, reason: 'repetition' };
      if (s.hm >= tn(s, 'quiet')) return { winner: -1, reason: 'quiet' };
      return null;
    },
    score: (s, i) => s.off[i],
    /* Score against the computer: 10 per car of yours that got off; a win adds 100, 20 for every car the computer still
       has on the board and up to 30 for winning quickly; a draw adds 30. */
    points(s, i) {
      const r = rules.result(s), base = 10 * s.off[i];
      if (!r) return base;
      if (r.winner === i) return base + 100 + 20 * (s.n - 1 - s.off[1 - i]) + Math.max(0, 30 - Math.ceil(s.ply / 2));
      return r.winner === -1 ? base + 30 : base;
    },
    evaluate: (s, p) => evalB(s.b, s.n, p),
    ai(s, level, rng) {
      const ms = gen(s.b, s.n, s.turn);
      if (!ms.length) return null;
      if (ms.length === 1) return ms[0];
      const e = tn(s, 'err'), th = tn(s, 'think');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(ms);
      if (level === 0 && rng.chance(Math.min(1, 0.4 * e))) return rng.pick(ms);
      if (level === 1 && rng.chance(Math.min(1, 0.1 * e))) return rng.pick(ms);
      // a move that ends the game in a draw by the rules (repetition, no progress) is worth exactly a draw
      const drawn = ms.map((m) => { const r = rules.result(rules.apply(s, m)); return !!(r && r.winner === -1); });
      if (s.n === 3 && level > 0) return perfect(s, ms, drawn, rng);
      return search(s, ms, drawn, level === 0 ? 2 : level === 1 ? 5 : 16, (level === 2 ? 700 : 250) * th, rng);
    },
  };

  /* ---------- evaluation: the cars' distance to their exit, and who blocks whom ---------- */
  function evalB(b, n, p) {
    let d0 = 0, d1 = 0, k0 = 0, k1 = 0;
    for (let i = 0; i < n * n; i++) {
      const v = b[i];
      if (!v) continue;
      const r = (i / n) | 0, c = i % n;
      if (v === 1) { d0 += n - c; if (c < n - 1 && b[i + 1] === 2) k1++; } // a red car right in front of a blue one blocks it
      else { d1 += r + 1; if (r > 0 && b[i - n] === 1) k0++; }
    }
    const v = 10 * (d1 - d0) + 4 * (k0 - k1);
    return p === 0 ? v : -v;
  }

  /* ---------- 3×3: every position solved backwards ----------
     val[idx]: 0 = a draw (or not reachable), d + 1 = the player to move wins in d half-moves, -(d + 1) = loses in d. */
  let TAB = null;
  const P3 = 19683;
  const idxOf = (b, turn) => { let x = 0; for (let i = 8; i >= 0; i--) x = x * 3 + b[i]; return x + turn * P3; };
  function table() {
    if (TAB) return TAB;
    const val = new Int16Array(P3 * 2), open = [], b = Array(9);
    for (let idx = 0; idx < P3 * 2; idx++) {
      let x = idx % P3;
      for (let i = 0; i < 9; i++) { b[i] = x % 3; x = (x - b[i]) / 3; }
      const turn = idx >= P3 ? 1 : 0, mine = cars(b, turn), theirs = cars(b, 1 - turn);
      if (mine > 2 || theirs > 2 || !mine) continue;
      if (!theirs) { val[idx] = -1; continue; } // the other player got every car off: lost
      if (!gen(b, 3, turn).length) { val[idx] = 1; continue; } // boxed in: the other player loses
      open.push(idx);
    }
    let changed = true;
    while (changed) {
      changed = false;
      const prev = val.slice();
      for (let k = open.length - 1; k >= 0; k--) {
        const idx = open[k];
        let x = idx % P3;
        for (let i = 0; i < 9; i++) { b[i] = x % 3; x = (x - b[i]) / 3; }
        const turn = idx >= P3 ? 1 : 0;
        let win = Infinity, lose = 0, all = true;
        for (const m of gen(b, 3, turn)) {
          const c = b.slice();
          c[m[0]] = 0;
          if (m[1] >= 0) c[m[1]] = turn + 1;
          const cv = prev[idxOf(c, 1 - turn)];
          if (cv < 0) win = Math.min(win, 1 - cv);
          else if (cv > 0) lose = Math.max(lose, cv + 1);
          else all = false;
        }
        if (win < Infinity) val[idx] = win;
        else if (all) val[idx] = -lose;
        else continue;
        open[k] = open[open.length - 1]; open.pop();
        changed = true;
      }
    }
    return (TAB = val);
  }
  function perfect(s, ms, drawn, rng) {
    const val = table();
    let best = [], bv = -Infinity;
    ms.forEach((m, k) => {
      const c = s.b.slice();
      c[m[0]] = 0;
      if (m[1] >= 0) c[m[1]] = s.turn + 1;
      const cv = drawn[k] ? 0 : val[idxOf(c, 1 - s.turn)];
      // win fast, lose slowly; a draw keeps the better-looking position
      const v = cv < 0 ? 1000 + cv : cv > 0 ? -1000 + cv : evalB(c, 3, s.turn) * 0.01;
      if (v > bv + 1e-9) { bv = v; best = [m]; } else if (Math.abs(v - bv) < 1e-9) best.push(m);
    });
    return rng.pick(best);
  }

  /* ---------- 4×4 and 5×5: negamax with alpha-beta and iterative deepening ---------- */
  const WIN = 100000;
  function search(s, ms, drawn, maxDepth, budget, rng) {
    const n = s.n, b = Int8Array.from(s.b), off = s.off.slice(), me = s.turn;
    const deadline = performance.now() + budget;
    let nodes = 0, out = false;
    function nega(p, depth, alpha, beta) {
      if ((++nodes & 1023) === 0 && performance.now() > deadline) out = true;
      if (out) return 0;
      const list = gen(b, n, p);
      if (!list.length) return WIN + depth; // boxed in: the player who did that loses
      if (depth === 0) return evalB(b, n, p);
      let best = -Infinity;
      for (const m of list) {
        const v = play(m, p, depth, alpha, beta);
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    function play(m, p, depth, alpha, beta) {
      b[m[0]] = 0;
      let v;
      if (m[1] < 0) { off[p]++; v = off[p] >= n - 1 ? WIN + depth : -nega(1 - p, depth - 1, -beta, -alpha); off[p]--; } else { b[m[1]] = p + 1; v = -nega(1 - p, depth - 1, -beta, -alpha); b[m[1]] = 0; }
      b[m[0]] = p + 1;
      return v;
    }
    let order = rng.shuffle(ms.map((m, k) => k)), best = order[0];
    for (let d = 1; d <= maxDepth; d++) {
      const vals = [];
      let bv = -Infinity, bk = order[0];
      for (const k of order) {
        const v = drawn[k] ? 0 : play(ms[k], me, d, bv === -Infinity ? -Infinity : bv - 1, Infinity);
        if (out) break;
        vals[k] = v;
        if (v > bv) { bv = v; bk = k; }
      }
      if (out) break;
      best = bk;
      order = order.slice().sort((x, y) => vals[y] - vals[x]);
      if (bv >= WIN) break; // a forced win found: take the fastest one
    }
    return ms[best];
  }

  /* ---------- levels: from the little board against an easy computer to the hard one on 5×5 ---------- */
  const LV = [];
  const add = (k, n, ai) => { for (let i = 0; i < k; i++) LV.push([n, ai]); };
  add(4, 3, '0'); add(4, 4, '0'); add(3, 5, '0'); add(4, 3, '1'); add(4, 4, '1'); add(3, 5, '1'); add(3, 3, '2'); add(3, 4, '2'); add(2, 5, '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('Driving school', 'Rijschool'), 1], [T('Rush hour', 'Spitsuur'), 12], [T('Grand prix', 'Grand prix'), 23]],
    get(n) {
      const [size, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { size, ai },
        goal: T(`Beat the ${AI_TXT[ai]} computer (${size}×${size})`, `Win van de ${AI_TXT[ai]} computer (${size}×${size})`),
        stars: (r) => (r.hints ? 1 : r.data && r.data.theirsOff === 0 ? 3 : 2),
        starsText: T('Three stars: win without Undo before the computer gets a single car off the board.', 'Drie sterren: win zonder Ongedaan voordat de computer ook maar één auto van het bord heeft.'),
      };
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  const mySeat = (info) => (info.localSeat != null ? info.localSeat : seatOf(info));
  function collect() {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = mySeat(info);
    const d = { vsAI: info.players.some((p) => p.ai), size: s.n, reason: r.reason, draw: r.winner === -1 };
    if (me == null) return d;
    return Object.assign(d, { won: r.winner === me, mineOff: s.off[me], theirsOff: s.off[1 - me] });
  }

  const SIDE = [T('Blue', 'Blauw'), T('Red', 'Rood')];
  const REASON = {
    out: T('All cars are off the board.', 'Alle auto\'s zijn van het bord.'),
    blocked: T('Boxed in: whoever leaves the other without a move loses.', 'Klem gezet: wie de ander geen zet laat, verliest.'),
    repetition: T('Draw: the same position came back too often.', 'Remise: dezelfde stand kwam te vaak terug.'),
    quiet: T('Draw: too long without a car driving forward.', 'Remise: te lang reed er geen auto vooruit.'),
  };
  const colName = (n, i) => 'ABCDE'[i % n] + (n - Math.floor(i / n));

  /* ---------- art and icon ---------- */
  const K = '#231F2A';
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="${K}" stroke-width="2"/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="39.5" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + `<path d="M5.5 33.5v-7.5c0-2 1.2-3.4 3.2-3.9l4.8-1.2 4.6-6.2c.9-1.2 2.2-1.8 3.7-1.8h8.4c1.6 0 3 .7 3.9 2l4.2 6 2.4.6c1.9.5 3.2 2.1 3.2 4.1v7.9z" fill="#2B5E9E" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M5.5 30.5v-6.5c0-2 1.2-3.4 3.2-3.9l4.8-1.2 4.6-6.2c.9-1.2 2.2-1.8 3.7-1.8h8.4c1.6 0 3 .7 3.9 2l4.2 6 2.4.6c1.9.5 3.2 2.1 3.2 4.1v6.9z" fill="#3A78C9" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M16.5 19.3l3.3-4.4c.5-.6 1.1-.9 1.9-.9h3v5.3zM27.7 14h2.9c.8 0 1.5.4 1.9 1l3 4.3h-7.8z" fill="#CFE6F5" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>`
    + `<circle cx="14" cy="32" r="4.6" fill="#3B3546" stroke="${K}" stroke-width="2"/><circle cx="14" cy="32" r="1.7" fill="#D9D2C3"/>`
    + `<circle cx="34.5" cy="32" r="4.6" fill="#3B3546" stroke="${K}" stroke-width="2"/><circle cx="34.5" cy="32" r="1.7" fill="#D9D2C3"/>`
    + `<rect x="40" y="23.5" width="3" height="2.6" rx="1" fill="#F2C641" stroke="${K}" stroke-width="1.4"/>`
    + '<path d="M9 23.6l4.4-1.1" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>';
  /** A car seen from above, pointing right (rotated for Red, which drives up). */
  const CAR = '<rect class="dg-tyre" x="8" y="5.5" width="8" height="5" rx="1.6"/><rect class="dg-tyre" x="24" y="5.5" width="8" height="5" rx="1.6"/>'
    + '<rect class="dg-tyre" x="8" y="29.5" width="8" height="5" rx="1.6"/><rect class="dg-tyre" x="24" y="29.5" width="8" height="5" rx="1.6"/>'
    + '<rect class="dg-body" x="3.5" y="8.5" width="33" height="23" rx="8"/>'
    + '<rect class="dg-glass" x="22" y="12.5" width="7.5" height="15" rx="2.5"/><rect class="dg-glass" x="8.5" y="13.5" width="5" height="13" rx="2"/>'
    + '<circle class="dg-lamp" cx="34.5" cy="13" r="1.8"/><circle class="dg-lamp" cx="34.5" cy="27" r="1.8"/>'
    + '<path class="dg-shine" d="M9 11.5h10"/>';

  const game = App.registerBoardGame({
    id: 'dodgem',
    name: T('Dodgem', 'Dodgem'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Race your cars across the little board before your opponent, but never box them in.', 'Rijd je auto\'s eerder over het bordje dan de ander, maar zet hem nooit klem.'),
    tags: 'dodgem cars race blocking colin vout winning ways auto racen klem',
    icon: '<path d="M3 16.5v-3.2c0-.9.6-1.6 1.4-1.8l2.4-.6 2.4-3.3c.4-.6 1.1-.9 1.8-.9h4.5c.7 0 1.4.4 1.8 1l2.1 3.1 1.3.4c.8.3 1.3 1 1.3 1.8v3.5"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M10 11h7"/>',
    art: ART,
    help: T(
      '<p>Each player has a row of little cars. <b>Blue</b> starts on the left and drives <b>right</b>; <b>Red</b> starts at the bottom and drives <b>up</b>. Blue moves first.</p>'
      + '<ul><li>On your turn, move one car one square: <b>forwards</b> or to <b>either side</b>, never backwards. Blue goes right, up or down; Red goes up, left or right. The square must be empty: cars never jump or crash.</li>'
      + '<li>A car on its last column (Blue) or top row (Red) can drive <b>off the board</b>. Tap the striped exit next to it.</li>'
      + '<li>The first player to get <b>all their cars off</b> the board wins.</li>'
      + '<li>But careful: if your move leaves your opponent <b>without a move</b>, you <b>lose</b>. Blocking is good, boxing in completely is not.</li></ul>'
      + '<p>Tap one of your cars (cars that can move have a ring), then tap where it goes. A draw: the same position three times, or 20 moves each without any car driving forward.</p>'
      + '<p>On 3×3 each player has two cars; 4×4 and 5×5 give three and four. The hard computer plays 3×3 perfectly: the first player can always win, but only with precise play.</p>',
      '<p>Iedere speler heeft een rijtje autootjes. <b>Blauw</b> begint links en rijdt naar <b>rechts</b>; <b>Rood</b> begint onderaan en rijdt naar <b>boven</b>. Blauw begint.</p>'
        + '<ul><li>Zet in je beurt één auto één vakje: <b>vooruit</b> of <b>opzij</b>, nooit achteruit. Blauw gaat naar rechts, omhoog of omlaag; Rood gaat omhoog, naar links of naar rechts. Het vakje moet leeg zijn: auto\'s springen en botsen nooit.</li>'
        + '<li>Een auto in zijn laatste kolom (Blauw) of bovenste rij (Rood) kan <b>van het bord</b> rijden. Tik op de gestreepte uitgang ernaast.</li>'
        + '<li>Wie als eerste <b>al zijn auto\'s eraf</b> heeft, wint.</li>'
        + '<li>Maar let op: laat je zet de ander <b>geen enkele zet</b> over, dan <b>verlies</b> je. Blokkeren is goed, helemaal klem zetten niet.</li></ul>'
        + '<p>Tik een eigen auto aan (auto\'s die kunnen rijden hebben een ring) en tik waar hij heen gaat. Remise: drie keer dezelfde stand, of 20 zetten per speler zonder dat er een auto vooruit rijdt.</p>'
        + '<p>Op 3×3 heeft iedere speler twee auto\'s; 4×4 en 5×5 geven er drie en vier. De moeilijke computer speelt 3×3 perfect: wie begint kan altijd winnen, maar alleen met precies spel.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a car, then a square or exit', 'Tik een auto, dan een vak of uitgang'), do: T('Pick a car, then where it goes', 'Kies een auto, dan waar hij heen gaat') },
      { keys: 'Esc', touch: T('Tap the car again', 'Tik nog eens op de auto'), do: T('Put the car back', 'Auto loslaten') },
    ],
    players: { min: 2, max: 2 },
    options: [{ key: 'size', label: T('Board', 'Bord'), choices: [[3, '3×3'], [4, '4×4'], [5, '5×5']], def: 3 }],
    score: { unit: 'points', better: 'max' },
    daily: true,
    levels,
    tune: TUNE,
    achievements: [
      { id: 'perfect', name: T('Beat the machine', 'De machine verslagen'), desc: T('Beat the hard computer on 3×3, where it plays perfectly.', 'Win op 3×3 van de moeilijke computer, die daar perfect speelt.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 3 && String(e.options && e.options.ai) === '2') },
      { id: 'shutout', name: T('Clean getaway', 'Schone ontsnapping'), desc: T('Beat the computer before it gets a single car off the board.', 'Win van de computer voordat die één auto van het bord heeft.'), icon: 'flame', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.theirsOff === 0) },
      { id: 'boxed', name: T('Boxed in, still won', 'Klem en toch gewonnen'), desc: T('Win because your opponent left you without a move.', 'Win doordat de ander je geen zet meer liet.'), icon: 'bulb', test: (e) => !!(e.data && e.data.won && e.data.reason === 'blocked') },
      { id: 'highway', name: T('Highway', 'Snelweg'), desc: T('Beat the computer on 5×5.', 'Win op 5×5 van de computer.'), icon: 'globe', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 5) },
    ],
    rules,
    css: `
    .dg { width: min(100%, 430px); display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .dg-frame { width: 100%; padding: 8px; border-radius: 16px; border: 2px solid var(--ill-ink); background: var(--p-green);
      background-image: radial-gradient(rgba(255,255,255,.1) 1.2px, transparent 1.6px); background-size: 9px 9px;
      box-shadow: 0 5px 0 color-mix(in srgb, var(--p-green) 60%, #000), 0 5px 0 2px var(--ill-ink), 0 11px 0 2px var(--ill-shadow); margin-bottom: 10px; }
    .dg-board { display: grid; gap: 4px; aspect-ratio: 1; }
    .dg-c { position: relative; border: 0; padding: 0; margin: 0; min-width: 0; min-height: 0; border-radius: 8px; display: grid; place-items: center; background: none; outline: none; cursor: default; }
    .dg-c.sq { background: #59546A; box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 -4px 0 rgba(0,0,0,.18);
      background-image: linear-gradient(90deg, transparent 47%, rgba(255,255,255,.16) 47% 53%, transparent 53%); }
    .dg-c.xb, .dg-c.xr { border-radius: 8px; box-shadow: inset 0 0 0 2px var(--ill-ink); opacity: .9;
      background: repeating-linear-gradient(var(--a), var(--p-paper) 0 7px, #3B3546 7px 14px); }
    .dg-c.xb { --a: 0deg; }
    .dg-c.xr { --a: 90deg; }
    .dg-c.xb::before, .dg-c.xr::before { content: ""; grid-area: 1 / 1; width: 34%; aspect-ratio: 1; border: solid var(--ill-ink); border-width: 4px 4px 0 0; background: none; opacity: .5; transform: rotate(var(--r)); }
    .dg-c.xb::before { --r: 45deg; margin-right: 12%; }
    .dg-c.xr::before { --r: -45deg; margin-top: 12%; }
    .dg-c.xb.na, .dg-c.xr.na { opacity: .32; }
    .dg-c.cn { pointer-events: none; }
    .dg-c.can { cursor: pointer; }
    .dg-c:focus-visible { box-shadow: inset 0 0 0 2px var(--ill-ink), 0 0 0 3px var(--p-blue); z-index: 4; }
    .dg-c.last::after { content: ""; position: absolute; left: 8%; top: 8%; width: 16%; aspect-ratio: 1; border-radius: 50%; background: var(--p-yellow); box-shadow: 0 0 0 1.5px var(--ill-ink); z-index: 2; }
    .dg-c.sel { background-color: color-mix(in srgb, var(--p-teal) 65%, #59546A); }
    /* the dot is in the flow (same grid area as an exit's arrow): in WebKit (Safari on iPhone) an empty square button
       whose only child is absolutely placed collapses to zero height, so the square vanished and could not be tapped */
    .dg-c.tg .dg-dot { grid-area: 1 / 1; position: relative; width: 30%; aspect-ratio: 1; border-radius: 50%; background: var(--p-teal); box-shadow: 0 0 0 2.5px var(--ill-ink); z-index: 3; }
    .dg-c.tg.xb, .dg-c.tg.xr { opacity: 1; }
    .dg-car { width: 84%; height: 84%; position: relative; z-index: 1; pointer-events: none; filter: drop-shadow(0 2.5px 0 rgba(35,31,42,.45)); }
    .dg-car.r { transform: rotate(-90deg); }
    .dg-car .dg-body { stroke: var(--ill-ink); stroke-width: 2.5; }
    .dg-car.b .dg-body { fill: var(--p-blue); }
    .dg-car.r .dg-body { fill: var(--p-red); }
    .dg-car .dg-tyre { fill: #231F2A; }
    .dg-car .dg-glass { fill: #CFE6F5; stroke: var(--ill-ink); stroke-width: 2; }
    .dg-car .dg-lamp { fill: var(--p-yellow); stroke: var(--ill-ink); stroke-width: 1.2; }
    .dg-car .dg-shine { stroke: rgba(255,255,255,.55); stroke-width: 2; stroke-linecap: round; fill: none; }
    .dg-c.mv::before { content: ""; position: absolute; inset: 5%; border-radius: 50%; box-shadow: 0 0 0 3px var(--p-teal); pointer-events: none; }
    .dg-car.land { animation: dg-land .26s var(--ease); }
    .dg-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 420px; }
    .dg-status b { color: var(--ink); }
    .dg-key { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; font-size: 13px; color: var(--muted); }
    .dg-key span { display: inline-flex; align-items: center; gap: 5px; }
    .dg-key svg { width: 22px; height: 22px; }
    .tb-players:has(+ .board-stage .dg) .tb-player[data-seat="0"] .sw { background: var(--p-blue) !important; box-shadow: 0 0 0 1.5px var(--ill-ink); }
    .tb-players:has(+ .board-stage .dg) .tb-player[data-seat="1"] .sw { background: var(--p-red) !important; box-shadow: 0 0 0 1.5px var(--ill-ink); }
    @keyframes dg-land { from { transform: var(--tf, rotate(0deg)) scale(1.18); } }
    .dg-car.r.land { --tf: rotate(-90deg); }
    @media (prefers-reduced-motion: reduce) { .dg-car.land { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        const ctx = api.ctx;
        final = null;
        const n = api.state.n, W = n + 1;
        const svgCar = (p) => { const s = ctx.svg(CAR, 'dg-car ' + (p === 0 ? 'b' : 'r'), '0 0 40 40'); s.setAttribute('aria-hidden', 'true'); return s; };
        // the grid: a row of exits above the board (Red), a column of exits to its right (Blue), and a corner
        const board = h('div', { class: 'dg-board board', role: 'group', 'aria-label': T('Dodgem board', 'Dodgem-bord'), style: { gridTemplateColumns: 'repeat(' + W + ', 1fr)', gridTemplateRows: 'repeat(' + W + ', 1fr)' } });
        const cells = [];
        for (let vr = 0; vr < W; vr++) {
          for (let vc = 0; vc < W; vc++) {
            let c;
            if (vr === 0 && vc === n) c = h('div', { class: 'dg-c cn', 'aria-hidden': 'true' });
            else if (vr === 0) c = h('button', { class: 'dg-c xr', onclick: () => tap({ exit: 1, at: vc }) });
            else if (vc === n) c = h('button', { class: 'dg-c xb', onclick: () => tap({ exit: 0, at: (vr - 1) * n + n - 1 }) });
            else { const sq = (vr - 1) * n + vc; c = h('button', { class: 'dg-c sq', onclick: () => tap({ sq }) }); c._sq = sq; }
            c._vr = vr; c._vc = vc;
            cells.push(board.appendChild(c));
          }
        }
        const status = h('div', { class: 'dg-status', 'aria-live': 'polite' });
        const key = h('div', { class: 'dg-key' },
          h('span', null, svgCar(0), T('Blue drives right', 'Blauw rijdt naar rechts')),
          h('span', null, svgCar(1), T('Red drives up', 'Rood rijdt omhoog')));
        el.appendChild(h('div', { class: 'dg' }, h('div', { class: 'dg-frame' }, board), status, key));
        ctx.input.grid(board, '.dg-c', { cols: W, start: W * (n - 1) + 1 });
        ctx.input.on('back', () => { if (sel < 0) return false; sel = -1; draw(); });

        let S = api.state, I = null, sel = -1, prevB = null;
        const myMoves = () => (I && I.myTurn ? api.legal(S) : []);
        /** The move that ends on this cell for the selected car, if any. */
        function moveTo(target) {
          if (sel < 0) return null;
          return myMoves().find((m) => m[0] === sel && (target.sq != null ? m[1] === target.sq : m[1] === -1 && S.turn === target.exit && m[0] === target.at)) || null;
        }
        function tap(target) {
          if (!I || !I.myTurn) return;
          const m = moveTo(target);
          if (m) { sel = -1; api.move(m); return; }
          if (target.sq != null && myMoves().some((x) => x[0] === target.sq) && target.sq !== sel) sel = target.sq;
          else sel = -1;
          draw();
        }
        const NAME = [T('blue car', 'blauwe auto'), T('red car', 'rode auto')];

        function draw(anim) {
          if (!I) return;
          const ms = myMoves(), movable = new Set(ms.map((m) => m[0]));
          const tg = sel >= 0 ? ms.filter((m) => m[0] === sel) : [];
          const last = Array.isArray(I.last) ? I.last : null;
          for (const c of cells) {
            if (c._vr === 0 && c._vc === n) continue;
            const cls = ['dg-c'];
            let label = '';
            if (c._sq != null) {
              const sq = c._sq, v = S.b[sq];
              cls.push('sq');
              if (sq === sel) cls.push('sel');
              const isTg = tg.some((m) => m[1] === sq);
              if (isTg) cls.push('tg');
              if (sel < 0 && movable.has(sq)) cls.push('mv');
              if (last && last[1] === sq && v) cls.push('last');
              if (I.myTurn && (movable.has(sq) || isTg)) cls.push('can');
              const k = String(v);
              const landed = anim && last && last[1] === sq;
              if (c._k !== k || landed || isTg !== !!c._tg) {
                const kids = [];
                if (v) { const car = svgCar(v - 1); if (landed && !App.reducedMotion()) car.classList.add('land'); kids.push(car); }
                if (isTg) kids.push(h('span', { class: 'dg-dot' }));
                c.replaceChildren(...kids);
                c._k = k; c._tg = isTg;
              }
              label = colName(n, sq) + (v ? ', ' + NAME[v - 1] : T(', empty', ', leeg')) + (sq === sel ? T(', selected', ', gekozen') : '') + (isTg ? T(', can drive here', ', kan hierheen') : '');
            } else {
              // an exit: Blue's to the right of each row, Red's above each column
              const side = c._vc === n ? 0 : 1, from = side === 0 ? (c._vr - 1) * n + n - 1 : c._vc;
              cls.push(side === 0 ? 'xb' : 'xr');
              const isTg = tg.some((m) => m[1] === -1 && m[0] === from && S.turn === side);
              if (isTg) cls.push('tg', 'can');
              else if (sel >= 0 || S.turn !== side) cls.push('na');
              if (isTg !== !!c._tg) { c.replaceChildren(...(isTg ? [h('span', { class: 'dg-dot' })] : [])); c._tg = isTg; }
              label = side === 0 ? T('Exit for Blue, row ', 'Uitgang voor Blauw, rij ') + (n - (c._vr - 1)) : T('Exit for Red, column ', 'Uitgang voor Rood, kolom ') + 'ABCDE'[c._vc];
              if (isTg) label += T(', drive off here', ', hier van het bord');
            }
            c.className = cls.join(' ');
            c.setAttribute('aria-label', label);
          }
          prevB = S.b;

          const names = I.players.map((p) => p.name), res = I.result;
          const tally = h('span', null, ' · ', SIDE[0] + ' ' + S.off[0] + '/' + (n - 1), ' · ', SIDE[1] + ' ' + S.off[1] + '/' + (n - 1), T(' off', ' eraf'));
          if (res) {
            status.replaceChildren(h('b', null, REASON[res.reason] || ''), res.winner >= 0 ? ' ' + SIDE[res.winner] + ' (' + names[res.winner] + T(') wins.', ') wint.') : '');
            return;
          }
          const lead = sel >= 0 ? T('Tap where the car goes.', 'Tik waar de auto heen gaat.') : I.myTurn ? T('Tap one of your cars.', 'Tik een van je auto\'s aan.') : '';
          status.replaceChildren(h('b', null, SIDE[S.turn]), ' (' + names[S.turn] + T(') to move', ') aan zet'), tally, lead ? h('br') : '', lead);
        }

        return {
          render(s, info) {
            const changed = s !== S;
            if (changed || !info.myTurn) sel = -1;
            const anim = changed && prevB && Array.isArray(info.last) && S.ply + 1 === s.ply;
            S = s; I = info;
            if (info.over) final = { s, info };
            draw(anim);
          },
        };
      },
    },
  });

  game.rules = rules; // for tests and tools

  /* Pass extra facts to the game on finish (levels and achievements read them as data). */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => {
      const r = final && final.info.result, why = r && REASON[r.reason];
      const text = why ? why + (o && o.text ? ' ' + o.text : '') : o && o.text;
      return ctx.finish(Object.assign({}, o, { text, data: Object.assign({}, o && o.data, collect()) }));
    };
    return mount0.call(this, root, c);
  };
})(window.App);
