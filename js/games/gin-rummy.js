/* Gin Rummy: the classic two-player rummy with ten cards each. Draw from the stock or take the top discard, discard
   one card, and form sets (three or four of a rank) and runs (three or more in a row of one suit; the ace is low).
   Knock when your unmatched cards (deadwood) count 10 or less; with no deadwood at all it is gin. The opponent lays off
   cards on the knocker's melds; whoever has less deadwood scores the difference, with bonuses for gin and an undercut.
   The first to the target (100) wins the match, with a game bonus and a bonus per hand won.

   Cards are strings: rank + suit ('7h', '10k', 'Vs'). Suits (Dutch initials, as in the other card games): h hearts,
   r diamonds, s spades, k clubs. Ranks from low to high: A, 2-10, B (jack), V (queen), H (king).
   Moves: { take: 1 } / { pass: 1 } (the first upcard), { draw: 's' | 'd' } (stock or discard pile),
   { d: '7h' } (discard), { d: '7h', k: 1 } (discard and knock), { next: 1 } (seen the result of a hand).
   Anything random after setup (dealing the next hand) goes through state.seed, so apply stays pure and Nearby,
   Online and At your pace see the same game. Both players confirm the result of a hand before the next deal. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['k', 'r', 's', 'h']; // black and red alternate in the hand
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H'];
  const RANK_NAME = { A: T('ace', 'aas'), B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);

  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const ri = (c) => RANKS.indexOf(rank(c));
  const val = (c) => Math.min(10, ri(c) + 1);
  const showRank = (r) => RANK_SHOW[r] || r;
  const cardName = (c) => T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c)));
  const cardShort = (c) => SUIT_SYM[suit(c)] + showRank(rank(c));
  const byRun = (a, b) => ri(a) - ri(b) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b));

  /* ---------- tune ---------- */
  const TUNE = [
    { key: 'knock', name: T('Knock at', 'Kloppen vanaf'), desc: T('The most deadwood you may knock with. 0: only gin ends a hand.', 'Met hoeveel losse punten je hoogstens mag kloppen. 0: alleen gin beëindigt een hand.'), min: 0, max: 10, step: 1, def: 10, restart: true },
    { key: 'gin', name: T('Gin bonus', 'Ginbonus'), desc: T('Extra points for going gin.', 'Extra punten voor gin.'), min: 10, max: 50, step: 5, def: 25, restart: true },
    { key: 'under', name: T('Undercut bonus', 'Onderklopbonus'), desc: T('Extra points when the other player has as little deadwood as the knocker, or less.', 'Extra punten als de ander evenveel of minder losse punten heeft dan wie klopte.'), min: 0, max: 50, step: 5, def: 25, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays carelessly.', 'Hoe vaak de computer slordig speelt.'), min: 0, max: 3, step: 0.25, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const GAME_BONUS = 100, BOX_BONUS = 25;

  /* ---------- deterministic generator in the state (mulberry32) ---------- */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, chance: (p) => next() < p, get seed() { return s; } };
  }

  /* ---------- melds ---------- */
  const isSet = (m) => m.every((c) => rank(c) === rank(m[0]));
  /** The best way to meld a hand: the arrangement with the least deadwood. { melds: [[cards]], dead: [cards], dw }.
      Every set of 3 or 4 and every run of 3 or more is a candidate; a search over the cards still free (memoised on a
      bitmask) finds the minimum. Fast for 11 cards. */
  function arrange(cards) {
    const n = cards.length, melds = [];
    const groups = {};
    cards.forEach((c, i) => { (groups[rank(c)] = groups[rank(c)] || []).push(i); });
    for (const g of Object.values(groups)) {
      if (g.length >= 3) melds.push(g.reduce((m, i) => m | (1 << i), 0));
      if (g.length === 4) for (let skip = 0; skip < 4; skip++) melds.push(g.reduce((m, i, k) => (k === skip ? m : m | (1 << i)), 0));
    }
    for (const su of SUITS) {
      const idx = cards.map((c, i) => i).filter((i) => suit(cards[i]) === su).sort((a, b) => ri(cards[a]) - ri(cards[b]));
      let start = 0;
      for (let k = 1; k <= idx.length; k++) {
        if (k < idx.length && ri(cards[idx[k]]) === ri(cards[idx[k - 1]]) + 1) continue;
        const chain = idx.slice(start, k);
        for (let a = 0; a + 3 <= chain.length; a++) for (let b = a + 3; b <= chain.length; b++) melds.push(chain.slice(a, b).reduce((m, i) => m | (1 << i), 0));
        start = k;
      }
    }
    const byCard = cards.map(() => []);
    for (const m of melds) for (let i = 0; i < n; i++) if (m & (1 << i)) byCard[i].push(m);
    const best = new Int16Array(1 << n).fill(-1), pick = new Int32Array(1 << n);
    function f(mask) {
      if (!mask) return 0;
      if (best[mask] >= 0) return best[mask];
      let i = 0;
      while (!(mask & (1 << i))) i++;
      let b = val(cards[i]) + f(mask & ~(1 << i)), ch = 0;
      for (const m of byCard[i]) if ((m & mask) === m) { const v = f(mask & ~m); if (v < b) { b = v; ch = m; } }
      best[mask] = b; pick[mask] = ch;
      return b;
    }
    const full = (1 << n) - 1;
    const dw = f(full);
    const out = { melds: [], dead: [], dw };
    let mask = full;
    while (mask) {
      let i = 0;
      while (!(mask & (1 << i))) i++;
      const m = pick[mask];
      if (m) { out.melds.push(cards.filter((_, k) => m & (1 << k)).sort(byRun)); mask &= ~m; } else { out.dead.push(cards[i]); mask &= ~(1 << i); }
    }
    out.melds.sort((a, b) => ri(a[0]) - ri(b[0]));
    out.dead.sort(byRun);
    return out;
  }
  const dwOf = (cards) => arrange(cards).dw;
  /** May card c be laid off on meld m? A fourth card on a set, or a card at either end of a run. */
  function canLay(m, c) {
    if (isSet(m)) return m.length < 4 && rank(c) === rank(m[0]);
    if (suit(c) !== suit(m[0])) return false;
    return ri(c) === ri(m[0]) - 1 || ri(c) === ri(m[m.length - 1]) + 1;
  }
  /** Lay off as many of cards as possible on the melds (a laid card can make room for the next). */
  function layAll(melds, cards) {
    const ms = melds.map((m) => m.slice());
    let left = cards.slice();
    const laid = [];
    let moved = true;
    while (moved) {
      moved = false;
      for (const c of left.slice()) {
        const m = ms.find((x) => canLay(x, c));
        if (!m) continue;
        m.push(c); m.sort(byRun);
        left = left.filter((x) => x !== c);
        laid.push(c);
        moved = true;
      }
    }
    return { melds: ms, laid, left };
  }
  /** The defender's best answer to a knock: try every set of cards that can be laid off, meld the rest. */
  function defend(hand, kMelds) {
    const L = layAll(kMelds, hand).laid.slice(0, 8);
    let best = Object.assign(arrange(hand), { laid: [] });
    for (let mask = 1; mask < 1 << L.length; mask++) {
      const S = L.filter((_, k) => mask & (1 << k));
      if (layAll(kMelds, S).left.length) continue;
      const a = arrange(hand.filter((c) => !S.includes(c)));
      if (a.dw < best.dw || (a.dw === best.dw && S.length < best.laid.length)) best = Object.assign(a, { laid: S });
    }
    return best;
  }

  /* ---------- rules ---------- */
  function deal(s) {
    const r = srng(s.seed), deck = DECK.slice();
    for (let j = deck.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [deck[j], deck[x]] = [deck[x], deck[j]]; }
    s.seed = r.seed;
    s.hands = [deck.slice(0, 10), deck.slice(10, 20)];
    s.discard = [deck[20]];
    s.stock = deck.slice(21);
    s.phase = 'first'; s.passes = 0; s.took = null; s.drawn = null; s.res = null; s.ack = 0;
    s.turn = 1 - s.dealer;
    s.picks = [[], []]; s.thrown = [[], []];
    s.log = [];
  }
  function newHand(s) {
    s.dealer = 1 - s.dealer;
    s.hand++;
    deal(s);
  }
  /** The knocker shows their melds; the result of the hand goes into s.res and the scores. */
  function showdown(s, k) {
    const d = 1 - k;
    const ka = arrange(s.hands[k]);
    const gin = ka.dw === 0;
    const da = gin ? Object.assign(arrange(s.hands[d]), { laid: [] }) : defend(s.hands[d], ka.melds);
    const res = { k, melds: [], dead: [], dw: [0, 0], laid: da.laid, hands: [s.hands[0].slice(), s.hands[1].slice()] };
    res.melds[k] = ka.melds; res.dead[k] = ka.dead; res.dw[k] = ka.dw;
    res.melds[d] = da.melds; res.dead[d] = da.dead; res.dw[d] = da.dw;
    if (gin) { res.type = 'gin'; res.to = k; res.pts = tn(s, 'gin') + da.dw; }
    else if (da.dw <= ka.dw) { res.type = 'under'; res.to = d; res.pts = ka.dw - da.dw + tn(s, 'under'); }
    else { res.type = 'knock'; res.to = k; res.pts = da.dw - ka.dw; }
    s.tot[res.to] += res.pts;
    s.won[res.to]++;
    s.st[res.type][res.to]++;
    s.sheet.push({ to: res.to, pts: res.pts, type: res.type });
    endHand(s, res);
  }
  function endHand(s, res) {
    s.res = res;
    s.ack = 0;
    s.phase = 'show';
    const done = s.tot.some((x) => x >= s.target) || s.sheet.length >= 40;
    if (done) {
      s.fin = s.tot.map((x, i) => x + s.won[i] * BOX_BONUS);
      const top = Math.max(...s.tot);
      const lead = s.tot.filter((x) => x === top).length === 1 ? s.tot.indexOf(top) : -1;
      if (lead >= 0 && top >= s.target) s.fin[lead] += GAME_BONUS;
      const best = Math.max(...s.fin);
      s.winner = s.fin.filter((x) => x === best).length === 1 ? s.fin.indexOf(best) : -1;
      s.phase = 'over';
    }
  }
  /** Discard moves: every card except the one just taken from the discard pile, and knocking where it is allowed. */
  function discardMoves(s) {
    const hand = s.hands[s.turn], out = [];
    const lim = tn(s, 'knock');
    for (const c of hand) {
      if (c === s.took) continue;
      out.push({ d: c });
      if (dwOf(hand.filter((x) => x !== c)) <= lim) out.push({ d: c, k: 1 });
    }
    return out;
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));
  const rules = {
    setup(rng, o, n) {
      o = o || {};
      const target = [50, 100, 150].includes(+o.target) ? +o.target : 100;
      const s = {
        n: Math.max(2, Math.min(2, n || 2)), target, tn: tuneOf(o), dealer: 1, hand: 1,
        tot: [0, 0], won: [0, 0], sheet: [], st: { gin: [0, 0], under: [0, 0], knock: [0, 0] },
        seed: (rng.int(2147483646) + 1) >>> 0, fin: null, winner: null, turn: 0,
      };
      deal(s);
      return s;
    },
    moves(s) {
      if (s.phase === 'over') return [];
      if (s.phase === 'show') return [{ next: 1 }];
      if (s.phase === 'first') return [{ take: 1 }, { pass: 1 }];
      if (s.phase === 'draw') return s.passes >= 2 ? [{ draw: 's' }] : [{ draw: 's' }, { draw: 'd' }];
      return discardMoves(s);
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      if (s.phase === 'show') {
        s.ack++;
        if (s.ack >= 2) newHand(s); else s.turn = 1 - p;
        return s;
      }
      if (s.phase === 'first') {
        if (m.take) {
          const c = s.discard.pop();
          s.hands[p].push(c); s.took = c; s.drawn = c; s.picks[p].push(c);
          s.log = [{ p, a: 'take', c }];
          s.phase = 'discard';
          return s;
        }
        s.passes++;
        s.log = [{ p, a: 'pass' }];
        s.turn = 1 - p;
        // both passed: the non-dealer starts by drawing from the stock
        if (s.passes >= 2) s.phase = 'draw';
        return s;
      }
      if (s.phase === 'draw') {
        if (m.draw === 'd') {
          const c = s.discard.pop();
          s.hands[p].push(c); s.took = c; s.drawn = c; s.picks[p].push(c);
          s.log = [{ p, a: 'take', c }];
        } else {
          const c = s.stock.pop();
          s.hands[p].push(c); s.took = null; s.drawn = c;
          s.log = [{ p, a: 'stock' }];
        }
        s.passes = 0;
        s.phase = 'discard';
        return s;
      }
      // discard (and maybe knock)
      const c = m.d;
      s.hands[p] = s.hands[p].filter((x) => x !== c);
      s.discard.push(c);
      s.thrown[p].push(c);
      s.picks[p] = s.picks[p].filter((x) => x !== c);
      s.took = null; s.drawn = null;
      s.log.push({ p, a: m.k ? 'knock' : 'discard', c });
      if (m.k) { showdown(s, p); s.turn = 1 - p; return s; }
      // only two cards left in the stock: nobody wins this hand
      if (s.stock.length <= 2) { s.sheet.push({ to: -1, pts: 0, type: 'wash' }); endHand(s, { type: 'wash', hands: [s.hands[0].slice(), s.hands[1].slice()] }); s.turn = 1 - p; return s; }
      s.turn = 1 - p;
      s.phase = 'draw';
      return s;
    },
    result(s) {
      if (s.phase !== 'over') return null;
      return { winner: s.winner };
    },
    score: (s, i) => (s.fin ? s.fin[i] : s.tot[i]),
    /** Against the computer: your final total with the bonuses (the winner gets the game bonus on top). */
    points: (s, seat) => (s.fin ? s.fin[seat] : s.tot[seat]),
    ai: (s, level, rng) => aiMove(s, level == null ? 1 : level, rng),
    /* for tests */
    _gr: { arrange, defend, layAll, canLay, showdown },
  };

  /* ---------- the computer ---------- */
  /** How promising the loose cards are: pairs and near-runs can still become melds. */
  function promise(dead) {
    let p = 0;
    for (let a = 0; a < dead.length; a++) for (let b = a + 1; b < dead.length; b++) {
      const x = dead[a], y = dead[b];
      if (rank(x) === rank(y)) p += 1;
      else if (suit(x) === suit(y) && Math.abs(ri(x) - ri(y)) <= 2) p += Math.abs(ri(x) - ri(y)) === 1 ? 1 : 0.6;
    }
    return p;
  }
  /** Would discarding c help the opponent? Cards near what they took from the discard pile are risky. */
  function danger(s, me, c) {
    const opp = 1 - me;
    let d = 0;
    for (const x of s.picks[opp]) {
      if (rank(x) === rank(c)) d += 6;
      else if (suit(x) === suit(c) && Math.abs(ri(x) - ri(c)) <= 2) d += 4;
    }
    if (s.thrown[opp].some((x) => rank(x) === rank(c))) d -= 2;
    return d;
  }
  function discardScore(s, me, hand, c, level) {
    const a = arrange(hand.filter((x) => x !== c));
    let v = a.dw - promise(a.dead) * (level >= 1 ? 1.2 : 0.5);
    if (level >= 2) v += danger(s, me, c);
    else if (level === 1) v += danger(s, me, c) * 0.4;
    return v;
  }
  function wantsCard(s, me, top, level) {
    const hand = s.hands[me];
    const now = arrange(hand);
    const withT = hand.concat(top);
    const a = arrange(withT);
    const inMeld = a.melds.some((m) => m.includes(top));
    if (level === 0) return inMeld;
    let best = Infinity;
    for (const c of hand) best = Math.min(best, arrange(withT.filter((x) => x !== c)).dw);
    return inMeld || best <= now.dw - (level >= 2 ? 4 : 6) || (level >= 2 && best <= tn(s, 'knock') && now.dw > tn(s, 'knock'));
  }
  function aiMove(s, level, rng) {
    const ms = rules.moves(s);
    if (!ms.length) return null;
    if (s.phase === 'show') return { next: 1 };
    const me = s.turn, err = tn(s, 'err');
    const slip = (p) => err > 0 && rng.chance(Math.min(0.9, p * err));
    if (s.phase === 'first' || s.phase === 'draw') {
      const top = s.discard[s.discard.length - 1];
      const can = ms.some((m) => m.take || m.draw === 'd');
      let take = !!(can && top && wantsCard(s, me, top, level));
      if (can && top && slip([0.2, 0.06, 0.02][level] || 0.06)) take = !take;
      if (s.phase === 'first') return take ? { take: 1 } : { pass: 1 };
      return take ? { draw: 'd' } : { draw: 's' };
    }
    const hand = s.hands[me];
    const cands = hand.filter((c) => c !== s.took);
    let pick = null;
    if (slip([0.3, 0.08, 0.02][level] || 0.08)) {
      // careless: throw a random loose card
      const loose = arrange(hand).dead.filter((c) => c !== s.took);
      pick = rng.pick(loose.length ? loose : cands);
    } else {
      let bv = Infinity;
      for (const c of cands) {
        const v = discardScore(s, me, hand, c, level) + rng.next() * [2.5, 0.8, 0.2][level];
        if (v < bv) { bv = v; pick = c; }
      }
    }
    const rest = hand.filter((x) => x !== pick);
    const knock = ms.some((m) => m.d === pick && m.k);
    if (knock) {
      const dw = dwOf(rest);
      // hard: with 1 or 2 deadwood early in the hand, play on for gin
      if (level >= 2 && dw > 0 && dw <= 2 && s.stock.length > 20 && !s.picks[1 - me].length) return { d: pick };
      return { d: pick, k: 1 };
    }
    // could another discard knock? Normal and hard take it.
    if (level >= 1) {
      let best = null, bd = Infinity;
      for (const m of ms) if (m.k) { const dw = dwOf(hand.filter((x) => x !== m.d)); if (dw < bd) { bd = dw; best = m; } }
      if (best && !(level >= 2 && bd > 0 && bd <= 2 && s.stock.length > 20)) return best;
    }
    return { d: pick };
  }

  /* ---------- card drawings: the same deck as Hearts and Crazy Eights ---------- */
  const INK = '#231F2A';
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    r: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
    k: '<circle cx="12" cy="7.3" r="4.4"/><circle cx="6.8" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><path d="M12 11l-1.8 10.5h3.6z"/>',
  };
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[su] + '</svg>';
  function faceSvg(r, su) {
    const isRed = su === 'h' || su === 'r';
    const tint = isRed ? '#FBE3DC' : '#E1E8F4', body = isRed ? '#D6453D' : '#22324F';
    const st = ' stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"';
    let back = '', top = '';
    if (r === 'V') back = '<path d="M9.5 34c-1.5-12 3-19 10.5-19s12 7 10.5 19c-2 1.5-4 1.5-5 0V26c-2.5-1-4.5-2.5-5.5-4.5-1 2-3 3.5-5.5 4.5v8c-1 1.5-3 1.5-5 0z" fill="#9A5530"' + st + '/>';
    if (r === 'H') top = '<path d="M13 30c.5 6 3.5 8.5 7 8.5s6.5-2.5 7-8.5c-2 1.8-4.3 2.4-7 2.4s-5-.6-7-2.4z" fill="#F6EBD3"' + st + '/><path d="M17 30.6q3-1.6 6 0" fill="none" stroke="' + INK + '" stroke-width="1.2" stroke-linecap="round"/>'
      + '<path d="M11.8 19.5l.8-9.5 3.9 4.6L20 8l3.5 6.6 3.9-4.6.8 9.5z" fill="#F2C641"' + st + '/><circle cx="20" cy="15.5" r="1.3" fill="#D6453D"/>';
    if (r === 'V') top = '<path d="M14.5 18.5l1.6-3.6 2.4 1.8L20 13l1.5 3.7 2.4-1.8 1.6 3.6z" fill="#F2C641"' + st + '/>';
    if (r === 'B') top = '<path d="M11.4 23.5c-.4-6.5 3.6-10 8.6-10s9 3.5 8.6 10c-2.6-1.4-5.5-2-8.6-2s-6 .6-8.6 2z" fill="#4E9F5E"' + st + '/><path d="M26.5 16c3-4.5 6.5-6 9-5-2 1.5-4.5 4-6.5 7.5z" fill="#F2C641"' + st + '/>';
    const chest = '<g transform="translate(16.4 42.5) scale(.3)" fill="' + (isRed ? '#FBE3DC' : '#F6EBD3') + '">' + SUIT_SVG[su] + '</g>';
    return '<svg class="fig" viewBox="0 0 40 54" aria-hidden="true"><rect x="1" y="1" width="38" height="52" rx="4" fill="' + tint + '"' + st + '/>'
      + back + '<path d="M4.5 53c0-10.5 6.5-15.5 15.5-15.5s15.5 5 15.5 15.5z" fill="' + body + '"' + st + '/>'
      + '<path d="M14 38.4l6 5.6 6-5.6" fill="none" stroke="#F2C641" stroke-width="2.4" stroke-linejoin="round"/>' + chest
      + '<rect x="17.5" y="32" width="5" height="6" fill="#EFC39A"' + st + '/>'
      + '<circle cx="20" cy="26.5" r="7.8" fill="#F5CFA8"' + st + '/>'
      + '<circle cx="17.3" cy="26" r=".95" fill="' + INK + '"/><circle cx="22.7" cy="26" r=".95" fill="' + INK + '"/>'
      + '<circle cx="15.6" cy="29" r="1.3" fill="#E0679A" opacity=".45"/><circle cx="24.4" cy="29" r="1.3" fill="#E0679A" opacity=".45"/>'
      + (r === 'H' ? '' : '<path d="M18 29.6q2 1.5 4 0" fill="none" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round"/>')
      + top + '</svg>';
  }

  /* ---------- levels ---------- */
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const LV = [];
  const addLv = (k, ai, target) => { for (let i = 0; i < k; i++) LV.push([ai, target]); };
  addLv(8, '0', 50); addLv(6, '1', 50); addLv(6, '1', 100); addLv(5, '2', 50); addLv(5, '2', 100);
  const levels = {
    count: LV.length,
    worlds: [[T('First melds', 'Eerste combinaties'), 1], [T('Card room', 'Kaartsalon'), 9], [T('Gin masters', 'Ginmeesters'), 21]],
    get(n) {
      const [ai, target] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { ai, target: String(target) },
        goal: T('Beat the ' + AI_TXT[ai] + ' computer, to ' + target, 'Win van de ' + AI_TXT[ai] + ' computer, tot ' + target),
        stars: (r) => (!r.win ? 0 : r.data && r.data.margin >= target * 1.5 ? 3 : r.data && r.data.margin >= target * 0.75 ? 2 : 1),
        starsText: T('Stars for the margin you win by, bonuses included.', 'Sterren voor je voorsprong aan het eind, met de bonussen erbij.'),
      };
    },
  };

  /* ---------- facts for levels and achievements ---------- */
  let final = null;
  const seatOf = (info) => {
    if (info.localSeat != null) return info.localSeat;
    const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
    return hs.length === 1 ? hs[0] : null;
  };
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null || me < 0 || !s.fin) return { vsAI };
    const opp = 1 - me;
    return { vsAI, won: s.winner === me, margin: s.fin[me] - s.fin[opp], mine: s.fin[me], gins: s.st.gin[me], unders: s.st.under[me], hands: s.won[me], lost: s.won[opp], target: s.target };
  }

  const game = App.registerBoardGame({
    undo: false,
    replay: false,
    id: 'gin-rummy',
    name: T('Gin Rummy', 'Gin rummy'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Two players, ten cards each: build sets and runs, knock with little deadwood, or go gin.', 'Met z\'n tweeën, tien kaarten elk: maak sets en reeksen, klop met weinig losse punten of ga gin.'),
    tags: 'gin rummy rummikub kaarten cards melds knock kloppen sets runs reeksen',
    icon: '<rect x="3.5" y="5" width="10" height="14" rx="1.8" transform="rotate(-10 8.5 12)"/><rect x="10" y="4.5" width="10" height="14" rx="1.8" transform="rotate(8 15 11.5)"/><path d="M13 9.5h4.5M13 12.5h4.5M13 15.5h4.5"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-16 24 40)"><rect x="15" y="10" width="15" height="22" rx="2.4" fill="#D9CDB4" stroke="#231F2A" stroke-width="2"/><rect x="15" y="8" width="15" height="22" rx="2.4" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><path d="M19 12.5v3.6M17.4 14.3h3.2" stroke="#D6453D" stroke-width="1.8" stroke-linecap="round"/><path d="M22.5 22.5c-2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-1 2.2-3 3.7z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/></g>' +
      '<g><rect x="16.5" y="10" width="15" height="22" rx="2.4" fill="#D9CDB4" stroke="#231F2A" stroke-width="2"/><rect x="16.5" y="8" width="15" height="22" rx="2.4" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><path d="M24 15.5c-2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-1 2.2-3 3.7z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/><path d="M24 25.5c-2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-1 2.2-3 3.7z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/></g>' +
      '<g transform="rotate(16 24 40)"><rect x="18" y="10" width="15" height="22" rx="2.4" fill="#D9CDB4" stroke="#231F2A" stroke-width="2"/><rect x="18" y="8" width="15" height="22" rx="2.4" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><path d="M25.5 13.5c-2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-1 2.2-3 3.7z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/><path d="M25.5 19.5c-2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-1 2.2-3 3.7z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/><path d="M25.5 25.5c-2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-1 2.2-3 3.7z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/><path d="M20.5 10.5h3.5" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></g>',
    help: T(
      '<p>Two players get ten cards each. Turn your hand into <b>melds</b>:</p><ul><li>a <b>set</b>: three or four cards of the same rank (7♠ 7♥ 7♣);</li><li>a <b>run</b>: three or more cards in a row of one suit (4♦ 5♦ 6♦). The ace is low: A-2-3 is a run, Q-K-A is not.</li></ul>'
      + '<p>Cards that are in no meld are <b>deadwood</b>. They count their value: ace 1, 2 to 10 their number, jack, queen and king 10. Your hand is always sorted into the best melds for you, with the deadwood on the right.</p>'
      + '<h3>Your turn</h3><p>Take the top card of the <b>discard pile</b> or the top card of the <b>stock</b>, then discard one card. You may not throw back the card you just took from the discard pile. At the start of a hand the player who did not deal may take the first upcard or pass; then the dealer may; if both pass, the first player draws from the stock.</p>'
      + '<h3>Knocking</h3><p>When your deadwood is <b>10 or less</b> after discarding, you may <b>knock</b>: the hand ends and both hands are shown. The other player may lay off loose cards on your melds (done for you in the best way). Then:</p><ul><li>Less deadwood than the other player: you score the difference.</li><li><b>Undercut</b>: the other player has as little deadwood as you or less. They score the difference plus 25.</li><li><b>Gin</b>: you knock with no deadwood at all. You score 25 plus all the other player\'s deadwood, and nothing may be laid off.</li></ul>'
      + '<p>If the stock is down to two cards and nobody knocked, the hand ends in a draw.</p>'
      + '<h3>The match</h3><p>The first to reach the target (100, or 50 or 150) wins. At the end the winner gets a game bonus of 100, and both players get 25 for every hand they won.</p>'
      + '<p>Together on one device, hand the device over when it says so, so nobody sees the other\'s cards.</p>',
      '<p>Twee spelers krijgen elk tien kaarten. Maak van je hand <b>combinaties</b>:</p><ul><li>een <b>set</b>: drie of vier kaarten van dezelfde waarde (7♠ 7♥ 7♣);</li><li>een <b>reeks</b>: drie of meer opeenvolgende kaarten van één kleur (4♦ 5♦ 6♦). De aas is laag: A-2-3 is een reeks, V-H-A niet.</li></ul>'
      + '<p>Kaarten die in geen combinatie zitten zijn <b>losse punten</b>. Ze tellen hun waarde: aas 1, 2 tot 10 hun getal, boer, vrouw en heer 10. Je hand staat altijd in de beste combinaties voor je, met de losse kaarten rechts.</p>'
      + '<h3>Jouw beurt</h3><p>Pak de bovenste kaart van de <b>aflegstapel</b> of van de <b>dichte stapel</b>, en leg daarna één kaart af. De kaart die je net van de aflegstapel pakte, mag je niet meteen terugleggen. Aan het begin van een hand mag wie niet gedeeld heeft de eerste open kaart pakken of passen; dan de deler; passen ze allebei, dan pakt de eerste speler van de dichte stapel.</p>'
      + '<h3>Kloppen</h3><p>Heb je na het afleggen <b>10 of minder</b> losse punten, dan mag je <b>kloppen</b>: de hand stopt en beide handen gaan open. De ander mag losse kaarten aanleggen bij jouw combinaties (dat gaat vanzelf, op de beste manier). Dan:</p><ul><li>Minder losse punten dan de ander: jij krijgt het verschil.</li><li><b>Ondergeklopt</b>: de ander heeft evenveel of minder losse punten dan jij. Die krijgt het verschil plus 25.</li><li><b>Gin</b>: je klopt zonder één losse kaart. Je krijgt 25 plus alle losse punten van de ander, en er mag niets aangelegd worden.</li></ul>'
      + '<p>Liggen er nog maar twee kaarten op de dichte stapel en heeft niemand geklopt, dan eindigt de hand onbeslist.</p>'
      + '<h3>De partij</h3><p>Wie als eerste het doel haalt (100, of 50 of 150), wint. Aan het eind krijgt de winnaar 100 bonuspunten, en krijgen beide spelers 25 voor elke gewonnen hand.</p>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat niemand de kaarten van de ander ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: 'D', pad: 'X', touch: T('Tap the stock', 'Tik op de dichte stapel'), do: T('Draw from the stock', 'Pak van de dichte stapel') },
      { keys: 'T', pad: 'Y', touch: T('Tap the discard pile', 'Tik op de aflegstapel'), do: T('Take the top discard', 'Pak de bovenste afgelegde kaart') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card, tap it again to discard', 'Tik een kaart aan, nog eens om af te leggen'), do: T('Choose and discard a card', 'Kaart kiezen en afleggen') },
      { keys: 'K', pad: 'RB', touch: T('Tap Knock or Gin', 'Tik op Kloppen of Gin'), do: T('Knock with the chosen card', 'Kloppen met de gekozen kaart') },
    ],
    players: { min: 2, max: 2 },
    options: [
      { key: 'target', label: T('Play to', 'Spelen tot'), choices: [['50', '50'], ['100', '100'], ['150', '150']], def: '100' },
    ],
    levels,
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    tutorial: {
      options: { target: '50', ai: '0' },
      seed: 2026,
      steps: [
        { target: '.gr-hand', text: T('Your ten cards, sorted into melds: sets of one rank and runs in one suit. The loose cards on the right are your deadwood.', 'Je tien kaarten, gesorteerd in combinaties: sets van één waarde en reeksen in één kleur. De losse kaarten rechts zijn je losse punten.') },
        { target: '.gr-mid', text: T('Each turn take the top card of the stock or of the discard pile, then discard one card.', 'Pak elke beurt de bovenste kaart van de dichte stapel of de aflegstapel, en leg dan één kaart af.') },
        { target: '.gr-dw', text: T('With 10 deadwood or less you may knock. With none at all it is gin. Good luck!', 'Met 10 losse punten of minder mag je kloppen. Met nul is het gin. Succes!') },
      ],
    },
    achievements: [
      { id: 'gin', name: T('Gin!', 'Gin!'), desc: T('Go gin: knock without a single loose card.', 'Ga gin: klop zonder één losse kaart.'), icon: 'starFill', test: (e) => !!(e.data && e.data.gins > 0) },
      { id: 'under', name: T('Undercut', 'Ondergeklopt'), desc: T('Undercut the player who knocked.', 'Klop iemand onder die klopte.'), icon: 'bolt', test: (e) => !!(e.data && e.data.unders > 0) },
      { id: 'shutout', name: T('Shutout', 'Op nul'), desc: T('Win a match in which the computer did not win a single hand.', 'Win een partij waarin de computer geen enkele hand won.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.lost === 0) },
      { id: 'master', name: T('Gin master', 'Ginmeester'), desc: T('Beat the hard computer in a match to 100.', 'Win een partij tot 100 van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.target >= 100 && e.options && e.options.ai === '2') },
    ],
    rules,
    css: `
    .gr { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .gr-table { width: 100%; max-width: 560px; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 12px 12px 16px; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .gr-opp { display: flex; align-items: center; gap: 10px; min-height: 46px; }
    .gr-opp .row { display: flex; padding-left: 16px; }
    .gr-opp .row > .gr-card { width: 30px; height: 44px; margin-left: -16px; border-radius: 5px; }
    .gr-opp .nm { font-size: 12.5px; font-weight: 650; color: var(--p-paper); background: rgba(0,0,0,.25); padding: 2px 9px; border-radius: 99px; white-space: nowrap; max-width: 120px; overflow: hidden; text-overflow: ellipsis; }
    .gr-mid { display: flex; align-items: center; justify-content: center; gap: 20px; }
    .gr-pile { position: relative; width: 64px; height: 92px; flex: none; border: 0; padding: 0; background: none; display: block; font: inherit; }
    .gr-pile > .gr-card { position: absolute; inset: 0; width: 100%; height: 100%; }
    .gr-pile small { position: absolute; left: 50%; bottom: -21px; transform: translateX(-50%); white-space: nowrap; font-size: 11.5px; font-weight: 650; color: var(--p-paper); background: rgba(0,0,0,.25); padding: 1px 8px; border-radius: 99px; font-variant-numeric: tabular-nums; }
    button.gr-pile { cursor: default; }
    button.gr-pile.can { cursor: pointer; }
    button.gr-pile.can > .gr-card:last-of-type { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 5px 0 2px rgba(35,31,42,.3); }
    .gr-stock > .gr-card:nth-child(1) { transform: translate(4px, 4px); } .gr-stock > .gr-card:nth-child(2) { transform: translate(2px, 2px); }
    .gr-discard > .gr-card.under { transform: rotate(-7deg) translate(-4px, 2px); }
    .gr-discard > .gr-card.in { animation: gr-in .35s var(--ease); }
    .gr-side { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .gr-chip { display: inline-flex; align-items: center; gap: 5px; min-height: 24px; padding: 1px 9px; border-radius: 99px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12px; font-weight: 650; color: var(--ill-ink); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .gr-chip.hot { background: var(--p-yellow); }
    .gr-card { width: 58px; height: 84px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .gr-card.red { color: var(--p-red); }
    .gr-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .gr-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .gr-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding: 10px 0 0 8px; }
    .gr-card .pip .big { width: 42%; height: auto; }
    .gr-card .pip .fig { width: 60%; height: auto; }
    .gr-card.back { background-color: #B83A33; background-image: radial-gradient(circle at 50% 50%, var(--p-yellow) 0 5px, var(--ill-ink) 5.5px 7px, transparent 7.5px), repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
      box-shadow: inset 0 0 0 3px var(--p-paper), inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .gr-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-shadow: none; }
    .gr-hand { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-end; gap: 14px 10px; width: 100%; max-width: 760px; padding: 16px 4px 2px; min-height: 120px; }
    .gr-grp { display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .gr-grp .row { display: flex; padding-left: 26px; }
    .gr-grp .row > .gr-card { margin-left: -26px; transition: transform .15s var(--ease), box-shadow .15s; }
    .gr-grp .lab { font-size: 11px; font-weight: 700; color: var(--muted); display: flex; align-items: center; gap: 4px; width: 100%; justify-content: center; }
    .gr-grp.meld .lab::before, .gr-grp.meld .lab::after { content: ""; flex: 1; height: 2px; background: var(--ink); border-radius: 2px; opacity: .5; }
    .gr-grp.dead .lab { color: var(--ink); }
    .gr-hand button.gr-card { cursor: pointer; }
    @media (hover: hover) { .gr-hand button.gr-card:hover { transform: translateY(-5px); } }
    .gr-hand .gr-card[aria-pressed="true"] { transform: translateY(-14px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); z-index: 2; }
    .gr-hand .gr-card.new::after { content: ""; position: absolute; top: -7px; right: -7px; width: 14px; height: 14px; border-radius: 50%; background: var(--p-green); border: 2px solid var(--ill-ink); }
    .gr-hand .gr-card.new { animation: gr-deal .4s var(--ease) both; }
    .gr-hand .gr-card.lock { box-shadow: 0 0 0 2px var(--line-2), 0 3px 0 rgba(35,31,42,.28); }
    .gr-hand.wait .gr-card { filter: saturate(.85); }
    .gr-dw { font-size: 13.5px; color: var(--muted); text-align: center; font-variant-numeric: tabular-nums; }
    .gr-dw b { color: var(--ink); }
    .gr-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; min-height: 40px; }
    .gr-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .gr-note b { color: var(--ink); }
    .gr-knock { background: var(--p-yellow); color: var(--ill-ink); border-color: var(--ill-ink); }
    .gr-panel { position: absolute; inset: 0; display: flex; align-items: flex-start; justify-content: center; background: color-mix(in srgb, var(--bg) 72%, transparent); backdrop-filter: blur(3px); border-radius: 20px; z-index: 6; animation: fade .15s; padding: 6px; overflow: auto; }
    .gr-panel > div { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-lg); padding: 14px; display: flex; flex-direction: column; gap: 10px; align-items: center; max-width: 520px; width: 100%; animation: sheet .25s var(--ease); }
    .gr-panel h3 { margin: 0; font-size: 18px; text-align: center; }
    .gr-panel p { margin: 0; color: var(--muted); font-size: 13.5px; text-align: center; }
    .gr-panel p b { color: var(--ink); }
    .gr-show { width: 100%; display: flex; flex-direction: column; gap: 4px; align-items: center; }
    .gr-show .who { font-size: 13px; font-weight: 700; }
    .gr-show .cards { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
    .gr-show .gr-grp .row { padding-left: 7px; }
    .gr-show .gr-card { width: 29px; height: 42px; border-radius: 5px; margin-left: -7px; box-shadow: 0 2px 0 rgba(35,31,42,.25); }
    .gr-show .gr-card .tl { font-size: 12px; top: 3px; left: 3px; letter-spacing: -.08em; } .gr-show .gr-card .su { width: 9px; height: 9px; }
    .gr-show .gr-card .pip { display: none; }
    .gr-show .gr-card.laid { box-shadow: 0 0 0 2.5px var(--p-green), 0 0 0 4px var(--ill-ink); }
    .gr-show .gr-card.laid::after { content: "+"; position: absolute; bottom: 1px; right: 3px; font-weight: 900; font-size: 12px; color: var(--p-green); }
    .gr-sheet { border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 14px; }
    .gr-sheet td, .gr-sheet th { padding: 3px 10px; text-align: center; }
    .gr-sheet th { font-size: 12px; border-bottom: 2px solid var(--ink); max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .gr-sheet tfoot td { font-weight: 800; border-top: 2px solid var(--ink); }
    .gr-cover { width: 100%; max-width: 420px; padding: 20px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .gr-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .gr-cover h3 { margin: 4px 0 0; font-size: 18px; } .gr-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes gr-in { from { transform: translateY(40px) scale(.9); opacity: 0; } }
    @keyframes gr-deal { from { transform: translateY(-24px) scale(.9); opacity: 0; } }
    @media (max-width: 520px) {
      .gr-hand { gap: 12px 6px; }
      .gr-card { width: 50px; height: 74px; }
      .gr-grp .row { padding-left: 29px; }
      .gr-grp .row > .gr-card { margin-left: -29px; }
      .gr-card .tl { font-size: 14px; }
      .gr-pile { width: 56px; height: 80px; }
    }
    @media (prefers-reduced-motion: reduce) { .gr-hand .gr-card.new, .gr-discard > .gr-card.in { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const wrap = h('div', { class: 'gr' });
        const oppEl = h('div', { class: 'gr-opp' });
        const stockBtn = h('button', { class: 'gr-pile gr-stock', type: 'button', onclick: () => doMove({ draw: 's' }) });
        const discBtn = h('button', { class: 'gr-pile gr-discard', type: 'button', onclick: () => takeTop() });
        const side = h('div', { class: 'gr-side' });
        const mid = h('div', { class: 'gr-mid' }, stockBtn, discBtn, side);
        const table = h('div', { class: 'gr-table', 'aria-label': T('Table', 'Tafel') }, oppEl, mid);
        const note = h('div', { class: 'gr-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'gr-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const dwEl = h('div', { class: 'gr-dw' });
        const actions = h('div', { class: 'gr-actions' });
        wrap.append(table, note, handEl, dwEl, actions);
        el.appendChild(wrap);

        let lastInfo = null, prevS = null, viewer = null, sel = null, selKey = '', canActNow = false, panel = null, panelKey = '', seenKey = '';
        const name = (i) => lastInfo.players[i].name;
        const canAct = () => canActNow && api.myTurn();
        const seatFixed = (info) => seatOf(info);

        function face(c, tag) {
          const r = rank(c), su = suit(c), fig = 'BVH'.includes(r);
          return h(tag || 'div', { class: 'gr-card' + (red(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: fig ? faceSvg(r, su) : suitSvg(su, 'big') }));
        }
        const back = () => h('div', { class: 'gr-card back', 'aria-hidden': 'true' });

        function doMove(m) {
          if (!canAct()) return false;
          const want = JSON.stringify(m);
          const ok = api.legal().find((x) => JSON.stringify(x) === want);
          if (!ok) return false;
          sel = null;
          return api.move(ok);
        }
        function takeTop() {
          const s = api.state;
          if (s.phase === 'first') doMove({ take: 1 }); else doMove({ draw: 'd' });
        }
        function discardSel(knock) {
          if (!sel) return;
          if (doMove(knock ? { d: sel, k: 1 } : { d: sel })) ctx.tutorialStep(knock ? 'knock' : 'discard');
        }

        function describe(s, seat) {
          const parts = (s.log || []).map((L) => {
            const who = name(L.p);
            if (L.p === seat) {
              if (L.a === 'pass') return T('You pass on the upcard.', 'Je past op de open kaart.');
              if (L.a === 'take') return T('You take ' + cardShort(L.c) + ' from the discard pile.', 'Je pakt ' + cardShort(L.c) + ' van de aflegstapel.');
              if (L.a === 'stock') return T('You draw from the stock.', 'Je pakt van de dichte stapel.');
              if (L.a === 'discard') return T('You discard ' + cardShort(L.c) + '.', 'Je legt ' + cardShort(L.c) + ' af.');
              if (L.a === 'knock') return T('You knock and discard ' + cardShort(L.c) + '.', 'Je klopt en legt ' + cardShort(L.c) + ' af.');
            }
            if (L.a === 'pass') return who + T(' passes on the upcard.', ' past op de open kaart.');
            if (L.a === 'take') return who + T(' takes ', ' pakt ') + cardShort(L.c) + T(' from the discard pile.', ' van de aflegstapel.');
            if (L.a === 'stock') return who + T(' draws from the stock.', ' pakt van de dichte stapel.');
            if (L.a === 'discard') return who + T(' discards ', ' legt af: ') + cardShort(L.c) + '.';
            if (L.a === 'knock') return who + T(' knocks and discards ', ' klopt en legt af: ') + cardShort(L.c) + '.';
            return '';
          });
          return parts.join(' ');
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'gr-hand';
          handEl.replaceChildren(h('div', { class: 'gr-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren(); dwEl.textContent = '';
        }

        function group(cards, label, cls, mk) {
          return h('div', { class: 'gr-grp ' + cls }, h('div', { class: 'row' }, cards.map(mk)), h('span', { class: 'lab' }, label));
        }
        const meldLabel = (m) => (isSet(m) ? T('Set', 'Set') : T('Run', 'Reeks'));

        /** A hand laid open: melds and deadwood, cards laid off marked with a plus. */
        function showHand(res, seat, label) {
          const laid = seat === 1 - res.k ? new Set(res.laid || []) : new Set();
          const melds = res.melds[seat].map((m) => group(m, meldLabel(m), 'meld', (c) => { const e = face(c); if (laid.has(c)) { e.classList.add('laid'); e.title = T('Laid off', 'Aangelegd'); } return e; }));
          const dead = res.dead[seat].length ? group(res.dead[seat], T('Deadwood ' + res.dw[seat], 'Los ' + res.dw[seat]), 'dead', (c) => face(c)) : null;
          return h('div', { class: 'gr-show' }, h('span', { class: 'who' }, label), h('div', { class: 'cards' }, melds, dead));
        }
        function sheet(s) {
          const rows = s.sheet.slice(-6).map((r, i, arr) => h('tr', null, h('td', null, String(s.sheet.length - arr.length + i + 1)),
            [0, 1].map((p) => h('td', null, r.to === p ? '+' + r.pts + (r.type === 'gin' ? ' gin' : r.type === 'under' ? T(' undercut', ' onder') : '') : r.to < 0 && p === 0 ? '–' : ''))));
          const foot = s.fin
            ? [h('tr', null, h('td', null, T('Bonus', 'Bonus')), [0, 1].map((p) => h('td', null, '+' + (s.fin[p] - s.tot[p])))), h('tr', null, h('td', null, T('Total', 'Totaal')), [0, 1].map((p) => h('td', null, String(s.fin[p]))))]
            : h('tr', null, h('td', null, T('Total', 'Totaal')), [0, 1].map((p) => h('td', null, String(s.tot[p]))));
          return h('table', { class: 'gr-sheet' }, h('thead', null, h('tr', null, h('th', null, '#'), [0, 1].map((p) => h('th', null, name(p))))), h('tbody', null, rows), h('tfoot', null, foot));
        }
        function showPanel(s, seat) {
          const res = s.res;
          const key = s.hand + ':' + s.sheet.length + ':' + s.phase;
          // this device already confirmed the result: no need to show it again while the other player looks
          if (s.phase === 'show' && seenKey === s.hand + ':' + s.sheet.length) { if (panel) { panel.remove(); panel = null; } return; }
          if (panel && panelKey === key) return;
          if (panel) panel.remove();
          panelKey = key;
          const kids = [];
          if (res.type === 'wash') {
            kids.push(h('h3', null, T('No winner this hand', 'Deze hand is onbeslist')), h('p', null, T('Only two cards were left in the stock and nobody knocked.', 'Er lagen nog maar twee kaarten op de stapel en niemand klopte.')));
          } else {
            const me = seatFixed(lastInfo);
            const head = res.type === 'gin' ? (res.k === me ? T('You go gin!', 'Je gaat gin!') : name(res.k) + T(' goes gin!', ' gaat gin!'))
              : res.type === 'under' ? (res.to === me ? T('You undercut!', 'Je klopt onder!') : name(res.to) + T(' undercuts!', ' klopt onder!'))
                : res.k === me ? T('You knock', 'Je klopt') : name(res.k) + T(' knocks', ' klopt');
            kids.push(h('h3', null, head));
            kids.push(showHand(res, res.k, name(res.k) + T(' (knocked)', ' (klopte)')));
            kids.push(showHand(res, 1 - res.k, name(1 - res.k)));
            const why = res.type === 'gin'
              ? T('Gin bonus ' + tn(s, 'gin') + ' + deadwood ' + res.dw[1 - res.k], 'Ginbonus ' + tn(s, 'gin') + ' + losse punten ' + res.dw[1 - res.k])
              : res.type === 'under'
                ? T('Deadwood ' + res.dw[res.k] + ' − ' + res.dw[1 - res.k] + ' + undercut bonus ' + tn(s, 'under'), 'Losse punten ' + res.dw[res.k] + ' − ' + res.dw[1 - res.k] + ' + onderklopbonus ' + tn(s, 'under'))
                : T('Deadwood ' + res.dw[1 - res.k] + ' − ' + res.dw[res.k], 'Losse punten ' + res.dw[1 - res.k] + ' − ' + res.dw[res.k]);
            kids.push(h('p', null, h('b', null, name(res.to) + ' +' + res.pts), ' · ' + why));
          }
          kids.push(sheet(s));
          if (s.phase === 'over') {
            kids.push(h('p', null, h('b', null, s.winner >= 0 ? name(s.winner) + T(' wins the match!', ' wint de partij!') : T('The match is a draw.', 'De partij is gelijk.')),
              T(' Game bonus ' + GAME_BONUS + ', and ' + BOX_BONUS + ' per hand won.', ' Partijbonus ' + GAME_BONUS + ', en ' + BOX_BONUS + ' per gewonnen hand.')));
          }
          const mine = canAct();
          let btn = null;
          if (s.phase === 'show') {
            if (mine) btn = h('button', { class: 'btn primary', onclick: () => ack() }, T('Next hand', 'Volgende hand'));
            else kids.push(h('p', null, T('Waiting for ', 'Wachten op ') + name(s.turn) + '…'));
          } else btn = h('button', { class: 'btn', onclick: () => { panel.remove(); panel = null; } }, T('Close', 'Sluiten'));
          if (btn) kids.push(btn);
          panel = h('div', { class: 'gr-panel', role: 'dialog', 'aria-label': T('Result of the hand', 'Uitslag van de hand') }, h('div', null, kids));
          wrap.append(panel);
          if (btn) setTimeout(() => btn.focus({ preventScroll: true }), 30);
        }
        function ack() {
          const s = api.state;
          if (s.phase !== 'show' || !canAct()) return;
          seenKey = s.hand + ':' + s.sheet.length;
          const both = lastInfo.players.every((p) => !p.ai && !p.remote);
          if (panel) { panel.remove(); panel = null; }
          doMove({ next: 1 });
          // together on one device: one tap is enough for both
          if (both && api.state.phase === 'show') { canActNow = true; doMove({ next: 1 }); }
          draw();
        }

        function drawTable(s, seat, info) {
          const opp = seat != null && seat >= 0 ? 1 - seat : 1;
          const oc = s.hands[opp].length;
          const oName = info.players[opp] ? info.players[opp].name : '';
          oppEl.replaceChildren(h('span', { class: 'nm' }, oName), h('div', { class: 'row', 'aria-label': oName + ': ' + oc + T(' cards', ' kaarten') }, Array.from({ length: oc }, back)));
          const canDraw = canActNow && (s.phase === 'draw' || s.phase === 'first');
          const legal = canDraw ? api.legal() : [];
          const canStock = legal.some((m) => m.draw === 's');
          const canTop = legal.some((m) => m.take || m.draw === 'd');
          stockBtn.replaceChildren(...(s.stock.length ? [back(), back(), back()] : [h('div', { class: 'gr-card empty' })]), h('small', null, s.stock.length + T(' left', ' over')));
          stockBtn.classList.toggle('can', canStock);
          stockBtn.disabled = !canStock;
          stockBtn.setAttribute('aria-label', T('Stock, ' + s.stock.length + ' cards: draw', 'Dichte stapel, ' + s.stock.length + ' kaarten: pak'));
          const top = s.discard[s.discard.length - 1], under = s.discard[s.discard.length - 2];
          const fresh = prevS && prevS !== s && s.log.length && s.log[s.log.length - 1].c === top && /discard|knock/.test(s.log[s.log.length - 1].a);
          const kids = [];
          if (under) { const u = face(under); u.classList.add('under'); kids.push(u); }
          if (top) { const t = face(top); if (fresh) t.classList.add('in'); kids.push(t); } else kids.push(h('div', { class: 'gr-card empty' }));
          discBtn.replaceChildren(...kids);
          discBtn.classList.toggle('can', canTop);
          discBtn.disabled = !canTop;
          discBtn.setAttribute('aria-label', top ? T('Discard pile, ' + cardName(top) + ': take', 'Aflegstapel, ' + cardName(top) + ': pak') : T('Discard pile, empty', 'Aflegstapel, leeg'));
          const chips = [h('span', { class: 'gr-chip' }, T('Hand ', 'Hand ') + s.hand), h('span', { class: 'gr-chip' }, T('To ', 'Tot ') + s.target)];
          chips.push(h('span', { class: 'gr-chip hot' }, tn(s, 'knock') ? T('Knock ≤ ', 'Kloppen ≤ ') + tn(s, 'knock') : T('Gin only', 'Alleen gin')));
          side.replaceChildren(...chips);
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!s || !info) return;
          const over = s.phase === 'over';
          let seat = seatFixed(info);
          const open = s.phase === 'show' || over;
          canActNow = false;
          if (seat == null) {
            // together on one device: hand the device over between turns (the result of a hand is for everyone)
            if (!open && viewer !== s.turn) { drawTable(s, s.turn, info); note.textContent = describe(s); if (panel) { panel.remove(); panel = null; } return cover(s, info); }
            seat = open ? s.turn : viewer;
          }
          canActNow = !!info.myTurn && seat === s.turn && !over;
          if (!open && panel) { panel.remove(); panel = null; }
          drawTable(s, seat, info);
          const hand = s.hands[seat] || [];
          const a = arrange(hand);
          const discarding = canActNow && s.phase === 'discard';
          const key = s.hand + ':' + s.phase + ':' + hand.length + ':' + seat;
          if (key !== selKey) { selKey = key; sel = null; }
          if (sel && (!hand.includes(sel) || sel === s.took)) sel = null;
          const fresh = s.drawn && s.turn === seat ? s.drawn : null;
          const mk = (c) => {
            let e;
            if (discarding && c !== s.took) {
              e = face(c, 'button');
              e.type = 'button';
              e.setAttribute('aria-pressed', String(sel === c));
              e.onclick = () => {
                if (sel === c) { discardSel(false); return; }
                sel = c; ctx.sfx.tap(); ctx.tutorialStep('select');
                draw();
                const again = handEl.querySelector('[data-c="' + c + '"]');
                if (again) again.focus();
              };
            } else e = face(c);
            e.dataset.c = c;
            if (c === fresh) { e.classList.add('new'); e.title = T('Just drawn', 'Net gepakt'); }
            if (discarding && c === s.took) { e.classList.add('lock'); e.title = T('Taken from the discard pile: keep it this turn', 'Van de aflegstapel gepakt: deze beurt houden'); }
            return e;
          };
          handEl.className = 'gr-hand' + (canActNow ? '' : ' wait');
          handEl.replaceChildren(...a.melds.map((m) => group(m, meldLabel(m), 'meld', mk)), a.dead.length ? group(a.dead, T('Deadwood', 'Los'), 'dead', mk) : null);
          // deadwood line
          const lim = tn(s, 'knock');
          if (discarding && sel) {
            const left = dwOf(hand.filter((x) => x !== sel));
            dwEl.replaceChildren(T('After discarding ', 'Na afleggen van ') + cardShort(sel) + ': ', h('b', null, T('deadwood ' + left, 'los ' + left)), left <= lim ? (left ? T(' · you may knock', ' · je mag kloppen') : T(' · gin!', ' · gin!')) : '');
          } else dwEl.replaceChildren(h('b', null, T('Deadwood ' + a.dw, 'Losse punten ' + a.dw)), hand.length > 10 ? T(' with ' + hand.length + ' cards', ' met ' + hand.length + ' kaarten') : '', lim ? T(' · knock at ' + lim + ' or less', ' · kloppen bij ' + lim + ' of minder') : T(' · only gin ends a hand', ' · alleen gin beëindigt een hand'));

          // buttons
          const btns = [];
          if (canActNow && s.phase === 'first') {
            const top = s.discard[s.discard.length - 1];
            btns.push(h('button', { class: 'btn primary', type: 'button', onclick: () => doMove({ take: 1 }) }, T('Take ', 'Pak ') + cardShort(top)),
              h('button', { class: 'btn', type: 'button', onclick: () => doMove({ pass: 1 }) }, T('Pass', 'Passen')));
          } else if (canActNow && s.phase === 'draw') {
            btns.push(h('button', { class: 'btn primary', type: 'button', onclick: () => doMove({ draw: 's' }) }, T('Draw from the stock', 'Pak van de stapel')));
            if (s.passes < 2 && s.discard.length) btns.push(h('button', { class: 'btn', type: 'button', onclick: () => doMove({ draw: 'd' }) }, T('Take ', 'Pak ') + cardShort(s.discard[s.discard.length - 1])));
          } else if (discarding) {
            const canKnock = sel && api.legal().some((m) => m.d === sel && m.k);
            btns.push(h('button', { class: 'btn primary', type: 'button', disabled: !sel, onclick: () => discardSel(false) }, sel ? T('Discard ', 'Leg af: ') + cardShort(sel) : T('Choose a card to discard', 'Kies een kaart om af te leggen')));
            if (canKnock) {
              const left = dwOf(hand.filter((x) => x !== sel));
              btns.push(h('button', { class: 'btn gr-knock', type: 'button', onclick: () => discardSel(true) }, left ? T('Knock (' + left + ')', 'Kloppen (' + left + ')') : T('Gin!', 'Gin!')));
            } else if (!sel && api.legal().some((m) => m.k)) {
              // you can knock: choose the discard that leaves the least deadwood
              const pickKnock = () => { sel = api.legal().filter((m) => m.k).map((m) => m.d).sort((x, y) => dwOf(hand.filter((c) => c !== x)) - dwOf(hand.filter((c) => c !== y)))[0]; draw(); };
              btns.push(h('button', { class: 'btn gr-knock', type: 'button', onclick: pickKnock }, T('You can knock', 'Je kunt kloppen')));
            }
          }
          actions.replaceChildren(...btns);

          // explanation
          const what = describe(s, seatFixed(info));
          if (open) {
            showPanel(s, seat);
            note.textContent = what;
          } else if (canActNow) {
            const todo = s.phase === 'first' ? T('Take the upcard or pass.', 'Pak de open kaart of pas.')
              : s.phase === 'draw' ? (s.passes >= 2 ? T('Draw from the stock.', 'Pak van de dichte stapel.') : T('Draw from the stock or take the top discard.', 'Pak van de dichte stapel of pak de bovenste afgelegde kaart.'))
                : T('Tap a card and discard it, or knock.', 'Tik een kaart aan en leg hem af, of klop.');
            note.replaceChildren(what ? what + ' ' : '', h('b', null, todo));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, name(s.turn)), T(' is playing…', ' is aan de beurt…'));
        }

        ctx.keys((e) => {
          if (!canAct()) return;
          const k = e.key.toLowerCase(), s = api.state;
          if (k === 'd' && (s.phase === 'draw')) { e.preventDefault(); doMove({ draw: 's' }); }
          else if (k === 't' && (s.phase === 'draw' || s.phase === 'first')) { e.preventDefault(); takeTop(); }
          else if (k === 'k' && s.phase === 'discard' && sel) { e.preventDefault(); discardSel(true); }
        });

        return {
          render(s, info) {
            // the engine draws again when the computer starts thinking: nothing changed, keep the animations running
            if (s === prevS && lastInfo && info.myTurn === lastInfo.myTurn && info.over === lastInfo.over) { lastInfo = info; return; }
            lastInfo = info;
            if (info.over) final = { s, info };
            // a sound for the end of a hand, seen from the player on this device
            if (prevS && prevS !== s && s.res && s.res !== prevS.res && s.res.type !== 'wash' && !prevS.res) {
              const me = seatFixed(info);
              if (me != null && me >= 0) { if (s.res.to === me) ctx.sfx.good(); else ctx.sfx.bad(); }
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* A custom finish: data for levels, stars and achievements, seen from the player on this device. */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => {
      o = Object.assign({}, o);
      const data = collect(ctx, final);
      if (final && final.s.fin) {
        const s = final.s, inf = final.info;
        o.text = T('Final score: ', 'Eindstand: ') + [0, 1].map((p) => inf.players[p].name + ' ' + s.fin[p]).join(' · ');
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    // the practice round: straight against the easy computer, as in a level
    if (ctx.session && ctx.session.tutorial) {
      let mounting = true;
      Object.defineProperty(c, 'mode', { get: () => (mounting ? 'level' : ctx.mode), configurable: true });
      try { return mount0.call(this, root, c); } finally { mounting = false; }
    }
    return mount0.call(this, root, c);
  };
})(window.App);
