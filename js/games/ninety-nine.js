/* Ninety-Nine (Negenennegentig): the counting card game for 2 to 6 players. Everyone holds three cards and three
   tokens. In turn you play a card, add its value to the running total on the table and draw a new card. The total may
   never go over 99: if every card you hold would push it over, you lose a token and a new deal starts at 0. Without
   tokens you are out; the last player left wins.

   The rule set (one common standard): ace 1 or 11 (you choose), 2, 3, 5, 6, 7 and 8 their number, 4 reverses the
   direction of play (adds 0), 9 holds (adds 0), 10 takes 10 off (never below 0), jack and queen add 10, and the king
   makes the total exactly 99.

   Cards are strings: rank + suit ('7h', '10k', 'Vs'). Suits (Dutch initials, as in the other card games): h hearts,
   r diamonds, s spades, k clubs. Ranks: A, 2-10, B (jack), V (queen), H (king).
   Moves: { c: '7h' }, { c: 'Ah', v: 1 | 11 }, { bust: 1 } (nothing fits: lose a token).
   Shuffling (a new deal, an empty stock) goes through state.seed, so apply stays pure. */
(function (App) {
  'use strict';
  const T = App.T;
  const SUITS = ['k', 'r', 's', 'h'];
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H'];
  const RANK_NAME = { A: T('ace', 'aas'), B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);
  const LIMIT = 99;

  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const showRank = (r) => RANK_SHOW[r] || r;
  const cardName = (c) => T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c)));
  const cardShort = (c) => SUIT_SYM[suit(c)] + showRank(rank(c));
  const byRank = (a, b) => RANKS.indexOf(rank(a)) - RANKS.indexOf(rank(b)) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b));
  /** The total after playing card c (ace: as v) on total t. */
  function after(t, c, v) {
    const r = rank(c);
    if (r === 'H') return LIMIT;
    if (r === '4' || r === '9') return t;
    if (r === '10') return Math.max(0, t - 10);
    if (r === 'B' || r === 'V') return t + 10;
    if (r === 'A') return t + (v === 11 ? 11 : 1);
    return t + +r;
  }
  /** Cards that always fit, whatever the total: king, 10, 9 and 4. */
  const SAFE = new Set(['H', '10', '9', '4']);

  /* ---------- tune ---------- */
  const TUNE = [
    { key: 'tokens', name: T('Tokens', 'Fiches'), desc: T('How many times you may go bust before you are out.', 'Hoe vaak je kunt vastlopen voordat je eruit ligt.'), min: 1, max: 5, step: 1, def: 3, restart: true },
    { key: 'hand', name: T('Cards in hand', 'Kaarten in de hand'), min: 2, max: 5, step: 1, def: 3, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays carelessly.', 'Hoe vaak de computer slordig speelt.'), min: 0, max: 3, step: 0.25, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);

  /* ---------- deterministic generator in the state (mulberry32) ---------- */
  function srng(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, get seed() { return s; } };
  }
  function shuffle(s, a) {
    const r = srng(s.seed);
    for (let j = a.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [a[j], a[x]] = [a[x], a[j]]; }
    s.seed = r.seed;
    return a;
  }

  /* ---------- rules ---------- */
  const alive = (s) => s.tokens.map((t, i) => (t > 0 ? i : -1)).filter((i) => i >= 0);
  function nextSeat(s, from) {
    for (let k = 1; k <= s.n; k++) { const q = (from + k * s.dir + s.n * k) % s.n; if (s.tokens[q] > 0) return q; }
    return from;
  }
  function deal(s, first) {
    const deck = shuffle(s, DECK.slice());
    const per = tn(s, 'hand');
    s.hands = s.tokens.map(() => []);
    for (let k = 0; k < per; k++) for (const p of alive(s)) s.hands[p].push(deck.pop());
    s.hands.forEach((x) => x.sort(byRank));
    s.stock = deck; s.pile = []; s.total = 0; s.dir = 1;
    s.turn = s.tokens[first] > 0 ? first : nextSeat(s, first);
    s.deal++;
  }
  function legal(s) {
    const hand = s.hands[s.turn], out = [];
    for (const c of hand) {
      if (rank(c) === 'A') { for (const v of [1, 11]) if (after(s.total, c, v) <= LIMIT) out.push({ c, v }); }
      else if (after(s.total, c) <= LIMIT) out.push({ c });
    }
    return out;
  }
  const clone = (s) => JSON.parse(JSON.stringify(s));

  const rules = {
    setup(rng, o, n) {
      n = Math.max(2, Math.min(6, n || 2));
      const tune = tuneOf(o);
      const s = { n, tn: tune, tokens: Array(n).fill(tune.tokens), seed: (rng.int(2147483646) + 1) >>> 0, deal: 0, t: 0, log: null, outAt: Array(n).fill(0), busts: Array(n).fill(0), turn: 0 };
      deal(s, 0);
      return s;
    },
    moves(s) {
      if (rules.result(s)) return [];
      const l = legal(s);
      return l.length ? l : [{ bust: 1 }];
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      s.t++;
      if (m.bust) {
        s.tokens[p]--;
        s.busts[p]++;
        s.log = { p, a: 'bust', at: s.total, hand: s.hands[p].slice(), out: s.tokens[p] === 0 };
        if (s.tokens[p] === 0) s.outAt[p] = s.t;
        if (alive(s).length > 1) deal(s, p);
        return s;
      }
      const c = m.c, from = s.total;
      s.hands[p] = s.hands[p].filter((x) => x !== c);
      s.pile.push(c);
      s.total = after(s.total, c, m.v);
      const r = rank(c);
      if (r === '4') s.dir = -s.dir;
      s.log = { p, a: 'play', c, v: m.v, from, to: s.total, rev: r === '4' };
      // draw a new card; an empty stock is made from the played cards (the last one stays on the table)
      if (!s.stock.length && s.pile.length > 1) { const keep = s.pile.pop(); s.stock = shuffle(s, s.pile); s.pile = [keep]; }
      if (s.stock.length) { s.hands[p].push(s.stock.pop()); s.hands[p].sort(byRank); }
      s.turn = nextSeat(s, p);
      return s;
    },
    result(s) {
      const a = alive(s);
      if (a.length === 1) return { winner: a[0] };
      if (s.t > 6000) {
        const top = Math.max(...s.tokens), who = s.tokens.map((t, i) => (t === top ? i : -1)).filter((i) => i >= 0);
        return { winner: who.length === 1 ? who[0] : -1 };
      }
      return null;
    },
    score: (s, i) => s.tokens[i],
    /** Against the computer: 30 per token you kept, 15 per token the others lost, 50 for winning. */
    points(s, seat) {
      const r = rules.result(s);
      const taken = s.busts.reduce((a, b, i) => (i === seat ? a : a + b), 0);
      return s.tokens[seat] * 30 + taken * 15 + (r && r.winner === seat ? 50 : 0);
    },
    ai(s, level, rng) {
      if (level == null) level = cpuLevel;
      return aiMove(s, level, rng);
    },
    /* for tests */
    _nn: { after, legal },
  };

  /* ---------- the computer players ---------- */
  let cpuLevel = 1; // the computers' level when the engine passes none (a table with more computers)
  function aiMove(s, level, rng) {
    const ms = rules.moves(s);
    if (!ms.length) return null;
    if (ms[0].bust) return ms[0];
    const err = tn(s, 'err');
    if (rng.chance(Math.min(0.95, [0.5, 0.08, 0.02][level] * err))) return rng.pick(ms);
    const hand = s.hands[s.turn];
    const nxt = nextSeat(s, s.turn);
    let best = null, bv = -Infinity;
    for (const m of ms) {
      const r = rank(m.c), t = after(s.total, m.c, m.v);
      const rest = hand.filter((x) => x !== m.c);
      const plain = ms.some((x) => !SAFE.has(rank(x.c)));
      let v = 0;
      // keep the cards that always fit for when you need them
      if (SAFE.has(r) && plain) v -= r === 'H' ? 14 : r === '10' ? 11 : 8;
      // push the total up: the higher it is, the harder for the next players
      v += t * 0.1;
      // but do not leave yourself without a way out
      const outs = rest.filter((x) => SAFE.has(rank(x))).length;
      if (!outs) v -= (t / LIMIT) * (level >= 2 ? 9 : 6);
      // room left: small numbers that still fit next time are worth keeping
      if (level >= 2) {
        const room = LIMIT - t;
        const fits = rest.filter((x) => after(t, x) <= LIMIT).length;
        v += fits * 1.2;
        // squeeze: a total of 90 or more with the next player low on tokens
        if (room <= 9 && s.tokens[nxt] <= 1) v += 3;
        // a reverse sends the pressure back the other way: good when the player after you is the leader
        if (r === '4' && s.n > 2) { const back = nextSeat(Object.assign({}, s, { dir: -s.dir }), s.turn); v += (s.tokens[back] - s.tokens[nxt]) * 1.5; }
        // an ace: as 11 only when it does not leave you stuck
        if (r === 'A' && m.v === 11 && room < 12 && !outs) v -= 4;
      }
      v += rng.next() * [4, 2, 0.4][level];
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
  /** What a card does, in a word: shown as a tag on the card. */
  const effect = (c) => ({ 4: '↺', 9: '±0', 10: '−10', H: '=99', A: '1/11' }[rank(c)] || '+' + (rank(c) === 'B' || rank(c) === 'V' ? 10 : rank(c)));

  /* ---------- against more computers, levels ---------- */
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾'], ['Chip', '💾'], ['Bolt', '🔩']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#E0679A'];
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const LV = [];
  const addLv = (k, cpus, ai, need) => { for (let i = 0; i < k; i++) LV.push([cpus, ai, need || 'win']); };
  addLv(4, 1, '0'); addLv(4, 2, '0'); addLv(3, 1, '1'); addLv(3, 2, '1'); addLv(3, 3, '1', 'top2');
  addLv(3, 1, '2'); addLv(3, 2, '2'); addLv(3, 3, '2', 'top2'); addLv(2, 4, '2', 'top2'); addLv(2, 5, '2', 'top2');
  const levels = {
    count: LV.length,
    worlds: [[T('Counting up', 'Optellen'), 1], [T('Close to 99', 'Dicht bij 99'), 12], [T('Full house', 'Volle tafel'), 21]],
    get(n) {
      const [cpus, ai, need] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = cpus === 1 ? T('the ' + AI_TXT[ai] + ' computer', 'de ' + AI_TXT[ai] + ' computer') : T(cpus + ' ' + AI_TXT[ai] + ' computers', cpus + ' ' + AI_TXT[ai] + ' computers');
      const c = {
        options: { cpus, ai },
        goal: (need === 'top2' ? T('Be one of the last two against ', 'Hoor bij de laatste twee tegen ') : T('Outlast ', 'Hou het langer vol dan ')) + who,
        stars: (r) => (!r.win ? (r.data && r.data.rank <= 2 ? 1 : 0) : r.data && r.data.tokens >= 3 ? 3 : 2),
        starsText: T('Three stars: win with three tokens or more left.', 'Drie sterren: win met nog drie fiches of meer.'),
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
    if (!track) track = { kings: 0, squeeze: 0 };
    const L = s.log;
    if (!prev || prev === s || !L || L === prev.log) return;
    if (L.a === 'play' && L.p === me && rank(L.c) === 'H' && L.from >= 90) track.kings++;
    if (L.a === 'bust' && L.p !== me && prev.log && prev.log.a === 'play' && prev.log.p === me) track.squeeze++;
  }
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, me = seatOf(info), r = info.result || rules.result(s) || {};
    const vsAI = info.players.some((p) => p.ai);
    if (me == null || me < 0) return { vsAI, players: s.n };
    // rank: the winner first, then by how long you lasted
    const later = s.outAt.filter((t, i) => i !== me && (t === 0 || (s.outAt[me] > 0 && t > s.outAt[me]))).length;
    const t = track || { kings: 0, squeeze: 0 };
    const d = { vsAI, players: s.n, won: r.winner === me, tokens: s.tokens[me], rank: r.winner === me ? 1 : 1 + later, busts: s.busts[me], kings: t.kings, squeeze: t.squeeze };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  const game = App.registerBoardGame({
    undo: false,
    replay: false,
    id: 'ninety-nine',
    name: T('Ninety-Nine', 'Negenennegentig'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Add your card to the total on the table, but never go over 99: whoever gets stuck loses a token.', 'Tel je kaart op bij het totaal op tafel, maar ga nooit over de 99: wie vastloopt, verliest een fiche.'),
    tags: 'ninety-nine 99 negenennegentig kaarten cards optellen counting tokens fiches',
    icon: '<rect x="3.5" y="5" width="10" height="14" rx="1.8" transform="rotate(-10 8.5 12)"/><rect x="10" y="4.5" width="10.5" height="14" rx="1.8"/><path d="M13 10.2a1.4 1.4 0 1 0 0 .1v2.2M16.6 10.2a1.4 1.4 0 1 0 0 .1v2.2"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-12 18 38)"><rect x="8" y="12" width="17" height="25" rx="2.6" fill="#B83A33" stroke="#231F2A" stroke-width="2"/><rect x="10.8" y="14.8" width="11.4" height="19.4" rx="1.2" fill="none" stroke="#FBF6EA" stroke-width="1.3"/></g>' +
      '<rect x="17" y="10.5" width="22" height="28" rx="2.8" fill="#D9CDB4" stroke="#231F2A" stroke-width="2"/><rect x="17" y="8" width="22" height="28" rx="2.8" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M24.6 22.8a3.2 3.2 0 1 1 3.2-3.2v3.4c0 2.6-1.4 4.2-3.6 4.6M33.2 22.8a3.2 3.2 0 1 1 3.2-3.2v3.4c0 2.6-1.4 4.2-3.6 4.6" fill="none" stroke="#D6453D" stroke-width="2.4" stroke-linecap="round" transform="translate(-1.6 0)"/>' +
      '<path d="M20 11.5h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="13" cy="37.5" r="4.6" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><circle cx="13" cy="37.5" r="2" fill="none" stroke="#231F2A" stroke-width="1.3"/>',
    help: T(
      '<p>Everyone gets three cards and three <b>tokens</b>. On your turn play one card, add its value to the <b>total</b> on the table and draw a new card. The total may <b>never go over 99</b>.</p>'
      + '<h3>What the cards do</h3><ul><li><b>Ace</b>: 1 or 11, you choose.</li><li><b>2, 3, 5, 6, 7, 8</b>: their number.</li><li><b>4</b>: reverses the direction of play (adds 0).</li><li><b>9</b>: hold, adds 0.</li><li><b>10</b>: takes 10 off (never below 0).</li><li><b>Jack, queen</b>: add 10.</li><li><b>King</b>: the total becomes exactly 99.</li></ul>'
      + '<p>Every card shows what it does and what the total would become. A king, 10, 9 or 4 always fits, so keep them for when you need them.</p>'
      + '<h3>Stuck</h3><p>If every card in your hand would take the total over 99, you are stuck: you lose a token and a new deal starts at 0, with you first. Without tokens you are out. The last player left wins.</p>'
      + '<p>Together on one device, hand the device over when it says so, so nobody sees the others\' cards.</p>',
      '<p>Iedereen krijgt drie kaarten en drie <b>fiches</b>. Speel in je beurt één kaart, tel de waarde op bij het <b>totaal</b> op tafel en pak een nieuwe kaart. Het totaal mag <b>nooit boven de 99</b> komen.</p>'
      + '<h3>Wat de kaarten doen</h3><ul><li><b>Aas</b>: 1 of 11, jij kiest.</li><li><b>2, 3, 5, 6, 7, 8</b>: hun getal.</li><li><b>4</b>: de speelrichting draait om (telt 0).</li><li><b>9</b>: pas, telt 0.</li><li><b>10</b>: haalt er 10 af (nooit onder 0).</li><li><b>Boer, vrouw</b>: tellen 10.</li><li><b>Heer</b>: het totaal wordt precies 99.</li></ul>'
      + '<p>Elke kaart laat zien wat hij doet en wat het totaal zou worden. Een heer, 10, 9 of 4 past altijd, dus bewaar die voor als je ze nodig hebt.</p>'
      + '<h3>Vast</h3><p>Brengt elke kaart in je hand het totaal boven de 99, dan zit je vast: je verliest een fiche en er wordt opnieuw gedeeld vanaf 0, met jou als eerste. Zonder fiches lig je eruit. Wie als laatste overblijft, wint.</p>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat niemand de kaarten van een ander ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card that lights up', 'Tik op een kaart die oplicht'), do: T('Play the card', 'Kaart spelen') },
      { keys: ['1', '2'], pad: ['X', 'Y'], touch: T('Tap +1 or +11', 'Tik op +1 of +11'), do: T('Count an ace as 1 or 11', 'Een aas als 1 of 11 tellen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Lose a token', 'Tik op Fiche inleveren'), do: T('Give up a token when you are stuck', 'Een fiche inleveren als je vastzit') },
    ],
    players: { min: 2, max: 6 },
    levels,
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    tutorial: {
      seed: 2026,
      steps: [
        { target: '.nn-total', text: T('This is the total. Each card you play adds to it, and it may never go over 99.', 'Dit is het totaal. Elke kaart die je speelt telt erbij op, en het mag nooit boven de 99 komen.') },
        { target: '.nn-hand', waitFor: 'play', text: T('Each card shows the total it would make. Tap one that lights up to play it.', 'Elke kaart toont welk totaal hij zou maken. Tik er een aan die oplicht om hem te spelen.') },
        { target: '.nn-seats', text: T('Whoever gets stuck loses a token. Keep a king, 10, 9 or 4 as a way out. Last one standing wins!', 'Wie vastloopt, verliest een fiche. Houd een heer, 10, 9 of 4 achter de hand. Wie overblijft, wint!') },
      ],
    },
    achievements: [
      { id: 'flawless', name: T('Never stuck', 'Nooit vast'), desc: T('Win without losing a single token.', 'Win zonder één fiche te verliezen.'), icon: 'starFill', test: (e) => !!(e.data && e.data.won && e.data.busts === 0) },
      { id: 'squeeze', name: T('The squeeze', 'In het nauw'), desc: T('Play a card after which the next player is stuck, three times in one game.', 'Speel drie keer in één potje een kaart waarna de volgende vastzit.'), icon: 'bolt', test: (e) => !!(e.data && e.data.squeeze >= 3) },
      { id: 'king', name: T('King of 99', 'Koning van 99'), desc: T('Save yourself with a king when the total is already 90 or more.', 'Red jezelf met een heer als het totaal al 90 of meer is.'), icon: 'crown', test: (e) => !!(e.data && e.data.kings > 0) },
      { id: 'table', name: T('Last one standing', 'Als laatste over'), desc: T('Outlast five computers at once.', 'Hou het langer vol dan vijf computers tegelijk.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players >= 6) },
    ],
    rules,
    css: `
    .nn { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .tb-players:has(+ .board-stage .nn) { display: none; }
    .nn-seats { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; width: 100%; max-width: 560px; }
    .nn-seat { display: flex; align-items: center; gap: 7px; padding: 5px 10px 5px 5px; border-radius: 99px; border: 1px solid var(--line); background: var(--surface); min-width: 0; max-width: 100%; font-size: 13px; transition: box-shadow .2s, opacity .2s; }
    .nn-seat .av { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-size: 16px; background: color-mix(in srgb, var(--pc) 20%, var(--surface-2)); box-shadow: 0 0 0 2px var(--pc); flex: none; }
    .nn-seat .av svg, .nn-seat .av img { width: 22px; height: 22px; }
    .nn-seat .nm { font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 84px; }
    .nn-seat .tk { display: inline-flex; gap: 2px; }
    .nn-seat .tk i { width: 11px; height: 11px; border-radius: 50%; background: var(--p-yellow); border: 2px solid var(--ill-ink); }
    .nn-seat .tk i.lost { background: transparent; border-style: dashed; border-color: var(--line-2); }
    .nn-seat .tk b { font-size: 12px; font-variant-numeric: tabular-nums; margin-left: 3px; }
    .nn-seat.turn { box-shadow: 0 0 0 2px var(--ink); }
    .nn-seat.out { opacity: .45; }
    .nn-seat.hit { animation: nn-shake .5s var(--ease); }
    .nn-table { width: 100%; max-width: 560px; display: flex; align-items: center; justify-content: center; gap: 18px; padding: 16px 12px 20px; border-radius: 22px; position: relative; min-height: 150px;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .nn-pile { position: relative; width: 60px; height: 86px; flex: none; }
    .nn-pile > .nn-card { position: absolute; inset: 0; }
    .nn-pile small { position: absolute; left: 50%; bottom: -21px; transform: translateX(-50%); white-space: nowrap; font-size: 11.5px; font-weight: 650; color: var(--p-paper); background: rgba(0,0,0,.25); padding: 1px 8px; border-radius: 99px; font-variant-numeric: tabular-nums; }
    .nn-played > .nn-card.in { animation: nn-in .35s var(--ease); }
    .nn-total { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 104px; }
    .nn-total .num { width: 96px; height: 96px; border-radius: 50%; display: grid; place-items: center; background: var(--p-paper); border: 3px solid var(--ill-ink); box-shadow: 0 4px 0 rgba(0,0,0,.28), inset 0 0 0 6px var(--p-cream);
      font-size: 40px; font-weight: 850; color: var(--ill-ink); font-variant-numeric: tabular-nums; letter-spacing: -.04em; position: relative; }
    .nn-total .num.hot { background: var(--p-yellow); }
    .nn-total .num.max { background: var(--p-red); color: var(--p-paper); }
    .nn-total .num.bump { animation: pop .3s var(--ease); }
    .nn-total svg.ring { position: absolute; inset: -3px; width: calc(100% + 6px); height: calc(100% + 6px); transform: rotate(-90deg); pointer-events: none; }
    .nn-total small { font-size: 11.5px; font-weight: 700; color: var(--p-paper); background: rgba(0,0,0,.25); padding: 1px 8px; border-radius: 99px; white-space: nowrap; }
    .nn-dir { font-size: 12px; font-weight: 700; color: var(--p-paper); display: flex; align-items: center; gap: 4px; }
    .nn-card { width: 60px; height: 86px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .nn-card.red { color: var(--p-red); }
    .nn-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .nn-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .nn-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding: 8px 0 0 8px; }
    .nn-card .pip .big { width: 42%; height: auto; }
    .nn-card .pip .fig { width: 58%; height: auto; }
    .nn-card .fx { position: absolute; right: 3px; bottom: 3px; font-size: 11px; font-weight: 800; line-height: 1; padding: 2px 4px; border-radius: 5px; background: var(--ill-ink); color: var(--p-paper); font-variant-numeric: tabular-nums; }
    .nn-card.back { background-color: #B83A33; background-image: radial-gradient(circle at 50% 50%, var(--p-yellow) 0 5px, var(--ill-ink) 5.5px 7px, transparent 7.5px), repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
      box-shadow: inset 0 0 0 3px var(--p-paper), inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .nn-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-shadow: none; }
    .nn-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 10px; font-size: 12px; color: var(--muted); max-width: 520px; }
    .nn-legend b { color: var(--ink); }
    .nn-hand { display: flex; justify-content: center; gap: 10px; width: 100%; padding: 22px 4px 4px; min-height: 140px; flex-wrap: wrap; }
    .nn-slot { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .nn-hand .nn-card { width: 74px; height: 106px; transition: transform .15s var(--ease), box-shadow .15s, filter .15s; }
    .nn-hand .nn-card .tl { font-size: 18px; } .nn-hand .nn-card .su { width: 13px; height: 13px; }
    .nn-hand .nn-card .fx { font-size: 12.5px; }
    .nn-hand button.nn-card.ok { cursor: pointer; transform: translateY(-10px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    @media (hover: hover) { .nn-hand button.nn-card.ok:hover { transform: translateY(-16px) rotate(-1.5deg); } }
    .nn-hand button.nn-card[aria-pressed="true"] { transform: translateY(-16px); }
    .nn-hand .nn-card:disabled { filter: grayscale(.5) brightness(.9); opacity: 1; }
    .nn-hand .nn-card.new { animation: nn-deal .4s var(--ease) both; }
    .nn-to { font-size: 12.5px; font-weight: 750; font-variant-numeric: tabular-nums; padding: 1px 8px; border-radius: 99px; border: 1.5px solid var(--line-2); color: var(--muted); white-space: nowrap; }
    .nn-to.ok { border-color: var(--ink); color: var(--ink); }
    .nn-to.bad { text-decoration: line-through; }
    .nn-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; min-height: 40px; }
    .nn-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .nn-note b { color: var(--ink); }
    .nn-bust { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 3; padding: 8px 14px; border-radius: 14px; background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(0,0,0,.3); font-weight: 800; font-size: 14px; text-align: center; animation: pop .3s var(--ease); max-width: 90%; }
    .nn-bust .row { display: flex; gap: 3px; justify-content: center; margin-top: 5px; }
    .nn-bust .row .nn-card { width: 30px; height: 44px; border-radius: 5px; } .nn-bust .row .nn-card .tl { font-size: 11px; top: 2px; left: 3px; } .nn-bust .row .nn-card .su { width: 8px; height: 8px; } .nn-bust .row .nn-card .pip, .nn-bust .row .nn-card .fx { display: none; }
    .nn-cover { width: 100%; max-width: 420px; padding: 20px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .nn-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .nn-cover h3 { margin: 4px 0 0; font-size: 18px; } .nn-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes nn-in { from { transform: translateY(40px) scale(.9); opacity: 0; } }
    @keyframes nn-deal { from { transform: translateY(-24px) scale(.9); opacity: 0; } }
    @keyframes nn-shake { 0%, 100% { transform: none; } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
    @media (max-width: 420px) {
      .nn-table { gap: 12px; padding: 14px 8px 20px; }
      .nn-total .num { width: 84px; height: 84px; font-size: 34px; }
      .nn-total { min-width: 88px; }
      .nn-card, .nn-pile { width: 52px; height: 76px; }
      .nn-hand { gap: 8px; }
      .nn-hand .nn-card { width: 66px; height: 96px; }
    }
    @media (prefers-reduced-motion: reduce) { .nn-hand .nn-card.new, .nn-played > .nn-card.in, .nn-total .num.bump, .nn-seat.hit, .nn-bust { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        track = null; final = null;
        const wrap = h('div', { class: 'nn' });
        const seats = h('div', { class: 'nn-seats' });
        const stockEl = h('div', { class: 'nn-pile', 'aria-hidden': 'true' });
        const playedEl = h('div', { class: 'nn-pile nn-played' });
        const totalEl = h('div', { class: 'nn-total', role: 'status' });
        const table = h('div', { class: 'nn-table', 'aria-label': T('Table', 'Tafel') }, stockEl, totalEl, playedEl);
        const note = h('div', { class: 'nn-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'nn-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const actions = h('div', { class: 'nn-actions' });
        const legend = h('div', { class: 'nn-legend' },
          h('span', null, h('b', null, 'A'), ' 1/11'), h('span', null, h('b', null, '4'), T(' reverse', ' keren')), h('span', null, h('b', null, '9'), ' ±0'),
          h('span', null, h('b', null, '10'), ' −10'), h('span', null, h('b', null, showRank('B') + ' ' + showRank('V')), ' +10'), h('span', null, h('b', null, showRank('H')), ' = 99'));
        wrap.append(seats, table, note, handEl, actions, legend);
        el.appendChild(wrap);

        let lastInfo = null, prevS = null, viewer = null, coverFor = null, coverTimer = null, canActNow = false, aceFor = null, shownHand = null, shownSeat = null;
        const name = (i) => lastInfo.players[i].name;
        const canAct = () => canActNow && api.myTurn();

        function face(c, tag) {
          const r = rank(c), su = suit(c), fig = 'BVH'.includes(r);
          return h(tag || 'div', { class: 'nn-card' + (red(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: fig ? faceSvg(r, su) : suitSvg(su, 'big') }),
            h('span', { class: 'fx', 'aria-hidden': 'true' }, effect(c)));
        }
        const back = () => h('div', { class: 'nn-card back', 'aria-hidden': 'true' });

        function doMove(m) {
          if (!canAct()) return false;
          const want = JSON.stringify(m);
          const ok = api.legal().find((x) => JSON.stringify(x) === want);
          if (!ok) return false;
          aceFor = null;
          const done = api.move(ok);
          if (done && m.c) ctx.tutorialStep('play');
          return done;
        }

        function describe(s, seat) {
          const L = s.log;
          if (!L) return '';
          if (L.p === seat) {
            if (L.a === 'bust') return T('You are stuck at ' + L.at + ' and lose a token', 'Je zit vast op ' + L.at + ' en verliest een fiche') + (L.out ? T(': you are out.', ': je ligt eruit.') : T('. New deal.', '. Opnieuw delen.'));
            const as = rank(L.c) === 'A' ? T(' as ' + L.v, ' als ' + L.v) : '';
            return T('You play ' + cardShort(L.c) + as + ': ' + L.to + '.', 'Je speelt ' + cardShort(L.c) + as + ': ' + L.to + '.');
          }
          if (L.a === 'bust') return name(L.p) + T(' is stuck at ' + L.at + ' and loses a token', ' zit vast op ' + L.at + ' en verliest een fiche') + (L.out ? T(': out!', ': eruit!') : T('. New deal.', '. Opnieuw delen.'));
          let t = name(L.p) + T(' plays ', ' speelt ') + cardShort(L.c);
          if (rank(L.c) === 'A') t += T(' as ' + L.v, ' als ' + L.v);
          t += ': ' + L.to;
          if (L.rev && s.n > 2) t += T(', and the direction reverses', ', en de richting draait om');
          return t + '.';
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.replaceChildren(h('div', { class: 'nn-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; shownHand = null; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren();
          shownSeat = null;
        }

        function drawSeats(s, info) {
          const L = s.log, hit = L && L.a === 'bust' && prevS && prevS.log !== L ? L.p : -1;
          seats.replaceChildren(...info.players.map((p, i) => {
            const tk = s.tokens[i], max = tn(s, 'tokens');
            const dots = max <= 5 ? Array.from({ length: max }, (_, k) => h('i', { class: k < tk ? '' : 'lost' })) : [];
            return h('div', { class: 'nn-seat' + (s.turn === i && !info.result ? ' turn' : '') + (tk <= 0 ? ' out' : '') + (hit === i ? ' hit' : ''), style: { '--pc': p.color }, 'aria-label': p.name + ': ' + tk + T(' tokens', ' fiches') + (s.turn === i ? T(', to play', ', aan de beurt') : '') },
              h('span', { class: 'av' }, (App.profile.art && App.profile.art(p.avatar)) || p.avatar || p.name.charAt(0)),
              h('span', { class: 'nm' }, p.name),
              h('span', { class: 'tk', 'aria-hidden': 'true' }, dots, h('b', null, String(tk))));
          }));
        }
        function drawTable(s) {
          const L = s.log;
          stockEl.replaceChildren(...(s.stock.length ? [back()] : [h('div', { class: 'nn-card empty' })]), h('small', null, s.stock.length + T(' left', ' over')));
          const top = s.pile[s.pile.length - 1];
          const fresh = prevS && prevS !== s && L && L.a === 'play' && L.c === top;
          const pc = [];
          if (top) { const e = face(top); if (fresh) e.classList.add('in'); pc.push(e); } else pc.push(h('div', { class: 'nn-card empty' }));
          playedEl.replaceChildren(...pc);
          playedEl.setAttribute('aria-label', top ? T('Last card: ', 'Laatste kaart: ') + cardName(top) : T('No cards played yet', 'Nog geen kaarten gespeeld'));
          const bump = prevS && prevS !== s && prevS.total !== s.total;
          const frac = Math.min(1, s.total / LIMIT), R = 47, C = 2 * Math.PI * R;
          const ring = '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="' + R + '" fill="none" stroke="' + INK + '" stroke-width="5" stroke-dasharray="' + (C * frac).toFixed(1) + ' ' + C.toFixed(1) + '" stroke-linecap="round" opacity=".55"/></svg>';
          const num = h('div', { class: 'num' + (s.total >= LIMIT ? ' max' : s.total >= 90 ? ' hot' : '') + (bump ? ' bump' : ''), html: ring + '<span>' + s.total + '</span>' });
          const dirTxt = s.n > 2 && alive(s).length > 2 ? h('span', { class: 'nn-dir' }, s.dir > 0 ? T('↻ clockwise', '↻ met de klok mee') : T('↺ reversed', '↺ andersom')) : null;
          totalEl.replaceChildren(num, h('small', null, T('Total · max 99', 'Totaal · max 99')), dirTxt);
          totalEl.setAttribute('aria-label', T('Total ' + s.total + ' of 99', 'Totaal ' + s.total + ' van 99'));
          if (L && L.a === 'bust' && prevS && prevS.log !== L) {
            table.querySelectorAll('.nn-bust').forEach((x) => x.remove());
            const b = h('div', { class: 'nn-bust', role: 'status' }, name(L.p) + T(' is stuck at ' + L.at + '!', ' zit vast op ' + L.at + '!'), h('div', { class: 'row' }, L.hand.map((c) => face(c))));
            table.append(b);
            ctx.timeout(() => b.remove(), 2600);
          }
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!s || !info) return;
          const over = !!info.result;
          drawSeats(s, info);
          drawTable(s);
          let seat = seatOf(info);
          canActNow = false;
          if (seat == null) {
            if (info.players[s.turn].ai) seat = viewer;
            else if (!over && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
              }
              if (!coverTimer || viewer == null) { note.textContent = describe(s); return cover(s, info); }
              seat = viewer;
            } else seat = viewer == null ? s.turn : viewer;
          }
          if (seat == null || seat < 0 || !s.hands[seat]) { handEl.replaceChildren(); actions.replaceChildren(); note.textContent = describe(s); return; }
          canActNow = !!info.myTurn && seat === s.turn && !over;
          const legalMs = canActNow ? api.legal() : [];
          const playable = new Set(legalMs.filter((m) => m.c).map((m) => m.c));
          if (aceFor && (!playable.has(aceFor) || !canActNow)) aceFor = null;
          const hand = s.hands[seat];
          const fresh = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
          const out = s.tokens[seat] <= 0;
          handEl.replaceChildren(...(out ? [h('div', { class: 'nn-cover' }, h('h3', null, T('You are out', 'Je ligt eruit')), h('p', null, T('Watch who lasts longest.', 'Kijk wie het langst volhoudt.')))] : hand.map((c) => {
            const ok = playable.has(c);
            const tos = rank(c) === 'A' ? [1, 11].map((v) => after(s.total, c, v)) : [after(s.total, c)];
            const fits = tos.filter((t) => t <= LIMIT);
            const e = face(c, canActNow ? 'button' : 'div');
            if (canActNow) {
              e.type = 'button';
              if (ok) {
                e.classList.add('ok');
                if (rank(c) === 'A' && fits.length > 1) e.setAttribute('aria-pressed', String(aceFor === c));
                e.setAttribute('aria-label', cardName(c) + T(': total becomes ', ': totaal wordt ') + fits.join(T(' or ', ' of ')));
                e.onclick = () => {
                  const ms = legalMs.filter((m) => m.c === c);
                  if (ms.length === 1) doMove(ms[0]);
                  else { aceFor = aceFor === c ? null : c; ctx.sfx.tap(); draw(); }
                };
              } else { e.disabled = true; e.setAttribute('aria-label', cardName(c) + T(': too high', ': te hoog')); }
            }
            if (fresh.has(c)) e.classList.add('new');
            const tag = h('span', { class: 'nn-to' + (fits.length ? (canActNow ? ' ok' : '') : ' bad'), 'aria-hidden': 'true' }, '→ ' + (fits.length ? fits.join('/') : tos[0]));
            return h('div', { class: 'nn-slot' }, e, tag);
          })));
          shownHand = hand.slice(); shownSeat = seat;
          // buttons
          const btns = [];
          if (canActNow && legalMs[0] && legalMs[0].bust) btns.push(h('button', { class: 'btn primary', type: 'button', onclick: () => doMove({ bust: 1 }) }, T('Stuck: lose a token', 'Vast: fiche inleveren')));
          else if (aceFor) {
            for (const v of [1, 11]) if (legalMs.some((m) => m.c === aceFor && m.v === v)) btns.push(h('button', { class: 'btn primary', type: 'button', onclick: () => doMove({ c: aceFor, v }) }, '+' + v + ' → ' + after(s.total, aceFor, v)));
          }
          actions.replaceChildren(...btns);
          // explanation
          const what = describe(s, seatOf(info));
          if (over) {
            const w = info.result.winner;
            note.replaceChildren(h('b', null, w >= 0 ? name(w) + T(' is the last one left and wins!', ' blijft als laatste over en wint!') : T('Nobody wins.', 'Niemand wint.')));
          } else if (canActNow) {
            const todo = legalMs[0] && legalMs[0].bust ? T('Every card goes over 99: you are stuck.', 'Elke kaart gaat over de 99: je zit vast.') : aceFor ? T('Count the ace as 1 or 11?', 'Telt de aas als 1 of 11?') : T('Your turn: play a card that lights up.', 'Jouw beurt: speel een kaart die oplicht.');
            note.replaceChildren(what ? what + ' ' : '', h('b', null, todo));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, name(s.turn)), T(' is playing…', ' is aan de beurt…'));
        }

        ctx.keys((e) => {
          if (!canAct() || !aceFor) return;
          if (e.key === '1') { e.preventDefault(); doMove({ c: aceFor, v: 1 }); } else if (e.key === '2') { e.preventDefault(); doMove({ c: aceFor, v: 11 }); }
        });
        ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            // the engine draws again when the computer starts thinking: nothing changed, keep the animations running
            if (s === prevS && lastInfo && info.myTurn === lastInfo.myTurn && info.over === lastInfo.over) { lastInfo = info; return; }
            lastInfo = info;
            follow(prevS, s, info);
            if (info.over) final = { s, info };
            const me = seatOf(info);
            if (prevS && prevS !== s && s.log && s.log.a === 'bust' && me != null && me >= 0) { if (s.log.p === me) ctx.sfx.bad(); else ctx.sfx.good(); }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* A custom finish (data for levels and achievements) and playing against 2 to 5 computers. The engine knows one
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
      if (cpus > 1) return crowd(root, c, ctx, Math.min(5, cpus), +ctx.option('ai', '1'));
    }
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // an extra choice on the start screen: against 2 to 5 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const saved = +ctx.setting('cpus', 3);
        const n = [2, 3, 4, 5].includes(saved) ? saved : 3;
        const pick = ctx.seg([[2, '2'], [3, '3'], [4, '4'], [5, '5']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode nn-crowd', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers at the table', 'Computers aan tafel'), pick]]), btn);
      }
    }
    return out;
  };
})(window.App);
