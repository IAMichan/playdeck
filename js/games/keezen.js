/* Keezen: the traditional Dutch partnership marble game played with cards, for four seats.
   Seats 0 and 2 play together against seats 1 and 3. 1 to 4 people take seats; the computer plays the empty ones
   (the same set-up as js/games/klaverjassen.js).

   Board: a track of 64 holes, 16 per seat. Seat p's start hole is hole 16p; the track runs clockwise (hole numbers go
   up) and a marble enters its own four finish holes right before its start hole. Marble id = seat * cnt + k.
   Positions (state.m, one per marble): -1 in the base, 0..63 a track hole, 64..67 finish hole 0..3 of its owner.

   Cards are strings: rank + suit ('As', '10h', 'Qd'); ranks A 2..10 J Q K, suits s h d c. One deck of 52, stored in
   the state and shuffled from a seed in the state: a fresh deck deals 5 cards each (tune 'first'), then 4 and 4, until
   it runs out. Before every deal's play partners swap one card.
   Moves (small JSON): { g: card } give a card to your partner; { c, k } play card c with marble k (A/K on a marble in
   the base brings it out); { c, k, w } jack: swap marble k with marble w; { c, p: [[k, n], …] } split seven.
   A player without any playable card folds automatically (the hand is discarded for this deal).

   The computer players live inside the rules: after every move by a person, apply() lets the computer seats play
   until a person has to act again. Their choices come from a seeded generator derived from the state, so apply()
   stays pure and deterministic: Nearby, Online, At your pace and replays all see the same game. Every apply()
   records what happened in state.ev (with the marble positions after each play), which the view plays back.
   Hands are hidden in the view only: each device shows its own seat's cards. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['s', 'h', 'd', 'c'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);
  const SUIT_SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
  const SUIT_NAME = { s: T('spades', 'schoppen'), h: T('hearts', 'harten'), d: T('diamonds', 'ruiten'), c: T('clubs', 'klaveren') };
  const RANK_NAME = { A: T('ace', 'aas'), J: T('jack', 'boer'), Q: T('queen', 'vrouw'), K: T('king', 'heer') };
  const RANK_SHOW = App.lang === 'nl' ? { J: 'B', Q: 'V', K: 'H' } : {};
  const STEPS = { A: 1, 2: 2, 3: 3, 5: 5, 6: 6, 8: 8, 9: 9, 10: 10, Q: 12 };
  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const red = (c) => suit(c) === 'h' || suit(c) === 'd';
  const showRank = (r) => RANK_SHOW[r] || r;
  const cardName = (c) => T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c)));
  const cardShort = (c) => showRank(rank(c)) + SUIT_SYM[suit(c)];
  const partnerOf = (seat) => (seat + 2) % 4;

  /* ---------- tune ---------- */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'marbles', name: T('Marbles per player', 'Pionnen per speler'), min: 1, max: 4, step: 1, def: 4, restart: true },
    { key: 'first', name: T('Cards in a fresh deal', 'Kaarten bij een nieuw spel'), desc: T('How many cards everyone gets from a freshly shuffled deck. After that it is 4 a deal.', 'Hoeveel kaarten iedereen krijgt uit een vers geschud spel. Daarna zijn het er 4 per ronde.'), min: 4, max: 6, step: 1, def: 5, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computers play carelessly. Above 100% even the strong computer slips up.', 'Hoe vaak de computers slordig spelen. Boven 100% vergist zelfs de sterke computer zich.'), min: 0, max: 3, step: 0.25, def: 1, restart: true, fmt: pct },
    { key: 'speed', name: T('Playing speed', 'Speeltempo'), desc: T('How fast the cards and marbles of the others are shown. Only the animation.', 'Hoe snel de kaarten en pionnen van de anderen in beeld komen. Alleen de animatie.'), min: 0.5, max: 2.5, step: 0.25, def: 1, feel: true, fmt: pct },
  ];
  const tuneOf = (o) => Object.fromEntries(TUNE.filter((t) => !t.feel).map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- deterministic generator ---------- */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, get seed() { return s; } };
  }

  /* ---------- the board: pure helpers on the marble array m and the marbles per seat cnt ---------- */
  const startOf = (seat) => seat * 16;
  const ownerOf = (id, cnt) => Math.floor(id / cnt);
  const idsOf = (seat, cnt) => Array.from({ length: cnt }, (_, k) => seat * cnt + k);
  const relOf = (pos, seat) => (pos - startOf(seat) + 64) % 64;
  function occOf(m, cnt) {
    const occ = Array(64).fill(-1);
    m.forEach((p, id) => { if (p >= 0 && p < 64) occ[p] = id; });
    return occ;
  }
  /** A marble on its own start hole: nobody may pass it or land on it. */
  const blocks = (occ, hole, cnt) => occ[hole] >= 0 && hole === startOf(ownerOf(occ[hole], cnt));
  const finTaken = (m, cnt, seat, f) => idsOf(seat, cnt).some((id) => m[id] === 64 + f);
  const allIn = (m, cnt, seat) => idsOf(seat, cnt).every((id) => m[id] >= 64);
  /** The seat whose marbles `seat` moves: its own, or its partner's once all its own marbles are in the finish. */
  const ctlOf = (m, cnt, seat) => (allIn(m, cnt, seat) ? partnerOf(seat) : seat);

  /** Forward d steps: { to, path } (path: the track holes passed, not the one landed on) or null. */
  function fwd(m, cnt, occ, id, d) {
    const p = m[id], o = ownerOf(id, cnt);
    if (p < 0) return null;
    if (p >= 64) {
      const f = p - 64, t = f + d;
      if (t > 3) return null;
      for (let x = f + 1; x <= t; x++) if (finTaken(m, cnt, o, x)) return null;
      return { to: 64 + t, path: [] };
    }
    const r = relOf(p, o), path = [];
    for (let k = 1; k <= d; k++) {
      const rr = r + k;
      if (rr > 63) { // into the finish: exact, and never past a marble already in it
        const f = rr - 64;
        if (f > 3 || finTaken(m, cnt, o, f)) return null;
        if (k === d) return { to: 64 + f, path };
        continue;
      }
      const hole = (startOf(o) + rr) % 64;
      if (blocks(occ, hole, cnt)) return null;
      if (k < d) path.push(hole);
      else return { to: hole, path };
    }
    return null;
  }
  /** Backward d steps on the track (the 4). */
  function back(m, cnt, occ, id, d) {
    const p = m[id];
    if (p < 0 || p >= 64) return null;
    const path = [];
    for (let k = 1; k <= d; k++) {
      const hole = (p - k + 64) % 64;
      if (blocks(occ, hole, cnt)) return null;
      if (k < d) path.push(hole);
      else return { to: hole, path };
    }
    return null;
  }
  /** Out of the base onto the start hole (ace, king); not when a marble of the same colour already stands there. */
  function exit(m, cnt, occ, id) {
    const o = ownerOf(id, cnt), st = startOf(o);
    if (m[id] !== -1) return null;
    if (occ[st] >= 0 && ownerOf(occ[st], cnt) === o) return null;
    return { to: st, path: [] };
  }
  const swappable = (m, cnt, id) => m[id] >= 0 && m[id] < 64 && m[id] !== startOf(ownerOf(id, cnt));

  /** Move marble id along mv on m (mutates). hitPath: the seven also sends every passed marble back.
      Returns the ids sent back to their base. */
  function moveOn(m, cnt, id, mv, hitPath) {
    const occ = occOf(m, cnt), hit = [];
    if (hitPath) mv.path.forEach((hole) => { if (occ[hole] >= 0 && occ[hole] !== id) hit.push(occ[hole]); });
    if (mv.to < 64 && occ[mv.to] >= 0 && occ[mv.to] !== id) hit.push(occ[mv.to]);
    hit.forEach((x) => (m[x] = -1));
    m[id] = mv.to;
    return hit;
  }

  /** Every way to play card c for seat a: [{ mv, m (after), hit: [ids], fin: [ids that entered the finish] }]. */
  function optionsFor(s, a, c) {
    const cnt = s.cnt, r = rank(c), out = [];
    const o = ctlOf(s.m, cnt, a), occ = occOf(s.m, cnt);
    const mine = idsOf(o, cnt);
    const push = (mv, id, step, hitPath) => {
      const m = s.m.slice(), hit = moveOn(m, cnt, id, step, hitPath);
      out.push({ mv, m, hit, fin: s.m[id] < 64 && step.to >= 64 ? [id] : [] });
    };
    if (r === '7') return sevens(s, a, c);
    if (r === 'J') {
      for (const id of mine) {
        if (!swappable(s.m, cnt, id)) continue;
        for (let w = 0; w < s.m.length; w++) {
          if (ownerOf(w, cnt) === o || !swappable(s.m, cnt, w)) continue;
          const m = s.m.slice();
          [m[id], m[w]] = [m[w], m[id]];
          out.push({ mv: { c, k: id, w }, m, hit: [], fin: [] });
        }
      }
      return out;
    }
    if (r === 'A' || r === 'K') {
      const inBase = mine.find((id) => s.m[id] === -1);
      if (inBase != null) { const st = exit(s.m, cnt, occ, inBase); if (st) push({ c, k: inBase }, inBase, st, false); }
      if (r === 'K') return out;
    }
    for (const id of mine) {
      const step = r === '4' ? back(s.m, cnt, occ, id, 4) : fwd(s.m, cnt, occ, id, STEPS[r]);
      if (step) push({ c, k: id }, id, step, false);
    }
    return out;
  }
  /** The seven: split 7 steps over your marbles (each at most once, in order); every marble passed goes back. Once
      all your own marbles are in the finish, the rest of the seven moves your partner's marbles. full: keep every
      order (for building a move step by step), otherwise one option per end position. */
  function sevens(s, a, c, full) {
    const cnt = s.cnt, out = [], seen = new Set();
    const rec = (m, left, used, pieces, hit, fin) => {
      if (left === 0) {
        const key = m.join(',');
        if (!full && seen.has(key)) return;
        seen.add(key);
        out.push({ mv: { c, p: pieces }, m, hit, fin });
        return;
      }
      const o = ctlOf(m, cnt, a), occ = occOf(m, cnt);
      for (const id of idsOf(o, cnt)) {
        if (used.includes(id)) continue;
        for (let n = 1; n <= left; n++) {
          const step = fwd(m, cnt, occ, id, n);
          if (!step) continue;
          const m2 = m.slice(), h = moveOn(m2, cnt, id, step, true);
          rec(m2, left - n, used.concat(id), pieces.concat([[id, n]]), hit.concat(h), m[id] < 64 && step.to >= 64 ? fin.concat(id) : fin);
        }
      }
    };
    rec(s.m.slice(), 7, [], [], [], []);
    return out;
  }
  /** All play options for seat a (every card in its hand). */
  function playOptions(s, a) {
    const out = [], done = new Set();
    for (const c of s.hands[a]) {
      if (done.has(c)) continue;
      done.add(c);
      out.push(...optionsFor(s, a, c));
    }
    return out;
  }
  /** Is the split seven p legal for seat a right now? Returns the option or null. */
  function sevenCheck(s, a, c, p) {
    if (!Array.isArray(p) || !p.length || p.length > 7) return null;
    const cnt = s.cnt, m = s.m.slice(), used = [], hit = [], fin = [];
    let total = 0;
    for (const pc of p) {
      if (!Array.isArray(pc) || pc.length !== 2) return null;
      const [id, n] = pc;
      if (!Number.isInteger(id) || !Number.isInteger(n) || n < 1 || id < 0 || id >= m.length || used.includes(id)) return null;
      if (ownerOf(id, cnt) !== ctlOf(m, cnt, a)) return null;
      const step = fwd(m, cnt, occOf(m, cnt), id, n);
      if (!step) return null;
      if (m[id] < 64 && step.to >= 64) fin.push(id);
      hit.push(...moveOn(m, cnt, id, step, true));
      used.push(id); total += n;
    }
    return total === 7 ? { mv: { c, p: p.map((x) => [x[0], x[1]]) }, m, hit, fin } : null;
  }

  /* ---------- the flow of the game ---------- */
  const SEATS = { 1: [0, -1, -1, -1], 2: [0, 1, -1, -1], 3: [0, 1, 2, -1], 4: [0, 1, 2, 3] };
  const teamDone = (s, t) => allIn(s.m, s.cnt, t) && allIn(s.m, s.cnt, t + 2);
  const finished = (s, t) => s.m.filter((p, id) => ownerOf(id, s.cnt) % 2 === t && p >= 64).length;
  const progressOf = (s, t) => s.m.reduce((a, p, id) => a + (ownerOf(id, s.cnt) % 2 !== t ? 0 : p < 0 ? 0 : p >= 64 ? 70 + p : relOf(p, ownerOf(id, s.cnt)) + 1), 0);
  const MAX_DEALS = 300; // a safety net: a game this long ends on progress

  function shuffle(s) {
    const r = srng(s.seed), deck = DECK.slice();
    for (let j = deck.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [deck[j], deck[x]] = [deck[x], deck[j]]; }
    s.seed = r.seed;
    s.deck = deck;
    s.dn = 0;
  }
  function newDeal(s) {
    s.deals++;
    if (s.deals > MAX_DEALS) { const a = progressOf(s, 0), b = progressOf(s, 1); return over(s, a >= b ? 0 : 1); }
    let size = s.dn === 0 ? s.tn.first : 4;
    if (s.deck.length < size * 4) { shuffle(s); size = s.tn.first; }
    for (let k = 1; k <= 4; k++) { const p = (s.dealer + k) % 4; s.hands[p] = s.deck.splice(0, size); }
    s.dn++;
    s.give = [null, null, null, null];
    s.phase = 'swap';
    s.act = (s.dealer + 1) % 4;
    s.ev.push({ k: 'deal', d: s.dealer, n: size });
  }
  function over(s, t) {
    s.phase = 'over'; s.win = t;
    s.ev.push({ k: 'over', t });
  }
  /** One decision by the seat to act (a person or a computer). */
  function act(s, seat, mv) {
    s.ply++;
    if (s.phase === 'swap') {
      const hand = s.hands[seat];
      hand.splice(hand.indexOf(mv.g), 1);
      s.give[seat] = mv.g;
      s.ev.push({ k: 'give', s: seat });
      if (s.give.every((g) => g)) {
        for (let p = 0; p < 4; p++) s.hands[p].push(s.give[partnerOf(p)]);
        s.give = [null, null, null, null];
        s.phase = 'play';
        s.act = (s.dealer + 1) % 4;
        s.ev.push({ k: 'swap' });
      } else s.act = (seat + 1) % 4;
      return;
    }
    const opt = rank(mv.c) === '7' ? sevenCheck(s, seat, mv.c, mv.p) : optionsFor(s, seat, mv.c).find((x) => JSON.stringify(x.mv) === JSON.stringify(mv));
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(mv.c), 1);
    if (!opt) return; // never happens with a legal move
    const cnt = s.cnt, team = seat % 2;
    s.m = opt.m;
    opt.hit.forEach((id) => { const o = ownerOf(id, cnt); s.st.lost[o]++; if (o % 2 !== team) s.st.hit[seat]++; });
    const oppHits = opt.hit.filter((id) => ownerOf(id, cnt) % 2 !== team).length;
    if (rank(mv.c) === '7') s.st.b7[seat] = Math.max(s.st.b7[seat], oppHits);
    s.st.help[seat] += opt.fin.filter((id) => ownerOf(id, cnt) === partnerOf(seat)).length;
    s.last = { s: seat, c: mv.c };
    s.ev.push({ k: 'play', s: seat, mv, m: s.m.slice(), h: opt.hit.length });
    if (teamDone(s, 0)) return over(s, 0);
    if (teamDone(s, 1)) return over(s, 1);
    s.act = (seat + 1) % 4;
  }
  /** After a move: skip empty hands, end deals, fold for players who cannot play, and let the computers play. */
  function settle(s) {
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 20000) {
      if (s.phase === 'play') {
        if (!s.hands.some((hd) => hd.length)) { s.dealer = (s.dealer + 1) % 4; newDeal(s); continue; }
        if (!s.hands[s.act].length) { s.act = (s.act + 1) % 4; continue; }
        if (!playOptions(s, s.act).length) {
          s.ev.push({ k: 'fold', s: s.act, n: s.hands[s.act].length });
          s.hands[s.act] = [];
          s.act = (s.act + 1) % 4;
          continue;
        }
      }
      if (s.seats[s.act] < 0) { act(s, s.act, botMove(s, s.act)); continue; }
      break;
    }
    if (s.phase !== 'over' && s.seats[s.act] >= 0) s.turn = s.seats[s.act];
  }

  /* ---------- the computer players ---------- */
  const CARD_COST = { 7: 5, J: 4, K: 3, A: 3, 4: 2 };
  /** How good the board m is for team: progress of the team's marbles minus the other team's, with some risk. */
  function value(m, cnt, team, lv) {
    const occ = occOf(m, cnt);
    let v = 0;
    for (let id = 0; id < m.length; id++) {
      const o = ownerOf(id, cnt), p = m[id], sign = o % 2 === team ? 1 : -1;
      let x;
      if (p < 0) x = 0;
      else if (p >= 64) x = 92 + (p - 64) * 3;
      else {
        const r = relOf(p, o);
        x = 14 + r;
        if (p === startOf(o)) x += 3; // on its own start nobody can touch it
        else if (lv > 0) {
          // an opponent close behind (or four ahead, for the 4) may send it back
          let risk = 0;
          for (let d = 1; d <= 12; d++) { const q = occ[(p - d + 64) % 64]; if (q >= 0 && ownerOf(q, cnt) % 2 !== o % 2) { risk = Math.max(risk, d === 7 ? 0.5 : 0.35); } }
          const q4 = occ[(p + 4) % 64];
          if (q4 >= 0 && ownerOf(q4, cnt) % 2 !== o % 2) risk = Math.max(risk, 0.3);
          x -= risk * x * (lv >= 2 ? 0.6 : 0.3);
        }
      }
      v += sign * x;
    }
    return v;
  }
  function giveCard(s, seat, r) {
    const hand = s.hands[seat], cnt = s.cnt, pt = partnerOf(seat);
    const baseOf = (p) => idsOf(p, cnt).filter((id) => s.m[id] === -1).length;
    const outers = hand.filter((c) => rank(c) === 'A' || rank(c) === 'K');
    if (s.bot > 0 && baseOf(pt) >= Math.max(1, cnt - 1) && outers.length && (outers.length >= 2 || baseOf(seat) === 0)) return outers[0];
    if (s.bot === 0 && r.next() < 0.5) return hand[Math.floor(r.next() * hand.length)];
    // keep the useful cards: give the cheapest
    const worth = (c) => (CARD_COST[rank(c)] || 0) * 3 + (rank(c) === 'Q' ? 2 : 0) + (baseOf(seat) && (rank(c) === 'A' || rank(c) === 'K') ? 6 : 0);
    let best = hand[0];
    for (const c of hand) if (worth(c) < worth(best)) best = c;
    return best;
  }
  function botMove(s, seat) {
    const r = srng((s.seed ^ Math.imul(s.ply + 1, 2654435761) ^ Math.imul(seat + 1, 40503)) >>> 0);
    if (s.phase === 'swap') return { g: giveCard(s, seat, r) };
    const opts = playOptions(s, seat);
    const lv = s.bot, err = s.tn.err;
    const slip = Math.min(0.95, [0.45, 0.1, 0.02][lv] * err);
    if (opts.length > 1 && r.next() < slip) return opts[Math.floor(r.next() * opts.length)].mv;
    const team = seat % 2;
    let best = opts[0], bv = -Infinity;
    for (const o of opts) {
      const v = value(o.m, s.cnt, team, lv) - (CARD_COST[rank(o.mv.c)] || 0) * (lv >= 1 ? 1 : 0) + r.next() * 0.5;
      if (v > bv) { bv = v; best = o; }
    }
    return best.mv;
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));
  /** Is mv a legal move in s? (Also checks the shape, so a move from another device can't carry junk.) */
  function validMove(s, mv) {
    if (!mv || typeof mv !== 'object' || s.phase === 'over') return false;
    const a = s.act, hand = s.hands[a];
    if (s.phase === 'swap') return Object.keys(mv).length === 1 && typeof mv.g === 'string' && hand.includes(mv.g);
    if (typeof mv.c !== 'string' || !hand.includes(mv.c)) return false;
    if (rank(mv.c) === '7') return Object.keys(mv).length === 2 && !!sevenCheck(s, a, mv.c, mv.p);
    const want = JSON.stringify(mv);
    return optionsFor(s, a, mv.c).some((o) => JSON.stringify(o.mv) === want);
  }
  const rules = {
    setup(rng, o, n) {
      n = Math.max(1, Math.min(4, n || 1));
      o = o || {};
      const tn = tuneOf(o);
      const cnt = Math.max(1, Math.min(4, Math.round(tn.marbles)));
      tn.first = Math.max(4, Math.min(6, Math.round(tn.first)));
      const s = {
        n, seats: SEATS[n].slice(), cnt, tn,
        bot: Math.max(0, Math.min(2, Number.isFinite(+o.bots) && o.bots !== '' && o.bots != null ? +o.bots : 1)),
        m: Array(4 * cnt).fill(-1), hands: [[], [], [], []], give: [null, null, null, null], deck: [], dn: 0,
        dealer: 3, deals: 0, ply: 0, phase: 'swap', act: 0, turn: 0, last: null, win: -1,
        st: { hit: [0, 0, 0, 0], lost: [0, 0, 0, 0], b7: [0, 0, 0, 0], help: [0, 0, 0, 0] },
        seed: (rng.int(2147483646) + 1) >>> 0, ev: [],
      };
      newDeal(s);
      settle(s);
      return s;
    },
    moves(s) {
      if (s.phase === 'over') return [];
      if (s.phase === 'swap') return [...new Set(s.hands[s.act])].map((c) => ({ g: c }));
      return playOptions(s, s.act).map((o) => o.mv);
    },
    valid: validMove,
    apply(s0, mv) {
      const s = clone(s0);
      s.ev = [];
      act(s, s.act, mv);
      settle(s);
      return s;
    },
    result(s) {
      if (s.phase !== 'over') return null;
      let idx = -1;
      for (let i = 0; i < s.n && idx < 0; i++) if (s.seats.indexOf(i) % 2 === s.win) idx = i;
      return { winner: idx };
    },
    score: (s, i) => finished(s, s.seats.indexOf(i) % 2),
    ai: (s) => botMove(s, s.act),
    /* for tests and the view */
    _kz: { fwd, back, exit, occOf, optionsFor, sevens, sevenCheck, playOptions, ctlOf, allIn, botMove, value, finished, settle },
  };

  /* ---------- where things are on the board (percent of its width), seen with seat 0 at the bottom ---------- */
  const rot = (x, y, k) => { for (let i = 0; i < k; i++) [x, y] = [100 - y, x]; return [x, y]; };
  const SP = 5.25;
  /** Track hole i, for a board turned so that seat `bottom` sits at the bottom. */
  function holeXY(i, bottom) {
    const q = Math.floor(((i + 8) % 64) / 16), j = (i + 8) % 16;
    return rot(92 - SP * j, 92, (q - bottom + 4) % 4);
  }
  const finXY = (seat, f, bottom) => rot(50 + SP, 85.4 - 5.6 * f, (seat - bottom + 4) % 4);
  const BASE = [[33.5, 80.2], [39.8, 80.2], [33.5, 86.4], [39.8, 86.4]];
  const baseXY = (seat, k, bottom) => rot(BASE[k][0], BASE[k][1], (seat - bottom + 4) % 4);
  const LABEL = [74, 75];
  const labelXY = (seat, bottom) => rot(LABEL[0], LABEL[1], (seat - bottom + 4) % 4);
  function posXY(m, cnt, id, bottom) {
    const p = m[id], o = ownerOf(id, cnt);
    if (p < 0) return baseXY(o, id % cnt, bottom);
    if (p >= 64) return finXY(o, p - 64, bottom);
    return holeXY(p, bottom);
  }

  const COLOR = ['var(--p-red)', 'var(--p-blue)', 'var(--p-yellow)', 'var(--p-green)'];
  const CNAME = [T('Red', 'Rood'), T('Blue', 'Blauw'), T('Yellow', 'Geel'), T('Green', 'Groen')];
  const BOTS = [null, ['Robbie', '🦾'], ['Juul', '🤖'], ['Pixel', '👾']];
  const BOT_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('strong', 'sterke') };

  /* ---------- levels ---------- */
  const levels = {
    count: 20,
    worlds: [[T('First marbles', 'Eerste pionnen'), 1], [T('Club evening', 'Clubavond'), 8], [T('Championship', 'Kampioenschap'), 15]],
    get(n) {
      const bots = n <= 7 ? '0' : n <= 14 ? '1' : '2';
      return {
        options: { bots },
        goal: T('Bring all marbles of you and your partner home before ' + BOT_TXT[bots] + ' computers do', 'Breng alle pionnen van jou en je maat binnen vóór de ' + BOT_TXT[bots] + ' computers'),
        stars: (r) => (!r.win ? 0 : r.data && r.data.oppFin <= 2 ? 3 : r.data && r.data.oppFin <= 5 ? 2 : 1),
      };
    },
  };

  let final = null; // { s, info } of the last finished game, for finish()
  let whenIdle = (fn) => fn(); // set by the view: run fn once the moves on screen have been played back

  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="#231F2A" stroke-width="2"/>'
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="42" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + '<rect x="7" y="7" width="32" height="32" rx="7" fill="#D9A86C" stroke="#231F2A" stroke-width="2"/>'
    + '<rect x="11.5" y="11.5" width="23" height="23" rx="3" fill="none" stroke="#A8743F" stroke-width="1.4" stroke-dasharray="1.2 2.6" stroke-linecap="round"/>'
    + '<g fill="#231F2A" opacity=".35"><circle cx="23" cy="16.5" r="1.3"/><circle cx="23" cy="20" r="1.3"/><circle cx="16.5" cy="23" r="1.3"/><circle cx="20" cy="23" r="1.3"/></g>'
    + '<g stroke="#231F2A" stroke-width="1.6"><circle cx="11.5" cy="23" r="3.2" fill="#3A78C9"/><circle cx="23" cy="11.5" r="3.2" fill="#F2C641"/><circle cx="34.5" cy="20" r="3.2" fill="#4E9F5E"/><circle cx="18" cy="34.5" r="3.2" fill="#D6453D"/></g>'
    + '<g fill="#fff" opacity=".7"><circle cx="10.4" cy="21.9" r="1"/><circle cx="21.9" cy="10.4" r="1"/><circle cx="33.4" cy="18.9" r="1"/><circle cx="16.9" cy="33.4" r="1"/></g>'
    + '<g transform="rotate(14 33 32)"><rect x="26" y="23" width="14" height="19" rx="2.4" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>'
    + '<path d="M33 37.6c-3.6-2.7-4.8-4.4-4.8-6.2 0-1.5 1.1-2.6 2.5-2.6 1 0 1.8.5 2.3 1.4.5-.9 1.3-1.4 2.3-1.4 1.4 0 2.5 1.1 2.5 2.6 0 1.8-1.2 3.5-4.8 6.2z" fill="#D6453D"/></g>';

  const HELP_EN = '<p>Four players, two teams: you and the player <b>opposite</b> you against the other two. Everyone has four marbles in their <b>base</b>. Race them once around the track and into your four <b>finish</b> holes, just before your start hole. The team that brings all eight marbles home first wins.</p>'
    + '<h3>Cards</h3><p>A fresh deck gives everyone 5 cards, then 4 and 4 more deals until the deck is used up, and then it starts again. Before each deal\'s play, partners swap one card face down. Then everyone plays one card in turn and moves with it:</p>'
    + '<ul><li><b>Ace</b>: a marble out of your base onto your start hole, or 1 step.</li><li><b>King</b>: a marble out of your base.</li>'
    + '<li><b>Queen</b>: 12 steps. Other numbers: that many steps forward.</li><li><b>4</b>: 4 steps backward.</li>'
    + '<li><b>7</b>: split 7 steps over your marbles, all 7 must be used. Every marble you pass with a 7 goes back to its base, even your own.</li>'
    + '<li><b>Jack</b>: swap one of your marbles on the track with any other marble on the track.</li></ul>'
    + '<h3>Rules on the track</h3><ul><li>Land on a marble and it goes back to its base.</li>'
    + '<li>A marble on its <b>own start hole</b> blocks the track: nobody may pass it, land on it or swap it.</li>'
    + '<li>You enter your finish with the exact number of steps, and you can\'t jump over a marble in your finish. You can\'t pass your own finish entrance.</li>'
    + '<li>Backward with a 4 from your start, and a few steps forward take you straight into your finish.</li>'
    + '<li>Can\'t play any card? Then you discard your whole hand and sit out the rest of that deal.</li>'
    + '<li>Once all your marbles are in the finish, you play on with your partner\'s marbles.</li></ul>'
    + '<p>Tap a card that lights up, then a marble that lights up. With a jack, tap your marble and then the one to swap with. With a 7, tap a marble and then the hole it goes to, until all 7 steps are used. With fewer than four people the computer takes the empty seats; together on one device, hand the device over when the next person has to play.</p>';
  const HELP_NL = '<p>Vier spelers, twee teams: jij en je <b>maat</b> tegenover je tegen de andere twee. Iedereen heeft vier pionnen in zijn <b>hok</b>. Race ze één keer rond en je eigen vier <b>huisvakjes</b> in, vlak voor je startvak. Het team dat als eerste alle acht pionnen binnen heeft, wint.</p>'
    + '<h3>Kaarten</h3><p>Uit een vers geschud spel krijgt iedereen 5 kaarten, daarna nog twee keer 4 tot de stapel op is, en dan begint het opnieuw. Voor elke ronde ruilen maten één kaart, dicht. Daarna speelt iedereen om de beurt één kaart en zet daarmee:</p>'
    + '<ul><li><b>Aas</b>: een pion uit je hok op je startvak, of 1 stap.</li><li><b>Heer</b>: een pion uit je hok.</li>'
    + '<li><b>Vrouw</b>: 12 stappen. Andere getallen: zoveel stappen vooruit.</li><li><b>4</b>: 4 stappen achteruit.</li>'
    + '<li><b>7</b>: verdeel 7 stappen over je pionnen, alle 7 moeten op. Elke pion waar je met een 7 overheen gaat, gaat terug naar zijn hok, ook je eigen.</li>'
    + '<li><b>Boer</b>: ruil een pion van jou op de baan met een andere pion op de baan.</li></ul>'
    + '<h3>Regels op de baan</h3><ul><li>Kom je op een pion, dan gaat die terug naar zijn hok.</li>'
    + '<li>Een pion op zijn <b>eigen startvak</b> blokkeert de baan: niemand mag erlangs, erop komen of ermee ruilen.</li>'
    + '<li>Je komt je huis in met precies genoeg stappen, en je springt niet over een pion in je huis. Voorbij je eigen huis mag je niet.</li>'
    + '<li>Met een 4 achteruit vanaf je startvak ben je met een paar stappen vooruit meteen in je huis.</li>'
    + '<li>Kun je geen enkele kaart spelen? Dan gooi je je hele hand weg en ben je deze ronde klaar.</li>'
    + '<li>Staan al je pionnen in je huis, dan speel je verder met de pionnen van je maat.</li></ul>'
    + '<p>Tik een kaart die oplicht en dan een pion die oplicht. Met een boer tik je je eigen pion en dan de pion om mee te ruilen. Met een 7 tik je een pion en dan het vakje waar hij heen gaat, tot alle 7 stappen op zijn. Met minder dan vier mensen nemen computers de lege plaatsen; samen op één toestel geef je het toestel door als de volgende moet spelen.</p>';

  const game = App.registerBoardGame({
    undo: false,
    id: 'keezen',
    name: T('Keezen', 'Keezen'),
    cat: 'board',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-13', // the day the game was added
    desc: T('The Dutch partnership marble game with cards: race your marbles home together with your partner.', 'Het Hollandse bordspel met kaarten: race samen met je maat al je pionnen naar huis.'),
    tags: 'keezen keez kezen pionnen knikkers kaarten maat team bordspel marbles cards partnership tock dog',
    icon: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="12" cy="6.5" r="1.6"/><circle cx="17.5" cy="12" r="1.6"/><circle cx="12" cy="17.5" r="1.6"/><circle cx="6.5" cy="12" r="1.6"/><path d="M12 9.5v5M9.5 12h5"/>',
    art: ART,
    help: T(HELP_EN, HELP_NL),
    players: { min: 2, max: 4 },
    options: [
      { key: 'bots', label: T('Computers', 'Computers'), choices: [['0', T('Easy', 'Makkelijk')], ['1', T('Normal', 'Normaal')], ['2', T('Strong', 'Sterk')]], def: '1' },
    ],
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards, marbles and holes', 'Tussen kaarten, pionnen en vakjes') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a card, then a marble', 'Tik een kaart, dan een pion'), do: T('Choose the card, marble or hole', 'Kaart, pion of vakje kiezen') },
      { keys: 'X', pad: 'X', touch: T('Tap Other card', 'Tik op Andere kaart'), do: T('Choose another card', 'Een andere kaart kiezen') },
    ],
    tutorial: {
      options: { bots: '0' },
      seed: 2026,
      steps: [
        { target: '.kz-board', text: T('You sit at the bottom, your partner opposite. Together you race all eight marbles into your finish holes.', 'Jij zit onderaan, je maat tegenover je. Samen racen jullie alle acht pionnen jullie huisvakjes in.') },
        { target: '.kz-hand', waitFor: 'give', text: T('First give your partner one card. Keep your aces and kings: you need them to get out.', 'Geef eerst je maat één kaart. Houd je azen en heren: die heb je nodig om uit je hok te komen.') },
        { target: '.kz-hand', waitFor: 'card', text: T('Your turn. Tap a card that lights up, such as an ace or a king.', 'Jij bent aan de beurt. Tik een kaart die oplicht, zoals een aas of een heer.') },
        { target: '.kz-board', waitFor: 'marble', text: T('Now tap a marble that lights up to move it.', 'Tik nu een pion die oplicht om hem te zetten.') },
        { target: '.kz-top', text: T('Land on a marble to send it back. A marble on its own start hole blocks the track. Good luck!', 'Kom je op een pion, dan gaat die terug. Een pion op zijn eigen startvak blokkeert de baan. Succes!') },
      ],
    },
    levels,
    tune: TUNE,
    achievements: [
      { id: 'hunter', name: T('Hunter', 'Jager'), desc: T('Send five opposing marbles back in one game.', 'Stuur in één potje vijf pionnen van de tegenpartij terug.'), icon: 'flame', test: (e) => !!(e.data && e.data.hits >= 5) },
      { id: 'seven', name: T('Lucky seven', 'Gelukszeven'), desc: T('Send two opposing marbles back with a single 7.', 'Stuur met één 7 twee pionnen van de tegenpartij terug.'), icon: 'bolt', test: (e) => !!(e.data && e.data.best7 >= 2) },
      { id: 'helper', name: T('Good partner', 'Goede maat'), desc: T('Bring one of your partner\'s marbles into the finish.', 'Breng een pion van je maat zijn huis in.'), icon: 'users', test: (e) => !!(e.data && e.data.help >= 1) },
      { id: 'untouched', name: T('Untouchable', 'Onaantastbaar'), desc: T('Win without one of your marbles being sent back.', 'Win zonder dat één pion van jou wordt teruggestuurd.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.lost === 0) },
      { id: 'shutout', name: T('Clean sweep', 'Schoon schip'), desc: T('Win before the other team has a single marble home.', 'Win voordat de tegenpartij één pion binnen heeft.'), icon: 'starFill', test: (e) => !!(e.data && e.data.won && e.data.oppFin === 0) },
      { id: 'strong', name: T('Keezen champion', 'Keezkampioen'), desc: T('Beat the strong computers.', 'Win van de sterke computers.'), icon: 'trophy', test: (e) => !!(e.data && e.data.won && e.data.vsBots && e.data.bots === 2) },
    ],
    rules,
    css: `
    .kz { width: 100%; max-width: 560px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .tb-players:has(+ .board-stage .kz), .board-stage:has(.kz) + .g-msg { display: none; }
    .kz-top { display: flex; align-items: center; gap: 8px; width: 100%; flex-wrap: wrap; justify-content: center; }
    .kz-team { display: flex; align-items: center; gap: 8px; padding: 5px 11px; border-radius: 14px; border: 2px solid var(--line); background: var(--surface); min-width: 0; }
    .kz-team.us { border-color: var(--ink); }
    .kz-team small { color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 130px; }
    .kz-team b { font-size: 17px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .kz-team .dots { display: flex; gap: 3px; }
    .kz-info { font-size: 13px; color: var(--muted); }
    .kz-board { position: relative; width: min(100%, 480px); aspect-ratio: 1; border-radius: 22px; margin-bottom: 6px;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.16), transparent 70%), var(--p-wood);
      border: 2px solid var(--ill-ink); box-shadow: 0 6px 0 var(--p-wood-d), 0 6px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); }
    .kz-holes { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .kz-m { position: absolute; width: 5%; aspect-ratio: 1; padding: 0; margin: 0; border: 0; border-radius: 50%; translate: -50% -50%; z-index: 2; cursor: default;
      background: radial-gradient(circle at 34% 30%, rgba(255,255,255,.7) 0 14%, transparent 16%), var(--c);
      box-shadow: inset 0 0 0 1.5px var(--ill-ink), inset -2px -3px 0 rgba(35,31,42,.25), 0 1.5px 0 var(--ill-ink); transition: left .28s var(--ease), top .28s var(--ease); outline: none; }
    .kz-m::after { content: ""; position: absolute; inset: 22%; background: var(--cb) center / contain no-repeat; opacity: .7; }
    .kz-m.can { z-index: 4; cursor: pointer; animation: kz-bob .7s ease-in-out infinite alternate;
      box-shadow: inset 0 0 0 1.5px var(--ill-ink), inset -2px -3px 0 rgba(35,31,42,.25), 0 0 0 2.5px var(--p-paper), 0 0 0 4.5px var(--ill-ink); }
    .kz-m.pick { z-index: 4; box-shadow: inset 0 0 0 1.5px var(--ill-ink), 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .kz-m:focus-visible { box-shadow: inset 0 0 0 1.5px var(--ill-ink), 0 0 0 3px var(--p-paper), 0 0 0 6px var(--p-blue); z-index: 5; }
    .kz-m.gone { opacity: .35; }
    .kz-dest { position: absolute; width: 5.6%; aspect-ratio: 1; padding: 0; margin: 0; border-radius: 50%; translate: -50% -50%; z-index: 5; cursor: pointer;
      border: 2px dashed var(--ill-ink); background: color-mix(in srgb, var(--p-yellow) 70%, transparent); color: var(--ill-ink); font: 800 10px var(--font); display: grid; place-items: center; }
    .kz-dest:focus-visible { outline: 3px solid var(--p-blue); outline-offset: 1px; }
    .kz-seat { position: absolute; translate: -50% -50%; z-index: 1; display: flex; align-items: center; gap: 4px; max-width: 32%; padding: 2px 7px 2px 3px; border-radius: 99px;
      background: var(--p-paper); color: var(--ill-ink); border: 1.5px solid var(--ill-ink); font-size: 11px; line-height: 1.2; box-shadow: 0 2px 0 rgba(35,31,42,.25); transition: box-shadow .2s; }
    .kz-seat .sw { width: 13px; height: 13px; border-radius: 50%; flex: none; background: var(--c); box-shadow: inset 0 0 0 1.5px var(--ill-ink); position: relative; }
    .kz-seat .sw::after { content: ""; position: absolute; inset: 15%; background: var(--cb) center / contain no-repeat; opacity: .7; }
    .kz-seat .av { font-size: 14px; flex: none; }
    .kz-seat .av svg, .kz-seat .av img { width: 16px; height: 16px; }
    .kz-seat .nm { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
    .kz-seat .n { font-variant-numeric: tabular-nums; color: #5B5560; white-space: nowrap; }
    .kz-seat.turn { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 4.5px var(--ill-ink); }
    .kz-mid { position: absolute; left: 50%; top: 50%; translate: -50% -50%; display: flex; flex-direction: column; align-items: center; gap: 4px; z-index: 1; max-width: 34%; text-align: center; }
    .kz-mid small { font-size: 11px; color: var(--ill-ink); font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .kz-card { width: 46px; height: 66px; border-radius: 7px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink);
      position: relative; user-select: none; flex: none; font-family: var(--font); padding: 0; display: grid; place-items: center; }
    .kz-card.red { color: var(--p-red); }
    .kz-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .kz-card .r { position: absolute; top: 3px; left: 5px; font-weight: 800; font-size: 14px; letter-spacing: -.04em; line-height: 1; }
    .kz-card .s { font-size: 24px; line-height: 1; }
    .kz-card .tag { position: absolute; bottom: 2px; left: 0; right: 0; font-size: 9px; font-weight: 700; color: #5B5560; white-space: nowrap; overflow: hidden; }
    .kz-mid .kz-card.in { animation: kz-in .3s var(--ease); }
    .kz-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .kz-note b { color: var(--ink); }
    .kz-bar { display: flex; gap: 8px; justify-content: center; align-items: center; flex-wrap: wrap; min-height: 0; }
    .kz-bar:empty { display: none; }
    .kz-steps { display: flex; gap: 3px; } .kz-steps i { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid var(--ink); }
    .kz-steps i.on { background: var(--ink); }
    .kz-hand { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; width: 100%; padding: 10px 4px 2px; min-height: 96px; }
    .kz-hand .kz-card { width: 58px; height: 82px; transition: transform .18s var(--ease), box-shadow .18s, filter .18s; cursor: default; }
    .kz-hand .kz-card .r { font-size: 16px; }
    .kz-hand .kz-card .s { font-size: 30px; }
    .kz-hand .kz-card.ok { cursor: pointer; transform: translateY(-8px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .kz-hand .kz-card.ok:focus-visible { transform: translateY(-13px) rotate(-1.5deg); }
    @media (hover: hover) { .kz-hand .kz-card.ok:hover { transform: translateY(-13px) rotate(-1.5deg); } }
    .kz-hand .kz-card.sel { transform: translateY(-16px); box-shadow: 0 0 0 3px var(--p-blue), 0 0 0 5px var(--ill-ink), 0 8px 0 3px rgba(35,31,42,.22); }
    .kz-hand.mine .kz-card:disabled { filter: brightness(.88) saturate(.7); }
    .kz-hand .kz-card:disabled { opacity: 1; }
    .kz-cover { width: 100%; max-width: 420px; padding: 16px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .kz-cover h3 { margin: 0; font-size: 17px; } .kz-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes kz-bob { from { translate: -50% -50%; } to { translate: -50% -68%; } }
    @keyframes kz-in { from { opacity: 0; transform: scale(.8); } }
    @media (max-width: 420px) {
      .kz-m { width: 5.4%; } .kz-dest { width: 6%; }
      .kz-card { width: 38px; height: 54px; } .kz-card .s { font-size: 19px; } .kz-card .r { font-size: 12px; }
      .kz-hand .kz-card { width: 50px; height: 72px; }
      .kz-seat { font-size: 10px; max-width: 34%; } .kz-seat .n { display: none; }
      .kz-team small { max-width: 90px; }
    }
    @media (prefers-reduced-motion: reduce) { .kz-m, .kz-m.can, .kz-mid .kz-card.in { animation: none; transition: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const s0 = api.state;
        const wrap = h('div', { class: 'kz' });
        const topEl = h('div', { class: 'kz-top' });
        const holes = h('div', { class: 'kz-holes', 'aria-hidden': 'true' });
        const mid = h('div', { class: 'kz-mid', 'aria-live': 'off' });
        const board = h('div', { class: 'kz-board', role: 'group', 'aria-label': T('Keezen board', 'Keezbord') }, holes, mid);
        const seatEls = [0, 1, 2, 3].map((seat) => { const e = h('div', { class: 'kz-seat', style: { '--c': COLOR[seat] } }); board.append(e); return e; });
        const marbles = s0.m.map((_, id) => {
          const o = ownerOf(id, s0.cnt);
          const b = h('button', { type: 'button', class: 'kz-m', 'data-sym': String(o), tabindex: '-1', style: { '--c': COLOR[o] }, onclick: () => tapMarble(id) });
          board.append(b);
          return b;
        });
        const destLayer = [];
        const note = h('div', { class: 'kz-note', 'aria-live': 'polite' });
        const bar = h('div', { class: 'kz-bar' });
        const handEl = h('div', { class: 'kz-hand' });
        wrap.append(topEl, board, note, bar, handEl);
        el.appendChild(wrap);

        let S = s0, info = null, prevS = null, viewer = null, holesFor = -1;
        let sel = null; // { c, k, p: [[k, n]…], m } while choosing a move
        const queue = [];
        let busy = false, idleFns = [];
        const speed = () => ctx.tune('speed') || 1;
        const D = () => Math.round(560 / speed());

        /* who sits where */
        const fixedPlayer = () => {
          if (info.localSeat != null) return info.localSeat;
          if (info.replay) return 0;
          const humans = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        /** People take turns on this device: each sees their own cards behind a cover. */
        const shared = () => fixedPlayer() == null;
        /** The seat whose cards this device shows (null: people take turns on this device, -1: watching). */
        function viewSeat() {
          const fp = fixedPlayer();
          if (fp === -1) return -1;
          if (fp != null) return S.seats.indexOf(fp);
          return viewer;
        }
        const bottomSeat = () => { const v = viewSeat(); if (v != null && v >= 0) return v; return S.seats[S.act] >= 0 ? S.act : 0; };
        const nameOf = (seat) => { const p = S.seats[seat]; return p >= 0 && info.players[p] ? info.players[p].name : BOTS[seat] ? BOTS[seat][0] : T('Player', 'Speler'); };
        const avatarOf = (seat) => { const p = S.seats[seat]; return p >= 0 && info.players[p] ? info.players[p].avatar : BOTS[seat] ? BOTS[seat][1] : ''; };
        const mine = () => { const v = viewSeat(); return v != null && v >= 0; };
        const teamName = (t) => { if (mine()) return bottomSeat() % 2 === t ? T('Us', 'Wij') : T('Them', 'Zij'); return nameOf(t) + ' & ' + nameOf(t + 2); };
        const teamNames = (t) => nameOf(t) + ' & ' + nameOf(t + 2);
        const pos = (p) => ({ left: p[0] + '%', top: p[1] + '%' });

        function cardEl(c, tag) {
          // the full name for screen readers, the short one for the eye
          return h(tag || 'div', { class: 'kz-card' + (red(c) ? ' red' : '') }, h('span', { class: 'kz-sr' }, cardName(c)),
            h('span', { class: 'r', 'aria-hidden': 'true' }, showRank(rank(c))), h('span', { class: 's', 'aria-hidden': 'true' }, SUIT_SYM[suit(c)]));
        }

        function drawHoles() {
          const b = bottomSeat();
          if (holesFor === b) return;
          holesFor = b;
          const dot = (x, y, r, style) => '<circle cx="' + x.toFixed(2) + '" cy="' + y.toFixed(2) + '" r="' + r + '" style="' + style + '"/>';
          const plain = 'fill: color-mix(in srgb, var(--ill-ink) 38%, var(--p-wood)); stroke: var(--p-wood-d); stroke-width: .5';
          const tint = (seat) => 'fill: color-mix(in srgb, ' + COLOR[seat] + ' 75%, var(--p-wood)); stroke: var(--ill-ink); stroke-width: .45';
          let out = '<rect x="8" y="8" width="84" height="84" rx="3" style="fill: none; stroke: var(--p-wood-d); stroke-width: 1.2; stroke-dasharray: .1 5.25; stroke-linecap: round"/>';
          for (let i = 0; i < 64; i++) {
            const [x, y] = holeXY(i, b);
            const st = i % 16 === 0 ? i / 16 : -1;
            out += st >= 0 ? dot(x, y, 2.5, 'fill: ' + COLOR[st] + '; stroke: var(--ill-ink); stroke-width: .7') : dot(x, y, 1.9, plain);
          }
          for (let seat = 0; seat < 4; seat++) {
            const e = holeXY((startOf(seat) + 63) % 64, b), f0 = finXY(seat, 0, b);
            out += '<path d="M' + e[0].toFixed(2) + ' ' + e[1].toFixed(2) + 'L' + f0[0].toFixed(2) + ' ' + f0[1].toFixed(2) + '" style="stroke: ' + COLOR[seat] + '; stroke-width: 1.1; stroke-linecap: round"/>';
            for (let f = 0; f < 4; f++) { const [x, y] = finXY(seat, f, b); out += dot(x, y, 2, tint(seat)); }
            for (let k = 0; k < 4; k++) { const [x, y] = baseXY(seat, k, b); out += dot(x, y, 2, tint(seat)); }
          }
          holes.innerHTML = '<svg viewBox="0 0 100 100" width="100%" height="100%">' + out + '</svg>';
        }

        function drawTop() {
          const s = S, b = bottomSeat() % 2, total = 2 * s.cnt;
          const team = (t) => h('div', { class: 'kz-team' + (t === b && mine() ? ' us' : '') },
            h('span', { class: 'dots', 'aria-hidden': 'true' }, [t, t + 2].map((seat) => h('span', { class: 'sw', 'data-sym': String(seat), style: { '--c': COLOR[seat], width: '12px', height: '12px', borderRadius: '50%', background: 'var(--c)', boxShadow: 'inset 0 0 0 1.5px var(--ill-ink)' } }))),
            h('small', null, teamName(t)), h('b', { 'aria-label': finished(s, t) + T(' of ', ' van ') + total + T(' marbles home', ' pionnen binnen') }, finished(s, t) + '/' + total));
          topEl.replaceChildren(team(b), team(1 - b), h('div', { class: 'kz-info' }, T('Deal ', 'Ronde ') + s.deals));
        }
        function drawSeats() {
          const s = S, b = bottomSeat();
          for (let seat = 0; seat < 4; seat++) {
            const e = seatEls[seat], av = avatarOf(seat);
            Object.assign(e.style, pos(labelXY(seat, b)));
            e.className = 'kz-seat' + (!busy && s.phase !== 'over' && s.act === seat ? ' turn' : '');
            e.dataset.sym = String(seat);
            const n = s.hands[seat].length;
            e.replaceChildren(h('span', { class: 'sw', 'aria-hidden': 'true' }), h('span', { class: 'av', 'aria-hidden': 'true' }, (App.profile.art && App.profile.art(av)) || av || ''),
              h('span', { class: 'nm' }, nameOf(seat)), h('span', { class: 'n', 'aria-hidden': 'true' }, String(n)));
            e.setAttribute('aria-label', nameOf(seat) + ', ' + CNAME[seat] + ', ' + n + T(' cards', ' kaarten') + (seat === s.dealer ? T(', dealer', ', deler') : '') + (seat % 2 === b % 2 ? T(', your team', ', jouw team') : T(', other team', ', tegenpartij')));
          }
        }
        function whereTxt(m, id) {
          const p = m[id], o = ownerOf(id, S.cnt);
          if (p < 0) return T('in the base', 'in het hok');
          if (p >= 64) return T('in the finish', 'in het huis');
          const r = relOf(p, o);
          return r === 0 ? T('on its start hole', 'op zijn startvak') : T(r + ' steps from its start', r + ' stappen van zijn start');
        }
        function drawMarbles(m, can, pick) {
          const b = bottomSeat();
          // marbles move along: no sliding when the board turns
          const jump = holesFor !== drawMarbles.lastB;
          drawMarbles.lastB = holesFor;
          m.forEach((_, id) => {
            const e = marbles[id], on = !!(can && can.has(id));
            if (jump) e.style.transition = 'none';
            Object.assign(e.style, pos(posXY(m, S.cnt, id, b)));
            if (jump) { void e.offsetWidth; e.style.transition = ''; }
            e.classList.toggle('can', on);
            e.classList.toggle('pick', pick === id);
            e.tabIndex = on ? 0 : -1;
            e.setAttribute('aria-disabled', on ? 'false' : 'true');
            const o = ownerOf(id, S.cnt);
            e.setAttribute('aria-label', CNAME[o] + ' ' + (id % S.cnt + 1) + ' (' + nameOf(o) + '): ' + whereTxt(m, id) + (on ? T(', can move', ', kan zetten') : ''));
          });
        }
        function drawMid(last, fresh) {
          if (!last) { mid.replaceChildren(); return; }
          const c = cardEl(last.c);
          if (fresh) c.classList.add('in');
          mid.replaceChildren(c, h('small', null, nameOf(last.s)));
        }
        function clearDest() { destLayer.forEach((d) => d.remove()); destLayer.length = 0; }

        function cover(seat) {
          const p = info.players[S.seats[seat]];
          handEl.className = 'kz-hand';
          handEl.replaceChildren(h('div', { class: 'kz-cover' },
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = seat; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
        }

        /* choosing a move */
        const legalNow = () => (canAct() ? api.legal() : []);
        function canAct() {
          const s = S;
          if (busy || !info || info.over || !info.myTurn || s.phase === 'over' || s.seats[s.act] < 0) return false;
          const v = viewSeat();
          return v === s.act;
        }
        function send(mv) {
          if (!canAct()) return;
          sel = null; clearDest();
          if (!api.move(mv)) draw();
        }
        /** The options for the chosen card, given the pieces of a seven chosen so far. */
        function selOptions() {
          if (!sel) return [];
          if (rank(sel.c) === '7') {
            const n = sel.p.length, want = JSON.stringify(sel.p);
            return sevens(S, S.act, sel.c, true).filter((o) => JSON.stringify(o.mv.p.slice(0, n)) === want && o.mv.p.length > n);
          }
          return optionsFor(S, S.act, sel.c);
        }
        function pickCard(c) {
          if (!canAct()) return;
          if (S.phase === 'swap') { send({ g: c }); ctx.tutorialStep('give'); return; }
          sel = sel && sel.c === c ? null : { c, k: null, p: [], m: S.m.slice() };
          ctx.tutorialStep('card');
          draw();
          const first = board.querySelector('.kz-m.can');
          if (sel && first) first.focus({ preventScroll: true });
        }
        function tapMarble(id) {
          if (!sel || !canAct()) return;
          const opts = selOptions(), r = rank(sel.c);
          if (r === '7') {
            if (!opts.some((o) => o.mv.p[sel.p.length][0] === id)) return;
            sel.k = sel.k === id ? null : id;
            draw();
            const d = destLayer[0];
            if (d) d.focus({ preventScroll: true });
            return;
          }
          if (r === 'J') {
            if (sel.k == null || sel.k === id) {
              if (!opts.some((o) => o.mv.k === id)) { if (sel.k === id) { sel.k = null; draw(); } return; }
              sel.k = sel.k === id ? null : id;
              draw();
              const t = board.querySelector('.kz-m.can');
              if (t) t.focus({ preventScroll: true });
              return;
            }
            const o = opts.find((x) => x.mv.k === sel.k && x.mv.w === id);
            if (o) { send(o.mv); ctx.tutorialStep('marble'); }
            return;
          }
          // any marble in the base stands for the one that comes out
          const inBase = S.m[id] === -1;
          const o = opts.find((x) => x.mv.k === id || (inBase && S.m[x.mv.k] === -1 && ownerOf(x.mv.k, S.cnt) === ownerOf(id, S.cnt)));
          if (o) { send(o.mv); ctx.tutorialStep('marble'); }
        }
        function pickSteps(n) {
          if (!sel || sel.k == null) return;
          sel.p = sel.p.concat([[sel.k, n]]);
          sel.k = null;
          const left = 7 - sel.p.reduce((a, x) => a + x[1], 0);
          const chk = sevenCheck(S, S.act, sel.c, sel.p);
          if (left === 0 && chk) { send(chk.mv); ctx.tutorialStep('marble'); return; }
          // the board shows the seven so far
          const m = S.m.slice();
          sel.p.forEach(([k, st]) => { const mv = fwd(m, S.cnt, occOf(m, S.cnt), k, st); if (mv) moveOn(m, S.cnt, k, mv, true); });
          sel.m = m;
          draw();
          const first = board.querySelector('.kz-m.can');
          if (first) first.focus({ preventScroll: true });
        }
        function cancel() { if (!sel) return false; sel = null; clearDest(); draw(); const c = handEl.querySelector('.kz-card.ok'); if (c) c.focus({ preventScroll: true }); return true; }
        ctx.input.on('secondary', () => cancel(), { keys: { x: 'secondary' } });

        /** Draw the current state (nothing moving). */
        function draw() {
          const s = S;
          drawHoles(); drawTop(); drawSeats(); clearDest();
          const over = s.phase === 'over';
          let seat = viewSeat();
          // on a shared device only the person to move sees their cards, after the device has been handed over
          const covered = shared() && !over && s.seats[s.act] >= 0 && viewer !== s.act;
          if (shared()) seat = !over && s.seats[s.act] >= 0 && viewer === s.act ? viewer : -1;
          if (seat == null) seat = -1;
          const ok = canAct();
          if (!ok) sel = null;
          const legal = ok ? legalNow() : [];
          // the board, with what may be tapped
          let can = null, pick = null, m = s.m;
          bar.replaceChildren();
          if (ok && sel) {
            const opts = selOptions(), r = rank(sel.c);
            can = new Set();
            if (r === '7') {
              m = sel.m;
              const n = sel.p.length;
              if (sel.k == null) opts.forEach((o) => can.add(o.mv.p[n][0]));
              else {
                pick = sel.k;
                can.add(sel.k);
                const steps = [...new Set(opts.filter((o) => o.mv.p[n][0] === sel.k).map((o) => o.mv.p[n][1]))].sort((a, b) => a - b);
                steps.forEach((st) => {
                  const mv = fwd(m, s.cnt, occOf(m, s.cnt), sel.k, st);
                  if (!mv) return;
                  const p = mv.to >= 64 ? finXY(ownerOf(sel.k, s.cnt), mv.to - 64, bottomSeat()) : holeXY(mv.to, bottomSeat());
                  const d = h('button', { type: 'button', class: 'kz-dest', style: pos(p), 'aria-label': st + T(' steps', ' stappen'), onclick: () => pickSteps(st) }, String(st));
                  board.append(d); destLayer.push(d);
                });
              }
              const used = sel.p.reduce((a, x) => a + x[1], 0);
              bar.append(h('span', { class: 'kz-steps', 'aria-label': used + T(' of 7 steps used', ' van 7 stappen gebruikt') }, Array.from({ length: 7 }, (_, i) => h('i', { class: i < used ? 'on' : '' }))));
            } else if (r === 'J') {
              if (sel.k == null) opts.forEach((o) => can.add(o.mv.k));
              else { pick = sel.k; can.add(sel.k); opts.filter((o) => o.mv.k === sel.k).forEach((o) => can.add(o.mv.w)); }
            } else {
              opts.forEach((o) => {
                can.add(o.mv.k);
                if (s.m[o.mv.k] === -1) idsOf(ownerOf(o.mv.k, s.cnt), s.cnt).forEach((id) => { if (s.m[id] === -1) can.add(id); });
              });
            }
            bar.append(h('button', { class: 'btn sm', onclick: cancel, 'aria-keyshortcuts': 'x' }, T('Other card', 'Andere kaart')));
          }
          drawMarbles(m, can, pick);
          drawMid(s.last, false);
          // the hand
          if (covered) cover(s.act);
          else if (seat < 0) { handEl.className = 'kz-hand'; handEl.replaceChildren(); }
          else {
            const playable = new Set(legal.map((x) => x.g || x.c));
            const order = (c) => RANKS.indexOf(rank(c)) * 4 + SUITS.indexOf(suit(c));
            const hand = s.hands[seat].slice().sort((a, b) => order(a) - order(b));
            handEl.className = 'kz-hand' + (ok ? ' mine' : '');
            handEl.setAttribute('aria-label', T('Your cards', 'Jouw kaarten'));
            handEl.replaceChildren(...hand.map((c) => {
              const b = cardEl(c, 'button');
              b.type = 'button';
              b.dataset.c = c;
              if (playable.has(c)) { b.classList.add('ok'); b.onclick = () => pickCard(c); } else b.disabled = true;
              if (sel && sel.c === c) b.classList.add('sel');
              return b;
            }));
            if (!hand.length && !over) handEl.replaceChildren(h('div', { class: 'kz-note' }, T('No cards left in this deal.', 'Geen kaarten meer deze ronde.')));
          }
          // what now?
          if (over) note.replaceChildren(h('b', null, teamNames(s.win) + T(' win!', ' winnen!')), ' ' + finished(s, 0) + ' – ' + finished(s, 1));
          else if (covered) note.textContent = T('Next: ', 'Volgende: ') + nameOf(s.act) + '.';
          else if (ok && s.phase === 'swap') note.replaceChildren(h('b', null, T('Give ' + nameOf(partnerOf(s.act)) + ' a card.', 'Geef ' + nameOf(partnerOf(s.act)) + ' een kaart.')));
          else if (ok && !sel) {
            const ctl = ctlOf(s.m, s.cnt, s.act);
            note.replaceChildren(h('b', null, T('Your turn: choose a card that lights up.', 'Jouw beurt: kies een kaart die oplicht.')), ctl !== s.act ? T(' You move your partner\'s marbles.', ' Je zet de pionnen van je maat.') : '');
          } else if (ok && sel) {
            const r = rank(sel.c);
            note.replaceChildren(h('b', null, r === '7' ? (sel.k == null ? T('Seven: tap a marble.', 'Zeven: tik een pion.') : T('Tap the hole it goes to.', 'Tik het vakje waar hij heen gaat.'))
              : r === 'J' ? (sel.k == null ? T('Jack: tap your marble.', 'Boer: tik je eigen pion.') : T('Tap the marble to swap with.', 'Tik de pion om mee te ruilen.'))
                : T('Tap a marble that lights up.', 'Tik een pion die oplicht.')));
          } else if (!busy) note.replaceChildren(h('b', null, nameOf(s.act)), s.phase === 'swap' ? T(' is choosing a card for their partner…', ' kiest een kaart voor zijn maat…') : T(' is playing…', ' is aan de beurt…'));
          if (!busy) { const fns = idleFns; idleFns = []; fns.forEach((f) => f()); }
        }

        function describe(e) {
          if (e.k === 'deal') return T('New deal: ' + e.n + ' cards each. Partners swap a card.', 'Nieuwe ronde: ' + e.n + ' kaarten elk. Maten ruilen een kaart.');
          if (e.k === 'give') return nameOf(e.s) + T(' gives a card to ', ' geeft een kaart aan ') + nameOf(partnerOf(e.s)) + '.';
          if (e.k === 'swap') return T('The cards are swapped. Let\'s play!', 'De kaarten zijn geruild. Spelen maar!');
          if (e.k === 'fold') return nameOf(e.s) + T(' can\'t play and discards their hand.', ' kan niet spelen en gooit zijn kaarten weg.');
          if (e.k === 'play') {
            const r = rank(e.mv.c), who = nameOf(e.s), c = cardShort(e.mv.c);
            let t = who + T(' plays ', ' speelt ') + c;
            if (r === 'J') t += T(' and swaps two marbles', ' en ruilt twee pionnen');
            else if (r === '7') t += T(' and splits seven steps', ' en verdeelt zeven stappen');
            if (e.h) t += T(e.h > 1 ? ', sending ' + e.h + ' marbles back' : ', sending a marble back', e.h > 1 ? ' en stuurt ' + e.h + ' pionnen terug' : ' en stuurt een pion terug');
            return t + (e.h ? '!' : '.');
          }
          return '';
        }

        /** Play the queued events back one by one, then draw the state. */
        function step() {
          const e = queue.shift();
          if (!e) { busy = false; draw(); return; }
          busy = true;
          const quick = App.reducedMotion() ? 0.6 : 1;
          const bot = S.seats[e.s] < 0 || (info.players[S.seats[e.s]] && info.players[S.seats[e.s]].ai);
          if (e.k === 'play') {

            drawSeats();
            seatEls.forEach((x) => x.classList.remove('turn'));
            drawMarbles(e.m, null, null);
            drawMid({ s: e.s, c: e.mv.c }, true);
            handEl.querySelectorAll('.kz-card').forEach((x) => { x.disabled = true; x.classList.remove('ok', 'sel'); if (x.dataset.c === e.mv.c && e.s === viewSeat()) x.remove(); });
            bar.replaceChildren(); clearDest();
            note.textContent = describe(e);
            if (e.h) { App.sfx.good(); ctx.vibrate && ctx.vibrate(15); } else App.sfx.tap();
            const pause = bot && !navigator.webdriver ? (0.6 + Math.random() * 0.8) * App.turnbased.pace.get() : 0;
            ctx.timeout(step, D() * quick * (1.4 + pause + (e.h ? 0.6 : 0)));
          } else if (e.k === 'fold' || e.k === 'deal' || e.k === 'swap') {
            note.textContent = describe(e);
            if (e.k === 'deal') { drawTop(); drawSeats(); }
            ctx.timeout(step, D() * quick * (e.k === 'fold' ? 1.6 : 1.2));
          } else if (e.k === 'give') {
            note.textContent = describe(e);
            ctx.timeout(step, D() * quick * 0.5);
          } else step();
        }

        /** A move came in: nothing in the hand can be tapped while it is shown; the card just played or given leaves
            the hand, and on a shared device the hand is put away until the next person takes the device. */
        function freeze(mover, last) {
          sel = null;
          bar.replaceChildren(); clearDest();
          if (shared()) { handEl.className = 'kz-hand'; handEl.replaceChildren(); return; }
          handEl.classList.remove('mine');
          handEl.querySelectorAll('.kz-card').forEach((x) => {
            x.disabled = true; x.classList.remove('ok', 'sel');
            if (last && mover === viewSeat() && (x.dataset.c === last.g || x.dataset.c === last.c)) x.remove();
          });
        }

        whenIdle = (fn) => { if (!busy && !queue.length) fn(); else idleFns.push(fn); };
        ctx.cleanup(() => { whenIdle = (fn) => fn(); });

        return {
          render(s, i) {
            const first = !info;
            S = s; info = i;
            if (i.over) final = { s, info: i };
            if (!first && prevS !== s && s.ev && s.ev.length && !i.replay) {
              freeze(prevS ? prevS.act : -1, i.last);
              queue.push(...s.ev);
              prevS = s;
              if (!busy) step();
              else drawTop();
              return;
            }
            prevS = s;
            if (!busy) draw();
          },
        };
      },
    },
  });

  /* Solo is you and a computer partner against two computers: the engine starts it as a round 'together on one
     device' with one person, the computer seats live in the rules (as in js/games/klaverjassen.js). finish() looks at
     the result from the person's team and waits until the last moves have been shown. */
  const mount0 = game.mount;
  function soloMatch(root, c, ctx) {
    const me = App.profile.active();
    c.players = [{ name: me.name, avatar: me.avatar, color: me.color, local: true }];
    let mounting = true;
    Object.defineProperty(c, 'mode', { get: () => (mounting ? 'local' : ctx.mode), configurable: true });
    try { return mount0.call(game, root, c); } finally { mounting = false; }
  }
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => {
      o = Object.assign({}, o);
      const f = final;
      if (f) {
        const s = f.s, inf = f.info;
        const locals = inf.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
        const meP = inf.localSeat != null ? inf.localSeat : locals.length === 1 ? locals[0] : null;
        const names = (t) => [t, t + 2].map((seat) => (s.seats[seat] >= 0 ? inf.players[s.seats[seat]].name : BOTS[seat][0])).join(' & ');
        o.text = T('Marbles home ', 'Pionnen binnen ') + finished(s, 0) + ' – ' + finished(s, 1) + ' (' + names(0) + T(' against ', ' tegen ') + names(1) + ')';
        if (meP != null && meP >= 0) {
          const seat = s.seats.indexOf(meP), mt = seat % 2, won = s.win === mt;
          o.win = won;
          o.title = won ? T('You won!', 'Gewonnen!') : T('You lost', 'Verloren');
          if (ctx.mode === 'solo' || ctx.mode === 'level') o.winner = won ? 0 : -1;
          const teamLost = [mt, mt + 2].reduce((a, x) => a + s.st.lost[x], 0);
          o.data = { won, vsBots: s.n === 1, bots: s.bot, hits: s.st.hit[seat], best7: s.st.b7[seat], help: s.st.help[seat], lost: s.st.lost[seat], teamLost, oppFin: finished(s, 1 - mt), deals: s.deals };
          if (won && s.n === 1 && !ctx.sandbox && ctx.mode !== 'level') App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
        } else {
          o.title = names(s.win) + T(' win!', ' winnen!');
          o.data = { won: false, deals: s.deals };
        }
      }
      whenIdle(() => ctx.finish(o));
    };
    if (ctx.mode === 'level' || (ctx.session && ctx.session.tutorial)) return soloMatch(root, c, ctx);
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // the engine's "against the computer" becomes: you and a computer partner against two computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      setup && setup.querySelectorAll('.set-row').forEach((row) => { const ch = row.querySelector('.choice'); if (ch && ch.optKey === 'ai') row.remove(); });
      if (first) {
        const { h, icon } = App;
        const btn = h('button', { class: 'tb-mode', onclick: () => { root.replaceChildren(); soloMatch(root, c, ctx); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-board)' } }, icon('users')),
          h('div', null, h('b', null, T('Against the computer', 'Tegen de computer')), h('small', null, T('You and a computer partner against two computers', 'Jij en een computermaat tegen twee computers'))), icon('arrowR', 'chev'));
        first.replaceWith(btn);
      }
    }
    return out;
  };
})(window.App);
