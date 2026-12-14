/* Klaverjas (Klaverjassen): the traditional Dutch partnership trick-taking game with 32 cards, for four seats.
   Seats 0 and 2 play together against seats 1 and 3. 1 to 4 people take seats; the computer plays the empty ones.

   Cards are strings: rank + suit ('Ah', '10s', 'Bk'). Suits (Dutch initials): h hearts, r diamonds, s spades,
   k clubs. Ranks: 7, 8, 9, 10, B (jack), V (queen), H (king), A (ace).
   Moves: { trump: 'h' } (choose trump), { pass: true } (bidding, free trump only), { card: 'Ah' }.

   The computer players live inside the rules: after every move by a person, apply() lets the computer seats play until
   a person has to act again. Their choices come from a seeded generator derived from the state, so apply() stays pure
   and deterministic: Nearby, Online, At your pace and replays all see exactly the same game. Every apply() records
   what happened in state.ev, which the view plays back card by card. Hands are hidden in the view only, as in
   js/games/crazy-eights.js: each device shows its own seat's cards. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['h', 'r', 's', 'k'];
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const RANKS = ['7', '8', '9', '10', 'B', 'V', 'H', 'A']; // natural order: runs for roem
  const TR_ORDER = ['7', '8', 'V', 'H', '10', 'A', '9', 'B']; // trump, low → high
  const PL_ORDER = ['7', '8', '9', 'B', 'V', 'H', '10', 'A']; // other suits, low → high
  const TR_PTS = { B: 20, 9: 14, A: 11, 10: 10, H: 4, V: 3, 8: 0, 7: 0 };
  const PL_PTS = { A: 11, 10: 10, H: 4, V: 3, B: 2, 9: 0, 8: 0, 7: 0 };
  const RANK_NAME = { B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer'), A: T('ace', 'aas') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);

  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const showRank = (r) => RANK_SHOW[r] || r;
  const cardName = (c) => T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c)));
  const cardShort = (c) => SUIT_SYM[suit(c)] + showRank(rank(c));
  const pts = (c, tr) => (suit(c) === tr ? TR_PTS : PL_PTS)[rank(c)];
  const str = (c, tr) => (suit(c) === tr ? 10 + TR_ORDER.indexOf(rank(c)) : PL_ORDER.indexOf(rank(c)));
  const partnerOf = (seat) => (seat + 2) % 4;

  /* ---------- options and tune ---------- */
  const LENS = { 4: 4, 8: 8, 16: 16, t1500: 1500 };
  const TUNE = [
    { key: 'last', name: T('Last trick bonus', 'Bonus laatste slag'), desc: T('Extra points for winning the last trick.', 'Extra punten voor wie de laatste slag haalt.'), min: 0, max: 50, step: 10, def: 10, restart: true },
    { key: 'pit', name: T('Pit bonus', 'Bonus voor pit'), desc: T('Extra points for winning all eight tricks.', 'Extra punten voor alle acht slagen.'), min: 0, max: 300, step: 50, def: 100, restart: true },
    { key: 'speed', name: T('Card speed', 'Snelheid kaarten'), desc: T('How fast the computer players lay their cards.', 'Hoe snel de computerspelers hun kaarten leggen.'), min: 0.5, max: 2.5, step: 0.25, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const tuneOf = (o) => ({ last: Number.isFinite(o && o.tune && o.tune.last) ? o.tune.last : 10, pit: Number.isFinite(o && o.tune && o.tune.pit) ? o.tune.pit : 100 });

  /* ---------- deterministic generators ---------- */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, get seed() { return s; } };
  }

  /* ---------- rules: tricks, roem, legal cards ---------- */
  /** Does card x beat card b (already in the trick)? */
  function beats(x, b, tr) {
    if (suit(x) === tr && suit(b) !== tr) return true;
    if (suit(x) === suit(b)) return str(x, tr) > str(b, tr);
    return false;
  }
  /** The entry ({ s, c }) currently winning the trick. */
  function winnerOf(trick, tr) {
    let best = trick[0];
    for (const x of trick) if (beats(x.c, best.c, tr)) best = x;
    return best;
  }
  /** Roem in a set of cards (a trick): runs of three (20) or four (50) in one suit, king and queen of trump (20),
      four of a kind (jacks 200, others 100). Returns { v, items: [[kind, points]] }. */
  function roemOf(cards, tr) {
    const items = [];
    if (cards.length === 4 && cards.every((c) => rank(c) === rank(cards[0]))) {
      items.push(['four', rank(cards[0]) === 'B' ? 200 : 100]);
    } else {
      for (const su of SUITS) {
        const idx = cards.filter((c) => suit(c) === su).map((c) => RANKS.indexOf(rank(c))).sort((a, b) => a - b);
        let run = 1, best = idx.length ? 1 : 0;
        for (let i = 1; i < idx.length; i++) { run = idx[i] === idx[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); }
        if (best >= 4) items.push(['run4', 50]);
        else if (best === 3) items.push(['run3', 20]);
      }
    }
    if (tr && cards.includes('H' + tr) && cards.includes('V' + tr)) items.push(['stuk', 20]);
    return { v: items.reduce((a, x) => a + x[1], 0), items };
  }
  /** The cards seat may play. Follow suit; trump led: overtrump if you can. Void: trump (and overtrump), never
      undertrump unless you only have trumps. Amsterdam: when your partner wins the trick you need not trump. */
  function legalCards(hand, trick, tr, variant, seat) {
    if (!trick.length) return hand.slice();
    const led = suit(trick[0].c);
    const hi = Math.max(-1, ...trick.filter((x) => suit(x.c) === tr).map((x) => str(x.c, tr)));
    const follow = hand.filter((c) => suit(c) === led);
    if (follow.length) {
      if (led !== tr) return follow;
      const over = follow.filter((c) => str(c, tr) > hi);
      return over.length ? over : follow;
    }
    const trumps = hand.filter((c) => suit(c) === tr);
    if (!trumps.length) return hand.slice();
    const higher = trumps.filter((c) => str(c, tr) > hi);
    const others = hand.filter((c) => suit(c) !== tr);
    if (variant === 'ams' && winnerOf(trick, tr).s === partnerOf(seat)) {
      const ok = others.concat(higher);
      return ok.length ? hand.filter((c) => ok.includes(c)) : hand.slice();
    }
    if (higher.length) return higher;
    return others.length ? others : hand.slice();
  }

  const SEATS = { 1: [0, -1, -1, -1], 2: [0, 1, -1, -1], 3: [0, 1, 2, -1], 4: [0, 1, 2, 3] };

  function deal(s) {
    const r = srng(s.seed), deck = DECK.slice();
    for (let j = deck.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [deck[j], deck[x]] = [deck[x], deck[j]]; }
    s.seed = r.seed;
    s.hands = [0, 1, 2, 3].map((p) => deck.slice(p * 8, p * 8 + 8));
  }
  function newRound(s) {
    deal(s);
    s.phase = 'bid'; s.trump = null; s.taker = -1; s.passes = 0;
    s.lead = (s.dealer + 1) % 4; s.act = s.lead;
    s.trick = []; s.hist = []; s.pts = [0, 0]; s.roem = [0, 0]; s.won = [0, 0];
  }
  function matchOver(s) {
    if (s.len >= 100) return (Math.max(...s.tot) >= s.len && s.tot[0] !== s.tot[1]) || s.sheet.length >= 40;
    return s.sheet.length >= s.len;
  }
  function endRound(s) {
    const tk = s.taker % 2, o = 1 - tk, last = s.tn.last;
    const pit = s.won[0] === 8 ? 0 : s.won[1] === 8 ? 1 : -1;
    const roem = s.roem.slice();
    if (pit >= 0) { roem[pit] += s.tn.pit; s.st.pit[pit]++; }
    const P = s.pts[tk] + roem[tk], O = s.pts[o] + roem[o];
    const sc = [0, 0];
    let nat = false;
    if (P > O) { sc[tk] = P; sc[o] = O; } else { nat = true; sc[o] = 152 + last + roem[0] + roem[1]; s.st.nat[tk]++; }
    s.sheet.push({ tk: s.taker, tr: s.trump, p: s.pts.slice(), r: roem, s: sc, nat, pit });
    s.tot[0] += sc[0]; s.tot[1] += sc[1];
    s.ev.push({ k: 'round', i: s.sheet.length - 1 });
    if (matchOver(s)) { s.phase = 'over'; s.ev.push({ k: 'over' }); return; }
    s.dealer = (s.dealer + 1) % 4; s.round++;
    newRound(s);
  }
  /** One decision by the seat to act (a person or a computer). */
  function act(s, seat, m) {
    if (s.phase === 'bid') {
      if (m.pass) { s.passes++; s.ev.push({ k: 'pass', s: seat }); s.act = (seat + 1) % 4; return; }
      s.trump = m.trump; s.taker = seat; s.phase = 'play'; s.act = s.lead;
      s.ev.push({ k: 'trump', s: seat, su: m.trump });
      return;
    }
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(m.card), 1);
    s.trick.push({ s: seat, c: m.card });
    s.ev.push({ k: 'card', s: seat, c: m.card, tr: s.trump, t: s.trick.map((x) => ({ s: x.s, c: x.c })) });
    if (s.trick.length < 4) { s.act = (seat + 1) % 4; return; }
    const w = winnerOf(s.trick, s.trump).s, team = w % 2;
    const cards = s.trick.map((x) => x.c);
    const p = cards.reduce((a, c) => a + pts(c, s.trump), 0);
    const ro = roemOf(cards, s.trump);
    s.hist.push({ l: s.trick[0].s, c: cards, w, r: ro.v });
    s.won[team]++; s.pts[team] += p; s.roem[team] += ro.v;
    s.st.roem[team] = Math.max(s.st.roem[team], ro.v);
    const last = s.hist.length === 8;
    if (last) s.pts[team] += s.tn.last;
    s.ev.push({ k: 'trick', w, tr: s.trump, t: s.trick, r: ro.v, ri: ro.items.map((x) => x[0]), p: p + (last ? s.tn.last : 0), last });
    s.trick = []; s.act = w; s.lead = w;
    if (last) endRound(s);
  }
  function runBots(s) {
    let guard = 0;
    while (s.phase !== 'over' && s.seats[s.act] < 0 && guard++ < 400) act(s, s.act, botMove(s, s.act));
    if (s.phase !== 'over') s.turn = s.seats[s.act];
  }

  /* ---------- the computer players ---------- */
  const BID_W = { B: 45, 9: 32, A: 20, 10: 16, H: 9, V: 8, 8: 5, 7: 4 };
  function suitValue(hand, su) {
    let v = 0, n = 0;
    for (const c of hand) {
      if (suit(c) === su) { n++; v += BID_W[rank(c)]; } else if (rank(c) === 'A') v += 14;
      else if (rank(c) === '10' && hand.includes('A' + suit(c))) v += 8;
    }
    v += Math.max(0, n - 2) * 8;
    if (hand.includes('H' + su) && hand.includes('V' + su)) v += 10;
    return v;
  }
  function botBid(s, seat, r) {
    const hand = s.hands[seat];
    const vals = SUITS.map((su) => suitValue(hand, su));
    let best = 0;
    vals.forEach((v, i) => { if (v > vals[best]) best = i; });
    const mustPlay = s.tm === 'forced' || seat === s.dealer;
    if (s.bot === 0 && r.next() < 0.3) return mustPlay || r.next() < 0.5 ? { trump: SUITS[Math.floor(r.next() * 4)] } : { pass: true };
    if (mustPlay) return { trump: SUITS[best] };
    return vals[best] >= [80, 92, 90][s.bot] ? { trump: SUITS[best] } : { pass: true };
  }
  /** What a seat may fairly know: cards it has not seen, suits other seats are out of, and its partner's signal. */
  function knowledge(s, seat) {
    const out = new Set(s.hands[seat]);
    const voids = [0, 1, 2, 3].map(() => ({}));
    let signal = null;
    const study = (lead, cards) => {
      const led = suit(cards[0]), trick = [];
      cards.forEach((c, k) => {
        const p = (lead + k) % 4;
        out.add(c);
        if (k > 0 && suit(c) !== led) {
          voids[p][led] = true;
          const w = winnerOf(trick, s.trump);
          // no trump on a trick without trumps: out of trumps (with a trump in the trick it only means no higher one)
          if (suit(c) !== s.trump && !trick.some((x) => suit(x.c) === s.trump) && (s.v === 'rot' || w.s !== partnerOf(p))) voids[p][s.trump] = true;
          // a high card thrown on the partner's trick: "I have more of this suit"
          if (p === partnerOf(seat) && w.s === seat && suit(c) !== s.trump && pts(c, s.trump) >= 10) signal = suit(c);
        }
        trick.push({ s: p, c });
      });
    };
    s.hist.forEach((t) => study(t.l, t.c));
    if (s.trick.length) study(s.trick[0].s, s.trick.map((x) => x.c));
    const unseen = DECK.filter((c) => !out.has(c));
    const left = {};
    SUITS.forEach((su) => (left[su] = unseen.filter((c) => suit(c) === su).length));
    return { unseen, voids, left, signal };
  }
  function pickBest(list, val) {
    let best = list[0], bv = -Infinity;
    for (const c of list) { const v = val(c); if (v > bv) { bv = v; best = c; } }
    return best;
  }
  function botPlay(s, seat, r) {
    const lv = s.bot, tr = s.trump, hand = s.hands[seat], trick = s.trick, pos = trick.length;
    const legal = legalCards(hand, trick, tr, s.v, seat);
    if (legal.length === 1) return legal[0];
    if (lv === 0 && r.next() < 0.5) return legal[Math.floor(r.next() * legal.length)];
    if (lv === 1 && r.next() < 0.1) return legal[Math.floor(r.next() * legal.length)];
    const K = knowledge(s, seat);
    const team = seat % 2, partner = partnerOf(seat), mine = s.taker % 2 === team;
    const isTr = (c) => suit(c) === tr;
    const S = (c) => str(c, tr), P = (c) => pts(c, tr);
    const later = [1, 2, 3].slice(0, 3 - pos).map((k) => (seat + k) % 4);
    const top = (c) => !K.unseen.some((u) => suit(u) === suit(c) && S(u) > S(c));
    const cards = trick.map((x) => x.c);
    const roemNow = roemOf(cards, tr).v;
    const roemGain = (c) => roemOf(cards.concat(c), tr).v - roemNow;
    /** Would card c, winning now, stay ahead of the opponents still to play? */
    const holds = (c) => {
      const led = pos === 0 ? suit(c) : suit(trick[0].c);
      const thr = lv >= 2 ? 1 : 0;
      for (const L of later) {
        if (L % 2 === team) continue;
        const v = K.voids[L];
        const higher = K.unseen.some((u) => suit(u) === suit(c) && S(u) > S(c));
        const mayRuff = !v[tr] && (v[led] || K.left[led] <= thr);
        if (suit(c) === led) {
          if (higher && !v[led]) return false;
          if (!isTr(c) && K.unseen.some(isTr) && mayRuff) return false;
        } else if (higher && mayRuff) return false;
      }
      return true;
    };
    if (pos === 0) {
      const trumps = hand.filter(isTr);
      const oppTrumps = K.unseen.some(isTr) && !(K.voids[(seat + 1) % 4][tr] && K.voids[(seat + 3) % 4][tr]);
      if (mine && trumps.length && oppTrumps) {
        const t = trumps.filter(top);
        if (t.length) return pickBest(t, S);
        if (s.taker === seat && trumps.length >= 3 && lv >= 1) return pickBest(trumps, (c) => -S(c));
      }
      const side = hand.filter((c) => !isTr(c));
      const winners = side.filter((c) => top(c) && holds(c));
      if (winners.length) return pickBest(winners, (c) => P(c) + (K.signal === suit(c) ? 3 : 0));
      if (lv >= 2 && K.signal) { const sig = side.filter((c) => suit(c) === K.signal); if (sig.length) return pickBest(sig, (c) => -S(c)); }
      if (side.length) {
        return pickBest(side, (c) => {
          const su = suit(c), bare10 = hand.includes('10' + su) && !hand.includes('A' + su) && K.unseen.includes('A' + su);
          return -(P(c) * 2 + S(c) * 0.3) - (bare10 ? 6 : 0) + (lv >= 2 && K.voids[partner][su] && !K.voids[partner][tr] ? 4 : 0);
        });
      }
      return pickBest(legal, (c) => -S(c));
    }
    const cur = winnerOf(trick, tr);
    const tp = cards.reduce((a, c) => a + P(c), 0);
    const wins = legal.filter((c) => beats(c, cur.c, tr));
    const partnerSafe = cur.s === partner && (pos === 3 || holds(cur.c));
    if (partnerSafe) {
      // smear: give the partner points (and roem), keep the trumps
      return pickBest(legal, (c) => P(c) * 2 + roemGain(c) - (isTr(c) ? S(c) * 1.5 + 8 : 0) - (pos < 3 && top(c) && P(c) >= 10 && lv >= 2 ? 4 : 0));
    }
    if (wins.length) {
      const safe = wins.filter((c) => pos === 3 || holds(c));
      if (safe.length && (tp + roemNow > 0 || pos < 3 || safe.some((c) => !isTr(c)))) return pickBest(safe, (c) => P(c) * 1.5 + roemGain(c) - (isTr(c) ? S(c) : 0));
      if (lv >= 1 && tp >= 14) return pickBest(wins, S);
    }
    // cannot (or should not) win: throw the cheapest card, without giving the opponents roem
    return pickBest(legal, (c) => -(P(c) * 2 + (isTr(c) ? 10 + S(c) : 0) + (lv >= 2 ? roemGain(c) : 0) + (top(c) && !isTr(c) ? 3 : 0)));
  }
  function botMove(s, seat) {
    const r = srng((s.seed ^ Math.imul(s.round + 1, 104729) ^ Math.imul(s.hist.length * 4 + s.trick.length + 1, 7919) ^ Math.imul(seat + 1, 2654435761)) >>> 0);
    if (s.phase === 'bid') return botBid(s, seat, r);
    return { card: botPlay(s, seat, r) };
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));
  const rules = {
    setup(rng, o, n) {
      n = Math.max(1, Math.min(4, n || 1));
      o = o || {};
      const s = {
        n, seats: SEATS[n].slice(),
        v: o.rule === 'rot' ? 'rot' : 'ams', tm: o.trump === 'free' ? 'free' : 'forced',
        len: LENS[o.match] || 16, bot: Math.max(0, Math.min(2, Number.isFinite(+o.bots) && o.bots !== '' && o.bots != null ? +o.bots : 1)),
        tn: tuneOf(o), round: 0, dealer: 3, sheet: [], tot: [0, 0], st: { pit: [0, 0], roem: [0, 0], nat: [0, 0] },
        seed: (rng.int(2147483646) + 1) >>> 0, ev: [], turn: 0,
      };
      newRound(s);
      runBots(s);
      return s;
    },
    moves(s) {
      if (s.phase === 'over') return [];
      if (s.phase === 'bid') {
        const out = SUITS.map((su) => ({ trump: su }));
        if (s.tm === 'free' && s.act !== s.dealer) out.push({ pass: true });
        return out;
      }
      return legalCards(s.hands[s.act], s.trick, s.trump, s.v, s.act).map((c) => ({ card: c }));
    },
    apply(s0, m) {
      const s = clone(s0);
      s.ev = [];
      act(s, s.act, m);
      runBots(s);
      return s;
    },
    result(s) {
      if (s.phase !== 'over') return null;
      if (s.tot[0] === s.tot[1]) return { winner: -1 };
      const w = s.tot[0] > s.tot[1] ? 0 : 1;
      let idx = -1;
      for (let i = 0; i < s.n && idx < 0; i++) if (s.seats.indexOf(i) % 2 === w) idx = i;
      return { winner: idx };
    },
    score: (s, i) => s.tot[s.seats.indexOf(i) % 2],
    ai: (s) => botMove(s, s.act),
    /* for tests and the view */
    _kj: { legalCards, roemOf, winnerOf, pts, botMove, knowledge },
  };

  /* ---------- card drawings: the same deck as Crazy Eights (js/games/crazy-eights.js) ---------- */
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

  /* ---------- computer seats, levels, achievements ---------- */
  const BOTS = [null, ['Pixel', '👾'], ['Robbie', '🦾'], ['Juul', '🤖']];
  const BOT_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'sterke') };
  const LV = [];
  const addLv = (k, bots, rulesV, trump, len) => { for (let i = 0; i < k; i++) LV.push({ bots, rules: rulesV, trump, len }); };
  addLv(4, '0', 'ams', 'forced', '4'); addLv(3, '0', 'ams', 'free', '4'); addLv(3, '0', 'rot', 'forced', '4');
  addLv(3, '1', 'ams', 'forced', '4'); addLv(3, '1', 'rot', 'free', '4'); addLv(4, '1', 'ams', 'free', '8');
  addLv(3, '2', 'ams', 'forced', '4'); addLv(3, '2', 'rot', 'free', '8'); addLv(2, '2', 'rot', 'forced', '8'); addLv(2, '2', 'ams', 'free', '16');
  const RULE_TXT = { ams: T('Amsterdam', 'Amsterdams'), rot: T('Rotterdam', 'Rotterdams') };
  const levels = {
    count: LV.length,
    worlds: [[T('First tricks', 'Eerste slagen'), 1], [T('Club evening', 'Clubavond'), 11], [T('Championship', 'Kampioenschap'), 21]],
    get(n) {
      const L = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { bots: L.bots, rule: L.rules, trump: L.trump, match: L.len },
        goal: T('Win ' + L.len + ' rounds against ' + BOT_TXT[L.bots] + ' computers (' + RULE_TXT[L.rules] + ')', 'Win ' + L.len + ' rondes van ' + BOT_TXT[L.bots] + ' computers (' + RULE_TXT[L.rules] + ')'),
        stars: (r) => (!r.win ? 0 : r.data && r.data.diff >= 150 * +L.len / 2 ? 3 : r.data && r.data.diff >= 50 * +L.len / 2 ? 2 : 1),
      };
    },
  };

  let final = null; // { s, info } of the last finished match, for finish()
  let whenIdle = (fn) => fn(); // set by the view: run fn once the cards on the table have finished moving

  const game = App.registerBoardGame({
    undo: false,
    id: 'klaverjassen',
    name: T('Klaverjas', 'Klaverjassen'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-09',
    changes: [{ by: 'IAMichan', date: '2026-12-12', what: T('Fits a phone on its side.', 'Past op een liggende telefoon.') }],
    desc: T('The Dutch partnership card game: win tricks and roem with your partner.', 'Het Hollandse kaartspel met z\'n vieren: haal slagen en roem samen met je maat.'),
    tags: 'klaverjassen klaverjas kaarten troef roem pit nat amsterdams rotterdams jassen cards trick taking',
    icon: '<rect x="3.5" y="5.5" width="10" height="14" rx="1.8" transform="rotate(-12 8.5 12.5)"/><rect x="10.5" y="4.5" width="10" height="14" rx="1.8" transform="rotate(10 15.5 11.5)"/><circle cx="15.6" cy="9.4" r="1.4"/><circle cx="14.2" cy="11.6" r="1.4"/><circle cx="17" cy="11.6" r="1.4"/><path d="M15.6 12v2.4"/>',
    help: T(
      '<p>Four players, two teams: you and the player <b>opposite</b> you against the other two. 32 cards (7 to ace), eight each. Win tricks with as many points as you can.</p>'
      + '<h3>Trump and the playing team</h3><ul><li><b>Forced</b>: the player to the dealer\'s left must choose trump. That duty moves round the table with every deal.</li>'
      + '<li><b>Free</b>: from the dealer\'s left, everyone in turn chooses a trump suit or passes. If the other three pass, the dealer must choose.</li>'
      + '<li>Whoever chooses trump makes their team the <b>playing team</b>.</li></ul>'
      + '<h3>Playing a trick</h3><ul><li>Follow the suit that was led if you can. Trump led: you must play higher than the highest trump in the trick if you can.</li>'
      + '<li>Can\'t follow? You must trump, and overtrump a trump already in the trick. Never play a lower trump (undertrump) unless you only have trumps left.</li>'
      + '<li><b>Amsterdam</b>: if your partner is winning the trick, you need not trump; you may throw any card (but still no undertrumping).</li>'
      + '<li><b>Rotterdam</b>: you must always trump and overtrump, even over your partner.</li>'
      + '<li>The highest trump wins the trick, otherwise the highest card of the suit led. The winner leads next. Playable cards light up.</li></ul>'
      + '<h3>Points</h3><ul><li>Trump: jack 20, nine 14, ace 11, ten 10, king 4, queen 3, eight and seven 0 (order J 9 A 10 K Q 8 7).</li>'
      + '<li>Other suits: ace 11, ten 10, king 4, queen 3, jack 2, nine, eight, seven 0 (order A 10 K Q J 9 8 7).</li>'
      + '<li>The last trick is worth 10 extra: 162 points in every round.</li></ul>'
      + '<h3>Roem</h3><p>Bonus points for the cards in one trick, for the team that wins it, announced automatically: three in a row of one suit 20, four in a row 50 (in the order 7 8 9 10 J Q K A), king and queen of trump (stuk) 20, four of a kind 100, four jacks 200. Winning all eight tricks (<b>pit</b>) is worth 100 extra.</p>'
      + '<h3>Going nat</h3><p>The playing team must score more than half of all points (cards plus roem). If not, they go <b>nat</b>: they score 0 and the other team gets all 162 points plus all roem.</p>'
      + '<h3>The match</h3><p>Play 4, 8 or 16 rounds, or up to 1500 points. The score sheet (S) shows every round: who chose which trump, the points and the roem. The highest total wins.</p>'
      + '<p>With fewer than four people the computer takes the empty seats. Together on one device, hand the device over when the next person has to play.</p>',
      '<p>Vier spelers, twee teams: jij en je <b>maat</b> tegenover je tegen de andere twee. 32 kaarten (7 tot en met aas), acht per persoon. Haal slagen met zoveel mogelijk punten.</p>'
      + '<h3>Troef en wie er speelt</h3><ul><li><b>Verplicht</b>: wie links van de deler zit, moet troef kiezen. Die plicht schuift elke ronde een plaats door.</li>'
      + '<li><b>Vrij</b>: vanaf links van de deler kiest ieder om de beurt een troefkleur of past. Passen de andere drie, dan moet de deler kiezen.</li>'
      + '<li>Wie troef kiest, maakt zijn team het <b>spelende team</b>.</li></ul>'
      + '<h3>Een slag spelen</h3><ul><li>Beken kleur als je kunt. Wordt troef gevraagd, dan moet je hoger dan de hoogste troef in de slag als je kunt.</li>'
      + '<li>Kun je niet bekennen? Dan moet je troeven, en overtroeven als er al getroefd is. Nooit ondertroeven, tenzij je alleen nog troef hebt.</li>'
      + '<li><b>Amsterdams</b>: heeft je maat de slag, dan hoef je niet te troeven; je mag elke kaart bijspelen (maar niet ondertroeven).</li>'
      + '<li><b>Rotterdams</b>: je moet altijd troeven en overtroeven, ook over je maat heen.</li>'
      + '<li>De hoogste troef wint de slag, anders de hoogste kaart van de gevraagde kleur. Wie de slag haalt, komt uit. Kaarten die je mag spelen, lichten op.</li></ul>'
      + '<h3>Punten</h3><ul><li>Troef: boer 20, negen 14, aas 11, tien 10, heer 4, vrouw 3, acht en zeven 0 (volgorde B 9 A 10 H V 8 7).</li>'
      + '<li>Andere kleuren: aas 11, tien 10, heer 4, vrouw 3, boer 2, negen, acht, zeven 0 (volgorde A 10 H V B 9 8 7).</li>'
      + '<li>De laatste slag telt 10 extra: 162 punten per ronde.</li></ul>'
      + '<h3>Roem</h3><p>Extra punten voor de kaarten in één slag, voor het team dat de slag haalt, vanzelf gemeld: drie op een rij in één kleur 20, vier op een rij 50 (in de volgorde 7 8 9 10 B V H A), heer en vrouw van troef (stuk) 20, vier gelijke 100, vier boeren 200. Alle acht slagen halen (<b>pit</b> of mars) is 100 extra waard.</p>'
      + '<h3>Nat gaan</h3><p>Het spelende team moet meer dan de helft van alle punten halen (kaarten plus roem). Lukt dat niet, dan gaat het <b>nat</b>: het krijgt 0 en de tegenpartij krijgt alle 162 punten plus alle roem.</p>'
      + '<h3>De partij</h3><p>Speel 4, 8 of 16 rondes, of tot 1500 punten. Het scorebriefje (S) toont elke ronde: wie welke troef koos, de punten en de roem. Het hoogste totaal wint.</p>'
      + '<p>Met minder dan vier mensen nemen computers de lege plaatsen. Samen op één toestel geef je het toestel door als de volgende moet spelen.</p>'),
    players: { min: 2, max: 4 },
    options: [
      { key: 'rule', label: T('Rules', 'Regels'), choices: [['ams', T('Amsterdam', 'Amsterdams')], ['rot', T('Rotterdam', 'Rotterdams')]], def: 'ams' },
      { key: 'trump', label: T('Trump', 'Troef'), choices: [['forced', T('Forced', 'Verplicht')], ['free', T('Free', 'Vrij')]], def: 'forced' },
      { key: 'match', label: T('Match', 'Partij'), choices: [['4', T('4 rounds', '4 rondes')], ['8', T('8 rounds', '8 rondes')], ['16', T('16 rounds', '16 rondes')], ['t1500', T('To 1500', 'Tot 1500')]], def: '16' },
      { key: 'bots', label: T('Computers', 'Computers'), choices: [['0', T('Easy', 'Makkelijk')], ['1', T('Normal', 'Normaal')], ['2', T('Strong', 'Sterk')]], def: '1' },
    ],
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a card or a suit', 'Kies een kaart of een kleur') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a card or a suit', 'Tik op een kaart of een kleur'), do: T('Play the card, choose the suit', 'Kaart spelen, kleur kiezen') },
      { keys: 'S', pad: 'Y', touch: T('Tap Score sheet', 'Tik op Scorebriefje'), do: T('Score sheet', 'Scorebriefje') },
    ],
    tutorial: {
      options: { rule: 'ams', trump: 'forced', match: '4', bots: '0' },
      seed: 2026,
      steps: [
        { target: '.kj-table', text: T('You sit at the bottom. The player opposite you is your partner; together you play against the two at the sides.', 'Jij zit onderaan. Wie tegenover je zit, is je maat; samen spelen jullie tegen de twee aan de zijkanten.') },
        { target: '.kj-bid', waitFor: 'trump', text: T('You must choose trump. Pick a suit where you hold the jack or the nine: those are the strongest trumps.', 'Jij moet troef kiezen. Kies een kleur waarvan je de boer of de negen hebt: dat zijn de sterkste troeven.') },
        { target: '.kj-hand', waitFor: 'card', text: T('The cards that light up are the ones you may play. Tap one to play it.', 'De kaarten die oplichten mag je spelen. Tik er een aan om hem te spelen.') },
        { target: '.kj-top', text: T('Roem and points per round go on the score sheet. Your team must score more than half, or you go nat. Good luck!', 'Roem en punten per ronde komen op het scorebriefje. Jullie moeten meer dan de helft halen, anders gaan jullie nat. Succes!') },
      ],
    },
    levels,
    tune: TUNE,
    achievements: [
      { id: 'pit', name: T('First pit', 'Eerste pit'), desc: T('Win all eight tricks in a round.', 'Haal alle acht slagen in één ronde.'), icon: 'starFill', test: (e) => !!(e.data && e.data.pit > 0) },
      { id: 'roem100', name: T('Hundred roem', 'Honderd roem'), desc: T('Win a trick with 100 roem or more.', 'Haal een slag met 100 roem of meer.'), icon: 'crown', test: (e) => !!(e.data && e.data.roem >= 100) },
      { id: 'jacks', name: T('Four jacks', 'Vier boeren'), desc: T('Win a trick with all four jacks: 200 roem.', 'Haal een slag met alle vier de boeren: 200 roem.'), icon: 'medal', test: (e) => !!(e.data && e.data.roem >= 200) },
      { id: 'wet', name: T('Soaked', 'Kletsnat'), desc: T('Make the other team go nat three times in one match.', 'Laat de tegenpartij drie keer nat gaan in één partij.'), icon: 'flame', test: (e) => !!(e.data && e.data.theyNat >= 3) },
      { id: 'dry', name: T('Bone dry', 'Kurkdroog'), desc: T('Win a match of 8 rounds or more without ever going nat.', 'Win een partij van 8 rondes of meer zonder één keer nat te gaan.'), icon: 'bolt', test: (e) => !!(e.data && e.data.won && e.data.rounds >= 8 && e.data.weNat === 0) },
      { id: 'rotterdam', name: T('Port of Rotterdam', 'Haven van Rotterdam'), desc: T('Beat strong computers with Rotterdam rules.', 'Win met Rotterdamse regels van sterke computers.'), icon: 'flag', test: (e) => !!(e.data && e.data.won && e.data.vsBots && e.data.rules === 'rot' && e.data.bots === 2) },
      { id: 'champion', name: T('Club champion', 'Clubkampioen'), desc: T('Win a 16-round match against strong computers.', 'Win een partij van 16 rondes van sterke computers.'), icon: 'trophy', test: (e) => !!(e.data && e.data.won && e.data.vsBots && e.data.bots === 2 && e.data.rounds >= 16) },
    ],
    rules,
    css: `
    .kj { width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .tb-players:has(+ .board-stage .kj), .board-stage:has(.kj) + .g-msg { display: none; }
    .kj-top { display: flex; align-items: center; gap: 8px; width: 100%; flex-wrap: wrap; justify-content: center; }
    .kj-team { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 14px; border: 2px solid var(--line); background: var(--surface); min-width: 0; }
    .kj-team.us { border-color: var(--ink); }
    .kj-team small { color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px; }
    .kj-team b { font-size: 18px; font-variant-numeric: tabular-nums; }
    .kj-info { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
    .kj-info .tr { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 99px; background: #FFFCF3; color: var(--ill-ink); border: 2px solid var(--ill-ink); font-weight: 700; }
    .kj-info .tr.red { color: var(--p-red); }
    .kj-info .tr svg { width: 14px; height: 14px; }
    .kj-table { width: 100%; max-width: 520px; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-rows: auto auto auto; align-items: center; justify-items: center; gap: 4px; padding: 10px 8px; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); outline: 2px solid var(--ill-ink); outline-offset: -2px; }
    .kj-seat { display: flex; flex-direction: column; align-items: center; gap: 3px; color: #F4F1E8; font-size: 12px; min-width: 0; max-width: 100%; text-align: center; }
    .kj-seat.p2 { grid-area: 1 / 2; } .kj-seat.p1 { grid-area: 2 / 1; } .kj-seat.p3 { grid-area: 2 / 3; } .kj-seat.p0 { grid-area: 3 / 2; flex-direction: row; gap: 6px; }
    .kj-seat .av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-size: 18px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); flex: none; transition: box-shadow .2s; }
    .kj-seat .av svg, .kj-seat .av img { width: 26px; height: 26px; }
    .kj-seat.turn .av { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .kj-seat .nm { font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 96px; }
    .kj-seat .tags { display: flex; gap: 3px; justify-content: center; }
    .kj-tag { font-size: 10.5px; font-weight: 700; padding: 0 6px; border-radius: 99px; background: rgba(0,0,0,.28); color: #F4F1E8; line-height: 17px; white-space: nowrap; }
    .kj-tag.play { background: var(--p-yellow); color: var(--ill-ink); }
    .kj-center { grid-area: 2 / 2; position: relative; width: 168px; height: 184px; }
    .kj-slot { position: absolute; left: 50%; top: 50%; }
    .kj-slot .kj-card { position: absolute; transform: translate(-50%, -50%); }
    .kj-slot.p0 { transform: translateY(42px); } .kj-slot.p2 { transform: translateY(-42px); } .kj-slot.p1 { transform: translateX(-52px); } .kj-slot.p3 { transform: translateX(52px); }
    .kj-slot .kj-card.in { animation: kj-in .3s var(--ease); }
    .kj-slot.win .kj-card { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .kj-burst { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 3; padding: 6px 12px; border-radius: 14px; background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(0,0,0,.3); font-weight: 800; font-size: 15px; white-space: nowrap; animation: pop .3s var(--ease); text-align: center; }
    .kj-burst small { display: block; font-size: 11px; font-weight: 650; }
    .kj-card { width: 52px; height: 76px; border-radius: 8px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; user-select: none; flex: none; font-family: var(--font); padding: 0; }
    .kj-card.red { color: var(--p-red); }
    .kj-card .tl, .kj-card .br { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 14px; letter-spacing: -.05em; }
    .kj-card .tl { top: 4px; left: 4px; } .kj-card .br { bottom: 4px; right: 4px; transform: rotate(180deg); }
    .kj-card .su { width: 10px; height: 10px; margin-top: 2px; }
    .kj-card .pip { position: absolute; inset: 0; display: grid; place-items: center; }
    .kj-card .pip .big { width: 40%; height: auto; }
    .kj-card .pip .fig { width: 56%; height: auto; }
    .kj-card.trump::after { content: ""; position: absolute; top: -6px; right: -6px; width: 14px; height: 14px; border-radius: 50%; background: var(--p-yellow); border: 2px solid var(--ill-ink); }
    .kj-mini { display: flex; } .kj-mini i { width: 9px; height: 13px; border-radius: 2px; background: #B83A33; border: 1.5px solid var(--ill-ink); margin-left: -4px; }
    .kj-mini i:first-child { margin-left: 0; }
    .kj-hand { display: flex; justify-content: center; width: 100%; padding: 14px 4px 2px; min-height: 118px; }
    .kj-hand .slot { flex: 0 1 70px; min-width: 0; display: flex; }
    .kj-hand .slot:last-child { flex: none; }
    .kj-hand .kj-card { width: 70px; height: 100px; transition: transform .18s var(--ease), box-shadow .18s, filter .18s; cursor: default; }
    .kj-hand .kj-card .tl, .kj-hand .kj-card .br { font-size: 16px; }
    .kj-hand .kj-card .su { width: 12px; height: 12px; }
    .kj-hand .kj-card.ok { cursor: pointer; transform: translateY(-12px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .kj-hand .kj-card.ok:focus-visible { transform: translateY(-18px) rotate(-1.5deg); }
    @media (hover: hover) { .kj-hand .kj-card.ok:hover { transform: translateY(-18px) rotate(-1.5deg); } }
    .kj-hand.mine .kj-card:disabled { filter: brightness(.88) saturate(.7); }
    .kj-hand .kj-card:disabled { opacity: 1; }
    .kj-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .kj-note b { color: var(--ink); }
    .kj-bid { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    .kj-bid:empty { display: none; }
    .kj-bid .suit { width: 64px; height: 64px; border-radius: 12px; border: 2px solid var(--ill-ink); background: #FFFCF3; box-shadow: 0 3px 0 rgba(35,31,42,.28); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; color: var(--ill-ink); font: inherit; }
    .kj-bid .suit.red { color: var(--p-red); }
    .kj-bid .suit svg { width: 26px; height: 26px; }
    .kj-bid .suit small { font-size: 11px; color: #5B5560; }
    .kj-bid .suit:active { transform: scale(.95); }
    .kj-panel { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 72%, transparent); backdrop-filter: blur(3px); border-radius: 20px; z-index: 6; animation: fade .15s; padding: 8px; }
    .kj-panel > div { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-lg); padding: 16px; display: flex; flex-direction: column; gap: 10px; align-items: center; max-width: 420px; width: 100%; max-height: 100%; overflow: auto; animation: sheet .25s var(--ease); }
    .kj-panel h3 { margin: 0; font-size: 17px; text-align: center; }
    .kj-panel p { margin: 0; color: var(--muted); font-size: 13.5px; text-align: center; }
    .kj-sheet { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; font-size: 14px; }
    .kj-sheet th { font-size: 12.5px; font-weight: 700; padding: 4px 8px; border-bottom: 2px solid var(--ink); }
    .kj-sheet td { padding: 4px 8px; text-align: center; border-bottom: 1px solid var(--line); }
    .kj-sheet td.sc, .kj-sheet th.sc { width: 38%; }
    .kj-sheet .sc + .sc { border-left: 2px solid var(--ink); }
    .kj-sheet td small { display: block; font-size: 11px; color: var(--muted); }
    .kj-sheet td .ro { color: var(--accent); font-weight: 700; }
    .kj-sheet td .nat { display: inline-block; padding: 0 6px; border-radius: 99px; background: var(--surface-2); font-size: 11px; font-weight: 700; color: var(--muted); }
    .kj-sheet td .pit { display: inline-block; padding: 0 6px; border-radius: 99px; background: var(--p-yellow); font-size: 11px; font-weight: 700; color: var(--ill-ink); }
    .kj-sheet td.tr { color: var(--muted); font-size: 12.5px; white-space: nowrap; }
    .kj-sheet td.tr .s { font-size: 15px; color: var(--ink); }
    .kj-sheet td.tr .s.red { color: var(--p-red); }
    .kj-sheet tr.now td { background: color-mix(in srgb, var(--accent) 10%, transparent); }
    .kj-sheet tfoot td { font-weight: 800; font-size: 16px; border-top: 2px solid var(--ink); border-bottom: 0; }
    .kj-sheet-wrap { max-height: 46vh; overflow: auto; width: 100%; }
    .kj-cover { width: 100%; max-width: 420px; padding: 18px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .kj-cover h3 { margin: 0; font-size: 17px; } .kj-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes kj-in { from { opacity: 0; transform: translate(-50%, -50%) scale(.8); } }
    @media (max-width: 420px) {
      .kj-center { width: 150px; height: 170px; }
      .kj-card { width: 46px; height: 68px; }
      .kj-slot.p0 { transform: translateY(38px); } .kj-slot.p2 { transform: translateY(-38px); } .kj-slot.p1 { transform: translateX(-46px); } .kj-slot.p3 { transform: translateX(46px); }
      .kj-hand .kj-card { width: 58px; height: 84px; }
      .kj-hand .slot { flex-basis: 58px; }
      .kj-seat .nm { max-width: 64px; }
      .kj-team small { max-width: 80px; }
    }
    /* a phone on its side (the shell's own fitting steps aside, data-fit-self): the table on the left, scores,
       bidding and your hand beside it */
    @media (orientation: landscape) and (max-height: 600px) {
      .game-main > .stage:has(.kj) { max-width: none; }
      .kj { max-width: none; display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto auto auto 1fr; gap: 6px 16px; align-items: start; }
      .kj > * { grid-column: 2; }
      .kj > .kj-table { grid-column: 1; grid-row: 1 / -1; width: auto; padding: 4px 6px; gap: 2px; }
      .kj-center { width: 150px; height: max(150px, min(220px, 100dvh - 230px)); }
      .kj-hand { flex-wrap: wrap; row-gap: 6px; padding-top: 10px; min-height: 0; }
      .kj-hand .slot { flex: 0 0 auto; }
      .kj-hand .kj-card { width: 56px; height: 80px; }
      .kj-hand .kj-card.ok { transform: translateY(-6px); }
      .kj-hand .kj-card.ok:focus-visible { transform: translateY(-9px) rotate(-1.5deg); }
      @media (hover: hover) { .kj-hand .kj-card.ok:hover { transform: translateY(-9px) rotate(-1.5deg); } }
    }
    @media (prefers-reduced-motion: reduce) { .kj-slot .kj-card.in, .kj-burst { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const wrap = h('div', { class: 'kj', dataset: { fitSelf: '' } });
        const topEl = h('div', { class: 'kj-top' });
        const seatEls = [0, 1, 2, 3].map((p) => h('div', { class: 'kj-seat p' + p }));
        const slots = [0, 1, 2, 3].map((p) => h('div', { class: 'kj-slot p' + p }));
        const center = h('div', { class: 'kj-center', 'aria-label': T('Cards on the table', 'Kaarten op tafel') }, slots);
        const table = h('div', { class: 'kj-table' }, seatEls, center);
        const note = h('div', { class: 'kj-note', 'aria-live': 'polite' });
        const bid = h('div', { class: 'kj-bid' });
        const handEl = h('div', { class: 'kj-hand' });
        wrap.append(topEl, table, note, bid, handEl);
        el.appendChild(wrap);

        let S = null, info = null, prevS = null, viewer = null, shownTrick = null, shownTr = null, winSeat = -1, burst = null;
        const queue = [];
        let busy = false, panel = null, idleFns = [];
        const speed = () => ctx.tune('speed') || 1;
        const D = () => Math.round(520 / speed());
        /** A computer player that lays the next card first takes a moment, like a person choosing a card; the
            spread keeps it from ticking like a clock; the computer pace (Settings) scales it. Automated tests keep the
            short pace. */
        const botNext = () => { const n = queue[0]; return !!(n && n.k === 'card' && S.seats[n.s] < 0) && !navigator.webdriver; };
        const think = () => (botNext() ? (0.5 + Math.random() * 0.9) * App.turnbased.pace.get() : 0);

        /* who sits where */
        const fixedPlayer = () => {
          if (info.localSeat != null) return info.localSeat;
          if (info.replay) return 0;
          const humans = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        /** The table seat whose cards this device shows (null: hand-over between people on one device). */
        function viewSeat() {
          const fp = fixedPlayer();
          if (fp === -1) return -1; // watching
          if (fp != null) return S.seats.indexOf(fp);
          return viewer;
        }
        const bottomSeat = () => { const v = viewSeat(); if (v != null && v >= 0) return v; const actor = S.seats[S.act]; return actor >= 0 ? S.act : 0; };
        const posOf = (seat) => (seat - bottomSeat() + 4) % 4;
        const nameOf = (seat) => { const p = S.seats[seat]; return p >= 0 ? info.players[p].name : BOTS[seat][0]; };
        const avatarOf = (seat) => { const p = S.seats[seat]; return p >= 0 ? info.players[p].avatar : BOTS[seat][1]; };
        const teamName = (t) => { const b = bottomSeat(), mine = viewSeat() != null && viewSeat() >= 0; if (mine && b % 2 === t) return T('Us', 'Wij'); if (mine) return T('Them', 'Zij'); return nameOf(t) + ' & ' + nameOf(t + 2); };
        const teamNames = (t) => nameOf(t) + ' & ' + nameOf(t + 2);

        function cardEl(c, tag) {
          const r = rank(c), su = suit(c), face = 'BVH'.includes(r);
          return h(tag || 'div', { class: 'kj-card' + (red(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: face ? faceSvg(r, su) : suitSvg(su, 'big') }),
            h('span', { class: 'br', html: showRank(r) + suitSvg(su) }));
        }
        const trumpChip = (su) => h('span', { class: 'tr' + (su === 'h' || su === 'r' ? ' red' : ''), 'aria-label': T('Trump: ', 'Troef: ') + SUIT_NAME[su], html: suitSvg(su) + SUIT_NAME[su] });

        function sheetTable(s, now) {
          const rows = s.sheet.map((r, i) => h('tr', { class: i === now ? 'now' : '' },
            h('td', { class: 'tr' }, String(i + 1) + ' ', h('span', { class: 's' + (r.tr === 'h' || r.tr === 'r' ? ' red' : ''), 'aria-label': SUIT_NAME[r.tr] }, SUIT_SYM[r.tr]), ' ', h('small', null, nameOf(r.tk))),
            [0, 1].map((t) => h('td', { class: 'sc' },
              r.nat && r.tk % 2 === t ? h('span', { class: 'nat' }, T('nat', 'nat')) : String(r.s[t]),
              r.r[t] ? h('small', null, h('span', { class: 'ro' }, '+' + r.r[t]), T(' roem', ' roem')) : null,
              r.pit === t ? h('span', { class: 'pit' }, T('pit', 'pit')) : null))));
          return h('div', { class: 'kj-sheet-wrap' }, h('table', { class: 'kj-sheet' },
            h('thead', null, h('tr', null, h('th', null, '#'), h('th', { class: 'sc' }, teamName(0)), h('th', { class: 'sc' }, teamName(1)))),
            h('tbody', null, rows.length ? rows : h('tr', null, h('td', { colspan: 3 }, T('No rounds played yet.', 'Nog geen rondes gespeeld.')))),
            h('tfoot', null, h('tr', null, h('td', null, T('Total', 'Totaal')), h('td', { class: 'sc' }, String(s.tot[0])), h('td', { class: 'sc' }, String(s.tot[1]))))));
        }
        function openSheet() {
          if (!S) return;
          App.modal((close) => [h('h2', null, T('Score sheet', 'Scorebriefje')),
            h('p', { class: 'sub' }, teamNames(0) + T(' against ', ' tegen ') + teamNames(1) + ' · ' + RULE_TXT[S.v]),
            sheetTable(S, S.sheet.length - 1),
            h('div', { class: 'modal-actions' }, h('button', { class: 'btn primary', onclick: close }, T('Close', 'Sluiten')))]);
        }
        ctx.input.on('tertiary', () => { openSheet(); }, { keys: { s: 'tertiary' } });

        function drawTop() {
          const s = S, lenTxt = s.len >= 100 ? T('to ' + s.len, 'tot ' + s.len) : T('round ' + Math.min(s.round + 1, s.len) + ' of ' + s.len, 'ronde ' + Math.min(s.round + 1, s.len) + ' van ' + s.len);
          const b = bottomSeat() % 2;
          const team = (t) => h('div', { class: 'kj-team' + (t === b && viewSeat() != null && viewSeat() >= 0 ? ' us' : '') }, h('small', null, teamName(t)), h('b', null, String(s.tot[t])));
          topEl.replaceChildren(team(b), team(1 - b),
            h('div', { class: 'kj-info' }, lenTxt, s.trump && s.phase === 'play' ? trumpChip(s.trump) : null),
            h('button', { class: 'btn sm', onclick: openSheet, 'aria-keyshortcuts': 's' }, App.icon('pencil'), T('Score sheet', 'Scorebriefje')));
        }
        function drawSeats() {
          const s = S;
          for (let seat = 0; seat < 4; seat++) {
            const p = posOf(seat), e = seatEls[p];
            const tags = [];
            if (seat === s.dealer) tags.push(h('span', { class: 'kj-tag', title: T('Dealer', 'Deler') }, T('dealer', 'deler')));
            if (seat === s.taker && s.phase === 'play') tags.push(h('span', { class: 'kj-tag play' }, T('plays', 'speelt')));
            const left = s.hands[seat].length;
            const av = avatarOf(seat);
            e.className = 'kj-seat p' + p + (!busy && s.phase !== 'over' && s.act === seat ? ' turn' : '');
            e.replaceChildren(h('div', { class: 'av' }, (App.profile.art && App.profile.art(av)) || av || nameOf(seat).charAt(0)),
              h('div', null, h('div', { class: 'nm' }, nameOf(seat)),
                h('div', { class: 'tags' }, tags.length ? tags : null, p !== 0 ? h('span', { class: 'kj-mini', 'aria-label': left + T(' cards', ' kaarten') }, Array.from({ length: Math.min(left, 8) }, () => h('i'))) : null)));
            e.setAttribute('aria-label', nameOf(seat) + (seat % 2 === bottomSeat() % 2 ? T(', your team', ', jouw team') : T(', opponents', ', tegenpartij')));
          }
        }
        function drawTrick(fresh) {
          const t = shownTrick || S.trick, tr = shownTrick ? shownTr : S.trump;
          slots.forEach((sl) => { sl.replaceChildren(); sl.classList.remove('win'); });
          t.forEach((x) => {
            const e = cardEl(x.c);
            if (tr && suit(x.c) === tr) e.classList.add('trump');
            if (fresh && x === t[t.length - 1]) e.classList.add('in');
            slots[posOf(x.s)].append(e);
            if (x.s === winSeat) slots[posOf(x.s)].classList.add('win');
          });
          if (burst) center.append(burst);
        }
        function describe(e) {
          if (e.k === 'pass') return nameOf(e.s) + T(' passes.', ' past.');
          if (e.k === 'trump') return nameOf(e.s) + T(' chooses ', ' kiest ') + SUIT_NAME[e.su] + T(' as trump.', ' als troef.');
          if (e.k === 'card') return nameOf(e.s) + T(' plays ', ' speelt ') + cardShort(e.c) + '.';
          if (e.k === 'trick') return nameOf(e.w) + T(' wins the trick', ' haalt de slag') + ' (' + e.p + (e.r ? ' + ' + e.r + T(' roem', ' roem') : '') + ').';
          return '';
        }
        const ROEM_TXT = { run3: T('three in a row', 'drie op een rij'), run4: T('four in a row', 'vier op een rij'), stuk: T('stuk (K+Q of trump)', 'stuk (H+V troef)'), four: T('four of a kind', 'vier gelijke') };

        function cover(seat) {
          const p = info.players[S.seats[seat]];
          handEl.replaceChildren(h('div', { class: 'kj-cover' },
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = seat; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          bid.replaceChildren();
        }
        function myMove(m) {
          const want = JSON.stringify(m);
          const ok = api.legal().find((x) => JSON.stringify(x) === want);
          if (!ok || busy) return;
          api.move(ok);
          ctx.tutorialStep(m.card ? 'card' : 'trump');
        }

        /** Draw the current state (no cards moving). */
        function draw() {
          const s = S;
          drawTop(); drawSeats(); drawTrick(false);
          const over = s.phase === 'over';
          let seat = viewSeat();
          const actorPlayer = s.seats[s.act];
          if (seat == null) {
            // people share this device: show the hand of whoever has to act, behind a cover
            if (!over && viewer !== s.act) { note.textContent = T('Next: ', 'Volgende: ') + nameOf(s.act) + '.'; return cover(s.act); }
            seat = viewer != null ? viewer : 0;
          }
          const canAct = !busy && !over && info.myTurn && seat === s.act && actorPlayer >= 0;
          const legal = canAct ? api.legal() : [];
          const playable = new Set(legal.filter((m) => m.card).map((m) => m.card));
          // bidding
          bid.replaceChildren();
          if (canAct && s.phase === 'bid') {
            SUITS.forEach((su) => bid.append(h('button', { class: 'suit' + (su === 'h' || su === 'r' ? ' red' : ''), 'aria-label': T('Trump: ', 'Troef: ') + SUIT_NAME[su], onclick: () => myMove({ trump: su }), html: suitSvg(su) + '<small>' + SUIT_NAME[su] + '</small>' })));
            if (legal.some((m) => m.pass)) bid.append(h('button', { class: 'btn', onclick: () => myMove({ pass: true }) }, T('Pass', 'Passen')));
          }
          // hand
          if (seat < 0) handEl.replaceChildren();
          else {
            const tr = s.trump;
            const order = (c) => (suit(c) === tr ? -1 : SUITS.indexOf(suit(c))) * 20 + (tr && suit(c) === tr ? TR_ORDER : PL_ORDER).indexOf(rank(c));
            const hand = s.hands[seat].slice().sort((a, b) => order(a) - order(b));
            handEl.className = 'kj-hand' + (canAct && s.phase === 'play' ? ' mine' : '');
            handEl.setAttribute('aria-label', T('Your cards', 'Jouw kaarten'));
            handEl.replaceChildren(...hand.map((c) => {
              const b = cardEl(c, 'button');
              b.type = 'button';
              b.dataset.c = c;
              if (tr && suit(c) === tr) b.classList.add('trump');
              if (playable.has(c)) { b.classList.add('ok'); b.onclick = () => myMove({ card: c }); } else b.disabled = true;
              return h('div', { class: 'slot' }, b);
            }));
          }
          // what now?
          if (over) {
            const w = s.tot[0] === s.tot[1] ? -1 : s.tot[0] > s.tot[1] ? 0 : 1;
            note.replaceChildren(h('b', null, w < 0 ? T('Draw!', 'Gelijkspel!') : teamNames(w) + T(' win the match!', ' winnen de partij!')), ' ' + s.tot[0] + ' – ' + s.tot[1]);
          } else if (canAct) {
            if (s.phase === 'bid') note.replaceChildren(h('b', null, legal.some((m) => m.pass) ? T('Choose trump or pass.', 'Kies troef of pas.') : T('Choose trump: you must play.', 'Kies troef: jij moet spelen.')));
            else note.replaceChildren(h('b', null, s.trick.length ? T('Your turn: play a card that lights up.', 'Jouw beurt: speel een kaart die oplicht.') : T('Your turn: lead a card.', 'Jouw beurt: kom uit.')));
          } else if (!busy) note.replaceChildren(h('b', null, nameOf(s.act)), s.phase === 'bid' ? T(' is choosing trump…', ' kiest troef…') : T(' is playing…', ' is aan de beurt…'));
          if (!busy && !panel) { const fns = idleFns; idleFns = []; fns.forEach((f) => f()); }
        }

        function roundPanel(i, last) {
          const s = S, r = s.sheet[i];
          const tk = r.tk % 2;
          const lines = [];
          lines.push(h('p', null, nameOf(r.tk) + T(' played in ', ' speelde in ') + SUIT_NAME[r.tr] + '. ' + (r.nat ? T(teamNames(tk) + ' went nat!', teamNames(tk) + ' gaan nat!') : T(teamNames(tk) + ' made it.', teamNames(tk) + ' halen het.')) + (r.pit >= 0 ? ' ' + T('Pit for ' + teamNames(r.pit) + '!', 'Pit voor ' + teamNames(r.pit) + '!') : '')));
          const btn = h('button', { class: 'btn primary', onclick: () => { panel.remove(); panel = null; step(); } }, last ? T('See the result', 'Bekijk de uitslag') : T('Next round', 'Volgende ronde'));
          panel = h('div', { class: 'kj-panel', role: 'dialog', 'aria-label': T('Round ', 'Ronde ') + (i + 1) },
            h('div', null, h('h3', null, T('Round ' + (i + 1) + ' of ', 'Ronde ' + (i + 1) + ' van ') + (s.len >= 100 ? '…' : s.len)), lines, sheetTable(s, i), btn));
          wrap.append(panel);
          setTimeout(() => btn.focus({ preventScroll: true }), 30);
        }

        /** Play the queued events back one by one, then draw the state. */
        function step() {
          if (panel) return;
          const e = queue.shift();
          if (!e) { busy = false; shownTrick = null; winSeat = -1; burst = null; draw(); return; }
          busy = true;
          const quick = App.reducedMotion() ? 0.6 : 1;
          if (e.k === 'card') {
            shownTrick = e.t; shownTr = e.tr; winSeat = -1; burst = null;
            drawTrick(true); drawSeatsLive(e);
            // the card leaves the hand on screen at once, also when the round ends with it
            handEl.querySelectorAll('.kj-card').forEach((x) => { x.disabled = true; x.classList.remove('ok'); if (x.dataset.c === e.c) x.parentNode.remove(); });
            note.textContent = describe(e);
            if (S.seats[e.s] < 0) App.sfx.tap();
            ctx.timeout(step, D() * quick * (1 + think()));
          } else if (e.k === 'trick') {
            shownTrick = e.t; shownTr = e.tr; winSeat = e.w;
            if (e.r) {
              burst = h('div', { class: 'kj-burst', role: 'status' }, T('Roem ', 'Roem ') + e.r + '!', h('small', null, e.ri.map((k) => ROEM_TXT[k]).join(' + ')));
              App.sfx.good();
            }
            drawTrick(false);
            note.textContent = describe(e);
            ctx.timeout(() => { burst = null; shownTrick = []; winSeat = -1; drawTrick(false); const t = think(); if (t) ctx.timeout(step, D() * quick * (t + 0.4)); else step(); }, D() * (e.r ? 2.8 : 1.7) * quick);
          } else if (e.k === 'trump' || e.k === 'pass') {
            note.textContent = describe(e);
            if (e.k === 'trump') App.toast(describe(e));
            drawTop();
            ctx.timeout(step, D() * 1.2 * quick);
          } else if (e.k === 'round') {
            roundPanel(e.i, queue.some((x) => x.k === 'over'));
          } else step();
        }
        function drawSeatsLive(e) {
          seatEls.forEach((x) => x.classList.remove('turn'));
          const nxt = (e.s + 1) % 4;
          if (e.t.length < 4) seatEls[posOf(nxt)].classList.add('turn');
        }

        whenIdle = (fn) => { if (!busy && !panel && !queue.length) fn(); else idleFns.push(fn); };
        ctx.cleanup(() => { whenIdle = (fn) => fn(); });

        return {
          render(s, i) {
            const first = !S;
            S = s; info = i;
            if (i.over) final = { s, info: i };
            if (!first && prevS !== s && s.ev && s.ev.length && !i.replay) {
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
     device' with one person, the computer seats live in the rules. finish() looks at the result from the person's
     team and waits until the last cards have been played on screen. */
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
        const tie = s.tot[0] === s.tot[1], wt = s.tot[0] > s.tot[1] ? 0 : 1;
        const names = (t) => [t, t + 2].map((seat) => (s.seats[seat] >= 0 ? inf.players[s.seats[seat]].name : BOTS[seat][0])).join(' & ');
        o.text = T('Final score ', 'Eindstand ') + s.tot[0] + ' – ' + s.tot[1] + ' (' + names(0) + T(' against ', ' tegen ') + names(1) + ')';
        if (meP != null && meP >= 0) {
          const mt = s.seats.indexOf(meP) % 2;
          const won = !tie && wt === mt;
          o.win = tie ? undefined : won;
          o.title = tie ? T('Draw', 'Gelijkspel') : won ? T('You won!', 'Gewonnen!') : T('You lost', 'Verloren');
          if (ctx.mode === 'solo' || ctx.mode === 'level') o.winner = tie ? -1 : won ? 0 : -1;
          o.data = { won, vsBots: s.n === 1, rules: s.v, bots: s.bot, rounds: s.sheet.length, diff: s.tot[mt] - s.tot[1 - mt], pit: s.st.pit[mt], roem: s.st.roem[mt], weNat: s.st.nat[mt], theyNat: s.st.nat[1 - mt] };
          if (won && s.n === 1 && !ctx.sandbox && ctx.mode !== 'level') App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
        } else {
          o.title = tie ? T('Draw', 'Gelijkspel') : names(wt) + T(' win!', ' winnen!');
          o.data = { won: false, rounds: s.sheet.length };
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
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against the computer', 'Tegen de computer')), h('small', null, T('You and a computer partner against two computers', 'Jij en een computermaat tegen twee computers'))), icon('arrowR', 'chev'));
        first.replaceWith(btn);
      }
    }
    return out;
  };
})(window.App);
