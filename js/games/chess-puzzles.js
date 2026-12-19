/* Chess Puzzles: short tactical checkmate puzzles (Mate in 1, Mate in 2, Mate in 3) powered by
   Playdeck's chess engine (App.chess from js/games/chess.js).
   Every puzzle has a verified unique winning key move on move 1. During play a fast live mate solver
   accepts any move that forces checkmate within the remaining move budget, while the defender plays
   the longest resisting reply. */
(function (App) {
  'use strict';
  const T = App.T;
  const CH = App.chess || {};

  /* ---------- puzzle bank: [fen, mainLineUci] ---------- */
  // 66 verified puzzles (24 Mate in 1, 22 Mate in 2, 20 Mate in 3).
  // First 15 of each tier form the 45 curated levels; the rest add variety to solo, daily and duels.
  const BANK = {
    1: [
      ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w', 'd1d8'],
      ['4r1k1/pp3ppp/8/8/8/8/PP3PPP/6K1 b', 'e8e1'],
      ['r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w', 'h5f7'],
      ['6k1/5ppp/8/8/4b3/5q2/5PPP/4R1K1 b', 'f3g2'],
      ['6rk/6pp/7N/8/8/8/6PP/6K1 w', 'h6f7'],
      ['rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/2N5/PPPP1PPP/R1BQKBNR b', 'h4f2'],
      ['r4rk1/ppp2p1p/6pQ/8/8/2B5/PPP2PPP/R4RK1 w', 'h6g7'],
      ['6k1/6pp/8/8/8/7n/6PP/6RK b', 'h3f2'],
      ['5r1k/4Npp1/8/8/8/3R4/5PPP/6K1 w', 'd3h3'],
      ['r4rk1/ppp2ppp/2b5/8/8/6Pq/PPP2P1P/R4RK1 b', 'h3g2'],
      ['7k/5P1p/5K2/8/8/8/8/8 w', 'f7f8q'],
      ['4R1NB/k7/6p1/5r2/5p1p/8/3P1pPP/1b5K b', 'f2f1q'],
      ['q4bn1/r3pkN1/8/3p3p/3QPr2/BPPP1BP1/2K2p1P/RN2R3 w', 'f3h5'],
      ['rnb1kb2/p3pr2/q1pp1n2/Pp4pp/2P4P/1P3pK1/3PN1PR/RNBQ1B2 b', 'f6e4'],
      ['q1r2B1b/1r6/bPp2ppn/4k2p/P1ppP2P/3P1PPB/1N6/R2K2N1 w', 'f3f4'],
      ['rnbqkbnr/ppppp2p/8/5pp1/4P3/2N5/PPPP1PPP/R1BQKBNR w', 'd1h5'],
      ['5rk1/5ppp/8/8/2b5/6P1/4qP1P/5RK1 b', 'e2f1'],
      ['3q2k1/5ppp/8/8/8/5B2/5PPP/3R2K1 w', 'd1d8'],
      ['1k3r2/1p4P1/8/3n4/r7/8/1PPPR1Np/2K5 b', 'a4a1'],
      ['1Q6/B4N1k/3P2pp/8/q7/2pK4/3P4/8 w', 'b8h8'],
      ['1r2k2b/7r/n2n4/1P2p3/pP2p1pN/P1KpB1Rp/b1R2P2/1Qq4B b', 'd6b5'],
      ['2b2q2/1r1rQ2p/2k1p3/P3R3/1n3bPP/1p1P4/1BB4N/1N1K2R1 w', 'e5c5'],
      ['r1b2b2/p2q2p1/1pppk1r1/3nPp1p/PPP1n2P/5K2/N2PP3/RQB2BNR b', 'g6g3'],
      ['1n5r/r2pn3/p3kppb/PpPbp1Pp/1PP1qQ2/B4P1P/R3P2R/1N2KBN1 w', 'f4f6'],
    ],
    2: [
      ['2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w', 'e2e8 c8e8 e1e8'],
      ['4r1k1/4rppp/8/8/8/8/5PPP/2R3K1 b', 'e7e1 c1e1 e8e1'],
      ['5r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w', 'c4g8 f8g8 h6f7'],
      ['6k1/5ppp/8/2q5/8/7n/6PP/5R1K b', 'c5g1 f1g1 h3f2'],
      ['5r1k/4Nppp/8/8/8/3R3Q/5PPP/6K1 w', 'h3h7 h8h7 d3h3'],
      ['6k1/5ppp/3r3q/8/8/8/4nPPP/5R1K b', 'h6h2 h1h2 d6h6'],
      ['3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w', 'e2e8 d8e8 e1e8'],
      ['4r1k1/4qppp/8/8/8/8/5PPP/3R2K1 b', 'e7e1 d1e1 e8e1'],
      ['4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w', 'b3b8 d7b8 d1d8'],
      ['6k1/5ppp/7q/8/8/5pP1/5P1P/5RK1 b', 'h6h3 f1e1 h3g2'],
      ['r2qkb1r/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R w', 'c4f7 e8e7 c3d5'],
      ['3Q4/8/2P1b1k1/8/8/2PPr3/p1PK4/6n1 b', 'e3e2 d2d1 a2a1q'],
      ['5rk1/5p1p/5Pp1/8/8/7Q/5PPP/6K1 w', 'h3h6 g6g5 h6g7'],
      ['1n4nk/2r1br2/1q2pp1p/1p1pP3/P1pP2PP/NpR1KPNB/1B6/4Qb1R b', 'b6d4 e3d4 e7c5'],
      ['kbK5/pp6/1P6/8/8/8/8/R7 w', 'a1a6 b7a6 b6b7'],
      ['k7/pp5P/1P1pP3/5N2/2q5/R7/7K/8 w', 'h7h8q c4c8 h8c8'],
      ['2k5/3R4/2pq1P2/8/8/3n4/3bP3/6K1 b', 'd6g3 g1h1 d3f2'],
      ['B1b1k3/6P1/6P1/4P3/1P1n2Q1/p1p5/8/K7 w', 'g4c8 e8e7 g7g8n'],
      ['5k2/p2p4/b2r4/Ppp1p2P/1n3p1P/2b5/3n1Rr1/BNNQKB2 b', 'd2f3 e1e2 f3g1'],
      ['1k6/pp4R1/8/8/1P1Bp3/4r3/K2R4/4b3 w', 'd4e5 b8c8 g7g8'],
      ['1n1q1bbr/3rk1p1/R1pp4/1PQ2pKn/2P4R/3P1P2/2N1P3/5BN1 b', 'e7e6 g5g6 d8f6'],
      ['8/4n2r/Q3bkp1/1pr2p1P/4PKp1/Rp2N3/q2b4/RN5B b', 'g6g5 f4g3 d2e1'],
    ],
    3: [
      ['5rk1/5ppp/2N5/8/8/3R3Q/5PPP/6K1 w', 'c6e7 g8h8 h3h7 h8h7 d3h3'],
      ['6k1/5ppp/3r3q/8/8/2n5/5PPP/5RK1 b', 'c3e2 g1h1 h6h2 h1h2 d6h6'],
      ['r4rk1/5Npp/8/8/8/1Q6/5PPP/6K1 w', 'f7h6 g8h8 b3g8 f8g8 h6f7'],
      ['6k1/5ppp/1q6/8/8/8/5nPP/R4RK1 b', 'f2h3 g1h1 b6g1 f1g1 h3f2'],
      ['rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w', 'd3d8 e8d8 d2g5 d8e8 d1d8'],
      ['k7/r7/1p6/8/6P1/1P4BP/7K/Q4q2 b', 'f1e2 h2h1 a7a1 g3e1 a1e1'],
      ['7k/6pp/8/1b6/p4r1P/K6P/2pRP2P/7B w', 'd2d8 b5e8 d8e8 f4f8 e8f8'],
      ['2N5/4Br2/4k3/8/5P2/4PPP1/1P2pKb1/1r6 b', 'e2e1q f2g2 e1f1 g2h2 b1b2'],
      ['4k3/b2pp3/3P4/8/6R1/8/1P4KQ/4q3 w', 'h2h5 e8f8 h5f5 f8e8 g4g8'],
      ['k7/3RP3/p7/1n6/8/q5rB/1PP4P/1K6 b', 'g3g1 h3f1 g1f1 d7d1 f1d1'],
      ['3r2k1/b2P1p1p/7P/3R4/4p3/5PBK/8/4n2R w', 'd5g5 g8h8 g3e5 f7f6 e5f6'],
      ['8/2p4k/5Q2/Pp6/3pp3/5rq1/6P1/7K b', 'f3f6 h1g1 g3e3 g1h1 f6h6'],
      ['8/r2kp1P1/Q1pppr2/8/1P2B3/8/4p1P1/2K5 w', 'a6c6 d7d8 g7g8q f6f8 g8f8'],
      ['5NkB/3PP3/8/3n3p/8/5p1b/2p1PbP1/5K2 b', 'f2e3 e2f3 c2c1q f1e2 d5f4'],
      ['5k2/R6r/4P1P1/6p1/N7/8/p7/1b1K3R w', 'h1h7 b1c2 d1d2 a2a1q a7a8'],
      ['7k/3p2pp/p5q1/8/8/b3N2P/8/3K3Q w', 'h1a8 g6e8 a8e8 a3f8 e8f8'],
      ['8/2B5/6k1/5pPr/P2p4/8/qpR3P1/5K2 b', 'b2b1q f1f2 b1c2 f2f3 c2f2'],
      ['b6k/2P4p/3Pn2R/7N/1P1pr3/7K/8/4N3 w', 'c7c8q e6d8 c8d8 e4e8 d8e8'],
      ['8/8/4pkP1/8/2q1r1p1/3p3P/2P1Q3/1K6 b', 'e4e2 b1a1 e2c2 a1b1 c4a2'],
      ['2B4k/P5p1/3P4/2P2p2/1r4P1/5Q2/4K3/1r6 w', 'f3h3 h8g8 c8e6 g8f8 h3h8'],
    ],
  };

  /* ---------- FEN helpers & live mate solver ---------- */
  function parseFen(fen) {
    const [pl, side] = fen.trim().split(/\s+/);
    const b = new Array(64).fill('.');
    pl.split('/').forEach((row, i) => {
      let f = 0;
      for (const c of row) {
        if (/\d/.test(c)) f += +c;
        else b[(7 - i) * 8 + f++] = c;
      }
    });
    return CH.load({ b: b.join(''), turn: side === 'b' ? 1 : 0, c: 0, ep: -1, hm: 0 });
  }
  function toFen(p) {
    const s = CH.boardStr(p);
    let o = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const c = s[r * 8 + f];
        if (c === '.') e++;
        else { if (e) o += e; e = 0; o += c; }
      }
      if (e) o += e;
      if (r) o += '/';
    }
    return o + ' ' + (p.side ? 'b' : 'w');
  }
  const parseUci = (u) => {
    if (!u || u.length < 4) return null;
    const f = (u.charCodeAt(0) - 97) + (+u[1] - 1) * 8;
    const t = (u.charCodeAt(2) - 97) + (+u[3] - 1) * 8;
    return u[4] ? { f, t, p: u[4] } : { f, t };
  };
  const sameMove = (a, b) => !!(a && b && a.f === b.f && a.t === b.t && (a.p || '') === (b.p || ''));

  /** Attacker to move: can they force checkmate within n moves? Checks tried first for speed. */
  function mateIn(p, n) {
    const ms = p.legal();
    if (n === 1) {
      for (let i = 0; i < ms.length; i++) {
        p.make(ms[i]);
        const ok = p.inCheck() && p.legal().length === 0;
        p.unmake();
        if (ok) return true;
      }
      return false;
    }
    const rest = [];
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      p.make(m);
      if (p.inCheck()) {
        const ok = defLoses(p, n);
        p.unmake();
        if (ok) return true;
      } else {
        p.unmake();
        rest.push(m);
      }
    }
    for (let i = 0; i < rest.length; i++) {
      p.make(rest[i]);
      const ok = defLoses(p, n);
      p.unmake();
      if (ok) return true;
    }
    return false;
  }
  /** Defender to move after attacker moved with n attacker-moves left (including the one just played). */
  function defLoses(p, n) {
    if (n === 1) return p.inCheck() && p.legal().length === 0;
    const rs = p.legal();
    if (!rs.length) return p.inCheck();
    for (let i = 0; i < rs.length; i++) {
      p.make(rs[i]);
      const ok = mateIn(p, n - 1);
      p.unmake();
      if (!ok) return false;
    }
    return true;
  }
  /** Best resisting reply for defender: maximizes remaining moves until checkmate. */
  function bestReply(p, rem, prefer) {
    const rs = p.legal();
    if (!rs.length) return null;
    let best = rs[0], bestLen = -1, bestPref = false;
    for (let i = 0; i < rs.length; i++) {
      const r = rs[i];
      p.make(r);
      let len = rem - 1;
      for (let j = 1; j < rem - 1; j++) { if (mateIn(p, j)) { len = j; break; } }
      p.unmake();
      const isPref = !!(prefer && sameMove(CH.toMove(r), prefer));
      if (len > bestLen || (len === bestLen && isPref && !bestPref)) {
        bestLen = len;
        best = r;
        bestPref = isPref;
      }
    }
    return { move: best, nextRem: bestLen };
  }
  /** Find a winning move for hints: prefers the main-line move if still valid. */
  function findHint(p, rem, prefer) {
    const ms = p.legal();
    if (prefer) {
      const m = ms.find((x) => sameMove(CH.toMove(x), prefer));
      if (m != null) {
        p.make(m);
        const ok = defLoses(p, rem);
        p.unmake();
        if (ok) return CH.toMove(m);
      }
    }
    const rest = [];
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      p.make(m);
      if (p.inCheck()) {
        const ok = defLoses(p, rem);
        p.unmake();
        if (ok) return CH.toMove(m);
      } else {
        p.unmake();
        rest.push(m);
      }
    }
    for (let i = 0; i < rest.length; i++) {
      const m = rest[i];
      p.make(m);
      const ok = defLoses(p, rem);
      p.unmake();
      if (ok) return CH.toMove(m);
    }
    return null;
  }

  /* ---------- Make: a puzzle of your own (js/core/creator.js) ----------
     data: { v: 1, fen: '<placement> w|b', line: ['d1d8', ...] }: the position (no castling, no en passant) and the solution
     as the maker played it: the side to move and the defender in turn, ending in checkmate (1, 3 or 5 half-moves:
     mate in 1, 2 or 3). The check: a legal position, a legal line that ends in mate, and its first move is the only
     one that forces mate within that many moves (a full search with a budget, so the editor never hangs). */
  const FEN_RE = /^[1-8pnbrqkPNBRQK]{1,8}(\/[1-8pnbrqkPNBRQK]{1,8}){7} [wb]$/;
  const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  const BLANK_FEN = '6k1/8/8/8/8/8/8/6K1 w';
  const SEARCH_BUDGET = 400000; // legal-move generations (about a second at most); the bank's mates in 3 need far fewer
  const toUci = (m) => CH.sqName(m.f) + CH.sqName(m.t) + (m.p || '');
  const sideName = (s) => (s ? T('Black', 'Zwart') : T('White', 'Wit'));
  /** The FEN placement as 64 chars (index 0 = a1), or null when it is not a proper placement. */
  function fenBoard(fen) {
    if (typeof fen !== 'string' || !FEN_RE.test(fen)) return null;
    const rows = fen.split(' ')[0].split('/'), b = new Array(64).fill('.');
    for (let i = 0; i < 8; i++) {
      let f = 0;
      for (const c of rows[i]) {
        if (/\d/.test(c)) f += +c;
        else { if (f > 7) return null; b[(7 - i) * 8 + f++] = c; }
      }
      if (f !== 8) return null;
    }
    return b;
  }
  function boardFen(b, side) {
    let o = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const c = b[r * 8 + f];
        if (c === '.') e++;
        else { if (e) o += e; e = 0; o += c; }
      }
      if (e) o += e;
      if (r) o += '/';
    }
    return o + ' ' + (side ? 'b' : 'w');
  }
  /** Rule errors of the position alone (in words for the maker). */
  function positionErrors(d) {
    const b = fenBoard(d && d.fen);
    if (!b) return [T('This puzzle is damaged.', 'Deze puzzel is beschadigd.')];
    const e = [], cnt = (c) => b.filter((x) => x === c).length;
    if (cnt('K') !== 1 || cnt('k') !== 1) e.push(T('Put exactly one white and one black king on the board.', 'Zet precies één witte en één zwarte koning op het bord.'));
    if (b.some((c, i) => (c === 'P' || c === 'p') && (i < 8 || i >= 56))) e.push(T('Pawns cannot stand on the first or last row.', 'Pionnen kunnen niet op de eerste of laatste rij staan.'));
    const white = b.filter((c) => c !== '.' && c === c.toUpperCase()).length, black = b.filter((c) => c !== '.' && c === c.toLowerCase()).length;
    if (white > 16 || black > 16 || cnt('P') > 8 || cnt('p') > 8) e.push(T('Each side has at most 16 pieces and 8 pawns.', 'Elke kant heeft hoogstens 16 stukken en 8 pionnen.'));
    if (e.length) return e;
    const side = d.fen.endsWith(' b') ? 1 : 0;
    const other = CH.load({ b: b.join(''), turn: side ^ 1, c: 0, ep: -1, hm: 0 });
    if (other.inCheck()) e.push(T(`${sideName(side ^ 1)} is in check while it is ${sideName(side).toLowerCase()}’s move: that cannot happen.`, `${sideName(side ^ 1)} staat schaak terwijl ${sideName(side).toLowerCase()} aan zet is: dat kan niet.`));
    else {
      const p = CH.load({ b: b.join(''), turn: side, c: 0, ep: -1, hm: 0 });
      if (!p.legal().length) e.push(T(`${sideName(side)} has no legal move: the game is already over.`, `${sideName(side)} heeft geen geldige zet: de partij is al voorbij.`));
    }
    return e;
  }
  /** Plays the recorded line; returns { pos, error } (pos after the last legal move). */
  function playLine(d) {
    const pos = parseFen(d.fen);
    for (let i = 0; i < d.line.length; i++) {
      const u = d.line[i];
      const mv = typeof u === 'string' && UCI_RE.test(u) ? parseUci(u) : null;
      const m = mv && pos.legal().find((x) => sameMove(CH.toMove(x), mv));
      if (m == null) return { pos, error: i };
      pos.make(m);
    }
    return { pos, error: -1 };
  }
  function validatePuzzle(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.line)) return [T('This puzzle is damaged.', 'Deze puzzel is beschadigd.')];
    const e = positionErrors(d);
    if (e.length) return e;
    if (!d.line.length) return [T('Record the solution: open Solution and play the moves on the board.', 'Neem de oplossing op: open Oplossing en speel de zetten op het bord.')];
    if (d.line.length > 5) return [T('Mate in 3 is the longest puzzle: use at most 5 moves.', 'Mat in 3 is de langste puzzel: gebruik hoogstens 5 zetten.')];
    const { pos, error } = playLine(d);
    if (error >= 0) return [T(`Move ${error + 1} of the solution is not possible here.`, `Zet ${error + 1} van de oplossing kan hier niet.`)];
    if (!(pos.inCheck() && !pos.legal().length)) return [d.line.length % 2 ? T('The solution must end in checkmate.', 'De oplossing moet eindigen in schaakmat.') : T('The solution must end with a mating move by the side to move.', 'De oplossing moet eindigen met een matzet van de kant die aan zet is.')];
    return [];
  }
  /** Mate search with a budget: throws 'budget' when it would take too long. */
  function budgetSearch(limit) {
    let left = limit;
    const legal = (p) => { if (--left < 0) throw new Error('budget'); return p.legal(); };
    function mi(p, n) {
      const ms = legal(p);
      if (n === 1) {
        for (let i = 0; i < ms.length; i++) { p.make(ms[i]); const ok = p.inCheck() && legal(p).length === 0; p.unmake(); if (ok) return true; }
        return false;
      }
      const rest = [];
      for (let i = 0; i < ms.length; i++) {
        p.make(ms[i]);
        if (p.inCheck()) { const ok = di(p, n); p.unmake(); if (ok) return true; }
        else { p.unmake(); rest.push(ms[i]); }
      }
      for (let i = 0; i < rest.length; i++) { p.make(rest[i]); const ok = di(p, n); p.unmake(); if (ok) return true; }
      return false;
    }
    function di(p, n) {
      if (n === 1) return p.inCheck() && legal(p).length === 0;
      const rs = legal(p);
      if (!rs.length) return p.inCheck();
      for (let i = 0; i < rs.length; i++) { p.make(rs[i]); const ok = mi(p, n - 1); p.unmake(); if (!ok) return false; }
      return true;
    }
    return di;
  }
  /** 'unique': count the first moves that force mate within n (0, 1 or 2) and check the maker's key is the one. */
  function solvePuzzle(d) {
    const p = parseFen(d.fen), n = (d.line.length + 1) >> 1, key = parseUci(d.line[0]);
    const di = budgetSearch(SEARCH_BUDGET);
    const ms = p.legal().map((m) => ({ m, mv: CH.toMove(m) }));
    ms.sort((a, b) => (sameMove(b.mv, key) ? 1 : 0) - (sameMove(a.mv, key) ? 1 : 0));
    let keyWins = false, other = null;
    try {
      for (const { m, mv } of ms) {
        p.make(m);
        const ok = di(p, n);
        p.unmake();
        if (!ok) continue;
        if (sameMove(mv, key)) keyWins = true;
        else { other = mv; break; }
      }
    } catch (e) {
      if (e && e.message === 'budget') return { count: -1 };
      throw e;
    }
    const goal = n === 1 ? T('mate in 1', 'mat in 1') : T(`mate in ${n}`, `mat in ${n}`);
    if (keyWins && !other) return { count: 1 };
    if (keyWins) return { count: 2, at: [other.f, other.t], msg: T(`More than one first move works: ${CH.sqName(other.f)}–${CH.sqName(other.t)} also forces ${goal}. Change the position so only your move wins.`, `Meer dan één eerste zet werkt: ${CH.sqName(other.f)}–${CH.sqName(other.t)} dwingt ook ${goal} af. Pas de stelling aan zodat alleen jouw zet wint.`) };
    if (other) return { count: 2, at: [other.f, other.t], msg: T(`Your first move does not force ${goal} (the defence has a better reply), but ${CH.sqName(other.f)}–${CH.sqName(other.t)} does.`, `Jouw eerste zet dwingt geen ${goal} af (de verdediging heeft een beter antwoord), maar ${CH.sqName(other.f)}–${CH.sqName(other.t)} wel.`) };
    return { count: 2, at: [key.f, key.t], msg: T(`Your first move does not force ${goal}: the defence has a better reply than the one you played. Try another defence in Solution.`, `Jouw eerste zet dwingt geen ${goal} af: de verdediging heeft een beter antwoord dan wat jij speelde. Probeer een andere verdediging bij Oplossing.`) };
  }
  function thumbPuzzle(d) {
    const b = fenBoard(d && d.fen) || new Array(64).fill('.');
    let s = '<rect x="0" y="0" width="48" height="48" rx="4" fill="#FBF6EA"/>';
    for (let i = 0; i < 64; i++) {
      const f = i & 7, r = i >> 3, x = f * 6, y = (7 - r) * 6;
      if ((f + r) % 2 === 0) s += `<rect x="${x}" y="${y}" width="6" height="6" fill="#D9A86C"/>`;
      const c = b[i];
      if (c !== '.') {
        const w = c === c.toUpperCase(), k = c.toLowerCase() === 'k';
        s += `<circle cx="${x + 3}" cy="${y + 3}" r="${k ? 2.6 : 2}" fill="${w ? '#FFFFFF' : '#231F2A'}" stroke="#231F2A" stroke-width="${w ? 0.9 : 0.4}"/>`;
      }
    }
    return s + '<rect x="0.6" y="0.6" width="46.8" height="46.8" rx="4" fill="none" stroke="#231F2A" stroke-width="1.2"/>';
  }

  function puzzleEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.line)) d.line = [];
    let board = fenBoard(d.fen) || fenBoard(BLANK_FEN);
    let side = typeof d.fen === 'string' && d.fen.endsWith(' b') ? 1 : 0;
    let tab = d.line.length ? 'line' : 'setup', tool = 'Q', sel = -1, marks = [], drag = null, pendingPromo = null;
    const flip = () => side === 1;
    const sqAt = (k) => { const r = k >> 3, c = k & 7; return flip() ? r * 8 + (7 - c) : (7 - r) * 8 + c; };
    const pc = (c, cls) => {
      const s = ed.svg(CH.pieceSVG(c), 'ch-pc ' + (CH.isWhite(c) ? 'w' : 'b') + (cls ? ' ' + cls : ''), '0 0 40 40');
      s.setAttribute('stroke-width', '0'); s.setAttribute('aria-hidden', 'true');
      return s;
    };
    const pieceName = (c) => (CH.isWhite(c) ? T('white ', 'witte ') : T('black ', 'zwarte ')) + CH.NAMES[c.toLowerCase()];

    const grid = h('div', { class: 'ch-grid board mk-cp-grid', role: 'group', 'aria-label': T('Chessboard', 'Schaakbord') });
    const cells = [];
    for (let k = 0; k < 64; k++) {
      const c = h('button', { class: 'ch-sq', type: 'button' });
      ed.on(c, 'pointerdown', (e) => { if (tab !== 'setup') return; e.preventDefault(); const sq = sqAt(k); drag = { kind: 'move', from: sq, piece: board[sq] === '.' ? null : board[sq], x: e.clientX, y: e.clientY, moved: false }; });
      ed.on(c, 'click', (e) => { if (tab === 'line') lineTap(sqAt(k)); else if (e.detail === 0) setupTap(sqAt(k)); });
      cells.push(grid.appendChild(c));
    }
    const promo = h('div', { class: 'ch-promo', onclick: (e) => { if (e.target === promo) closePromo(); } });
    const frame = h('div', { class: 'ch-frame mk-cp-frame' }, grid, promo);
    const ghost = h('div', { class: 'mk-cp-ghost', hidden: true });
    document.body.appendChild(ghost);
    ed.cleanup(() => ghost.remove());
    const tools = h('div', { class: 'mk-cp-tools' });

    /* drag pieces from the palette or around the board; drop them off the board to remove them */
    const cellAt = (x, y) => { const el = document.elementFromPoint(x, y), cell = el && el.closest && el.closest('.mk-cp-grid .ch-sq'); const k = cells.indexOf(cell); return k >= 0 ? sqAt(k) : -1; };
    ed.on(window, 'pointermove', (e) => {
      if (!drag || !drag.piece) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      if (ghost.hidden) { ghost.replaceChildren(pc(drag.piece)); ghost.hidden = false; }
      ghost.style.transform = `translate(${e.clientX - 24}px, ${e.clientY - 24}px)`;
    });
    ed.on(window, 'pointerup', (e) => {
      const g = drag; drag = null; ghost.hidden = true;
      if (!g || tab !== 'setup') return;
      const to = cellAt(e.clientX, e.clientY);
      if (g.kind === 'new') { if (g.moved && to >= 0) put(to, g.piece); return; }
      if (!g.moved) { if (to === g.from) setupTap(g.from); return; }
      if (to === g.from) return;
      const piece = board[g.from];
      if (piece === '.') return;
      board[g.from] = '.';
      if (to >= 0 && !put(to, piece, true)) board[g.from] = piece;
      commit();
    });
    ed.on(window, 'pointercancel', () => { drag = null; ghost.hidden = true; });

    /** Put a piece on a square (one king per colour: a second one moves it). */
    function put(sq, c, quiet) {
      if ((c === 'P' || c === 'p') && (sq < 8 || sq >= 56)) { App.toast(T('Pawns cannot stand on the first or last row', 'Pionnen kunnen niet op de eerste of laatste rij staan')); return false; }
      if (c === 'K' || c === 'k') board = board.map((x) => (x === c ? '.' : x));
      board[sq] = c;
      if (!quiet) commit();
      return true;
    }
    function setupTap(sq) {
      if (tool === 'x' || board[sq] === tool) board[sq] = '.';
      else if (!put(sq, tool, true)) return;
      App.sfx.tap();
      commit();
    }
    /** The position changed: store it, and the recorded solution no longer fits. */
    function commit() {
      const fen = boardFen(board, side);
      if (fen !== d.fen) {
        d.fen = fen;
        if (d.line.length) { d.line = []; ed.data.line = d.line; App.toast(T('The solution was cleared: record it again', 'De oplossing is gewist: neem hem opnieuw op')); }
        marks = [];
        ed.change();
      }
      render();
    }

    /* ---------- the solution: play it on the board ---------- */
    let pos = null;
    const rebuild = () => { pos = null; if (!positionErrors(d).length) { const r = playLine(d); pos = r.pos; if (r.error >= 0) { d.line = d.line.slice(0, r.error); ed.data.line = d.line; } } };
    const isMate = () => pos && pos.inCheck() && !pos.legal().length;
    const canPlay = () => pos && !isMate() && d.line.length < 5 && !pendingPromo;
    const movesFrom = (sq) => (canPlay() ? pos.legal().map(CH.toMove).filter((m) => m.f === sq) : []);
    function lineTap(sq) {
      if (!canPlay()) return;
      if (sel >= 0) {
        const ms = movesFrom(sel).filter((m) => m.t === sq);
        if (ms.length > 1) return openPromo(ms);
        if (ms.length) { sel = -1; return play(ms[0]); }
      }
      const c = CH.boardStr(pos)[sq];
      sel = c !== '.' && CH.isWhite(c) === (pos.side === 0) && movesFrom(sq).length && sel !== sq ? sq : -1;
      render();
    }
    function play(m) {
      d.line.push(toUci(m));
      App.sfx.tap();
      rebuild();
      if (isMate()) App.sfx.good();
      ed.change();
      render();
    }
    function openPromo(ms) {
      pendingPromo = ms;
      const white = pos.side === 0;
      const box = h('div', null, ...['q', 'r', 'b', 'n'].map((k) => h('button', { type: 'button', 'aria-label': T('Promote to ', 'Promoveer tot ') + CH.NAMES[k], onclick: () => { const m = ms.find((x) => x.p === k); closePromo(); sel = -1; play(m); } }, pc(white ? k.toUpperCase() : k))));
      promo.replaceChildren(box);
      promo.classList.add('on');
    }
    function closePromo() { pendingPromo = null; promo.classList.remove('on'); promo.replaceChildren(); render(); }

    /* ---------- drawing ---------- */
    function render() {
      const show = tab === 'line' && pos ? CH.boardStr(pos) : board.join('');
      const targets = tab === 'line' && sel >= 0 ? movesFrom(sel) : [];
      const tset = new Set(targets.map((m) => m.t));
      const last = tab === 'line' && d.line.length ? parseUci(d.line[d.line.length - 1]) : null;
      const chk = tab === 'line' && pos && pos.inCheck() ? pos.k[pos.side] : -1;
      cells.forEach((cell, k) => {
        const sq = sqAt(k), c = show[sq], r = sq >> 3, f = sq & 7;
        cell.className = 'ch-sq' + ((r + f) % 2 === 0 ? ' dk' : '') + (tab === 'setup' || tset.has(sq) || (tab === 'line' && c !== '.' && pos && CH.isWhite(c) === (pos.side === 0)) ? ' can' : '')
          + (last && (sq === last.f || sq === last.t) ? ' last' : '') + (sq === sel ? ' sel' : '') + (sq === chk ? (isMate() ? ' mate' : ' chk') : '')
          + (tset.has(sq) ? ' tg' + (c !== '.' ? ' x' : '') : '') + (marks.includes(sq) ? ' mk-cp-mark' : '');
        const kids = [];
        if (c !== '.') kids.push(pc(c));
        if (k % 8 === 0) kids.push(h('span', { class: 'ch-co r' }, String(r + 1)));
        if (k >= 56) kids.push(h('span', { class: 'ch-co f' }, 'abcdefgh'[f]));
        cell.replaceChildren(...kids);
        cell.setAttribute('aria-label', CH.sqName(sq) + (c === '.' ? '' : ', ' + pieceName(c)));
      });
      renderTools();
    }
    const PAL_W = ['K', 'Q', 'R', 'B', 'N', 'P'], PAL_B = ['k', 'q', 'r', 'b', 'n', 'p'];
    function palBtn(c) {
      const b = h('button', { type: 'button', class: 'mk-cp-pal' + (c === 'x' ? ' x' : '') + (tool === c ? ' on' : ''), 'aria-pressed': String(tool === c), 'aria-label': c === 'x' ? T('Eraser', 'Gum') : pieceName(c), title: c === 'x' ? T('Eraser', 'Gum') : pieceName(c) },
        c === 'x' ? [App.icon('erase'), h('span', null, T('Eraser', 'Gum'))] : pc(c));
      ed.on(b, 'pointerdown', (e) => { e.preventDefault(); tool = c; if (c !== 'x') drag = { kind: 'new', piece: c, x: e.clientX, y: e.clientY, moved: false }; renderTools(); });
      ed.on(b, 'click', (e) => { if (e.detail === 0) { tool = c; renderTools(); } });
      return b;
    }
    function moveText(u, i) {
      const m = parseUci(u), start = parseFen(d.fen);
      // replay to find the piece that moved (the line is short)
      for (let j = 0; j < i; j++) { const mv = parseUci(d.line[j]); const x = start.legal().find((y) => sameMove(CH.toMove(y), mv)); if (x == null) break; start.make(x); }
      const c = CH.boardStr(start)[m.f];
      return (c === '.' ? '' : c.toUpperCase() === 'P' ? '' : c.toUpperCase()) + CH.sqName(m.f) + '–' + CH.sqName(m.t) + (m.p ? '=' + m.p.toUpperCase() : '');
    }
    function renderTools() {
      tools.replaceChildren();
      if (tab === 'setup') {
        const errs = positionErrors(d);
        tools.append(
          ed.panel(T('Pieces', 'Stukken'),
            ed.hint(T('Drag pieces onto the board, or pick one and tap squares. Tap a piece again or drag it off the board to remove it.', 'Sleep stukken op het bord, of kies er een en tik op vakjes. Tik nog eens op een stuk of sleep het van het bord om het weg te halen.')),
            h('div', { class: 'mk-cp-palette' }, PAL_W.map(palBtn), PAL_B.map(palBtn), palBtn('x'))),
          ed.panel(T('Position', 'Stelling'),
            ed.seg([['w', T('White to move', 'Wit aan zet')], ['b', T('Black to move', 'Zwart aan zet')]], side ? 'b' : 'w', (v) => { side = v === 'b' ? 1 : 0; commit(); }),
            errs.length ? h('p', { class: 'mk-hint mk-cp-warn' }, errs.join(' ')) : null,
            ed.tools(
              ed.btn(T('Clear board', 'Bord leeg'), () => { board = fenBoard(BLANK_FEN); commit(); }, 'ghost', 'erase'))));
        return;
      }
      const errs = positionErrors(d);
      if (errs.length) { tools.append(ed.panel(T('Solution', 'Oplossing'), h('p', { class: 'mk-hint mk-cp-warn' }, T('First fix the position: ', 'Maak eerst de stelling in orde: ') + errs.join(' ')))); return; }
      const atk = parseFen(d.fen).side, n = (d.line.length + 1) >> 1;
      const status = isMate() ? T(`Checkmate! Your puzzle is mate in ${n}.`, `Schaakmat! Jouw puzzel is mat in ${n}.`)
        : d.line.length >= 5 ? T('Mate in 3 is the longest puzzle: undo and find a quicker mate.', 'Mat in 3 is de langste puzzel: neem terug en zoek een sneller mat.')
          : !d.line.length ? T(`Play ${sideName(atk).toLowerCase()}’s winning first move.`, `Speel de winnende eerste zet van ${sideName(atk).toLowerCase()}.`)
            : d.line.length % 2 ? T(`Now play ${sideName(atk ^ 1).toLowerCase()}’s best defence.`, `Speel nu de beste verdediging van ${sideName(atk ^ 1).toLowerCase()}.`)
              : T(`Play ${sideName(atk).toLowerCase()}’s next move.`, `Speel de volgende zet van ${sideName(atk).toLowerCase()}.`);
      tools.append(ed.panel(T('Solution', 'Oplossing'),
        h('p', { class: 'mk-cp-status' + (isMate() ? ' good' : '') }, status),
        ed.hint(T('Play the solution on the board: the winning moves and the toughest defence, until checkmate (at most mate in 3). Players must find your first move; the check proves it is the only one that works.', 'Speel de oplossing op het bord: de winnende zetten en de taaiste verdediging, tot schaakmat (hoogstens mat in 3). Spelers moeten jouw eerste zet vinden; de controle bewijst dat alleen die werkt.')),
        d.line.length ? h('ol', { class: 'mk-cp-moves' }, d.line.map((u, i) => h('li', { class: i % 2 ? 'def' : '' }, moveText(u, i)))) : null,
        ed.tools(
          ed.btn(T('Undo', 'Terug'), () => { if (!d.line.length) return; d.line.pop(); sel = -1; rebuild(); ed.change(); render(); }, '', 'undo'),
          ed.btn(T('Clear moves', 'Zetten wissen'), () => { d.line.length = 0; sel = -1; rebuild(); ed.change(); render(); }, 'ghost', 'erase'))));
    }

    const tabs = ed.seg([['setup', T('Position', 'Stelling')], ['line', T('Solution', 'Oplossing')]], tab, (v) => { tab = v; sel = -1; if (pendingPromo) closePromo(); rebuild(); render(); });
    ed.onCheck((res) => { marks = res.solve && res.solve.at ? res.solve.at : []; render(); });
    root.append(h('div', { class: 'mk-cp' }, h('div', { class: 'mk-cp-board' }, frame), h('div', { class: 'mk-cp-side' }, tabs, tools)));
    rebuild();
    render();
  }

  const CREATE = {
    check: 'unique',
    blank: () => ({ v: 1, fen: BLANK_FEN, line: [] }),
    editor: puzzleEditor,
    validate: validatePuzzle,
    solve: solvePuzzle,
    summary: (d) => {
      const n = ((Array.isArray(d.line) ? d.line.length : 0) + 1) >> 1, s = typeof d.fen === 'string' && d.fen.endsWith(' b') ? 1 : 0;
      return (n ? TIER_LABEL[Math.min(3, n)] + ' · ' : '') + T(sideName(s) + ' to move', sideName(s) + ' aan zet');
    },
    thumb: thumbPuzzle,
    css: `
    .mk-cp { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .mk-cp-board { width: min(100%, 460px); }
    .mk-cp-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 460px; }
    .mk-cp-side > .seg { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
    @container mk-stage (min-width: 740px) {
      .mk-cp { display: grid; grid-template-columns: minmax(0, 460px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
      .mk-cp-board { width: 100%; }
    }
    .mk-cp-grid { touch-action: none; user-select: none; -webkit-user-select: none; }
    .mk-cp-grid .ch-sq.mk-cp-mark::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--bad) 45%, transparent); }
    .mk-cp-grid .ch-sq.mate::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle, var(--good) 0 38%, color-mix(in srgb, var(--good) 45%, transparent) 72%, transparent 76%); }
    .mk-cp-tools { display: flex; flex-direction: column; gap: 14px; }
    .mk-cp-palette { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; touch-action: none; }
    .mk-cp-pal { aspect-ratio: 1; min-height: 36px; border-radius: 10px; border: 2px solid var(--line); background: var(--p-paper); color: var(--ill-ink); display: grid; place-items: center; padding: 2px; cursor: grab; }
    .mk-cp-pal svg { width: 100%; height: 100%; pointer-events: none; }
    .mk-cp-pal.x { grid-column: 1 / -1; aspect-ratio: auto; height: 36px; display: flex; justify-content: center; gap: 6px; background: var(--surface-2); color: var(--ink); font: 750 13px var(--round); cursor: pointer; }
    .mk-cp-pal.x svg { width: 18px; height: 18px; }
    .mk-cp-pal.on { border-color: var(--edge); background: var(--hi); color: var(--ill-ink); box-shadow: var(--toy-sm); }
    .mk-cp-ghost { position: fixed; left: 0; top: 0; width: 48px; height: 48px; pointer-events: none; z-index: 90; filter: drop-shadow(0 4px 6px rgba(0, 0, 0, .3)); }
    .mk-cp-ghost svg { width: 100%; height: 100%; }
    .mk-cp-status { margin: 0; font: 850 15px var(--round); color: var(--ink); }
    .mk-cp-warn { color: var(--bad); }
    .mk-cp-status.good { color: var(--good); }
    .mk-cp-moves { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; counter-reset: mv; }
    .mk-cp-moves li { padding: 4px 10px; border-radius: 99px; background: var(--surface-2); font-weight: 650; font-variant-numeric: tabular-nums; }
    .mk-cp-moves li.def { background: transparent; border: 1.5px solid var(--line-2); font-weight: 500; }
    `,
  };

  /* ---------- illustrated tile (48x48, board orange #EE8E33) ---------- */
  const ART = (function () {
    const K = '#231F2A';
    const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
    const piece = CH.artPiece
      ? `<g transform="translate(2.5 5.5) scale(.92)">${CH.artPiece('Q', '#FBF6EA', K)}</g>`
      : `<circle cx="21" cy="24" r="10" fill="#FBF6EA" ${O}/>`;
    const star = 'M36.5 6.8l2 4.2 4.6.6-3.4 3.2.8 4.6-4-2.2-4 2.2.8-4.6-3.4-3.2 4.6-.6z';
    return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>`
      + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
      + '<ellipse cx="23.5" cy="41.5" rx="15.5" ry="2.6" fill="rgba(35,31,42,.24)"/>'
      + `<g transform="rotate(-7 21 26)"><rect x="7" y="11" width="26" height="26" rx="4" fill="#FBF6EA" ${O}/>`
      + '<path d="M20 12h12v12H20zM8 24h12v12H8z" fill="#D9A86C"/>'
      + `<rect x="7" y="11" width="26" height="26" rx="4" fill="none" ${O}/></g>`
      + piece
      + `<path d="${star}" fill="#F2C641" ${O}/>`
      + '<path d="M36.5 9.2l.8 1.6" stroke="rgba(255,255,255,.7)" stroke-width="1.3" stroke-linecap="round"/>';
  })();

  /* ---------- levels: 45 handcrafted levels across 3 worlds ---------- */
  const LEVEL_COUNT = 45;
  const TIER_LABEL = {
    1: T('Mate in 1', 'Mat in 1'),
    2: T('Mate in 2', 'Mat in 2'),
    3: T('Mate in 3', 'Mat in 3'),
  };
  const MODE_OPTS = [
    ['mix', T('Mixed', 'Gemengd')],
    ['m1', T('Mate in 1', 'Mat in 1')],
    ['m2', T('Mate in 2', 'Mat in 2')],
    ['m3', T('Mate in 3', 'Mat in 3')],
  ];

  const css = (CH.css || '') + `
  .cp-wrap { width: min(100%, 460px); display: flex; flex-direction: column; gap: 10px; align-items: stretch; }
  .cp-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 13px; border-radius: 12px;
    background: var(--surface); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 var(--ill-shadow); min-height: 44px; box-sizing: border-box; }
  .cp-who { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 620; color: var(--ink); line-height: 1.25; min-width: 0; }
  .cp-pip { width: 18px; height: 18px; border-radius: 50%; flex: none; border: 2px solid var(--ill-ink); box-shadow: inset 0 -2px 0 rgba(35, 31, 42, .18); }
  .cp-pip.w { background: var(--p-paper); }
  .cp-pip.b { background: var(--p-navy); }
  .cp-msg { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cp-msg.bad { color: var(--bad); }
  .cp-msg.good { color: var(--good); }
  .cp-dots { display: flex; align-items: center; gap: 5px; flex: none; }
  .cp-dot { width: 10px; height: 10px; border-radius: 50%; border: 1.8px solid var(--ill-ink); background: var(--surface-2); transition: transform .2s var(--ease), background .2s; }
  .cp-dot.cur { background: var(--accent); transform: scale(1.22); }
  .cp-dot.ok { background: var(--good); }
  .cp-dot.warn { background: var(--p-yellow); }
  .cp-frame.shake { animation: cp-shake .36s ease; }
  .ch-sq.bad::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--bad) 58%, transparent); animation: cp-flash .45s ease; }
  .ch-sq.hint-f::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 70%, transparent); box-shadow: inset 0 0 0 3px var(--ill-ink); animation: cp-pulse 1.1s ease-in-out infinite; }
  .ch-sq.hint-t::after { content: ""; position: absolute; inset: 7%; border-radius: 50%; border: 3px solid var(--ill-ink); background: color-mix(in srgb, var(--p-yellow) 65%, transparent); z-index: 2; pointer-events: none; animation: cp-pulse 1.1s ease-in-out infinite; }
  .ch-sq.mate::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle, var(--good) 0 38%, color-mix(in srgb, var(--good) 45%, transparent) 72%, transparent 76%); }
  .cp-mate-tag { position: absolute; right: 2px; top: 2px; width: 17px; height: 17px; border-radius: 50%; background: var(--good); color: #fff; border: 1.5px solid var(--ill-ink);
    font-size: 11px; font-weight: 800; display: grid; place-items: center; z-index: 4; pointer-events: none; animation: ch-land .28s var(--ease); }
  .cp-keys { font-size: 12px; color: var(--muted); text-align: center; }
  @media (pointer: coarse) { .cp-keys { display: none; } }
  @keyframes cp-shake { 0%, 100% { transform: translateX(0); } 22% { transform: translateX(-5px); } 50% { transform: translateX(5px); } 78% { transform: translateX(-3px); } }
  @keyframes cp-flash { 0% { opacity: 1; } 100% { opacity: .35; } }
  @keyframes cp-pulse { 0%, 100% { opacity: .95; } 50% { opacity: .48; } }
  @media (prefers-reduced-motion: reduce) { .cp-frame.shake, .ch-sq.bad::before, .ch-sq.hint-f::before, .ch-sq.hint-t::after, .cp-mate-tag { animation: none !important; } }
  `;

  /* The values players may change (App.tune, docs/game-contract.md). The reply speed is a feel setting: the defence plays
     the same move, only sooner or later. The rest only changes in the Sandbox. */
  const NO_LIMIT = 11; // tries at the top of the slider: as many as you like, as in the real game
  const TUNE = [
    { key: 'count', name: T('Puzzles per set', 'Puzzels per reeks'), min: 1, max: 10, step: 1, def: 5, restart: true },
    { key: 'tries', name: T('Tries per puzzle', 'Pogingen per puzzel'), desc: T('Out of tries: the puzzle shows the answer and counts for 0 points.', 'Pogingen op: de puzzel toont het antwoord en telt voor 0 punten.'), min: 1, max: NO_LIMIT, step: 1, def: NO_LIMIT, fmt: (v) => (v >= NO_LIMIT ? '∞' : String(v)) },
    { key: 'hints', name: T('Hints per puzzle', 'Hints per puzzel'), desc: T('1 shows the piece to move, 2 also the square.', '1 toont het stuk dat moet zetten, 2 ook het veld.'), min: 0, max: 2, step: 1, def: 2 },
    { key: 'mistakePts', name: T('Points off per mistake', 'Punten eraf per fout'), min: 0, max: 100, step: 5, def: 25 },
    { key: 'hintPts', name: T('Points off per hint', 'Punten eraf per hint'), min: 0, max: 100, step: 5, def: 35 },
    { key: 'reply', name: T('Reply speed', 'Snelheid van het antwoord'), desc: T('How long the defence waits before it answers your move.', 'Hoe lang de verdediging wacht voordat hij je zet beantwoordt.'), min: 100, max: 1500, step: 20, def: 380, feel: true, fmt: (v) => v / 1000 + ' s' },
  ];

  App.register({
    id: 'chess-puzzles',
    needs: ['chess'], // uses App.chess: the loader loads chess.js first
    name: T('Chess Puzzles', 'Schaakpuzzels'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-08',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('A guided first round.', 'Een begeleid eerste potje.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the puzzles per set, tries, hints and the points off. Under the gear: how fast the defence answers.', 'Zandbak: speel met het aantal puzzels, pogingen, hints en de strafpunten. Onder het tandwiel: hoe snel de verdediging antwoordt.') }],
    tutorial: {
      options: { level: 'm1' },
      seed: 2026,
      steps: [
        { target: '.cp-head', text: T('Every puzzle has a forced checkmate. This line shows whose move it is and in how many moves you must mate.', 'Elke puzzel heeft een geforceerd schaakmat. Deze regel toont wie aan zet is en in hoeveel zetten je mat moet zetten.') },
        { target: '.ch-grid', waitFor: 'select', text: T('Your pieces are always at the bottom. Tap one of them to see where it can go.', 'Jouw stukken staan altijd onderaan. Tik er een aan om te zien waar hij heen kan.') },
        { target: '.cp-hint', waitFor: 'hint', text: T('Not sure where to start? Tap Hint: it lights up the piece to move. A second hint shows the square too.', 'Weet je niet waar je moet beginnen? Tik op Hint: die licht het stuk op dat moet. Een tweede hint toont ook het veld.') },
        { target: '.ch-grid', waitFor: 'mate', text: T('Now give checkmate: tap the piece, then its target square. A wrong move shakes the board and costs points.', 'Zet nu mat: tik het stuk aan en daarna het doelveld. Een foute zet laat het bord schudden en kost punten.') },
        { target: '.cp-dots', text: T('A set has five puzzles. Each is worth 100 points, minus a little for every mistake or hint. Good luck!', 'Een reeks heeft vijf puzzels. Elke puzzel is 100 punten waard, min een beetje voor elke fout of hint. Succes!') },
      ],
    },
    tune: TUNE,
    desc: T('Find the winning checkmate in 1, 2 or 3 moves.', 'Vind het winnende schaakmat in 1, 2 of 3 zetten.'),
    tags: 'chess puzzles tactics mate checkmate schaak schaakpuzzels mat schaakmat tactiek',
    badge: T('New', 'Nieuw'),
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<path d="M7 20h10M8.5 20l1-9h5l1 9M7.5 11V7h2.5v2h2V7h2v2h2.5v2z"/><path d="M18 3l.8 1.8 1.9.3-1.4 1.3.3 1.9-1.6-.9-1.6.9.3-1.9-1.4-1.3 1.9-.3z" fill="currentColor" stroke="none"/>',
    art: ART,
    bestLabel: (rec) => {
      const v = rec.get('stat:solved', 0);
      return v ? T(v + ' solved', v + ' opgelost') : null;
    },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a piece, then a square', 'Tik op een stuk, dan op een vak'), do: T('Pick a piece, then a square', 'Kies een stuk, dan een vak') },
      { keys: 'H', pad: 'RB', touch: T('Tap Hint', 'Tik op Hint'), do: T('Hint', 'Hint') },
      { keys: 'Esc', touch: T('Tap the piece again', 'Tik nog eens op het stuk'), do: T('Drop the piece', 'Stuk loslaten') },
    ],
    help: T(
      '<p>Find the forced <b>checkmate</b> within the given number of moves (1, 2 or 3). The board automatically flips so your pieces are always at the bottom.</p>'
      + '<ul><li>Tap a piece to see its legal moves, then tap a target square. You can also use the arrow keys, Enter or Space, and <b>H</b> for a hint.</li>'
      + '<li>Any move that forces checkmate within the remaining moves counts: the defender automatically plays the toughest reply.</li>'
      + '<li>Need help? The first <b>Hint</b> highlights the piece to move; a second hint reveals the target square too.</li></ul>'
      + '<p>In <b>Solo, Daily &amp; Duel</b> you solve a 5-puzzle set (up to 500 points: 100 per puzzle, −25 per wrong try, −35 per hint). In <b>Levels</b> you tackle 45 puzzles across Mate in 1, Mate in 2 and Mate in 3.</p>',
      '<p>Vind het geforceerde <b>schaakmat</b> binnen het opgegeven aantal zetten (1, 2 of 3). Het bord draait automatisch zodat jouw stukken altijd onderaan staan.</p>'
      + '<ul><li>Tik een stuk aan om de mogelijke zetten te zien en tik op het doelveld. Met de pijltjes, Enter of Spatie en <b>H</b> voor een hint gaat het ook.</li>'
      + '<li>Elke zet die binnen de resterende zetten mat afdwingt telt: de verdediger speelt automatisch het sterkste antwoord.</li>'
      + '<li>Hulp nodig? De eerste <b>Hint</b> licht het juiste stuk op; een tweede hint toont ook het doelveld.</li></ul>'
      + '<p>In <b>Solo, Dagelijks &amp; Duel</b> los je een reeks van 5 puzzels op (tot 500 punten: 100 per puzzel, −25 per fout, −35 per hint). In <b>Levels</b> speel je 45 puzzels in Mat in 1, Mat in 2 en Mat in 3.</p>',
    ),
    css,
    levels: {
      count: LEVEL_COUNT,
      endless: false, // hand-made puzzles: no endless ones
      get(k) {
        const tier = k <= 15 ? 1 : k <= 30 ? 2 : 3;
        return {
          options: { level: 'm' + tier, puzzle: k },
          goal: TIER_LABEL[tier],
          stars: [100, 200, 300],
          starsText: T('Stars: 3★ flawless · 2★ 1 mistake or hint · 1★ solved', 'Sterren: 3★ foutloos · 2★ 1 fout of hint · 1★ opgelost'),
        };
      },
      worlds: [
        [T('Mate in 1', 'Mat in 1'), 1],
        [T('Mate in 2', 'Mat in 2'), 16],
        [T('Mate in 3', 'Mat in 3'), 31],
      ],
    },
    achievements: [
      { id: 'first', name: T('First Checkmate', 'Eerste schaakmat'), desc: T('Solve your first chess puzzle.', 'Los je eerste schaakpuzzel op.'), icon: 'star', test: (e) => !!(e.win && e.data && e.data.solved >= 1) },
      { id: 'flawless', name: T('Sharp Eye', 'Scherp oog'), desc: T('Finish a 5-puzzle set with a perfect 500 points.', 'Voltooi een reeks van 5 puzzels met 500 punten.'), icon: 'starFill', test: (e) => !!(e.win && e.data && e.data.count === 5 && e.score >= 500) },
      { id: 'm3', name: T('Tactician', 'Tacticus'), desc: T('Solve a Mate in 3 puzzle without using a hint.', 'Los een Mat in 3 puzzel op zonder hint.'), icon: 'bolt', test: (e) => !!(e.win && e.data && e.data.m3Clean) },
      { id: 'promo', name: T('Promotion Mate', 'Promotiemat'), desc: T('Checkmate with a pawn promotion.', 'Zet mat met een pionpromotie.'), icon: 'crown', test: (e) => !!(e.win && e.data && e.data.promoMate) },
      { id: 'p25', name: T('Puzzle Master', 'Puzzelmeester'), desc: T('Solve 25 chess puzzles in total.', 'Los in totaal 25 schaakpuzzels op.'), icon: 'trophy', test: () => App.records('chess-puzzles').get('stat:solved', 0) >= 25 },
    ],

    create: CREATE,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      // Make: a puzzle someone made themselves (checked again here: it may come from a link)
      const custom = ctx.custom ? (validatePuzzle(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) {
        root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This puzzle is damaged.', 'Deze puzzel is beschadigd.') }));
        return;
      }
      const entryOf = (it) => (it.idx < 0 && custom ? [custom.fen, custom.line.join(' ')] : BANK[it.tier] && BANK[it.tier][it.idx]);
      const opt = ctx.option('level', 'mix');
      const levelNo = isLevel ? (ctx.option('puzzle', ctx.session.level || 1) | 0) : 0;
      const N = ctx.tune('count'); // puzzles per set (5 outside the Sandbox)

      /** Build the puzzle list for this session deterministically from ctx.rng. */
      function buildSet() {
        if (custom) return [{ tier: (custom.line.length + 1) >> 1, idx: -1 }];
        if (isLevel) {
          const k = Math.max(1, Math.min(LEVEL_COUNT, levelNo));
          const tier = k <= 15 ? 1 : k <= 30 ? 2 : 3;
          const idx = k - (tier - 1) * 15 - 1;
          return [{ tier, idx }];
        }
        const pickN = (tier, count) => {
          const indices = BANK[tier].map((_, i) => i);
          ctx.shuffle(indices);
          return indices.slice(0, count).map((idx) => ({ tier, idx }));
        };
        if (opt === 'm1') return pickN(1, N);
        if (opt === 'm2') return pickN(2, N);
        if (opt === 'm3') return pickN(3, N);
        // 'mix' (also the locked default for Daily & Duel): 2 M1 + 2 M2 + 1 M3, in the same proportion for other counts
        // (every pickN shuffles its whole tier, so the draws from ctx.rng don't depend on N)
        const a = Math.round(N * 0.4), b = Math.round(N * 0.4);
        return pickN(1, a).concat(pickN(2, b), pickN(3, N - a - b));
      }

      /* ---------- session state (with save/resume) ---------- */
      const saved = ctx.load();
      let canResume = !!(!custom && saved && saved.v === 1 && saved.opt === opt && saved.levelNo === levelNo
        && Array.isArray(saved.set) && saved.set.length > 0 && (isLevel || saved.set.length === N) && saved.idx >= 0 && saved.idx < saved.set.length
        && typeof saved.fen === 'string');
      if (canResume) {
        const it = saved.set[saved.idx];
        const entry = it && entryOf(it);
        if (!entry || parseFen(saved.fen).side !== parseFen(entry[0]).side) canResume = false;
      }

      const set = canResume ? saved.set : buildSet();
      let idx = canResume ? saved.idx : 0;
      let score = canResume ? saved.score | 0 : 0;
      let totalMistakes = canResume ? saved.totalMistakes | 0 : 0;
      let totalHints = canResume ? saved.totalHints | 0 : 0;
      let puzzleMistakes = canResume ? saved.puzzleMistakes | 0 : 0;
      let puzzleHints = canResume ? saved.puzzleHints | 0 : 0;
      const dotState = canResume && Array.isArray(saved.dotState) ? saved.dotState.slice() : set.map(() => 0); // 0 todo, 1 clean, 2 with err/hint
      let m3Clean = canResume ? !!saved.m3Clean : false;
      let promoMate = canResume ? !!saved.promoMate : false;
      let failed = canResume ? saved.failed | 0 : 0; // puzzles that ran out of tries (Sandbox)

      let pos = null;
      let attacker = 0; // 0 white, 1 black
      let flip = false;
      let rem = 1; // remaining attacker moves to mate
      let ply = 0; // half-moves played in current puzzle
      let mainLine = [];
      let lastMove = null;
      let sel = -1;
      let cursor = -1;
      let pendingPromo = null;
      let busy = false;
      let done = false;
      let solvedNow = false;
      let badSq = -1;
      let hintLvl = 0;
      let hintMove = null;
      let flashMsg = null; // { text, cls }

      const pc = (c, cls) => {
        const s = ctx.svg(CH.pieceSVG(c), 'ch-pc ' + (CH.isWhite(c) ? 'w' : 'b') + (cls ? ' ' + cls : ''), '0 0 40 40');
        s.setAttribute('stroke-width', '0');
        s.setAttribute('aria-hidden', 'true');
        return s;
      };

      /* ---------- DOM ---------- */
      const bar = ctx.bar(isLevel
        ? [
            { key: 'n', label: T('Level', 'Level'), value: String(levelNo), hl: true },
            { key: 'g', label: T('Goal', 'Doel'), value: '' },
            { key: 's', label: T('Mistakes', 'Fouten'), value: '0' },
          ]
        : [
            { key: 'n', label: T('Puzzle', 'Puzzel'), value: '1/' + set.length, hl: true },
            { key: 'g', label: T('Goal', 'Doel'), value: '' },
            { key: 's', label: T('Score', 'Score'), value: '0' },
          ]);

      const pip = h('span', { class: 'cp-pip w', 'aria-hidden': 'true' });
      const msgEl = h('span', { class: 'cp-msg', 'aria-live': 'polite' });
      const dotsEl = isLevel ? null : h('div', { class: 'cp-dots', 'aria-hidden': 'true' });
      const head = h('div', { class: 'cp-head' }, h('div', { class: 'cp-who' }, pip, msgEl), dotsEl);

      const grid = h('div', { class: 'ch-grid board', role: 'group', 'aria-label': T('Chessboard', 'Schaakbord') });
      const cells = [];
      for (let d = 0; d < 64; d++) {
        const c = h('button', { class: 'ch-sq', type: 'button', tabindex: d === 0 ? '0' : '-1', onclick: () => tap(d) });
        cells.push(grid.appendChild(c));
      }
      const promo = h('div', { class: 'ch-promo', onclick: (e) => { if (e.target === promo) closePromo(); } });
      const frame = h('div', { class: 'ch-frame cp-frame' }, grid, promo);

      const levelSeg = isLevel || custom ? null : ctx.optionSeg('level', MODE_OPTS, 'mix');
      const hintBtn = ctx.btn(T('Hint', 'Hint'), () => useHint(), 'cp-hint', 'bulb');
      const newBtn = isLevel || custom || ctx.locked ? null : ctx.btn(T('New set', 'Nieuwe reeks'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const keysTip = h('div', { class: 'cp-keys' }, T('Arrows move · Enter selects · H for hint', 'Pijltjes verplaatsen · Enter kiest · H voor hint'));

      root.append(
        bar,
        // like every game: the actions under the board (the puzzle mix lives behind the gear)
        h('div', { class: 'cp-wrap' }, head, frame, h('div', { class: 'g-row' }, levelSeg, hintBtn, newBtn), keysTip),
      );

      /* ---------- coordinates & helpers ---------- */
      const sqAt = (d) => {
        const r = d >> 3, c = d & 7;
        return flip ? r * 8 + (7 - c) : (7 - r) * 8 + c;
      };
      const dispOf = (sq) => {
        for (let d = 0; d < 64; d++) if (sqAt(d) === sq) return d;
        return 0;
      };
      const legalMoves = () => (pos && !busy && !done && !solvedNow && pos.side === attacker ? pos.legal().map(CH.toMove) : []);
      const movesFrom = (sq) => legalMoves().filter((m) => m.f === sq);

      function saveState() {
        if (done) return;
        ctx.save({
          v: 1, opt, levelNo, set, idx, score, totalMistakes, totalHints,
          puzzleMistakes, puzzleHints, dotState, m3Clean, promoMate, failed,
          fen: toFen(pos), rem, ply, lastMove,
        });
      }

      function loadPuzzle(i, resumeData) {
        idx = i;
        const item = set[idx];
        const [startFen, lineStr] = entryOf(item);
        mainLine = lineStr.split(' ').map(parseUci);
        const startPos = parseFen(startFen);
        attacker = startPos.side;
        flip = attacker === 1;
        if (resumeData) {
          pos = parseFen(resumeData.fen);
          rem = resumeData.rem | 0;
          ply = resumeData.ply | 0;
          lastMove = resumeData.lastMove || null;
        } else {
          pos = startPos;
          rem = item.tier;
          ply = 0;
          lastMove = null;
          puzzleMistakes = 0;
          puzzleHints = 0;
        }
        sel = -1;
        badSq = -1;
        hintLvl = 0;
        hintMove = null;
        flashMsg = null;
        solvedNow = false;
        busy = false;
        closePromo();
        cursor = dispOf(flip ? 52 : 12);
        cells.forEach((c) => { c._k = null; });
        draw(true);
      }

      /* ---------- rendering ---------- */
      function draw(noAnim) {
        const bStr = CH.boardStr(pos);
        const inChk = pos.inCheck();
        const chkKing = inChk ? pos.k[pos.side] : -1;
        const targets = sel >= 0 ? movesFrom(sel) : [];
        const tset = new Set(targets.map((m) => m.t));
        const canMove = !busy && !done && !solvedNow && pos.side === attacker;
        const animSq = !noAnim && lastMove ? lastMove.t : -1;

        cells.forEach((cell, d) => {
          const sq = sqAt(d), c = bStr[sq], r = sq >> 3, f = sq & 7;
          cell.className = 'ch-sq' + ((r + f) % 2 === 0 ? ' dk' : '');
          if (lastMove && (sq === lastMove.f || sq === lastMove.t)) cell.classList.add('last');
          if (sq === sel) cell.classList.add('sel');
          if (solvedNow && sq === chkKing) cell.classList.add('mate');
          else if (inChk && sq === chkKing) cell.classList.add('chk');
          if (sq === badSq) cell.classList.add('bad');
          if (hintMove && hintLvl >= 1 && sq === hintMove.f) cell.classList.add('hint-f');
          if (hintMove && hintLvl >= 2 && sq === hintMove.t) cell.classList.add('hint-t');
          if (tset.has(sq)) {
            cell.classList.add('tg');
            if (c !== '.') cell.classList.add('x');
          }
          const mine = c !== '.' && CH.isWhite(c) === (attacker === 0);
          if (canMove && (tset.has(sq) || mine)) cell.classList.add('can');

          const isMatedKing = solvedNow && sq === chkKing;
          const k = c + (flip ? 1 : 0) + (isMatedKing ? 'M' : '');
          const moved = sq === animSq;
          if (cell._k !== k || moved) {
            const kids = [];
            if (c !== '.') kids.push(pc(c, moved ? 'mv' : ''));
            if (d % 8 === 0) kids.push(h('span', { class: 'ch-co r' }, String(r + 1)));
            if (d >= 56) kids.push(h('span', { class: 'ch-co f' }, 'abcdefgh'[f]));
            if (isMatedKing) kids.push(h('span', { class: 'cp-mate-tag', 'aria-hidden': 'true' }, '#'));
            cell.replaceChildren(...kids);
            cell._k = k;
          }
          cell.setAttribute(
            'aria-label',
            CH.sqName(sq)
              + (c === '.' ? '' : ', ' + (CH.isWhite(c) ? T('white ', 'witte ') : T('black ', 'zwarte ')) + CH.NAMES[c.toLowerCase()])
              + (sq === sel ? T(', selected', ', gekozen') : '')
              + (tset.has(sq) ? T(', can move here', ', kan hierheen') : ''),
          );
          cell.setAttribute('tabindex', d === Math.max(cursor, 0) ? '0' : '-1');
        });

        // Header & status
        const item = set[idx];
        bar.set('n', isLevel ? String(levelNo) : (idx + 1) + '/' + set.length);
        bar.set('g', TIER_LABEL[item.tier]);
        bar.set('s', isLevel ? String(puzzleMistakes) : String(score));

        pip.className = 'cp-pip ' + (attacker === 0 ? 'w' : 'b');
        const colName = attacker === 0 ? T('White', 'Wit') : T('Black', 'Zwart');
        if (flashMsg) {
          msgEl.className = 'cp-msg ' + (flashMsg.cls || '');
          msgEl.textContent = flashMsg.text;
        } else if (solvedNow) {
          msgEl.className = 'cp-msg good';
          msgEl.textContent = T('Checkmate!', 'Schaakmat!');
        } else if (busy) {
          msgEl.className = 'cp-msg good';
          msgEl.textContent = T('Good move!', 'Goede zet!');
        } else if (ply === 0) {
          msgEl.className = 'cp-msg';
          msgEl.textContent = colName + T(' to move: ', ' aan zet: ') + TIER_LABEL[item.tier];
        } else {
          msgEl.className = 'cp-msg';
          msgEl.textContent = rem === 1
            ? T('1 move left to checkmate', 'Nog 1 zet tot schaakmat')
            : T(rem + ' moves left to checkmate', 'Nog ' + rem + ' zetten tot schaakmat');
        }

        if (dotsEl) {
          dotsEl.replaceChildren(...set.map((_, i) => {
            const st = dotState[i];
            const cls = st === 1 ? ' ok' : st === 2 ? ' warn' : i === idx ? ' cur' : '';
            return h('span', { class: 'cp-dot' + cls });
          }));
        }
        hintBtn.disabled = busy || done || solvedNow || !ctx.tune('hints');
      }

      /* ---------- promotion picker ---------- */
      function openPromo(ms) {
        pendingPromo = ms;
        const white = attacker === 0;
        const box = h('div', null, ...['q', 'r', 'b', 'n'].map((k) => {
          const m = ms.find((x) => x.p === k);
          return h('button', {
            type: 'button',
            'aria-label': T('Promote to ', 'Promoveer tot ') + CH.NAMES[k],
            onclick: () => { closePromo(); sel = -1; tryMove(m); },
          }, pc(white ? k.toUpperCase() : k));
        }));
        promo.replaceChildren(box);
        promo.classList.add('on');
        box.firstChild.focus();
      }
      function closePromo() {
        if (!pendingPromo) return;
        pendingPromo = null;
        promo.classList.remove('on');
        promo.replaceChildren();
        if (cursor >= 0 && cells[cursor]) cells[cursor].focus();
      }
      ctx.on(promo, 'keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); closePromo(); }
      });

      /* ---------- move handling ---------- */
      function tap(d) {
        if (busy || done || solvedNow || pos.side !== attacker) return;
        const sq = sqAt(d);
        cursor = d;
        if (sel >= 0) {
          const ms = movesFrom(sel).filter((m) => m.t === sq);
          if (ms.length) {
            if (ms.length > 1) return openPromo(ms);
            sel = -1;
            tryMove(ms[0]);
            return;
          }
        }
        const c = CH.boardStr(pos)[sq];
        sel = c !== '.' && CH.isWhite(c) === (attacker === 0) && movesFrom(sq).length && sel !== sq ? sq : -1;
        draw(true);
        if (sel >= 0) ctx.tutorialStep('select');
      }

      function tryMove(m) {
        const im = CH.encode(pos, m);
        pos.make(im);
        const ok = defLoses(pos, rem);
        if (!ok) {
          pos.unmake();
          puzzleMistakes++;
          totalMistakes++;
          badSq = m.t;
          flashMsg = { text: T('Not the mate, try again', 'Geen mat, probeer opnieuw'), cls: 'bad' };
          ctx.sfx.bad();
          ctx.vibrate(25);
          frame.classList.remove('shake');
          void frame.offsetWidth;
          frame.classList.add('shake');
          draw(true);
          saveState();
          const tries = ctx.tune('tries');
          if (tries < NO_LIMIT && puzzleMistakes >= tries) failPuzzle();
          ctx.timeout(() => {
            if (badSq === m.t) badSq = -1;
            if (flashMsg && flashMsg.cls === 'bad') flashMsg = null;
            frame.classList.remove('shake');
            draw(true);
          }, 850);
          return;
        }

        // Valid winning move!
        ply++;
        lastMove = m;
        badSq = -1;
        hintLvl = 0;
        hintMove = null;
        flashMsg = null;

        const isMate = pos.legal().length === 0 && pos.inCheck();
        if (isMate) {
          onSolved(!!m.p);
          return;
        }

        // Defender plays best resisting reply after a short beat
        busy = true;
        ctx.sfx.good();
        ctx.vibrate(10);
        draw(false);

        const prefer = mainLine[ply] || null;
        const replyInfo = bestReply(pos, rem, prefer);
        ctx.timeout(() => {
          if (done || !replyInfo) return;
          pos.make(replyInfo.move);
          ply++;
          rem = replyInfo.nextRem;
          lastMove = CH.toMove(replyInfo.move);
          busy = false;
          ctx.sfx.tap();
          draw(false);
          saveState();
        }, ctx.tune('reply'));
      }

      /** Out of tries (Sandbox): show the winning move, then on to the next puzzle with 0 points. */
      function failPuzzle() {
        busy = true;
        failed++;
        dotState[idx] = 2;
        hintMove = findHint(pos, rem, mainLine[ply] || null);
        hintLvl = hintMove ? 2 : 0;
        sel = -1;
        const ans = hintMove ? ': ' + CH.sqName(hintMove.f) + ' → ' + CH.sqName(hintMove.t) : '';
        flashMsg = { text: T('Out of tries', 'Pogingen op') + ans, cls: 'bad out' }; // not 'bad': the mistake's timeout leaves it be
        draw(true);
        ctx.timeout(() => { if (!done) advance(1); }, 1800);
      }

      function onSolved(withPromo) {
        solvedNow = true;
        ctx.tutorialStep('mate');
        busy = true;
        const item = set[idx];
        const clean = puzzleMistakes === 0 && puzzleHints === 0;
        if (item.tier === 3 && puzzleHints === 0) m3Clean = true;
        if (withPromo) promoMate = true;

        const pts = isLevel
          ? (clean ? 300 : puzzleMistakes + puzzleHints === 1 ? 200 : 100)
          : Math.max(20, 100 - puzzleMistakes * ctx.tune('mistakePts') - puzzleHints * ctx.tune('hintPts'));
        score += pts;
        dotState[idx] = clean ? 1 : 2;
        ctx.setStat('solved', ctx.stat('solved', 0) + 1);

        ctx.sfx.good();
        ctx.tone(659, 0.14, 'triangle', 0.06);
        ctx.timeout(() => ctx.tone(880, 0.22, 'triangle', 0.07), 110);
        ctx.vibrate(20);
        draw(false);
        advance(1050);
      }

      /** To the next puzzle after `wait` ms, or the end of the set. */
      function advance(wait) {
        const item = set[idx];
        if (idx + 1 < set.length) {
          const next = set[idx + 1];
          ctx.save({
            v: 1, opt, levelNo, set, idx: idx + 1, score, totalMistakes, totalHints,
            puzzleMistakes: 0, puzzleHints: 0, dotState, m3Clean, promoMate, failed,
            fen: entryOf(next)[0], rem: next.tier, ply: 0, lastMove: null,
          });
          ctx.timeout(() => {
            if (!done) loadPuzzle(idx + 1, null);
          }, wait);
          return;
        }

        // Round / level complete!
        done = true;
        ctx.clearSave();
        const maxScore = isLevel ? 300 : set.length * 100;
        ctx.timeout(() => {
          ctx.finish({
            win: failed < set.length,
            score,
            hints: totalHints,
            data: { count: set.length, solved: set.length - failed, mistakes: totalMistakes, hints: totalHints, m3Clean, promoMate },
            title: failed >= set.length ? T('Out of tries', 'Pogingen op') : isLevel || custom ? T('Checkmate!', 'Schaakmat!') : T('Set Complete!', 'Reeks voltooid!'),
            text: totalMistakes === 0 && totalHints === 0
              ? T('Flawless tactics: not a single mistake!', 'Foutloze tactiek: geen enkele misser!')
              : T('Scored ' + score + ' of ' + maxScore + ' points.', score + ' van de ' + maxScore + ' punten behaald.'),
            stats: isLevel
              ? [
                  [T('Task', 'Opdracht'), TIER_LABEL[item.tier]],
                  [T('Mistakes', 'Fouten'), totalMistakes],
                  [T('Hints', 'Hints'), totalHints],
                ]
              : [
                  [T('Score', 'Score'), score + '/' + maxScore],
                  [T('Mistakes', 'Fouten'), totalMistakes],
                  [T('Hints', 'Hints'), totalHints],
                ],
          });
        }, 900);
      }

      /* ---------- hint ---------- */
      function useHint() {
        const cap = ctx.tune('hints'); // how far a hint goes: 2 (piece, then square) in the real game
        if (busy || done || solvedNow || pos.side !== attacker || !cap) return;
        const prefer = mainLine[ply] || null;
        if (!hintMove) hintMove = findHint(pos, rem, prefer);
        if (!hintMove) return;

        if (hintLvl < cap) {
          hintLvl++;
          puzzleHints++;
          totalHints++;
        }
        sel = hintLvl >= 2 ? hintMove.f : -1;
        const promoTxt = hintLvl === 2 && hintMove.p
          ? T(' (promote to ' + CH.NAMES[hintMove.p] + ')', ' (promoveer tot ' + CH.NAMES[hintMove.p] + ')')
          : '';
        flashMsg = {
          text: hintLvl === 1
            ? T('Hint: move the highlighted piece', 'Hint: speel het gemarkeerde stuk')
            : T('Hint: ' + CH.sqName(hintMove.f) + ' → ' + CH.sqName(hintMove.t) + promoTxt, 'Hint: ' + CH.sqName(hintMove.f) + ' → ' + CH.sqName(hintMove.t) + promoTxt),
          cls: '',
        };
        ctx.sfx.tap();
        draw(true);
        saveState();
        ctx.tutorialStep('hint');
      }

      /* ---------- keyboard ---------- */
      ctx.on(grid, 'keydown', (e) => {
        const k = e.key;
        if (k === 'Escape') { if (sel < 0) return; e.preventDefault(); sel = -1; draw(true); return; }
        const dd = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[k];
        if (dd == null) return;
        e.preventDefault();
        let d = Math.max(cursor, 0);
        const r = d >> 3, c = d & 7;
        if ((dd === -8 && r === 0) || (dd === 8 && r === 7) || (dd === -1 && c === 0) || (dd === 1 && c === 7)) return;
        d += dd;
        cursor = d;
        cells.forEach((x, i) => x.setAttribute('tabindex', i === d ? '0' : '-1'));
        cells[d].focus();
      });
      ctx.keys((e) => {
        if (done || pendingPromo) return;
        if (e.key === 'h' || e.key === 'H') {
          if (e.target && e.target.closest && e.target.closest('input, select, textarea')) return;
          e.preventDefault();
          useHint();
        } else if (e.key === 'Escape' && sel >= 0) {
          e.preventDefault();
          sel = -1;
          draw(true);
        }
      });

      /* ---------- start ---------- */
      loadPuzzle(idx, canResume ? saved : null);
    },
  });
})(window.App);
