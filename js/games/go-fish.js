/* Go Fish (Vissen): the asking card game for 2 to 5 players with a full 52-card deck. On your turn ask another player
   for a rank you hold yourself. They hand over every card of that rank and you go again; if they have none, they say
   "Go fish" and you draw a card from the pond. Fish the very rank you asked for and you go again too. Four of a kind
   make a book, laid down at once. When all thirteen books are down, whoever has the most wins.

   Cards are strings: rank + suit ('7h', '10k', 'Vs'). Suits (Dutch initials, as in the other card games): h hearts,
   r diamonds, s spades, k clubs. Ranks: 2-10, B (jack), V (queen), H (king), A (ace).
   Moves: { ask: seat, r: '7' }, { draw: 1 } (your hand is empty: draw from the pond).
   The pond is shuffled at setup and drawn from the top, so apply stays pure. The state also keeps what everybody
   could have noticed at the table (who asked for which rank, who said "Go fish"): the computer players only use that
   public memory, and how long they remember it depends on their level. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['k', 'r', 's', 'h'];
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
  const ONE = { 2: T('two', 'twee'), 3: T('three', 'drie'), 4: T('four', 'vier'), 5: T('five', 'vijf'), 6: T('six', 'zes'), 7: T('seven', 'zeven'), 8: T('eight', 'acht'), 9: T('nine', 'negen'), 10: T('ten', 'tien'), B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer'), A: T('ace', 'aas') };
  const MANY = { 2: T('twos', 'tweeën'), 3: T('threes', 'drieën'), 4: T('fours', 'vieren'), 5: T('fives', 'vijven'), 6: T('sixes', 'zessen'), 7: T('sevens', 'zevens'), 8: T('eights', 'achten'), 9: T('nines', 'negens'), 10: T('tens', 'tienen'), B: T('jacks', 'boeren'), V: T('queens', 'vrouwen'), H: T('kings', 'heren'), A: T('aces', 'azen') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);

  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const ri = (r) => RANKS.indexOf(r);
  const showRank = (r) => RANK_SHOW[r] || r;
  const cardName = (c) => T(ONE[rank(c)] + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + ONE[rank(c)]);
  const cardShort = (c) => SUIT_SYM[suit(c)] + showRank(rank(c));
  const byRank = (a, b) => ri(rank(a)) - ri(rank(b)) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b));
  const many = (k, r) => (k === 1 ? T('one ' + ONE[r], 'één ' + ONE[r]) : k + ' ' + MANY[r]);

  /* ---------- tune ---------- */
  const TUNE = [
    { key: 'deal', name: T('Cards dealt', 'Kaarten gedeeld'), desc: T('Cards per player with 2 or 3 players; with 4 or 5 players two fewer.', 'Kaarten per speler met 2 of 3 spelers; met 4 of 5 spelers twee minder.'), min: 5, max: 9, step: 1, def: 7, restart: true },
    { key: 'wish', name: T('Lucky catch', 'Gelukkige vangst'), desc: T('1: fishing the rank you asked for gives you another turn. 0: it does not.', '1: vis je de waarde die je vroeg, dan ben je nog een keer. 0: dan niet.'), min: 0, max: 1, step: 1, def: 1, restart: true },
    { key: 'mem', name: T('Computer memory', 'Geheugen computer'), desc: T('How long the computer players remember who asked for what.', 'Hoe lang de computerspelers onthouden wie wat vroeg.'), min: 0, max: 3, step: 0.25, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);

  /* ---------- rules ---------- */
  /** Lay down every complete book in seat p's hand; returns the ranks booked. */
  function book(s, p) {
    const got = [];
    for (const r of RANKS) {
      if (s.hands[p].filter((c) => rank(c) === r).length === 4) {
        s.hands[p] = s.hands[p].filter((c) => rank(c) !== r);
        s.books[p].push(r);
        got.push(r);
        forget(s, r);
      }
    }
    return got;
  }
  /** A booked rank is out of the game: nobody needs to remember it. */
  function forget(s, r) { for (let q = 0; q < s.n; q++) { delete s.has[q][r]; delete s.no[q][r]; } }
  const live = (s, p) => s.hands[p].length > 0 || s.pond.length > 0;
  const nBooks = (s) => s.books.reduce((a, b) => a + b.length, 0);
  function nextTurn(s, from) {
    for (let k = 1; k <= s.n; k++) { const q = (from + k) % s.n; if (live(s, q)) { s.turn = q; return; } }
    s.turn = from;
  }
  const clone = (s) => JSON.parse(JSON.stringify(s));

  const rules = {
    setup(rng, o, n) {
      n = Math.max(2, Math.min(5, n || 2));
      const tune = tuneOf(o);
      const per = n <= 3 ? tune.deal : tune.deal - 2;
      const deck = rng.shuffle(DECK.slice());
      const hands = Array.from({ length: n }, () => []);
      for (let k = 0; k < per; k++) for (let p = 0; p < n; p++) hands[p].push(deck.pop());
      const s = { n, hands, pond: deck, books: hands.map(() => []), turn: 0, log: null, t: 0, has: hands.map(() => ({})), no: hands.map(() => ({})), drew: hands.map(() => 0), tn: tune, asks: hands.map(() => 0), luck: hands.map(() => 0) };
      for (let p = 0; p < n; p++) { s.hands[p].sort(byRank); book(s, p); }
      if (!live(s, 0)) nextTurn(s, 0);
      return s;
    },
    moves(s) {
      if (rules.result(s)) return [];
      const p = s.turn, hand = s.hands[p];
      const targets = [];
      for (let q = 0; q < s.n; q++) if (q !== p && s.hands[q].length) targets.push(q);
      if (!hand.length || !targets.length) return s.pond.length ? [{ draw: 1 }] : [];
      const out = [];
      const ranks = RANKS.filter((r) => hand.some((c) => rank(c) === r));
      for (const r of ranks) for (const q of targets) out.push({ ask: q, r });
      return out;
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      s.t++;
      if (m.draw) {
        const c = s.pond.pop();
        s.hands[p].push(c); s.hands[p].sort(byRank);
        s.drew[p] = s.t;
        const b = book(s, p);
        s.log = { p, a: 'draw', fish: c, book: b };
        if (!s.hands[p].length && !s.pond.length) nextTurn(s, p);
        return s;
      }
      const q = m.ask, r = m.r;
      s.asks[p]++;
      const give = s.hands[q].filter((c) => rank(c) === r);
      const log = { p, a: 'ask', to: q, r, got: give.length };
      if (give.length) {
        s.hands[q] = s.hands[q].filter((c) => rank(c) !== r);
        s.hands[p] = s.hands[p].concat(give).sort(byRank);
        s.has[p][r] = { k: (s.has[p][r] ? s.has[p][r].k : 1) + give.length, t: s.t };
        delete s.has[q][r];
        s.no[q][r] = s.t;
        log.cards = give;
        log.book = book(s, p);
        s.log = log;
        // you go again, unless your hand is now empty and there is nothing to draw
        if (!live(s, p)) nextTurn(s, p);
        return s;
      }
      // "Go fish!"
      s.has[p][r] = { k: s.has[p][r] ? s.has[p][r].k : 1, t: s.t };
      s.no[q][r] = s.t;
      if (s.pond.length) {
        const c = s.pond.pop();
        s.hands[p].push(c); s.hands[p].sort(byRank);
        s.drew[p] = s.t;
        log.fish = c;
        log.wish = rank(c) === r;
        if (log.wish) { s.has[p][r] = { k: s.has[p][r].k + 1, t: s.t }; s.luck[p]++; }
        log.book = book(s, p);
        s.log = log;
        if (log.wish && tn(s, 'wish') && live(s, p)) return s;
      } else { log.dry = true; log.book = []; s.log = log; }
      nextTurn(s, p);
      return s;
    },
    result(s) {
      const done = nBooks(s) >= 13 || s.t > 3000 || (s.hands.every((x) => !x.length) && !s.pond.length);
      if (!done) return null;
      const counts = s.books.map((b) => b.length), top = Math.max(...counts);
      const who = counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0);
      return { winner: who.length === 1 ? who[0] : -1 };
    },
    score: (s, i) => s.books[i].length,
    /** Against the computer: 10 per book, 30 more for winning, and 2 for every lucky catch. */
    points(s, seat) {
      const r = rules.result(s);
      return s.books[seat].length * 10 + (r && r.winner === seat ? 30 : 0) + s.luck[seat] * 2;
    },
    ai(s, level, rng) {
      if (level == null) level = cpuLevel;
      return aiMove(s, level, rng);
    },
  };

  /* ---------- the computer players ---------- */
  let cpuLevel = 1; // the computers' level when the engine passes none (a table with more computers)
  /** How many actions back a computer of this level remembers what happened at the table. */
  const memory = (s, level) => [2, 8, 400][level] * tn(s, 'mem');
  function aiMove(s, level, rng) {
    const ms = rules.moves(s);
    if (!ms.length) return null;
    if (ms[0].draw) return ms[0];
    const p = s.turn, hand = s.hands[p], W = memory(s, level);
    const fresh = (t) => t != null && s.t - t <= W;
    if (level === 0 && rng.chance(0.45)) return rng.pick(ms);
    let best = null, bv = -Infinity;
    for (const m of ms) {
      const mine = hand.filter((c) => rank(c) === m.r).length;
      const known = s.has[m.ask][m.r];
      let v = mine * (level >= 2 ? 1.5 : 1);
      if (known && fresh(known.t)) v += 12 + known.k * 2; // they asked for it or got it: they have it
      // they said "Go fish" for this rank and have not drawn since: they do not have it
      const no = s.no[m.ask][m.r];
      if (fresh(no) && s.drew[m.ask] <= no) v -= 14;
      else if (fresh(no)) v -= level >= 2 ? 4 : 2;
      // a player with many cards is more likely to hold it
      v += s.hands[m.ask].length * (level >= 2 ? 0.35 : 0.2);
      v += rng.next() * [3, 2.5, 0.3][level];
      if (v > bv) { bv = v; best = m; }
    }
    return best;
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

  /* ---------- against more computers, levels ---------- */
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾'], ['Chip', '💾']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#E0679A'];
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('sharp', 'scherpe') };
  const LV = [];
  const addLv = (k, cpus, ai, need) => { for (let i = 0; i < k; i++) LV.push([cpus, ai, need || 'win']); };
  addLv(4, 1, '0'); addLv(4, 2, '0'); addLv(4, 1, '1'); addLv(4, 2, '1'); addLv(2, 3, '1', 'top2');
  addLv(3, 1, '2'); addLv(3, 2, '2'); addLv(3, 3, '2', 'top2'); addLv(3, 4, '2', 'top2');
  const levels = {
    count: LV.length,
    worlds: [[T('Shallow water', 'Ondiep water'), 1], [T('Open sea', 'Open zee'), 9], [T('Deep sea', 'Diepzee'), 21]],
    get(n) {
      const [cpus, ai, need] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = cpus === 1 ? T('the ' + AI_TXT[ai] + ' computer', 'de ' + AI_TXT[ai] + ' computer') : T(cpus + ' ' + AI_TXT[ai] + ' computers', cpus + ' ' + AI_TXT[ai] + ' computers');
      const c = {
        options: { cpus, ai },
        goal: (need === 'top2' ? T('Win or come second against ', 'Win of word tweede tegen ') : T('Beat ', 'Win van ')) + who,
        stars: (r) => (!r.win ? (r.data && r.data.rank <= 2 ? 1 : 0) : r.data && r.data.books >= 6 ? 3 : 2),
        starsText: T('Three stars: win with six books or more.', 'Drie sterren: win met zes boeken of meer.'),
      };
      if (need === 'top2') c.pass = (r) => !!(r.win || (r.data && r.data.rank <= 2));
      return c;
    },
  };

  /* ---------- facts for levels and achievements ---------- */
  let final = null, track = null;
  const seatOf = (info) => {
    if (info.localSeat != null) return info.localSeat;
    const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
    return hs.length === 1 ? hs[0] : null;
  };
  function follow(prev, s, info) {
    const me = seatOf(info);
    if (me == null || me < 0) return;
    if (!track) track = { streak: 0, best: 0, haul: 0 };
    const L = s.log;
    if (!prev || prev === s || !L || L === prev.log || L.p !== me) return;
    if (L.a === 'ask' && L.got) { track.streak++; track.best = Math.max(track.best, track.streak); track.haul = Math.max(track.haul, L.got); } else if (L.a === 'ask') track.streak = 0;
  }
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, me = seatOf(info), r = info.result || rules.result(s) || {};
    const vsAI = info.players.some((p) => p.ai);
    if (me == null || me < 0) return { vsAI, players: s.n };
    const mine = s.books[me].length;
    const t = track || { best: 0, haul: 0 };
    const d = { vsAI, players: s.n, won: r.winner === me, books: mine, rank: 1 + s.books.filter((b, i) => i !== me && b.length > mine).length, streak: t.best, haul: t.haul, luck: s.luck[me] };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  const game = App.registerBoardGame({
    undo: false,
    replay: false,
    id: 'go-fish',
    name: T('Go Fish', 'Vissen'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Ask the others for the cards you need, go fish in the pond and collect the most books of four.', 'Vraag de anderen om de kaarten die je nodig hebt, vis in de vijver en verzamel de meeste boeken van vier.'),
    tags: 'go fish vissen kwartet kaarten cards books boeken memory geheugen kwartetten',
    icon: '<rect x="3.5" y="4.5" width="10" height="14" rx="1.8" transform="rotate(-10 8.5 11.5)"/><path d="M12 15.5c2-2.6 5-3.4 7.6-1.6l1.9-1.4v4.4l-1.9-1.4c-2.6 1.8-5.6 1-7.6-1.6"/><circle cx="17.4" cy="14.4" r=".3"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-12 18 36)"><rect x="8" y="9" width="17" height="25" rx="2.6" fill="#B83A33" stroke="#231F2A" stroke-width="2"/><rect x="10.8" y="11.8" width="11.4" height="19.4" rx="1.2" fill="none" stroke="#FBF6EA" stroke-width="1.3"/><circle cx="16.5" cy="21.5" r="2.8" fill="#F2C641" stroke="#231F2A" stroke-width="1.3"/></g>' +
      '<path d="M14 33.5c4-6.4 10.5-8.6 16.4-5.2l5.4-4.4c.8-.6 1.8 0 1.6 1l-1.2 6.6 1.2 6.6c.2 1-.8 1.6-1.6 1l-5.4-4.4c-5.9 3.4-12.4 1.2-16.4-5.2z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M24.5 28.4c1.4 1.6 1.4 8.6 0 10.2" fill="none" stroke="#231F2A" stroke-width="1.5" stroke-linecap="round"/><circle cx="19.4" cy="32.2" r="1.4" fill="#231F2A"/>' +
      '<path d="M18.5 29.4c1.6-1.2 3.6-1.8 5.4-1.8" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="35" cy="15" r="2.6" fill="#BFE3F0" stroke="#231F2A" stroke-width="1.5"/><circle cx="39.5" cy="9.5" r="1.8" fill="#BFE3F0" stroke="#231F2A" stroke-width="1.4"/>',
    help: T(
      '<p>Collect <b>books</b>: all four cards of one rank. Everyone gets 7 cards (5 each with four or five players); the rest is the <b>pond</b>, face down.</p>'
      + '<h3>Your turn</h3><ul><li>Choose a rank you hold at least one card of, and ask another player for it: “Do you have any sevens?”</li>'
      + '<li>If they have any, they must give you <b>all</b> of them, and you ask again.</li>'
      + '<li>If they have none: <b>Go fish!</b> Draw the top card of the pond. If it is the rank you asked for, show it and go again. Otherwise the turn passes to the left.</li>'
      + '<li>When you hold all four of a rank, the book is laid down at once.</li>'
      + '<li>If your hand is empty, draw a card from the pond and carry on. With an empty hand and an empty pond you are done.</li></ul>'
      + '<h3>The end</h3><p>When all thirteen books are down, whoever has the most books wins.</p>'
      + '<p><b>Tip</b>: listen to what the others ask for. Whoever asked for queens holds a queen, and whoever just gave away their fives has none left. The computer players remember it too: the sharper they are, the longer.</p>'
      + '<p>Together on one device, hand the device over when it says so, so nobody sees the others\' cards.</p>',
      '<p>Verzamel <b>boeken</b>: alle vier kaarten van één waarde. Iedereen krijgt 7 kaarten (met vier of vijf spelers 5); de rest is de <b>vijver</b>, dicht.</p>'
      + '<h3>Jouw beurt</h3><ul><li>Kies een waarde waarvan je minstens één kaart hebt, en vraag een andere speler erom: ‘Heb je zevens?’</li>'
      + '<li>Heeft die ze, dan moet die je ze <b>allemaal</b> geven, en vraag je opnieuw.</li>'
      + '<li>Heeft die er geen: <b>Ga vissen!</b> Pak de bovenste kaart van de vijver. Is het de waarde die je vroeg, laat hem zien en je bent nog een keer. Anders gaat de beurt naar links.</li>'
      + '<li>Heb je alle vier van een waarde, dan gaat het boek meteen op tafel.</li>'
      + '<li>Is je hand leeg, pak dan een kaart uit de vijver en speel door. Met een lege hand en een lege vijver ben je klaar.</li></ul>'
      + '<h3>Het einde</h3><p>Liggen alle dertien boeken op tafel, dan wint wie de meeste boeken heeft.</p>'
      + '<p><b>Tip</b>: let op wat de anderen vragen. Wie om vrouwen vroeg, heeft een vrouw, en wie net zijn vijven afgaf, heeft er geen meer. De computerspelers onthouden dat ook: hoe scherper, hoe langer.</p>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat niemand de kaarten van een ander ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards, players and buttons', 'Tussen kaarten, spelers en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card', 'Tik op een kaart'), do: T('Choose the rank to ask for', 'Kies de waarde om te vragen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a player', 'Tik op een speler'), do: T('Ask that player', 'Vraag het die speler') },
      { keys: 'F', pad: 'X', touch: T('Tap Draw from the pond', 'Tik op Pak uit de vijver'), do: T('Draw from the pond with an empty hand', 'Uit de vijver pakken met een lege hand') },
    ],
    players: { min: 2, max: 5 },
    levels,
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    tutorial: {
      seed: 2026,
      steps: [
        { target: '.gf-hand', waitFor: 'rank', text: T('Tap a card to choose its rank. You may only ask for ranks you hold.', 'Tik een kaart aan om de waarde te kiezen. Je mag alleen vragen om waarden die je zelf hebt.') },
        { target: '.gf-actions', waitFor: 'ask', text: T('Now ask for it. If they have any, they give you all of them and you go again.', 'Vraag er nu om. Heeft de ander ze, dan krijg je ze allemaal en ben je nog een keer.') },
        { target: '.gf-table', text: T('No luck means Go fish: you draw from the pond. Four of a kind make a book. The most books wins!', 'Geen geluk betekent vissen: je pakt uit de vijver. Vier dezelfde vormen een boek. De meeste boeken wint!') },
      ],
    },
    achievements: [
      { id: 'haul', name: T('Big catch', 'Grote vangst'), desc: T('Get three cards at once from one question.', 'Krijg drie kaarten tegelijk op één vraag.'), icon: 'starFill', test: (e) => !!(e.data && e.data.haul >= 3) },
      { id: 'streak', name: T('On a roll', 'Op dreef'), desc: T('Get cards on four questions in a row.', 'Krijg vier keer op rij kaarten op je vraag.'), icon: 'flame', test: (e) => !!(e.data && e.data.streak >= 4) },
      { id: 'seven', name: T('Fishmonger', 'Visboer'), desc: T('Win with seven books or more.', 'Win met zeven boeken of meer.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.books >= 7) },
      { id: 'table', name: T('Full pond', 'Volle vijver'), desc: T('Beat four computers at once.', 'Win van vier computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players >= 5) },
    ],
    rules,
    css: `
    .gf { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .tb-players:has(+ .board-stage .gf) { display: none; }
    .gf-table { width: 100%; max-width: 560px; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 12px 10px 14px; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 60%, rgba(120,190,230,.22), transparent 65%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .gf-opps { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; width: 100%; }
    .gf-opp { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 84px; max-width: 120px; flex: 1 1 84px; padding: 7px 6px; border-radius: 14px; border: 2px solid transparent; background: rgba(0,0,0,.18); color: var(--p-paper); font: inherit; font-size: 12px; cursor: default; }
    .gf-opp .av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-size: 18px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); }
    .gf-opp .av svg, .gf-opp .av img { width: 26px; height: 26px; }
    .gf-opp .nm { font-weight: 700; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .gf-opp .ct { display: flex; gap: 5px; align-items: center; font-variant-numeric: tabular-nums; }
    .gf-opp .ct span { background: rgba(0,0,0,.28); border-radius: 99px; padding: 0 7px; line-height: 18px; white-space: nowrap; }
    .gf-opp.turn .av { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .gf-opp.can { cursor: pointer; border-color: var(--p-yellow); background: rgba(0,0,0,.28); }
    .gf-opp.can.on { background: var(--p-yellow); color: var(--ill-ink); border-color: var(--ill-ink); }
    .gf-opp.can.on .ct span { background: rgba(255,255,255,.55); }
    .gf-opp.gone { opacity: .5; }
    .gf-opp.asked { animation: gf-shake .45s var(--ease); }
    .gf-mid { display: flex; align-items: center; justify-content: center; gap: 16px; min-height: 96px; width: 100%; }
    .gf-pond { position: relative; width: 60px; height: 86px; flex: none; border: 0; padding: 0; background: none; font: inherit; }
    .gf-pond > .gf-card { position: absolute; inset: 0; }
    .gf-pond > .gf-card:nth-child(1) { transform: translate(5px, 4px) rotate(6deg); } .gf-pond > .gf-card:nth-child(2) { transform: translate(-3px, 2px) rotate(-5deg); }
    .gf-pond small { position: absolute; left: 50%; bottom: -21px; transform: translateX(-50%); white-space: nowrap; font-size: 11.5px; font-weight: 650; color: var(--p-paper); background: rgba(0,0,0,.25); padding: 1px 8px; border-radius: 99px; font-variant-numeric: tabular-nums; }
    button.gf-pond.can { cursor: pointer; }
    button.gf-pond.can > .gf-card:last-of-type { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
    .gf-say { max-width: 260px; min-width: 0; padding: 8px 12px; border-radius: 14px; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(0,0,0,.25); font-size: 13px; line-height: 1.35; position: relative; animation: pop .25s var(--ease); }
    .gf-say b { font-weight: 800; }
    .gf-say .big { display: block; font-size: 16px; font-weight: 850; }
    .gf-say.fish .big { color: var(--p-blue); }
    .gf-say .row { display: flex; gap: 3px; margin-top: 5px; }
    .gf-say .row .gf-card { width: 30px; height: 44px; border-radius: 5px; }
    .gf-say .row .gf-card .tl { font-size: 11px; top: 2px; left: 3px; } .gf-say .row .gf-card .su { width: 8px; height: 8px; } .gf-say .row .gf-card .pip { display: none; }
    .gf-card { width: 58px; height: 84px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .gf-card.red { color: var(--p-red); }
    .gf-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .gf-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .gf-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding: 10px 0 0 8px; }
    .gf-card .pip .big { width: 42%; height: auto; }
    .gf-card .pip .fig { width: 60%; height: auto; }
    .gf-card.back { background-color: #B83A33; background-image: radial-gradient(circle at 50% 50%, var(--p-yellow) 0 5px, var(--ill-ink) 5.5px 7px, transparent 7.5px), repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
      box-shadow: inset 0 0 0 3px var(--p-paper), inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .gf-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-shadow: none; }
    .gf-books { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; align-items: center; min-height: 30px; font-size: 13px; color: var(--muted); }
    .gf-book { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 34px; border-radius: 5px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 2px 2px 0 var(--p-cream), 2px 2px 0 1.5px var(--ill-ink), 4px 4px 0 var(--p-paper), 4px 4px 0 3.5px var(--ill-ink); font-weight: 850; font-size: 13px; color: var(--ill-ink); margin-right: 4px; }
    .gf-book.new { animation: pop .35s var(--ease); }
    .gf-hand { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-end; gap: 12px 8px; width: 100%; padding: 16px 4px 2px; min-height: 110px; }
    .gf-grp { display: flex; padding: 0 0 0 30px; border: 0; background: none; font: inherit; position: relative; border-radius: 10px; }
    .gf-grp > .gf-card { margin-left: -30px; transition: transform .15s var(--ease), box-shadow .15s; }
    button.gf-grp { cursor: pointer; }
    @media (hover: hover) { button.gf-grp:hover > .gf-card { transform: translateY(-5px); } }
    .gf-grp[aria-pressed="true"] > .gf-card { transform: translateY(-14px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .gf-grp .n { position: absolute; right: -6px; top: -8px; z-index: 2; min-width: 20px; height: 20px; border-radius: 99px; background: var(--ill-ink); color: var(--p-paper); font-size: 11.5px; font-weight: 800; display: grid; place-items: center; padding: 0 5px; }
    .gf-grp .gf-card.new { animation: gf-deal .45s var(--ease) both; }
    .gf-grp .gf-card.new::after { content: ""; position: absolute; top: -7px; left: 50%; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: var(--p-green); border: 2px solid var(--ill-ink); }
    .gf-hand.wait .gf-card { filter: saturate(.85); }
    .gf-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; min-height: 40px; }
    .gf-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .gf-note b { color: var(--ink); }
    .gf-cover { width: 100%; max-width: 420px; padding: 20px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .gf-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .gf-cover h3 { margin: 4px 0 0; font-size: 18px; } .gf-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes gf-deal { from { transform: translateY(-30px) scale(.9); opacity: 0; } }
    @keyframes gf-shake { 0%, 100% { transform: none; } 30% { transform: translateX(-4px); } 60% { transform: translateX(4px); } }
    @media (max-width: 520px) {
      .gf-card { width: 50px; height: 74px; }
      .gf-grp { padding-left: 32px; } .gf-grp > .gf-card { margin-left: -32px; }
      .gf-opp { min-width: 74px; flex-basis: 74px; }
      .gf-say { max-width: 200px; font-size: 12.5px; }
    }
    @media (prefers-reduced-motion: reduce) { .gf-grp .gf-card.new, .gf-opp.asked, .gf-say, .gf-book.new { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        track = null; final = null;
        const wrap = h('div', { class: 'gf' });
        const opps = h('div', { class: 'gf-opps' });
        const pondBtn = h('button', { class: 'gf-pond', type: 'button', onclick: () => doMove({ draw: 1 }) });
        const say = h('div', { 'aria-live': 'polite' });
        const mid = h('div', { class: 'gf-mid' }, pondBtn, say);
        const table = h('div', { class: 'gf-table', 'aria-label': T('Table', 'Tafel') }, opps, mid);
        const booksEl = h('div', { class: 'gf-books' });
        const note = h('div', { class: 'gf-note' });
        const handEl = h('div', { class: 'gf-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const actions = h('div', { class: 'gf-actions' });
        wrap.append(table, note, handEl, actions, booksEl);
        el.appendChild(wrap);

        let lastInfo = null, prevS = null, viewer = null, coverFor = null, coverTimer = null;
        let selR = null, selQ = null, selKey = '', canActNow = false, shownHand = null, shownSeat = null;
        const name = (i) => lastInfo.players[i].name;
        const canAct = () => canActNow && api.myTurn();
        const you = (i, seat) => (i === seat ? T('you', 'jou') : name(i));

        function face(c) {
          const r = rank(c), su = suit(c), fig = 'BVH'.includes(r);
          return h('div', { class: 'gf-card' + (red(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: fig ? faceSvg(r, su) : suitSvg(su, 'big') }));
        }
        const back = () => h('div', { class: 'gf-card back', 'aria-hidden': 'true' });

        function doMove(m) {
          if (!canAct()) return false;
          const want = JSON.stringify(m);
          const ok = api.legal().find((x) => JSON.stringify(x) === want);
          if (!ok) return false;
          selR = null; selQ = null;
          const done = api.move(ok);
          if (done && m.ask != null) ctx.tutorialStep('ask');
          return done;
        }
        function targets(s) { const out = []; for (let q = 0; q < s.n; q++) if (q !== s.turn && s.hands[q].length) out.push(q); return out; }
        function tryAsk() {
          const s = api.state, tg = targets(s);
          const q = selQ != null ? selQ : tg.length === 1 ? tg[0] : null;
          if (selR == null || q == null) return false;
          return doMove({ ask: q, r: selR });
        }

        /** What just happened, as a speech bubble on the table. */
        function bubble(s, seat) {
          const L = s.log;
          if (!L) { say.className = ''; say.replaceChildren(); return; }
          const kids = [];
          let cls = 'gf-say';
          if (L.a === 'draw') {
            kids.push(h('b', null, name(L.p)), T(' has no cards to ask with and draws from the pond.', ' heeft geen kaarten om mee te vragen en pakt uit de vijver.'));
            if (L.p === seat) kids.push(h('div', { class: 'row' }, face(L.fish)));
          } else {
            if (L.p === seat) kids.push(T('You ask ' + name(L.to) + ' for ' + MANY[L.r] + '.', 'Je vraagt ' + name(L.to) + ' om ' + MANY[L.r] + '.'));
            else kids.push(h('b', null, name(L.p)), T(' asks ', ' vraagt ') + you(L.to, seat) + T(' for ', ' om ') + MANY[L.r] + '.');
            if (L.got) kids.push(h('span', { class: 'big' }, L.p === seat ? T('You get ' + many(L.got, L.r) + '!', 'Je krijgt ' + many(L.got, L.r) + '!') : T('Gets ', 'Krijgt ') + many(L.got, L.r) + '!'));
            else {
              cls += ' fish';
              kids.push(h('span', { class: 'big' }, T('Go fish!', 'Ga vissen!')));
              if (L.dry) kids.push(T('The pond is empty.', 'De vijver is leeg.'));
              else if (L.wish) kids.push(T('And fishes a ' + ONE[L.r] + ': another turn!', 'En vist een ' + ONE[L.r] + ': nog een beurt!'));
              if (L.fish && (L.p === seat || L.wish)) kids.push(h('div', { class: 'row' }, face(L.fish)));
            }
          }
          if (L.book && L.book.length) kids.push(h('span', { class: 'big' }, T('Book of ', 'Boek met ') + L.book.map((r) => MANY[r]).join(T(' and ', ' en ')) + '!'));
          const fresh = !prevS || prevS.log !== L;
          say.className = cls;
          say.replaceChildren(...kids);
          if (!fresh) say.style.animation = 'none'; else say.style.animation = '';
        }
        function describe(s, seat) {
          const L = s.log;
          if (!L) return '';
          if (L.a === 'draw') return L.p === seat ? T('You draw from the pond.', 'Je pakt uit de vijver.') : name(L.p) + T(' draws from the pond.', ' pakt uit de vijver.');
          if (L.p === seat) return T('You ask ' + name(L.to) + ' for ' + MANY[L.r] + ': ', 'Je vraagt ' + name(L.to) + ' om ' + MANY[L.r] + ': ') + (L.got ? T('you get ' + many(L.got, L.r) + '.', 'je krijgt ' + many(L.got, L.r) + '.') : T('Go fish! You fished ', 'ga vissen! Je viste ') + (L.fish ? cardShort(L.fish) : '–') + '.');
          let t = name(L.p) + T(' asks ' + you(L.to, seat) + ' for ' + MANY[L.r] + ': ', ' vraagt ' + you(L.to, seat) + ' om ' + MANY[L.r] + ': ');
          t += L.got ? T('gets ', 'krijgt ') + many(L.got, L.r) + '.' : T('Go fish!', 'ga vissen!');
          return t;
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'gf-hand';
          handEl.replaceChildren(h('div', { class: 'gf-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; shownHand = null; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren();
          booksEl.replaceChildren();
          shownSeat = null;
        }

        function drawTable(s, seat, info) {
          const askable = canActNow && api.legal().some((m) => m.ask != null);
          const order = [];
          for (let k = 1; k < s.n; k++) order.push(((seat == null || seat < 0 ? 0 : seat) + k) % s.n);
          if (seat == null || seat < 0) order.unshift(0);
          const L = s.log, asked = L && L.a === 'ask' && (!prevS || prevS.log !== L) ? L.to : -1;
          opps.replaceChildren(...order.map((q) => {
            const p = info.players[q], n = s.hands[q].length, can = askable && n > 0;
            const b = h(can ? 'button' : 'div', {
              class: 'gf-opp' + (can ? ' can' : '') + (can && selQ === q ? ' on' : '') + (s.turn === q && !info.result ? ' turn' : '') + (!n && !s.pond.length ? ' gone' : '') + (asked === q ? ' asked' : ''),
              'aria-label': p.name + ': ' + n + T(' cards, ', ' kaarten, ') + s.books[q].length + T(' books', ' boeken') + (can ? T('. Ask this player', '. Vraag deze speler') : ''),
            },
            h('div', { class: 'av' }, (App.profile.art && App.profile.art(p.avatar)) || p.avatar || p.name.charAt(0)),
            h('div', { class: 'nm' }, p.name),
            h('div', { class: 'ct' }, h('span', { title: T('Cards', 'Kaarten') }, n + ' ' + T('cards', 'krt')), h('span', { title: T('Books', 'Boeken') }, '▤ ' + s.books[q].length)));
            if (can) {
              b.type = 'button';
              b.setAttribute('aria-pressed', String(selQ === q));
              b.onclick = () => {
                selQ = q; ctx.sfx.tap();
                if (selR != null && tryAsk()) return;
                draw();
              };
            }
            return b;
          }));
          const canDraw = canActNow && api.legal().some((m) => m.draw);
          pondBtn.replaceChildren(...(s.pond.length ? [back(), back(), back()] : [h('div', { class: 'gf-card empty' })]), h('small', null, s.pond.length + T(' in the pond', ' in de vijver')));
          pondBtn.classList.toggle('can', canDraw);
          pondBtn.disabled = !canDraw;
          pondBtn.setAttribute('aria-label', T('Pond, ' + s.pond.length + ' cards', 'Vijver, ' + s.pond.length + ' kaarten'));
          bubble(s, seat);
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!s || !info) return;
          const over = !!info.result;
          let seat = seatOf(info);
          canActNow = false;
          if (seat == null) {
            if (info.players[s.turn].ai) seat = viewer;
            else if (!over && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1400);
              }
              if (!coverTimer || viewer == null) { drawTable(s, null, info); note.textContent = describe(s, -1); return cover(s, info); }
              seat = viewer;
            } else seat = viewer == null ? s.turn : viewer;
          }
          canActNow = !!info.myTurn && seat === s.turn && !over;
          drawTable(s, seat, info);
          if (seat == null || seat < 0) { handEl.replaceChildren(); actions.replaceChildren(); booksEl.replaceChildren(); note.textContent = describe(s, -1); return; }
          const key = s.t + ':' + seat;
          if (key !== selKey) { selKey = key; selR = null; selQ = null; }
          const hand = s.hands[seat];
          const ranks = RANKS.filter((r) => hand.some((c) => rank(c) === r));
          const fresh = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
          const asking = canActNow && api.legal().some((m) => m.ask != null);
          handEl.className = 'gf-hand' + (canActNow ? '' : ' wait');
          handEl.replaceChildren(...ranks.map((r) => {
            const cards = hand.filter((c) => rank(c) === r).sort(byRank);
            const kids = cards.map((c) => { const e = face(c); if (fresh.has(c)) e.classList.add('new'); return e; });
            if (cards.length > 1) kids.push(h('span', { class: 'n', 'aria-hidden': 'true' }, '×' + cards.length));
            if (!asking) return h('div', { class: 'gf-grp', 'aria-label': many(cards.length, r) }, kids);
            return h('button', {
              class: 'gf-grp', type: 'button', 'aria-pressed': String(selR === r), 'aria-label': T('Ask for ' + MANY[r] + ' (you hold ' + cards.length + ')', 'Vraag om ' + MANY[r] + ' (je hebt er ' + cards.length + ')'),
              onclick: () => {
                if (selR === r && tryAsk()) return;
                selR = r; ctx.sfx.tap(); ctx.tutorialStep('rank');
                draw();
                const again = handEl.querySelector('[data-r="' + r + '"]');
                if (again) again.focus();
              },
              'data-r': r,
            }, kids);
          }));
          shownHand = hand.slice(); shownSeat = seat;
          // books
          const mine = s.books[seat];
          const newB = prevS && prevS !== s && s.log && s.log.p === seat ? new Set(s.log.book || []) : new Set();
          booksEl.replaceChildren(h('span', null, mine.length ? T('Your books: ', 'Jouw boeken: ') : T('No books yet', 'Nog geen boeken')), ...mine.map((r) => h('span', { class: 'gf-book' + (newB.has(r) ? ' new' : ''), 'aria-label': T('Book of ', 'Boek met ') + MANY[r] }, showRank(r))));
          // buttons
          const btns = [];
          const tg = canActNow ? targets(s) : [];
          if (canActNow && api.legal().some((m) => m.draw)) btns.push(h('button', { class: 'btn primary', type: 'button', onclick: () => doMove({ draw: 1 }) }, T('Draw from the pond', 'Pak uit de vijver')));
          else if (asking) {
            const q = selQ != null ? selQ : tg.length === 1 ? tg[0] : null;
            if (selR != null && q != null) btns.push(h('button', { class: 'btn primary gf-ask', type: 'button', onclick: () => tryAsk() }, T('Ask ' + name(q) + ' for ' + MANY[selR], 'Vraag ' + name(q) + ' om ' + MANY[selR])));
            else btns.push(h('button', { class: 'btn primary gf-ask', type: 'button', disabled: true }, selR == null ? T('Choose a rank in your hand', 'Kies een waarde in je hand') : T('Now tap who to ask', 'Tik nu aan wie je het vraagt')));
          }
          actions.replaceChildren(...btns);
          // explanation
          const what = describe(s, seat);
          if (over) {
            const counts = s.books.map((b) => b.length), top = Math.max(...counts);
            const ws = counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0);
            note.replaceChildren(h('b', null, ws.length === 1 ? name(ws[0]) + T(' wins with ' + top + ' books!', ' wint met ' + top + ' boeken!') : T('A tie at ' + top + ' books.', 'Gelijkspel met ' + top + ' boeken.')));
          } else if (canActNow) {
            const todo = api.legal().some((m) => m.draw) ? T('Your hand is empty: draw from the pond.', 'Je hand is leeg: pak uit de vijver.') : T('Your turn: ask someone for a rank you hold.', 'Jouw beurt: vraag iemand om een waarde die je hebt.');
            note.replaceChildren(h('b', null, todo));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, name(s.turn)), T(' is asking…', ' is aan de beurt…'));
        }

        ctx.keys((e) => {
          if (!canAct()) return;
          if (e.key.toLowerCase() === 'f' && api.legal().some((m) => m.draw)) { e.preventDefault(); doMove({ draw: 1 }); }
        });
        ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            // the engine draws again when the computer starts thinking: nothing changed, keep the animations running
            if (s === prevS && lastInfo && info.myTurn === lastInfo.myTurn && info.over === lastInfo.over) { lastInfo = info; return; }
            lastInfo = info;
            follow(prevS, s, info);
            if (info.over) final = { s, info };
            // sounds seen from the player on this device
            const me = seatOf(info);
            if (prevS && prevS !== s && s.log && me != null && me >= 0) {
              const L = s.log;
              if (L.book && L.book.length) { if (L.p === me) ctx.sfx.good(); }
              else if (L.a === 'ask' && L.to === me && L.got) ctx.sfx.bad();
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* A custom finish (data for levels and achievements) and playing against 2 to 4 computers. The engine knows one
     opponent against the computer; with more computers the round starts as 'together' with computer players, and the
     result is viewed from the player's side again here (as in js/games/cheat.js). */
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
      if (c.__crowd != null) {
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
    if (ctx.session && ctx.session.tutorial) return crowd(root, c, ctx, 2, 0);
    if (ctx.mode === 'level') {
      const cpus = +ctx.option('cpus', 1);
      if (cpus > 1) return crowd(root, c, ctx, Math.min(4, cpus), +ctx.option('ai', '1'));
    }
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // an extra choice on the start screen: against 2 to 4 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const saved = +ctx.setting('cpus', 2);
        const n = [2, 3, 4].includes(saved) ? saved : 2;
        const pick = ctx.seg([[2, '2'], [3, '3'], [4, '4']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode gf-crowd', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers at the table', 'Computers aan tafel'), pick]]), btn);
      }
    }
    return out;
  };
})(window.App);
