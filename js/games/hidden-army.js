/* Hidden Army: two animal armies on an 8×8 forest with two lakes, each player only sees the faces of their own pieces.
   Phase 'setup': the player to move places their whole army in their two back rows with one move
   { army: [16 ranks] } (army[k] goes to square zoneSq(seat, k)); first seat 0, then seat 1.
   Phase 'play': take turns moving one piece { f, t } one square orthogonally (the Owl flies in a straight line).
   Moving onto an enemy piece is a fight: both are revealed for good, the higher rank wins (Mouse beats Lion when it
   attacks, only a Beaver clears a Trap, anyone takes the Egg), equal ranks both leave the board.
   Win: capture the Egg, or the player to move has no legal move. Draw: the move limit.
   A piece may shuttle between the same two squares at most `rep` times there and back in a row.

   State (JSON): phase, turn, b (64 squares: piece index or -1), pc (pieces [owner, rank, known, moved]),
   lost ([ranks lost by seat 0], [ranks lost by seat 1]), ply, sh (per seat the last move [piece, from, to, run]),
   lm (last move [from, to]), fx (last fight { f, t, o, ar, dr, out } or null), win (seat that took the Egg),
   ev (per seat [Lions beaten by a Mouse, Traps cleared]), tn (tune values).
   Both armies live in the state (both devices apply the same moves, as in Sea Battle); the view only shows what the
   local player may see, and the computer (rules.ai) only reads ranks that are known to it. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- board and pieces ---------- */
  const NN = 64;
  const LAKES = [26, 37]; // C5 and F4: point-symmetric, so both sides meet the same forest
  const LAKE = new Set(LAKES);
  const EGG = 0, MOUSE = 1, BEAVER = 2, OWL = 3, LION = 8, TRAP = 9;
  const ARMY = [8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 9, 9, 0];
  const COUNT = Array(10).fill(0);
  ARMY.forEach((r) => COUNT[r]++);
  const EMOJI = ['🥚', '🐭', '🦫', '🦉', '🦡', '🦊', '🐺', '🐻', '🦁', '🪤'];
  const BADGE = ['★', '1', '2', '3', '4', '5', '6', '7', '8', '!'];
  const EN = ['Egg', 'Mouse', 'Beaver', 'Owl', 'Badger', 'Fox', 'Wolf', 'Bear', 'Lion', 'Trap'];
  const NL = ['Ei', 'Muis', 'Bever', 'Uil', 'Das', 'Vos', 'Wolf', 'Beer', 'Leeuw', 'Val'];
  const NAME = EN.map((e, i) => T(e, NL[i]));
  const NOTE = [
    T('never moves: protect it', 'beweegt nooit: bescherm het'), T('beats the Lion when it attacks', 'verslaat de Leeuw als hij aanvalt'),
    T('clears Traps', 'ruimt Vallen op'), T('flies in a straight line', 'vliegt in een rechte lijn'), '', '', '', '', T('the strongest', 'de sterkste'),
    T('never moves, stops attackers', 'beweegt nooit, houdt aanvallers tegen'),
  ];
  const mobile = (r) => r !== EGG && r !== TRAP;
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const zoneSq = (p, k) => (p === 0 ? 48 + k : k);
  const zoneK = (p, sq) => (p === 0 ? (sq >= 48 ? sq - 48 : -1) : sq < 16 ? sq : -1);
  /** Is zone index k of seat p in the back row (the row furthest from the enemy)? */
  const backRow = (p, k) => (p === 0 ? k >= 8 : k < 8);
  const coord = (sq) => 'ABCDEFGH'[sq & 7] + (8 - (sq >> 3));

  /** A fight: 1 the attacker wins, 0 both leave the board, -1 the defender wins. */
  function fight(ar, dr) {
    if (dr === EGG) return 1;
    if (dr === TRAP) return ar === BEAVER ? 1 : -1;
    if (ar === MOUSE && dr === LION) return 1;
    return ar > dr ? 1 : ar < dr ? -1 : 0;
  }

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them (the tests' positions) plays with the defaults. */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'owl', name: T('Owl flight', 'Vlucht van de uil'), desc: T('How many squares an Owl may fly in one move (1: it steps like the others).', 'Hoeveel vakken een Uil in één zet mag vliegen (1: hij stapt zoals de rest).'), min: 1, max: 7, step: 1, def: 7, restart: true },
    { key: 'rep', name: T('Back and forth', 'Heen en weer'), desc: T('How often in a row a piece may go there and back between the same two squares.', 'Hoe vaak op rij een stuk heen en terug mag tussen dezelfde twee vakken.'), min: 1, max: 6, step: 1, def: 3, restart: true, fmt: (v) => v + '×' },
    { key: 'cap', name: T('Move limit', 'Zettenlimiet'), desc: T('After this many moves each the game is a draw.', 'Na zoveel zetten per speler is het gelijkspel.'), min: 40, max: 400, step: 20, def: 200, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- move generation ---------- */
  const cache = new WeakMap();
  /** Legal moves { f, t } of the player to move in the play phase (without the end check). */
  function gen(s) {
    let out = cache.get(s);
    if (out) return out;
    out = [];
    const p = s.turn, R = tn(s, 'owl'), lim = 2 * tn(s, 'rep'), sh = s.sh[p];
    for (let sq = 0; sq < NN; sq++) {
      const id = s.b[sq];
      if (id < 0) continue;
      const P = s.pc[id];
      if (P[0] !== p || !mobile(P[1])) continue;
      const range = P[1] === OWL ? R : 1, r0 = sq >> 3, c0 = sq & 7;
      for (const [dr, dc] of DIRS) {
        for (let k = 1; k <= range; k++) {
          const r = r0 + dr * k, c = c0 + dc * k;
          if (r < 0 || r > 7 || c < 0 || c > 7) break;
          const t = r * 8 + c;
          if (LAKE.has(t)) break;
          const o = s.b[t];
          if (o >= 0 && s.pc[o][0] === p) break;
          // back and forth: the same piece going back again, once too often
          if (!(sh && sh[0] === id && sh[1] === t && sh[2] === sq && sh[3] + 1 > lim)) out.push({ f: sq, t });
          if (o >= 0) break;
        }
      }
    }
    cache.set(s, out);
    return out;
  }
  const validArmy = (a) => Array.isArray(a) && a.length === 16 && a.every((r) => Number.isInteger(r) && r >= 0 && r <= 9)
    && a.slice().sort((x, y) => x - y).join() === ARMY.slice().sort((x, y) => x - y).join();

  const rules = {
    setup(rng, o) {
      return { phase: 'setup', turn: 0, b: Array(NN).fill(-1), pc: [], lost: [[], []], ply: 0, sh: [null, null], lm: null, fx: null, win: null, ev: [[0, 0], [0, 0]], tn: tuneOf(o) };
    },
    moves(s) {
      if (s.phase === 'setup') return [{ army: ARMY.slice() }]; // any arrangement is fine: see valid()
      if (rules.result(s)) return [];
      return gen(s);
    },
    valid(s, m) {
      if (!m || typeof m !== 'object') return false;
      if (s.phase === 'setup') return validArmy(m.army);
      return !rules.result(s) && gen(s).some((x) => x.f === m.f && x.t === m.t);
    },
    apply(s, m) {
      const p = s.turn;
      if (s.phase === 'setup') {
        const b = s.b.slice(), pc = s.pc.slice();
        m.army.forEach((r, k) => { b[zoneSq(p, k)] = pc.length; pc.push([p, r, 0, 0]); });
        const done = p === 1;
        return Object.assign({}, s, { b, pc, phase: done ? 'play' : 'setup', turn: done ? 0 : 1 });
      }
      const b = s.b.slice(), pc = s.pc.slice(), lost = [s.lost[0].slice(), s.lost[1].slice()], ev = [s.ev[0].slice(), s.ev[1].slice()];
      const { f, t } = m, a = b[f], d = b[t];
      const A = pc[a] = pc[a].slice();
      A[3] = 1;
      const dist = Math.abs((t >> 3) - (f >> 3)) + Math.abs((t & 7) - (f & 7));
      if (A[1] === OWL && dist > 1) A[2] = 1; // a long flight gives the Owl away
      let fx = null, win = s.win;
      if (d < 0) { b[t] = a; b[f] = -1; } else {
        const D = pc[d] = pc[d].slice();
        A[2] = 1; D[2] = 1;
        const out = fight(A[1], D[1]);
        fx = { f, t, o: p, ar: A[1], dr: D[1], out };
        b[f] = -1;
        if (out > 0) {
          b[t] = a; lost[1 - p].push(D[1]);
          if (D[1] === EGG) win = p;
          if (A[1] === MOUSE && D[1] === LION) ev[p][0]++;
          if (D[1] === TRAP) ev[p][1]++;
        } else if (out === 0) { b[t] = -1; lost[p].push(A[1]); lost[1 - p].push(D[1]); } else lost[p].push(A[1]);
      }
      const sh = s.sh.slice(), prev = s.sh[p];
      sh[p] = [a, f, t, prev && prev[0] === a && prev[1] === t && prev[2] === f ? prev[3] + 1 : 1];
      return Object.assign({}, s, { b, pc, lost, ev, sh, fx, win, lm: [f, t], ply: s.ply + 1, turn: 1 - p });
    },
    result(s) {
      if (s.phase !== 'play') return null;
      if (s.win != null) return { winner: s.win, reason: 'egg' };
      if (s.ply >= 2 * tn(s, 'cap')) return { winner: -1, reason: 'limit' };
      if (!gen(s).length) return { winner: 1 - s.turn, reason: 'stuck' };
      return null;
    },
    /** Pieces still on the board, shown next to each player. */
    score: (s, i) => (s.phase === 'play' ? s.b.filter((id) => id >= 0 && s.pc[id][0] === i).length : ''),
    ai(s, level, rng) {
      if (s.phase === 'setup') return { army: aiArmy(s.turn, level, rng) };
      return aiMove(s, level, rng);
    },
    fight,
  };

  /* ---------- computer: setting up ---------- */
  /** An arrangement for seat p: the Egg in the back row behind Traps (from level 1), the fast pieces in front. */
  function aiArmy(p, level, rng) {
    const army = Array(16).fill(-1);
    if (level <= 0 && rng.chance(0.5)) return rng.shuffle(ARMY.slice());
    const backs = [], fronts = [];
    for (let k = 0; k < 16; k++) (backRow(p, k) ? backs : fronts).push(k);
    // the Egg in the back row, at the hard level away from the middle
    const cols = level >= 2 ? [0, 1, 2, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
    const col = rng.pick(cols);
    const eggK = backs.find((k) => (zoneSq(p, k) & 7) === col);
    army[eggK] = EGG;
    // Traps next to it or in front of it; at the hard level now and then one as a decoy elsewhere
    const near = [eggK - 1, eggK + 1, p === 0 ? eggK - 8 : eggK + 8].filter((k) => k >= 0 && k < 16 && army[k] < 0 && Math.abs((zoneSq(p, k) & 7) - col) <= 1);
    const traps = rng.shuffle(near).slice(0, 2);
    traps.forEach((k) => (army[k] = TRAP));
    const rest = [];
    let trapsLeft = 2 - traps.length;
    ARMY.forEach((r) => { if (r === TRAP && trapsLeft > 0) { rest.push(r); trapsLeft--; } else if (r !== TRAP && r !== EGG) rest.push(r); });
    // front row preference with some noise: Owls and the middle ranks in front, Mouse and Beavers behind
    const pref = [0, 0.4, 0.5, 3, 2, 2, 2, 1.4, 1.4, 0.2];
    const free = (list) => list.filter((k) => army[k] < 0);
    const order = rest.map((r) => [r, pref[r] + rng.next() * (level >= 2 ? 1.6 : 2.6)]).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
    const slots = rng.shuffle(free(fronts)).concat(rng.shuffle(free(backs)));
    order.forEach((r, i) => (army[slots[i]] = r));
    return army;
  }

  /* ---------- computer: playing, with only what it may know ----------
     It reads its own pieces, the ranks that fights and long Owl flights revealed, which enemy pieces have moved (so
     they are no Trap or Egg) and the pieces lost so far. From that it gives every unknown enemy piece a probability
     per rank and picks the move with the best expected value: fights, danger after the move, hunting and advancing. */
  function beliefs(s, me, smart) {
    const opp = 1 - me, pool = COUNT.slice(), unknown = [];
    for (const r of s.lost[opp]) pool[r]--;
    for (let sq = 0; sq < NN; sq++) {
      const id = s.b[sq];
      if (id < 0 || s.pc[id][0] !== opp) continue;
      if (s.pc[id][2]) pool[s.pc[id][1]]--; else unknown.push(sq); // the rank of an unknown piece is never read
    }
    // where Traps and the Egg are likely: smart guesses look for them on the back row and next to a known Trap
    const trapAt = new Set();
    for (let sq = 0; sq < NN; sq++) { const id = s.b[sq]; if (id >= 0 && s.pc[id][0] === opp && s.pc[id][2] && s.pc[id][1] === TRAP) trapAt.add(sq); }
    const homeRow = (sq) => (opp === 0 ? 7 - (sq >> 3) : sq >> 3); // 0: the enemy's back row
    const weight = (sq, r) => {
      if (!smart) return 1;
      let w = [2.6, 1, 0.35, 0.2, 0.2, 0.2, 0.2, 0.2][homeRow(sq)];
      if (r === EGG && DIRS.some(([dr, dc]) => { const rr = (sq >> 3) + dr, cc = (sq & 7) + dc; return rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && trapAt.has(rr * 8 + cc); })) w *= 2;
      return w;
    };
    const still = unknown.filter((sq) => !s.pc[s.b[sq]][3]);
    const wsum = [EGG, TRAP].map((r) => still.reduce((a, sq) => a + weight(sq, r), 0));
    let mob = 0;
    for (let r = 1; r <= 8; r++) mob += Math.max(0, pool[r]);
    const probs = {};
    for (const sq of unknown) {
      const moved = s.pc[s.b[sq]][3], P = Array(10).fill(0);
      if (!moved) {
        P[EGG] = wsum[0] ? Math.max(0, pool[EGG]) * weight(sq, EGG) / wsum[0] : 0;
        P[TRAP] = wsum[1] ? Math.max(0, pool[TRAP]) * weight(sq, TRAP) / wsum[1] : 0;
        const sum = P[EGG] + P[TRAP];
        if (sum > 1) { P[EGG] /= sum; P[TRAP] /= sum; }
      }
      const rest = Math.max(0, 1 - P[EGG] - P[TRAP]);
      for (let r = 1; r <= 8; r++) P[r] = mob ? (rest * Math.max(0, pool[r])) / mob : 0;
      probs[sq] = P;
    }
    return (sq) => {
      if (probs[sq]) return probs[sq];
      const P = Array(10).fill(0);
      P[s.pc[s.b[sq]][1]] = 1; // a known piece
      return P;
    };
  }
  function aiMove(s, level, rng) {
    const ms = gen(s);
    if (!ms.length) return null;
    const me = s.turn, opp = 1 - me, e = tn(s, 'err');
    if (rng.chance(Math.min(1, [0.4, 0.05, 0.01][level] * e))) return rng.pick(ms);
    const probs = beliefs(s, me, level >= 2);
    const lionGone = s.lost[opp].includes(LION), trapsGone = s.lost[opp].filter((r) => r === TRAP).length >= 2;
    const V = [400, lionGone ? 1.5 : 4, trapsGone ? 1.5 : 3, 2.2, 3, 4, 5.5, 7.5, 10, 1];
    const egg = 60; // a guess at the Egg is worth a risk, a certain capture wins
    const ev = (ar, P) => {
      let v = 0;
      for (let r = 0; r <= 9; r++) {
        if (!P[r]) continue;
        const out = fight(ar, r);
        v += P[r] * (r === EGG ? (P[r] > 0.999 ? 1e4 : egg) : out > 0 ? V[r] : out === 0 ? V[r] - V[ar] : -V[ar]);
      }
      return v;
    };
    const enemies = [];
    for (let sq = 0; sq < NN; sq++) { const id = s.b[sq]; if (id >= 0 && s.pc[id][0] === opp) enemies.push(sq); }
    const dist = (a, b) => Math.abs((a >> 3) - (b >> 3)) + Math.abs((a & 7) - (b & 7));
    // guarding the own Egg: enemy pieces that come close are worth chasing away (from the normal level on)
    const myEgg = s.b.findIndex((id) => id >= 0 && s.pc[id][0] === me && s.pc[id][1] === EGG);
    const guard = level >= 1 && myEgg >= 0 ? (q) => (s.pc[s.b[q]][3] ? Math.max(0, 3 - dist(q, myEgg)) * (level >= 2 ? 1.6 : 0.8) : 0) : () => 0;
    /** The chance that a piece of rank ar on square sq is beaten by an enemy that attacks it next turn. */
    function danger(sq, ar, from) {
      let safe = 1;
      for (const [dr, dc] of DIRS) {
        const r = (sq >> 3) + dr, c = (sq & 7) + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7) continue;
        const n = r * 8 + c, id = s.b[n];
        if (n === from || id < 0 || s.pc[id][0] !== opp) continue;
        const P = probs(n);
        let pb = 0;
        for (let x = 1; x <= 8; x++) if (P[x]) pb += P[x] * (fight(x, ar) > 0 ? 1 : fight(x, ar) === 0 ? 0.5 : 0);
        if (!s.pc[id][3] && !s.pc[id][2]) pb *= 0.6; // pieces that never moved rarely start to
        safe *= 1 - Math.min(1, pb);
      }
      return 1 - safe;
    }
    const wD = [0.4, 0.8, 1.1][level], noise = [1.5, 0.5, 0.12][level] * e;
    const fwd = me === 0 ? -1 : 1, sh = s.sh[me];
    let best = null, bv = -Infinity;
    for (const m of ms) {
      const id = s.b[m.f], A = s.pc[id], ar = A[1];
      let v;
      if (s.b[m.t] >= 0) {
        v = ev(ar, probs(m.t));
        const gd = guard(m.t);
        if (gd) { const P = probs(m.t); let win = 0; for (let r = 1; r <= 8; r++) if (fight(ar, r) > 0) win += P[r]; v += gd * win; }
        if (!A[2]) v -= 0.12 * V[ar]; // the fight gives away who it is
        if (v > 0) v -=wD * 0.3 * danger(m.t, ar, m.f) * V[ar]; // winning, then standing in danger
      } else {
        v = ((m.t >> 3) - (m.f >> 3)) * fwd * (ar <= 5 ? 0.14 : 0.07);
        v -= wD * (danger(m.t, ar, m.f) - danger(m.f, ar, -1)) * V[ar];
        // hunting: closer to enemies worth attacking
        let pull = 0;
        for (const q of enemies) {
          const g = ev(ar, probs(q));
          const gd = guard(q);
          if (g > 0.2 || gd) pull += (Math.max(0, g) + gd) * (1 / (1 + dist(m.t, q)) - 1 / (1 + dist(m.f, q)));
        }
        v += 0.6 * pull;
      }
      if (sh && sh[0] === id && sh[1] === m.t && sh[2] === m.f) v -= 0.35; // no shuffling about
      v += rng.next() * noise;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  /* ---------- extra facts for achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function collect() {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = info.localSeat != null ? info.localSeat : seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null || s.phase !== 'play') return { vsAI };
    const lion = s.pc.find((P, id) => P[0] === me && P[1] === LION && s.b.includes(id));
    return { vsAI, won: r.winner === me, reason: r.reason, moves: Math.ceil(s.ply / 2), mouseLion: s.ev[me][0], defused: s.ev[me][1], lionHidden: !!(lion && !lion[2]) };
  }

  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="25" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + '<g transform="rotate(-12 16 22)"><rect x="6" y="11" width="20" height="24" rx="5" fill="#100D16" stroke="#231F2A" stroke-width="2"/>'
    + '<rect x="6" y="8.5" width="20" height="24" rx="5" fill="#22324F" stroke="#231F2A" stroke-width="2"/>'
    + '<path d="M16 13.5c5 2.5 5.5 8.5 0 13.5c-5.5-5-5-11 0-13.5z" fill="#4E9F5E" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 16v10" stroke="#231F2A" stroke-width="1.2"/></g>'
    + '<g transform="rotate(8 31 27)"><rect x="21" y="16.5" width="20" height="23" rx="5" fill="#CFC3A8" stroke="#231F2A" stroke-width="2"/>'
    + '<rect x="21" y="14" width="20" height="23" rx="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>'
    + '<ellipse cx="31" cy="29.5" rx="4.8" ry="3.9" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/>'
    + '<g fill="#D6453D" stroke="#231F2A" stroke-width="1.3"><circle cx="25.9" cy="24.3" r="1.8"/><circle cx="29.2" cy="21.6" r="1.8"/><circle cx="32.8" cy="21.6" r="1.8"/><circle cx="36.1" cy="24.3" r="1.8"/></g>'
    + '<path d="M24 17.5h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".85"/></g>';

  const game = App.registerBoardGame({
    id: 'hidden-army',
    name: T('Hidden Army', 'Verborgen leger'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Hide your animal army, unmask the other side and capture their Egg.', 'Verstop je dierenleger, ontmasker dat van de ander en verover hun Ei.'),
    tags: 'hidden army verborgen leger strategy strategie bluff animals dieren forest bos ranks',
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="12" cy="14.5" r="2.6"/><circle cx="8" cy="10.6" r="1.2"/><circle cx="10.6" cy="8.2" r="1.2"/><circle cx="13.4" cy="8.2" r="1.2"/><circle cx="16" cy="10.6" r="1.2"/>',
    art: ART,
    undo: false,
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a piece, then a square', 'Tik op een stuk, dan op een vak'), do: T('Pick a piece, then where it goes (or two pieces to swap while setting up)', 'Kies een stuk en dan waar het heen gaat (of twee stukken om te wisselen bij het opstellen)') },
      { keys: 'Esc', touch: T('Tap the piece again', 'Tik nog eens op het stuk'), do: T('Drop the piece', 'Stuk loslaten') },
      { keys: 'R', pad: 'Y', touch: T('Tap Random setup', 'Tik op Willekeurig'), do: T('A new random setup', 'Nieuwe willekeurige opstelling') },
    ],
    help: T(
      '<p>Two animal armies face each other in a forest with two lakes. You see the faces of your own animals only: the other side sees a blank back until a fight reveals who it is.</p>'
      + '<p><b>Setting up.</b> Your 16 pieces start in your two back rows. Tap two of them to swap places, or use <b>Random setup</b>, then tap <b>Ready</b>. Playing together on one device, hand the device over so the other can set up in secret.</p>'
      + '<h3>The pieces</h3><ul><li>🦁 Lion 8 (1), 🐻 Bear 7 (1), 🐺 Wolf 6 (2), 🦊 Fox 5 (2), 🦡 Badger 4 (2).</li>'
      + '<li>🦉 <b>Owl</b> 3 (2): flies any distance in a straight line over empty squares. An Owl that flies more than one square gives itself away.</li>'
      + '<li>🦫 <b>Beaver</b> 2 (2): the only animal that clears a Trap.</li>'
      + '<li>🐭 <b>Mouse</b> 1 (1): beats the Lion, but only when the Mouse attacks.</li>'
      + '<li>🪤 <b>Trap</b> (2): never moves and stops every attacker except a Beaver.</li>'
      + '<li>🥚 <b>Egg</b> (1): never moves. Capture the enemy Egg to win.</li></ul>'
      + '<h3>Moving and fighting</h3><p>On your turn move one animal one square forwards, backwards or sideways: not diagonally and not into a lake. Move onto an enemy piece to fight: both are revealed, the higher number wins and takes the square, and equal numbers both leave the board. Revealed pieces stay visible to both players.</p>'
      + '<p>A piece may go there and back between the same two squares at most three times in a row.</p>'
      + '<h3>Winning</h3><p>Capture the enemy Egg, or leave your opponent without a piece that can move. After 200 moves each the game is a draw.</p>',
      '<p>Twee dierenlegers staan tegenover elkaar in een bos met twee meertjes. Je ziet alleen wie je eigen dieren zijn: de ander ziet een blanco achterkant, tot een gevecht laat zien wie het is.</p>'
      + '<p><b>Opstellen.</b> Je 16 stukken beginnen op je twee achterste rijen. Tik er twee aan om ze te wisselen, of gebruik <b>Willekeurig</b>, en tik dan op <b>Klaar</b>. Samen op één toestel geef je het toestel door, zodat de ander in het geheim kan opstellen.</p>'
      + '<h3>De stukken</h3><ul><li>🦁 Leeuw 8 (1), 🐻 Beer 7 (1), 🐺 Wolf 6 (2), 🦊 Vos 5 (2), 🦡 Das 4 (2).</li>'
      + '<li>🦉 <b>Uil</b> 3 (2): vliegt in een rechte lijn zo ver als hij wil over lege vakken. Een Uil die meer dan één vak vliegt, verraadt zichzelf.</li>'
      + '<li>🦫 <b>Bever</b> 2 (2): het enige dier dat een Val opruimt.</li>'
      + '<li>🐭 <b>Muis</b> 1 (1): verslaat de Leeuw, maar alleen als de Muis aanvalt.</li>'
      + '<li>🪤 <b>Val</b> (2): beweegt nooit en houdt elke aanvaller tegen, behalve een Bever.</li>'
      + '<li>🥚 <b>Ei</b> (1): beweegt nooit. Verover het Ei van de ander om te winnen.</li></ul>'
      + '<h3>Zetten en vechten</h3><p>Zet in je beurt één dier één vak vooruit, achteruit of opzij: niet schuin en niet in een meertje. Zet je op een stuk van de ander, dan vechten ze: beide worden onthuld, het hoogste getal wint en neemt het vak, en bij gelijke getallen gaan ze allebei van het bord. Onthulde stukken blijven voor beide spelers zichtbaar.</p>'
      + '<p>Een stuk mag hooguit drie keer op rij heen en terug tussen dezelfde twee vakken.</p>'
      + '<h3>Winnen</h3><p>Verover het Ei van de ander, of zorg dat de ander geen stuk meer heeft dat kan bewegen. Na 200 zetten per speler is het gelijkspel.</p>'),
    players: { min: 2, max: 2 },
    tune: TUNE,
    tutorial: {
      options: { ai: '0' },
      seed: 2026,
      steps: [
        { target: '.tb-mode', waitFor: (root) => root.querySelector('.ha-board'), text: T('Learn it against the computer: tap Against the computer.', 'Leer het tegen de computer: tik op Tegen de computer.') },
        { target: '.ha-board', text: T('Your 16 animals stand in the two bottom rows. Only you can see who is who.', 'Je 16 dieren staan op de onderste twee rijen. Alleen jij ziet wie wie is.') },
        { target: '.ha-board', waitFor: 'swap', text: T('Tap two of your pieces to swap them. Keep your Egg safe, for example behind a Trap.', 'Tik twee van je stukken aan om ze te wisselen. Houd je Ei veilig, bijvoorbeeld achter een Val.') },
        { target: '.ha-tools', waitFor: 'ready', text: T('Happy with your army? Tap Ready.', 'Tevreden met je leger? Tik op Klaar.') },
        { target: '.ha-board', waitFor: 'move', text: T('Tap one of your animals, then a marked square. Moving onto an enemy starts a fight: the higher number wins.', 'Tik een van je dieren aan en dan een gemarkeerd vak. Zet je op een vijand, dan vechten jullie: het hoogste getal wint.') },
        { text: T('Find and capture the enemy Egg. Remember: the Mouse beats the Lion and only a Beaver clears a Trap. Good luck!', 'Zoek en verover het Ei van de ander. Onthoud: de Muis verslaat de Leeuw en alleen een Bever ruimt een Val op. Succes!') },
      ],
    },
    achievements: [
      { id: 'mouse', name: T('Lion tamer', 'Leeuwentemmer'), desc: T('Beat a Lion with your Mouse.', 'Versla een Leeuw met je Muis.'), icon: 'bolt', test: (e) => !!(e.data && e.data.mouseLion > 0) },
      { id: 'dams', name: T('Busy beaver', 'Bezige bever'), desc: T('Clear both enemy Traps with your Beavers in one game.', 'Ruim in één potje beide Vallen van de ander op met je Bevers.'), icon: 'medal', test: (e) => !!(e.data && e.data.defused >= 2) },
      { id: 'secret', name: T('Best-kept secret', 'Goed bewaard geheim'), desc: T('Win while the other side never found out who your Lion is.', 'Win zonder dat de ander ooit ontdekte wie je Leeuw is.'), icon: 'starFill', test: (e) => !!(e.data && e.data.won && e.data.lionHidden) },
      { id: 'raid', name: T('Swift raid', 'Bliksemaanval'), desc: T('Capture the Egg within 40 of your moves.', 'Verover het Ei binnen 40 zetten van jezelf.'), icon: 'flag', test: (e) => !!(e.data && e.data.won && e.data.reason === 'egg' && e.data.moves <= 40) },
      { id: 'ruler', name: T('Ruler of the forest', 'Heerser van het bos'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .ha { width: min(100%, 440px); display: flex; flex-direction: column; align-items: stretch; gap: 10px; }
    .ha-play { display: flex; flex-direction: column; gap: 10px; }
    .ha-play[hidden] { display: none; }
    .ha-frame { padding: 6px; border-radius: 14px; border: 2px solid var(--ill-ink); background: var(--p-wood-d); box-shadow: 0 4px 0 var(--ill-shadow); }
    .ha-board { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 6px; overflow: hidden; container-type: inline-size; }
    .ha-sq { position: relative; border: 0; padding: 0; margin: 0; min-width: 0; min-height: 0; aspect-ratio: 1; display: grid; place-items: center; cursor: default; outline: none;
      background: color-mix(in srgb, var(--p-green) 78%, var(--p-paper)); }
    .ha-sq.alt { background: color-mix(in srgb, var(--p-green) 92%, var(--p-paper)); }
    .ha-sq.zone { background: color-mix(in srgb, var(--p-green) 55%, var(--p-yellow)); }
    .ha-sq.zone.alt { background: color-mix(in srgb, var(--p-green) 65%, var(--p-yellow)); }
    .ha-sq.lake { background: radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--p-paper) 45%, transparent) 0 9%, transparent 10%), radial-gradient(ellipse at 50% 55%, var(--p-blue) 0 52%, color-mix(in srgb, var(--p-blue) 55%, var(--p-green)) 54% 64%, transparent 66%), color-mix(in srgb, var(--p-green) 78%, var(--p-paper)); }
    .ha-sq.lake::after { content: ""; position: absolute; inset: 38% 26% 40%; border-top: 2px solid color-mix(in srgb, var(--p-paper) 60%, transparent); border-radius: 50%; }
    .ha-sq.can { cursor: pointer; }
    .ha-sq.last::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 45%, transparent); }
    .ha-sq.sel::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-teal) 55%, transparent); box-shadow: inset 0 0 0 3px var(--p-teal); }
    .ha-sq.tg::after { content: ""; position: absolute; width: 30%; aspect-ratio: 1; border-radius: 50%; background: var(--p-teal); box-shadow: 0 0 0 2px var(--ill-ink); z-index: 3; pointer-events: none; }
    .ha-sq.atk::after { content: ""; position: absolute; inset: 6%; border-radius: 26%; border: 3px dashed var(--p-red); z-index: 3; pointer-events: none; }
    .ha-sq:focus-visible { box-shadow: inset 0 0 0 3px var(--p-blue); z-index: 4; }
    .ha-pc { position: relative; z-index: 1; width: 82%; aspect-ratio: 1; display: grid; place-items: center; border: 2px solid var(--ill-ink); pointer-events: none; line-height: 1; font-size: 6.4cqi; }
    .ha-pc.own { border-radius: 24%; background: var(--p-paper); box-shadow: inset 0 -4px 0 var(--pc), 0 2px 0 var(--ill-ink); }
    .ha-pc.foe { border-radius: 50% 50% 24% 24%; background: var(--p-navy); color: var(--p-paper); box-shadow: inset 0 0 0 2px var(--pc), 0 2px 0 var(--ill-ink); }
    .ha-pc.back::before { content: ""; width: 44%; aspect-ratio: 1; border-radius: 0 70% 0 70%; background: var(--p-green); border: 1.5px solid var(--ill-ink); transform: rotate(-45deg); }
    .ha-pc.moved::after { content: ""; position: absolute; left: 10%; bottom: 10%; width: 18%; aspect-ratio: 1; border-radius: 50%; background: var(--p-yellow); border: 1px solid var(--ill-ink); }
    .ha-pc .n { position: absolute; right: -9%; bottom: -9%; min-width: 46%; padding: 0 4%; border-radius: 99px; background: var(--p-paper); color: var(--ill-ink); border: 1.5px solid var(--ill-ink); font-size: 3.3cqi; font-weight: 800; text-align: center; line-height: 1.25; }
    .ha-pc.seen .n { background: var(--p-yellow); }
    .ha-pc.pick { animation: ha-bob 1.1s ease-in-out infinite; }
    .ha-sq.hit .ha-pc, .ha-sq.hit.empty::before { animation: ha-hit .5s var(--ease); }
    .ha-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; }
    .ha-status b { color: var(--ink); }
    .ha-tools { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
    .ha-tools:empty { display: none; }
    .ha-side { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--muted); }
    .ha-side:empty { display: none; }
    .ha-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
    .ha-row > b { color: var(--ink-2); font-weight: 620; margin-right: 2px; }
    .ha-chip { display: inline-flex; align-items: center; gap: 3px; padding: 2px 7px; border-radius: 99px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); white-space: nowrap; }
    .ha-chip small { color: var(--muted); font-size: 11.5px; }
    .ha-legend { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 4px 8px; }
    .ha-legend .ha-chip { white-space: normal; border-radius: 10px; }
    .ha-cover { padding: 30px 22px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; animation: sheet .3s var(--ease); }
    .ha-cover .av { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-size: 32px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .ha-cover h3 { margin: 6px 0 0; font-size: 20px; letter-spacing: -.02em; }
    .ha-cover p { margin: 0; color: var(--muted); font-size: 14px; }
    .ha-cover .btn { margin-top: 8px; }
    @keyframes ha-bob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -7%; } }
    @keyframes ha-hit { 0% { transform: scale(1.35) rotate(-8deg); } 60% { transform: scale(.92) rotate(4deg); } 100% { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .ha-pc.pick, .ha-sq.hit .ha-pc { animation: none; } }
    `,

    view: {
      mount(el, api) {
        const { h, sfx } = api.ctx;
        final = null;
        const cells = [];
        const board = h('div', { class: 'ha-board board', role: 'group', 'aria-label': T('Forest board', 'Bosbord') });
        for (let d = 0; d < NN; d++) cells.push(board.appendChild(h('button', { class: 'ha-sq', onclick: () => tap(d) })));
        const status = h('div', { class: 'ha-status', 'aria-live': 'polite' });
        const tools = h('div', { class: 'ha-tools' });
        const side = h('div', { class: 'ha-side' });
        const play = h('div', { class: 'ha-play' }, h('div', { class: 'ha-frame' }, board), status, tools, side);
        const cover = h('div', { class: 'ha-cover-wrap' });
        el.append(h('div', { class: 'ha' }, play, cover));
        api.ctx.input.grid(board, '.ha-sq', { cols: 8 });
        api.ctx.input.on('back', () => { if (sel < 0 && selK < 0) return false; sel = -1; selK = -1; draw(); });
        api.ctx.input.on('tertiary', () => { const b = tools.querySelector('[data-k="shuffle"]'); if (!b || b.disabled) return false; b.click(); }, { keys: { r: 'tertiary' } });

        let S = api.state, I = null;
        let seat = 0, flip = false, canAct = false, legal = [];
        let viewer = null, coverFor = null, coverTimer = null;
        let draft = null, selK = -1, sel = -1, queued = false, hitAt = -1;
        const sqAt = (d) => (flip ? NN - 1 - d : d);
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        /** The seat this device shows: a fixed seat, null for two players on this device, -1 for a spectator. */
        function seatFixed(info) {
          if (info.localSeat != null) return info.localSeat;
          const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
          return hs.length === 1 ? hs[0] : hs.length ? null : -1;
        }
        const pname = (o) => (I.players[o] || {}).name || '';
        const color = (o) => (I.players[o] || {}).color || 'var(--p-red)';
        /** "your Wolf (6)" / "Bob's Wolf (6)" in both languages. */
        function phrase(o, r, me) {
          const what = ' (' + BADGE[r] + ')';
          if (o === me) return [EN[r] === 'Egg' ? 'your Egg' : 'your ' + EN[r] + what, 'jouw ' + NL[r] + (r === EGG ? '' : what)];
          const n = pname(o);
          return [n + '\'s ' + EN[r] + (r === EGG ? '' : what), (r === EGG ? 'het ' : 'de ') + NL[r] + (r === EGG ? '' : what) + ' van ' + n];
        }
        const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
        /** What the last fight did, seen by seat me. */
        function fightNote(fx, me) {
          if (!fx) return '';
          const [ae, an] = phrase(fx.o, fx.ar, me), [de, dn] = phrase(1 - fx.o, fx.dr, me);
          if (fx.dr === EGG) return T(cap(ae) + ' captured ' + de + '!', cap(an) + ' verovert ' + dn + '!');
          if (fx.dr === TRAP) return fx.out > 0 ? T(cap(ae) + ' cleared ' + de + '.', cap(an) + ' ruimt ' + dn + ' op.') : T(cap(ae) + ' walked into ' + de + '.', cap(an) + ' liep in ' + dn + '.');
          if (fx.ar === MOUSE && fx.dr === LION) return T(cap(ae) + ' tamed ' + de + '!', cap(an) + ' temt ' + dn + '!');
          if (fx.out > 0) return T(cap(ae) + ' beat ' + de + '.', cap(an) + ' verslaat ' + dn + '.');
          if (fx.out === 0) return T(cap(ae) + ' and ' + de + ' knocked each other out.', cap(an) + ' en ' + dn + ' schakelen elkaar uit.');
          return T(cap(ae) + ' attacked ' + de + ' and lost.', cap(an) + ' viel ' + dn + ' aan en verloor.');
        }

        function showCover() {
          const s = S, p = I.players[s.turn];
          const sub = s.phase === 'setup' ? T('Set up your army in secret. The other player looks away for a moment.', 'Stel je leger in het geheim op. De ander kijkt even weg.')
            : fightNote(s.fx, s.turn) || T('It\'s your turn.', 'Jij bent aan de beurt.');
          play.hidden = true;
          cover.replaceChildren(h('div', { class: 'ha-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, sub),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; draw(); } }, T('I\'m ', 'Ik ben ') + p.name)));
        }

        function token(P, show, cls) {
          const own = P[0] === seat || (seat < 0 && P[0] === 0);
          const c = 'ha-pc ' + (own ? 'own' : 'foe') + (show ? '' : ' back') + (!show && P[3] ? ' moved' : '') + (own && P[2] && seat >= 0 && !I.result ? ' seen' : '') + (cls ? ' ' + cls : '');
          return h('span', { class: c, style: { '--pc': color(P[0]) } }, show ? [h('span', { 'aria-hidden': 'true' }, EMOJI[P[1]]), h('b', { class: 'n', 'aria-hidden': 'true' }, BADGE[P[1]])] : null);
        }
        const label = (r) => NAME[r] + (r === EGG || r === TRAP ? '' : ' ' + r);
        function describe(P, show) {
          const own = P[0] === seat;
          if (show) return (own ? T(', your ', ', jouw ') : seat < 0 ? ', ' + pname(P[0]) + ': ' : T(', enemy ', ', vijandelijke ')) + label(P[1]) + (own && P[2] && !I.result ? T(', known to the other side', ', bekend bij de ander') : '');
          return T(', hidden enemy piece', ', verborgen vijandelijk stuk') + (P[3] ? T(', has moved', ', heeft bewogen') : '');
        }

        function tap(d) {
          if (!I) return;
          const sq = sqAt(d);
          if (S.phase === 'setup' && draft) {
            const k = zoneK(seat, sq);
            if (k < 0 || queued) return;
            if (selK < 0) selK = k;
            else if (selK === k) selK = -1;
            else { const x = draft[selK]; draft[selK] = draft[k]; draft[k] = x; selK = -1; sfx.tap(); api.ctx.tutorialStep('swap'); }
            return draw();
          }
          if (!canAct) return;
          if (sel >= 0) {
            const m = legal.find((x) => x.f === sel && x.t === sq);
            if (m) { sel = -1; api.move(m); api.ctx.tutorialStep('move'); return; }
          }
          const id = S.b[sq];
          if (legal.some((x) => x.f === sq) && sq !== sel) sel = sq;
          else {
            sel = -1;
            if (id >= 0 && S.pc[id][0] === seat && !mobile(S.pc[id][1])) status.textContent = T('Traps and the Egg never move.', 'Vallen en het Ei bewegen nooit.');
          }
          drawBoard();
        }
        function ready() {
          if (canAct) {
            const army = draft.slice();
            draft = null; selK = -1; queued = false;
            api.move({ army });
            api.ctx.tutorialStep('ready');
          } else { queued = true; selK = -1; draw(); }
        }

        function legend() {
          return h('div', { class: 'ha-legend' }, [8, 7, 6, 5, 4, 3, 2, 1, 9, 0].map((r) => h('span', { class: 'ha-chip' },
            h('span', { 'aria-hidden': 'true' }, EMOJI[r]), h('b', null, label(r)), h('small', null, '×' + COUNT[r] + (NOTE[r] ? ' · ' + NOTE[r] : '')))));
        }
        function losses() {
          if (S.phase !== 'play') return [];
          return [seat === 1 ? 1 : 0, seat === 1 ? 0 : 1].map((o) => h('div', { class: 'ha-row' },
            h('b', null, o === seat ? T('You lost:', 'Jij verloor:') : T(pname(o) + ' lost:', pname(o) + ' verloor:')),
            S.lost[o].length ? S.lost[o].slice().sort((a, b) => b - a).map((r) => h('span', { class: 'ha-chip', title: NAME[r] }, h('span', { 'aria-hidden': 'true' }, EMOJI[r]), label(r))) : h('span', null, T('nothing yet', 'nog niets'))));
        }

        function drawBoard() {
          const s = S, over = !!I.result, reveal = over || !!I.replay;
          const setupMine = s.phase === 'setup' && draft && seat >= 0;
          legal = canAct && s.phase === 'play' ? api.legal(s) : [];
          const from = new Set(legal.map((m) => m.f)), tg = new Set(), atk = new Set();
          legal.forEach((m) => { if (m.f === sel) (s.b[m.t] >= 0 ? atk : tg).add(m.t); });
          const lm = new Set(!setupMine && s.lm ? s.lm : []);
          cells.forEach((cell, d) => {
            const sq = sqAt(d), r = sq >> 3, c = sq & 7;
            const cls = ['ha-sq'];
            if ((r + c) % 2) cls.push('alt');
            let content = null, lab = coord(sq);
            if (LAKE.has(sq)) { cls.push('lake'); lab += T(', lake', ', meertje'); }
            const k = setupMine ? zoneK(seat, sq) : -1;
            if (k >= 0) {
              cls.push('zone', 'can');
              const P = [seat, draft[k], 0, 0];
              content = token(P, true, k === selK ? 'pick' : '');
              lab += describe(P, true) + (k === selK ? T(', selected', ', gekozen') : '');
              if (k === selK) cls.push('sel');
            } else if (s.b[sq] >= 0 && !(setupMine && s.pc[s.b[sq]][0] === seat)) {
              const P = s.pc[s.b[sq]], show = reveal || P[0] === seat || !!P[2];
              content = token(P, show, '');
              lab += describe(P, show);
            } else cls.push('empty');
            if (lm.has(sq)) cls.push('last');
            if (sq === hitAt) cls.push('hit');
            if (sq === sel) { cls.push('sel'); lab += T(', selected', ', gekozen'); }
            if (tg.has(sq)) { cls.push('tg', 'can'); lab += T(', can move here', ', kan hierheen'); }
            if (atk.has(sq)) { cls.push('atk', 'can'); lab += T(', attack', ', aanvallen'); }
            if (sel < 0 && from.has(sq)) cls.push('can');
            cell.className = cls.join(' ');
            cell.replaceChildren(...(content ? [content] : []));
            cell.setAttribute('aria-label', lab);
          });
        }

        function draw() {
          const s = S;
          if (!I) return;
          const over = !!I.result;
          let st = I.replay ? 0 : seatFixed(I);
          if (st == null) { // two players on this device: hand it over between turns
            if (!over && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                const wait = s.phase === 'setup' || (I.last && I.last.army) ? 250 : s.fx ? 1800 : 900;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, wait);
              }
              if (!coverTimer || viewer == null) return showCover();
            }
            st = viewer == null ? s.turn : viewer;
          }
          play.hidden = false;
          cover.replaceChildren();
          if (st !== seat) { draft = null; selK = -1; queued = false; }
          seat = st;
          flip = seat === 1;
          canAct = !!I.myTurn && seat === s.turn && !over;
          if (!canAct) sel = -1;
          const mineDone = s.pc.some((P) => P[0] === seat);
          if (s.phase === 'setup' && seat >= 0 && !mineDone && !I.replay) {
            if (!draft) { draft = aiArmy(seat, 1, api.ctx.rng); selK = -1; }
          } else draft = null;
          drawBoard();

          // status, tools and the panel below
          const names = I.players.map((p) => p.name), res = I.result;
          tools.replaceChildren();
          if (draft) {
            tools.append(
              h('button', { class: 'btn sm', 'data-k': 'shuffle', disabled: queued, onclick: () => { draft = aiArmy(seat, 1, api.ctx.rng); if (!draft) return; selK = -1; sfx.tap(); draw(); } }, T('Random setup', 'Willekeurig')),
              queued ? h('button', { class: 'btn sm', onclick: () => { queued = false; draw(); } }, T('Edit', 'Aanpassen'))
                : h('button', { class: 'btn sm primary', 'data-k': 'ready', onclick: ready }, T('Ready', 'Klaar')));
            status.replaceChildren(queued ? h('span', null, T('Your army is ready. ', 'Je leger staat klaar. '), h('b', null, names[1 - seat]), T(' is still setting up…', ' stelt nog op…'))
              : selK >= 0 ? T('Now tap the piece to swap it with.', 'Tik nu het stuk aan om mee te wisselen.') : T('Set up your army: tap two pieces to swap them.', 'Stel je leger op: tik twee stukken aan om ze te wisselen.'));
            side.replaceChildren(legend());
          } else if (s.phase === 'setup') {
            status.replaceChildren(h('b', null, names[s.turn]), T(' is setting up their army…', ' stelt het leger op…'));
            side.replaceChildren(legend());
          } else {
            const note = fightNote(s.fx, seat < 0 ? -1 : seat);
            if (res) {
              const why = res.reason === 'egg' ? '' : res.reason === 'stuck' ? T(names[1 - res.winner] + ' cannot move any more. ', names[1 - res.winner] + ' kan niet meer zetten. ') : T('Move limit reached. ', 'Zettenlimiet bereikt. ');
              status.replaceChildren(note && res.reason === 'egg' ? note + ' ' : why, res.winner >= 0 ? h('b', null, names[res.winner] + T(' wins.', ' wint.')) : h('b', null, T('A draw.', 'Gelijkspel.')));
            } else if (canAct) status.replaceChildren(note ? note + ' ' : '', h('b', null, T('Your move.', 'Jij bent aan zet.')));
            else status.replaceChildren(note ? note + ' ' : '', h('b', null, names[s.turn]), T(' is to move.', ' is aan zet.'));
            side.replaceChildren(...losses());
          }
        }

        return {
          render(s, info) {
            const changed = s !== S;
            if (changed) {
              sel = -1;
              hitAt = s.fx && s.phase === 'play' && s.ply === S.ply + 1 ? s.fx.t : -1;
              if (hitAt >= 0) { if (s.fx.out > 0) sfx.good(); else sfx.bad(); }
            }
            S = s; I = info;
            if (info.over) final = { s, info };
            draw();
            hitAt = -1;
            if (queued && canAct && draft && s.phase === 'setup') ready(); // a setup made while the other was still busy
          },
        };
      },
    },
  });

  game.rules = rules; // for tests and tools

  /* Pass extra facts to the game on finish (achievements read them as data). */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect()) }));
    return mount0.call(this, root, c);
  };
})(window.App);
