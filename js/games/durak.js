/* Durak (podkidnoy, "throw-in" Durak) for 2 to 4 players with a 36-card deck (6 up to ace). Everyone gets 6 cards; the
   card under the stock shows the trump suit. The attacker leads a card, the defender beats it (a higher card of the same
   suit, or any trump on a plain card) or takes everything on the table. After every beaten card the attackers may throw
   in more cards of a rank already on the table, up to 6 per bout and never more than the defender can answer. A
   defended bout goes to the discard and the defender attacks next; a taken bout passes the attack on. Everyone refills
   to 6 from the stock, attacker first. When the stock is empty, players who run out of cards are out: the last one left
   holding cards is the durak, the fool.
   Turn-based: phase 'attack' (the attacker leads), 'defend' (beat the open card or take), 'throw' (attackers in turn may
   add a card or say Done) and 'take' (the defender takes; attackers may still add cards). Throwers without a card that
   may be added are skipped. Cards are strings: rank + suit ('6h', '10s', 'Ad'); ranks 2-10 J Q K A, suits s h d c.
   Moves: { a: card } (attack or add), { d: card } (beat the open card), { take: 1 }, { pass: 1 } (Done). Pure. */
(function (App) {
  'use strict';
  const T = App.T;
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const SUITS = ['s', 'h', 'd', 'c'];
  const RANK_NL = { J: 'B', Q: 'V', K: 'H' };
  const ONE = [T('two', 'twee'), T('three', 'drie'), T('four', 'vier'), T('five', 'vijf'), T('six', 'zes'), T('seven', 'zeven'), T('eight', 'acht'), T('nine', 'negen'), T('ten', 'tien'), T('jack', 'boer'), T('queen', 'vrouw'), T('king', 'heer'), T('ace', 'aas')];
  const SUIT_NAME = { s: T('spades', 'schoppen'), h: T('hearts', 'harten'), d: T('diamonds', 'ruiten'), c: T('clubs', 'klaveren') };
  const rk = (c) => RANKS.indexOf(c.slice(0, -1));
  const suit = (c) => c.slice(-1);
  const isRed = (c) => suit(c) === 'h' || suit(c) === 'd';
  const showRank = (i) => (App.lang === 'nl' && RANK_NL[RANKS[i]]) || RANKS[i];
  const cardName = (c) => T(ONE[rk(c)] + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + ONE[rk(c)]);

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure: setup copies them into the state (s.tn). */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'hand', name: T('Cards in hand', 'Kaarten in de hand'), desc: T('How many cards everyone refills to, and the most cards in one bout.', 'Tot hoeveel kaarten iedereen aanvult, en het meeste aantal kaarten in één ronde.'), min: 4, max: 8, step: 1, def: 6, restart: true },
    { key: 'low', name: T('Lowest card', 'Laagste kaart'), desc: T('6 is the classic 36-card deck; 2 plays with all 52 cards.', '6 is het klassieke spel van 36 kaarten; met 2 speel je met alle 52 kaarten.'), min: 2, max: 6, step: 1, def: 6, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays carelessly. Above 100% even the hard computer slips up.', 'Hoe vaak de computer slordig speelt. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const MAX_BOUTS = 300; // a safety net: after this many bouts the fewest cards win

  const beats = (x, y, tr) => (suit(x) === suit(y) ? rk(x) > rk(y) : suit(x) === tr);
  const open = (s) => s.table.find((p) => !p.d);
  const unbeaten = (s) => s.table.filter((p) => !p.d).length;
  const inGame = (s, p) => !s.out.includes(p);
  function nextIn(s, from) {
    for (let k = 1; k <= s.n; k++) { const p = (from + k) % s.n; if (inGame(s, p)) return p; }
    return from;
  }
  /** The players who may add cards, in order: the attacker first, then clockwise (everyone but the defender). */
  function throwers(s) {
    const out = [];
    for (let k = 0; k < s.n; k++) {
      const p = (s.att + k) % s.n;
      if (p === s.def || !inGame(s, p) || !s.hands[p].length) continue;
      if (s.rule === 'first' && p !== s.att) continue;
      out.push(p);
    }
    return out;
  }
  function canAdd(s, c) {
    if (s.table.length >= s.limit || unbeaten(s) >= s.hands[s.def].length) return false;
    const r = rk(c);
    return s.table.some((p) => rk(p.a) === r || (p.d && rk(p.d) === r));
  }
  const clone = (s) => Object.assign({}, s, { hands: s.hands.map((x) => x.slice()), stock: s.stock.slice(), table: s.table.map((p) => Object.assign({}, p)), out: s.out.slice(), passed: s.passed.slice(), known: s.known.map((x) => x.slice()), gone: s.gone.slice(), took: s.took.slice() });
  const drop = (s, p, c) => { s.hands[p].splice(s.hands[p].indexOf(c), 1); s.known[p] = s.known[p].filter((x) => x !== c); };

  /** Moves the turn to the next player who can still add a card, or ends the bout. */
  function advance(s) {
    if (s.ph !== 'throw' && s.ph !== 'take') return s;
    const who = throwers(s).filter((p) => !s.passed.includes(p) && s.hands[p].some((c) => canAdd(s, c)));
    if (who.length) { s.turn = who[0]; return s; }
    return endBout(s, s.ph === 'take');
  }
  function endBout(s, taken) {
    const cards = [].concat(...s.table.map((p) => (p.d ? [p.a, p.d] : [p.a])));
    const att = s.att, def = s.def;
    if (taken) { s.hands[def].push(...cards); s.known[def].push(...cards); s.took[def]++; } else s.gone.push(...cards);
    s.last = { taken, def, n: cards.length };
    s.table = []; s.passed = [];
    // refill: the attacker, then the others clockwise, the defender last
    const order = [];
    for (let k = 0; k < s.n; k++) { const p = (att + k) % s.n; if (p !== def && inGame(s, p)) order.push(p); }
    order.push(def);
    for (const p of order) {
      while (s.hands[p].length < s.size && s.stock.length) {
        const c = s.stock.pop();
        s.hands[p].push(c);
        if (c === s.trumpCard) s.known[p].push(c); // everyone saw who drew the face-up trump
      }
    }
    if (!s.stock.length) order.forEach((p) => { if (!s.hands[p].length && inGame(s, p)) s.out.push(p); });
    s.bouts++;
    const left = s.hands.map((_, i) => i).filter((i) => inGame(s, i));
    if (left.length <= 1) { s.done = true; s.durak = left.length ? left[0] : -1; s.turn = left.length ? left[0] : 0; s.ph = 'over'; return s; }
    let a = taken ? nextIn(s, def) : inGame(s, def) ? def : nextIn(s, def);
    if (!inGame(s, a)) a = nextIn(s, a);
    s.att = a; s.def = nextIn(s, a); s.ph = 'attack'; s.turn = a;
    return s;
  }

  /* ---------- the computer ---------- */
  const worth = (s, c) => rk(c) + (suit(c) === s.trump ? 13 : 0);
  /** The cards that might be in player p's hand, as far as player me can know (2 players and an empty stock: all of them). */
  function maybe(s, me, p) {
    if (s.n - s.out.length === 2 && !s.stock.length) {
      const seen = new Set([].concat(s.hands[me], s.gone, ...s.table.map((x) => [x.a, x.d].filter(Boolean))));
      const all = [];
      for (const su of SUITS) for (let r = s.low; r < 13; r++) if (!seen.has(RANKS[r] + su)) all.push(RANKS[r] + su);
      return { cards: all, sure: true };
    }
    return { cards: s.known[p], sure: false };
  }
  function aiAttack(s, me, level) {
    const hand = s.hands[me], late = !s.stock.length;
    const count = (r) => hand.filter((c) => rk(c) === r).length;
    let best = null, bv = Infinity;
    for (const c of hand) {
      let v = worth(s, c) - (count(rk(c)) - 1) * 1.6;
      if (level === 2 && late) {
        // the end game: lead with a card the defender cannot beat
        const m = maybe(s, me, s.def);
        if (m.sure && !m.cards.some((x) => beats(x, c, s.trump))) v -= 30;
      }
      if (v < bv) { bv = v; best = c; }
    }
    return { a: best };
  }
  function aiDefend(s, me, level) {
    const u = open(s).a, hand = s.hands[me];
    const opts = hand.filter((c) => beats(c, u, s.trump)).sort((a, b) => worth(s, a) - worth(s, b));
    if (!opts.length) return { take: 1 };
    const c = opts[0];
    if (level > 0 && s.stock.length > s.size) {
      // early on, a big trump is worth more than a small pile
      const pile = s.table.length * 2 - 1;
      if (suit(c) === s.trump && suit(u) !== s.trump && rk(c) >= 9 && pile <= 3) return { take: 1 };
      if (suit(c) === s.trump && rk(c) >= 11 && pile <= 1) return { take: 1 };
    }
    if (level === 2 && s.table.length === 1 && s.stock.length > s.size) {
      // a pile you would only lose later anyway: they can throw in cards you cannot beat
      const ranks = new Set([rk(u), rk(c)]);
      const left = hand.filter((x) => x !== c);
      if (left.length && !left.some((x) => ranks.has(rk(x))) && suit(c) === s.trump && rk(c) >= 8 && rk(u) <= 4 + s.low) return { take: 1 };
    }
    return { d: c };
  }
  function aiAdd(s, me, level) {
    const late = !s.stock.length, hand = s.hands[me];
    const can = hand.filter((c) => canAdd(s, c)).sort((a, b) => worth(s, a) - worth(s, b));
    for (const c of can) {
      const trump = suit(c) === s.trump;
      if (hand.length === 1 && late) return { a: c }; // your last card: out you go
      if (s.ph === 'take') { if (!trump && (late || rk(c) <= 8)) return { a: c }; continue; }
      if (!trump && (late || rk(c) <= 8 || level === 0)) return { a: c };
      if (trump && late && level === 2 && s.hands[s.def].length <= 2) return { a: c };
    }
    return { pass: 1 };
  }

  const rules = {
    setup(rng, options, n) {
      n = Math.max(2, Math.min(6, n || 2));
      const tune = tuneOf(options);
      const low = Math.max(0, Math.min(4, Math.round(tune.low) - 2));
      const deck = [];
      for (const su of SUITS) for (let r = low; r < 13; r++) deck.push(RANKS[r] + su);
      rng.shuffle(deck);
      const size = Math.max(1, Math.min(Math.round(tune.hand), Math.floor((deck.length - 1) / n)));
      const hands = Array.from({ length: n }, () => []);
      for (let k = 0; k < size; k++) for (let p = 0; p < n; p++) hands[p].push(deck.pop());
      const trumpCard = deck[0], trump = suit(trumpCard);
      // the lowest trump leads
      let att = 0, lo = 99;
      hands.forEach((hd, p) => hd.forEach((c) => { if (suit(c) === trump && rk(c) < lo) { lo = rk(c); att = p; } }));
      return {
        n, size, limit: size, low, rule: options && options.add === 'first' ? 'first' : 'all', hands, stock: deck, trump, trumpCard,
        table: [], att, def: (att + 1) % n, ph: 'attack', turn: att, passed: [], out: [], known: hands.map(() => []), gone: [],
        took: hands.map(() => 0), bouts: 0, done: false, durak: -1, last: null, log: null, tn: tune,
      };
    },
    moves(s) {
      if (rules.result(s)) return [];
      const hand = s.hands[s.turn];
      if (s.ph === 'attack') return hand.map((c) => ({ a: c }));
      if (s.ph === 'defend') { const u = open(s).a; return hand.filter((c) => beats(c, u, s.trump)).map((c) => ({ d: c })).concat({ take: 1 }); }
      return hand.filter((c) => canAdd(s, c)).map((c) => ({ a: c })).concat({ pass: 1 });
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      if (m.take) { s.log = { a: 'take', p }; s.ph = 'take'; s.passed = []; return advance(s); }
      if (m.pass) { s.log = { a: 'pass', p }; s.passed.push(p); return advance(s); }
      if (m.d) {
        drop(s, p, m.d);
        open(s).d = m.d;
        s.log = { a: 'beat', p, c: m.d };
        s.ph = 'throw'; s.passed = [];
        return advance(s);
      }
      // a card to attack with or to add
      drop(s, p, m.a);
      s.table.push({ a: m.a, d: null, p });
      s.log = { a: s.ph === 'attack' ? 'lead' : 'add', p, c: m.a };
      if (s.ph === 'take') return advance(s);
      s.ph = 'defend'; s.turn = s.def;
      return s;
    },
    result(s) {
      if (s.done) return { winner: !s.out.length || (s.durak < 0 && s.n === 2) ? -1 : s.out[0] };
      if (s.bouts >= MAX_BOUTS && s.ph === 'attack') {
        const min = Math.min(...s.hands.map((x) => x.length)), who = s.hands.map((x, i) => (x.length === min ? i : -1)).filter((i) => i >= 0);
        return { winner: who.length === 1 ? who[0] : -1 };
      }
      return null;
    },
    score: (s, i) => s.hands[i].length,
    /** Against the computer: a win is worth 100, plus 4 for every card the durak is left with; a loss scores the cards
        that went to the discard (always below 100). A draw (both out at once) scores 60. */
    points(s, seat) {
      const r = rules.result(s);
      if (r && r.winner === seat) return 100 + 4 * s.hands.reduce((a, x, i) => (i === seat ? a : a + x.length), 0);
      if (r && r.winner === -1) return 60;
      return Math.min(59, Math.floor(s.gone.length / 2));
    },
    ai(s, level, rng) {
      if (level == null) level = cpuLevel;
      const ms = rules.moves(s);
      if (!ms.length) return null;
      if (ms.length === 1) return ms[0];
      const e = tn(s, 'err');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(ms);
      if (level === 0 && rng.chance(Math.min(1, 0.4 * e))) {
        const nice = ms.filter((m) => !m.take);
        return rng.pick(nice.length && rng.chance(0.8) ? nice : ms);
      }
      if (level === 1 && rng.chance(Math.min(1, 0.08 * e))) return rng.pick(ms);
      const me = s.turn;
      if (s.ph === 'attack') return aiAttack(s, me, level);
      if (s.ph === 'defend') return aiDefend(s, me, level);
      return aiAdd(s, me, level);
    },
  };
  rules.beats = beats; // for tests

  /* ---------- against more computers ---------- */
  let cpuLevel = 1; // the computers' level when the engine passes none (a table with more computers)
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#E0679A'];

  /* ---------- facts for achievements ---------- */
  let final = null, track = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function follow(prev, s, info) {
    const me = seatOf(info);
    if (me == null || !prev || prev === s) return;
    if (!track) track = { wall: 0 };
    // a bout you defended in full: count the cards you beat
    if (s.last && s.last !== prev.last && !s.last.taken && s.last.def === me) track.wall = Math.max(track.wall, s.last.n / 2);
  }
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, players: s.n };
    const d = { vsAI, players: s.n, safe: s.durak !== me, won: (info.result || {}).winner === me, durak: s.durak === me, took: s.took[me], wall: track ? track.wall : 0 };
    if (vsAI) ctx.setStat('streak', d.safe ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  /* ---------- card drawings ---------- */
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    d: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
    c: '<circle cx="12" cy="7.3" r="4.4"/><circle cx="6.8" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><path d="M12 11l-1.8 10.5h3.6z"/>',
  };
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[su] + '</svg>';

  const game = App.registerBoardGame({
    undo: false,
    replay: false,
    id: 'durak',
    name: T('Durak', 'Durak'),
    cat: 'cards',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-16', // the day the game was added
    desc: T('The Russian classic: attack, beat with trumps, and whatever you do, don\'t be the last one holding cards.', 'De Russische klassieker: val aan, sla met troef, en wat je ook doet, houd niet als laatste kaarten over.'),
    tags: 'kaarten durak dwaas fool podkidnoy troef trump russian cards',
    icon: '<rect x="4" y="6" width="9" height="13" rx="1.6" transform="rotate(-12 8.5 12.5)"/><rect x="11" y="5" width="9" height="13" rx="1.6" transform="rotate(14 15.5 11.5)"/><path d="M14.6 9.2l1.6 2.2-1.6 2.2-1.6-2.2z"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-14 17 30)"><rect x="7" y="11" width="18" height="26" rx="2.6" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><path d="M13 17.5c0 0 2.2-2.6 3-4.5.8 1.9 3 4.5 3 4.5" fill="none" stroke="#22324F" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M16 21c-2.6 3-4.5 4.6-4.5 6.6 0 1.4 1.1 2.4 2.4 2.4.9 0 1.6-.4 2.1-1.1-.4 1.3-.5 2-1 3h2c-.5-1-.6-1.7-1-3 .5.7 1.2 1.1 2.1 1.1 1.3 0 2.4-1 2.4-2.4 0-2-1.9-3.6-4.5-6.6z" fill="#22324F"/></g>' +
      '<g transform="rotate(12 31 28)"><rect x="21" y="9" width="18" height="26" rx="2.6" fill="#C9BFA8" stroke="#231F2A" stroke-width="2"/><rect x="21" y="7" width="18" height="26" rx="2.6" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M30 26.5c-3.6-2.8-5-4.4-5-6.1 0-1.4 1.1-2.4 2.4-2.4 1.1 0 1.9.6 2.6 1.5.7-.9 1.5-1.5 2.6-1.5 1.3 0 2.4 1 2.4 2.4 0 1.7-1.4 3.3-5 6.1z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/>' +
      '<path d="M27 11.5l1.2-1.6 1.8 1.4 1.8-1.4 1.2 1.6-.6 1.8h-4.8z" fill="#F2C641" stroke="#231F2A" stroke-width="1"/><path d="M24 10h4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></g>',
    help: T(
      '<p>Don\'t be the <b>durak</b>, the fool: the last player left holding cards. The deck has 36 cards (6 up to ace) and everyone gets 6. The card under the stock is turned face up: its suit is <b>trump</b>.</p>'
      + '<p><b>Attack and defend.</b> The attacker leads a card at the next player, the defender. The defender beats it with a higher card of the same suit, or with any trump (a trump only falls to a higher trump). If the defender can\'t or won\'t, they <b>take</b> every card on the table.</p>'
      + '<p><b>Throw in.</b> After every beaten card the attackers (the attacker first, then the others) may add a card of a rank that is already on the table. At most 6 cards per bout, and never more open cards than the defender holds. When nobody adds anything, the bout is beaten: the cards go to the discard and the defender attacks next. If the defender takes, the attackers may still add cards, and the player after the defender attacks next.</p>'
      + '<p>After every bout everyone refills to 6 cards from the stock, the attacker first and the defender last. Once the stock is empty, whoever runs out of cards is out. The last one with cards loses. Two going out at the same time: no durak, a draw.</p>'
      + '<h3>Variants</h3><ul><li><b>Only the attacker adds</b>: the other players may not throw in.</li><li><b>More computers</b>: play against 2 or 3 computers at once.</li></ul>'
      + '<p>Playing together on one device, hand the device over when it says so, so nobody sees anyone else\'s cards.</p>',
      '<p>Wees niet de <b>durak</b>, de dwaas: de laatste speler die nog kaarten heeft. Er wordt gespeeld met 36 kaarten (6 tot en met aas) en iedereen krijgt er 6. De kaart onder de stapel ligt open: die kleur is <b>troef</b>.</p>'
      + '<p><b>Aanvallen en verdedigen.</b> De aanvaller speelt een kaart uit naar de volgende speler, de verdediger. Die slaat hem met een hogere kaart van dezelfde kleur, of met een willekeurige troef (een troef valt alleen voor een hogere troef). Kan of wil de verdediger niet, dan <b>pakt</b> die alle kaarten op tafel.</p>'
      + '<p><b>Bijgooien.</b> Na elke geslagen kaart mogen de aanvallers (eerst de aanvaller, dan de anderen) een kaart bijgooien van een waarde die al op tafel ligt. Hoogstens 6 kaarten per ronde, en nooit meer open kaarten dan de verdediger heeft. Gooit niemand meer bij, dan is de ronde geslagen: de kaarten gaan weg en de verdediger valt nu aan. Pakt de verdediger, dan mogen de aanvallers nog kaarten bijgooien, en valt de speler na de verdediger aan.</p>'
      + '<p>Na elke ronde vult iedereen aan tot 6 kaarten van de stapel, eerst de aanvaller en de verdediger als laatste. Is de stapel op, dan is wie geen kaarten meer heeft uit. Wie als laatste kaarten heeft, verliest. Gaan er twee tegelijk uit: geen durak, gelijkspel.</p>'
      + '<h3>Varianten</h3><ul><li><b>Alleen de aanvaller gooit bij</b>: de andere spelers mogen niet bijgooien.</li><li><b>Meer computers</b>: speel tegen 2 of 3 computers tegelijk.</li></ul>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat niemand elkaars kaarten ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card that lights up', 'Tik op een kaart die oplicht'), do: T('Attack, beat or add with the card', 'Met de kaart aanvallen, slaan of bijgooien') },
      { keys: 'T', pad: 'Y', touch: T('Tap Take', 'Tik op Pakken'), do: T('Take the cards on the table', 'De kaarten op tafel pakken') },
      { keys: 'D', pad: 'X', touch: T('Tap Done', 'Tik op Klaar'), do: T('Stop adding cards', 'Stoppen met bijgooien') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Show my cards', 'Tik op Toon mijn kaarten'), do: T('Show your cards on a shared device', 'Je kaarten tonen op een gedeeld toestel') },
    ],
    players: { min: 2, max: 4 },
    options: [
      { key: 'add', label: T('Who adds', 'Wie gooit bij'), choices: [['all', T('All attackers', 'Alle aanvallers')], ['first', T('Only the attacker', 'Alleen de aanvaller')]], def: 'all' },
    ],
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    achievements: [
      { id: 'clean', name: T('Clean hands', 'Schone handen'), desc: T('Beat the computer without taking a single bout.', 'Win van de computer zonder één keer te pakken.'), icon: 'starFill', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.took === 0) },
      { id: 'wall', name: T('The wall', 'De muur'), desc: T('Beat six cards in one bout.', 'Sla zes kaarten in één ronde.'), icon: 'bolt', test: (e) => !!(e.data && e.data.wall >= 6) },
      { id: 'table', name: T('Not the fool', 'Geen dwaas'), desc: T('Stay out of the durak\'s seat against three computers.', 'Word geen durak tegen drie computers.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.safe && e.data.players >= 4) },
      { id: 'streak', name: T('Nobody\'s fool', 'Niemands dwaas'), desc: T('Stay out of the durak\'s seat three games in a row against the computer.', 'Word drie keer op rij geen durak tegen de computer.'), icon: 'trophy', test: () => App.records('durak').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .dk { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 12px; position: relative; }
    .dk-table { width: 100%; max-width: 600px; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 14px 12px 18px; border-radius: 22px; min-height: 230px;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .dk-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; }
    .dk-deck { display: flex; align-items: center; gap: 8px; }
    .dk-stock { position: relative; width: 74px; height: 58px; flex: none; }
    .dk-stock .dk-card { position: absolute; }
    .dk-stock .trump { left: 9px; top: 1px; width: 40px; height: 58px; transform: rotate(90deg); }
    .dk-stock .pile { right: 0; top: 0; width: 40px; height: 58px; }
    .dk-stock .trump .tl { font-size: 12px; }
    .dk-chips { display: flex; flex-direction: column; gap: 5px; align-items: flex-end; }
    .dk-chip { display: inline-flex; align-items: center; gap: 5px; min-height: 24px; padding: 1px 9px; border-radius: 99px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); white-space: nowrap; }
    .dk-chip.tr { background: var(--p-yellow); }
    .dk-chip .sy { display: inline-flex; } .dk-chip .sy svg { width: 13px; height: 13px; } .dk-chip .sy.red { color: var(--p-red); }
    .dk-who { color: var(--p-paper); font-size: 13px; font-weight: 650; text-align: center; }
    .dk-pairs { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 18px; min-height: 104px; align-items: flex-start; }
    .dk-pair { position: relative; width: 74px; height: 102px; }
    .dk-pair .dk-card { position: absolute; left: 0; top: 0; }
    .dk-pair .dk-card.d { left: 16px; top: 20px; transform: rotate(9deg); }
    .dk-pair .dk-card.open { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .dk-pair .dk-card.in { animation: dk-in .35s var(--ease) both; }
    .dk-pair .dk-card.d.in { animation: dk-beat .35s var(--ease) both; }
    .dk-empty { color: rgba(255,255,255,.6); font-size: 13px; align-self: center; }
    .dk-card { width: 56px; height: 80px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .dk-card.red { color: var(--p-red); }
    .dk-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .dk-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .dk-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding-top: 6px; }
    .dk-card .pip .big { width: 46%; height: auto; }
    .dk-card .pip b { font-size: 24px; font-weight: 850; }
    .dk-card.tr::after { content: ""; position: absolute; right: 3px; bottom: 3px; width: 9px; height: 9px; border-radius: 50%; background: var(--p-yellow); border: 1.5px solid var(--ill-ink); }
    .dk-card.back { background-color: var(--p-purple); background-image: radial-gradient(circle at 50% 50%, var(--p-yellow) 0 5px, var(--ill-ink) 5.5px 7px, transparent 7.5px), repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
      box-shadow: inset 0 0 0 3px var(--p-paper), inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .dk-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-shadow: none; }
    .dk-hand { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px 6px; width: 100%; max-width: 720px; padding: 14px 8px 4px; min-height: 110px; }
    .dk-hand.many { column-gap: 0; padding-left: 34px; }
    .dk-hand.many > .dk-card { margin-left: -24px; }
    .dk-hand > .dk-card { transition: transform .15s var(--ease), box-shadow .15s, filter .15s; }
    .dk-hand button.dk-card { cursor: pointer; transform: translateY(-10px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); z-index: 1; }
    @media (hover: hover) { .dk-hand button.dk-card:hover { transform: translateY(-16px); } }
    .dk-hand.mine > div.dk-card { filter: brightness(.9) saturate(.75); }
    .dk-hand .dk-card.new { animation: dk-deal .4s var(--ease) both; }
    .dk-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; min-height: 40px; }
    .dk-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .dk-note b { color: var(--ink); }
    .dk-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .dk-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .dk-cover h3 { margin: 4px 0 0; font-size: 18px; }
    .dk-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes dk-in { from { transform: translateY(40px) scale(.9); opacity: 0; } }
    @keyframes dk-beat { from { transform: translate(10px, 30px) rotate(0); opacity: 0; } }
    @keyframes dk-deal { from { transform: translateY(-24px) scale(.9); opacity: 0; } }
    @media (max-width: 420px) {
      .dk-table { padding: 10px 6px 14px; border-width: 7px; }
      .dk-card { width: 48px; height: 69px; }
      .dk-card .tl { font-size: 13px; }
      .dk-card .pip b { font-size: 20px; }
      .dk-pair { width: 62px; height: 88px; }
      .dk-pair .dk-card.d { left: 13px; top: 18px; }
      .dk-pairs { gap: 8px 12px; }
      .dk-hand { column-gap: 4px; }
      .dk-hand.many { padding-left: 30px; }
      .dk-hand.many > .dk-card { margin-left: -22px; }
    }
    @media (prefers-reduced-motion: reduce) { .dk-pair .dk-card.in, .dk-pair .dk-card.d.in, .dk-hand .dk-card.new { animation: none; } }
    `,

    view: {
      mount(el, api) {
        const { h } = api.ctx;
        final = null; track = null;
        const wrap = h('div', { class: 'dk' });
        const table = h('div', { class: 'dk-table', role: 'group', 'aria-label': T('Table', 'Tafel') });
        const note = h('div', { class: 'dk-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'dk-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const actions = h('div', { class: 'dk-actions' });
        wrap.append(table, note, handEl, actions);
        el.appendChild(wrap);

        let viewer = null, coverFor = null, coverTimer = null, prevS = null, lastInfo = null, shownHand = null, shownSeat = null, canActNow = false;
        const name = (i) => lastInfo.players[i].name;

        function face(s, c, tag) {
          const r = rk(c), su = suit(c);
          return h(tag || 'div', { class: 'dk-card' + (isRed(c) ? ' red' : '') + (su === s.trump ? ' tr' : ''), 'aria-label': cardName(c) + (su === s.trump ? T(', trump', ', troef') : '') },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: r >= 9 ? '<b>' + showRank(r) + '</b>' : suitSvg(su, 'big') }));
        }
        const back = (cls) => h('div', { class: 'dk-card back ' + (cls || ''), 'aria-hidden': 'true' });
        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        const canAct = () => canActNow && api.myTurn();
        function doMove(m) { if (canAct()) api.move(m); }

        function describe(s) {
          const L = s.log;
          if (!L) return '';
          if (L.a === 'lead') return T(name(L.p) + ' attacks with the ' + cardName(L.c) + '.', name(L.p) + ' valt aan met ' + cardName(L.c) + '.');
          if (L.a === 'add') return T(name(L.p) + ' adds the ' + cardName(L.c) + '.', name(L.p) + ' gooit ' + cardName(L.c) + ' bij.');
          if (L.a === 'beat') return T(name(L.p) + ' beats it with the ' + cardName(L.c) + '.', name(L.p) + ' slaat met ' + cardName(L.c) + '.');
          if (L.a === 'take') return T(name(L.p) + ' takes.', name(L.p) + ' pakt.');
          return '';
        }
        function boutText(s) {
          const B = s.last;
          if (!B || s.table.length || s.ph !== 'attack') return '';
          return B.taken ? T(name(B.def) + ' took ' + B.n + ' cards.', name(B.def) + ' pakte ' + B.n + ' kaarten.') : T('Beaten: the cards go to the discard.', 'Geslagen: de kaarten gaan weg.');
        }

        function drawTable(s, over) {
          const fresh = prevS && prevS !== s ? s.log : null;
          const stock = h('div', { class: 'dk-stock', 'aria-label': T('Stock: ', 'Stapel: ') + s.stock.length },
            s.stock.length ? face(s, s.trumpCard) : h('div', { class: 'dk-card empty' }),
            s.stock.length > 1 ? back('pile') : null);
          stock.firstChild.classList.add('trump');
          const red = s.trump === 'h' || s.trump === 'd';
          const chips = h('div', { class: 'dk-chips' },
            h('span', { class: 'dk-chip tr' }, T('Trump ', 'Troef '), h('span', { class: 'sy' + (red ? ' red' : ''), html: suitSvg(s.trump), 'aria-label': SUIT_NAME[s.trump] })),
            h('span', { class: 'dk-chip' }, T('Stock ', 'Stapel ') + s.stock.length),
            h('span', { class: 'dk-chip' }, T('Discard ', 'Weg ') + s.gone.length));
          const who = over ? '' : s.ph === 'over' ? '' : T(name(s.att) + ' attacks ' + name(s.def), name(s.att) + ' valt ' + name(s.def) + ' aan');
          const pairs = h('div', { class: 'dk-pairs' }, s.table.length ? s.table.map((p, i) => {
            const last = i === s.table.length - 1;
            const a = face(s, p.a); if (!p.d && s.ph === 'defend') a.classList.add('open'); if (last && fresh && (fresh.a === 'lead' || fresh.a === 'add')) a.classList.add('in');
            const kids = [a];
            if (p.d) { const d = face(s, p.d); d.classList.add('d'); if (fresh && fresh.a === 'beat' && fresh.c === p.d) d.classList.add('in'); kids.push(d); }
            return h('div', { class: 'dk-pair', role: 'group', 'aria-label': cardName(p.a) + (p.d ? T(', beaten by the ', ', geslagen met ') + cardName(p.d) : T(', not beaten yet', ', nog niet geslagen')) }, kids);
          }) : h('span', { class: 'dk-empty' }, boutText(s) || T('The table is empty.', 'De tafel is leeg.')));
          table.replaceChildren(h('div', { class: 'dk-top' }, h('div', { class: 'dk-deck' }, stock), h('div', { class: 'dk-who' }, who), chips), pairs);
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'dk-hand';
          handEl.replaceChildren(h('div', { class: 'dk-cover', style: { '--pc': p.color } },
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
          drawTable(s, over);
          const what = [describe(s), boutText(s)].filter(Boolean).join(' ');
          let seat = seatFixed(info);
          if (seat == null) {
            if (info.players[s.turn].ai) seat = viewer;
            else {
              if (!over && viewer !== s.turn) {
                if (coverFor !== s.turn) {
                  clearTimeout(coverTimer);
                  coverFor = s.turn;
                  coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
                }
                if (!coverTimer || viewer == null) { canActNow = false; note.textContent = what; return cover(s, info); }
              }
              seat = viewer == null ? s.turn : viewer;
            }
          }
          if (seat == null || seat < 0 || !s.hands[seat]) {
            canActNow = false; handEl.replaceChildren(); actions.replaceChildren();
            note.replaceChildren(what ? what + ' ' : '', over ? '' : h('b', null, name(s.turn)), over ? '' : T(' is next.', ' is aan de beurt.'));
            return;
          }
          canActNow = !!info.myTurn && seat === s.turn && !over;
          const legal = canActNow ? api.legal() : [];
          const playable = new Set(legal.map((m) => m.a || m.d).filter(Boolean));
          const hand = s.hands[seat].slice().sort((a, b) => (suit(a) === s.trump) - (suit(b) === s.trump) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)) || rk(a) - rk(b));
          const fresh = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
          handEl.className = 'dk-hand' + (canActNow ? ' mine' : '') + (hand.length > 9 ? ' many' : '');
          handEl.replaceChildren(...hand.map((c, i) => {
            let e;
            if (playable.has(c)) {
              e = face(s, c, 'button');
              e.type = 'button';
              e.onclick = () => doMove(s.ph === 'defend' ? { d: c } : { a: c });
            } else e = face(s, c);
            if (fresh.has(c)) { e.classList.add('new'); e.style.animationDelay = Math.min(i, 20) * 0.03 + 's'; }
            return e;
          }));
          if (!hand.length && !over) handEl.replaceChildren(h('div', { class: 'dk-note' }, s.out.includes(seat) ? T('You are out: no cards left.', 'Je bent uit: geen kaarten meer.') : ''));
          shownHand = hand; shownSeat = seat;

          const btns = [];
          if (canActNow && s.ph === 'defend') btns.push(h('button', { class: 'btn' + (playable.size ? '' : ' primary') + ' dk-take', type: 'button', onclick: () => doMove({ take: 1 }) }, T('Take the cards', 'Kaarten pakken')));
          if (canActNow && (s.ph === 'throw' || s.ph === 'take')) btns.push(h('button', { class: 'btn primary dk-done', type: 'button', onclick: () => doMove({ pass: 1 }) }, s.ph === 'take' ? T('Done adding', 'Klaar met bijgooien') : T('Done', 'Klaar')));
          actions.replaceChildren(...btns);

          if (over) {
            const d = s.durak;
            note.replaceChildren(what ? what + ' ' : '', h('b', null, d < 0 ? T('Nobody is the durak.', 'Niemand is de durak.') : T(name(d) + ' is the durak!', name(d) + ' is de durak!')));
          } else if (canActNow) {
            const todo = s.ph === 'attack' ? T('Your attack: lead any card.', 'Jouw aanval: speel een kaart uit.')
              : s.ph === 'defend' ? (playable.size ? T('Beat the open card, or take the cards.', 'Sla de open kaart, of pak de kaarten.') : T('You can\'t beat it: take the cards.', 'Je kunt niet slaan: pak de kaarten.'))
                : s.ph === 'take' ? T(name(s.def) + ' takes. Add cards of a rank on the table, or tap Done.', name(s.def) + ' pakt. Gooi kaarten bij van een waarde op tafel, of tik op Klaar.')
                  : T('Add a card of a rank on the table, or tap Done.', 'Gooi een kaart bij van een waarde op tafel, of tik op Klaar.');
            note.replaceChildren(what ? what + ' ' : '', h('b', null, todo));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, name(s.turn)), s.ph === 'defend' ? T(' is defending…', ' verdedigt…') : s.ph === 'attack' ? T(' is attacking…', ' valt aan…') : T(' may add a card…', ' mag bijgooien…'));
        }
        api.ctx.keys((e) => {
          if (!canAct()) return;
          const k = e.key.toLowerCase(), s = api.state;
          if (k === 't' && s.ph === 'defend') { e.preventDefault(); doMove({ take: 1 }); }
          else if (k === 'd' && (s.ph === 'throw' || s.ph === 'take')) { e.preventDefault(); doMove({ pass: 1 }); }
        });
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            lastInfo = info;
            follow(prevS, s, info);
            if (info.over) final = { s, info };
            if (prevS && prevS !== s && s.last && s.last !== prevS.last) {
              const me = seatFixed(info);
              if (me != null && s.last.def === me) (s.last.taken ? api.ctx.sfx.bad : api.ctx.sfx.good)();
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* A custom finish (data for achievements, and 'win' means: not the durak) and playing against 2 or 3 computers, as in
     js/games/cheat.js. */
  const mount0 = game.mount;
  function crowd(root, c, ctx, cpus, lvl) {
    const me = App.profile.active();
    const colors = RIVALS.filter((x) => x.toLowerCase() !== String(me.color || '').toLowerCase());
    c.players = [{ name: me.name, avatar: me.avatar, color: me.color, local: true }]
      .concat(CPU.slice(0, cpus).map(([nm, avatar], i) => ({ name: nm, avatar, color: colors[i], ai: true })));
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
      const s = final && final.s;
      if (c.__crowd != null && s) {
        // at a table with more computers you win when you are not the durak
        o.win = s.durak !== 0;
        const dn = s.durak >= 0 ? c.players[s.durak].name : null;
        o.title = o.win ? T('You\'re not the durak!', 'Jij bent niet de durak!') : T('You\'re the durak', 'Jij bent de durak');
        o.text = dn && o.win ? T(dn + ' is the durak.', dn + ' is de durak.') : !dn ? T('Nobody is the durak.', 'Niemand is de durak.') : '';
        o.options = Object.assign({}, o.options, { ai: String(c.__crowd), cpus: c.players.length - 1 });
        if (o.win && !ctx.sandbox) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
      } else if (s && s.durak >= 0 && final.info.players[s.durak]) {
        o.text = [o.text, T(final.info.players[s.durak].name + ' is the durak.', final.info.players[s.durak].name + ' is de durak.')].filter(Boolean).join(' ');
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // an extra choice on the start screen: against 2 or 3 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const n = +ctx.setting('cpus', 2) === 3 ? 3 : 2;
        const pick = ctx.seg([[2, '2'], [3, '3']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode dk-crowd', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers at the table', 'Computers aan tafel'), pick]]), btn);
      }
    }
    return out;
  };
})(window.App);
