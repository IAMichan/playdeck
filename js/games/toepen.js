/* Toepen: the Dutch trick-taking card game for 2 to 6 players, with a 32-card deck (7 up to ace).
   Cards are strings: rank + suit ('10h', 'Bs', 'Ar'). Suits (Dutch initials): h hearts, r diamonds, s spades, k clubs.
   Ranks from low to high: B (jack), V (queen), H (king), A (ace), 7, 8, 9, 10. No trumps; only the last trick counts.

   One state runs the whole game (several deals until one player is left). Phases (s.ph):
     wash   each player in turn may claim laundry ({ w: 'w' } white, { w: 'v' } dirty) or keep ({ k: 1 }); after a swap
            the same player may claim again, as long as the stock has 4 cards
     check  the others in turn may challenge the claim ({ ch: 1 }) or trust it ({ ok: 1 }); a caught bluff plays open
     play   the player to move plays a card ({ c: '10h' }) or knocks first ({ t: 1 }: the stake goes up by one)
     resp   after a knock the others in turn go along ({ go: 1 }), fold ({ f: 1 }: penalty = the stake before) or knock
            over it ({ t: 1 }); also before the first trick when a player is one point from out (armoede, s.pelt)
     end    one player is left: the game is over
   The rules follow the common Dutch rules (pagat.com, nl.wikipedia.org/wiki/Toepen): the winner of a deal deals the
   next one, nobody may knock for more than they can still lose (pts + new stake <= target), and a player in armoede
   counts as a knock: the others decide before the first card whether they go along, and the poor player leads.
   Hands are hidden in the view only (like js/games/crazy-eights.js): Nearby, Online and At your pace show each device
   its own hand, and together on one device a hand-over screen covers the cards between turns.
   Anything random after setup (shuffling a new deal) goes through state.seed, so apply stays pure and replays work. */
(function () {
  const T = App.T;
  const SUITS = ['h', 'r', 's', 'k'];
  const RANKS = ['B', 'V', 'H', 'A', '7', '8', '9', '10']; // low → high
  const DECK = [];
  for (const su of SUITS) for (const r of RANKS) DECK.push(r + su);
  const SUIT_SYM = { h: '♥', r: '♦', s: '♠', k: '♣' };
  const SUIT_NAME = { h: T('hearts', 'harten'), r: T('diamonds', 'ruiten'), s: T('spades', 'schoppen'), k: T('clubs', 'klaveren') };
  const RANK_NAME = { B: T('jack', 'boer'), V: T('queen', 'vrouw'), H: T('king', 'heer'), A: T('ace', 'aas') };
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const showRank = (r) => RANK_SHOW[r] || r;
  const rank = (c) => c.slice(0, -1);
  const suit = (c) => c.slice(-1);
  const val = (c) => RANKS.indexOf(rank(c));
  const red = (c) => suit(c) === 'h' || suit(c) === 'r';
  const cardName = (c) => T((RANK_NAME[rank(c)] || rank(c)) + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + (RANK_NAME[rank(c)] || rank(c)));
  const cardShort = (c) => SUIT_SYM[suit(c)] + showRank(rank(c));
  const isWhite = (hd) => hd.length === 4 && hd.every((c) => val(c) <= 3);
  const isDirty = (hd) => hd.length === 4 && hd.filter((c) => val(c) <= 3).length === 3 && hd.some((c) => rank(c) === '7');

  /* Sandbox values (tune, docs/game-contract.md): the rules copy them into the state (s.tn). */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'start', name: T('Starting stake', 'Inzet bij de start'), desc: T('How many points a lost deal costs before anyone knocks.', 'Hoeveel punten een verloren ronde kost voordat iemand toept.'), min: 1, max: 3, step: 1, def: 1, restart: true },
    { key: 'pen', name: T('Laundry penalty', 'Straf bij de was'), desc: T('Points for whoever loses a laundry challenge.', 'Punten voor wie een controle van de was verliest.'), min: 1, max: 3, step: 1, def: 1, restart: true },
    { key: 'bluff', name: T('Computer bluffing', 'Bluffen van de computer'), desc: T('How often the computer knocks or claims laundry with a weak hand.', 'Hoe vaak de computer toept of de was claimt met een zwakke hand.'), min: 0, max: 3, step: 0.25, def: 1, restart: true, fmt: pct },
    { key: 'pace', name: T('Pause after a trick', 'Pauze na een slag'), desc: T('How long the table waits so you can see who won a trick.', 'Hoe lang de tafel wacht zodat je ziet wie een slag won.'), min: 0.3, max: 2.5, step: 0.1, def: 1, feel: true, fmt: pct },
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

  /* ---------- card drawings (the same style as Crazy Eights and Solitaire) ---------- */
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
    const tint = isRed ? '#FBE3DC' : '#E1E8F4';
    const body = isRed ? '#D6453D' : '#22324F';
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

  /* ---------- rules ---------- */
  const clone = (s) => JSON.parse(JSON.stringify(s));
  /** Next player after `from` who is still in this deal (not folded, not out); `from` itself when nobody is. */
  function nextIn(s, from) { for (let k = 1; k <= s.n; k++) { const i = (from + k) % s.n; if (!s.fold[i]) return i; } return from; }
  function nextActive(s, from) { for (let k = 1; k <= s.n; k++) { const i = (from + k) % s.n; if (!s.out[i]) return i; } return from; }
  const inDeal = (s) => s.fold.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
  const activeCount = (s) => s.out.filter((o) => !o).length;
  /** One point (or less) from out: armoede. */
  const poor = (s, i) => !s.out[i] && s.pts[i] >= s.target - 1;
  /** May `p` knock now? Not twice in a row, and never for more than the points `p` can still lose. */
  const canKnock = (s, p) => s.toeper !== p && inDeal(s).length > 1 && s.pts[p] + s.stake + 1 <= s.target;
  /** Who plays the next card once a knock is answered (the folded skipped). */
  const resumeAt = (s) => { const r = s.resume >= 0 ? s.resume : s.toeper; return s.fold[r] ? nextIn(s, r) : r; };
  /** Who plays the next card in the tricks (also during the laundry and while answering a knock). */
  const playTurn = (s) => (s.ph === 'play' ? s.turn : s.ph === 'resp' ? resumeAt(s) : firstLead(s));
  /** The first lead of a deal: the first poor player after the dealer in armoede, else the player left of the dealer. */
  function firstLead(s) {
    if (s.pelt) for (let k = 1; k <= s.n; k++) { const i = (s.dealer + k) % s.n; if (!s.fold[i] && poor(s, i)) return i; }
    return nextIn(s, s.dealer);
  }
  /** Next player to answer a knock: still in the deal, not the knocker, and in armoede not a poor player (they play anyway). -1 when done. */
  function nextResp(s, from) {
    for (let k = 1; k < s.n; k++) {
      const i = (from + k) % s.n;
      if (i === s.toeper) return -1;
      if (!s.fold[i] && !(s.forced && poor(s, i))) return i;
    }
    return -1;
  }

  function winnerOf(s, trick) {
    const led = suit(trick[0].c);
    let best = null;
    for (const t of trick) {
      if (s.fold[t.p]) continue;
      if (suit(t.c) === led && (!best || suit(best.c) !== led || val(t.c) > val(best.c))) best = t;
      else if (!best) best = t;
    }
    return (best || trick[0]).p;
  }
  function addPts(s, p, k) {
    if (s.out[p] || k <= 0) return;
    s.pts[p] += k;
    if (s.pts[p] >= s.target) { s.out[p] = true; s.fold[p] = true; s.log.push({ a: 'out', p }); }
  }
  /** Over when one player is left. */
  function checkOver(s) {
    if (activeCount(s) > 1) return false;
    s.ph = 'end';
    s.log.push({ a: 'over', p: s.out.findIndex((o) => !o) });
    return true;
  }
  function deal(s) {
    const r = srng(s.seed);
    const deck = DECK.slice();
    for (let j = deck.length - 1; j > 0; j--) { const x = Math.floor(r.next() * (j + 1)); [deck[j], deck[x]] = [deck[x], deck[j]]; }
    s.seed = r.seed;
    s.hands = s.out.map((o) => (o ? [] : deck.splice(0, 4)));
    s.stock = deck;
    s.fold = s.out.slice();
    s.open = s.out.map(() => false);
    s.wDone = s.out.slice();
    s.stake = tn(s, 'start');
    s.toeper = -1;
    s.resume = -1;
    s.forced = false;
    // armoede: somebody is one point from out (and not everyone is): that counts as a knock
    const act = s.out.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0);
    const poors = act.filter((i) => poor(s, i));
    s.pelt = poors.length > 0 && poors.length < act.length;
    if (s.pelt) s.stake++;
    s.trick = [];
    s.tno = 1;
    s.played = [];
    s.claim = null;
    s.shown = null;
    s.dealNo = (s.dealNo || 0) + 1;
    s.log.push({ a: 'deal', d: s.dealer });
    if (s.wash === 'off') startPlay(s);
    else { s.ph = 'wash'; s.turn = nextIn(s, s.dealer); }
  }
  /** After the laundry: in armoede the others first decide whether they go along, then the first card. */
  function startPlay(s) {
    s.claim = null;
    s.ph = 'play';
    s.turn = firstLead(s);
    if (!s.pelt) return;
    const p = s.turn;
    s.log.push({ a: 'pelt', p, st: s.stake });
    s.toeper = p; s.resume = p; s.forced = true;
    const r = nextResp(s, p);
    if (r < 0) { s.forced = false; return; }
    s.ph = 'resp'; s.turn = r;
  }
  function finishWash(s, p) {
    s.wDone[p] = true;
    s.claim = null;
    for (let k = 1; k <= s.n; k++) { const i = (p + k) % s.n; if (!s.wDone[i] && !s.fold[i]) { s.ph = 'wash'; s.turn = i; return; } }
    startPlay(s);
  }
  /** New cards for `p`, who may then claim the laundry again. */
  function swap(s, p) {
    s.hands[p] = s.stock.splice(0, 4);
    s.log.push({ a: 'swap', p });
    s.claim = null;
    s.ph = 'wash';
    s.turn = p;
  }
  function dealWon(s, w) {
    const losers = inDeal(s).filter((i) => i !== w);
    s.log.push({ a: 'win', p: w, st: s.stake, losers });
    s.won = s.won || s.out.map(() => 0);
    s.won[w]++;
    losers.forEach((i) => addPts(s, i, s.stake));
    if (checkOver(s)) return;
    s.dealer = s.out[w] ? nextActive(s, w) : w; // the winner deals the next deal
    deal(s);
  }
  /** Ends the trick when every player still in has played to it. */
  function settleTrick(s) {
    const players = inDeal(s);
    if (!s.trick.length || s.trick.filter((t) => !s.fold[t.p]).length < players.length) return false;
    const w = winnerOf(s, s.trick);
    s.last = { cards: s.trick, w, tno: s.tno, deal: s.dealNo };
    s.log.push({ a: 'trick', w, tno: s.tno });
    if (s.tno >= 4 || !s.hands[w].length) { dealWon(s, w); return true; }
    s.tno++;
    s.trick = [];
    s.turn = w;
    return true;
  }

  const rules = {
    setup(rng, options, n) {
      n = Math.max(2, Math.min(6, n || 2));
      const target = +(options && options.target) === 15 ? 15 : 10;
      const wash = ['white', 'off'].includes(options && options.wash) ? options.wash : 'both';
      const s = { n, target, wash, tn: tuneOf(options), pts: Array(n).fill(0), out: Array(n).fill(false), won: Array(n).fill(0), dealer: n - 1, seed: (rng.int(2147483647) + 1) >>> 0, log: [], last: null, dealNo: 0 };
      deal(s);
      s.log = [];
      return s;
    },
    moves(s) {
      if (s.ph === 'end' || rules.result(s)) return [];
      const p = s.turn, hand = s.hands[p];
      if (s.ph === 'wash') {
        const out = [{ k: 1 }];
        if (s.stock.length >= 4) { out.push({ w: 'w' }); if (s.wash === 'both') out.push({ w: 'v' }); }
        return out;
      }
      if (s.ph === 'check') return [{ ok: 1 }, { ch: 1 }];
      if (s.ph === 'resp') return canKnock(s, p) ? [{ go: 1 }, { f: 1 }, { t: 1 }] : [{ go: 1 }, { f: 1 }];
      const out = [];
      if (canKnock(s, p)) out.push({ t: 1 });
      const led = s.trick.length ? suit(s.trick[0].c) : null;
      const follow = led && hand.some((c) => suit(c) === led);
      hand.forEach((c) => { if (!follow || suit(c) === led) out.push({ c }); });
      return out;
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      s.log = [];
      if (s.ph === 'wash') {
        if (m.w) {
          s.claim = { p, k: m.w };
          s.log.push({ a: 'claim', p, k: m.w });
          s.ph = 'check';
          s.turn = nextIn(s, p);
        } else { s.log.push({ a: 'keep', p }); finishWash(s, p); }
        return s;
      }
      if (s.ph === 'check') {
        const q = s.claim.p;
        if (m.ch) {
          const hand = s.hands[q].slice();
          const ok = s.claim.k === 'w' ? isWhite(hand) : isDirty(hand) || isWhite(hand);
          const pen = tn(s, 'pen');
          s.log.push({ a: 'check', p, q, k: s.claim.k, ok, hand, pen });
          s.shown = { p: q, hand, ok };
          addPts(s, ok ? p : q, pen);
          if (checkOver(s)) return s;
          if (ok && !s.out[q]) swap(s, q);
          else {
            // a caught bluff: keep the hand and play it open
            if (!s.out[q]) s.open[q] = true;
            finishWash(s, q);
          }
          return s;
        }
        s.log.push({ a: 'trust', p });
        const next = nextIn(s, p);
        if (next === q) swap(s, q); else s.turn = next;
        return s;
      }
      if (s.ph === 'resp') {
        if (m.t) {
          // knock over it: go along and raise the stake again; everyone else answers the new knock
          s.stake++;
          s.toeper = p;
          s.forced = false;
          s.log.push({ a: 'toep', p, st: s.stake });
          s.turn = nextResp(s, p);
          return s;
        }
        if (m.f) {
          s.log.push({ a: 'fold', p, pen: s.stake - 1 });
          s.fold[p] = true;
          addPts(s, p, s.stake - 1);
          if (checkOver(s)) return s;
        } else s.log.push({ a: 'go', p });
        const next = nextResp(s, p);
        if (next >= 0) { s.turn = next; return s; }
        s.forced = false;
        if (inDeal(s).length === 1) { dealWon(s, inDeal(s)[0]); return s; }
        s.ph = 'play';
        s.turn = resumeAt(s);
        settleTrick(s); // a fold can complete the trick
        return s;
      }
      // play
      if (m.t) {
        s.stake++;
        s.toeper = p;
        s.resume = p;
        s.ph = 'resp';
        s.log.push({ a: 'toep', p, st: s.stake });
        s.turn = nextResp(s, p);
        return s;
      }
      const hand = s.hands[p];
      hand.splice(hand.indexOf(m.c), 1);
      s.trick.push({ p, c: m.c });
      s.played.push(m.c);
      s.shown = null;
      s.log.push({ a: 'play', p, c: m.c });
      if (!settleTrick(s)) s.turn = nextIn(s, p);
      return s;
    },
    result(s) {
      if (activeCount(s) > 1) return null;
      return { winner: s.out.findIndex((o) => !o) };
    },
    score: (s, i) => s.pts[i],
    ai: (s, level, rng) => think(s, level == null ? cpuLevel : level, rng).move,
  };

  /* ---------- the computer ----------
     It imagines the deal: it spreads the cards it has not seen over the other players at random, plays the rest of the
     deal out in its head with a simple plan (lead low, keep your best card for the last trick, win the third trick
     when your last card is strong) and counts how often it wins. That chance (p) drives everything:
     - a card: the one that wins most often in those imagined deals;
     - knocking: when p is high enough, and now and then as a bluff with a weak hand;
     - after a knock: go along when (1 - p) × stake is less than folding costs (stake - 1), more careful when losing
       would put it out, and always when folding would put it out anyway;
     - laundry: claim it when it has it (and rarely as a bluff); challenge when the cards in its own hand make
       the claim unlikely. */
  let cpuLevel = 1; // used when the engine passes no level (a table with several computers)
  const SAMPLES = [8, 24, 70];
  function policy(hand, trick, tno, s) {
    if (hand.length === 1) return hand[0];
    const low = (cs) => cs.reduce((a, b) => (val(b) < val(a) ? b : a));
    if (!trick.length) {
      // lead low and keep the best card; on the third trick lead the weaker of the two
      return low(hand);
    }
    const led = suit(trick[0].c);
    const mine = hand.filter((c) => suit(c) === led);
    if (!mine.length) return low(hand);
    let best = -1;
    for (const t of trick) if (!s.fold[t.p] && suit(t.c) === led) best = Math.max(best, val(t.c));
    const winners = mine.filter((c) => val(c) > best);
    if (tno === 3 && winners.length) {
      const w = low(winners);
      const rest = hand.filter((c) => c !== w);
      if (rest.length && Math.max(...rest.map(val)) >= 5) return w;
    }
    return low(mine);
  }
  /** One imagined deal from the current position; returns the winner. */
  function playout(s, hands, first, start) {
    let trick = s.ph === 'play' || s.ph === 'resp' ? s.trick.slice() : [], turn = start, tno = s.tno;
    const players = inDeal(s).length;
    for (let guard = 0; guard < 60; guard++) {
      const hand = hands[turn];
      if (!hand.length) return turn;
      const c = first != null ? first : policy(hand, trick, tno, s); // policy follows suit too
      first = null;
      hand.splice(hand.indexOf(c), 1);
      trick.push({ p: turn, c });
      if (trick.filter((t) => !s.fold[t.p]).length >= players) {
        const w = winnerOf(s, trick);
        if (tno >= 4 || !hands[w].length) return w;
        tno++; trick = []; turn = w;
      } else turn = nextIn(s, turn);
    }
    return turn;
  }
  /** Chance that `me` wins the deal, optionally when playing `card` now. */
  function chance(s, me, card, N, rng) {
    // open hands (a caught laundry bluff) are known
    const others = inDeal(s).filter((i) => i !== me);
    const known = others.filter((i) => s.open && s.open[i]);
    const seen = new Set(s.hands[me].concat(s.played, ...known.map((i) => s.hands[i])));
    const pool = DECK.filter((c) => !seen.has(c));
    const start = playTurn(s);
    let wins = 0;
    for (let k = 0; k < N; k++) {
      rng.shuffle(pool);
      const hands = s.hands.map(() => []);
      hands[me] = s.hands[me].slice();
      let at = 0;
      for (const o of others) {
        if (known.includes(o)) { hands[o] = s.hands[o].slice(); continue; }
        hands[o] = pool.slice(at, at + s.hands[o].length); at += s.hands[o].length;
      }
      if (playout(s, hands, card, start) === me) wins++;
    }
    return wins / N;
  }
  const choose = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };

  function think(s, level, rng) {
    const ms = rules.moves(s);
    if (!ms.length) return { move: null };
    const me = s.turn, N = SAMPLES[level] || 24;
    const bluff = tn(s, 'bluff') * [0.04, 0.09, 0.13][level];
    const find = (pred) => ms.find(pred);
    if (s.ph === 'wash') {
      const hand = s.hands[me];
      const claimW = find((m) => m.w === 'w'), claimV = find((m) => m.w === 'v');
      if (claimW && isWhite(hand) && !(level === 0 && rng.chance(0.25))) return { move: claimW, why: 'laundry' };
      if (claimV && isDirty(hand) && !(level === 0 && rng.chance(0.25))) return { move: claimV, why: 'laundry' };
      const safe = s.pts[me] + tn(s, 'pen') < s.target;
      if ((claimW || claimV) && safe && rng.chance(bluff) && chance(s, me, null, Math.max(8, N >> 1), rng) < 0.2) return { move: claimV || claimW, why: 'bluff' };
      return { move: find((m) => m.k), why: 'keep' };
    }
    if (s.ph === 'check') {
      const ok = find((m) => m.ok), ch = find((m) => m.ch);
      if (level === 0) return { move: rng.chance(0.25) ? ch : ok };
      // how likely is the claim true, given my own cards? (the other hands are unknown)
      const hand = s.hands[me];
      const unseen = 32 - 4;
      const L = 16 - hand.filter((c) => val(c) <= 3).length, sevens = 4 - hand.filter((c) => rank(c) === '7').length;
      const pw = choose(L, 4) / choose(unseen, 4);
      const pv = (choose(L, 3) * sevens) / choose(unseen, 4) + pw;
      const pTrue = s.claim.k === 'w' ? pw : pv;
      const b = 0.1; // how often a claim is a bluff, as the computer guesses it
      const belief = pTrue / (pTrue + b * (1 - pTrue));
      const bar = level === 2 ? 0.45 : 0.32;
      return { move: belief + (level === 1 ? (rng.next() - 0.5) * 0.2 : 0) < bar ? ch : ok };
    }
    if (s.ph === 'resp') {
      const raw = chance(s, me, null, N, rng);
      let p = raw;
      if (!s.forced) p *= level === 2 ? 0.82 : 0.75; // a knock usually means a good hand (armoede says nothing about the cards)
      if (level === 0) p += (rng.next() - 0.5) * 0.5;
      const S = s.stake, mine = s.pts[me];
      const go = find((m) => m.go), fold = find((m) => m.f), over = find((m) => m.t);
      // knock over it with a very strong hand (or now and then as a bluff)
      if (over && level > 0 && raw >= [1, 0.8, 0.72][level] + 0.06 * (S - 1)) return { move: over, why: 'strong', p: raw };
      if (over && raw < 0.2 && mine + S + 2 < s.target && rng.chance(bluff * 0.5)) return { move: over, why: 'bluff', p: raw };
      if (mine + S - 1 >= s.target) return { move: go, why: 'must' }; // folding puts me out as well
      let need = 1 / S;
      if (mine + S >= s.target) need = Math.max(need, 0.6); // losing would put me out
      return { move: p > need ? go : fold, p };
    }
    // play: maybe knock first, then the best card
    const cards = ms.filter((m) => m.c);
    let best = cards[0], bp = -1;
    if (level === 0 && rng.chance(0.5)) best = rng.pick(cards);
    else if (cards.length === 1) bp = chance(s, me, best.c, N, rng);
    else {
      for (const m of cards) {
        const p = chance(s, me, m.c, N, rng) + (level === 1 ? rng.next() * 0.08 : rng.next() * 0.01);
        if (p > bp) { bp = p; best = m; }
      }
    }
    const knock = find((m) => m.t);
    if (knock) {
      const p = bp >= 0 ? Math.min(1, bp) : chance(s, me, best.c, N, rng);
      const room = s.target - Math.max(...inDeal(s).filter((i) => i !== me).map((i) => s.pts[i]));
      const bar = [0.8, 0.62, 0.55][level] + 0.06 * (s.stake - 1);
      if (p >= bar) return { move: knock, why: 'strong', p };
      if (p < 0.25 && s.pts[me] + s.stake + 1 < s.target && room > 1 && rng.chance(bluff)) return { move: knock, why: 'bluff', p };
    }
    return { move: best };
  }

  /* ---------- levels: ever more and ever stronger computers ---------- */
  // [computers, level, target]
  const LV = [];
  const add = (k, cpus, ai, target) => { for (let i = 0; i < k; i++) LV.push([cpus, ai, target || 10]); };
  add(3, 1, '0'); add(3, 2, '0'); add(3, 1, '1'); add(3, 2, '1'); add(3, 3, '1');
  add(3, 2, '2'); add(3, 3, '2'); add(3, 4, '2'); add(3, 5, '2'); add(3, 5, '2', 15);
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('Kitchen table', 'Keukentafel'), 1], [T('Pub table', 'Kroegtafel'), 10], [T('Full table', 'Volle tafel'), 22]],
    get(n) {
      const [cpus, ai, target] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = cpus === 1 ? T('the ', 'de ') + AI_TXT[ai] + ' computer' : cpus + ' ' + AI_TXT[ai] + ' computers';
      return {
        options: { cpus, ai, target, wash: 'both' },
        goal: T('Beat ', 'Win van ') + who + (target === 15 ? T(' (out at 15)', ' (af bij 15)') : ''),
        stars: (r) => (!r.win ? 0 : r.data && r.data.pts <= target * 0.3 ? 3 : r.data && r.data.pts <= target * 0.6 ? 2 : 1),
        starsText: T('Win: 1 star. Win with at most ' + Math.floor(target * 0.6) + ' points: 2 stars, with at most ' + Math.floor(target * 0.3) + ': 3 stars.',
          'Winnen: 1 ster. Win met hoogstens ' + Math.floor(target * 0.6) + ' punten: 2 sterren, met hoogstens ' + Math.floor(target * 0.3) + ': 3 sterren.'),
      };
    },
  };

  /* ---------- facts for levels and achievements ---------- */
  let track = null;
  const seatOf = (info) => { if (info.localSeat === -1) return null; if (info.localSeat != null) return info.localSeat; const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function follow(s, info) {
    const me = seatOf(info);
    if (me == null || !s.log) return;
    if (!track) track = { bluffWin: 0, caught: 0, clean: 0, highWin: 0, folds: 0 };
    for (const L of s.log) {
      if (L.a === 'check' && L.p === me && !L.ok) track.caught++;
      if (L.a === 'check' && L.q === me && L.ok) track.clean++;
      if (L.a === 'fold' && L.p === me) track.folds++;
      if (L.a === 'win' && L.p === me) {
        if (L.st >= 4) track.highWin++;
        if (!L.losers.length) track.bluffWin++;
      }
    }
  }
  function collect(ctx, final) {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, players: s.n };
    const t = track || {};
    const d = { vsAI, players: s.n, won: r.winner === me, pts: s.pts[me], deals: s.won ? s.won[me] : 0, bluffWin: t.bluffWin || 0, caught: t.caught || 0, clean: t.clean || 0, highWin: t.highWin || 0, folds: t.folds || 0 };
    if (vsAI && !ctx.sandbox) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }
  let final = null;
  let hold = 0; // extra pause before the next computer move, set by the view (see game.mount below)

  const HELP_EN = '<p>Toepen is played with 32 cards: 7, 8, 9, 10, jack, queen, king and ace of each suit. From low to high: <b>J Q K A 7 8 9 10</b>. There are no trumps. Everyone starts with 0 points; whoever reaches <b>10 points</b> (or 15) is out. The last player left wins.</p>'
    + '<h3>A deal</h3><p>Everyone gets 4 cards. The player to move leads any card; the others must <b>follow suit</b> if they can. The highest card of the led suit wins the trick and leads the next one. <b>Only the last of the four tricks counts</b>: its winner wins the deal, everyone else still in the deal gets the stake in points. The stake starts at 1. The winner of a deal deals the next one; the player left of the dealer leads.</p>'
    + '<h3>Knocking (toepen)</h3><p>On your turn, before you play a card, you can <b>knock</b>: the stake goes up by 1. Everyone else in the deal then decides in turn, starting left of the knocker: <b>go along</b>, <b>fold</b> or <b>knock over it</b> (the stake goes up again and the others answer that knock). Folding costs the stake as it was before the knock, and you are out of the deal. If everyone folds, the knocker wins the deal at once. You cannot knock twice in a row: someone else has to knock in between. You can never knock for more points than you can still lose before you are out. Knocking with a weak hand is allowed: that is bluffing.</p>'
    + '<h3>Armoede</h3><p>Is a player one point from out? Then that counts as a knock: the deal starts with the stake 1 higher. After the laundry the others decide in turn whether they go along or fold, and the poor player leads the first trick. If everyone folds, the poor player wins the deal.</p>'
    + '<h3>Laundry</h3><p>Before the first trick everyone may claim laundry and swap their 4 cards for 4 new ones, again and again as long as the stock lasts. <b>White laundry</b>: four cards that are all jack, queen, king or ace. <b>Dirty laundry</b>: three of those and one 7. Anyone may <b>challenge</b> the claim: the hand is shown. Was the claim true, the challenger gets a penalty point and the cards are swapped; was it a bluff, the claimer gets the point, keeps the hand and plays the deal with <b>open cards</b>. Nobody challenges? Then the cards are swapped, bluff or not.</p>'
    + '<h3>Options</h3><ul><li><b>Out at</b>: 10 or 15 points.</li><li><b>Laundry</b>: white and dirty, only white, or off.</li><li><b>More computers</b>: play against up to 5 computers at once.</li></ul>'
    + '<h3>The computer</h3><p>The computer imagines how the cards it has not seen could be spread, plays the deal out in its head and counts how often it wins. It knocks when that chance is high, sometimes bluffs with a weak hand, and folds when going along would cost more than folding. Easy computers make more mistakes; hard ones bluff more and read your knocks better.</p>'
    + '<p>Playing together on one device, hand the device over when the screen asks, so nobody sees anyone else\'s cards.</p>';
  const HELP_NL = '<p>Toepen speel je met 32 kaarten: 7, 8, 9, 10, boer, vrouw, heer en aas van elke kleur. Van laag naar hoog: <b>B V H A 7 8 9 10</b>. Er is geen troef. Iedereen begint met 0 punten; wie <b>10 punten</b> (of 15) haalt, ligt eruit. Wie als laatste overblijft, wint.</p>'
    + '<h3>Een ronde</h3><p>Iedereen krijgt 4 kaarten. Wie aan de beurt is, komt uit met een kaart naar keuze; de anderen moeten <b>kleur bekennen</b> als dat kan. De hoogste kaart van de gevraagde kleur wint de slag en komt de volgende keer uit. <b>Alleen de laatste van de vier slagen telt</b>: wie die wint, wint de ronde, en iedereen die nog meedoet krijgt de inzet aan punten. De inzet begint bij 1. Wie de ronde wint, deelt de volgende; de speler links van de deler komt uit.</p>'
    + '<h3>Toepen</h3><p>Als je aan de beurt bent, kun je vóór je een kaart speelt <b>toepen</b>: de inzet gaat 1 omhoog. De anderen die nog meedoen kiezen om de beurt, links van de toeper beginnend: <b>meegaan</b>, <b>passen</b> of <b>overtoepen</b> (de inzet gaat nog eens omhoog en de anderen beslissen over die toep). Passen kost de inzet van vóór de toep, en je doet niet meer mee in die ronde. Past iedereen, dan wint de toeper de ronde meteen. Twee keer achter elkaar toepen mag niet: eerst moet iemand anders toepen. Je kunt nooit toepen voor meer punten dan je nog kunt verliezen voordat je eruit ligt. Toepen met een slechte hand mag: dat is bluffen.</p>'
    + '<h3>Armoede</h3><p>Staat iemand op één punt van eruit? Dan telt dat als een toep: de ronde begint met een inzet die 1 hoger is. Na de was kiezen de anderen om de beurt of ze meegaan of passen, en de speler op armoede komt uit. Past iedereen, dan wint de speler op armoede de ronde.</p>'
    + '<h3>De was</h3><p>Voor de eerste slag mag iedereen de was claimen en zijn 4 kaarten ruilen voor 4 nieuwe, zo vaak als de stapel het toelaat. <b>Witte was</b>: vier kaarten die allemaal boer, vrouw, heer of aas zijn. <b>Vuile was</b>: drie daarvan en een 7. Iedereen mag de claim <b>controleren</b>: de hand wordt getoond. Klopte de claim, dan krijgt de controleur een strafpunt en worden de kaarten geruild; was het bluf, dan krijgt de claimer het punt, houdt hij zijn hand en speelt hij de ronde met <b>open kaarten</b>. Controleert niemand, dan worden de kaarten geruild, bluf of niet.</p>'
    + '<h3>Opties</h3><ul><li><b>Af bij</b>: 10 of 15 punten.</li><li><b>Was</b>: wit en vuil, alleen wit, of uit.</li><li><b>Meer computers</b>: speel tegen tot 5 computers tegelijk.</li></ul>'
    + '<h3>De computer</h3><p>De computer stelt zich voor hoe de kaarten die hij niet gezien heeft verdeeld kunnen zijn, speelt de ronde in zijn hoofd uit en telt hoe vaak hij wint. Hij toept als die kans groot is, bluft soms met een slechte hand en past als meegaan meer kost dan passen. Makkelijke computers vergissen zich vaker; moeilijke bluffen meer en lezen jouw toepen beter.</p>'
    + '<p>Samen op één toestel geef je het toestel door als het scherm daarom vraagt, zodat niemand elkaars kaarten ziet.</p>';

  const game = App.registerBoardGame({
    undo: false,
    id: 'toepen', name: T('Toepen', 'Toepen'), cat: 'cards',
    by: 'IAMichan', added: '2026-12-09',
    desc: T('The Dutch pub card game: only the last trick counts, so knock, bluff or fold.', 'Het kroegkaartspel: alleen de laatste slag telt, dus toep, bluf of pas.'),
    tags: 'kaarten toepen kloppen bluffen slagen cards knock bluff tricks',
    icon: '<rect x="3.5" y="6" width="9.5" height="13.5" rx="1.8" transform="rotate(-8 8.2 12.7)"/><rect x="9" y="5" width="9.5" height="13.5" rx="1.8" transform="rotate(6 13.7 11.7)"/><path d="M17.5 3.5l1.2-1.6M20 6l1.8-.8M20.5 9.2h2"/>',
    help: T(HELP_EN, HELP_NL),
    players: { min: 2, max: 6 },
    options: [
      { key: 'target', label: T('Out at', 'Af bij'), choices: [[10, T('10 points', '10 punten')], [15, T('15 points', '15 punten')]], def: 10 },
      { key: 'wash', label: T('Laundry', 'Was'), choices: [['both', T('White & dirty', 'Wit & vuil')], ['white', T('White only', 'Alleen wit')], ['off', T('Off', 'Uit')]], def: 'both' },
    ],
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a card or button', 'Kies een kaart of knop') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a card or button', 'Tik op een kaart of knop'), do: T('Play the card or press the button', 'Speel de kaart of druk op de knop') },
      { keys: 'K', pad: 'X', touch: T('Tap Knock, Go along or Challenge', 'Tik op Toep, Meegaan of Controleren'), do: T('Knock, go along or challenge', 'Toepen, meegaan of controleren') },
      { keys: 'F', pad: 'Y', touch: T('Tap Fold, Trust it or Keep my cards', 'Tik op Passen, Vertrouwen of Kaarten houden'), do: T('Fold, trust or keep your cards', 'Passen, vertrouwen of je kaarten houden') },
    ],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'bluff', name: T('Poker face', 'Pokerface'), desc: T('Knock and see everyone fold.', 'Toep en zie iedereen passen.'), icon: 'starFill', test: (e) => !!(e.data && e.data.bluffWin > 0) },
      { id: 'caught', name: T('Caught red-handed', 'Op heterdaad'), desc: T('Challenge a laundry claim that was a bluff.', 'Controleer een was die bluf was.'), icon: 'flag', test: (e) => !!(e.data && e.data.caught > 0) },
      { id: 'clean', name: T('Clean laundry', 'Schone was'), desc: T('Have your laundry challenged when it was real.', 'Laat je was controleren terwijl hij echt was.'), icon: 'medal', test: (e) => !!(e.data && e.data.clean > 0) },
      { id: 'stakes', name: T('High stakes', 'Hoge inzet'), desc: T('Win a deal at a stake of 4 or more.', 'Win een ronde met een inzet van 4 of meer.'), icon: 'flame', test: (e) => !!(e.data && e.data.highWin > 0) },
      { id: 'steady', name: T('Cool customer', 'IJskoud'), desc: T('Beat the computer with at most 2 points.', 'Win van de computer met hoogstens 2 punten.'), icon: 'bolt', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.pts <= 2) },
      { id: 'table', name: T('King of the pub', 'Koning van de kroeg'), desc: T('Beat five computers at once.', 'Win van vijf computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players === 6) },
      { id: 'streak', name: T('Regular', 'Vaste klant'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'trophy', test: () => App.records('toepen').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .tp { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 12px; position: relative; }
    .tp-table { max-width: 600px; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 14px 12px 16px; border-radius: 22px; position: relative;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); outline: 2px solid var(--ill-ink); outline-offset: -2px; }
    .tp-table.knock { animation: tp-knock .45s var(--ease); }
    .tp-top { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; min-height: 26px; }
    .tp-chip { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); white-space: nowrap; }
    .tp-chip.stake { background: var(--p-yellow); }
    .tp-chip.pop { animation: pop .3s var(--ease); }
    .tp-spots { display: grid; grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr)); gap: 10px 8px; width: 100%; }
    .tp-spot { display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0; transition: opacity .2s; }
    .tp-spot.gone { opacity: .45; }
    .tp-name { max-width: 100%; display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 99px; background: rgba(0,0,0,.28); color: #F6F2E6; font-size: 12px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border: 2px solid transparent; }
    .tp-spot.turn .tp-name { background: var(--p-cream); color: var(--ill-ink); border-color: var(--ill-ink); }
    .tp-spot.won .tp-name { background: var(--p-yellow); color: var(--ill-ink); border-color: var(--ill-ink); }
    .tp-name .d { display: inline-grid; place-items: center; width: 15px; height: 15px; border-radius: 50%; background: var(--p-cream); color: var(--ill-ink); font-size: 10px; font-weight: 800; flex: none; }
    .tp-slot { width: 58px; height: 84px; border-radius: 8px; border: 2px dashed rgba(255,255,255,.28); position: relative; display: grid; place-items: center; }
    .tp-slot > .tp-card { position: absolute; inset: -2px; }
    .tp-slot .tag { font-size: 11px; font-weight: 700; color: #F6F2E6; text-align: center; padding: 0 3px; }
    .tp-backs { display: flex; height: 12px; gap: 2px; }
    .tp-open { display: flex; gap: 2px; min-height: 12px; }
    .tp-open b { padding: 0 3px; border-radius: 3px; background: #FFFCF3; border: 1.5px solid var(--ill-ink); color: var(--ill-ink); font-size: 10.5px; line-height: 14px; font-weight: 800; }
    .tp-open b.red { color: var(--p-red); }
    .tp-backs i { width: 8px; height: 12px; border-radius: 2px; background: #B83A33; border: 1.5px solid var(--ill-ink); }
    .tp-card { width: 72px; height: 104px; border-radius: 9px; background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; user-select: none; flex: none; font-family: var(--font); }
    .tp-card.red { color: var(--p-red); }
    .tp-card .tl, .tp-card .br { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 16px; letter-spacing: -.05em; }
    .tp-card .tl { top: 5px; left: 5px; } .tp-card .br { bottom: 5px; right: 5px; transform: rotate(180deg); }
    .tp-card .su { width: 12px; height: 12px; margin-top: 2px; }
    .tp-card .pip { position: absolute; inset: 0; display: grid; place-items: center; }
    .tp-card .pip .big { width: 40%; height: auto; filter: drop-shadow(0 1.5px 0 rgba(35,31,42,.25)); }
    .tp-card .pip .fig { width: 58%; height: auto; }
    .tp-slot .tp-card { width: 58px; height: 84px; border-radius: 8px; }
    .tp-slot .tp-card .tl, .tp-slot .tp-card .br { font-size: 13px; }
    .tp-slot .tp-card .tl { top: 3px; left: 4px; } .tp-slot .tp-card .br { bottom: 3px; right: 4px; }
    .tp-slot .tp-card .su { width: 10px; height: 10px; }
    .tp-slot .tp-card.in { animation: tp-in .34s var(--ease); }
    .tp-slot .tp-card.best { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 4px 0 3px rgba(35,31,42,.25); }
    .tp-slot .tp-card.best.fresh { animation: tp-best .5s var(--ease); }
    .tp-slot .tp-card.dim { filter: brightness(.82) saturate(.7); }
    .tp-hand { display: flex; justify-content: center; gap: 8px; width: 100%; padding: 14px 8px 4px; min-height: 126px; }
    .tp-hand .tp-card { cursor: default; transition: transform .18s var(--ease), box-shadow .18s, filter .18s; }
    .tp-hand .tp-card.ok { cursor: pointer; transform: translateY(-12px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    @media (hover: hover) { .tp-hand .tp-card.ok:hover { transform: translateY(-18px) rotate(-1.5deg); } }
    .tp-hand.mine .tp-card:not(.ok) { filter: brightness(.9) saturate(.75); }
    .tp-hand .tp-card.new { animation: tp-deal .4s var(--ease) both; }
    .tp-hand.shown .tp-card { width: 62px; height: 90px; }
    .tp-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; min-height: 34px; }
    .tp-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 540px; display: flex; flex-direction: column; gap: 2px; }
    .tp-note .old { font-size: 12.5px; opacity: .8; }
    .tp-note b { color: var(--ink); }
    .tp-shown { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .tp-shown .row { display: flex; gap: 4px; }
    .tp-shown .tp-card { width: 44px; height: 64px; border-radius: 6px; }
    .tp-shown .tp-card .tl { font-size: 11px; top: 3px; left: 3px; } .tp-shown .tp-card .br { display: none; }
    .tp-shown .tp-card .su { width: 8px; height: 8px; }
    .tp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .tp-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; animation: fade .25s; }
    .tp-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .tp-cover h3 { margin: 4px 0 0; font-size: 18px; letter-spacing: -.02em; }
    .tp-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes tp-in { from { transform: translateY(26px) scale(.85); opacity: 0; } }
    @keyframes tp-best { 0% { transform: scale(1); } 45% { transform: scale(1.12) rotate(-3deg); } 100% { transform: scale(1); } }
    @keyframes tp-deal { from { transform: translateY(-30px) scale(.9); opacity: 0; } }
    @keyframes tp-knock { 0%, 100% { transform: none; } 20% { transform: translateY(3px); } 40% { transform: translateY(-2px); } 60% { transform: translateY(2px); } 80% { transform: translateY(-1px); } }
    @media (prefers-reduced-motion: reduce) { .tp *, .tp-table { animation: none !important; transition: none !important; } }
    @media (max-width: 420px) {
      .tp-table { padding: 10px 8px 12px; border-width: 7px; }
      .tp-card { width: 64px; height: 92px; }
      .tp-hand { gap: 6px; }
      .tp-card .tl, .tp-card .br { font-size: 14px; }
      .tp-slot, .tp-slot .tp-card { width: 50px; height: 72px; }
      .tp-slot .tp-card .tl, .tp-slot .tp-card .br { font-size: 12px; }
    }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        track = null; final = null; hold = 0;
        const reduced = App.reducedMotion();
        const wrap = h('div', { class: 'tp' });
        const top = h('div', { class: 'tp-top' });
        const spots = h('div', { class: 'tp-spots' });
        const table = h('div', { class: 'tp-table', role: 'group', 'aria-label': T('Card table', 'Kaarttafel') }, top, spots);
        const note = h('div', { class: 'tp-note' });
        const live = h('div', { class: 'tp-sr', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'tp-hand' });
        const actions = h('div', { class: 'tp-actions' });
        wrap.append(table, note, live, handEl, actions);
        el.appendChild(wrap);

        let viewer = null, coverFor = null, coverTimer = null, prevS = null, lastInfo = null, shownHand = null, shownSeat = null;
        const lines = [];
        let canActNow = false;
        const name = (i) => lastInfo.players[i].name;

        function cardEl(c) {
          const r = rank(c), su = suit(c), face = 'BVH'.includes(r);
          return h('div', { class: 'tp-card' + (red(c) ? ' red' : ''), role: 'img', 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: face ? faceSvg(r, su) : suitSvg(su, 'big') }),
            h('span', { class: 'br', html: showRank(r) + suitSvg(su) }));
        }
        const order = (c) => SUITS.indexOf(suit(c)) * 10 + val(c);

        function doMove(m) {
          const want = JSON.stringify(m);
          const legal = api.legal().find((x) => JSON.stringify(x) === want);
          if (!legal || !canActNow || !api.myTurn()) return false;
          api.move(legal);
          return true;
        }

        function describe(L) {
          const who = L.p != null && L.p >= 0 ? name(L.p) : '';
          switch (L.a) {
            case 'deal': return T('New deal. ' + name(L.d) + ' deals.', 'Nieuwe ronde. ' + name(L.d) + ' deelt.');
            case 'claim': return L.k === 'w' ? T(who + ' claims white laundry.', who + ' claimt witte was.') : T(who + ' claims dirty laundry.', who + ' claimt vuile was.');
            case 'keep': return '';
            case 'trust': return '';
            case 'check': return L.ok
              ? T(who + ' challenges, but the laundry is real: ' + who + ' +' + L.pen + '.', who + ' controleert, maar de was is echt: ' + who + ' +' + L.pen + '.')
              : T(who + ' challenges: it was a bluff! ' + name(L.q) + ' +' + L.pen + ' and plays with open cards.', who + ' controleert: het was bluf! ' + name(L.q) + ' +' + L.pen + ' en speelt met open kaarten.');
            case 'swap': return T(who + ' swaps for 4 new cards.', who + ' ruilt voor 4 nieuwe kaarten.');
            case 'pelt': return T(who + ' is one point from out: armoede counts as a knock, the stake is ' + L.st + '.', who + ' staat op armoede: dat telt als een toep, de inzet is ' + L.st + '.');
            case 'toep': return T(who + ' knocks! The stake is now ' + L.st + '.', who + ' toept! De inzet is nu ' + L.st + '.');
            case 'go': return T(who + ' goes along.', who + ' gaat mee.');
            case 'fold': return T(who + ' folds (+' + L.pen + ').', who + ' past (+' + L.pen + ').');
            case 'play': return '';
            case 'trick': return L.tno >= 4 ? '' : T(name(L.w) + ' wins trick ' + L.tno + '.', name(L.w) + ' wint slag ' + L.tno + '.');
            case 'win': return L.losers.length
              ? T(name(L.p) + ' wins the deal. ' + L.losers.map(name).join(', ') + ' +' + L.st + '.', name(L.p) + ' wint de ronde. ' + L.losers.map(name).join(', ') + ' +' + L.st + '.')
              : T(name(L.p) + ' wins the deal: everyone folded.', name(L.p) + ' wint de ronde: iedereen paste.');
            case 'out': return T(who + ' is out!', who + ' ligt eruit!');
            case 'over': return T(who + ' is the last one left.', who + ' blijft als laatste over.');
          }
          return '';
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'tp-hand';
          handEl.replaceChildren(h('div', { class: 'tp-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; shownHand = null; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren();
          shownSeat = null;
        }

        function drawTable(s, info) {
          const over = !!info.result;
          const chips = [h('span', { class: 'tp-chip stake' + (prevS && prevS.stake !== s.stake && s.stake > tn(s, 'start') ? ' pop' : '') }, T('Stake ', 'Inzet ') + s.stake)];
          if (!over) {
            if (s.ph === 'wash' || s.ph === 'check') chips.push(h('span', { class: 'tp-chip' }, T('Laundry', 'De was')));
            else chips.push(h('span', { class: 'tp-chip' }, T('Trick ' + s.tno + ' of 4', 'Slag ' + s.tno + ' van 4')));
            const peltOnly = s.pelt && s.stake === tn(s, 'start') + 1 && poor(s, s.toeper);
            if (s.toeper >= 0) chips.push(h('span', { class: 'tp-chip' }, peltOnly ? T('Armoede: ', 'Armoede: ') + name(s.toeper) : T('Last knock: ', 'Laatste toep: ') + name(s.toeper)));
          }
          chips.push(h('span', { class: 'tp-chip' }, T('Out at ', 'Af bij ') + s.target));
          top.replaceChildren(...chips);
          // the cards on the table: this trick, or the last finished trick while the next has not started
          const cur = s.trick.length ? s.trick : null;
          const showLast = !cur && s.last && (s.ph === 'play' || s.ph === 'resp' || s.ph === 'wash' || s.ph === 'check' || over) ? s.last : null;
          const cards = cur || (showLast ? showLast.cards : []);
          const winSeat = showLast ? showLast.w : cur ? (() => { const w = winnerOf(s, cur); return w; })() : -1;
          const fresh = prevS && s.log && s.log.some((L) => L.a === 'trick');
          spots.style.setProperty('--cols', s.n <= 3 ? s.n : s.n === 4 ? 4 : 3);
          spots.replaceChildren(...info.players.map((p, i) => {
            const e = cards.find((t) => t.p === i);
            const turn = !over && s.turn === i;
            const slot = h('div', { class: 'tp-slot' });
            if (e) {
              const ce = cardEl(e.c);
              if (i === winSeat) ce.classList.add('best');
              else if (showLast) ce.classList.add('dim');
              if (!reduced && cur && prevS && s.log && s.log.some((L) => L.a === 'play' && L.p === i)) ce.classList.add('in');
              if (!reduced && showLast && fresh && i === winSeat) ce.classList.add('fresh');
              slot.append(ce);
            } else if (s.out[i]) slot.append(h('span', { class: 'tag' }, T('Out', 'Eruit')));
            else if (s.fold[i]) slot.append(h('span', { class: 'tag' }, T('Folded', 'Gepast')));
            const label = [p.name, T(s.pts[i] + ' points', s.pts[i] + ' punten')];
            if (s.dealer === i) label.push(T('dealer', 'deler'));
            if (!s.out[i]) label.push(T(s.hands[i].length + ' cards', s.hands[i].length + ' kaarten'));
            if (e) label.push(cardName(e.c));
            return h('div', { class: 'tp-spot' + (s.out[i] || s.fold[i] ? ' gone' : '') + (turn ? ' turn' : '') + (showLast && i === winSeat ? ' won' : ''), role: 'group', 'aria-label': label.join(', ') },
              h('span', { class: 'tp-name' }, s.dealer === i && !over ? h('span', { class: 'd', 'aria-hidden': 'true' }, 'D') : null, p.name),
              slot,
              s.open && s.open[i] && !s.out[i]
                ? h('span', { class: 'tp-open', role: 'img', 'aria-label': T('Open cards: ', 'Open kaarten: ') + s.hands[i].map(cardName).join(', ') }, s.hands[i].map((c) => h('b', { class: red(c) ? 'red' : '' }, cardShort(c))))
                : h('span', { class: 'tp-backs', 'aria-hidden': 'true' }, s.out[i] ? [] : s.hands[i].map(() => h('i'))));
          }));
        }

        function todo(s, hand, info) {
          if (s.ph === 'wash') {
            const yes = isWhite(hand) ? T(' You have white laundry!', ' Je hebt witte was!') : isDirty(hand) && s.wash === 'both' ? T(' You have dirty laundry!', ' Je hebt vuile was!') : '';
            return T('Laundry: keep your cards or claim laundry.', 'De was: houd je kaarten of claim de was.') + yes;
          }
          if (s.ph === 'check') return T(name(s.claim.p) + ' claims ' + (s.claim.k === 'w' ? 'white' : 'dirty') + ' laundry. Challenge or trust it?', name(s.claim.p) + ' claimt ' + (s.claim.k === 'w' ? 'witte' : 'vuile') + ' was. Controleren of vertrouwen?');
          if (s.ph === 'resp' && s.forced) return T(name(s.toeper) + ' is one point from out (armoede): go along for ' + s.stake + ' or fold for ' + (s.stake - 1) + '.', name(s.toeper) + ' staat op armoede: ga mee voor ' + s.stake + ' of pas voor ' + (s.stake - 1) + '.');
          if (s.ph === 'resp') return T(name(s.toeper) + ' knocked: go along for ' + s.stake + ', fold for ' + (s.stake - 1) + ' or knock over it.', name(s.toeper) + ' toepte: ga mee voor ' + s.stake + ', pas voor ' + (s.stake - 1) + ' of toep over.');
          if (s.trick.length) {
            const led = suit(s.trick[0].c);
            return hand.some((c) => suit(c) === led) ? T('Follow suit: play a ' + SUIT_NAME[led].replace(/s$/, '') + ' card.', 'Beken kleur: speel een ' + SUIT_NAME[led] + 'kaart.') : T('You cannot follow suit: play any card.', 'Je kunt niet bekennen: speel een kaart naar keuze.');
          }
          return s.tno === 4 ? T('Last trick: lead a card. This one counts!', 'Laatste slag: kom uit. Deze telt!') : T('Your lead: play a card, or knock first.', 'Jij komt uit: speel een kaart, of toep eerst.');
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          const over = !!info.result;
          drawTable(s, info);
          // the history: the last three lines
          const textLines = lines.slice(-3);
          // who may look?
          let seat = seatOf(info);
          const watching = info.localSeat === -1;
          if (info.replay) seat = s.turn;
          else if (watching) seat = null;
          else if (seat == null) {
            // together on one device: a laundry challenge needs no cards, so no hand-over screen for that
            if (!over && s.ph !== 'check' && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
              }
              if (!coverTimer || viewer == null) { canActNow = false; renderNote(textLines, null); return cover(s, info); }
            }
            seat = s.ph === 'check' && !over ? s.turn : viewer == null ? s.turn : viewer;
          }
          canActNow = !!info.myTurn && seat === s.turn && !over && !info.replay;
          const legal = canActNow ? api.legal() : [];
          const playable = new Set(legal.filter((m) => m.c).map((m) => m.c));

          // hand: in a laundry check on a shared device, the challenger's cards stay hidden
          const hideHand = seat == null || (s.ph === 'check' && seatOf(info) == null && !info.replay);
          const hand = seat == null ? [] : s.hands[seat].slice().sort((a, b) => order(a) - order(b));
          if (s.shown && s.log && s.log.some((L) => L.a === 'check')) {
            // a challenged hand is shown to everyone
            handEl.className = 'tp-hand shown';
            handEl.replaceChildren(h('div', { class: 'tp-shown' }, h('b', null, T(name(s.shown.p) + '\'s hand', 'De hand van ' + name(s.shown.p))), h('div', { class: 'row' }, s.shown.hand.map(cardEl))));
            if (!hideHand && seat !== s.shown.p) handEl.append(...hand.map(cardEl));
          } else if (hideHand) {
            handEl.className = 'tp-hand';
            handEl.replaceChildren();
          } else {
            const freshCards = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
            handEl.className = 'tp-hand' + (canActNow && s.ph === 'play' ? ' mine' : '');
            handEl.setAttribute('aria-label', T('Your cards', 'Jouw kaarten'));
            handEl.replaceChildren(...hand.map((c) => {
              const e = cardEl(c);
              if (playable.has(c)) { e.classList.add('ok'); e.tabIndex = 0; e.setAttribute('role', 'button'); }
              if (freshCards.has(c) && !reduced) { e.classList.add('new'); e.style.animationDelay = [...freshCards].indexOf(c) * 0.07 + 's'; }
              const act = () => { if (playable.has(c)) doMove({ c }); };
              e.onclick = act;
              e.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } };
              return e;
            }));
            shownHand = hand; shownSeat = seat;
          }

          // buttons
          const btns = [];
          const b = (label, m, primary) => h('button', { class: 'btn sm' + (primary ? ' primary' : ''), onclick: () => doMove(m) }, label);
          if (canActNow) {
            if (s.ph === 'wash') {
              if (legal.some((m) => m.w === 'w')) btns.push(b(T('White laundry', 'Witte was'), { w: 'w' }, isWhite(hand)));
              if (legal.some((m) => m.w === 'v')) btns.push(b(T('Dirty laundry', 'Vuile was'), { w: 'v' }, !isWhite(hand) && isDirty(hand)));
              btns.push(b(T('Keep my cards', 'Kaarten houden'), { k: 1 }, !isWhite(hand) && !isDirty(hand)));
            } else if (s.ph === 'check') {
              btns.push(b(T('Challenge', 'Controleren'), { ch: 1 }), b(T('Trust it', 'Vertrouwen'), { ok: 1 }, true));
            } else if (s.ph === 'resp') {
              btns.push(b(T('Go along', 'Meegaan') + ' (' + s.stake + ')', { go: 1 }, true), b(T('Fold', 'Passen') + ' (+' + (s.stake - 1) + ')', { f: 1 }));
              if (legal.some((m) => m.t)) btns.push(b(T('Knock over', 'Overtoepen') + ' (' + (s.stake + 1) + ')', { t: 1 }));
            } else if (legal.some((m) => m.t)) btns.push(b(T('Knock', 'Toep') + ' (' + (s.stake + 1) + ')', { t: 1 }));
          }
          actions.replaceChildren(...btns);
          renderNote(textLines, over ? null : canActNow ? todo(s, hand, info) : s.ph === 'check' && seatOf(info) == null && !info.replay ? null : h('span', null, h('b', null, info.players[s.turn].name), s.ph === 'resp' ? T(' decides on the knock.', ' beslist over de toep.') : s.ph === 'wash' ? T(' looks at the laundry.', ' kijkt naar de was.') : s.ph === 'check' ? T(' decides on the laundry.', ' beslist over de was.') : T('\'s turn.', ' is aan zet.')));
        }
        function renderNote(textLines, extra) {
          const kids = textLines.map((t, i) => h('div', { class: i < textLines.length - 1 ? 'old' : '' }, t));
          if (extra) kids.push(h('div', null, typeof extra === 'string' ? h('b', null, extra) : extra));
          note.replaceChildren(...kids);
        }
        api.ctx.cleanup(() => clearTimeout(coverTimer));
        // keys: K knocks / goes along / challenges, F folds / trusts / keeps (also X and Y on a controller)
        const key = (want) => () => {
          const s = api.state;
          if (!canActNow) return false;
          const m = want === 'k'
            ? (s.ph === 'play' ? { t: 1 } : s.ph === 'resp' ? { go: 1 } : s.ph === 'check' ? { ch: 1 } : null)
            : (s.ph === 'resp' ? { f: 1 } : s.ph === 'check' ? { ok: 1 } : s.ph === 'wash' ? { k: 1 } : null);
          return m ? doMove(m) : false;
        };
        api.ctx.input.on('secondary', key('k'), { keys: { k: 'secondary', K: 'secondary' } });
        api.ctx.input.on('tertiary', key('f'), { keys: { f: 'tertiary', F: 'tertiary' } });

        return {
          render(s, info) {
            lastInfo = info;
            if (prevS !== s && s.log) {
              follow(s, info);
              const said = s.log.map(describe).filter(Boolean);
              if (said.length) { lines.push(...said); if (lines.length > 12) lines.splice(0, lines.length - 12); live.textContent = said.join(' '); }
              if (!reduced && s.log.some((L) => L.a === 'toep')) { table.classList.remove('knock'); void table.offsetWidth; table.classList.add('knock'); api.ctx.vibrate && api.ctx.vibrate(30); }
              // pause before the next computer move, so a trick or a deal can be seen
              const pace = api.ctx.tune('pace');
              const ev = new Set(s.log.map((L) => L.a));
              hold = Math.round((ev.has('win') || ev.has('over') ? 2200 : ev.has('trick') ? 1100 : ev.has('check') ? 1600 : ev.has('toep') ? 500 : 0) * pace);
            }
            if (info.over) final = { s, info };
            draw();
            prevS = s;
          },
        };
      },
    },
  });
  game.rules = rules; // for tests and tools
  game.think = think;

  /* Custom finish (data for levels and achievements), a pause after each trick, and playing against 2 to 5
     computers. The engine only knows one opponent against the computer; with more computers the game starts as
     'together' with computer players, and here the result is viewed from the player's side again. */
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾'], ['Dobbel', '🎲'], ['Bliep', '📟']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#2E9C9A'];
  const mount0 = game.mount;
  function crowd(root, c, ctx, cpus, lvl) {
    const me = App.profile.active();
    const colors = RIVALS.filter((x) => x.toLowerCase() !== String(me.color || '').toLowerCase());
    c.players = [{ name: me.name, avatar: me.avatar, color: me.color, local: true }]
      .concat(CPU.slice(0, cpus).map(([name, avatar], i) => ({ name, avatar, color: colors[i % colors.length], ai: true })));
    c.__crowd = lvl;
    cpuLevel = lvl;
    let mounting = true;
    Object.defineProperty(c, 'mode', { get: () => (mounting ? 'local' : ctx.mode), configurable: true });
    try { return mount0.call(game, root, c); } finally { mounting = false; }
  }
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    // the engine waits before every computer move with ctx.timeout: add the pause the view asked for
    c.timeout = (fn, ms) => { const extra = hold; hold = 0; return ctx.timeout(fn, ms + extra); };
    c.finish = (o) => {
      o = Object.assign({}, o);
      const data = collect(ctx, final);
      if (c.__crowd != null) {
        const w = o.winnerPlayer;
        o.win = !!(w && !w.ai);
        o.title = o.win ? T('You won!', 'Gewonnen!') : w ? w.name + T(' wins', ' wint') : T('Game over', 'Afgelopen');
        o.text = '';
        o.options = Object.assign({}, o.options, { ai: String(c.__crowd), cpus: c.players.length - 1 });
        if (o.win && !ctx.sandbox) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    if (ctx.mode === 'level') {
      const cpus = +ctx.option('cpus', 1);
      if (cpus > 1) return crowd(root, c, ctx, Math.min(5, cpus), +ctx.option('ai', '1'));
    }
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // extra choice on the start screen: against 2 to 5 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const n = Math.max(2, Math.min(5, +ctx.setting('cpus', 3) || 3));
        const pick = ctx.seg([[2, '2'], [3, '3'], [4, '4'], [5, '5']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers', 'Computers'), pick]]), btn);
      }
    }
    return out;
  };
})();
