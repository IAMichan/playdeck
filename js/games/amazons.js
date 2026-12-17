/* Game of the Amazons (Walter Zamkauskas, 1988). On a 10×10 board (8×8 and 6×6 for quicker games) each player has four
   amazons that move like chess queens. A turn is two steps: move one of your amazons any distance in a straight or
   diagonal line over empty squares, then from its new square shoot an arrow the same way. The arrow burns the square
   it lands on: nobody can ever stand on it or pass it again. Whoever cannot make a move on their turn loses. White
   moves first.
   Squares i = r * n + c, row 0 at the top (rank n). A move is [from, to, arrow].
   The end comes early once every empty area is closed off and holds amazons of only one colour: each player then has
   at most as many moves left as there are empty squares in their own areas, and at least as many as a simple walk
   (step to a neighbouring square, shoot back where you came from) can make. As soon as that settles who runs out
   first, the game ends; otherwise it simply goes on.
   State (JSON): n, b (0 empty, 1 white amazon, 2 black amazon, 3 arrow), turn, ply, ar (arrows shot per player), tn.
   The computer (custom ai, in time slices so the page never freezes): every move is scored by territory (which side
   reaches each empty square in fewer queen moves) and mobility; the hard computer also looks at the best reply to
   its most promising moves. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- Sandbox values (tune): copied into the state, the rules stay pure ---------- */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'amz', name: T('Amazons each', 'Amazones per speler'), desc: T('How many amazons each player starts with.', 'Met hoeveel amazones iedere speler begint.'), min: 1, max: 4, step: 1, def: 4, restart: true },
    { key: 'burn', name: T('Burnt squares at the start', 'Verbrande vakken bij de start'), desc: T('Pairs of squares that are already burnt when the game starts, mirrored so it stays fair.', 'Paren vakken die al verbrand zijn bij de start, gespiegeld zodat het eerlijk blijft.'), min: 0, max: 6, step: 1, def: 0, restart: true, fmt: (v) => String(v * 2) },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the hard computer may look at replies.', 'Hoe lang de moeilijke computer naar antwoorden mag kijken.'), min: 0.25, max: 2, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- geometry ---------- */
  const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const GEO = {};
  /** RAY[sq * 8 + d]: the squares from sq in direction d, nearest first; NB[sq]: the (up to 8) neighbours. */
  function geo(n) {
    if (GEO[n]) return GEO[n];
    const RAY = [], NB = [];
    for (let sq = 0; sq < n * n; sq++) {
      const r0 = Math.floor(sq / n), c0 = sq % n, nb = [];
      for (const [dr, dc] of DIRS) {
        const out = [];
        let r = r0 + dr, c = c0 + dc;
        while (r >= 0 && r < n && c >= 0 && c < n) { out.push(r * n + c); r += dr; c += dc; }
        RAY.push(Int16Array.from(out));
        if (out.length) nb.push(out[0]);
      }
      NB.push(Int16Array.from(nb));
    }
    return (GEO[n] = { n, N: n * n, RAY, NB });
  }

  /** Starting squares [white, black] for an n×n board: the back pair first, then the side pair (Sandbox: fewer). */
  function starts(n, k) {
    const side = n === 10 ? 6 : n === 8 ? 5 : 4, a = n / 2 - 2, z = n / 2 + 1;
    const w = [[n - 1, a], [n - 1, z], [side, 0], [side, n - 1]].slice(0, k);
    return [w.map(([r, c]) => r * n + c), w.map(([r, c]) => (n - 1 - r) * n + c)];
  }

  /** Squares reachable in one queen move from sq on board b. */
  function reach(b, g, sq) {
    const out = [];
    for (let d = 0; d < 8; d++) { const ray = g.RAY[sq * 8 + d]; for (let k = 0; k < ray.length && !b[ray[k]]; k++) out.push(ray[k]); }
    return out;
  }
  /** Can player p move at all? (Stepping next door and shooting back is always possible if a neighbour is empty.) */
  function canMove(b, g, p) {
    for (let i = 0; i < g.N; i++) if (b[i] === p + 1) for (const q of g.NB[i]) if (!b[q]) return true;
    return false;
  }
  function gen(b0, n, p) {
    const g = geo(n), b = b0.slice(), me = p + 1, out = [];
    for (let f = 0; f < g.N; f++) {
      if (b[f] !== me) continue;
      b[f] = 0;
      for (const t of reach(b, g, f)) { b[t] = me; for (const a of reach(b, g, t)) out.push([f, t, a]); b[t] = 0; }
      b[f] = me;
    }
    return out;
  }

  /* ---------- closed-off areas ---------- */
  /** The empty areas (8-connected) and which colours touch them: { id (per square, -1 = not empty), size, mask }. */
  function areas(b, g) {
    const id = new Int16Array(g.N).fill(-1), size = [], mask = [], st = [];
    for (let i = 0; i < g.N; i++) {
      if (b[i] || id[i] >= 0) continue;
      const k = size.length;
      let sz = 0, m = 0;
      id[i] = k; st.push(i);
      while (st.length) {
        const x = st.pop();
        sz++;
        for (const q of g.NB[x]) { const v = b[q]; if (!v && id[q] < 0) { id[q] = k; st.push(q); } else if (v === 1 || v === 2) m |= v; }
      }
      size.push(sz); mask.push(m);
    }
    return { id, size, mask };
  }
  /** Empty squares in the areas that touch player p's amazons (p's room to move). */
  function space(b, n, p) {
    const A = areas(b, geo(n));
    let k = 0;
    A.mask.forEach((m, i) => { if (m & (p + 1)) k += A.size[i]; });
    return k;
  }
  /** Moves player p can surely still make: step to a neighbouring empty square and burn the square left behind,
      always into the neighbour with the fewest onward exits (a dead end only when nothing else is left). */
  function walk(b0, g, p) {
    const b = b0.slice(), me = p + 1;
    let k = 0;
    for (;;) {
      let bf = -1, bt = -1, bd = 99;
      for (let i = 0; i < g.N; i++) {
        if (b[i] !== me) continue;
        for (const q of g.NB[i]) {
          if (b[q]) continue;
          let d = 0;
          for (const x of g.NB[q]) if (!b[x] && x !== i) d++;
          const w = d === 0 ? 50 : d;
          if (w < bd) { bd = w; bf = i; bt = q; }
        }
      }
      if (bf < 0) return k;
      b[bf] = 3; b[bt] = me; k++;
    }
  }
  /** Once every area holds one colour only: { lo, up } moves left per player, else null. */
  function sealed(b, n) {
    const g = geo(n), A = areas(b, g);
    if (A.mask.some((m) => m === 3)) return null;
    const up = [0, 0];
    A.mask.forEach((m, i) => { if (m === 1) up[0] += A.size[i]; else if (m === 2) up[1] += A.size[i]; });
    return { lo: [walk(b, g, 0), walk(b, g, 1)], up };
  }

  const rules = {
    setup(rng, o) {
      const n = [6, 8, 10].includes(+(o && o.size)) ? +o.size : 10, tune = tuneOf(o);
      const b = Array(n * n).fill(0), [w, k] = starts(n, Math.max(1, Math.min(4, Math.round(tune.amz))));
      w.forEach((i) => (b[i] = 1));
      k.forEach((i) => (b[i] = 2));
      // Sandbox: burnt squares in mirrored pairs, never right next to an amazon
      const g = geo(n), near = (i) => b[i] || g.NB[i].some((q) => b[q] === 1 || b[q] === 2);
      for (let pair = 0, tries = 0; pair < tune.burn && tries < 400; tries++) {
        const r = rng.int(n / 2), c = rng.int(n), i = r * n + c, j = (n - 1 - r) * n + c;
        if (near(i) || near(j)) continue;
        b[i] = 3; b[j] = 3; pair++;
      }
      return { n, b, turn: 0, ply: 0, ar: [0, 0], tn: tune };
    },
    moves: (s) => (rules.result(s) ? [] : gen(s.b, s.n, s.turn)),
    valid(s, m) {
      if (!Array.isArray(m) || m.length !== 3 || !m.every((x) => Number.isInteger(x) && x >= 0 && x < s.n * s.n) || rules.result(s)) return false;
      const g = geo(s.n), b = s.b.slice(), [f, t, a] = m;
      if (b[f] !== s.turn + 1 || !reach(b, g, f).includes(t)) return false;
      b[f] = 0; b[t] = s.turn + 1;
      return reach(b, g, t).includes(a);
    },
    apply(s, m) {
      const b = s.b.slice(), ar = s.ar.slice(), [f, t, a] = m;
      b[f] = 0; b[t] = s.turn + 1; b[a] = 3;
      ar[s.turn]++;
      const out = { n: s.n, b, turn: 1 - s.turn, ply: s.ply + 1, ar };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      const g = geo(s.n), x = s.turn, y = 1 - x;
      if (!canMove(s.b, g, x)) return { winner: y, reason: 'stuck' };
      const sl = sealed(s.b, s.n);
      // the player to move wins when they can make more moves than the other
      if (sl && sl.lo[x] > sl.up[y]) return { winner: x, reason: 'sealed', left: [sl.lo[x], sl.up[y]] };
      if (sl && sl.up[x] <= sl.lo[y]) return { winner: y, reason: 'sealed', left: [sl.lo[y], sl.up[x]] };
      return null;
    },
    /* Score against the computer: a win gives 100 plus the empty squares left in your areas (up to 100); win or lose,
       every arrow you shot counts 1, so lasting longer helps. */
    points(s, i) {
      const r = rules.result(s);
      if (r && r.winner === i) return 100 + Math.min(100, space(s.b, s.n, i)) + s.ar[i];
      return s.ar[i];
    },
    evaluate: (s, p) => evalPos(Int8Array.from(s.b), geo(s.n), p, s.turn, scratch(s.n)),
    ai: (s, level, rng, ctl) => aiMove(s, level, rng, ctl),
  };

  /* ---------- evaluation: territory by queen distance, and mobility ---------- */
  const INF = 99;
  const SCR = {};
  const scratch = (n) => SCR[n] || (SCR[n] = { d0: new Int8Array(n * n), d1: new Int8Array(n * n), q: new Int16Array(n * n * 2) });
  /** Fewest queen moves from any amazon of colour v to every square (INF where it can't get). */
  function qdist(b, g, v, out, q) {
    out.fill(INF);
    let head = 0, tail = 0;
    for (let i = 0; i < g.N; i++) if (b[i] === v) { out[i] = 0; q[tail++] = i; }
    while (head < tail) {
      const x = q[head++], d = out[x] + 1;
      for (let dir = 0; dir < 8; dir++) {
        const ray = g.RAY[x * 8 + dir];
        for (let k = 0; k < ray.length; k++) {
          const t = ray[k];
          if (b[t]) break;
          if (out[t] > d) { out[t] = d; q[tail++] = t; }
        }
      }
    }
  }
  function mobility(b, g, v) {
    let sum = 0;
    for (let i = 0; i < g.N; i++) {
      if (b[i] !== v) continue;
      let m = 0;
      for (let dir = 0; dir < 8; dir++) { const ray = g.RAY[i * 8 + dir]; for (let k = 0; k < ray.length && !b[ray[k]]; k++) m++; }
      sum += m === 0 ? -8 : Math.sqrt(m);
    }
    return sum;
  }
  /** The position for player me, with toMove to move: positive is good for me. ±1000 when someone is stuck. */
  function evalPos(b, g, me, toMove, sc) {
    if (!canMove(b, g, toMove)) return toMove === me ? -1000 : 1000;
    qdist(b, g, 1, sc.d0, sc.q);
    qdist(b, g, 2, sc.d1, sc.q);
    let terr = 0, empty = 0;
    const tie = toMove === 0 ? 0.2 : -0.2;
    for (let i = 0; i < g.N; i++) {
      if (b[i]) continue;
      empty++;
      const a = sc.d0[i], c = sc.d1[i];
      if (a < c) terr++; else if (c < a) terr--; else if (a < INF) terr += tie;
    }
    const v = terr + (1.6 * empty / g.N) * (mobility(b, g, 1) - mobility(b, g, 2));
    return me === 0 ? v : -v;
  }

  /* ---------- the computer: thinks in small slices, so the page never freezes ---------- */
  const now = () => performance.now();
  const yieldNow = (() => {
    if (typeof MessageChannel === 'undefined') return (fn) => setTimeout(fn, 0);
    const ch = new MessageChannel(), q = [];
    ch.port1.onmessage = () => { const f = q.shift(); if (f) f(); };
    return (fn) => { q.push(fn); ch.port2.postMessage(0); };
  })();
  let sliceEnd = 0;

  function* think(s, level, rng) {
    const n = s.n, g = geo(n), b = Int8Array.from(s.b), me = s.turn, M = me + 1, op = 1 - me, O = op + 1, sc = scratch(n);
    const e = tn(s, 'err'), th = tn(s, 'think'), t0 = now();
    let cnt = 0;
    // one ply: every move, scored with the opponent to move
    const cand = [];
    for (let f = 0; f < g.N; f++) {
      if (b[f] !== M) continue;
      b[f] = 0;
      for (const t of reach(b, g, f)) {
        b[t] = M;
        for (const a of reach(b, g, t)) {
          b[a] = 3;
          cand.push([f, t, a, evalPos(b, g, me, op, sc)]);
          b[a] = 0;
          if ((++cnt & 31) === 0 && now() > sliceEnd) yield;
        }
        b[t] = 0;
      }
      b[f] = M;
    }
    if (!cand.length) return null;
    const noise = level === 0 ? 7 * e : level === 1 ? 1.2 * e : 0.15 * e;
    for (const c of cand) c[3] += rng.next() * noise;
    cand.sort((x, y) => y[3] - x[3]);
    if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(cand).slice(0, 3);
    if (level === 0) return cand[rng.int(Math.min(cand.length, 1 + Math.floor(cand.length * 0.15)))].slice(0, 3);
    if (level === 1 || cand[0][3] >= 900) return cand[0].slice(0, 3);
    // two plies for the best candidates: the opponent's best reply, cut off as soon as it is worse than the best so far
    const budget = 1400 * th, top = Math.min(cand.length, 24);
    let best = cand[0], bestV = -Infinity;
    for (let k = 0; k < top && (k === 0 || now() - t0 < budget); k++) {
      const [f, t, a] = cand[k];
      b[f] = 0; b[t] = M; b[a] = 3;
      let worst = Infinity, cut = false;
      for (let f2 = 0; f2 < g.N && !cut; f2++) {
        if (b[f2] !== O) continue;
        b[f2] = 0;
        for (const t2 of reach(b, g, f2)) {
          b[t2] = O;
          for (const a2 of reach(b, g, t2)) {
            b[a2] = 3;
            const v = evalPos(b, g, me, me, sc);
            b[a2] = 0;
            if (v < worst) { worst = v; if (worst <= bestV) { cut = true; break; } }
            if ((++cnt & 31) === 0 && now() > sliceEnd) yield;
          }
          b[t2] = 0;
          if (cut) break;
        }
        b[f2] = O;
      }
      b[a] = 0; b[t] = 0; b[f] = M;
      if (worst === Infinity) worst = 1000; // the opponent has no move left
      if (!cut && worst + rng.next() * noise > bestV) { bestV = worst; best = cand[k]; }
    }
    return best.slice(0, 3);
  }
  function aiMove(s, level, rng, ctl) {
    return new Promise((resolve) => {
      const it = think(s, level, rng);
      const step = () => {
        if (ctl && ctl.cancelled) return resolve(null);
        sliceEnd = now() + 12;
        const r = it.next();
        if (r.done) resolve(r.value); else yieldNow(step);
      };
      step();
    });
  }

  /* ---------- levels: from the little board against an easy computer to the hard one on 10×10 ---------- */
  const LV = [];
  const add = (k, n, ai) => { for (let i = 0; i < k; i++) LV.push([n, ai]); };
  add(4, 6, '0'); add(4, 8, '0'); add(3, 10, '0'); add(4, 6, '1'); add(4, 8, '1'); add(3, 10, '1'); add(3, 6, '2'); add(3, 8, '2'); add(2, 10, '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const NEED = { 6: 4, 8: 8, 10: 12 };
  const levels = {
    count: LV.length,
    worlds: [[T('First arrows', 'Eerste pijlen'), 1], [T('Burning plains', 'Brandende vlakte'), 12], [T('Queen of the board', 'Koningin van het bord'), 23]],
    get(n) {
      const [size, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { size, ai },
        goal: T(`Beat the ${AI_TXT[ai]} computer (${size}×${size})`, `Win van de ${AI_TXT[ai]} computer (${size}×${size})`),
        stars: (r) => (r.hints ? 1 : r.data && r.data.space >= NEED[size] ? 3 : 2),
        starsText: T(`Three stars: win without Undo with at least ${NEED[size]} empty squares left in your own areas.`, `Drie sterren: win zonder Ongedaan met minstens ${NEED[size]} lege vakken in je eigen gebied.`),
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
    const d = { vsAI: info.players.some((p) => p.ai), size: s.n, reason: r.reason };
    if (me == null) return d;
    return Object.assign(d, { won: r.winner === me, space: space(s.b, s.n, me), arrows: s.ar[me] });
  }

  const SIDE = [T('White', 'Wit'), T('Black', 'Zwart')];
  const cname = (n, i) => 'abcdefghij'[i % n] + (n - Math.floor(i / n));
  const reasonText = (r) => (r.reason === 'stuck' ? T('No move left.', 'Geen zet meer.')
    : r.reason === 'sealed' ? T(`Every area is closed off: ${r.left[0]} moves or more against at most ${r.left[1]}.`, `Alle gebieden zijn afgesloten: ${r.left[0]} zetten of meer tegen hooguit ${r.left[1]}.`) : '');

  /* ---------- art and icon ---------- */
  const K = '#231F2A';
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="${K}" stroke-width="2"/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="22" cy="41" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    // the amazon: a queen piece with a thick base
    + `<path d="M9.5 37.5c0-2.6 2-4 4-4.6h13c2 .6 4 2 4 4.6v1.5h-21z" fill="#CFC3A8" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M9.5 36c0-2.6 2-4 4-4.6h13c2 .6 4 2 4 4.6z" fill="#FBF6EA" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M14.5 31.4l1.8-10.6h7.4l1.8 10.6z" fill="#FBF6EA" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M12.5 20.8l-1.6-9.2 4.6 3.6L20 8.4l4.5 6.8 4.6-3.6-1.6 9.2z" fill="#F2C641" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<circle cx="20" cy="7.2" r="2" fill="#F2C641" stroke="${K}" stroke-width="1.8"/>`
    + '<path d="M16 24.5l.6-2.6" stroke="rgba(255,255,255,.9)" stroke-width="1.6" stroke-linecap="round"/>'
    // the arrow she shoots
    + `<path d="M30.5 25.5L41 12.5" stroke="${K}" stroke-width="4.4" stroke-linecap="round"/><path d="M30.5 25.5L41 12.5" stroke="#A8743F" stroke-width="2" stroke-linecap="round"/>`
    + `<path d="M38.2 11.4l4.6-2.4-1 5.1z" fill="#D6453D" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>`
    + `<path d="M31.8 27.6l-3.6.4.6-3.8M33.4 25.6l-3.6.4.6-3.8" fill="none" stroke="${K}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`;
  const CROWN = '<path d="M5 17.5L3.5 8l5 4L12 5.5 15.5 12l5-4L19 17.5z"/>';
  const ARROW = '<path class="amz-shaft" d="M5 19L18 6"/><path class="amz-head" d="M15 4.5l5-1-1 5z"/><path class="amz-fl" d="M7.5 20.5l-3.5.5.5-3.5M10 18l-3.5.5.5-3.5"/>';

  const game = App.registerBoardGame({
    id: 'amazons',
    name: T('Amazons', 'Amazones'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Move like a queen, then shoot an arrow that burns a square for good: the last one who can move wins.', 'Zet als een koningin en schiet een pijl die een vak voorgoed verbrandt: wie als laatste kan zetten, wint.'),
    tags: 'amazons game of the amazons queen arrow territory amazones koningin pijl gebied',
    icon: '<path d="M4.5 20.5h10M6 20.5l1-5h5l1 5"/><path d="M6.5 15.5L5 8l3.2 2.6L9.5 6l1.4 4.6L14 8l-1.5 7.5"/><path d="M15 13l6-6M18.5 6.5L21 6l-.5 2.5"/>',
    art: ART,
    help: T(
      '<p>Each player has four <b>amazons</b>: White starts at the bottom and moves first, Black at the top.</p>'
      + '<ul><li>A turn has two steps. First <b>move</b> one of your amazons like a chess queen: any distance in a straight or diagonal line, over empty squares only.</li>'
      + '<li>Then, from where she landed, she <b>shoots an arrow</b> the same way: straight or diagonal, over empty squares. She may shoot back over or onto the square she just left.</li>'
      + '<li>The arrow <b>burns</b> its square for the rest of the game: nobody can stand on it, move through it or shoot over it. Nothing is ever captured.</li>'
      + '<li>If you <b>can\'t move</b> on your turn, you <b>lose</b>. So wall off space for yourself and lock the other player\'s amazons in.</li></ul>'
      + '<p>Tap an amazon (those that can move have a ring), tap where she goes, then tap where the arrow lands. Tap her again or press <b>Step back</b> to change the first step.</p>'
      + '<p><b>Counting</b>: once every empty area is closed off and holds amazons of one colour only, each player can make at most one move per empty square in their own areas. As soon as it is certain who runs out first, the game ends. Switch on <b>Territory</b> to see which side reaches each empty square first.</p>'
      + '<p>10×10 is the classic board; 8×8 and 6×6 are quicker.</p>',
      '<p>Iedere speler heeft vier <b>amazones</b>: Wit begint onderaan en zet als eerste, Zwart staat bovenaan.</p>'
        + '<ul><li>Een beurt heeft twee stappen. Eerst <b>zet</b> je een van je amazones als een koningin bij schaken: zo ver je wilt, recht of schuin, alleen over lege vakken.</li>'
        + '<li>Daarna <b>schiet</b> ze vanaf haar nieuwe vak <b>een pijl</b>, op dezelfde manier: recht of schuin, over lege vakken. Ze mag ook terugschieten over of op het vak dat ze net verliet.</li>'
        + '<li>De pijl <b>verbrandt</b> zijn vak voor de rest van het spel: niemand mag erop staan, erdoor zetten of eroverheen schieten. Er wordt nooit iets geslagen.</li>'
        + '<li>Kun je in je beurt <b>niet meer zetten</b>, dan <b>verlies</b> je. Bouw dus ruimte voor jezelf af en sluit de amazones van de ander in.</li></ul>'
        + '<p>Tik een amazone aan (die kunnen zetten hebben een ring), tik waar ze heen gaat en tik dan waar de pijl landt. Tik haar nog eens aan of druk op <b>Stap terug</b> om de eerste stap te veranderen.</p>'
        + '<p><b>Tellen</b>: zodra elk leeg gebied is afgesloten en alleen amazones van één kleur bevat, kan iedere speler hooguit één zet per leeg vak in zijn eigen gebieden doen. Staat vast wie als eerste niet meer kan, dan is het spel uit. Zet <b>Gebied</b> aan om te zien welke kant elk leeg vak het eerst bereikt.</p>'
        + '<p>10×10 is het klassieke bord; 8×8 en 6×6 gaan sneller.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap an amazon, a square, then the arrow square', 'Tik een amazone, een vak en dan het pijlvak'), do: T('Pick an amazon, where she goes, then where her arrow lands', 'Kies een amazone, waar ze heen gaat en waar haar pijl landt') },
      { keys: 'Esc', touch: T('Tap Step back', 'Tik op Stap terug'), do: T('Take back the last step of your move', 'De laatste stap van je zet terugnemen') },
      { keys: 'T', pad: 'X', touch: T('Tap the Territory switch', 'Tik op de schakelaar Gebied'), do: T('Show or hide who reaches each square first', 'Tonen of verbergen wie elk vak het eerst bereikt') },
    ],
    players: { min: 2, max: 2 },
    options: [{ key: 'size', label: T('Board', 'Bord'), choices: [[10, '10×10'], [8, '8×8'], [6, '6×6']], def: 10 }],
    score: { unit: 'points', better: 'max' },
    daily: true,
    levels,
    tune: TUNE,
    achievements: [
      { id: 'classic', name: T('The classic board', 'Het klassieke bord'), desc: T('Beat the computer on 10×10.', 'Win op 10×10 van de computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 10) },
      { id: 'lockdown', name: T('Lockdown', 'Op slot'), desc: T('Beat the computer by leaving it without a single move.', 'Win van de computer door hem geen enkele zet meer te laten.'), icon: 'flame', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.reason === 'stuck') },
      { id: 'room', name: T('Room to roam', 'Ruimte zat'), desc: T('Win with at least 20 empty squares left in your own areas.', 'Win met minstens 20 lege vakken in je eigen gebied.'), icon: 'globe', test: (e) => !!(e.data && e.data.won && e.data.space >= 20) },
      { id: 'queen', name: T('Warrior queen', 'Strijdkoningin'), desc: T('Beat the hard computer on 10×10.', 'Win op 10×10 van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 10 && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .amz { width: min(100%, 500px); display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .amz.n6 { width: min(100%, 420px); }
    .amz-frame { width: 100%; padding: 7px; border-radius: 14px; border: 2px solid var(--ill-ink);
      background: repeating-linear-gradient(94deg, transparent 0 10px, rgba(60, 30, 5, .13) 10px 12px, transparent 12px 21px, rgba(255, 230, 190, .1) 21px 23px), var(--p-wood-d);
      box-shadow: 0 5px 0 #7E5530, 0 5px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); margin-bottom: 10px; }
    .amz-grid { display: grid; aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 4px; overflow: hidden; }
    .amz-sq { position: relative; border: 0; padding: 0; margin: 0; min-width: 0; min-height: 0; aspect-ratio: 1; background: var(--p-cream); display: grid; place-items: center; outline: none; cursor: default; }
    .amz-sq.dk { background: var(--p-wood); }
    .amz-sq.can { cursor: pointer; }
    .amz-sq.lf::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 28%, transparent); }
    .amz-sq.lt::before, .amz-sq.la::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 55%, transparent); }
    .amz-sq.sel::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-teal) 55%, transparent); }
    .amz-sq.from::before { content: ""; position: absolute; inset: 12%; border-radius: 50%; border: 2.5px dashed var(--ill-ink); opacity: .55; }
    .amz-sq.tg::after { content: ""; position: absolute; width: 30%; aspect-ratio: 1; border-radius: 50%; background: var(--p-teal); box-shadow: 0 0 0 2px var(--ill-ink); z-index: 3; pointer-events: none; }
    .amz-sq.at::after { content: ""; position: absolute; width: 30%; aspect-ratio: 1; background: var(--p-red); box-shadow: 0 0 0 2px var(--ill-ink); transform: rotate(45deg); z-index: 3; pointer-events: none; }
    .amz-sq:focus-visible { box-shadow: inset 0 0 0 3px var(--p-blue); z-index: 4; }
    .amz-sq .tw, .amz-sq .tb { position: absolute; width: 26%; aspect-ratio: 1; border-radius: 3px; box-shadow: 0 0 0 1.4px var(--ill-ink); pointer-events: none; z-index: 2; }
    .amz-sq .tw { background: var(--p-paper); }
    .amz-sq .tb { background: var(--p-navy); border-radius: 50%; }
    .amz-pc { position: relative; width: 80%; aspect-ratio: 1; border-radius: 50%; margin-top: -7%; z-index: 1; pointer-events: none; display: grid; place-items: center;
      box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 0 0 4px rgba(255,255,255,.14), 0 3px 0 -1.5px var(--side), 0 3px 0 .5px var(--ill-ink); }
    .amz-pc.w { background: var(--p-paper); --side: #CFC3A8; }
    .amz-pc.b { background: var(--p-navy); --side: #100D16; }
    .amz-pc svg { width: 66%; height: 66%; fill: var(--p-yellow); stroke: var(--ill-ink); stroke-width: 1.8; stroke-linejoin: round; }
    .amz-pc.b svg { fill: #E9DFC9; }
    .amz-sq.mv .amz-pc { box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 0 0 4px rgba(255,255,255,.14), 0 3px 0 -1.5px var(--side), 0 3px 0 .5px var(--ill-ink), 0 0 0 3px var(--p-teal); }
    .amz-pc.moving { box-shadow: inset 0 0 0 2px var(--ill-ink), 0 0 0 3px var(--p-teal), 0 6px 0 -1px rgba(35,31,42,.35); transform: translateY(-6%); }
    .amz-pc.land { animation: amz-land .26s var(--ease); }
    .amz-x { position: absolute; inset: 0; background: #3B3546; box-shadow: inset 0 0 0 1.5px var(--ill-ink), inset 0 3px 0 rgba(0,0,0,.3); display: grid; place-items: center; z-index: 1; pointer-events: none;
      background-image: radial-gradient(circle at 50% 55%, rgba(214, 69, 61, .35), transparent 60%); }
    .amz-x svg { width: 74%; height: 74%; fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .amz-x .amz-shaft { stroke: #E3B873; stroke-width: 2.4; }
    .amz-x .amz-head { fill: #E9DFC9; stroke: #E9DFC9; stroke-width: 1; }
    .amz-x .amz-fl { stroke: #E9DFC9; stroke-width: 1.6; }
    .amz-sq.la .amz-x { box-shadow: inset 0 0 0 1.5px var(--ill-ink), inset 0 0 0 4px var(--p-yellow); }
    .amz-x.new { animation: amz-burn .35s var(--ease); }
    .amz-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 40px; max-width: 480px; }
    .amz-status b { color: var(--ink); }
    .amz-tools { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; }
    .tb-players:has(+ .board-stage .amz) .tb-player[data-seat="0"] .sw { background: var(--p-paper) !important; box-shadow: 0 0 0 1.5px var(--ill-ink); }
    .tb-players:has(+ .board-stage .amz) .tb-player[data-seat="1"] .sw { background: var(--p-navy) !important; box-shadow: 0 0 0 1.5px var(--ill-ink); }
    @keyframes amz-land { from { transform: translateY(-14%) scale(1.12); } }
    @keyframes amz-burn { from { transform: scale(.3); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .amz-pc.land, .amz-x.new { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        const ctx = api.ctx;
        final = null;
        const n = api.state.n, NN = n * n, g = geo(n);
        const grid = h('div', { class: 'amz-grid board', role: 'group', 'aria-label': T('Amazons board', 'Amazonebord'), style: { gridTemplateColumns: 'repeat(' + n + ', 1fr)' } });
        const cells = [];
        for (let i = 0; i < NN; i++) cells.push(grid.appendChild(h('button', { class: 'amz-sq', onclick: () => tap(i) })));
        const status = h('div', { class: 'amz-status', 'aria-live': 'polite' });
        const back = ctx.btn(T('Step back', 'Stap terug'), () => stepBack(), '', 'undo');
        let terrOn = ctx.setting('terr', false);
        const terrToggle = ctx.toggle(T('Territory', 'Gebied'), terrOn, (v) => { terrOn = v; ctx.setSetting('terr', v); draw(); });
        el.appendChild(h('div', { class: 'amz n' + n }, h('div', { class: 'amz-frame' }, grid), status, h('div', { class: 'amz-tools' }, back, terrToggle)));
        ctx.input.grid(grid, '.amz-sq', { cols: n, start: Math.floor(NN / 2), keys: { t: 'secondary' }, secondary: () => { const t = terrToggle.querySelector('input'); if (t) t.click(); } });
        ctx.input.on('back', () => (stepBack() ? undefined : false));

        let S = api.state, I = null, sel = -1, dest = -1, prevB = null;
        const reset = () => { sel = -1; dest = -1; };
        function stepBack() {
          if (dest >= 0) dest = -1; else if (sel >= 0) sel = -1; else return false;
          draw();
          return true;
        }
        /** The board as it looks now: during the arrow step the amazon already stands on her new square. */
        function shown() {
          const b = S.b.slice();
          if (dest >= 0) { b[sel] = 0; b[dest] = S.turn + 1; }
          return b;
        }
        const canAct = () => I && I.myTurn && !I.over;
        function tap(i) {
          if (!canAct()) return;
          const me = S.turn + 1;
          if (dest >= 0) {
            if (i === dest) { dest = -1; return draw(); }
            const b = shown();
            if (reach(b, g, dest).includes(i)) { const m = [sel, dest, i]; reset(); api.move(m); return; }
            App.sfx.bad();
            return;
          }
          if (sel >= 0 && i !== sel && reach(S.b, g, sel).includes(i)) { dest = i; return draw(); }
          if (S.b[i] === me && i !== sel && g.NB[i].some((q) => !S.b[q])) sel = i;
          else sel = -1;
          draw();
        }

        const crown = () => { const s = ctx.svg(CROWN, '', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); return s; };
        const arrowSvg = () => { const s = ctx.svg(ARROW, '', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); return s; };
        const NAME = [T('empty', 'leeg'), T('white amazon', 'witte amazone'), T('black amazon', 'zwarte amazone'), T('burnt', 'verbrand')];
        let terr = null, terrKey = '';
        function territory(b) {
          const k = b.join('') + S.turn;
          if (k === terrKey) return terr;
          const sc = scratch(n), bb = Int8Array.from(b);
          qdist(bb, g, 1, sc.d0, sc.q); qdist(bb, g, 2, sc.d1, sc.q);
          terr = Array.from({ length: NN }, (_, i) => (b[i] ? 0 : sc.d0[i] < sc.d1[i] ? 1 : sc.d1[i] < sc.d0[i] ? 2 : 0));
          terrKey = k;
          return terr;
        }

        function draw(anim) {
          if (!I) return;
          const b = shown(), mine = canAct(), me = S.turn + 1;
          const movable = new Set();
          if (mine && sel < 0) for (let i = 0; i < NN; i++) if (b[i] === me && g.NB[i].some((q) => !b[q])) movable.add(i);
          const tg = new Set(mine && sel >= 0 && dest < 0 ? reach(S.b, g, sel) : []);
          const at = new Set(mine && dest >= 0 ? reach(b, g, dest) : []);
          const last = Array.isArray(I.last) ? I.last : null;
          const tr = terrOn ? territory(b) : null;
          cells.forEach((cell, i) => {
            const v = b[i], dk = (Math.floor(i / n) + (i % n)) % 2 === 1;
            const cls = ['amz-sq'];
            if (dk) cls.push('dk');
            if (last && dest < 0 && sel < 0) { if (i === last[0]) cls.push('lf'); if (i === last[1]) cls.push('lt'); if (i === last[2]) cls.push('la'); }
            if (i === sel && dest < 0) cls.push('sel');
            if (i === sel && dest >= 0) cls.push('from');
            if (movable.has(i)) cls.push('mv');
            if (tg.has(i)) cls.push('tg');
            if (at.has(i)) cls.push('at');
            if (mine && (movable.has(i) || tg.has(i) || at.has(i) || i === sel || i === dest)) cls.push('can');
            cell.className = cls.join(' ');
            const t = tr ? tr[i] : 0;
            const k = v + '|' + (i === dest ? 'm' : '') + '|' + t;
            const landed = anim && last && i === last[1], burnt = anim && last && i === last[2];
            if (cell._k !== k || landed || burnt) {
              const kids = [];
              if (v === 1 || v === 2) kids.push(h('div', { class: 'amz-pc ' + (v === 1 ? 'w' : 'b') + (i === dest ? ' moving' : '') + (landed && !App.reducedMotion() ? ' land' : '') }, crown()));
              else if (v === 3) kids.push(h('div', { class: 'amz-x' + (burnt && !App.reducedMotion() ? ' new' : '') }, arrowSvg()));
              else if (t) kids.push(h('span', { class: t === 1 ? 'tw' : 'tb' }));
              cell.replaceChildren(...kids);
              cell._k = k;
            }
            cell.setAttribute('aria-label', cname(n, i) + ', ' + NAME[v] + (i === sel && dest < 0 ? T(', selected', ', gekozen') : '') + (tg.has(i) ? T(', she can go here', ', ze kan hierheen') : '') + (at.has(i) ? T(', shoot here', ', schiet hierheen') : '')
              + (t === 1 ? T(', white reaches it first', ', wit is er eerder') : t === 2 ? T(', black reaches it first', ', zwart is er eerder') : ''));
          });
          prevB = S.b;
          back.disabled = !(mine && sel >= 0);

          const names = I.players.map((p) => p.name), res = I.result;
          if (res) {
            status.replaceChildren(h('b', null, reasonText(res)), ' ' + SIDE[res.winner] + ' (' + names[res.winner] + T(') wins.', ') wint.'));
            return;
          }
          const who = [h('b', null, SIDE[S.turn]), ' (' + names[S.turn] + T(') to move', ') aan zet')];
          if (last && sel < 0) who.push(' · ' + SIDE[1 - S.turn] + ': ' + cname(n, last[0]) + '–' + cname(n, last[1]) + ' ↗ ' + cname(n, last[2]));
          const lead = !mine ? '' : sel < 0 ? T('Step 1: tap an amazon.', 'Stap 1: tik een amazone aan.')
            : dest < 0 ? T('Step 2: tap where she goes, in a straight or diagonal line.', 'Stap 2: tik waar ze heen gaat, recht of schuin.')
              : T('Step 3: tap where she shoots her arrow (the diamonds).', 'Stap 3: tik waar ze haar pijl schiet (de ruitjes).');
          status.replaceChildren(...who, lead ? h('br') : '', lead);
        }

        return {
          render(s, info) {
            const changed = s !== S;
            if (changed || !info.myTurn) reset();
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
      const r = final && final.info.result, why = r && reasonText(r);
      const text = why ? why + (o && o.text ? ' ' + o.text : '') : o && o.text;
      return ctx.finish(Object.assign({}, o, { text, data: Object.assign({}, o && o.data, collect()) }));
    };
    return mount0.call(this, root, c);
  };
})(window.App);
