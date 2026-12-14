/* Pesten: the Dutch card game (similar to Crazy Eights) for 2 to 4 players.
   Cards are strings: rank + suit ('10h', 'Bs', 'Ar') or a joker ('X1', 'X2').
   Suits (Dutch initials): h hearts, r diamonds, s spades, k clubs. Ranks: 2-10, B (jack), V (queen), H (king), A (ace).
   Moves: { card }, { card, suit } (jack), { draw: true }, { pass: true } (after drawing).
   Anything random (shuffling when the pile is empty) goes through state.seed, so apply stays pure. */
(function () {
  const T = App.T;
  const SUITS = ['h', 'r', 's', 'k'];
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
  const RANK_NAME = { B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer'), A: T('ace', 'aas') };
  /** Rank as shown on the card: in English J, Q, K (the internal codes stay B, V, H). */
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const showRank = (r) => RANK_SHOW[r] || r;
  const isJoker = (c) => c[0] === 'X';
  const rank = (c) => (isJoker(c) ? 'X' : c.slice(0, -1));
  const suit = (c) => (isJoker(c) ? null : c.slice(-1));
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const SPECIAL = new Set(['2', '7', '8', 'B', 'A', 'X']);
  const cardName = (c) => (isJoker(c) ? 'joker' : T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c))));
  const cardShort = (c) => (isJoker(c) ? 'joker' : SUIT_SYM[suit(c)] + showRank(rank(c)));

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup uses them (the jokers) and copies the rest
     into the state (s.tn); a state without them (At your pace replays, older saves) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'two', name: T('Penalty for a 2', 'Straf voor een 2'), desc: T('How many cards the next player draws after a 2.', 'Hoeveel kaarten de volgende pakt na een 2.'), min: 1, max: 3, step: 1, def: 2, restart: true },
    { key: 'joker', name: T('Penalty for a joker', 'Straf voor een joker'), desc: T('How many cards the next player draws after a joker.', 'Hoeveel kaarten de volgende pakt na een joker.'), min: 2, max: 6, step: 1, def: 5, restart: true },
    { key: 'jokers', name: T('Jokers in the deck', 'Jokers in het spel'), min: 0, max: 3, step: 1, def: 2, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays carelessly. Above 100% even the hard computer slips up.', 'Hoe vaak de computer slordig speelt. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* deterministic rng in the state (mulberry32) */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, get seed() { return s; } };
  }

  /* ---------- card drawings (custom style, flat illustration) ---------- */
  const INK = '#231F2A';
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    r: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
    k: '<circle cx="12" cy="7.3" r="4.4"/><circle cx="6.8" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><path d="M12 11l-1.8 10.5h3.6z"/>',
  };
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[su] + '</svg>';
  function faceSvg(r, su) {
    const isRed = su === 'h' || su === 'r', joker = r === 'X';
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

  const top = (s) => s.discard[s.discard.length - 1];
  const nextSeat = (s, from, steps = 1) => { let t = from; for (let i = 0; i < steps; i++) t = (t + s.dir + s.n) % s.n; return t; };

  function canPlay(s, c) {
    // Strict: you may not go out on an action card
    if (s.rule === 'strict' && s.hands[s.turn].length === 1 && SPECIAL.has(rank(c))) return false;
    if (s.pending > 0) return rank(c) === '2' || isJoker(c);
    if (isJoker(c) || rank(c) === 'B') return true;
    if (s.free) return true;
    const t = top(s);
    if (s.suit) return suit(c) === s.suit;
    return suit(c) === suit(t) || rank(c) === rank(t);
  }

  function clone(s) {
    const c = { rule: s.rule, n: s.n, hands: s.hands.map((h) => h.slice()), stock: s.stock.slice(), discard: s.discard.slice(), turn: s.turn, dir: s.dir, pending: s.pending, suit: s.suit, free: s.free, drawn: s.drawn, seed: s.seed, dry: s.dry, log: s.log };
    if (s.tn) c.tn = s.tn;
    return c;
  }
  /** Draw k cards for player p; if the pile runs out, the discard pile (except the top card) is shuffled. */
  function take(s, p, k) {
    const got = [];
    for (let i = 0; i < k; i++) {
      if (!s.stock.length) {
        const keep = s.discard.pop();
        const pile = s.discard;
        const r = srng(s.seed);
        for (let j = pile.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [pile[j], pile[x]] = [pile[x], pile[j]]; }
        s.seed = r.seed;
        s.stock = pile;
        s.discard = [keep];
        if (!s.stock.length) break;
      }
      const c = s.stock.pop();
      s.hands[p].push(c);
      got.push(c);
    }
    return got;
  }

  const rules = {
    setup(rng, options, n) {
      n = Math.max(2, Math.min(4, n || 2));
      const per = +(options && options.hand) === 5 ? 5 : 7;
      const rule = ['strict', 'king'].includes(options && options.rule) ? options.rule : 'classic';
      const tune = tuneOf(options);
      const deck = [];
      for (const su of SUITS) for (const r of RANKS) deck.push(r + su);
      for (let k = 1; k <= tune.jokers; k++) deck.push('X' + k);
      rng.shuffle(deck);
      const hands = Array.from({ length: n }, () => []);
      for (let k = 0; k < per; k++) for (let p = 0; p < n; p++) hands[p].push(deck.pop());
      // the starting card is never an action card: put it at the bottom
      let start = deck.pop(), guard = 0;
      while (SPECIAL.has(rank(start)) && guard++ < 60) { deck.unshift(start); start = deck.pop(); }
      return { rule, n, hands, stock: deck, discard: [start], turn: 0, dir: 1, pending: 0, suit: null, free: false, drawn: null, seed: (rng.int(2147483647) + 1) >>> 0, dry: 0, log: null, tn: tune };
    },
    moves(s) {
      if (rules.result(s)) return [];
      const hand = s.hands[s.turn], out = [];
      const add = (c) => { if (rank(c) === 'B' && s.pending === 0) SUITS.forEach((su) => out.push({ card: c, suit: su })); else out.push({ card: c }); };
      if (s.drawn) {
        if (canPlay(s, s.drawn)) add(s.drawn);
        out.push({ pass: true });
        return out;
      }
      const seen = new Set();
      for (const c of hand) if (!seen.has(c) && canPlay(s, c)) { seen.add(c); add(c); }
      out.push({ draw: true });
      return out;
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      if (m.pass) { s.drawn = null; s.turn = nextSeat(s, p); s.log = { p, a: 'pass' }; return s; }
      if (m.draw) {
        if (s.pending > 0) {
          const got = take(s, p, s.pending);
          s.log = { p, a: 'penalty', n: got.length };
          s.free = isJoker(top(s));
          s.pending = 0;
          s.turn = nextSeat(s, p);
          s.dry = got.length ? 0 : s.dry + 1;
          return s;
        }
        const got = take(s, p, 1);
        s.log = { p, a: 'draw', n: got.length };
        s.dry = got.length ? 0 : s.dry + 1;
        if (got.length && canPlay(s, got[0])) s.drawn = got[0];
        else s.turn = nextSeat(s, p);
        return s;
      }
      const c = m.card, hand = s.hands[p];
      hand.splice(hand.indexOf(c), 1);
      s.discard.push(c);
      s.suit = null; s.free = false; s.drawn = null; s.dry = 0;
      const log = { p, a: 'play', card: c };
      const r = rank(c);
      if (r === '2') { s.pending += tn(s, 'two'); s.turn = nextSeat(s, p); log.to = s.turn; log.n = s.pending; }
      else if (r === 'X') { s.pending += tn(s, 'joker'); s.turn = nextSeat(s, p); log.to = s.turn; log.n = s.pending; }
      else if (r === '7' || (r === 'H' && s.rule === 'king')) { s.turn = p; log.again = true; }
      else if (r === '8') { log.skip = nextSeat(s, p); s.turn = nextSeat(s, p, 2); }
      else if (r === 'B') { s.suit = m.suit; log.suit = m.suit; s.turn = nextSeat(s, p); }
      else if (r === 'A') { s.dir = -s.dir; log.rev = true; if (s.n === 2) { s.turn = p; log.again = true; } else s.turn = nextSeat(s, p); }
      else s.turn = nextSeat(s, p);
      s.log = log;
      return s;
    },
    result(s) {
      const w = s.hands.findIndex((h) => h.length === 0);
      if (w >= 0) return { winner: w };
      // stuck (no cards left to draw and nobody can play): whoever has the fewest cards wins
      if (s.dry >= s.n * 2) {
        const min = Math.min(...s.hands.map((h) => h.length)), who = s.hands.map((h, i) => (h.length === min ? i : -1)).filter((i) => i >= 0);
        return { winner: who.length === 1 ? who[0] : -1 };
      }
      return null;
    },
    score: (s, i) => s.hands[i].length,
    ai(s, level, rng) {
      if (level == null) level = cpuLevel;
      const ms = rules.moves(s);
      if (!ms.length) return null;
      const plays = ms.filter((m) => m.card);
      const hand = s.hands[s.turn];
      const bestSuit = (without) => {
        const cnt = { h: 0, r: 0, s: 0, k: 0 };
        hand.forEach((c) => { if (c !== without && !isJoker(c) && rank(c) !== 'B') cnt[suit(c)]++; });
        return SUITS.slice().sort((a, b) => cnt[b] - cnt[a] || SUITS.indexOf(a) - SUITS.indexOf(b))[0];
      };
      const pickJack = (c) => ms.find((m) => m.card === c && m.suit === bestSuit(c));
      if (!plays.length) return ms[ms.length - 1];
      // Sandbox: err scales the chance of a careless move and the noise (1 in the real game: the same draws)
      const e = tn(s, 'err');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(ms);
      if (level === 0) {
        if (rng.chance(Math.min(1, 0.12 * e))) return ms[ms.length - 1];
        const m = rng.pick(plays);
        return m.suit ? (rng.chance(0.5) ? pickJack(m.card) : m) : m;
      }
      const nxt = s.hands[nextSeat(s, s.turn)].length;
      const danger = nxt <= 2;
      let best = null, bv = -Infinity;
      for (const m of plays) {
        if (m.suit && m.suit !== bestSuit(m.card)) continue;
        const c = m.card, r = rank(c);
        let v = 0;
        const rest = hand.filter((x) => x !== c);
        if (s.pending > 0) v += r === '2' ? 6 : 3; // prefer a 2 over your joker
        if (r === 'X') v += danger ? 9 : level === 2 && rest.length > 2 ? -4 : 1;
        if (r === '2') v += danger ? 6 : 2;
        if (r === '8') v += danger ? 5 : 1.5;
        if (r === 'B') v += rest.length <= 1 ? 4 : -5;
        if (s.rule === 'strict' && rest.length === 1 && SPECIAL.has(rank(rest[0]))) v += 3; // don't play your last action card as your final card
        if (s.rule === 'strict' && SPECIAL.has(r) && rest.length <= 2) v += 2;
        if (r === '7' || (r === 'H' && s.rule === 'king') || (r === 'A' && s.n === 2)) v += rest.some((x) => x !== c && (suit(x) === suit(c) || rank(x) === r || isJoker(x) || rank(x) === 'B')) ? 4 : -1;
        if (r === 'A' && s.n > 2) v += danger ? 3 : 0.5;
        // a suit you hold many of: then you can play again later
        if (!isJoker(c)) v += rest.filter((x) => suit(x) === suit(c)).length * 0.8;
        v += RANKS.indexOf(r) * 0.05;
        if (level === 1) v += rng.next() * 3 * e;
        else v += rng.next() * 0.3 * e;
        if (v > bv) { bv = v; best = m; }
      }
      if (!best) best = plays[0];
      if (s.drawn && level === 1 && rng.chance(Math.min(1, 0.15 * e))) return ms[ms.length - 1];
      return best;
    },
  };

  /* ---------- against more computers ---------- */
  let cpuLevel = 1; // computer level when the engine passes none (game with multiple computers)
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8'];

  /* ---------- levels ---------- */
  // [computers, level, hand size, rules, goal] with goal 'win' or 'top2' (win or finish second)
  const LV = [];
  const add = (n, cpus, ai, hand, rule, need) => { for (let i = 0; i < n; i++) LV.push([cpus, ai, hand, rule, need || 'win']); };
  add(4, 1, '0', 7, 'classic'); add(2, 1, '0', 5, 'classic'); add(4, 1, '1', 7, 'classic'); add(2, 1, '1', 7, 'strict');
  add(3, 2, '0', 7, 'classic'); add(2, 2, '1', 7, 'classic', 'top2'); add(2, 2, '1', 7, 'classic'); add(2, 2, '1', 7, 'king'); add(2, 2, '1', 5, 'strict'); add(1, 2, '2', 7, 'classic');
  add(3, 3, '0', 7, 'classic', 'top2'); add(3, 3, '1', 7, 'classic', 'top2'); add(2, 3, '1', 7, 'classic'); add(2, 3, '1', 7, 'king'); add(2, 3, '2', 7, 'classic', 'top2');
  add(2, 1, '2', 7, 'classic'); add(2, 2, '2', 7, 'classic'); add(1, 2, '2', 7, 'strict'); add(2, 3, '2', 7, 'classic'); add(1, 3, '2', 5, 'classic'); add(1, 3, '2', 7, 'king');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const RULE_TXT = { classic: '', strict: T(', strict', ', streng'), king: T(', king again', ', heer nog eens') };
  const levels = {
    count: LV.length,
    worlds: [[T('One on one', 'Eén tegen één'), 1], [T('Three at the table', 'Drie aan tafel'), 13], [T('Full table', 'Volle tafel'), 25], [T('Card shark', 'Kaarthaai'), 37]],
    get(n) {
      const [cpus, ai, hand, rule, need] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = cpus === 1 ? T('the ', 'de ') + AI_TXT[ai] + ' computer' : cpus + ' ' + AI_TXT[ai] + ' computers';
      const extra = (hand === 5 ? T(', 5 cards', ', 5 kaarten') : '') + RULE_TXT[rule];
      const c = {
        options: { cpus, ai, hand, rule },
        goal: (need === 'top2' ? T('Win or come second against ', 'Win of word tweede tegen ') : T('Beat ', 'Win van ')) + who + (extra ? ' (' + extra.slice(2) + ')' : ''),
        stars: (r) => (!r.win ? 1 : r.data && r.data.drawn <= 4 ? 3 : 2),
        starsText: T('Three stars: win and draw at most 4 cards.', 'Drie sterren: win en pak hoogstens 4 kaarten.') + (need === 'top2' ? T(' Coming second: 1 star.', ' Tweede worden: 1 ster.') : ''),
      };
      if (need === 'top2') c.pass = (r) => !!(r.win || (r.data && r.data.rank <= 2));
      return c;
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let track = null; // per game: { me, drawn, maxHand, stack, last }
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function follow(prev, s, info) {
    const me = seatOf(info);
    if (me == null) return;
    if (!track) track = { me, drawn: 0, maxHand: s.hands[me].length, stack: 0, last: null };
    track.me = me;
    track.maxHand = Math.max(track.maxHand, s.hands[me].length);
    const L = s.log;
    if (!prev || prev === s || !L || L.p !== me) return;
    if (L.a === 'draw' || L.a === 'penalty') track.drawn += L.n || 0;
    if (L.a === 'play') { if (L.to != null && L.n >= 7) track.stack = Math.max(track.stack, L.n); if (!s.hands[me].length) track.last = L.card; }
  }
  function collect(ctx, final) {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, players: s.n };
    const mine = s.hands[me].length;
    const d = { vsAI, players: s.n, rule: s.rule || 'classic', won: r.winner === me, rank: 1 + s.hands.filter((h, i) => i !== me && h.length < mine).length,
      drawn: track ? track.drawn : 0, maxHand: track ? track.maxHand : 0, stack: track ? track.stack : 0, last: track && track.last ? rank(track.last) : null };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }
  let final = null;

  const game = App.registerBoardGame({
    undo: false,
    id: 'crazy-eights', name: T('Crazy Eights', 'Pesten'), cat: 'cards',
    by: 'IAMichan', added: '2026-12-07',
    desc: T('The classic card game: who gets rid of their cards first?', 'Het klassieke kaartspel: wie is als eerste door zijn kaarten heen?'),
    tags: 'kaarten pestkaarten uno eenentwintigen cards crazy eights pesten',
    icon: '<rect x="3.5" y="5" width="10" height="14" rx="1.8" transform="rotate(-10 8.5 12)"/><rect x="10" y="4.5" width="10" height="14" rx="1.8" transform="rotate(8 15 11.5)"/><path d="M15.2 9.3c-.6-.8-2-.4-1.7.7.2.8 1.7 1.8 1.7 1.8s1.5-1 1.7-1.8c.3-1.1-1.1-1.5-1.7-.7z"/>',
    help: T(
      '<p>This is Pesten, the Dutch version of Crazy Eights: the jack is the wild card and the 8 makes the next player skip a turn.</p>'
      + '<p>Everyone gets 7 cards. Take turns playing a card onto the pile with the same <b>suit</b> or the same <b>value</b>. If you can\'t or don\'t want to, draw a card; if it fits, you can play it straight away. When the draw pile runs out, the discard pile (except its top card) is shuffled into a new one. The first to run out of cards wins. If nobody can play and there is nothing left to draw, the player with the fewest cards wins.</p>'
      + '<p><b>Action cards</b><br>2: the next player draws 2 cards.<br>Joker: the next player draws 5 cards, and after that anything goes.<br>You can pass on a 2 or joker with a 2 or joker of your own; the penalty then adds up.<br>7: you go again.<br>8: the next player skips a turn.<br>Jack: can always be played (except on a 2 or joker that still has to be drawn), and you pick the suit the next player must follow.<br>Ace: the direction of play reverses (with two players you go again).</p>'
      + '<h3>Variants</h3><ul><li><b>5 cards</b>: everyone starts with 5 cards instead of 7. Shorter and fiercer.</li>'
      + '<li><b>Strict</b>: you may not go out on an action card (2, 7, 8, jack, ace or joker). So keep a plain card for last.</li>'
      + '<li><b>King again</b>: a king also lets you go again.</li>'
      + '<li><b>More computers</b>: play with three or four at the table against 2 or 3 computers.</li></ul>'
      + '<p>Playing together on one device, hand the device over after your turn so nobody sees anyone else\'s cards.</p>',
      '<p>Iedereen krijgt 7 kaarten. Om de beurt leg je een kaart op de stapel met dezelfde <b>kleur</b> of dezelfde <b>waarde</b>. Kun of wil je niet, dan pak je een kaart; past die, dan mag je hem meteen opleggen. Is de trekstapel op, dan wordt de aflegstapel (behalve de bovenste kaart) geschud als nieuwe trekstapel. Wie als eerste geen kaarten meer heeft, wint. Kan niemand meer en is er niets meer te pakken, dan wint wie de minste kaarten heeft.</p>'
        + '<p><b>Pestkaarten</b><br>2: de volgende pakt 2 kaarten.<br>Joker: de volgende pakt 5 kaarten, en daarna mag alles.<br>Een 2 of joker kun je doorgeven met een eigen 2 of joker; de straf telt dan op.<br>7: je bent nog een keer.<br>8: de volgende slaat een beurt over.<br>Boer: mag altijd (behalve op een 2 of joker die nog gepakt moet worden), en je kiest de kleur die de volgende moet volgen.<br>Aas: de speelrichting draait om (met z\'n tweeën ben je nog een keer).</p>'
        + '<h3>Varianten</h3><ul><li><b>5 kaarten</b>: iedereen begint met 5 in plaats van 7 kaarten. Korter en feller.</li>'
        + '<li><b>Streng</b>: je mag niet uitgaan met een pestkaart (2, 7, 8, boer, aas of joker). Houd dus een gewone kaart over.</li>'
        + '<li><b>Heer nog eens</b>: ook met een heer ben je nog een keer.</li>'
        + '<li><b>Meer computers</b>: speel met z\'n drieën of vieren aan tafel tegen 2 of 3 computers.</li></ul>'
        + '<p>Samen op één toestel geef je het toestel na je beurt door, zodat niemand elkaars kaarten ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card that lights up', 'Tik op een kaart die oplicht'), do: T('Play the card', 'Kaart opleggen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a suit', 'Tik op een kleur'), do: T('Choose the suit after a jack', 'Kleur kiezen na een boer') },
      { keys: 'Enter', pad: 'A', touch: T('Tap the face-down pile or Draw a card', 'Tik op de dichte stapel of Pak een kaart'), do: T('Draw a card', 'Een kaart pakken') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Pass', 'Tik op Passen'), do: T('Pass after drawing', 'Passen na het pakken') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Show my cards', 'Tik op Toon mijn kaarten'), do: T('Show your cards on a shared device', 'Je kaarten tonen op een gedeeld toestel') },
    ],
    players: { min: 2, max: 4 },
    options: [
      { key: 'hand', label: T('Cards', 'Kaarten'), choices: [[7, T('7 cards', '7 kaarten')], [5, T('5 cards', '5 kaarten')]], def: 7 },
      { key: 'rule', label: T('Rules', 'Regels'), choices: [['classic', T('Classic', 'Klassiek')], ['strict', T('Strict', 'Streng')], ['king', T('King again', 'Heer nog eens')]], def: 'classic' },
    ],
    levels,
    tune: TUNE,
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the penalties for a 2 and a joker, the number of jokers and the computer\'s mistakes.', 'Zandbak: speel met de straf voor een 2 en een joker, het aantal jokers en de fouten van de computer.') }],
    achievements: [
      { id: 'table', name: T('King of the table', 'Tafelkoning'), desc: T('Beat three computers at once.', 'Win van drie computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players === 4) },
      { id: 'clean', name: T('Clean hands', 'Schone handen'), desc: T('Win without drawing a single card.', 'Win zonder één kaart te pakken.'), icon: 'starFill', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.drawn === 0) },
      { id: 'stacker', name: T('Stacker', 'Stapelaar'), desc: T('Make the next player draw or pass on 7 or more cards.', 'Laat de volgende 7 of meer kaarten pakken of doorgeven.'), icon: 'flame', test: (e) => !!(e.data && e.data.stack >= 7) },
      { id: 'lastjack', name: T('Last jack', 'Laatste boer'), desc: T('Go out with a jack.', 'Ga uit met een boer.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.last === 'B') },
      { id: 'comeback', name: T('Comeback', 'Wederopstanding'), desc: T('Win after having 12 or more cards in your hand.', 'Win nadat je 12 of meer kaarten in je hand had.'), icon: 'bolt', test: (e) => !!(e.data && e.data.won && e.data.maxHand >= 12) },
      { id: 'strict', name: T('Strict but fair', 'Streng maar eerlijk'), desc: T('Beat the computer in a Strict game.', 'Win een strenge pot van de computer.'), icon: 'flag', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.rule === 'strict') },
      { id: 'streak', name: T('Troublemaker', 'Pestkop'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'trophy', test: () => App.records('crazy-eights').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .ce { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 14px; position: relative; }
    .ce-table { max-width: 560px; display: flex; align-items: center; justify-content: center; gap: 22px; padding: 22px 16px; width: 100%; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); outline: 2px solid var(--ill-ink); outline-offset: -2px; }
    .ce-pile { position: relative; width: 72px; height: 104px; flex: none; }
    .ce-pile > .ce-card { position: absolute; inset: 0; }
    .ce-stock { border: 0; padding: 0; background: none; cursor: default; display: flex; flex-direction: column; align-items: center; gap: 7px; font-size: 12px; color: #E8F2EA; }
    .ce-stock .ce-pile::before, .ce-stock .ce-pile::after { content: ""; position: absolute; inset: 0; border-radius: 9px; background: #B83A33; border: 2px solid var(--ill-ink); }
    .ce-stock .ce-pile::before { transform: translate(4px, 4px); } .ce-stock .ce-pile::after { transform: translate(2px, 2px); }
    .ce-stock .ce-pile:has(.empty)::before, .ce-stock .ce-pile:has(.empty)::after { display: none; }
    .ce-stock .ce-pile > .ce-card { z-index: 1; }
    .ce-stock.can { cursor: pointer; }
    .ce-stock.can .ce-pile { animation: ce-nudge 1.8s ease-in-out infinite; }
    .ce-stock small { font-variant-numeric: tabular-nums; font-weight: 600; background: rgba(0,0,0,.22); padding: 1px 8px; border-radius: 99px; }
    .ce-status:empty { display: none; }
    .ce-status { display: flex; flex-direction: column; gap: 6px; min-width: 92px; }
    .ce-chip { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); white-space: nowrap; animation: pop .25s var(--ease); }
    .ce-chip.bad { background: var(--p-yellow); color: var(--ill-ink); }
    .ce-chip .sy { display: inline-flex; color: var(--ill-ink); } .ce-chip .sy svg { width: 14px; height: 14px; }
    .ce-chip .sy.red { color: var(--p-red); }
    .ce-card { width: 72px; height: 104px; border-radius: 9px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; user-select: none; flex: none; font-family: var(--font); }
    .ce-card.red { color: var(--p-red); }
    .ce-card .tl, .ce-card .br { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 16px; letter-spacing: -.05em; }
    .ce-card .tl { top: 5px; left: 5px; } .ce-card .br { bottom: 5px; right: 5px; transform: rotate(180deg); }
    .ce-card .su { width: 12px; height: 12px; margin-top: 2px; }
    .ce-card .pip { position: absolute; inset: 0; display: grid; place-items: center; }
    .ce-card .pip .big { width: 40%; height: auto; filter: drop-shadow(0 1.5px 0 rgba(35,31,42,.25)); }
    .ce-card .pip .fig { width: 58%; height: auto; }
    .ce-card.joker { color: var(--p-purple); }
    .ce-card.joker .tl, .ce-card.joker .br { font-size: 13px; }
    .ce-card.back { background: #B83A33; border-color: var(--ill-ink);
      background-image: radial-gradient(circle at 50% 50%, #F2C641 0 7px, var(--ill-ink) 7.5px 9px, transparent 9.5px),
        repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 8px), repeating-linear-gradient(-45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 8px);
      box-shadow: inset 0 0 0 4px #FFFCF3, inset 0 0 0 5.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .ce-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-shadow: none; }
    .ce-discard .ce-card { transform: rotate(var(--rot)); }
    .ce-discard .ce-card.in { animation: ce-in .38s var(--ease); }
    .ce-hand { display: flex; justify-content: center; width: 100%; padding: 14px 8px 4px; min-height: 126px; }
    .ce-slot { flex: 0 1 76px; min-width: 0; display: flex; }
    .ce-slot:last-child { flex: none; }
    .ce-hand .ce-card { cursor: default; transition: transform .18s var(--ease), box-shadow .18s, filter .18s; }
    .ce-hand .ce-card.ok { cursor: pointer; transform: translateY(-12px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    @media (hover: hover) { .ce-hand .ce-card.ok:hover { transform: translateY(-18px) rotate(-1.5deg); } }
    .ce-hand.mine .ce-card:not(.ok) { filter: brightness(.9) saturate(.75); }
    .ce-hand .ce-card.new { animation: ce-deal .4s var(--ease) both; }
    .ce-hand.backs .ce-slot { flex-basis: 26px; }
    .ce-actions { display: flex; gap: 8px; justify-content: center; min-height: 34px; }
    .ce-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .ce-note b { color: var(--ink); }
    .ce-suits { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 70%, transparent); backdrop-filter: blur(3px); border-radius: 20px; z-index: 5; animation: fade .15s; }
    .ce-suits > div { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-lg); padding: 18px; display: flex; flex-direction: column; gap: 12px; align-items: center; animation: sheet .25s var(--ease); }
    .ce-suits b { font-size: 15px; }
    .ce-suits .row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .ce-suits .row button svg { width: 30px; height: 30px; }
    .ce-suits .row button { width: 64px; height: 72px; border-radius: 12px; border: 2px solid var(--ill-ink); background: #FFFCF3; box-shadow: 0 3px 0 rgba(35,31,42,.28); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 28px; line-height: 1; color: var(--ink); transition: border-color .15s, transform .1s; }
    .ce-suits .row button small { font-size: 11px; color: #5B5560; }
    .ce-suits .row button { color: var(--ill-ink); }
    .ce-suits .row button.red { color: var(--p-red); }
    @media (hover: hover) { .ce-suits .row button:hover { transform: translateY(-2px); } }
    .ce-suits .row button:active { transform: scale(.95); }
    .ce-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; animation: fade .25s; }
    .ce-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .ce-cover h3 { margin: 4px 0 0; font-size: 18px; letter-spacing: -.02em; }
    .ce-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    .tb-players:has(+ .board-stage .ce) .tb-player b { display: block; }
    @media (max-width: 520px) {
      .tb-players:has(+ .board-stage .ce):has(> :nth-child(4)) { display: grid; grid-template-columns: 1fr 1fr; }
      .tb-players:has(+ .board-stage .ce):has(> :nth-child(3)) .tb-player { padding: 8px 10px; gap: 7px; }
    }
    @keyframes ce-in { from { transform: translateY(40px) rotate(0) scale(.9); opacity: 0; } to { transform: rotate(var(--rot)); opacity: 1; } }
    @keyframes ce-deal { from { transform: translateY(-30px) scale(.9); opacity: 0; } }
    @keyframes ce-nudge { 0%, 100% { transform: none; } 50% { transform: translateY(-3px); } }
    @media (max-width: 420px) {
      .ce-table { gap: 14px; padding: 14px 10px; }
      .ce-card, .ce-pile { width: 62px; height: 90px; }
      .ce-slot { flex-basis: 66px; }
      .ce-card .tl, .ce-card .br { font-size: 14px; }
      .ce-card .su { width: 10px; height: 10px; }
      .ce-status { min-width: 0; }
    }
    `,
    view: {
      mount(el, api) {
        const { h, toast } = api.ctx;
        track = null; final = null;
        const wrap = h('div', { class: 'ce' + (api.players.length > 2 ? ' crowd' : '') });
        const stockBtn = h('button', { class: 'ce-stock', 'aria-label': T('Draw a card', 'Pak een kaart'), onclick: () => doMove({ draw: true }) });
        const discardEl = h('div', { class: 'ce-pile ce-discard', 'aria-label': T('Discard pile', 'Aflegstapel') });
        const status = h('div', { class: 'ce-status' });
        const table = h('div', { class: 'ce-table' }, stockBtn, discardEl, status);
        const note = h('div', { class: 'ce-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'ce-hand' });
        const actions = h('div', { class: 'ce-actions' });
        wrap.append(table, note, handEl, actions);
        el.appendChild(wrap);

        let viewer = null, coverFor = null, coverTimer = null, prevS = null, lastInfo = null, shownHand = null, shownSeat = null;
        const rot = (c, i) => { let x = 0; for (const ch of c) x = (x * 31 + ch.charCodeAt(0)) % 997; return ((x % 13) - 6) * 1.1 + (i % 2 ? 2 : -2) + 'deg'; };

        function cardEl(c) {
          if (isJoker(c)) return h('div', { class: 'ce-card joker', 'aria-label': 'Joker' }, h('span', { class: 'tl' }, '★'), h('span', { class: 'pip', html: faceSvg('X') }), h('span', { class: 'br' }, '★'));
          const r = rank(c), su = suit(c), face = 'BVH'.includes(r);
          return h('div', { class: 'ce-card' + (red(c) ? ' red' : '') + (face ? ' face' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: face ? faceSvg(r, su) : suitSvg(su, 'big') }),
            h('span', { class: 'br', html: showRank(r) + suitSvg(su) }));
        }
        const back = () => h('div', { class: 'ce-card back' });
        const order = (c) => (isJoker(c) ? 100 : SUITS.indexOf(suit(c)) * 20 + RANKS.indexOf(rank(c)));
        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        const name = (i) => lastInfo.players[i].name;

        function doMove(m) {
          const want = JSON.stringify(m);
          const legal = api.legal().find((x) => JSON.stringify(x) === want);
          if (!legal || !canAct()) return;
          api.move(legal);
        }
        let canActNow = false;
        const canAct = () => canActNow && api.myTurn();

        function pickSuit(c) {
          const box = h('div', { class: 'ce-suits', onclick: (e) => { if (e.target === box) box.remove(); } },
            h('div', null, h('b', null, T('Which suit will it be?', 'Welke kleur wordt het?')),
              h('div', { class: 'row' }, SUITS.map((su) => h('button', { class: su === 'h' || su === 'r' ? 'red' : '', 'aria-label': SUIT_NAME[su], onclick: () => { box.remove(); doMove({ card: c, suit: su }); }, html: suitSvg(su) + '<small>' + SUIT_NAME[su] + '</small>' }))),
              h('button', { class: 'btn sm ghost', onclick: () => box.remove() }, T('Cancel', 'Annuleren'))));
          wrap.appendChild(box);
        }

        function describe(s) {
          const L = s.log;
          if (!L) return '';
          const who = name(L.p);
          if (L.a === 'pass') return who + T(' passes.', ' past.');
          if (L.a === 'penalty') return who + T(' draws ', ' pakt ') + L.n + (L.n === 1 ? T(' card.', ' kaart.') : T(' cards.', ' kaarten.'));
          if (L.a === 'draw') return L.n ? who + T(' draws a card.', ' pakt een kaart.') : T('The pile is empty.', 'De stapel is op.');
          let t = T(who + ' plays ' + cardShort(L.card), who + ' legt ' + cardShort(L.card) + ' op');
          if (L.to != null) t += '. ' + T(name(L.to) + ' must draw ' + L.n + ' or pass it on', name(L.to) + ' moet ' + L.n + ' pakken of doorgeven');
          else if (L.suit) t += T(' and picks ', ' en kiest ') + SUIT_NAME[L.suit];
          else if (L.skip != null) t += '. ' + name(L.skip) + T(' skips a turn', ' slaat een beurt over');
          else if (L.rev && !L.again) t += T(' and reverses the direction', ' en draait de richting om');
          if (L.again) t += T(' and goes again', ' en is nog een keer');
          return t + '.';
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'ce-hand';
          handEl.replaceChildren(h('div', { class: 'ce-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; shownHand = null; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren();
          shownSeat = null;
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          const over = !!info.result;
          wrap.querySelectorAll('.ce-suits').forEach((x) => x.remove());
          // table
          stockBtn.replaceChildren(h('div', { class: 'ce-pile' }, s.stock.length ? back() : h('div', { class: 'ce-card empty' })), h('small', null, s.stock.length + T(' left', ' over')));
          const shown = s.discard.slice(-3);
          const topChanged = !prevS || top(prevS) !== top(s) || prevS.discard.length !== s.discard.length;
          discardEl.replaceChildren(...shown.map((c, i) => { const e = cardEl(c); e.style.setProperty('--rot', rot(c, s.discard.length - shown.length + i)); if (i === shown.length - 1 && topChanged && prevS && s.log && s.log.a === 'play') e.classList.add('in'); return e; }));
          const chips = [];
          if (s.pending) chips.push(h('span', { class: 'ce-chip bad' }, T('Draw: ', 'Pakken: ') + s.pending));
          if (s.suit) chips.push(h('span', { class: 'ce-chip' }, T('Suit ', 'Kleur '), h('span', { class: 'sy' + (s.suit === 'h' || s.suit === 'r' ? ' red' : ''), html: suitSvg(s.suit), 'aria-label': SUIT_NAME[s.suit] })));
          if (s.free && !s.pending) chips.push(h('span', { class: 'ce-chip' }, T('Anything goes', 'Alles mag')));
          if (s.n > 2) chips.push(h('span', { class: 'ce-chip' }, s.dir > 0 ? T('Direction →', 'Richting →') : T('Direction ←', 'Richting ←')));
          s.hands.forEach((hd, i) => { if (hd.length === 1 && !over) chips.push(h('span', { class: 'ce-chip bad' }, info.players[i].name + T(': last card', ': laatste kaart'))); });
          status.replaceChildren(...chips);

          // who may look?
          let seat = seatFixed(info);
          if (seat == null) {
            if (!over && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
              }
              if (!coverTimer || viewer == null) { canActNow = false; stockBtn.classList.remove('can'); note.textContent = describe(s); return cover(s, info); }
            }
            seat = viewer == null ? s.turn : viewer;
          }
          canActNow = info.myTurn && seat === s.turn && !over;
          const legal = canActNow ? api.legal() : [];
          const playable = new Set(legal.filter((m) => m.card).map((m) => m.card));
          stockBtn.classList.toggle('can', canActNow && !s.drawn);
          stockBtn.disabled = !(canActNow && !s.drawn);

          // hand
          const hand = s.hands[seat].slice().sort((a, b) => order(a) - order(b));
          const fresh = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
          handEl.className = 'ce-hand' + (canActNow ? ' mine' : '');
          handEl.style.setProperty('--c', info.players[seat].color);
          handEl.replaceChildren(...hand.map((c, i) => {
            const e = cardEl(c);
            if (playable.has(c)) { e.classList.add('ok'); e.tabIndex = 0; e.setAttribute('role', 'button'); }
            if (fresh.has(c)) { e.classList.add('new'); e.style.animationDelay = i * 0 + [...fresh].indexOf(c) * 0.08 + 's'; }
            const act = () => { if (!playable.has(c)) return; if (rank(c) === 'B' && !s.pending) pickSuit(c); else doMove({ card: c }); };
            e.onclick = act;
            e.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } };
            return h('div', { class: 'ce-slot' }, e);
          }));
          shownHand = hand; shownSeat = seat;

          // buttons and explanation
          const btns = [];
          if (canActNow) {
            if (s.drawn) btns.push(h('button', { class: 'btn sm', onclick: () => doMove({ pass: true }) }, T('Pass', 'Passen')));
            else btns.push(h('button', { class: 'btn sm', onclick: () => doMove({ draw: true }) }, s.pending ? T('Draw ' + s.pending + ' cards', 'Pak ' + s.pending + ' kaarten') : T('Draw a card', 'Pak een kaart')));
          }
          actions.replaceChildren(...btns);
          const what = describe(s);
          if (over) note.textContent = what;
          else if (canActNow) {
            let todo = s.drawn ? (playable.size ? T('Play the card you drew or pass.', 'Leg de gepakte kaart op of pas.') : T('Pass.', 'Pas.')) : s.pending ? T('Play a 2 or joker, or draw ' + s.pending + '.', 'Leg een 2 of joker op, of pak ' + s.pending + '.') : playable.size ? T('Your turn.', 'Jij bent aan zet.') : T('You can\'t play: draw a card.', 'Je kunt niet: pak een kaart.');
            note.replaceChildren(what ? what + ' ' : '', h('b', null, todo));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, info.players[s.turn].name), T('\'s turn.', ' is aan zet.'));
        }
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            lastInfo = info;
            follow(prevS, s, info);
            if (info.over) final = { s, info };
            if (prevS && s !== prevS && !info.over) {
              s.hands.forEach((hd, i) => { if (hd.length === 1 && prevS.hands[i] && prevS.hands[i].length !== 1) toast(info.players[i].name + T(': Last card!', ': Laatste kaart!')); });
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* Custom finish (data for levels and achievements) and playing against 2 or 3 computers. The engine only
     knows one opponent against the computer; with more computers the game starts as 'together' with
     computer players, and here the result is viewed from the player's side again. */
  const mount0 = game.mount;
  function crowd(root, c, ctx, cpus, lvl) {
    const me = App.profile.active();
    const colors = RIVALS.filter((x) => x.toLowerCase() !== String(me.color || '').toLowerCase());
    c.players = [{ name: me.name, avatar: me.avatar, color: me.color, local: true }]
      .concat(CPU.slice(0, cpus).map(([name, avatar], i) => ({ name, avatar, color: colors[i], ai: true })));
    c.__crowd = lvl;
    cpuLevel = lvl;
    let mounting = true;
    Object.defineProperty(c, 'mode', { get: () => (mounting ? 'local' : ctx.mode), configurable: true });
    try { return mount0.call(game, root, c); } finally { mounting = false; }
  }
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => {
      o = Object.assign({}, o);
      const data = collect(ctx, final);
      if (c.__crowd != null) {
        // game with more computers: won = the player wins
        const w = o.winnerPlayer;
        o.win = o.winner === -1 ? undefined : !!(w && !w.ai);
        o.title = !w ? T('Draw', 'Gelijkspel') : o.win ? T('You won!', 'Gewonnen!') : w.name + T(' wins', ' wint');
        o.text = o.win ? '' : data.rank ? T('You finish ' + data.rank + (['', 'st', 'nd', 'rd'][data.rank] || 'th') + '.', 'Jij eindigt als ' + data.rank + 'e.') : '';
        o.options = Object.assign({}, o.options, { ai: String(c.__crowd), cpus: c.players.length - 1 });
        if (o.win && !ctx.sandbox) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    if (ctx.mode === 'level') {
      const cpus = +ctx.option('cpus', 1);
      if (cpus > 1) return crowd(root, c, ctx, Math.min(3, cpus), +ctx.option('ai', '1'));
    }
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // extra choice on the start screen: against 2 or 3 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const n = +ctx.setting('cpus', 2) === 3 ? 3 : 2;
        const pick = ctx.seg([[2, '2 computers'], [3, '3 computers']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('At the table', 'Aan tafel'), pick]]), btn);
      }
    }
    return out;
  };
})();
