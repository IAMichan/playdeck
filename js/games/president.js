/* President: the shedding card game for 3 to 6 seats with one 52-card deck (optionally two jokers), dealt out.
   Cards rank 3 (low) … 10, J, Q, K, A, 2 (high); jokers are the highest and, by default, wild.

   Cards are strings: rank + suit ('3k', '10h', 'As') or a joker ('X1', 'X2'). Suits (Dutch initials, as in the other
   card games): k clubs, r diamonds, h hearts, s spades. Ranks: 3-10, B (jack), V (queen), H (king), A (ace), 2.
   Moves: { play: ['7k', '7h'] } (cards in deck order), { pass: true }, { give: ['3k', '4r'] } (cards handed back
   during the exchange at the start of a round).

   The leader plays a single, pair, three or four of a kind; the next players must play the same number of cards of a
   higher value, or pass (and then sit out until the pile is cleared). When nobody else can or will play, the last
   player clears the pile and leads. A 2 or a joker (and, by default, four of a kind) clears the pile at once and the
   same player leads again. The first to run out of cards is President, then Vice-President, …, the last is the
   Peasant. From the second round the Peasant hands their two best cards to the President, who gives two cards of
   their choice back (Vice-President and Servant swap one).

   As in js/games/hearts.js the computer seats live inside the rules: after every move by a person, apply() lets the
   computer seats act until a person has to act again, with a seeded generator derived from the state. So apply()
   stays pure and Nearby, Online, At your pace and replays all see the same game. Every apply() records what happened
   in state.ev, which the view plays back card by card. Hands are hidden in the view only. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['k', 'r', 'h', 's']; // order within a value: clubs, diamonds, hearts, spades
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A', '2'];
  const RANK_NAME = { B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer'), A: T('ace', 'aas') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const JOKER = 13; // value of a joker (above the 2)
  const TWO = 12;
  const DECK = [];
  for (const r of RANKS) for (const su of SUITS) DECK.push(r + su);

  const isJoker = (c) => c[0] === 'X';
  const rank = (c) => (isJoker(c) ? 'X' : c.slice(0, -1));
  const suit = (c) => (isJoker(c) ? null : c.slice(-1));
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const rv = (c) => (isJoker(c) ? JOKER : RANKS.indexOf(rank(c)));
  const ord = (c) => (isJoker(c) ? 100 + +c.slice(1) : DECK.indexOf(c));
  const byDeck = (a, b) => ord(a) - ord(b);
  const showRank = (r) => RANK_SHOW[r] || r;
  const valueName = (v) => (v === JOKER ? 'joker' : showRank(RANKS[v]));
  const cardName = (c) => (isJoker(c) ? 'joker' : T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c))));
  const cardShort = (c) => (isJoker(c) ? '★' : SUIT_SYM[suit(c)] + showRank(rank(c)));

  /* ---------- options and tune ---------- */
  const TUNE = [
    { key: 'wild', name: T('Wild jokers', 'Jokers als wildcard'), desc: T('1: a joker may stand in for any value in a pair or more. 0: a joker only counts as itself, the highest card.', '1: een joker mag elke waarde aanvullen in een paar of meer. 0: een joker telt alleen als zichzelf, de hoogste kaart.'), min: 0, max: 1, step: 1, def: 1, restart: true },
    { key: 'quad', name: T('Four of a kind clears', 'Carré ruimt op'), desc: T('1: four of a kind clears the pile, like a 2. 0: it does not.', '1: vier dezelfde ruimen de stapel op, net als een 2. 0: niet.'), min: 0, max: 1, step: 1, def: 1, restart: true },
    { key: 'swap', name: T('Cards to exchange', 'Kaarten ruilen'), desc: T('How many cards the Peasant and the President swap from the second round (the Servant and the Vice-President one fewer).', 'Hoeveel kaarten de Boer en de President ruilen vanaf de tweede ronde (de Knecht en de Vicepresident één minder).'), min: 0, max: 3, step: 1, def: 2, restart: true },
    { key: 'speed', name: T('Card speed', 'Snelheid kaarten'), desc: T('How fast the computer players lay their cards.', 'Hoe snel de computerspelers hun kaarten leggen.'), min: 0.5, max: 2.5, step: 0.25, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const tuneOf = (o) => {
    const t = (o && o.tune) || {};
    const num = (k, d, lo, hi) => (Number.isFinite(t[k]) ? Math.max(lo, Math.min(hi, Math.round(t[k]))) : d);
    return { wild: num('wild', 1, 0, 1), quad: num('quad', 1, 0, 1), swap: num('swap', 2, 0, 3) };
  };

  /* ---------- deterministic generator ---------- */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, get seed() { return s; } };
  }

  /* ---------- combinations ---------- */
  /** { n, r } for a set of cards (n cards of value r), or null when they don't form a set. Jokers fill in for the
      value of the other cards when wild; jokers alone are a set of value JOKER. At most four cards. */
  function comboOf(cards, wild) {
    if (!cards || !cards.length || cards.length > 4) return null;
    const nat = cards.filter((c) => !isJoker(c));
    if (!nat.length) return { n: cards.length, r: JOKER };
    const r = rv(nat[0]);
    if (nat.some((c) => rv(c) !== r)) return null;
    if (nat.length < cards.length && !wild) return null;
    return { n: cards.length, r };
  }
  /** Does combo a beat what lies on the pile (null: an empty pile, anything goes)? */
  const beats = (a, top) => !!a && (!top || (a.n === top.n && a.r > top.r));
  /** Does this combo clear the pile at once? A 2, a joker or (with the tune value) four of a kind. */
  const clears = (cb, quad) => cb.r >= TWO || (!!quad && cb.n === 4);
  function subsets(list, k) {
    const out = [];
    const rec = (start, acc) => {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (let i = start; i <= list.length - (k - acc.length); i++) { acc.push(list[i]); rec(i + 1, acc); acc.pop(); }
    };
    rec(0, []);
    return out;
  }
  /** Every legal set from a hand on top of `top` (null when leading). Jokers are always the lowest-numbered ones, so
      each play appears once; cards in deck order. */
  function playsFrom(hand, top, wild) {
    const out = [];
    const jokers = hand.filter(isJoker).sort(byDeck);
    const groups = {};
    hand.forEach((c) => { if (!isJoker(c)) (groups[rv(c)] = groups[rv(c)] || []).push(c); });
    const sizes = top ? [top.n] : [1, 2, 3, 4];
    Object.keys(groups).map(Number).sort((a, b) => a - b).forEach((r) => {
      if (top && r <= top.r) return;
      const g = groups[r].sort(byDeck);
      for (const n of sizes) {
        const maxU = wild ? Math.min(jokers.length, n - 1) : 0;
        for (let u = 0; u <= maxU; u++) {
          const k = n - u;
          if (k < 1 || k > g.length) continue;
          subsets(g, k).forEach((sub) => out.push(sub.concat(jokers.slice(0, u))));
        }
      }
    });
    if (jokers.length && (!top || top.r < JOKER)) for (const n of sizes) if (n <= jokers.length) out.push(jokers.slice(0, n));
    return out.map((cs) => cs.sort(byDeck));
  }
  /** The same selection as the canonical move: jokers become the lowest-numbered jokers in the hand. */
  function canonical(sel, hand) {
    const nat = sel.filter((c) => !isJoker(c));
    const u = sel.length - nat.length;
    return nat.concat(hand.filter(isJoker).sort(byDeck).slice(0, u)).sort(byDeck);
  }

  /* ---------- titles and points ---------- */
  /** Title key for a finishing place (0 = first out) at a table of `size` seats. */
  function titleKey(place, size) {
    if (place === 0) return 'pres';
    if (place === size - 1) return 'peas';
    if (size >= 4 && place === 1) return 'vice';
    if (size >= 4 && place === size - 2) return 'serv';
    return 'cit';
  }
  const TITLES = { pres: T('President', 'President'), vice: T('Vice-President', 'Vicepresident'), cit: T('Citizen', 'Burger'), serv: T('Servant', 'Knecht'), peas: T('Peasant', 'Boer') };
  const placePoints = (place, size) => size - 1 - place;

  /* ---------- rules ---------- */
  const zeros = (n, v) => Array.from({ length: n }, () => (v === undefined ? 0 : v));
  const isOut = (s, seat) => s.out.includes(seat);
  const activeSeats = (s) => zeros(s.size).map((_, i) => i).filter((i) => !isOut(s, i));
  const topCombo = (s) => (s.pile.length ? comboOf(s.pile[s.pile.length - 1].c, s.tn.wild) : null);
  function nextActive(s, from) {
    for (let i = 1; i <= s.size; i++) { const q = (from + i) % s.size; if (!isOut(s, q)) return q; }
    return from;
  }
  /** Record an event together with what the table looks like right after it, so the view can play it back. */
  function ev(s, e) {
    e.t = s.pile.map((x) => ({ s: x.s, c: x.c.slice() }));
    e.n = s.hands.map((hd) => hd.length);
    e.ps = s.passed.slice();
    e.o = s.out.slice();
    s.ev.push(e);
    return e;
  }

  function deal(s) {
    const r = srng(s.seed), deck = DECK.slice();
    for (let k = 1; k <= s.jokers; k++) deck.push('X' + k);
    for (let j = deck.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [deck[j], deck[x]] = [deck[x], deck[j]]; }
    s.seed = r.seed;
    s.hands = zeros(s.size).map((_, p) => deck.filter((_, i) => i % s.size === p).sort(byDeck));
  }
  function startPlay(s) {
    s.phase = 'play';
    s.swaps = [];
    if (!s.sheet.length) {
      const holder = s.hands.findIndex((hd) => hd.includes('3k'));
      s.act = Math.max(holder, 0);
    } else {
      const prev = s.sheet[s.sheet.length - 1].order;
      s.act = prev[prev.length - 1]; // the Peasant leads
    }
  }
  function newRound(s) {
    deal(s);
    s.pile = []; s.last = -1; s.passed = zeros(s.size, false); s.out = []; s.got = zeros(s.size, null);
    ev(s, { k: 'deal', r: s.round });
    const prev = s.sheet.length ? s.sheet[s.sheet.length - 1].order : null;
    if (prev && s.tn.swap > 0) {
      const pairs = [{ hi: prev[0], lo: prev[s.size - 1], k: s.tn.swap }];
      if (s.size >= 4 && s.tn.swap >= 2) pairs.push({ hi: prev[1], lo: prev[s.size - 2], k: s.tn.swap - 1 });
      pairs.forEach((p) => {
        // the lower title hands over their best cards, no choice
        const best = s.hands[p.lo].slice().sort((a, b) => ord(b) - ord(a)).slice(0, p.k).sort(byDeck);
        s.hands[p.lo] = s.hands[p.lo].filter((c) => !best.includes(c));
        s.hands[p.hi] = s.hands[p.hi].concat(best).sort(byDeck);
        s.got[p.hi] = best;
        ev(s, { k: 'tribute', f: p.lo, to: p.hi, c: best });
      });
      s.swaps = pairs.map((p) => ({ f: p.hi, to: p.lo, k: p.k }));
      s.phase = 'swap';
      s.act = s.swaps[0].f;
      return;
    }
    startPlay(s);
  }
  function clearPile(s, w) {
    s.pile = []; s.last = -1; s.passed = zeros(s.size, false);
    s.act = isOut(s, w) ? nextActive(s, w) : w;
    ev(s, { k: 'clear', s: w, lead: s.act });
  }
  /** The next seat that may still play in this trick; when there is none, the last player takes the pile. */
  function advance(s, from) {
    for (let i = 1; i < s.size; i++) {
      const q = (from + i) % s.size;
      if (!isOut(s, q) && !s.passed[q] && q !== s.last) { s.act = q; return; }
    }
    clearPile(s, s.last);
  }
  function endRound(s) {
    activeSeats(s).forEach((seat) => s.out.push(seat));
    const order = s.out.slice();
    const pts = zeros(s.size);
    order.forEach((seat, place) => { pts[seat] = placePoints(place, s.size); });
    s.sheet.push({ order, pts });
    for (let i = 0; i < s.size; i++) s.tot[i] += pts[i];
    s.st.pres[order[0]]++;
    s.st.peas[order[s.size - 1]]++;
    ev(s, { k: 'round', i: s.sheet.length - 1 });
    if (s.sheet.length >= s.rounds) { s.phase = 'over'; ev(s, { k: 'over' }); return; }
    s.round++;
    newRound(s);
  }
  /** One decision by the seat to act (a person or a computer). */
  function act(s, seat, m) {
    if (s.phase === 'swap') {
      const sw = s.swaps.shift();
      const give = m.give.slice();
      s.hands[seat] = s.hands[seat].filter((c) => !give.includes(c));
      s.hands[sw.to] = s.hands[sw.to].concat(give).sort(byDeck);
      s.got[sw.to] = give;
      ev(s, { k: 'give', f: seat, to: sw.to, c: give });
      if (s.swaps.length) s.act = s.swaps[0].f; else startPlay(s);
      return;
    }
    if (m.pass) {
      s.passed[seat] = true;
      ev(s, { k: 'pass', s: seat });
      advance(s, seat);
      return;
    }
    const cards = m.play.slice();
    s.hands[seat] = s.hands[seat].filter((c) => !cards.includes(c));
    if (s.got.some(Boolean)) s.got = zeros(s.size, null); // received cards are only marked until the first play
    const cb = comboOf(cards, s.tn.wild);
    s.pile.push({ s: seat, c: cards });
    s.last = seat;
    const clr = clears(cb, s.tn.quad);
    if (clr) s.st.clears[seat]++;
    ev(s, { k: 'play', s: seat, c: cards, clr });
    if (!s.hands[seat].length) {
      s.out.push(seat);
      ev(s, { k: 'out', s: seat, p: s.out.length - 1 });
    }
    if (activeSeats(s).length <= 1) { endRound(s); return; }
    if (clr) { clearPile(s, seat); return; }
    advance(s, seat);
  }
  function runBots(s) {
    let guard = 0;
    while (s.phase !== 'over' && s.seats[s.act] < 0 && guard++ < 3000) act(s, s.act, botMove(s, s.act));
    if (s.phase !== 'over') s.turn = s.seats[s.act];
  }

  /* ---------- the computer players ---------- */
  function legalMoves(s) {
    if (s.phase === 'over') return [];
    const hand = s.hands[s.act];
    if (s.phase === 'swap') return subsets(hand.slice().sort(byDeck), s.swaps[0].k).map((c) => ({ give: c }));
    const out = playsFrom(hand, topCombo(s), s.tn.wild).map((c) => ({ play: c }));
    if (s.pile.length) out.push({ pass: true });
    return out;
  }
  const groupCount = (cards) => new Set(cards.map((c) => (isJoker(c) ? JOKER : rv(c)))).size;
  function botMove(s, seat) {
    const r = srng((s.seed ^ Math.imul(s.round + 1, 104729) ^ Math.imul(s.pile.length * 7 + s.out.length * 131 + s.hands[seat].length + 1, 7919) ^ Math.imul(seat + 1, 2654435761)) >>> 0);
    const lv = s.bot, hand = s.hands[seat];
    if (s.phase === 'swap') {
      const k = s.swaps[0].k;
      if (lv === 0 && r.next() < 0.5) {
        const pool = hand.slice(), give = [];
        while (give.length < k) give.push(pool.splice(Math.floor(r.next() * pool.length), 1)[0]);
        return { give: give.sort(byDeck) };
      }
      // give the lowest cards, at a higher level preferably loose ones that don't belong to a set
      const cnt = {};
      hand.forEach((c) => { cnt[rv(c)] = (cnt[rv(c)] || 0) + 1; });
      const cost = (c) => rv(c) * 2 + (lv >= 2 && cnt[rv(c)] > 1 ? 5 : 0) + (isJoker(c) ? 100 : 0);
      return { give: hand.slice().sort((a, b) => cost(a) - cost(b) || byDeck(a, b)).slice(0, k).sort(byDeck) };
    }
    const ms = legalMoves(s);
    const plays = ms.filter((m) => m.play);
    const canPass = ms.some((m) => m.pass);
    if (!plays.length) return { pass: true };
    if (lv === 0) {
      if (canPass && r.next() < 0.2) return { pass: true };
      if (r.next() < 0.45) return plays[Math.floor(r.next() * plays.length)];
    }
    const cnt = {};
    hand.forEach((c) => { if (!isJoker(c)) cnt[rv(c)] = (cnt[rv(c)] || 0) + 1; });
    const groups = groupCount(hand);
    const leading = !s.pile.length;
    const others = activeSeats(s).filter((q) => q !== seat).map((q) => s.hands[q].length);
    const danger = others.length && Math.min(...others) <= 2;
    const value = (cards) => {
      const cb = comboOf(cards, s.tn.wild);
      const jk = cards.filter(isJoker).length, nat = cards.length - jk;
      const rest = hand.filter((c) => !cards.includes(c));
      if (!rest.length) return 1e4; // go out
      let v = -cb.r * 2;
      v -= jk * 14; // keep the jokers
      if (nat && cnt[cb.r] > nat) v -= (cnt[cb.r] - nat) * 5; // don't break up a set
      if (cb.r >= TWO) v -= danger ? 2 : 12; // save the 2s, unless someone is about to go out
      if (leading) v += cards.length * 3;
      // a clearing set that leaves one set: you lead again and go out with it
      if (clears(cb, s.tn.quad) && groupCount(rest) <= 1) v += lv >= 1 ? 80 : 20;
      if (lv >= 2 && rest.length && groupCount(rest) === 1 && !leading) v += 10;
      return v + r.next() * (lv === 1 ? 4 : 1);
    };
    let best = plays[0], bv = -Infinity;
    for (const m of plays) { const v = value(m.play); if (v > bv) { bv = v; best = m; } }
    if (canPass && lv >= 1 && bv < 1e4) {
      const cb = comboOf(best.play, s.tn.wild);
      const jk = best.play.filter(isJoker).length;
      if (cb.r >= TWO && hand.length > 4 && groups > 2 && !danger && r.next() < (lv === 2 ? 0.85 : 0.6)) return { pass: true };
      if (jk && hand.length > 3 && !danger) return { pass: true };
      if (lv === 2 && bv < -34 && hand.length > 5 && !danger) return { pass: true };
    }
    return best;
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));
  const rules = {
    setup(rng, o, n) {
      o = o || {};
      n = Math.max(1, Math.min(6, n || 1));
      const size = Math.max(n, Math.max(3, Math.min(6, +o.table || 4)));
      const s = {
        n, size, seats: zeros(size).map((_, i) => (i < n ? i : -1)),
        rounds: +o.rounds === 5 ? 5 : +o.rounds === 1 ? 1 : 3,
        jokers: +o.jokers === 2 ? 2 : 0,
        bot: Math.max(0, Math.min(2, o.bots != null && o.bots !== '' && Number.isFinite(+o.bots) ? +o.bots : 1)),
        tn: tuneOf(o), round: 0, sheet: [], tot: zeros(size),
        st: { pres: zeros(size), peas: zeros(size), clears: zeros(size) },
        seed: (rng.int(2147483646) + 1) >>> 0, ev: [], turn: 0, swaps: [],
      };
      newRound(s);
      runBots(s);
      return s;
    },
    moves: (s) => legalMoves(s),
    apply(s0, m) {
      const s = clone(s0);
      s.ev = [];
      act(s, s.act, m);
      runBots(s);
      return s;
    },
    result(s) {
      if (s.phase !== 'over') return null;
      const w = standings(s)[0];
      return { winner: s.seats[w] >= 0 ? s.seats[w] : -1 };
    },
    score: (s, i) => s.tot[s.seats.indexOf(i)] || 0,
    points: (s, i) => s.tot[s.seats.indexOf(i)] || 0,
    ai: (s) => botMove(s, s.act),
    /* for tests */
    _pr: { comboOf, beats, clears, playsFrom, canonical, titleKey, placePoints, botMove, standings: (s) => standings(s), act, endRound, TITLES },
  };
  /** Seats from first to last in the match: most points, then the better place in the last round. */
  function standings(s) {
    const last = s.sheet.length ? s.sheet[s.sheet.length - 1].order : [];
    return zeros(s.size).map((_, i) => i).sort((a, b) => s.tot[b] - s.tot[a] || last.indexOf(a) - last.indexOf(b));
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
    const joker = r === 'X', isRed = su === 'h' || su === 'r';
    const tint = joker ? '#EFE6FA' : isRed ? '#FBE3DC' : '#E1E8F4';
    const body = joker ? '#7B5CC8' : isRed ? '#D6453D' : '#22324F';
    const st = ' stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"';
    let back = '', top = '';
    if (r === 'V') back = '<path d="M9.5 34c-1.5-12 3-19 10.5-19s12 7 10.5 19c-2 1.5-4 1.5-5 0V26c-2.5-1-4.5-2.5-5.5-4.5-1 2-3 3.5-5.5 4.5v8c-1 1.5-3 1.5-5 0z" fill="#9A5530"' + st + '/>';
    if (r === 'H') top = '<path d="M13 30c.5 6 3.5 8.5 7 8.5s6.5-2.5 7-8.5c-2 1.8-4.3 2.4-7 2.4s-5-.6-7-2.4z" fill="#F6EBD3"' + st + '/><path d="M17 30.6q3-1.6 6 0" fill="none" stroke="' + INK + '" stroke-width="1.2" stroke-linecap="round"/>'
      + '<path d="M11.8 19.5l.8-9.5 3.9 4.6L20 8l3.5 6.6 3.9-4.6.8 9.5z" fill="#F2C641"' + st + '/><circle cx="20" cy="15.5" r="1.3" fill="#D6453D"/>';
    if (r === 'V') top = '<path d="M14.5 18.5l1.6-3.6 2.4 1.8L20 13l1.5 3.7 2.4-1.8 1.6 3.6z" fill="#F2C641"' + st + '/>';
    if (r === 'B') top = '<path d="M11.4 23.5c-.4-6.5 3.6-10 8.6-10s9 3.5 8.6 10c-2.6-1.4-5.5-2-8.6-2s-6 .6-8.6 2z" fill="#4E9F5E"' + st + '/><path d="M26.5 16c3-4.5 6.5-6 9-5-2 1.5-4.5 4-6.5 7.5z" fill="#F2C641"' + st + '/>';
    if (joker) top = '<path d="M12 22.5L6 10.5l9 4.5L20 6l5 9 9-4.5-6 12z" fill="#7B5CC8"' + st + '/><path d="M20 6l5 9 9-4.5-6 12h-8z" fill="#F2C641"' + st + '/><circle cx="6" cy="10.5" r="2" fill="#F2C641"' + st + '/><circle cx="34" cy="10.5" r="2" fill="#7B5CC8"' + st + '/><circle cx="20" cy="5.5" r="2" fill="#E0679A"' + st + '/>';
    const chest = joker ? '<circle cx="20" cy="46" r="2.4" fill="#F2C641"' + st + '/>' : '<g transform="translate(16.4 42.5) scale(.3)" fill="' + (isRed ? '#FBE3DC' : '#F6EBD3') + '">' + SUIT_SVG[su] + '</g>';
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
  const BOTS = [['Ada', '🦉'], ['Bo', '🦊'], ['Pixel', '👾'], ['Robbie', '🦾'], ['Juul', '🐙'], ['Kiki', '🐼']];
  const BOT_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('strong', 'sterke') };
  const LV = [];
  const addLv = (k, bots, table, rounds, need) => { for (let i = 0; i < k; i++) LV.push({ bots, table, rounds, need }); };
  addLv(4, '0', '4', '3', 'top2'); addLv(4, '0', '4', '3', 'win'); addLv(4, '1', '4', '3', 'top2'); addLv(4, '1', '5', '3', 'win');
  addLv(4, '1', '4', '5', 'win'); addLv(4, '2', '5', '3', 'top2'); addLv(3, '2', '6', '3', 'win'); addLv(3, '2', '6', '5', 'win');
  const levels = {
    count: LV.length,
    worlds: [[T('First rounds', 'Eerste rondes'), 1], [T('Elections', 'Verkiezingen'), 9], [T('Head of state', 'Staatshoofd'), 21]],
    get(n) {
      const L = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = T((+L.table - 1) + ' ' + BOT_TXT[L.bots] + ' computers, ' + L.rounds + ' rounds', (+L.table - 1) + ' ' + BOT_TXT[L.bots] + ' computers, ' + L.rounds + ' rondes');
      const c = {
        options: { bots: L.bots, table: L.table, rounds: L.rounds, jokers: '0', ai: L.bots },
        goal: (L.need === 'top2' ? T('Finish in the top two against ', 'Eindig bij de eerste twee tegen ') : T('Win against ', 'Win van ')) + who,
        stars: (r) => (!r.win && !(r.data && r.data.rank <= 2) ? 0 : !r.win ? 1 : r.data && r.data.pres >= 2 ? 3 : 2),
        starsText: T('Three stars: win and be President in at least two rounds.', 'Drie sterren: win en word minstens twee rondes President.'),
      };
      if (L.need === 'top2') c.pass = (r) => !!(r.win || (r.data && r.data.rank <= 2));
      return c;
    },
  };

  let final = null; // { s, info } of the last finished match, for finish()
  let whenIdle = (fn) => fn(); // set by the view: run fn once the cards on the table have finished moving

  const game = App.registerBoardGame({
    undo: false,
    id: 'president',
    name: T('President', 'President'),
    cat: 'cards',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-13', // the day the game was added
    desc: T('Get rid of your cards first and become President. Last one out is the Peasant and hands over their best cards.', 'Raak als eerste je kaarten kwijt en word President. Wie als laatste overblijft is de Boer en levert zijn beste kaarten in.'),
    tags: 'president klootzakken kaarten scum asshole tycoon daifugo shedding cards',
    icon: '<rect x="3.5" y="8" width="9.5" height="13" rx="1.8" transform="rotate(-10 8.2 14.5)"/><rect x="11" y="8" width="9.5" height="13" rx="1.8" transform="rotate(10 15.8 14.5)"/><path d="M7 7l1.2-4 2.5 2.2L12 2l1.3 3.2L15.8 3 17 7z"/>',
    // illustrated tile (viewBox 0 0 48 48): two fanned cards under a golden crown
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>'
      + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41.5" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>'
      + '<g transform="rotate(-13 18 30)"><rect x="10.5" y="18" width="15" height="22" rx="2.6" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/>'
      + '<path d="M18 34.5c-3.2-2.4-4.4-3.9-4.4-5.6 0-1.3 1-2.3 2.3-2.3.9 0 1.6.5 2.1 1.3.5-.8 1.2-1.3 2.1-1.3 1.3 0 2.3 1 2.3 2.3 0 1.7-1.2 3.2-4.4 5.6z" fill="#D6453D" stroke="#231F2A" stroke-width="1.5" stroke-linejoin="round"/></g>'
      + '<g transform="rotate(13 30 30)"><rect x="22.5" y="18" width="15" height="22" rx="2.6" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/>'
      + '<path d="M30 25.5c-2 2.6-5 4.3-5 6.6 0 1.4 1 2.4 2.3 2.4.8 0 1.5-.4 1.9-1l-.6 2.5h2.8l-.6-2.5c.4.6 1.1 1 1.9 1 1.3 0 2.3-1 2.3-2.4 0-2.3-3-4-5-6.6z" fill="#22324F" stroke="#231F2A" stroke-width="1.2" stroke-linejoin="round"/></g>'
      + '<path d="M12 22.5L14 10l5 5 5-8 5 8 5-5 2 12.5z" fill="#B88A1E" stroke="#231F2A" stroke-width="2" stroke-linejoin="round" transform="translate(0 2.5)"/>'
      + '<path d="M12 22.5L14 10l5 5 5-8 5 8 5-5 2 12.5z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<rect x="12" y="19" width="24" height="4.5" rx="1.5" fill="#E0A82E" stroke="#231F2A" stroke-width="2"/>'
      + '<circle cx="14" cy="10" r="2" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/><circle cx="24" cy="7" r="2.2" fill="#3A78C9" stroke="#231F2A" stroke-width="1.5"/><circle cx="34" cy="10" r="2" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/>'
      + '<path d="M17 18.5l1.4-4.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>',
    help: T(
      '<p>Get rid of all your cards first. From low to high: 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, <b>2</b>. Jokers (optional) beat everything.</p>'
      + '<h3>Playing</h3><ul><li>The leader plays one card, a pair, three or four of the same value.</li>'
      + '<li>Going round, everyone plays the <b>same number</b> of cards of a <b>higher</b> value, or passes. Once you pass, you sit out until the pile is cleared.</li>'
      + '<li>When nobody else plays, the last player clears the pile and leads anything.</li>'
      + '<li>A <b>2</b> or a joker clears the pile straight away (and so does four of a kind), and you lead again.</li>'
      + '<li>Wild jokers can complete a set: 7, 7 and a joker are three 7s.</li></ul>'
      + '<h3>Titles</h3><p>The first one out is <b>President</b>, then the <b>Vice-President</b>, the Citizens, the <b>Servant</b> and last the <b>Peasant</b>. Points per round: one for every player you finished ahead of.</p>'
      + '<h3>Exchange</h3><p>From the second round the Peasant hands their two best cards to the President, who gives two cards of their choice back. The Servant and the Vice-President swap one. The Peasant leads.</p>'
      + '<p>After 3 or 5 rounds the player with the most points wins. Empty seats are taken by the computer. Together on one device, hand the device over when the next person has to play.</p>',
      '<p>Raak als eerste al je kaarten kwijt. Van laag naar hoog: 3, 4, 5, 6, 7, 8, 9, 10, B, V, H, A, <b>2</b>. Jokers (naar keuze) gaan boven alles.</p>'
      + '<h3>Spelen</h3><ul><li>Wie uitkomt, legt één kaart, een paar, drie of vier dezelfde.</li>'
      + '<li>Om de beurt leg je <b>evenveel</b> kaarten van een <b>hogere</b> waarde, of je past. Wie past, doet niet meer mee tot de stapel is opgeruimd.</li>'
      + '<li>Legt niemand meer iets op, dan ruimt wie het laatst legde de stapel op en komt opnieuw uit.</li>'
      + '<li>Een <b>2</b> of een joker ruimt de stapel meteen op (vier dezelfde ook), en je komt opnieuw uit.</li>'
      + '<li>Jokers als wildcard vullen een set aan: 7, 7 en een joker zijn drie zevens.</li></ul>'
      + '<h3>Titels</h3><p>Wie het eerst uit is, wordt <b>President</b>, dan de <b>Vicepresident</b>, de Burgers, de <b>Knecht</b> en als laatste de <b>Boer</b>. Punten per ronde: één voor elke speler die na jou uitging.</p>'
      + '<h3>Ruilen</h3><p>Vanaf de tweede ronde geeft de Boer zijn twee beste kaarten aan de President, die er twee naar keuze teruggeeft. De Knecht en de Vicepresident ruilen er één. De Boer komt uit.</p>'
      + '<p>Na 3 of 5 rondes wint wie de meeste punten heeft. Lege plaatsen neemt de computer. Samen op één toestel geef je het toestel door als de volgende moet spelen.</p>'),
    players: { min: 2, max: 6 },
    options: [
      { key: 'table', label: T('At the table', 'Aan tafel'), choices: [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']], def: '4' },
      { key: 'rounds', label: T('Rounds', 'Rondes'), choices: [['3', '3'], ['5', '5']], def: '3' },
      { key: 'jokers', label: 'Jokers', choices: [['0', T('None', 'Geen')], ['2', '2']], def: '0' },
      { key: 'bots', label: T('Computers', 'Computers'), choices: [['0', T('Easy', 'Makkelijk')], ['1', T('Normal', 'Normaal')], ['2', T('Strong', 'Sterk')]], def: '1' },
    ],
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap cards of the same value', 'Tik kaarten van dezelfde waarde aan'), do: T('Select or deselect a card', 'Kaart kiezen of terugleggen') },
      { keys: 'P', pad: 'X', touch: T('Tap Play', 'Tik op Leggen'), do: T('Play the selected cards', 'De gekozen kaarten leggen') },
      { keys: 'N', pad: 'Y', touch: T('Tap Pass', 'Tik op Passen'), do: T('Pass', 'Passen') },
      { keys: 'S', pad: 'Select', touch: T('Tap Score sheet', 'Tik op Scorebriefje'), do: T('Score sheet', 'Scorebriefje') },
    ],
    tutorial: {
      options: { table: '4', rounds: '3', jokers: '0', bots: '0' },
      seed: 2026,
      steps: [
        { target: '.pr-table', text: T('This is the pile. Beat what lies on it with the same number of cards of a higher value. 2 is the highest card.', 'Dit is de stapel. Ga eroverheen met evenveel kaarten van een hogere waarde. De 2 is de hoogste kaart.') },
        { target: '.pr-hand', waitFor: 'move', text: T('Tap cards of the same value, then Play. Can\'t or won\'t? Tap Pass.', 'Tik kaarten van dezelfde waarde aan en dan Leggen. Kun of wil je niet? Tik op Passen.') },
        { target: '.pr-seats', text: T('The first one out becomes President, the last one Peasant. Good luck!', 'Wie het eerst uit is, wordt President, de laatste Boer. Succes!') },
      ],
    },
    levels,
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    achievements: [
      { id: 'elected', name: T('Elected', 'Verkozen'), desc: T('Become President in a round.', 'Word President in een ronde.'), icon: 'crown', test: (e) => !!(e.data && e.data.pres >= 1) },
      { id: 'landslide', name: T('Landslide', 'Verpletterende zege'), desc: T('Be President in every round of a five-round match.', 'Word President in elke ronde van een partij van vijf rondes.'), icon: 'trophy', test: (e) => !!(e.data && e.data.rounds >= 5 && e.data.pres === e.data.rounds) },
      { id: 'rags', name: T('Rags to riches', 'Van boer tot president'), desc: T('Win a match after being Peasant in a round.', 'Win een partij nadat je een ronde Boer was.'), icon: 'bolt', test: (e) => !!(e.data && e.data.won && e.data.peas >= 1) },
      { id: 'full', name: T('Full table', 'Volle tafel'), desc: T('Win a match at a table of six.', 'Win een partij met z\'n zessen aan tafel.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.table === 6) },
      { id: 'sweep', name: T('Clean sweep', 'Schoon schip'), desc: T('Clear the pile five times yourself in one match.', 'Ruim in één partij vijf keer zelf de stapel op.'), icon: 'flame', test: (e) => !!(e.data && e.data.clears >= 5) },
    ],
    rules,
    css: `
    .pr { width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .tb-players:has(+ .board-stage .pr), .board-stage:has(.pr) + .g-msg { display: none; }
    .pr-top { display: flex; align-items: center; gap: 8px; width: 100%; flex-wrap: wrap; justify-content: center; }
    .pr-info { font-size: 13px; color: var(--muted); }
    .pr-seats { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px; width: 100%; max-width: 560px; }
    .pr-seat { display: flex; align-items: center; gap: 7px; padding: 6px 8px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); min-width: 0; transition: border-color .2s, box-shadow .2s, opacity .2s; }
    .pr-seat.turn { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
    .pr-seat.passed { opacity: .62; }
    .pr-seat .av { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: 16px; background: var(--p-paper); border: 2px solid var(--ill-ink); flex: none; }
    .pr-seat .av svg, .pr-seat .av img { width: 22px; height: 22px; }
    .pr-seat > div { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .pr-seat .nm { font-size: 13px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pr-seat .ln { display: flex; gap: 4px; align-items: center; flex-wrap: wrap; }
    .pr-tag { font-size: 10.5px; font-weight: 700; padding: 0 6px; border-radius: 99px; background: var(--surface-2); color: var(--ink); line-height: 17px; white-space: nowrap; font-variant-numeric: tabular-nums; border: 1px solid var(--line); }
    .pr-tag.t-pres { background: var(--p-yellow); color: var(--ill-ink); border-color: var(--ill-ink); }
    .pr-tag.t-vice { background: var(--p-cream); color: var(--ill-ink); border-color: var(--ill-ink); }
    .pr-tag.t-peas { background: var(--p-wood); color: var(--ill-ink); border-color: var(--ill-ink); }
    .pr-tag.t-serv { background: var(--p-cream); color: var(--ill-ink); }
    .pr-tag.pass { background: var(--ink); color: var(--bg); border-color: var(--ink); }
    .pr-tag.done { background: var(--p-green); color: var(--p-paper); border-color: var(--ill-ink); }
    .pr-table { width: 100%; max-width: 520px; min-height: 168px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 12px 8px; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); outline: 2px solid var(--ill-ink); outline-offset: -2px; }
    .pr-label { display: inline-flex; align-items: center; gap: 6px; min-height: 26px; padding: 0 10px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); text-align: center; }
    .pr-label.clr { background: var(--p-yellow); }
    .pr-pile { position: relative; display: flex; justify-content: center; align-items: center; min-height: 92px; width: 100%; }
    .pr-pile .grp { display: flex; }
    .pr-pile .grp .pr-card + .pr-card { margin-left: -26px; }
    .pr-pile .under { position: absolute; transform: translate(-22px, -8px) rotate(-6deg); opacity: .5; filter: saturate(.6); }
    .pr-pile .grp.in .pr-card { animation: pr-in .3s var(--ease) both; }
    .pr-pile .empty { color: var(--p-paper); opacity: .75; font-size: 13px; font-weight: 600; border: 2px dashed rgba(255,255,255,.35); border-radius: 10px; padding: 26px 14px; }
    .pr-card { width: 56px; height: 80px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; user-select: none; flex: none; font-family: var(--font); padding: 0; }
    .pr-card.red { color: var(--p-red); }
    .pr-card.joker { color: var(--p-purple); }
    .pr-card .tl, .pr-card .br2 { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 14px; letter-spacing: -.05em; }
    .pr-card .tl { top: 4px; left: 4px; } .pr-card .br2 { bottom: 4px; right: 4px; transform: rotate(180deg); }
    .pr-card .su { width: 10px; height: 10px; margin-top: 2px; }
    .pr-card .pip { position: absolute; inset: 0; display: grid; place-items: center; }
    .pr-card .pip .big { width: 40%; height: auto; }
    .pr-card .pip .fig { width: 56%; height: auto; }
    .pr-mini { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .pr-mini i { width: 8px; height: 11px; border-radius: 2px; background: var(--p-red); border: 1.5px solid var(--ill-ink); }
    .pr-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .pr-note b { color: var(--ink); }
    .pr-me { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); flex-wrap: wrap; justify-content: center; }
    .pr-me b { color: var(--ink); }
    .pr-act { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
    .pr-act:empty { display: none; }
    .pr-hand { display: flex; justify-content: center; width: 100%; padding: 22px 4px 2px; min-height: 124px; }
    .pr-hand .slot { flex: 0 1 66px; min-width: 0; display: flex; }
    .pr-hand .slot:last-child { flex: none; }
    .pr-hand .pr-card { width: 66px; height: 96px; transition: transform .18s var(--ease), box-shadow .18s, filter .18s; cursor: pointer; }
    .pr-hand .pr-card .tl, .pr-hand .pr-card .br2 { font-size: 16px; }
    .pr-hand .pr-card .su { width: 12px; height: 12px; }
    .pr-hand .pr-card:disabled { cursor: default; opacity: 1; }
    .pr-hand.mine .pr-card:disabled { filter: brightness(.86) saturate(.7); }
    .pr-hand .pr-card[aria-pressed="true"] { transform: translateY(-18px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .pr-hand .pr-card.got { box-shadow: 0 0 0 3px var(--p-green), 0 0 0 5px var(--ill-ink); }
    .pr-hand .pr-card.got[aria-pressed="true"] { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    @media (hover: hover) { .pr-hand .pr-card:not(:disabled):hover { transform: translateY(-8px); } }
    @media (hover: hover) { .pr-hand .pr-card[aria-pressed="true"]:hover { transform: translateY(-20px); } }
    .pr-panel { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 72%, transparent); backdrop-filter: blur(3px); border-radius: 20px; z-index: 6; animation: fade .15s; padding: 8px; }
    .pr-panel > div { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-lg); padding: 16px; display: flex; flex-direction: column; gap: 10px; align-items: center; max-width: 440px; width: 100%; max-height: 100%; overflow: auto; animation: sheet .25s var(--ease); }
    .pr-panel h3 { margin: 0; font-size: 17px; text-align: center; }
    .pr-panel p { margin: 0; color: var(--muted); font-size: 13.5px; text-align: center; }
    .pr-sheet { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; font-size: 14px; }
    .pr-sheet th { font-size: 12px; font-weight: 700; padding: 4px 5px; border-bottom: 2px solid var(--ink); max-width: 70px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pr-sheet td { padding: 4px 5px; text-align: center; border-bottom: 1px solid var(--line); }
    .pr-sheet td.n, .pr-sheet td.l { color: var(--muted); font-size: 12.5px; }
    .pr-sheet td.l { text-align: left; }
    .pr-sheet tr.now td { background: color-mix(in srgb, var(--accent) 10%, transparent); }
    .pr-sheet tfoot td { font-weight: 800; font-size: 16px; border-top: 2px solid var(--ink); border-bottom: 0; }
    .pr-sheet tfoot td.hi { color: var(--accent); }
    .pr-sheet-wrap { max-height: 46vh; overflow: auto; width: 100%; }
    .pr-cover { width: 100%; max-width: 420px; padding: 18px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .pr-cover h3 { margin: 0; font-size: 17px; } .pr-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes pr-in { from { opacity: 0; transform: translateY(26px) scale(.9); } }
    @media (max-width: 520px) {
      .pr-hand .pr-card { width: 56px; height: 82px; }
      .pr-hand .slot { flex-basis: 30px; }
      .pr-seats { grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); }
    }
    @media (max-width: 400px) {
      .pr-card { width: 48px; height: 70px; }
      .pr-hand .pr-card { width: 52px; height: 76px; }
      .pr-hand .pr-card .tl, .pr-hand .pr-card .br2 { font-size: 14px; }
      .pr-pile .grp .pr-card + .pr-card { margin-left: -22px; }
    }
    @media (prefers-reduced-motion: reduce) { .pr-pile .grp.in .pr-card { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const wrap = h('div', { class: 'pr' });
        const topEl = h('div', { class: 'pr-top' });
        const seatsEl = h('div', { class: 'pr-seats', 'aria-label': T('Players', 'Spelers') });
        const label = h('div', { class: 'pr-label' });
        const pileEl = h('div', { class: 'pr-pile' });
        const table = h('div', { class: 'pr-table', 'aria-label': T('The pile', 'De stapel') }, label, pileEl);
        const note = h('div', { class: 'pr-note', 'aria-live': 'polite' });
        const meEl = h('div', { class: 'pr-me' });
        const actEl = h('div', { class: 'pr-act' });
        const handEl = h('div', { class: 'pr-hand' });
        wrap.append(topEl, seatsEl, table, note, actEl, meEl, handEl);
        el.appendChild(wrap);

        let S = null, info = null, prevS = null, viewer = null, shown = null, fresh = false;
        let picked = [], pickedFor = null;
        const queue = [];
        let busy = false, panel = null, idleFns = [];
        const speed = () => ctx.tune('speed') || 1;
        const D = () => Math.round(620 / speed());

        const fixedPlayer = () => {
          if (info.localSeat != null) return info.localSeat;
          if (info.replay) return 0;
          const humans = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        function viewSeat() {
          const fp = fixedPlayer();
          if (fp === -1) return -1;
          if (fp != null) return S.seats.indexOf(fp);
          return viewer;
        }
        const nameOf = (seat) => { const p = S.seats[seat]; return p >= 0 && info.players[p] ? info.players[p].name : BOTS[seat][0]; };
        const avatarOf = (seat) => { const p = S.seats[seat]; return p >= 0 && info.players[p] ? info.players[p].avatar : BOTS[seat][1]; };
        /** What the table shows: a snapshot from the event being played back, or the state itself. */
        const view = () => shown || { t: S.pile, n: S.hands.map((x) => x.length), ps: S.passed, o: S.out };
        const lastOrder = () => (S.sheet.length ? S.sheet[S.sheet.length - 1].order : null);
        const titleOf = (seat) => { const o = lastOrder(); return o ? titleKey(o.indexOf(seat), S.size) : null; };
        const comboText = (cards) => {
          const cb = comboOf(cards, S.tn.wild);
          if (!cb) return '';
          const v = valueName(cb.r);
          return cb.n + ' × ' + v;
        };

        function cardEl(c, tag) {
          if (isJoker(c)) return h(tag || 'div', { class: 'pr-card joker', 'aria-label': 'Joker' }, h('span', { class: 'tl' }, '★'), h('span', { class: 'pip', html: faceSvg('X') }), h('span', { class: 'br2' }, '★'));
          const r = rank(c), su = suit(c), face = 'BVH'.includes(r);
          return h(tag || 'div', { class: 'pr-card' + (red(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: face ? faceSvg(r, su) : suitSvg(su, 'big') }),
            h('span', { class: 'br2', html: showRank(r) + suitSvg(su) }));
        }

        function sheetTable(s, now) {
          const hi = Math.max(...s.tot);
          const seats = zeros(s.size).map((_, i) => i);
          const rows = s.sheet.map((r, i) => h('tr', { class: i === now ? 'now' : '' },
            h('td', { class: 'n' }, String(i + 1)),
            seats.map((seat) => h('td', { title: TITLES[titleKey(r.order.indexOf(seat), s.size)] }, String(r.pts[seat])))));
          return h('div', { class: 'pr-sheet-wrap' }, h('table', { class: 'pr-sheet' },
            h('thead', null, h('tr', null, h('th', null, '#'), seats.map((seat) => h('th', null, nameOf(seat))))),
            h('tbody', null, rows.length ? rows : h('tr', null, h('td', { colspan: s.size + 1 }, T('No rounds played yet.', 'Nog geen rondes gespeeld.')))),
            h('tfoot', null, h('tr', null, h('td', null, T('Total', 'Totaal')), seats.map((seat) => h('td', { class: s.tot[seat] === hi && s.sheet.length ? 'hi' : '' }, String(s.tot[seat])))))));
        }
        function openSheet() {
          if (!S) return;
          App.modal((close) => [h('h2', null, T('Score sheet', 'Scorebriefje')),
            h('p', { class: 'sub' }, T('Most points wins · ' + S.rounds + ' rounds', 'Meeste punten wint · ' + S.rounds + ' rondes')),
            sheetTable(S, S.sheet.length - 1),
            h('div', { class: 'modal-actions' }, h('button', { class: 'btn primary', onclick: close }, T('Close', 'Sluiten')))]);
        }

        function drawTop() {
          const s = S;
          topEl.replaceChildren(
            h('div', { class: 'pr-info' }, T('Round ' + Math.min(s.rounds, s.round + 1) + ' of ' + s.rounds, 'Ronde ' + Math.min(s.rounds, s.round + 1) + ' van ' + s.rounds)),
            h('button', { class: 'btn sm', onclick: openSheet, 'aria-keyshortcuts': 's' }, App.icon('pencil'), T('Score sheet', 'Scorebriefje')));
        }
        function seatTags(seat, V) {
          const tags = [];
          const place = V.o.indexOf(seat);
          if (place >= 0 && S.phase !== 'over') tags.push(h('span', { class: 'pr-tag done' }, TITLES[titleKey(place, S.size)]));
          else {
            const tk = titleOf(seat);
            if (tk && tk !== 'cit') tags.push(h('span', { class: 'pr-tag t-' + tk }, TITLES[tk]));
          }
          if (V.ps[seat] && place < 0) tags.push(h('span', { class: 'pr-tag pass' }, T('Pass', 'Pas')));
          return tags;
        }
        function drawSeats(bottom) {
          const s = S, V = view();
          const seats = [];
          for (let i = 1; i <= s.size; i++) { const q = (Math.max(0, bottom) + i) % s.size; if (q !== bottom) seats.push(q); }
          seatsEl.replaceChildren(...seats.map((seat) => {
            const av = avatarOf(seat);
            const left = V.n[seat];
            const e = h('div', { class: 'pr-seat' + (!busy && s.phase !== 'over' && s.act === seat ? ' turn' : '') + (V.ps[seat] ? ' passed' : '') },
              h('div', { class: 'av' }, (App.profile.art && App.profile.art(av)) || av || nameOf(seat).charAt(0)),
              h('div', null, h('span', { class: 'nm' }, nameOf(seat)),
                h('span', { class: 'ln' },
                  h('span', { class: 'pr-mini', 'aria-label': left + T(' cards', ' kaarten') }, h('i'), String(left)),
                  h('span', { class: 'pr-tag', title: T('Points', 'Punten') }, s.tot[seat] + T(' pt', ' pt')),
                  seatTags(seat, V))));
            e.setAttribute('aria-label', nameOf(seat) + ': ' + left + T(' cards, ', ' kaarten, ') + s.tot[seat] + T(' points', ' punten'));
            return e;
          }));
        }
        function drawPile() {
          const V = view(), t = V.t;
          const cur = t[t.length - 1], prev = t[t.length - 2];
          label.classList.remove('clr');
          if (!cur) {
            label.textContent = S.phase === 'swap' ? T('Exchanging cards…', 'Kaarten ruilen…') : T('Empty pile: lead anything', 'Lege stapel: alles mag');
            pileEl.replaceChildren(h('div', { class: 'empty' }, T('Lead one to four cards of the same value', 'Leg één tot vier kaarten van dezelfde waarde')));
            return;
          }
          const cb = comboOf(cur.c, S.tn.wild);
          if (cb && clears(cb, S.tn.quad)) label.classList.add('clr');
          label.textContent = nameOf(cur.s) + ': ' + comboText(cur.c) + (cb && clears(cb, S.tn.quad) ? T(' · clears!', ' · ruimt op!') : '');
          const grp = (x, cls) => h('div', { class: 'grp' + (cls ? ' ' + cls : '') }, x.c.map((c) => cardEl(c)));
          pileEl.replaceChildren(prev ? grp(prev, 'under') : '', grp(cur, fresh ? 'in' : ''));
          pileEl.setAttribute('aria-label', nameOf(cur.s) + ': ' + cur.c.map(cardName).join(', '));
        }
        function describe(e) {
          if (e.k === 'play') return nameOf(e.s) + T(' plays ', ' legt ') + e.c.map(cardShort).join(' ') + '.' + (e.clr ? T(' The pile is cleared!', ' De stapel is opgeruimd!') : '');
          if (e.k === 'pass') return nameOf(e.s) + T(' passes.', ' past.');
          if (e.k === 'clear') return nameOf(e.lead) + T(' may lead.', ' mag uitkomen.');
          if (e.k === 'out') return nameOf(e.s) + T(' is out: ', ' is uit: ') + TITLES[titleKey(e.p, S.size)] + '!';
          if (e.k === 'tribute') return nameOf(e.f) + T(' hands ' + e.c.length + ' best card' + (e.c.length > 1 ? 's' : '') + ' to ', ' geeft ' + e.c.length + ' beste kaart' + (e.c.length > 1 ? 'en' : '') + ' aan ') + nameOf(e.to) + '.';
          if (e.k === 'give') return nameOf(e.f) + T(' gives ' + e.c.length + ' card' + (e.c.length > 1 ? 's' : '') + ' back to ', ' geeft ' + e.c.length + ' kaart' + (e.c.length > 1 ? 'en' : '') + ' terug aan ') + nameOf(e.to) + '.';
          if (e.k === 'deal') return T('Round ' + (e.r + 1) + ': the cards are dealt.', 'Ronde ' + (e.r + 1) + ': de kaarten zijn gedeeld.');
          return '';
        }

        function cover(seat) {
          const p = info.players[S.seats[seat]];
          handEl.className = 'pr-hand';
          handEl.replaceChildren(h('div', { class: 'pr-cover' },
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = seat; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actEl.replaceChildren();
          meEl.replaceChildren();
        }
        function myMove(m) {
          const want = JSON.stringify(m);
          const ok = api.legal().find((x) => JSON.stringify(x) === want);
          if (!ok || busy || panel) return false;
          picked = [];
          api.move(ok);
          ctx.tutorialStep('move');
          return true;
        }
        let canActNow = false, playNow = null, passNow = null;

        /** Tap on a card in the hand: select it, and when the pile asks for a pair or more, its partners too. */
        function tapCard(c, seat, top, swapK) {
          const hand = S.hands[seat];
          if (picked.includes(c)) picked = picked.filter((x) => x !== c);
          else if (swapK) {
            picked.push(c);
            while (picked.length > swapK) picked.shift();
          } else {
            const val = isJoker(c) ? JOKER : rv(c);
            const natVals = new Set(picked.filter((x) => !isJoker(x)).map(rv));
            if (!isJoker(c) && natVals.size && !natVals.has(val)) picked = [];
            if (!picked.length && top && top.n > 1 && !isJoker(c)) {
              const mates = hand.filter((x) => x !== c && !isJoker(x) && rv(x) === val);
              picked = [c].concat(mates.slice(0, top.n - 1));
              if (S.tn.wild) picked = picked.concat(hand.filter(isJoker).slice(0, top.n - picked.length));
            } else {
              picked.push(c);
              while (picked.length > 4) picked.shift();
            }
          }
          App.sfx.tap();
          draw();
        }

        function draw() {
          const s = S;
          drawTop();
          let seat = viewSeat();
          const over = s.phase === 'over';
          if (seat == null) {
            drawSeats(s.act); drawPile();
            if (!over && viewer !== s.act) { note.replaceChildren(T('Next: ', 'Volgende: '), h('b', null, nameOf(s.act)), '.'); return cover(s.act); }
            seat = viewer != null ? viewer : 0;
          }
          drawSeats(seat >= 0 ? seat : s.act);
          drawPile();
          canActNow = !busy && !panel && !over && info.myTurn && seat === s.act && s.seats[s.act] >= 0;
          const swapping = canActNow && s.phase === 'swap';
          const key = seat + ':' + s.round + ':' + s.phase + ':' + s.pile.length + ':' + (s.hands[seat] ? s.hands[seat].length : 0);
          if (pickedFor !== key) { picked = []; pickedFor = key; }
          const top = topCombo(s);
          const legal = canActNow ? api.legal() : [];
          const playable = new Set();
          legal.forEach((m) => (m.play || m.give || []).forEach((c) => playable.add(c)));
          if ([...playable].some(isJoker)) s.hands[seat].filter(isJoker).forEach((c) => playable.add(c));
          picked = picked.filter((c) => s.hands[seat] && s.hands[seat].includes(c));
          actEl.replaceChildren();
          playNow = null; passNow = null;
          if (seat < 0) { handEl.replaceChildren(); meEl.replaceChildren(); } else {
            const hand = s.hands[seat].slice().sort(byDeck);
            const got = new Set(s.got[seat] || []);
            const swapK = swapping ? s.swaps[0].k : 0;
            handEl.className = 'pr-hand' + (canActNow ? ' mine' : '');
            handEl.setAttribute('aria-label', T('Your cards', 'Jouw kaarten'));
            handEl.replaceChildren(...hand.map((c) => {
              const b = cardEl(c, 'button');
              b.type = 'button';
              b.dataset.c = c;
              const can = canActNow && playable.has(c);
              b.setAttribute('aria-pressed', picked.includes(c) ? 'true' : 'false');
              if (can) b.onclick = () => tapCard(c, seat, top, swapK); else b.disabled = true;
              if (got.has(c)) { b.classList.add('got'); b.title = T('Received', 'Gekregen'); }
              return h('div', { class: 'slot' }, b);
            }));
            const tk = titleOf(seat);
            meEl.replaceChildren(h('b', null, nameOf(seat)), tk ? h('span', { class: 'pr-tag t-' + tk }, TITLES[tk]) : '', h('span', { class: 'pr-tag' }, s.tot[seat] + T(' pt', ' pt')),
              view().o.includes(seat) && !over ? h('span', { class: 'pr-tag done' }, T('Out: ', 'Uit: ') + TITLES[titleKey(view().o.indexOf(seat), s.size)]) : '');
            if (swapping) {
              const sw = s.swaps[0];
              const want = canonical(picked, hand);
              const ok = picked.length === sw.k && legal.some((m) => same(m.give, want));
              playNow = ok ? () => myMove({ give: want }) : null;
              actEl.append(h('button', { class: 'btn primary', disabled: !ok, onclick: () => playNow && playNow() },
                T('Give ' + picked.length + '/' + sw.k + ' to ' + nameOf(sw.to), 'Geef ' + picked.length + '/' + sw.k + ' aan ' + nameOf(sw.to))));
            } else if (canActNow) {
              const want = canonical(picked, hand);
              const ok = picked.length > 0 && legal.some((m) => m.play && same(m.play, want));
              playNow = ok ? () => myMove({ play: want }) : null;
              const cb = picked.length ? comboOf(want, s.tn.wild) : null;
              actEl.append(h('button', { class: 'btn primary', disabled: !ok, 'aria-keyshortcuts': 'p', onclick: () => playNow && playNow() },
                ok ? T('Play ', 'Leg ') + comboText(want) : T('Play', 'Leggen')));
              if (s.pile.length) {
                passNow = () => myMove({ pass: true });
                actEl.append(h('button', { class: 'btn', 'aria-keyshortcuts': 'n', onclick: passNow }, T('Pass', 'Passen')));
              }
              if (picked.length) actEl.append(h('button', { class: 'btn ghost', onclick: () => { picked = []; draw(); } }, T('Clear', 'Wissen')));
              if (picked.length && !ok && cb) actEl.append(h('span', { class: 'pr-info' }, top ? T('Needs ' + top.n + ' card' + (top.n > 1 ? 's' : '') + ' higher than ' + valueName(top.r), 'Moet ' + top.n + ' kaart' + (top.n > 1 ? 'en' : '') + ' hoger dan ' + valueName(top.r)) : ''));
            }
          }
          if (over) {
            const w = standings(s)[0];
            note.replaceChildren(h('b', null, nameOf(w) + T(' wins the match with ' + s.tot[w] + ' points!', ' wint de partij met ' + s.tot[w] + ' punten!')));
          } else if (canActNow) {
            if (s.phase === 'swap') {
              const sw = s.swaps[0];
              note.replaceChildren(h('b', null, T('Choose ' + sw.k + ' card' + (sw.k > 1 ? 's' : '') + ' to give to ' + nameOf(sw.to) + '.', 'Kies ' + sw.k + ' kaart' + (sw.k > 1 ? 'en' : '') + ' om aan ' + nameOf(sw.to) + ' te geven.')));
            } else if (!top) note.replaceChildren(h('b', null, T('You lead: play one to four cards of the same value.', 'Jij komt uit: leg één tot vier kaarten van dezelfde waarde.')));
            else note.replaceChildren(h('b', null, playable.size ? T('Your turn: ' + top.n + ' card' + (top.n > 1 ? 's' : '') + ' higher than ' + valueName(top.r) + ', or pass.', 'Jouw beurt: ' + top.n + ' kaart' + (top.n > 1 ? 'en' : '') + ' hoger dan ' + valueName(top.r) + ', of pas.') : T('You can\'t go higher: pass.', 'Je kunt niet hoger: pas.')));
          } else if (!busy) note.replaceChildren(h('b', null, nameOf(s.act)), s.phase === 'swap' ? T(' is choosing cards to give…', ' kiest kaarten om te geven…') : T(' is playing…', ' is aan de beurt…'));
          if (!busy && !panel) { const fns = idleFns; idleFns = []; fns.forEach((f) => f()); }
        }
        const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);

        ctx.input.on('secondary', () => { if (!playNow) return false; playNow(); }, { keys: { p: 'secondary' } });
        ctx.input.on('tertiary', () => { if (!passNow) return false; passNow(); }, { keys: { n: 'tertiary' } });
        ctx.input.on('select', () => { openSheet(); }, { keys: { s: 'select' } });

        function roundPanel(i, last) {
          const s = S, r = s.sheet[i];
          const rows = r.order.map((seat, place) => h('tr', null,
            h('td', { class: 'n' }, String(place + 1)),
            h('td', { class: 'l' }, nameOf(seat)),
            h('td', null, h('span', { class: 'pr-tag t-' + titleKey(place, s.size) }, TITLES[titleKey(place, s.size)])),
            h('td', null, '+' + r.pts[seat])));
          const btn = h('button', { class: 'btn primary', onclick: () => { panel.remove(); panel = null; step(); } }, last ? T('See the result', 'Bekijk de uitslag') : T('Next round', 'Volgende ronde'));
          const nextNote = !last && s.tn.swap > 0 ? h('p', null, T('Next round the Peasant gives their best cards to the President.', 'Volgende ronde geeft de Boer zijn beste kaarten aan de President.')) : null;
          panel = h('div', { class: 'pr-panel', role: 'dialog', 'aria-label': T('Round ', 'Ronde ') + (i + 1) },
            h('div', null, h('h3', null, T('Round ' + (i + 1) + ' done', 'Ronde ' + (i + 1) + ' klaar')),
              h('table', { class: 'pr-sheet' }, h('tbody', null, rows)), nextNote, sheetTable(s, i), btn));
          wrap.append(panel);
          setTimeout(() => btn.focus({ preventScroll: true }), 30);
        }

        function step() {
          if (panel) return;
          const e = queue.shift();
          if (!e) { busy = false; shown = null; fresh = false; draw(); return; }
          busy = true;
          const quick = App.reducedMotion() ? 0.6 : 1;
          const isBot = (seat) => S.seats[seat] < 0 || (info.players[S.seats[seat]] && info.players[S.seats[seat]].ai);
          if (e.k === 'round') { shown = e; fresh = false; draw(); roundPanel(e.i, queue.some((x) => x.k === 'over')); return; }
          shown = e; fresh = e.k === 'play';
          if (e.k === 'play' || e.k === 'pass' || e.k === 'clear' || e.k === 'out') {
            const v = viewSeat();
            drawSeats(v != null && v >= 0 ? v : S.act);
            drawPile();
            handEl.querySelectorAll('.pr-card').forEach((x) => { x.disabled = true; if (e.k === 'play' && e.c.includes(x.dataset.c)) x.parentNode.remove(); });
            actEl.replaceChildren();
          }
          note.textContent = describe(e);
          if (e.k === 'play') {
            if (isBot(e.s)) App.sfx.tap();
            if (e.clr) App.sfx.good();
            ctx.timeout(step, D() * quick * (e.clr ? 1.5 : 1));
          } else if (e.k === 'pass') ctx.timeout(step, D() * 0.55 * quick);
          else if (e.k === 'clear') ctx.timeout(step, D() * 0.9 * quick);
          else if (e.k === 'out') {
            const v = viewSeat();
            if (v === e.s) App.sfx.win(); else App.toast(describe(e));
            ctx.timeout(step, D() * 1.1 * quick);
          } else if (e.k === 'tribute' || e.k === 'give') {
            const v = viewSeat();
            if (v != null && v === e.to) App.toast(T('You received ', 'Je kreeg ') + e.c.map(cardShort).join(' '));
            ctx.timeout(step, D() * 0.9 * quick);
          } else if (e.k === 'deal') { shown = null; draw(); busy = true; ctx.timeout(step, D() * 0.5 * quick); }
          else step();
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
              if (!busy && !panel) step();
              else drawTop();
              return;
            }
            prevS = s;
            if (!busy && !panel) draw();
          },
        };
      },
    },
  });

  /* finish() looks at the result from the person's seat (computer seats can win too) and waits until the last cards
     have been played on screen. The tutorial is you against three computers at once. */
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
        const names = (seat) => (s.seats[seat] >= 0 && inf.players[s.seats[seat]] ? inf.players[s.seats[seat]].name : BOTS[seat][0]);
        const order = standings(s), ws = order[0];
        const locals = inf.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
        const meP = inf.localSeat != null ? inf.localSeat : locals.length === 1 ? locals[0] : null;
        o.text = T('Final score: ', 'Eindstand: ') + order.map((seat) => names(seat) + ' ' + s.tot[seat]).join(' · ');
        if (meP != null && meP >= 0) {
          const ms = s.seats.indexOf(meP);
          const won = ws === ms;
          o.win = won;
          o.title = won ? T('You are President!', 'Jij bent President!') : names(ws) + T(' wins', ' wint');
          o.data = { won, rank: order.indexOf(ms) + 1, table: s.size, rounds: s.sheet.length, mine: s.tot[ms], pres: s.st.pres[ms], peas: s.st.peas[ms], clears: s.st.clears[ms], bots: s.bot };
        } else {
          o.title = names(ws) + T(' wins!', ' wint!');
          o.data = { won: false, rounds: s.sheet.length };
        }
      }
      whenIdle(() => ctx.finish(o));
    };
    if (ctx.session && ctx.session.tutorial) return soloMatch(root, c, ctx);
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // one difficulty for every computer at the table: the game's own Computers option
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      setup && setup.querySelectorAll('.set-row').forEach((row) => { const ch = row.querySelector('.choice'); if (ch && ch.optKey === 'ai') row.remove(); });
      const sub = first && first.querySelector('small');
      if (sub) {
        const n = Math.max(3, Math.min(6, +ctx.option('table', '4') || 4)) - 1;
        sub.textContent = T('You against ' + n + ' computers', 'Jij tegen ' + n + ' computers');
      }
    }
    return out;
  };
})(window.App);
