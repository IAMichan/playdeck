/* Hearts (Harten jagen): the classic trick-avoiding card game for four seats with a full 52-card deck.
   1 to 4 people take seats; the computer plays the empty ones. Every heart you take costs 1 point and the queen of
   spades 13. Take them all ("shoot the moon") and everyone else gets 26 instead. The lowest total wins once someone
   reaches the target.

   Cards are strings: rank + suit ('2k', '10h', 'Vs'). Suits (Dutch initials, as in the other card games): h hearts,
   r diamonds, s spades, k clubs. Ranks from low to high: 2-10, B (jack), V (queen), H (king), A (ace).
   Moves: { pass: ['2k', 'Vs', 'Ah'] } (three cards to pass, in deck order), { card: 'Vs' }.

   As in js/games/klaverjassen.js the computer players live inside the rules: after every move by a person, apply()
   lets the computer seats act until a person has to act again, with a seeded generator derived from the state. So
   apply() stays pure and Nearby, Online, At your pace and replays all see the same game. Every apply() records what
   happened in state.ev, which the view plays back card by card. Hands are hidden in the view only. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['k', 'r', 's', 'h']; // hand order: clubs, diamonds, spades, hearts (black and red alternate)
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
  const RANK_NAME = { B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer'), A: T('ace', 'aas') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);
  const QUEEN = 'Vs', TWO = '2k';

  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const rv = (c) => RANKS.indexOf(rank(c));
  const showRank = (r) => RANK_SHOW[r] || r;
  const cardName = (c) => T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c)));
  const cardShort = (c) => SUIT_SYM[suit(c)] + showRank(rank(c));
  const byDeck = (a, b) => DECK.indexOf(a) - DECK.indexOf(b);

  /* ---------- options and tune ---------- */
  const TUNE = [
    { key: 'queen', name: T('Queen of spades', 'Schoppenvrouw'), desc: T('Penalty points for taking the queen of spades.', 'Strafpunten voor wie de schoppenvrouw pakt.'), min: 5, max: 26, step: 1, def: 13, restart: true },
    { key: 'moon', name: T('Shooting the moon', 'Alles halen'), desc: T('1: taking every penalty card gives the others the points instead. 0: no moon.', '1: wie alle strafkaarten haalt, geeft de punten aan de anderen. 0: zonder.'), min: 0, max: 1, step: 1, def: 1, restart: true },
    { key: 'speed', name: T('Card speed', 'Snelheid kaarten'), desc: T('How fast the computer players lay their cards.', 'Hoe snel de computerspelers hun kaarten leggen.'), min: 0.5, max: 2.5, step: 0.25, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const tuneOf = (o) => ({
    queen: Number.isFinite(o && o.tune && o.tune.queen) ? o.tune.queen : 13,
    moon: Number.isFinite(o && o.tune && o.tune.moon) ? o.tune.moon : 1,
  });
  const PASS_TO = [1, 3, 2, 0]; // per round: to the left, to the right, across, keep
  const PASS_TXT = [T('to the left', 'naar links'), T('to the right', 'naar rechts'), T('across', 'naar de overkant'), ''];

  /* ---------- deterministic generators ---------- */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, get seed() { return s; } };
  }

  /* ---------- rules ---------- */
  const penalty = (c, q) => (suit(c) === 'h' ? 1 : c === QUEEN ? q : 0);
  /** The entry ({ s, c }) winning the trick: the highest card of the suit led. */
  function winnerOf(trick) {
    let best = trick[0];
    for (const x of trick) if (suit(x.c) === suit(trick[0].c) && rv(x.c) > rv(best.c)) best = x;
    return best;
  }
  /** The cards a seat may play. The 2 of clubs leads the first trick. Follow suit. On the first trick no penalty
      cards unless you have nothing else. Hearts may not be led before they are broken, unless you only have hearts. */
  function legalCards(hand, trick, broken, first) {
    if (!trick.length) {
      if (first && hand.includes(TWO)) return [TWO];
      if (broken) return hand.slice();
      const safe = hand.filter((c) => suit(c) !== 'h');
      return safe.length ? safe : hand.slice();
    }
    const led = suit(trick[0].c);
    const follow = hand.filter((c) => suit(c) === led);
    if (follow.length) return follow;
    if (first) {
      const clean = hand.filter((c) => suit(c) !== 'h' && c !== QUEEN);
      if (clean.length) return clean;
    }
    return hand.slice();
  }

  const SEATS = { 1: [0, -1, -1, -1], 2: [0, 1, -1, -1], 3: [0, 1, 2, -1], 4: [0, 1, 2, 3] };

  function deal(s) {
    const r = srng(s.seed), deck = DECK.slice();
    for (let j = deck.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [deck[j], deck[x]] = [deck[x], deck[j]]; }
    s.seed = r.seed;
    s.hands = [0, 1, 2, 3].map((p) => deck.slice(p * 13, p * 13 + 13).sort(byDeck));
  }
  const passDir = (s) => (s.pass ? PASS_TO[s.round % 4] : 0);
  function startPlay(s) {
    s.phase = 'play';
    s.act = s.hands.findIndex((h) => h.includes(TWO));
    s.lead = s.act;
  }
  function newRound(s) {
    deal(s);
    s.trick = []; s.hist = []; s.taken = [0, 0, 0, 0]; s.broken = false; s.got = [null, null, null, null];
    s.chosen = [null, null, null, null];
    if (passDir(s)) { s.phase = 'pass'; s.act = 0; nextPasser(s); } else startPlay(s);
  }
  /** During passing, s.act is the first seat that still has to choose (people and computers alike). */
  function nextPasser(s) {
    const i = s.chosen.findIndex((x) => !x);
    if (i >= 0) { s.act = i; return; }
    const d = passDir(s);
    for (let seat = 0; seat < 4; seat++) {
      const to = (seat + d) % 4, give = s.chosen[seat];
      s.hands[seat] = s.hands[seat].filter((c) => !give.includes(c));
      s.got[to] = give.slice();
    }
    for (let seat = 0; seat < 4; seat++) s.hands[seat] = s.hands[seat].concat(s.got[seat]).sort(byDeck);
    s.ev.push({ k: 'swap', d });
    startPlay(s);
  }
  function matchOver(s) {
    if (s.sheet.length >= 40) return true;
    if (Math.max(...s.tot) < s.target) return false;
    const lo = Math.min(...s.tot);
    return s.tot.filter((x) => x === lo).length === 1;
  }
  function endRound(s) {
    const pts = s.taken.slice(), full = 13 + s.tn.queen;
    const moon = s.tn.moon ? pts.findIndex((p) => p === full) : -1;
    const sc = moon >= 0 ? pts.map((_, i) => (i === moon ? 0 : 26)) : pts;
    s.sheet.push({ s: sc, moon, q: s.qby });
    for (let i = 0; i < 4; i++) s.tot[i] += sc[i];
    if (moon >= 0) s.st.moon[moon]++;
    if (s.qby >= 0) s.st.queen[s.qby]++;
    s.ev.push({ k: 'round', i: s.sheet.length - 1 });
    if (matchOver(s)) { s.phase = 'over'; s.ev.push({ k: 'over' }); return; }
    s.round++; s.qby = -1;
    newRound(s);
  }
  /** One decision by the seat to act (a person or a computer). */
  function act(s, seat, m) {
    if (s.phase === 'pass') {
      s.chosen[seat] = m.pass.slice();
      s.ev.push({ k: 'pass', s: seat });
      nextPasser(s);
      return;
    }
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(m.card), 1);
    s.trick.push({ s: seat, c: m.card });
    const brk = !s.broken && suit(m.card) === 'h';
    if (brk) s.broken = true;
    s.ev.push({ k: 'card', s: seat, c: m.card, brk, t: s.trick.map((x) => ({ s: x.s, c: x.c })) });
    if (s.trick.length < 4) { s.act = (seat + 1) % 4; return; }
    const w = winnerOf(s.trick).s;
    const cards = s.trick.map((x) => x.c);
    const p = cards.reduce((a, c) => a + penalty(c, s.tn.queen), 0);
    if (cards.includes(QUEEN)) s.qby = w;
    s.hist.push({ l: s.trick[0].s, c: cards, w });
    s.taken[w] += p;
    s.ev.push({ k: 'trick', w, t: s.trick, p, q: cards.includes(QUEEN) });
    s.trick = []; s.act = w; s.lead = w;
    if (s.hist.length === 13) endRound(s);
  }
  function runBots(s) {
    let guard = 0;
    while (s.phase !== 'over' && s.seats[s.act] < 0 && guard++ < 600) act(s, s.act, botMove(s, s.act));
    if (s.phase !== 'over') s.turn = s.seats[s.act];
  }

  /* ---------- the computer players ---------- */
  /** What a seat may fairly know: the cards it has not seen and the suits other seats are out of. */
  function knowledge(s, seat) {
    const seen = new Set(s.hands[seat]);
    const voids = [0, 1, 2, 3].map(() => ({}));
    const study = (lead, cards) => {
      const led = suit(cards[0]);
      cards.forEach((c, k) => { seen.add(c); if (k > 0 && suit(c) !== led) voids[(lead + k) % 4][led] = true; });
    };
    s.hist.forEach((t) => study(t.l, t.c));
    if (s.trick.length) study(s.trick[0].s, s.trick.map((x) => x.c));
    if (s.got[seat]) s.got[seat].forEach((c) => seen.add(c));
    const unseen = DECK.filter((c) => !seen.has(c));
    return { unseen, voids };
  }
  function pickBest(list, val) {
    let best = list[0], bv = -Infinity;
    for (const c of list) { const v = val(c); if (v > bv) { bv = v; best = c; } }
    return best;
  }
  function botPass(s, seat, r) {
    const hand = s.hands[seat];
    const n = (su) => hand.filter((c) => suit(c) === su).length;
    const danger = (c) => {
      if (s.bot === 0) return r.next();
      const su = suit(c), v = rv(c);
      let d = v * 2;
      if (c === QUEEN) d += n('s') >= 5 ? 6 : 60;
      if (su === 's' && v > 10 && !hand.includes(QUEEN)) d += n('s') >= 5 ? 4 : 40;
      if (su === 'h') d += v * 1.5;
      if (su !== 's' && su !== 'h' && n(su) <= 2) d += 12; // make a suit void
      if (c === TWO) d -= 20;
      return d + r.next() * (s.bot === 1 ? 6 : 1);
    };
    return hand.slice().sort((a, b) => danger(b) - danger(a)).slice(0, 3).sort(byDeck);
  }
  function botPlay(s, seat, r) {
    const lv = s.bot, hand = s.hands[seat], trick = s.trick, pos = trick.length, first = s.hist.length === 0;
    const legal = legalCards(hand, trick, s.broken, first);
    if (legal.length === 1) return legal[0];
    if (lv === 0 && r.next() < 0.45) return legal[Math.floor(r.next() * legal.length)];
    if (lv === 1 && r.next() < 0.08) return legal[Math.floor(r.next() * legal.length)];
    const K = knowledge(s, seat);
    const queenOut = K.unseen.includes(QUEEN) || trick.some((x) => x.c === QUEEN);
    const n = (su) => hand.filter((c) => suit(c) === su).length;
    if (pos === 0) {
      // lead low in a suit where others still follow; keep away from spades while the queen can hurt
      return pickBest(legal, (c) => {
        const su = suit(c), v = rv(c);
        let x = -v * 3;
        const lower = K.unseen.filter((u) => suit(u) === su && rv(u) < v).length;
        x -= lower * 2;
        if (su === 's' && (hand.includes(QUEEN) || (v >= 10 && queenOut))) x -= 40;
        if (su === 's' && !hand.includes(QUEEN) && v < 10 && queenOut && lv >= 2) x += 8; // flush the queen out
        if (su === 'h') x -= 6;
        if (lv >= 2 && n(su) <= 2 && su !== 'h') x += 4;
        return x;
      });
    }
    const led = suit(trick[0].c), cur = winnerOf(trick);
    const pts = trick.reduce((a, x) => a + penalty(x.c, s.tn.queen), 0);
    const last = pos === 3;
    if (suit(legal[0]) === led && legal.every((c) => suit(c) === led)) {
      const under = legal.filter((c) => rv(c) < rv(cur.c));
      if (led === 's' && hand.includes(QUEEN) && legal.includes(QUEEN) && trick.some((x) => x.c === 'Hs' || x.c === 'As')) return QUEEN;
      if (last && !pts) {
        // nothing to lose: take it with the highest card, but don't take your own queen
        const noQ = legal.filter((c) => c !== QUEEN);
        return pickBest(noQ.length ? noQ : legal, (c) => rv(c));
      }
      if (under.length) return pickBest(under, (c) => rv(c) - (c === QUEEN ? 30 : 0));
      // must win the trick: with the highest card if it is the last, otherwise as low as possible
      const noQ = legal.filter((c) => c !== QUEEN);
      if (last) return pickBest(noQ.length ? noQ : legal, (c) => rv(c));
      return pickBest(noQ.length ? noQ : legal, (c) => -rv(c));
    }
    // cannot follow: dump the most dangerous card
    return pickBest(legal, (c) => {
      const su = suit(c), v = rv(c);
      if (c === QUEEN) return 1000;
      if (su === 's' && v > 10 && queenOut && !hand.includes(QUEEN)) return 500 + v;
      if (su === 'h') return 200 + v * (lv >= 1 ? 4 : 1);
      return v * 3 + (lv >= 2 && n(su) === 1 ? 10 : 0);
    });
  }
  function botMove(s, seat) {
    const r = srng((s.seed ^ Math.imul(s.round + 1, 104729) ^ Math.imul(s.hist.length * 4 + s.trick.length + 1, 7919) ^ Math.imul(seat + 1, 2654435761)) >>> 0);
    if (s.phase === 'pass') return { pass: botPass(s, seat, r) };
    return { card: botPlay(s, seat, r) };
  }
  /** Every way to choose three cards from a hand (in deck order). */
  function triples(hand) {
    const hs = hand.slice().sort(byDeck), out = [];
    for (let a = 0; a < hs.length; a++) for (let b = a + 1; b < hs.length; b++) for (let c = b + 1; c < hs.length; c++) out.push({ pass: [hs[a], hs[b], hs[c]] });
    return out;
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));
  const rules = {
    setup(rng, o, n) {
      n = Math.max(1, Math.min(4, n || 1));
      o = o || {};
      const s = {
        n, seats: SEATS[n].slice(), pass: o.pass !== 'no',
        target: +o.target === 50 ? 50 : 100,
        bot: Math.max(0, Math.min(2, Number.isFinite(+o.bots) && o.bots !== '' && o.bots != null ? +o.bots : 1)),
        tn: tuneOf(o), round: 0, sheet: [], tot: [0, 0, 0, 0], qby: -1, st: { moon: [0, 0, 0, 0], queen: [0, 0, 0, 0] },
        seed: (rng.int(2147483646) + 1) >>> 0, ev: [], turn: 0,
      };
      newRound(s);
      runBots(s);
      return s;
    },
    moves(s) {
      if (s.phase === 'over') return [];
      if (s.phase === 'pass') return triples(s.hands[s.act]);
      return legalCards(s.hands[s.act], s.trick, s.broken, s.hist.length === 0).map((c) => ({ card: c }));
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
      const lo = Math.min(...s.tot), seat = s.tot.indexOf(lo);
      return { winner: s.seats[seat] >= 0 ? s.seats[seat] : -1 };
    },
    score: (s, i) => s.tot[s.seats.indexOf(i)],
    ai: (s) => botMove(s, s.act),
    /* for tests */
    _ht: { legalCards, winnerOf, botMove, knowledge, endRound },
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
  const BOT_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('strong', 'sterke') };
  const LV = [];
  const addLv = (k, bots, target, need) => { for (let i = 0; i < k; i++) LV.push({ bots, target, need }); };
  addLv(4, '0', '50', 'top2'); addLv(4, '0', '50', 'win'); addLv(4, '1', '50', 'top2'); addLv(4, '1', '50', 'win');
  addLv(4, '1', '100', 'win'); addLv(4, '2', '50', 'top2'); addLv(3, '2', '50', 'win'); addLv(3, '2', '100', 'win');
  const levels = {
    count: LV.length,
    worlds: [[T('First tricks', 'Eerste slagen'), 1], [T('Card club', 'Kaartclub'), 9], [T('Queen hunters', 'Vrouwenjagers'), 21]],
    get(n) {
      const L = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const c = {
        options: { bots: L.bots, target: L.target, pass: 'yes' },
        goal: (L.need === 'top2' ? T('Finish in the top two against ', 'Eindig bij de eerste twee tegen ') : T('Win against ', 'Win van ')) + T('three ' + BOT_TXT[L.bots] + ' computers, to ' + L.target, 'drie ' + BOT_TXT[L.bots] + ' computers, tot ' + L.target),
        stars: (r) => (!r.win && !(r.data && r.data.rank <= 2) ? 0 : !r.win ? 1 : r.data && r.data.margin >= +L.target / 2 ? 3 : 2),
        starsText: T('Three stars: win by a margin of half the target or more.', 'Drie sterren: win met een voorsprong van de helft van het doel of meer.'),
      };
      if (L.need === 'top2') c.pass = (r) => !!(r.win || (r.data && r.data.rank <= 2));
      return c;
    },
  };

  let final = null; // { s, info } of the last finished match, for finish()
  let whenIdle = (fn) => fn(); // set by the view: run fn once the cards on the table have finished moving

  const game = App.registerBoardGame({
    undo: false,
    id: 'hearts',
    name: T('Hearts', 'Harten jagen'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-11',
    desc: T('Four players, 52 cards: dodge every heart and the queen of spades, or take them all and shoot the moon.', 'Met z\'n vieren, 52 kaarten: ontwijk elke harten en de schoppenvrouw, of haal ze juist allemaal.'),
    tags: 'hearts harten jagen hartenjagen kaarten schoppenvrouw slagen black lady cards trick taking',
    icon: '<rect x="3.5" y="5.5" width="10" height="14" rx="1.8" transform="rotate(-12 8.5 12.5)"/><rect x="10.5" y="4.5" width="10" height="14" rx="1.8" transform="rotate(10 15.5 11.5)"/><path d="M15.6 14.6c-2.4-1.8-3.4-3-3.4-4.3 0-1 .8-1.8 1.8-1.8.7 0 1.2.4 1.6 1 .4-.6.9-1 1.6-1 1 0 1.8.8 1.8 1.8 0 1.3-1 2.5-3.4 4.3z"/>',
    help: T(
      '<p>Four players, 52 cards, thirteen each. You want as <b>few</b> points as possible.</p>'
      + '<h3>Passing</h3><p>Before each deal everyone passes three cards: to the left, then to the right, then across, then nobody passes, and round again. Get rid of dangerous cards such as the queen of spades or high hearts.</p>'
      + '<h3>Playing</h3><ul><li>Whoever has the 2 of clubs leads the first trick with it.</li>'
      + '<li>Follow the suit that was led if you can. Otherwise play any card. The highest card of the suit led wins the trick; there are no trumps. The winner leads next.</li>'
      + '<li>On the first trick you may not play a heart or the queen of spades, unless you have nothing else.</li>'
      + '<li>You may only lead hearts once a heart has been played (hearts are <b>broken</b>), or when you only have hearts left.</li></ul>'
      + '<h3>Points</h3><ul><li>Every heart in your tricks: 1 point. The queen of spades: 13 points.</li>'
      + '<li><b>Shooting the moon</b>: take all thirteen hearts and the queen in one deal and you score 0, while everyone else gets 26.</li></ul>'
      + '<h3>The end</h3><p>Once someone reaches the target (50 or 100), the player with the <b>lowest</b> total wins. The score sheet (S) shows every deal.</p>'
      + '<p>With fewer than four people the computer takes the empty seats. Together on one device, hand the device over when the next person has to play.</p>',
      '<p>Vier spelers, 52 kaarten, dertien per persoon. Je wilt zo <b>weinig</b> mogelijk punten.</p>'
      + '<h3>Doorgeven</h3><p>Voor elk spel geeft iedereen drie kaarten door: naar links, dan naar rechts, dan naar de overkant, dan niemand, en zo verder. Raak gevaarlijke kaarten kwijt, zoals de schoppenvrouw of hoge harten.</p>'
      + '<h3>Spelen</h3><ul><li>Wie klaveren 2 heeft, komt daarmee uit in de eerste slag.</li>'
      + '<li>Beken kleur als je kunt. Anders mag je elke kaart spelen. De hoogste kaart van de gevraagde kleur wint de slag; er is geen troef. Wie de slag haalt, komt uit.</li>'
      + '<li>In de eerste slag mag je geen harten of de schoppenvrouw bijspelen, tenzij je niets anders hebt.</li>'
      + '<li>Met harten uitkomen mag pas als er een harten is gespeeld (harten is <b>gebroken</b>), of als je alleen nog harten hebt.</li></ul>'
      + '<h3>Punten</h3><ul><li>Elke harten in je slagen: 1 punt. De schoppenvrouw: 13 punten.</li>'
      + '<li><b>Alles halen</b>: haal je in één spel alle dertien harten en de vrouw, dan krijg jij 0 en alle anderen 26.</li></ul>'
      + '<h3>Het einde</h3><p>Zodra iemand het doel haalt (50 of 100), wint wie het <b>laagste</b> totaal heeft. Het scorebriefje (S) toont elk spel.</p>'
      + '<p>Met minder dan vier mensen nemen computers de lege plaatsen. Samen op één toestel geef je het toestel door als de volgende moet spelen.</p>'),
    players: { min: 2, max: 4 },
    options: [
      { key: 'target', label: T('Play to', 'Spelen tot'), choices: [['50', '50'], ['100', '100']], def: '100' },
      { key: 'pass', label: T('Passing', 'Doorgeven'), choices: [['yes', T('Pass 3 cards', '3 kaarten')], ['no', T('No passing', 'Niet doorgeven')]], def: 'yes' },
      { key: 'bots', label: T('Computers', 'Computers'), choices: [['0', T('Easy', 'Makkelijk')], ['1', T('Normal', 'Normaal')], ['2', T('Strong', 'Sterk')]], def: '1' },
    ],
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a card', 'Kies een kaart') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a card', 'Tik op een kaart'), do: T('Play or select the card', 'Kaart spelen of kiezen') },
      { keys: 'S', pad: 'Y', touch: T('Tap Score sheet', 'Tik op Scorebriefje'), do: T('Score sheet', 'Scorebriefje') },
    ],
    tutorial: {
      options: { target: '50', pass: 'yes', bots: '0' },
      seed: 2026,
      steps: [
        { target: '.ht-table', text: T('You sit at the bottom, three computers around you. Every heart you take costs a point, the queen of spades 13.', 'Jij zit onderaan, met drie computers om je heen. Elke harten die je pakt kost een punt, de schoppenvrouw 13.') },
        { target: '.ht-hand', waitFor: 'pass', text: T('First pass three cards. Tap three dangerous ones, such as high hearts or high spades, then tap Pass.', 'Geef eerst drie kaarten door. Tik drie gevaarlijke aan, zoals hoge harten of hoge schoppen, en tik dan op Doorgeven.') },
        { target: '.ht-hand', waitFor: 'card', text: T('The cards that light up are the ones you may play. Tap one to play it.', 'De kaarten die oplichten mag je spelen. Tik er een aan om hem te spelen.') },
        { target: '.ht-top', text: T('The lowest total wins once someone reaches the target. Good luck!', 'Het laagste totaal wint zodra iemand het doel haalt. Succes!') },
      ],
    },
    levels,
    tune: TUNE,
    achievements: [
      { id: 'moon', name: T('Shoot the moon', 'Naar de maan'), desc: T('Take every heart and the queen of spades in one deal.', 'Haal in één spel alle harten en de schoppenvrouw.'), icon: 'starFill', test: (e) => !!(e.data && e.data.moon > 0) },
      { id: 'noqueen', name: T('Queen dodger', 'Vrouwenschuw'), desc: T('Win a match to 100 without ever taking the queen of spades.', 'Win een partij tot 100 zonder één keer de schoppenvrouw te pakken.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.target >= 100 && e.data.queen === 0) },
      { id: 'clean', name: T('Clean sheet', 'Schoon blad'), desc: T('Win a match with 20 points or fewer.', 'Win een partij met 20 punten of minder.'), icon: 'bolt', test: (e) => !!(e.data && e.data.won && e.data.mine <= 20) },
      { id: 'strong', name: T('Card shark', 'Kaarthaai'), desc: T('Beat three strong computers in a match to 100.', 'Win een partij tot 100 van drie sterke computers.'), icon: 'trophy', test: (e) => !!(e.data && e.data.won && e.data.vsBots && e.data.bots === 2 && e.data.target >= 100) },
    ],
    rules,
    css: `
    .ht { width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .tb-players:has(+ .board-stage .ht), .board-stage:has(.ht) + .g-msg { display: none; }
    .ht-top { display: flex; align-items: center; gap: 8px; width: 100%; flex-wrap: wrap; justify-content: center; }
    .ht-info { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
    .ht-info .br { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 99px; background: #FFFCF3; color: var(--p-red); border: 2px solid var(--ill-ink); font-weight: 700; }
    .ht-info .br svg { width: 14px; height: 14px; }
    .ht-table { width: 100%; max-width: 520px; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-rows: auto auto auto; align-items: center; justify-items: center; gap: 4px; padding: 10px 8px; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); outline: 2px solid var(--ill-ink); outline-offset: -2px; }
    .ht-seat { display: flex; flex-direction: column; align-items: center; gap: 3px; color: #F4F1E8; font-size: 12px; min-width: 0; max-width: 100%; text-align: center; }
    .ht-seat.p2 { grid-area: 1 / 2; } .ht-seat.p1 { grid-area: 2 / 1; } .ht-seat.p3 { grid-area: 2 / 3; } .ht-seat.p0 { grid-area: 3 / 2; flex-direction: row; gap: 6px; }
    .ht-seat .av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-size: 18px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); flex: none; transition: box-shadow .2s; }
    .ht-seat .av svg, .ht-seat .av img { width: 26px; height: 26px; }
    .ht-seat.turn .av { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .ht-seat .nm { font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 96px; }
    .ht-seat .pt { display: inline-flex; gap: 4px; justify-content: center; }
    .ht-tag { font-size: 10.5px; font-weight: 700; padding: 0 6px; border-radius: 99px; background: rgba(0,0,0,.28); color: #F4F1E8; line-height: 17px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .ht-tag.now { background: var(--p-cream); color: var(--ill-ink); }
    .ht-center { grid-area: 2 / 2; position: relative; width: 168px; height: 184px; }
    .ht-slot { position: absolute; left: 50%; top: 50%; }
    .ht-slot .ht-card { position: absolute; transform: translate(-50%, -50%); }
    .ht-slot.p0 { transform: translateY(42px); } .ht-slot.p2 { transform: translateY(-42px); } .ht-slot.p1 { transform: translateX(-52px); } .ht-slot.p3 { transform: translateX(52px); }
    .ht-slot .ht-card.in { animation: ht-in .3s var(--ease); }
    .ht-slot.win .ht-card { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .ht-burst { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 3; padding: 6px 12px; border-radius: 14px; background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(0,0,0,.3); font-weight: 800; font-size: 15px; white-space: nowrap; animation: pop .3s var(--ease); text-align: center; }
    .ht-card { width: 52px; height: 76px; border-radius: 8px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; user-select: none; flex: none; font-family: var(--font); padding: 0; }
    .ht-card.red { color: var(--p-red); }
    .ht-card .tl, .ht-card .br2 { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 14px; letter-spacing: -.05em; }
    .ht-card .tl { top: 4px; left: 4px; } .ht-card .br2 { bottom: 4px; right: 4px; transform: rotate(180deg); }
    .ht-card .su { width: 10px; height: 10px; margin-top: 2px; }
    .ht-card .pip { position: absolute; inset: 0; display: grid; place-items: center; }
    .ht-card .pip .big { width: 40%; height: auto; }
    .ht-card .pip .fig { width: 56%; height: auto; }
    .ht-card.pen::after { content: ""; position: absolute; top: -6px; right: -6px; width: 14px; height: 14px; border-radius: 50%; background: var(--p-red); border: 2px solid var(--ill-ink); }
    .ht-card.queen::after { width: 18px; height: 18px; top: -8px; right: -8px; background: var(--ill-ink); }
    .ht-mini { display: flex; } .ht-mini i { width: 9px; height: 13px; border-radius: 2px; background: #B83A33; border: 1.5px solid var(--ill-ink); margin-left: -5px; }
    .ht-mini i:first-child { margin-left: 0; }
    .ht-hand { display: flex; justify-content: center; width: 100%; padding: 14px 4px 2px; min-height: 118px; }
    .ht-hand .slot { flex: 0 1 70px; min-width: 0; display: flex; }
    .ht-hand .slot:last-child { flex: none; }
    .ht-hand .ht-card { width: 70px; height: 100px; transition: transform .18s var(--ease), box-shadow .18s, filter .18s; cursor: default; }
    .ht-hand .ht-card .tl, .ht-hand .ht-card .br2 { font-size: 16px; }
    .ht-hand .ht-card .su { width: 12px; height: 12px; }
    .ht-hand .ht-card.ok { cursor: pointer; transform: translateY(-12px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .ht-hand .ht-card.ok:focus-visible { transform: translateY(-18px) rotate(-1.5deg); }
    @media (hover: hover) { .ht-hand .ht-card.ok:hover { transform: translateY(-18px) rotate(-1.5deg); } }
    .ht-hand.pick .ht-card { cursor: pointer; }
    .ht-hand.pick .ht-card[aria-pressed="true"] { transform: translateY(-20px); box-shadow: 0 0 0 3px var(--p-blue), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .ht-hand.pick .ht-card[aria-pressed="true"]::before { content: "✓"; position: absolute; left: 50%; top: -12px; transform: translateX(-50%); width: 22px; height: 22px; border-radius: 50%; background: var(--p-blue); color: #fff; border: 2px solid var(--ill-ink); font-size: 12px; font-weight: 800; display: grid; place-items: center; z-index: 2; }
    .ht-hand.mine .ht-card:disabled { filter: brightness(.88) saturate(.7); }
    .ht-hand .ht-card:disabled { opacity: 1; }
    .ht-hand .ht-card.got { box-shadow: 0 0 0 3px var(--p-green), 0 0 0 5px var(--ill-ink); }
    .ht-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .ht-note b { color: var(--ink); }
    .ht-act { display: flex; gap: 8px; justify-content: center; }
    .ht-act:empty { display: none; }
    .ht-panel { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 72%, transparent); backdrop-filter: blur(3px); border-radius: 20px; z-index: 6; animation: fade .15s; padding: 8px; }
    .ht-panel > div { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow-lg); padding: 16px; display: flex; flex-direction: column; gap: 10px; align-items: center; max-width: 440px; width: 100%; max-height: 100%; overflow: auto; animation: sheet .25s var(--ease); }
    .ht-panel h3 { margin: 0; font-size: 17px; text-align: center; }
    .ht-panel p { margin: 0; color: var(--muted); font-size: 13.5px; text-align: center; }
    .ht-sheet { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; font-size: 14px; }
    .ht-sheet th { font-size: 12px; font-weight: 700; padding: 4px 6px; border-bottom: 2px solid var(--ink); max-width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ht-sheet td { padding: 4px 6px; text-align: center; border-bottom: 1px solid var(--line); }
    .ht-sheet td.n { color: var(--muted); font-size: 12.5px; }
    .ht-sheet td .q { font-size: 11px; color: var(--muted); margin-left: 2px; }
    .ht-sheet td .moon { display: inline-block; padding: 0 6px; border-radius: 99px; background: var(--p-yellow); font-size: 11px; font-weight: 700; color: var(--ill-ink); }
    .ht-sheet tr.now td { background: color-mix(in srgb, var(--accent) 10%, transparent); }
    .ht-sheet tfoot td { font-weight: 800; font-size: 16px; border-top: 2px solid var(--ink); border-bottom: 0; }
    .ht-sheet tfoot td.lo { color: var(--accent); }
    .ht-sheet-wrap { max-height: 46vh; overflow: auto; width: 100%; }
    .ht-cover { width: 100%; max-width: 420px; padding: 18px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .ht-cover h3 { margin: 0; font-size: 17px; } .ht-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes ht-in { from { opacity: 0; transform: translate(-50%, -50%) scale(.8); } }
    @media (max-width: 520px) {
      .ht-hand .ht-card { width: 58px; height: 84px; }
      .ht-hand .slot { flex-basis: 40px; }
    }
    @media (max-width: 420px) {
      .ht-center { width: 150px; height: 170px; }
      .ht-card { width: 46px; height: 68px; }
      .ht-slot.p0 { transform: translateY(38px); } .ht-slot.p2 { transform: translateY(-38px); } .ht-slot.p1 { transform: translateX(-46px); } .ht-slot.p3 { transform: translateX(46px); }
      .ht-hand .ht-card { width: 54px; height: 78px; }
      .ht-hand .ht-card .tl, .ht-hand .ht-card .br2 { font-size: 14px; }
      .ht-seat .nm { max-width: 64px; }
    }
    @media (prefers-reduced-motion: reduce) { .ht-slot .ht-card.in, .ht-burst { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const wrap = h('div', { class: 'ht' });
        const topEl = h('div', { class: 'ht-top' });
        const seatEls = [0, 1, 2, 3].map((p) => h('div', { class: 'ht-seat p' + p }));
        const slots = [0, 1, 2, 3].map((p) => h('div', { class: 'ht-slot p' + p }));
        const center = h('div', { class: 'ht-center', 'aria-label': T('Cards on the table', 'Kaarten op tafel') }, slots);
        const table = h('div', { class: 'ht-table' }, seatEls, center);
        const note = h('div', { class: 'ht-note', 'aria-live': 'polite' });
        const actEl = h('div', { class: 'ht-act' });
        const handEl = h('div', { class: 'ht-hand' });
        wrap.append(topEl, table, note, actEl, handEl);
        el.appendChild(wrap);

        let S = null, info = null, prevS = null, viewer = null, shownTrick = null, winSeat = -1, burst = null;
        let picked = [], pickedFor = null; // cards chosen to pass (seat:round)
        const queue = [];
        let busy = false, panel = null, idleFns = [];
        const speed = () => ctx.tune('speed') || 1;
        const D = () => Math.round(480 / speed());
        const botNext = () => { const n = queue[0]; return !!(n && n.k === 'card' && S.seats[n.s] < 0) && !navigator.webdriver; };
        const think = () => (botNext() ? (0.4 + Math.random() * 0.8) * App.turnbased.pace.get() : 0);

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
        const bottomSeat = () => { const v = viewSeat(); if (v != null && v >= 0) return v; return S.seats[S.act] >= 0 ? S.act : 0; };
        const posOf = (seat) => (seat - bottomSeat() + 4) % 4;
        const nameOf = (seat) => { const p = S.seats[seat]; return p >= 0 ? info.players[p].name : BOTS[seat][0]; };
        const avatarOf = (seat) => { const p = S.seats[seat]; return p >= 0 ? info.players[p].avatar : BOTS[seat][1]; };

        function cardEl(c, tag) {
          const r = rank(c), su = suit(c), face = 'BVH'.includes(r);
          const e = h(tag || 'div', { class: 'ht-card' + (red(c) ? ' red' : '') + (c === QUEEN ? ' pen queen' : su === 'h' ? ' pen' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: face ? faceSvg(r, su) : suitSvg(su, 'big') }),
            h('span', { class: 'br2', html: showRank(r) + suitSvg(su) }));
          return e;
        }

        function sheetTable(s, now) {
          const lo = Math.min(...s.tot);
          const rows = s.sheet.map((r, i) => h('tr', { class: i === now ? 'now' : '' },
            h('td', { class: 'n' }, String(i + 1)),
            [0, 1, 2, 3].map((seat) => h('td', null, r.moon === seat ? h('span', { class: 'moon' }, T('moon', 'maan')) : String(r.s[seat]), r.q === seat && r.moon < 0 ? h('span', { class: 'q', 'aria-label': T('queen of spades', 'schoppenvrouw') }, '♠Q') : null))));
          return h('div', { class: 'ht-sheet-wrap' }, h('table', { class: 'ht-sheet' },
            h('thead', null, h('tr', null, h('th', null, '#'), [0, 1, 2, 3].map((seat) => h('th', null, nameOf(seat))))),
            h('tbody', null, rows.length ? rows : h('tr', null, h('td', { colspan: 5 }, T('No deals played yet.', 'Nog geen spellen gespeeld.')))),
            h('tfoot', null, h('tr', null, h('td', null, T('Total', 'Totaal')), [0, 1, 2, 3].map((seat) => h('td', { class: s.tot[seat] === lo ? 'lo' : '' }, String(s.tot[seat])))))));
        }
        function openSheet() {
          if (!S) return;
          App.modal((close) => [h('h2', null, T('Score sheet', 'Scorebriefje')),
            h('p', { class: 'sub' }, T('Lowest total wins · to ', 'Laagste totaal wint · tot ') + S.target),
            sheetTable(S, S.sheet.length - 1),
            h('div', { class: 'modal-actions' }, h('button', { class: 'btn primary', onclick: close }, T('Close', 'Sluiten')))]);
        }
        ctx.input.on('tertiary', () => { openSheet(); }, { keys: { s: 'tertiary' } });

        function drawTop() {
          const s = S;
          const dir = s.pass ? PASS_TO[s.round % 4] : 0;
          topEl.replaceChildren(
            h('div', { class: 'ht-info' }, T('Deal ' + (s.round + 1) + ' · to ' + s.target, 'Spel ' + (s.round + 1) + ' · tot ' + s.target),
              s.pass && s.phase === 'pass' && dir ? h('span', null, '· ' + T('pass ', 'doorgeven ') + PASS_TXT[s.round % 4]) : null,
              s.broken && s.phase === 'play' ? h('span', { class: 'br', html: suitSvg('h') + T('broken', 'gebroken') }) : null),
            h('button', { class: 'btn sm', onclick: openSheet, 'aria-keyshortcuts': 's' }, App.icon('pencil'), T('Score sheet', 'Scorebriefje')));
        }
        function drawSeats() {
          const s = S;
          for (let seat = 0; seat < 4; seat++) {
            const p = posOf(seat), e = seatEls[p];
            const left = s.hands[seat].length;
            const av = avatarOf(seat);
            e.className = 'ht-seat p' + p + (!busy && s.phase !== 'over' && s.act === seat ? ' turn' : '');
            e.replaceChildren(h('div', { class: 'av' }, (App.profile.art && App.profile.art(av)) || av || nameOf(seat).charAt(0)),
              h('div', null, h('div', { class: 'nm' }, nameOf(seat)),
                h('div', { class: 'pt' },
                  h('span', { class: 'ht-tag', title: T('Total', 'Totaal') }, String(s.tot[seat])),
                  s.phase === 'play' && s.taken[seat] ? h('span', { class: 'ht-tag now', title: T('This deal', 'Dit spel') }, '+' + s.taken[seat]) : null,
                  p !== 0 ? h('span', { class: 'ht-mini', 'aria-label': left + T(' cards', ' kaarten') }, Array.from({ length: Math.min(left, 8) }, () => h('i'))) : null)));
            e.setAttribute('aria-label', nameOf(seat) + ': ' + s.tot[seat] + T(' points', ' punten'));
          }
        }
        function drawTrick(fresh) {
          const t = shownTrick || S.trick;
          slots.forEach((sl) => { sl.replaceChildren(); sl.classList.remove('win'); });
          t.forEach((x) => {
            const e = cardEl(x.c);
            if (fresh && x === t[t.length - 1]) e.classList.add('in');
            slots[posOf(x.s)].append(e);
            if (x.s === winSeat) slots[posOf(x.s)].classList.add('win');
          });
          if (burst) center.append(burst);
        }
        function describe(e) {
          if (e.k === 'pass') return nameOf(e.s) + T(' passes three cards.', ' geeft drie kaarten door.');
          if (e.k === 'card') return nameOf(e.s) + T(' plays ', ' speelt ') + cardShort(e.c) + '.' + (e.brk ? T(' Hearts are broken!', ' Harten is gebroken!') : '');
          if (e.k === 'trick') return nameOf(e.w) + T(' takes the trick', ' haalt de slag') + (e.p ? ' (+' + e.p + ')' : '') + '.';
          return '';
        }

        function cover(seat) {
          const p = info.players[S.seats[seat]];
          handEl.className = 'ht-hand';
          handEl.replaceChildren(h('div', { class: 'ht-cover' },
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = seat; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actEl.replaceChildren();
        }
        function myMove(m) {
          const want = JSON.stringify(m);
          const ok = api.legal().find((x) => JSON.stringify(x) === want);
          if (!ok || busy) return;
          api.move(ok);
          ctx.tutorialStep(m.card ? 'card' : 'pass');
        }

        function draw() {
          const s = S;
          drawTop(); drawSeats(); drawTrick(false);
          const over = s.phase === 'over';
          let seat = viewSeat();
          if (seat == null) {
            if (!over && viewer !== s.act) { note.textContent = T('Next: ', 'Volgende: ') + nameOf(s.act) + '.'; return cover(s.act); }
            seat = viewer != null ? viewer : 0;
          }
          const canAct = !busy && !over && info.myTurn && seat === s.act && s.seats[s.act] >= 0;
          const passing = canAct && s.phase === 'pass';
          const key = seat + ':' + s.round;
          if (pickedFor !== key) { picked = []; pickedFor = key; }
          const playable = new Set(canAct && s.phase === 'play' ? api.legal().map((m) => m.card) : []);
          actEl.replaceChildren();
          if (seat < 0) handEl.replaceChildren();
          else {
            const hand = s.hands[seat].slice().sort(byDeck);
            const got = new Set(s.phase === 'play' && s.hist.length === 0 && s.got[seat] ? s.got[seat] : []);
            handEl.className = 'ht-hand' + (canAct && s.phase === 'play' ? ' mine' : '') + (passing ? ' pick' : '');
            handEl.setAttribute('aria-label', T('Your cards', 'Jouw kaarten'));
            handEl.replaceChildren(...hand.map((c) => {
              const b = cardEl(c, 'button');
              b.type = 'button';
              b.dataset.c = c;
              if (passing) {
                b.setAttribute('aria-pressed', picked.includes(c) ? 'true' : 'false');
                b.onclick = () => {
                  if (picked.includes(c)) picked = picked.filter((x) => x !== c);
                  else if (picked.length < 3) picked.push(c);
                  else { picked.shift(); picked.push(c); }
                  App.sfx.tap();
                  draw();
                };
              } else if (playable.has(c)) { b.classList.add('ok'); b.onclick = () => myMove({ card: c }); } else b.disabled = true;
              if (got.has(c)) { b.classList.add('got'); b.title = T('Passed to you', 'Aan jou doorgegeven'); }
              return h('div', { class: 'slot' }, b);
            }));
            if (passing) {
              const dirTxt = PASS_TXT[s.round % 4];
              actEl.append(h('button', { class: 'btn primary', disabled: picked.length !== 3, onclick: () => myMove({ pass: picked.slice().sort(byDeck) }) },
                T('Pass ' + picked.length + '/3 ' + dirTxt, 'Doorgeven ' + picked.length + '/3 ' + dirTxt)));
            }
          }
          if (over) {
            const lo = Math.min(...s.tot), w = s.tot.indexOf(lo);
            note.replaceChildren(h('b', null, nameOf(w) + T(' wins with ' + lo + ' points!', ' wint met ' + lo + ' punten!')));
          } else if (canAct) {
            if (s.phase === 'pass') note.replaceChildren(h('b', null, T('Choose three cards to pass ', 'Kies drie kaarten om door te geven ') + PASS_TXT[s.round % 4] + '.'));
            else if (s.hist.length === 0 && !s.trick.length) note.replaceChildren(h('b', null, T('You have the 2 of clubs: lead it.', 'Jij hebt klaveren 2: kom ermee uit.')));
            else note.replaceChildren(h('b', null, s.trick.length ? T('Your turn: play a card that lights up.', 'Jouw beurt: speel een kaart die oplicht.') : T('Your turn: lead a card.', 'Jouw beurt: kom uit.')));
          } else if (!busy) note.replaceChildren(h('b', null, nameOf(s.act)), s.phase === 'pass' ? T(' is choosing cards to pass…', ' kiest kaarten om door te geven…') : T(' is playing…', ' is aan de beurt…'));
          if (!busy && !panel) { const fns = idleFns; idleFns = []; fns.forEach((f) => f()); }
        }

        function roundPanel(i, last) {
          const s = S, r = s.sheet[i];
          const lines = [];
          if (r.moon >= 0) lines.push(h('p', null, h('b', null, nameOf(r.moon) + T(' shot the moon!', ' haalt alles!')), T(' Everyone else gets 26.', ' Alle anderen krijgen 26.')));
          else if (r.q >= 0) lines.push(h('p', null, nameOf(r.q) + T(' took the queen of spades.', ' pakte de schoppenvrouw.')));
          const btn = h('button', { class: 'btn primary', onclick: () => { panel.remove(); panel = null; step(); } }, last ? T('See the result', 'Bekijk de uitslag') : T('Next deal', 'Volgend spel'));
          panel = h('div', { class: 'ht-panel', role: 'dialog', 'aria-label': T('Deal ', 'Spel ') + (i + 1) },
            h('div', null, h('h3', null, T('Deal ' + (i + 1), 'Spel ' + (i + 1))), lines, sheetTable(s, i), btn));
          wrap.append(panel);
          setTimeout(() => btn.focus({ preventScroll: true }), 30);
        }

        function step() {
          if (panel) return;
          const e = queue.shift();
          if (!e) { busy = false; shownTrick = null; winSeat = -1; burst = null; draw(); return; }
          busy = true;
          const quick = App.reducedMotion() ? 0.6 : 1;
          if (e.k === 'card') {
            shownTrick = e.t; winSeat = -1; burst = null;
            drawTrick(true);
            seatEls.forEach((x) => x.classList.remove('turn'));
            if (e.t.length < 4) seatEls[posOf((e.s + 1) % 4)].classList.add('turn');
            handEl.querySelectorAll('.ht-card').forEach((x) => { x.disabled = true; x.classList.remove('ok'); if (x.dataset.c === e.c) x.parentNode.remove(); });
            note.textContent = describe(e);
            if (S.seats[e.s] < 0) App.sfx.tap();
            ctx.timeout(step, D() * quick * (1 + think()));
          } else if (e.k === 'trick') {
            shownTrick = e.t; winSeat = e.w;
            if (e.q || e.p >= 4) {
              burst = h('div', { class: 'ht-burst', role: 'status' }, '+' + e.p + (e.q ? T(' · queen!', ' · vrouw!') : ''));
              if (S.seats[e.w] >= 0 && posOf(e.w) === 0) App.sfx.bad(); else App.sfx.good();
            }
            drawTrick(false);
            note.textContent = describe(e);
            ctx.timeout(() => { burst = null; shownTrick = []; winSeat = -1; drawTrick(false); const t = think(); if (t) ctx.timeout(step, D() * quick * (t + 0.4)); else step(); }, D() * (e.q ? 2.6 : 1.6) * quick);
          } else if (e.k === 'pass') {
            note.textContent = describe(e);
            ctx.timeout(step, D() * 0.5 * quick);
          } else if (e.k === 'swap') {
            const v = viewSeat();
            if (v != null && v >= 0 && S.got[v]) App.toast(T('You received ', 'Je kreeg ') + S.got[v].map(cardShort).join(' '));
            step();
          } else if (e.k === 'round') {
            roundPanel(e.i, queue.some((x) => x.k === 'over'));
          } else step();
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

  /* Solo is you against three computers: the engine starts it as a round 'together on one device' with one person,
     the computer seats live in the rules. finish() looks at the result from the person's seat and waits until the
     last cards have been played on screen. */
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
        const names = (seat) => (s.seats[seat] >= 0 ? inf.players[s.seats[seat]].name : BOTS[seat][0]);
        const lo = Math.min(...s.tot), ws = s.tot.indexOf(lo);
        const locals = inf.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
        const meP = inf.localSeat != null ? inf.localSeat : locals.length === 1 ? locals[0] : null;
        o.text = T('Final score: ', 'Eindstand: ') + [0, 1, 2, 3].map((seat) => names(seat) + ' ' + s.tot[seat]).join(' · ');
        if (meP != null && meP >= 0) {
          const ms = s.seats.indexOf(meP);
          const won = ws === ms;
          const rk = 1 + s.tot.filter((x) => x < s.tot[ms]).length;
          const second = Math.min(...s.tot.filter((_, i) => i !== ms));
          o.win = won;
          o.title = won ? T('You won!', 'Gewonnen!') : names(ws) + T(' wins', ' wint');
          if (ctx.mode === 'solo' || ctx.mode === 'level') o.winner = won ? 0 : -1;
          o.data = { won, rank: rk, vsBots: s.n === 1, bots: s.bot, target: s.target, mine: s.tot[ms], margin: won ? second - s.tot[ms] : 0, moon: s.st.moon[ms], queen: s.st.queen[ms], rounds: s.sheet.length };
          if (won && s.n === 1 && !ctx.sandbox && ctx.mode !== 'level') App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
        } else {
          o.title = names(ws) + T(' wins!', ' wint!');
          o.data = { won: false, rounds: s.sheet.length };
        }
      }
      whenIdle(() => ctx.finish(o));
    };
    if (ctx.mode === 'level' || (ctx.session && ctx.session.tutorial)) return soloMatch(root, c, ctx);
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // the engine's "against the computer" becomes: you against three computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      setup && setup.querySelectorAll('.set-row').forEach((row) => { const ch = row.querySelector('.choice'); if (ch && ch.optKey === 'ai') row.remove(); });
      if (first) {
        const { h, icon } = App;
        const btn = h('button', { class: 'tb-mode', onclick: () => { root.replaceChildren(); soloMatch(root, c, ctx); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against the computer', 'Tegen de computer')), h('small', null, T('You against three computers', 'Jij tegen drie computers'))), icon('arrowR', 'chev'));
        first.replaceWith(btn);
      }
    }
    return out;
  };
})(window.App);
