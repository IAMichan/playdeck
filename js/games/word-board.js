/* Word Board: a crossword turn game for two players on its own 11×11 board.
   Moves (small and JSON-serializable):
     { w: [[r, c, 'a'], ...] }  place letters; an upper-case letter is a blank that counts as that letter
     { x: 'ab?' }               swap letters (from the rack, ? = blank)
     { pass: true }             pass
   The bag is shuffled with the seeded rng in setup; after that everything is deterministic (apply is pure),
   so a match can be restored by replaying the moves.
   The move space is open: rules.valid(state, move) checks a move, rules.moves() only returns
   [{ pass: true }] while the game is running (and [] once it is over).
   Language: every match has a content language (state.lang, 'en' or 'nl') that decides the dictionary,
   the letter bag and the letter values. setup() takes it from options.lang (the creator's language,
   carried by online/nearby/async sessions) and falls back to the app language. */
(function () {
  const T = App.T;
  // Dictionaries (3 to 7 letters) in js/data/, shared with Word Duel and listed in `data` below, so the loader loads
  // them first: Dutch, and for English the common and the rarer words together (public-domain ENABLE list,
  // family-friendly). Sorted and front-coded: digit = number of letters shared with the previous word.
  const DATA = App.DATA || {};
  function decode(D) {
    const out = []; let prev = '', i = 0;
    while (i < D.length) {
      const p = D.charCodeAt(i++) - 48; let j = i;
      while (j < D.length && D.charCodeAt(j) > 57) j++;
      prev = prev.slice(0, p) + D.slice(i, j); out.push(prev); i = j;
    }
    return out;
  }

  /* ---------- per language: dictionary, letter distribution and values ---------- */
  // Own letter distributions (90 tiles each) and values. ? = blank.
  const LANGS = {
    nl: {
      dict: () => [DATA['dict-nl']],
      // Common Dutch two-letter words.
      two: 'af al au de ei en er ex ga ik in is ja je la ma me na nu of oh om op os pa te ui uw we ze zo',
      bag: { e: 15, n: 8, a: 7, o: 6, i: 5, t: 5, r: 5, d: 4, s: 4, l: 3, g: 3, k: 3, u: 3, m: 2, v: 2, h: 2, b: 2, p: 2, w: 2, j: 2, z: 1, c: 1, f: 1, '?': 2 },
      val: { a: 1, d: 1, e: 1, i: 1, n: 1, o: 1, r: 1, t: 1, k: 2, l: 2, s: 2, u: 2, b: 3, g: 3, h: 3, m: 3, p: 4, v: 4, w: 4, j: 5, z: 5, f: 6, c: 7, '?': 0 },
    },
    en: {
      dict: () => [DATA['dict-en'], DATA['dict-en-x']],
      // Common English two-letter words.
      two: 'ad ah am an as at aw ax be by do eh ex go ha he hi hm if in is it me my no of oh ok on or ow ox pa pi so to uh um up us we ya ye yo',
      bag: { e: 12, a: 7, t: 7, i: 6, o: 6, r: 6, n: 5, s: 5, l: 4, d: 3, u: 3, h: 2, c: 2, m: 2, g: 2, p: 2, b: 2, y: 2, f: 2, w: 2, k: 1, v: 1, j: 1, x: 1, q: 1, z: 1, '?': 2 },
      val: { a: 1, e: 1, i: 1, n: 1, o: 1, r: 1, s: 1, t: 1, d: 2, l: 2, u: 2, c: 3, g: 3, h: 3, m: 3, p: 3, b: 4, f: 4, w: 4, y: 4, k: 5, v: 5, j: 7, x: 7, q: 8, z: 8, '?': 0 },
    },
  };
  const langOf = (code) => (LANGS[code] ? code : LANGS[App.lang] ? App.lang : 'en');
  /** Language data, with the word set and the words per length built on first use. */
  function lang(code) {
    const L = LANGS[langOf(code)];
    if (!L.set) {
      L.set = new Set(L.dict().flatMap(decode));
      L.two.split(' ').forEach((w) => L.set.add(w));
      L.bylen = {};
      for (const w of L.set) (L.bylen[w.length] = L.bylen[w.length] || []).push(w);
    }
    return L;
  }
  const dict = (code) => lang(code).set;

  /* ---------- board ---------- */
  const N = 11, MID = 5, CENTER = MID * N + MID, RACK = 7, BINGO = 50, MAXW = 7, IDLE_END = 6;
  /* Sandbox values (docs/game-contract.md). The rules are pure, so setup() copies them into the state (options.tune, see
     js/core/turnbased.js); a state without them (an older saved match) plays with the defaults. */
  const pct = (v) => v + '%';
  const TUNE = [
    { key: 'bingo', name: T('Full rack bonus', 'Bonus volle rek'), desc: T('Extra points for playing all seven letters in one turn.', 'Extra punten als je alle zeven letters in één beurt legt.'), min: 0, max: 100, step: 5, def: BINGO, restart: true },
    { key: 'bag', name: T('Letters in the bag', 'Letters in de zak'), desc: T('Compared with the normal bag: a shorter or a longer game.', 'Vergeleken met de normale zak: een korter of langer potje.'), min: 50, max: 200, step: 10, def: 100, restart: true, fmt: pct },
    { key: 'idle', name: T('Turns without a word', 'Beurten zonder woord'), desc: T('Passes or swaps in a row that end the game.', 'Keren passen of ruilen op rij waarna het spel stopt.'), min: 2, max: 10, step: 1, def: IDLE_END, restart: true },
  ];
  const bingoOf = (s) => s.bingo ?? BINGO;
  // Own layout, symmetric in every direction. d = 2L, t = 3L, D = 2W, T = 3W, * = start (2W).
  const LAYOUT = ['t..D.T.D..t', '.D..d.d..D.', '..t..d..t..', 'D..d...d..D', '.d..D.D..d.', 'T.d..*..d.T'];
  const BONUS = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const ch = LAYOUT[r <= MID ? r : N - 1 - r][c]; BONUS.push(ch === '.' ? '' : ch); }
  const LM = { d: 2, t: 3 }, WM = { D: 2, T: 3, '*': 2 };
  const BONUS_TXT = { d: '2L', t: '3L', D: '2W', T: '3W' };
  const BONUS_NAME = { d: T('double letter', 'letter dubbel'), t: T('triple letter', 'letter drie keer'), D: T('double word', 'woord dubbel'), T: T('triple word', 'woord drie keer'), '*': T('start, double word', 'start, woord dubbel') };
  const isBlank = (ch) => ch !== ch.toLowerCase();
  const tileVal = (L, ch) => (isBlank(ch) ? 0 : L.val[ch] || 0);
  const rackVal = (L, rack) => rack.reduce((t, ch) => t + (L.val[ch] || 0), 0);

  /** Take letters out of a rack; null if they are not (all) in it. */
  function takeFrom(rack, list) {
    const out = rack.slice();
    for (const ch of list) { const k = out.indexOf(ch); if (k < 0) return null; out.splice(k, 1); }
    return out;
  }
  const needOf = (t) => (isBlank(t[2]) ? '?' : t[2]);
  const isEmpty = (b) => b.every((x) => x == null);

  /** Check and score a play. tiles = [[r, c, ch]], code = content language.
      Returns { err } or { words: [{ w, p }], pts, bingo }. */
  function evalPlay(b, tiles, first, code, bonus = BINGO) {
    if (!tiles.length) return { err: T('Place a tile first', 'Leg eerst een letter') };
    const L = lang(code), DSET = L.set;
    const put = new Map();
    for (const [r, c, ch] of tiles) {
      const i = r * N + c;
      if (b[i] != null || put.has(i)) return { err: T('That square is already taken', 'Dat vakje is al bezet') };
      put.set(i, ch);
    }
    const at = (r, c) => (r < 0 || c < 0 || r >= N || c >= N ? null : put.has(r * N + c) ? put.get(r * N + c) : b[r * N + c]);
    const rows = new Set(tiles.map((t) => t[0])), cols = new Set(tiles.map((t) => t[1]));
    let dir = null; // 0 = horizontal, 1 = vertical, null = a single letter
    if (tiles.length > 1) {
      if (rows.size === 1) dir = 0; else if (cols.size === 1) dir = 1; else return { err: T('Keep your tiles in one row or column', 'Leg alles op één rij of kolom') };
      const fix = dir === 0 ? tiles[0][0] : tiles[0][1], ks = tiles.map((t) => (dir === 0 ? t[1] : t[0]));
      for (let k = Math.min(...ks); k <= Math.max(...ks); k++) if ((dir === 0 ? at(fix, k) : at(k, fix)) == null) return { err: T('There is a gap between your tiles', 'Er zit een gat tussen je letters') };
    }
    const wordAt = (r, c, d) => {
      const dr = d, dc = 1 - d;
      while (at(r - dr, c - dc) != null) { r -= dr; c -= dc; }
      const cells = [];
      while (at(r, c) != null) { cells.push([r, c]); r += dr; c += dc; }
      return cells;
    };
    const found = [];
    if (dir == null) [0, 1].forEach((d) => { const w = wordAt(tiles[0][0], tiles[0][1], d); if (w.length > 1) found.push(w); });
    else {
      found.push(wordAt(tiles[0][0], tiles[0][1], dir));
      for (const [r, c] of tiles) { const w = wordAt(r, c, 1 - dir); if (w.length > 1) found.push(w); }
    }
    if (first) {
      if (!put.has(CENTER)) return { err: T('The first word must cover the star', 'Het eerste woord gaat over de ster') };
      if (!found.length) return { err: T('A word needs at least two letters', 'Een woord heeft minstens twee letters') };
    } else if (!found.length || !found.some((cells) => cells.some(([r, c]) => !put.has(r * N + c)))) return { err: T('Connect to the tiles already on the board', 'Sluit aan op letters die er al liggen') };
    const out = [];
    let pts = 0;
    for (const cells of found) {
      let sum = 0, mul = 1, w = '';
      for (const [r, c] of cells) {
        const i = r * N + c, ch = at(r, c);
        let v = tileVal(L, ch);
        w += ch.toLowerCase();
        if (put.has(i)) { const bo = BONUS[i]; if (LM[bo]) v *= LM[bo]; if (WM[bo]) mul *= WM[bo]; }
        sum += v;
      }
      if (!DSET.has(w)) return { err: w.length > MAXW ? w.toUpperCase() + T(' is too long (max. ' + MAXW + ' letters)', ' is te lang (max. ' + MAXW + ' letters)') : w.toUpperCase() + T(' is not in the dictionary', ' staat niet in het woordenboek'), bad: w };
      out.push({ w, p: sum * mul });
      pts += sum * mul;
    }
    const bingo = tiles.length === RACK;
    if (bingo) pts += bonus;
    return { words: out, pts, bingo };
  }

  function clone(s) {
    return { lang: s.lang, b: s.b.slice(), bag: s.bag.slice(), racks: s.racks.map((r) => r.slice()), sc: s.sc.slice(), turn: s.turn, idle: s.idle, over: s.over, rest: s.rest, log: s.log, top: s.top.slice(), bingos: s.bingos.slice(), plays: s.plays, bingo: s.bingo, idleEnd: s.idleEnd };
  }
  function refill(s, p) { while (s.racks[p].length < RACK && s.bag.length) s.racks[p].push(s.bag.pop()); }
  function finish(s) {
    const L = lang(s.lang);
    s.over = true;
    s.rest = s.racks.map((r) => rackVal(L, r));
    // whoever went out (empty rack, empty bag) also gets the value of the letters the others have left
    const total = s.rest.reduce((a, v) => a + v, 0);
    s.sc = s.sc.map((v, i) => v - s.rest[i] + (!s.racks[i].length && !s.bag.length ? total : 0));
  }
  const okTile = (t) => Array.isArray(t) && t.length === 3 && Number.isInteger(t[0]) && Number.isInteger(t[1]) && t[0] >= 0 && t[0] < N && t[1] >= 0 && t[1] < N && typeof t[2] === 'string' && /^[a-zA-Z]$/.test(t[2]);

  const rules = {
    setup(rng, options) {
      const code = langOf(options && options.lang), BAG = LANGS[code].bag;
      const tu = (options && options.tune) || {}, bagPct = tu.bag ?? 100; // at 100% every letter as often as in BAG
      const bag = [];
      for (const ch of Object.keys(BAG)) for (let k = 0, n = Math.max(1, Math.round((BAG[ch] * bagPct) / 100)); k < n; k++) bag.push(ch);
      rng.shuffle(bag);
      const racks = [[], []];
      for (let k = 0; k < RACK; k++) for (let p = 0; p < 2; p++) racks[p].push(bag.pop());
      return { lang: code, b: Array(N * N).fill(null), bag, racks, sc: [0, 0], turn: 0, idle: 0, over: false, rest: null, log: null, top: [0, 0], bingos: [0, 0], plays: 0,
        bingo: tu.bingo ?? BINGO, idleEnd: tu.idle ?? IDLE_END };
    },
    moves: (s) => (s.over ? [] : [{ pass: true }]),
    /** Is this move allowed? For own moves and the opponent's moves (open move space). */
    valid(s, m) {
      if (!s || s.over || !m || typeof m !== 'object' || Object.keys(m).length !== 1) return false;
      if (m.pass === true) return true;
      const rack = s.racks[s.turn];
      if (typeof m.x === 'string') return s.bag.length >= RACK && m.x.length >= 1 && m.x.length <= RACK && /^[a-z?]+$/.test(m.x) && !!takeFrom(rack, m.x.split(''));
      if (Array.isArray(m.w)) {
        if (!m.w.length || m.w.length > RACK || !m.w.every(okTile)) return false;
        const tiles = m.w.map((t) => [t[0], t[1], isBlank(t[2]) ? t[2].toUpperCase() : t[2]]);
        if (!takeFrom(rack, tiles.map(needOf))) return false;
        return !evalPlay(s.b, tiles, isEmpty(s.b), s.lang, bingoOf(s)).err;
      }
      return false;
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      if (m.w) {
        const ev = evalPlay(s.b, m.w, isEmpty(s.b), s.lang, bingoOf(s));
        for (const [r, c, ch] of m.w) s.b[r * N + c] = ch;
        s.racks[p] = takeFrom(s.racks[p], m.w.map(needOf)) || s.racks[p];
        refill(s, p);
        const pts = ev.pts || 0;
        s.sc[p] += pts;
        s.top[p] = Math.max(s.top[p], pts);
        if (ev.bingo) s.bingos[p]++;
        s.idle = 0; s.plays++;
        s.log = { p, a: 'w', words: ev.words || [], pts, bingo: !!ev.bingo, cells: m.w.map((t) => t[0] * N + t[1]) };
        if (!s.bag.length && !s.racks[p].length) finish(s);
      } else if (m.x) {
        const back = m.x.split('');
        s.racks[p] = takeFrom(s.racks[p], back) || s.racks[p];
        refill(s, p);
        s.bag = back.concat(s.bag); // returned letters go to the bottom of the bag
        s.idle++;
        s.log = { p, a: 'x', n: back.length };
      } else {
        s.idle++;
        s.log = { p, a: 'pass' };
      }
      if (!s.over && s.idle >= (s.idleEnd || IDLE_END)) finish(s);
      s.turn = 1 - p;
      return s;
    },
    result(s) {
      if (!s.over) return null;
      return { winner: s.sc[0] > s.sc[1] ? 0 : s.sc[1] > s.sc[0] ? 1 : -1 };
    },
    score: (s, i) => s.sc[i],
    ai(s, level, rng) {
      if (s.over) return null;
      level = level == null ? 1 : +level;
      const VAL = lang(s.lang).val;
      const plays = findPlays(s, [150, 500, 900][level] || 500, rng);
      const rack = s.racks[s.turn];
      if (plays.length) {
        if (level === 0) {
          // easy: often a random, weaker move
          plays.sort((a, b) => b.pts - a.pts);
          if (rng.chance(0.65)) return rng.pick(plays.slice(Math.floor(plays.length / 2))).m;
          return rng.pick(plays.slice(0, Math.max(1, Math.ceil(plays.length / 4)))).m;
        }
        let best = null, bv = -Infinity;
        for (const pl of plays) {
          let v = pl.pts;
          if (pl.blanks && pl.pts < 30) v -= 7 * pl.blanks; // don't waste a blank
          if (level === 1) v += rng.next() * 5;
          else {
            v += rng.next() * 0.5;
            if (s.bag.length) {
              // keep a rack with a good mix of vowels and consonants
              const left = takeFrom(rack, pl.m.w.map(needOf)) || [];
              const vow = left.filter((ch) => 'aeiou'.includes(ch)).length, con = left.filter((ch) => ch !== '?' && !'aeiou'.includes(ch)).length;
              v -= Math.abs(vow - con) * 1.2;
              v -= left.filter((ch) => VAL[ch] >= 5).length * 2;
            } else v += pl.n * 2; // endgame: empty the rack
          }
          if (v > bv) { bv = v; best = pl; }
        }
        return best.m;
      }
      if (s.bag.length >= RACK) {
        // nothing found: swap awkward letters (high value and duplicates), keep blanks
        const seen = {}, out = [];
        for (const ch of rack) {
          if (ch === '?') continue;
          seen[ch] = (seen[ch] || 0) + 1;
          if (VAL[ch] >= 3 || seen[ch] > (ch === 'e' ? 2 : 1)) out.push(ch);
        }
        const x = out.length ? out : rack.filter((ch) => ch !== '?');
        if (x.length) return { x: x.join('') };
      }
      return { pass: true };
    },
  };

  /** Find plays: per row and column every stretch of 2 to 7 squares that connects, and try words
      from the dictionary that fit the fixed letters, the rack and the cross words. */
  function findPlays(s, budget, rng) {
    const L = lang(s.lang), DSET = L.set, BYLEN = L.bylen;
    const t0 = performance.now(), b = s.b, rack = s.racks[s.turn];
    const have = {};
    let blanks = 0;
    for (const ch of rack) { if (ch === '?') blanks++; else have[ch] = (have[ch] || 0) + 1; }
    // words per length, grouped by the number of letters that do not come from the rack
    const lists = {};
    for (let Ln = 2; Ln <= MAXW; Ln++) {
      lists[Ln] = [];
      for (const w of BYLEN[Ln] || []) {
        const k = {};
        let miss = 0;
        for (const ch of w) { k[ch] = (k[ch] || 0) + 1; if (k[ch] > (have[ch] || 0)) miss++; }
        (lists[Ln][miss] = lists[Ln][miss] || []).push(w);
      }
    }
    const first = isEmpty(b);
    const at = (r, c) => (r < 0 || c < 0 || r >= N || c >= N ? null : b[r * N + c]);
    const ABC = 'abcdefghijklmnopqrstuvwxyz';
    // cross-check per empty square: which letters may go there, given the letters perpendicular to it
    const cross = [0, 1].map((d) => {
      const pr = 1 - d, pc = d; // perpendicular to direction d
      const out = new Array(N * N).fill(null);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (b[r * N + c] != null) continue;
        let before = '', after = '', rr = r - pr, cc = c - pc;
        while (at(rr, cc) != null) { before = at(rr, cc).toLowerCase() + before; rr -= pr; cc -= pc; }
        rr = r + pr; cc = c + pc;
        while (at(rr, cc) != null) { after += at(rr, cc).toLowerCase(); rr += pr; cc += pc; }
        if (!before && !after) continue;
        const ok = new Set();
        for (const ch of ABC) if (DSET.has(before + ch + after)) ok.add(ch);
        out[r * N + c] = ok;
      }
      return out;
    });
    const segs = [];
    for (let d = 0; d < 2; d++) for (let line = 0; line < N; line++) for (let st = 0; st < N; st++) {
      const cell = (k) => (d === 0 ? line * N + k : k * N + line);
      if (st > 0 && b[cell(st - 1)] != null) continue;
      for (let Ln = 2; Ln <= MAXW && st + Ln <= N; Ln++) {
        if (st + Ln < N && b[cell(st + Ln)] != null) continue;
        const idx = [];
        for (let k = st; k < st + Ln; k++) idx.push(cell(k));
        segs.push({ d, idx });
      }
    }
    rng.shuffle(segs);
    const out = [];
    for (let si = 0; si < segs.length; si++) {
      if (performance.now() - t0 > budget) break;
      const { d, idx } = segs[si], Ln = idx.length, cr = cross[d];
      const pat = [];
      let fixed = 0, empties = 0, anchor = false, dead = false;
      for (const i of idx) {
        const v = b[i];
        if (v != null) { pat.push(v.toLowerCase()); fixed++; anchor = true; continue; }
        pat.push(null); empties++;
        if (cr[i]) { if (!cr[i].size) { dead = true; break; } anchor = true; }
        if (first && i === CENTER) anchor = true;
      }
      if (dead || !empties || !anchor || empties > rack.length) continue;
      const maxMiss = Math.min(Ln, fixed + blanks);
      for (let m = 0; m <= maxMiss; m++) {
        const ws = lists[Ln][m];
        if (!ws) continue;
        for (let wi = 0; wi < ws.length; wi++) {
          if ((wi & 1023) === 1023 && performance.now() - t0 > budget) return out;
          const w = ws[wi];
          let ok = true, bl = 0;
          const use = {}, tiles = [];
          for (let k = 0; k < Ln; k++) {
            const ch = w[k];
            if (pat[k] != null) { if (pat[k] !== ch) { ok = false; break; } continue; }
            const cs = cr[idx[k]];
            if (cs && !cs.has(ch)) { ok = false; break; }
            use[ch] = (use[ch] || 0) + 1;
            const r = Math.floor(idx[k] / N), c = idx[k] % N;
            if (use[ch] > (have[ch] || 0)) { if (++bl > blanks) { ok = false; break; } tiles.push([r, c, ch.toUpperCase()]); }
            else tiles.push([r, c, ch]);
          }
          if (!ok) continue;
          const ev = evalPlay(b, tiles, first, s.lang, bingoOf(s));
          if (ev.err) continue;
          out.push({ m: { w: tiles }, pts: ev.pts, blanks: bl, n: tiles.length });
        }
      }
    }
    return out;
  }

  /* ---------- extra facts for achievements ---------- */
  let final = null; // { s, info } of the last finished match
  const seatOf = (info) => {
    if (info.localSeat != null) return info.localSeat;
    const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
    return hs.length === 1 ? hs[0] : null;
  };
  function collect() {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, best: Math.max(...s.sc) };
    return { vsAI, won: r.winner === me, score: s.sc[me], top: s.top[me], bingos: s.bingos[me] };
  }

  // The help text shows the letters of the app language.
  const HELP_L = LANGS[langOf(App.lang)];
  const valueText = () => {
    const by = {};
    Object.keys(HELP_L.val).filter((ch) => ch !== '?').forEach((ch) => (by[HELP_L.val[ch]] = by[HELP_L.val[ch]] || []).push(ch.toUpperCase()));
    return Object.keys(by).sort((a, b) => a - b).map((v) => '<b>' + v + '</b>: ' + by[v].join(', ')).join(' · ');
  };
  const TOTAL = Object.values(HELP_L.bag).reduce((a, b) => a + b, 0);

  const game = App.registerBoardGame({
    data: ['dict-nl', 'dict-en', 'dict-en-x'],
    undo: false,
    id: 'word-board', name: T('Word Board', 'Woordbord'), cat: 'words',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the full rack bonus, the number of letters, and when the game stops.', 'Zandbak: speel met de bonus voor een volle rek, het aantal letters en wanneer het spel stopt.') }, { by: 'IAMichan', date: '2026-12-12', what: T('Using all 7 tiles scores 50; going out wins the other\'s leftover tiles; the game ends after 6 turns without a word.', 'Alle 7 stenen leveren 50 op; wie uitgaat krijgt de resterende stenen van de ander; het spel eindigt na 6 beurten zonder woord.') }],
    tune: TUNE,
    desc: T('Place letters on the board and cross words with your opponent.', 'Leg letters op het bord en kruis woorden met je tegenstander.'),
    tags: T('words letters crossword board game tiles rack scrabble wordfeud', 'woorden letters kruiswoord bordspel tegels rek scrabble wordfeud'),
    badge: T('New', 'Nieuw'),
    players: { min: 2, max: 2 },
    icon: '<rect x="3" y="9" width="6" height="6" rx="1.2"/><rect x="9" y="9" width="6" height="6" rx="1.2"/><rect x="15" y="9" width="6" height="6" rx="1.2"/><rect x="9" y="3" width="6" height="6" rx="1.2"/><rect x="9" y="15" width="6" height="6" rx="1.2"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
      + '<ellipse cx="24" cy="41.2" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>'
      + '<rect x="7" y="7" width="34" height="33" rx="3" fill="#F6EBD3" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<rect x="8" y="8" width="7.5" height="7.5" fill="#E8A29C"/><rect x="32.5" y="8" width="7.5" height="7.5" fill="#E8A29C"/><rect x="8" y="31.5" width="7.5" height="7.5" fill="#E8A29C"/><rect x="32.5" y="31.5" width="7.5" height="7.5" fill="#E8A29C"/>'
      + '<path d="M15.5 8v31M24 8v31M32.5 8v31M8 15.5h32M8 23.5h32M8 31.5h32" stroke="rgba(35,31,42,.16)" stroke-width="1"/>'
      + [[8.6, 16.1], [17.1, 16.1], [25.6, 16.1], [17.1, 24.1], [17.1, 32.1]].map(([x, y]) => '<rect x="' + x + '" y="' + (y - 1.4) + '" width="6.8" height="6.8" rx="1.3" fill="#EBC48E" stroke="#231F2A" stroke-width="1.5"/>').join('')
      + '<path d="M9.9 16.6l1 4 1-2.6 1 2.6 1-4M28.2 16.6v4h1.4a1 1 0 0 0 0-2h-1.4 1.2a1 1 0 0 0 0-2z" fill="none" stroke="#231F2A" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<circle cx="20.5" cy="18.6" r="1.8" fill="none" stroke="#231F2A" stroke-width="1.1"/><circle cx="20.5" cy="26.6" r="1.8" fill="none" stroke="#231F2A" stroke-width="1.1"/>'
      + '<path d="M19.4 32.6v4M19.4 32.6h1.4a1 1 0 0 1 0 2h-1.4M20.6 34.6l1 2" fill="none" stroke="#231F2A" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M10 9.6h3" stroke="rgba(255,255,255,.55)" stroke-width="1.4" stroke-linecap="round"/>',
    help: T('<p>Take turns placing letters on the board to form words that cross each other. Whoever has the most points at the end wins.</p>'
      + '<h3>A turn</h3><ul>'
      + '<li><b>Place</b>: put one or more letters from your rack in a single row or column, without gaps. They must connect to letters already on the board. The first word goes over the star in the middle.</li>'
      + '<li>Every word you make this way, across or down, must be in the dictionary. Words have <b>2 to 7 letters</b>; longer words are not possible.</li>'
      + '<li><b>Swap</b>: put letters back in the bag and draw new ones. Allowed as long as there are at least 7 letters in the bag.</li>'
      + '<li><b>Pass</b>: you skip your turn.</li></ul>'
      + '<h3>Points</h3><ul>'
      + '<li>The small number on a tile is its value: ' + valueText() + '. The bag holds ' + TOTAL + ' letters, ' + HELP_L.bag['?'] + ' of them blank. A blank can be any letter you choose, but scores 0 points.</li>'
      + '<li>Coloured squares only count in the turn you place a letter on them: <b>2L</b> and <b>3L</b> count that letter 2 or 3 times, <b>2W</b> and <b>3W</b> the whole word. The star counts as 2W.</li>'
      + '<li>Place all seven letters in one turn and you get <b>' + BINGO + ' bonus points</b>.</li></ul>'
      + '<h3>The end</h3><p>The game ends when the bag is empty and someone has played all their letters, or after six turns in a row without a word (passes or swaps). The value of your leftover letters is subtracted from your score; a player who played all their letters gets the value of the opponent\'s leftover letters added.</p>'
      + '<h3>Controls</h3><p>Tap a letter in your rack and then a square, or drag it there. Tap a placed letter to take it back. With the keyboard: use the arrow keys to go to a square and type a letter; Backspace takes back the last one, Escape all of them.</p>'
      + '<p>Playing together on one device, you pass the device on after your turn; your letters stay hidden until you show them yourself.</p>'
      + '<p>The language of the words is the language of the player who starts the game.</p>',
    '<p>Leg om de beurt letters op het bord en vorm woorden die elkaar kruisen. Wie aan het eind de meeste punten heeft, wint.</p>'
      + '<h3>Een beurt</h3><ul>'
      + '<li><b>Leggen</b>: leg een of meer letters uit je rek op één rij of één kolom, zonder gaten. Ze sluiten aan op letters die er al liggen. Het eerste woord gaat over de ster in het midden.</li>'
      + '<li>Elk woord dat zo ontstaat, ook dwars, moet in het woordenboek staan. Woorden hebben <b>2 tot 7 letters</b>; langere woorden kunnen niet.</li>'
      + '<li><b>Ruilen</b>: leg letters terug in de zak en pak nieuwe. Kan zolang er minstens 7 letters in de zak zitten.</li>'
      + '<li><b>Passen</b>: je slaat je beurt over.</li></ul>'
      + '<h3>Punten</h3><ul>'
      + '<li>Het cijfertje op een tegel is de waarde: ' + valueText() + '. De zak heeft ' + TOTAL + ' letters, waarvan ' + HELP_L.bag['?'] + ' blanco. Een blanco is elke letter die je kiest, maar telt 0 punten.</li>'
      + '<li>Gekleurde vakjes tellen alleen in de beurt dat je er een letter op legt: <b>2L</b> en <b>3L</b> tellen die letter 2 of 3 keer, <b>2W</b> en <b>3W</b> het hele woord. De ster telt als 2W.</li>'
      + '<li>Leg je alle zeven letters in één beurt, dan krijg je <b>' + BINGO + ' punten</b> extra.</li></ul>'
      + '<h3>Einde</h3><p>Het spel stopt als de zak leeg is en iemand al zijn letters heeft gelegd, of na zes beurten op rij zonder woord (passen of ruilen). De waarde van je overgebleven letters gaat van je score af; wie al zijn letters heeft gelegd, krijgt de waarde van de restletters van de tegenstander erbij.</p>'
      + '<h3>Bediening</h3><p>Tik een letter in je rek en dan een vakje, of sleep hem erheen. Tik een neergelegde letter om hem terug te nemen. Met het toetsenbord: ga met de pijltjes naar een vakje en typ een letter; Backspace neemt de laatste terug, Escape alles.</p>'
      + '<p>Samen op één toestel geef je het toestel na je beurt door; je letters blijven verborgen tot je ze zelf toont.</p>'
      + '<p>De taal van de woorden is die van de speler die het potje begint.</p>'),
    controls: [
      { keys: 'Arrows', do: T('Choose a square', 'Kies een vakje') },
      { keys: 'A-Z', touch: T('Tap a letter and a square, or drag it', 'Tik op een letter en een vakje, of sleep hem'), do: T('Place a letter from your rack', 'Een letter uit je rek leggen') },
      { keys: 'Backspace', touch: T('Tap a placed letter', 'Tik op een neergelegde letter'), do: T('Take back a placed letter', 'Een neergelegde letter terugnemen') },
      { keys: 'Esc', touch: T('Tap Recall', 'Tik op Terug'), do: T('Take back all placed letters', 'Alle neergelegde letters terugnemen') },
      { keys: 'Tab', do: T('Move to the buttons and the rack', 'Naar de knoppen en het rek') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Play', 'Tik op Leggen'), do: T('Play your word', 'Je woord leggen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Swap or Pass', 'Tik op Ruilen of Passen'), do: T('Swap letters or skip your turn', 'Letters ruilen of je beurt overslaan') },
    ],
    achievements: [
      { id: 'fullrack', name: T('Full Rack', 'Volle rek'), desc: T('Play all seven letters in one turn.', 'Leg alle zeven letters in één beurt.'), icon: 'starFill', test: (e) => !!(e.data && e.data.bingos > 0) },
      { id: 'directhit', name: T('Direct Hit', 'Voltreffer'), desc: T('Score 50 points or more in one turn.', 'Scoor 50 punten of meer met één beurt.'), icon: 'bolt', test: (e) => !!(e.data && e.data.top >= 50) },
      { id: 'builder', name: T('Word Builder', 'Woordenbouwer'), desc: T('Get 300 points or more in one game.', 'Haal 300 punten of meer in één potje.'), icon: 'trophy', test: (e) => !!(e.data && e.data.score >= 300) },
      { id: 'master', name: T('Board Master', 'Bordmeester'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .wb { width: 100%; max-width: 480px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; }
    .wb-top { width: 100%; display: flex; align-items: flex-start; gap: 8px; font-size: 13px; color: var(--ink-2); min-height: 24px; }
    .wb-bag { flex: none; display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 99px; background: var(--surface-2); border: 1px solid var(--line); font-weight: 650; font-variant-numeric: tabular-nums; color: var(--ink-2); }
    .wb-last { flex: 1; min-width: 0; line-height: 1.35; padding-top: 3px; }
    .wb-last b { color: var(--ink); }
    .wb-board { width: 100%; aspect-ratio: 1; display: grid; grid-template-columns: repeat(11, minmax(0, 1fr)); grid-template-rows: repeat(11, minmax(0, 1fr)); gap: 2px; padding: 5px; border-radius: 12px;
      background: var(--p-wood-d); border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow); box-sizing: border-box; }
    .wb-cell { position: relative; min-width: 0; min-height: 0; padding: 0; border: 0; border-radius: 3px; background: var(--p-cream); color: var(--ill-ink); display: grid; place-items: center; cursor: pointer; font: inherit; overflow: visible; }
    .wb-cell.b-d { background: color-mix(in srgb, var(--p-teal) 38%, var(--p-cream)); }
    .wb-cell.b-t { background: color-mix(in srgb, var(--p-blue) 62%, var(--p-cream)); }
    .wb-cell.b-D, .wb-cell.b-s { background: color-mix(in srgb, var(--p-yellow) 70%, var(--p-cream)); }
    .wb-cell.b-T { background: color-mix(in srgb, var(--p-red) 68%, var(--p-cream)); }
    .wb-cell .wb-lb { font-size: clamp(7px, 2.1vw, 10px); font-weight: 750; letter-spacing: -.02em; opacity: .78; pointer-events: none; }
    .wb-cell.b-t .wb-lb, .wb-cell.b-T .wb-lb { color: var(--p-paper); opacity: .95; }
    .wb-cell .wb-st { width: 70%; height: 70%; pointer-events: none; }
    .wb-cell:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; z-index: 2; }
    .wb-cell.drop { box-shadow: inset 0 0 0 2px var(--ill-ink); }
    .wb-t { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 4px; border: 1.5px solid var(--ill-ink); color: #231F2A; font-weight: 800; text-transform: uppercase; line-height: 1;
      font-size: clamp(12px, 3.9vw, 19px); box-shadow: 0 2px 0 rgba(35,31,42,.45), inset 0 1.5px 0 rgba(255,255,255,.45); pointer-events: none;
      background-color: #F3DDB0; background-image: repeating-linear-gradient(100deg, rgba(168,116,63,.10) 0 2px, transparent 2px 7px); }
    .wb-t small { position: absolute; right: 1.5px; bottom: 0; font-size: clamp(6px, 1.8vw, 9px); font-weight: 700; }
    .wb-t.bl { color: #6B6372; font-style: italic; }
    .wb-t.new { background-color: #DDEBC4; }
    .wb-t.pend { background-color: var(--p-yellow); animation: wb-in .16s var(--ease); }
    .wb-cell.c0 .wb-pop { left: 0; --x: 0; } .wb-cell.c10 .wb-pop { left: auto; right: 0; --x: 0; }
    .wb-pop { position: absolute; z-index: 3; left: 50%; bottom: 100%; --x: -50%; transform: translateX(var(--x)); padding: 2px 7px; border-radius: 99px; background: var(--ill-ink); color: var(--p-paper); font-size: 12px; font-weight: 750; white-space: nowrap; pointer-events: none; animation: wb-pop 1.8s var(--ease) forwards; }
    .wb-note { font-size: 13.5px; color: var(--muted); text-align: center; min-height: 20px; max-width: 460px; line-height: 1.35; }
    .wb-note b { color: var(--ink); }
    .wb-note .bad { color: var(--p-red); font-weight: 600; }
    .wb-rack { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; width: 100%; max-width: 400px; padding: 8px 8px 11px; border-radius: 12px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow);
      background-color: var(--p-wood-d); background-image: repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 3px, transparent 3px 12px, rgba(0,0,0,.07) 12px 14px, transparent 14px 23px); box-sizing: border-box; }
    .wb-tile { position: relative; aspect-ratio: 1; min-width: 0; padding: 0; border-radius: 8px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 rgba(35,31,42,.6), inset 0 2px 0 rgba(255,255,255,.5); font: inherit; font-size: clamp(18px, 5.4vw, 26px); font-weight: 800; text-transform: uppercase; color: #231F2A; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none;
      background-color: #F3DDB0; background-image: repeating-linear-gradient(100deg, rgba(168,116,63,.12) 0 2px, transparent 2px 9px); transition: transform .12s, box-shadow .12s, opacity .15s; display: grid; place-items: center; }
    .wb-tile small { position: absolute; right: 3px; bottom: 1px; font-size: clamp(8px, 2.3vw, 11px); font-weight: 700; }
    .wb-tile.bl { color: #6B6372; }
    .wb-tile.sel { transform: translateY(-6px); box-shadow: 0 0 0 3px var(--p-yellow), 0 7px 0 rgba(35,31,42,.6); }
    .wb-tile.swap { background-color: #F2B8B0; transform: translateY(-4px); }
    .wb-tile.drag { opacity: .35; }
    .wb-tile:focus-visible { outline: 2px solid var(--p-paper); outline-offset: 2px; }
    .wb-slot { aspect-ratio: 1; border-radius: 8px; border: 2px dashed rgba(255,255,255,.28); }
    .wb-rack.off .wb-tile { cursor: default; }
    .wb-ghost { position: fixed; z-index: 1000; width: 46px; height: 46px; pointer-events: none; transform: translate(-50%, -70%) rotate(-5deg); }
    .wb-actions { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; width: 100%; min-height: 34px; }
    .wb-actions .btn { padding-left: 11px; padding-right: 11px; }
    .wb-cover { width: 100%; max-width: 400px; padding: 18px; border-radius: 16px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; box-sizing: border-box; }
    .wb-cover .av { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-size: 24px; background: var(--surface-2); box-shadow: 0 0 0 3px var(--pc); }
    .wb-cover h3 { margin: 2px 0 0; font-size: 17px; letter-spacing: -.02em; }
    .wb-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    .wb-pick { position: absolute; inset: 0; z-index: 6; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 70%, transparent); border-radius: 12px; }
    .wb-pick > div { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow-lg); padding: 14px; display: flex; flex-direction: column; gap: 10px; align-items: center; max-width: calc(100% - 16px); box-sizing: border-box; }
    .wb-pick b { font-size: 15px; }
    .wb-pick .row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; width: 100%; }
    .wb-pick .row button { min-width: 0; aspect-ratio: 1; width: 38px; max-width: 100%; border-radius: 7px; border: 2px solid var(--ill-ink); background: #F3DDB0; color: #231F2A; font: inherit; font-weight: 800; font-size: 17px; text-transform: uppercase; cursor: pointer; padding: 0; }
    .wb-pick .row button:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; }
    @keyframes wb-in { from { transform: scale(.7); opacity: .3; } }
    @keyframes wb-pop { 0% { opacity: 0; transform: translate(var(--x), 6px); } 15% { opacity: 1; transform: translate(var(--x), 0); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), -8px); } }
    @media (prefers-reduced-motion: reduce) { .wb-t.pend, .wb-pop { animation: none; } }
    @media (max-width: 400px) { .wb-board { gap: 1.5px; padding: 4px; } .wb-rack { gap: 5px; padding: 7px 7px 10px; } .wb-actions .btn { padding-left: 9px; padding-right: 9px; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        dict(api.state && api.state.lang);
        const VAL = () => lang(api.state.lang).val; // letter values of this match's language
        const wrap = h('div', { class: 'wb' });
        const bagEl = h('span', { class: 'wb-bag' });
        const lastEl = h('div', { class: 'wb-last', 'aria-live': 'polite' });
        const board = h('div', { class: 'wb-board', role: 'grid', 'aria-label': T('Game board', 'Speelbord') });
        const note = h('div', { class: 'wb-note', 'aria-live': 'polite' });
        const rackEl = h('div', { class: 'wb-rack', 'aria-label': T('Your letters', 'Jouw letters') });
        const actions = h('div', { class: 'wb-actions' });
        wrap.append(h('div', { class: 'wb-top' }, bagEl, lastEl), board, note, rackEl, actions);
        el.appendChild(wrap);

        const STAR = '<svg class="wb-st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="var(--p-orange)" stroke="var(--ill-ink)" stroke-width="1.6" stroke-linejoin="round"/></svg>';
        let cursor = CENTER;
        const cells = [];
        for (let i = 0; i < N * N; i++) {
          const bo = BONUS[i];
          const b = h('button', { class: 'wb-cell' + (bo ? ' b-' + (bo === '*' ? 's' : bo) : '') + (i % N === 0 ? ' c0' : i % N === N - 1 ? ' c10' : ''), dataset: { i: String(i) }, tabindex: i === CENTER ? '0' : '-1', onclick: () => tapCell(i), onkeydown: (e) => cellKey(e, i), onfocus: () => { cursor = i; } });
          cells.push(b);
          board.appendChild(b);
        }

        let prevS = null, lastInfo = null, seatShown = null;
        let pending = [], sel = null, swap = null, viewer = null, passArm = false, passTimer = null, noClick = 0;
        const orders = {}; // per seat the on-screen order of the rack: { order, rack }

        const name = (i) => lastInfo.players[i].name;
        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        const canAct = () => !!lastInfo && !lastInfo.result && api.myTurn() && seatShown === api.state.turn;
        const disarm = () => { passArm = false; clearTimeout(passTimer); };
        ctx.cleanup(() => { disarm(); document.querySelectorAll('.wb-ghost').forEach((g) => g.remove()); });

        function syncOrder(rack, seat) {
          const o = orders[seat];
          if (!o) { orders[seat] = { order: rack.map((_, k) => k), rack: rack.slice() }; return orders[seat].order; }
          if (o.rack.join('') === rack.join('')) return o.order;
          const taken = new Set(), next = [];
          for (const k of o.order) {
            const j = rack.findIndex((ch, x) => ch === o.rack[k] && !taken.has(x));
            if (j >= 0) { taken.add(j); next.push(j); }
          }
          rack.forEach((_, k) => { if (!taken.has(k)) next.push(k); });
          o.order = next; o.rack = rack.slice();
          return next;
        }

        function describe(s) {
          const L = s.log;
          if (!L) return null;
          if (L.a === 'pass') return [h('b', null, name(L.p)), T(' passes.', ' past.')];
          if (L.a === 'x') return [h('b', null, name(L.p)), T(' swaps ', ' ruilt ') + L.n + (L.n === 1 ? ' letter.' : ' letters.')];
          return [h('b', null, name(L.p)), T(' plays ', ' legt ') + L.words.map((w) => w.w.toUpperCase()).join(', ') + T(' for ', ' voor '), h('b', null, L.pts + T(L.pts === 1 ? ' point' : ' points', ' punten')), L.bingo ? T(' (full rack)', ' (volle rek)') : '', '.'];
        }

        function tileEl(ch, cls) {
          const bl = isBlank(ch);
          return h('span', { class: 'wb-t' + (bl ? ' bl' : '') + (cls ? ' ' + cls : '') }, ch.toUpperCase(), h('small', null, bl ? '' : String(VAL()[ch])));
        }

        function preview() {
          if (!pending.length) return null;
          const s = api.state;
          return evalPlay(s.b, pending.map((p) => [Math.floor(p.i / N), p.i % N, p.ch]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), isEmpty(s.b), s.lang, bingoOf(s));
        }

        function drawBoard(s) {
          const pm = new Map(pending.map((p) => [p.i, p]));
          const lastCells = new Set(s.log && s.log.a === 'w' ? s.log.cells : []);
          const act = canAct();
          cells.forEach((b, i) => {
            const v = s.b[i], p = pm.get(i);
            const key = v ? 'v' + v + (lastCells.has(i) ? '+' : '') : p ? 'p' + p.ch : 'e';
            if (b._k !== key) {
              b._k = key;
              const pop = b.querySelector('.wb-pop');
              if (v) b.replaceChildren(tileEl(v, lastCells.has(i) ? 'new' : ''));
              else if (p) b.replaceChildren(tileEl(p.ch, 'pend'));
              else b.replaceChildren(BONUS[i] === '*' ? h('span', { html: STAR, style: { display: 'contents' } }) : BONUS[i] ? h('span', { class: 'wb-lb' }, BONUS_TXT[BONUS[i]]) : '');
              if (pop) b.appendChild(pop);
              const r = Math.floor(i / N) + 1, c = (i % N) + 1, ch = v || (p && p.ch);
              b.setAttribute('aria-label', T('Row ', 'Rij ') + r + T(', column ', ', kolom ') + c + (ch ? ', ' + ch.toUpperCase() + (p ? T(', placed', ', neergelegd') : '') : BONUS[i] ? ', ' + BONUS_NAME[BONUS[i]] : ''));
            }
            b.classList.toggle('drop', false);
            b.style.cursor = act && !v ? 'pointer' : 'default';
          });
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          rackEl.style.display = 'none';
          actions.replaceChildren(h('div', { class: 'wb-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Pass the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may see the letters now.', 'Alleen ' + p.name + ' mag nu de letters zien.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; draw(); } }, T('Show my letters', 'Toon mijn letters'))));
          seatShown = null;
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          const over = !!info.result;
          const focusK = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.k;
          wrap.querySelectorAll('.wb-pick').forEach((x) => x.remove());
          bagEl.textContent = T('Bag: ', 'Zak: ') + s.bag.length;
          bagEl.title = s.bag.length + T(s.bag.length === 1 ? ' letter in the bag' : ' letters in the bag', ' letters in de zak');
          const d = describe(s);
          lastEl.replaceChildren(...(d || [T('The first word goes over the star.', 'Het eerste woord gaat over de ster.')]));

          // who may see the rack?
          let seat = seatFixed(info);
          if (seat == null) {
            if (over) seat = viewer == null ? s.turn : viewer;
            else if (viewer !== s.turn) { pending = []; sel = null; swap = null; drawBoard(s); note.replaceChildren(h('b', null, name(s.turn)), T("'s turn.", ' is aan zet.')); return cover(s, info); }
            else seat = viewer;
          }
          seatShown = seat;
          rackEl.style.display = '';
          const act = canAct();
          drawBoard(s);

          // rack
          const rack = s.racks[seat], order = syncOrder(rack, seat);
          const used = new Set(pending.map((p) => p.k));
          rackEl.classList.toggle('off', !act && !swap);
          rackEl.setAttribute('aria-label', seat === s.turn || over ? T(name(seat) + "'s letters", 'Letters van ' + name(seat)) : T('Your letters', 'Jouw letters'));
          rackEl.replaceChildren(...order.map((k) => {
            if (used.has(k)) return h('div', { class: 'wb-slot' });
            const ch = rack[k], bl = ch === '?';
            return h('button', {
              class: 'wb-tile' + (bl ? ' bl' : '') + (sel === k ? ' sel' : '') + (swap && swap.has(k) ? ' swap' : ''),
              dataset: { k: String(k) },
              'aria-label': (bl ? T('blank', 'blanco') : ch.toUpperCase() + ', ' + VAL()[ch] + (VAL()[ch] === 1 ? T(' point', ' punt') : T(' points', ' punten'))) + (sel === k ? T(', selected', ', gekozen') : '') + (swap && swap.has(k) ? T(', to swap', ', ruilen') : ''),
              'aria-pressed': sel === k || (swap && swap.has(k)) ? 'true' : 'false',
              onclick: () => tapRack(k),
              onpointerdown: (e) => startDrag(e, k),
            }, bl ? '' : ch, h('small', null, bl ? '' : String(VAL()[ch])));
          }));
          if (focusK != null) { const t = rackEl.querySelector('[data-k="' + focusK + '"]'); if (t) t.focus(); }

          // buttons
          const btns = [];
          if (swap && act) {
            const n = swap.size;
            btns.push(h('button', { class: 'btn sm primary', disabled: !n, onclick: () => doMove({ x: [...swap].map((k) => rack[k]).join('') }) }, ctx.icon('check'), n ? T('Swap ', 'Ruil ') + n + (n === 1 ? ' letter' : ' letters') : T('Swap', 'Ruilen')));
            btns.push(ctx.btn(T('Cancel', 'Annuleren'), () => { swap = null; draw(); }, 'ghost', 'x'));
          } else if (act) {
            const pv = preview();
            btns.push(h('button', { class: 'btn sm primary', disabled: !pv || !!pv.err, onclick: play }, ctx.icon('check'), pv && !pv.err ? T('Play +', 'Leggen +') + pv.pts : T('Play', 'Leggen')));
            if (pending.length) btns.push(ctx.btn(T('Recall', 'Terug'), recall, '', 'undo'));
            btns.push(ctx.btn(T('Shuffle', 'Husselen'), shuffle, '', 'restart'));
            if (!pending.length) {
              const canSwap = s.bag.length >= RACK;
              const sb = ctx.btn(T('Swap', 'Ruilen'), () => { if (!canSwap) return; swap = new Set(); sel = null; draw(); }, '', 'arrowR');
              sb.disabled = !canSwap;
              if (!canSwap) sb.title = T('Only possible with at least 7 letters in the bag', 'Kan alleen met minstens 7 letters in de zak');
              btns.push(sb);
              btns.push(ctx.btn(passArm ? T('Really pass?', 'Zeker passen?') : T('Pass', 'Passen'), () => {
                if (!passArm) { passArm = true; clearTimeout(passTimer); passTimer = setTimeout(() => { passArm = false; draw(); }, 3000); draw(); return; }
                disarm(); doMove({ pass: true });
              }, passArm ? 'primary' : 'ghost', 'flag'));
            }
          } else if (!over) btns.push(ctx.btn(T('Shuffle', 'Husselen'), shuffle, '', 'restart'));
          actions.replaceChildren(...btns);

          // explanation below the board
          if (over) {
            const r = s.rest || [0, 0];
            const out = [0, 1].find((i) => !s.racks[i].length && !s.bag.length), gain = r[0] + r[1];
            note.replaceChildren(T('Leftover letters: ', 'Restletters: '), ...[0, 1].flatMap((i) => [i ? ', ' : '', h('b', null, name(i)), i === out ? ' +' + gain : ' −' + r[i]]), '.');
          } else if (swap) note.replaceChildren(T('Tap the letters you want to swap.', 'Tik de letters die je wilt ruilen.'));
          else if (act) {
            const pv = preview();
            if (!pv) note.replaceChildren(h('b', null, T('Your turn.', 'Jij bent aan zet.')), sel != null ? T(' Tap a square.', ' Tik een vakje.') : T(' Pick a letter and tap a square.', ' Kies een letter en tik een vakje.'));
            else if (pv.err) note.replaceChildren(h('span', { class: 'bad' }, pv.err));
            else note.replaceChildren(pv.words.map((w) => w.w.toUpperCase() + ' ' + w.p).join(' + ') + (pv.bingo ? T(' + full rack ', ' + volle rek ') + bingoOf(s) : '') + ' = ', h('b', null, pv.pts + T(pv.pts === 1 ? ' point' : ' points', ' punten')));
          } else {
            const p = info.players[s.turn];
            note.replaceChildren(h('b', null, p.name), p.ai ? T(' is thinking…', ' denkt na…') : T("'s turn.", ' is aan zet.'));
          }
        }

        function doMove(m) {
          if (!api.myTurn() || !canAct()) return;
          disarm();
          if (api.move(m)) { pending = []; sel = null; swap = null; }
          else { ctx.toast(T("That move isn't allowed", 'Die zet mag niet')); draw(); }
        }
        function play() {
          const pv = preview();
          if (!pv || pv.err) { if (pv) ctx.toast(pv.err); return; }
          doMove({ w: pending.map((p) => [Math.floor(p.i / N), p.i % N, p.ch]).sort((a, b) => a[0] - b[0] || a[1] - b[1]) });
        }
        function recall() { pending = []; sel = null; draw(); }
        function shuffle() {
          if (seatShown == null) return;
          const o = orders[seatShown];
          if (!o) return;
          const a = o.order;
          // display only: don't use ctx.rng, that stays reserved for the computer
          for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
          ctx.sfx.tap();
          draw();
        }
        function tapRack(k) {
          if (Date.now() < noClick) return;
          if (swap) { if (!canAct()) return; if (swap.has(k)) swap.delete(k); else swap.add(k); draw(); return; }
          sel = sel === k ? null : k;
          draw();
          if (sel != null && canAct()) { const b = cells[cursor]; if (b && api.state.b[cursor] == null && !pending.some((p) => p.i === cursor) && document.activeElement && board.contains(document.activeElement)) b.focus(); }
        }
        function place(k, i, then) {
          const s = api.state, ch = s.racks[seatShown][k];
          if (s.b[i] != null || pending.some((p) => p.i === i) || pending.some((p) => p.k === k)) return;
          const put = (letter) => { pending.push({ k, i, ch: letter }); sel = null; ctx.sfx.tap(); draw(); if (then) then(); };
          if (ch === '?') pickBlank(put); else put(ch);
        }
        function pickBlank(done) {
          const box = h('div', { class: 'wb-pick', onclick: (e) => { if (e.target === box) box.remove(); } },
            h('div', null, h('b', null, T('Which letter should the blank be?', 'Welke letter wordt de blanco?')),
              h('div', { class: 'row' }, 'abcdefghijklmnopqrstuvwxyz'.split('').map((ch) => h('button', { 'aria-label': ch.toUpperCase(), onclick: () => { box.remove(); done(ch.toUpperCase()); } }, ch))),
              h('button', { class: 'btn sm ghost', onclick: () => box.remove() }, T('Cancel', 'Annuleren'))));
          box.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { e.stopPropagation(); box.remove(); return; }
            if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); box.remove(); done(e.key.toUpperCase()); }
          });
          wrap.appendChild(box);
          box.querySelector('.row button').focus();
        }
        function tapCell(i) {
          if (Date.now() < noClick) return;
          focusCell(i, false);
          if (!canAct()) return;
          const pi = pending.findIndex((p) => p.i === i);
          if (pi >= 0) { pending.splice(pi, 1); draw(); return; }
          if (api.state.b[i] != null) return;
          if (swap) return;
          if (sel == null) { note.replaceChildren(h('b', null, T('Pick a letter from your rack first.', 'Kies eerst een letter uit je rek.'))); return; }
          place(sel, i);
        }
        function focusCell(i, move) {
          cells[cursor].tabIndex = -1;
          cursor = i;
          cells[i].tabIndex = 0;
          if (move) cells[i].focus();
        }
        function stepDir() {
          // place in the direction of the previous letters; to the right by default
          if (pending.length >= 2) return Math.floor(pending[0].i / N) === Math.floor(pending[1].i / N) ? 1 : N;
          return 1;
        }
        function cellKey(e, i) {
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          const r = Math.floor(i / N), c = i % N;
          const go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
          if (go) {
            e.preventDefault();
            const nr = Math.max(0, Math.min(N - 1, r + go[0])), nc = Math.max(0, Math.min(N - 1, c + go[1]));
            focusCell(nr * N + nc, true);
            return;
          }
          if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            if (!pending.length) return;
            const p = pending.pop();
            draw(); focusCell(p.i, true);
            return;
          }
          if (/^[a-zA-Z]$/.test(e.key) && canAct() && !swap) {
            e.preventDefault();
            if (api.state.b[i] != null || pending.some((p) => p.i === i)) return;
            const s = api.state, rack = s.racks[seatShown], used = new Set(pending.map((p) => p.k)), want = e.key.toLowerCase();
            let k = rack.findIndex((ch, x) => ch === want && !used.has(x));
            const asBlank = k < 0;
            if (asBlank) k = rack.findIndex((ch, x) => ch === '?' && !used.has(x));
            if (k < 0) { ctx.toast(T("You don't have that letter", 'Die letter heb je niet')); return; }
            pending.push({ k, i, ch: asBlank ? want.toUpperCase() : want });
            ctx.sfx.tap();
            const step = stepDir();
            let j = i + step;
            while (j < N * N && (step === 1 ? Math.floor(j / N) === r : true) && (s.b[j] != null || pending.some((p) => p.i === j))) j += step;
            draw();
            if (j < N * N && (step === 1 ? Math.floor(j / N) === r : true)) focusCell(j, true); else focusCell(i, true);
          }
        }
        function startDrag(e, k) {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          if (swap || !canAct()) return;
          const tile = e.currentTarget, sx = e.clientX, sy = e.clientY;
          let ghost = null, over = null;
          const target = (x, y) => { const t = document.elementFromPoint(x, y); return t && t.closest ? t.closest('.wb-cell, .wb-tile') : null; };
          const move = (ev) => {
            if (!ghost) {
              if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
              ghost = tile.cloneNode(true);
              ghost.classList.remove('sel');
              ghost.classList.add('wb-ghost');
              document.body.appendChild(ghost);
              tile.classList.add('drag');
            }
            ev.preventDefault();
            ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
            const t = target(ev.clientX, ev.clientY);
            if (over && over !== t) over.classList.remove('drop');
            over = t && t.classList.contains('wb-cell') ? t : null;
            if (over) over.classList.add('drop');
          };
          const stop = (ev) => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', stop);
            window.removeEventListener('pointercancel', stop);
            if (over) over.classList.remove('drop');
            if (!ghost) return;
            ghost.remove(); tile.classList.remove('drag');
            noClick = Date.now() + 250;
            const t = ev.type === 'pointerup' ? target(ev.clientX, ev.clientY) : null;
            if (t && t.classList.contains('wb-cell')) { const i = +t.dataset.i; if (api.state.b[i] == null && !pending.some((p) => p.i === i)) { place(k, i); return; } }
            else if (t && t.dataset.k != null && t.dataset.k !== String(k)) {
              // dragged onto another tile in the rack: swap places
              const o = orders[seatShown].order, a = o.indexOf(k), b = o.indexOf(+t.dataset.k);
              if (a >= 0 && b >= 0) { o[a] = +t.dataset.k; o[b] = k; }
            }
            draw();
          };
          window.addEventListener('pointermove', move, { passive: false });
          window.addEventListener('pointerup', stop);
          window.addEventListener('pointercancel', stop);
        }
        ctx.keys((e) => {
          if (e.key === 'Escape' && pending.length && !wrap.querySelector('.wb-pick')) { e.preventDefault(); recall(); }
        });

        function popPoints(s) {
          const L = s.log;
          if (!L || L.a !== 'w' || !L.cells.length) return;
          const b = cells[Math.max(...L.cells)];
          wrap.querySelectorAll('.wb-pop').forEach((x) => x.remove());
          const pop = h('span', { class: 'wb-pop' }, '+' + L.pts);
          b.appendChild(pop);
          ctx.timeout(() => pop.remove(), 1900);
        }

        return {
          render(s, info) {
            lastInfo = info;
            if (s !== prevS) {
              pending = []; sel = null; swap = null; disarm();
              if (prevS && info.last && s.log) popPoints(s);
            }
            if (info.over) final = { s, info };
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* Pass extra facts along when the game finishes (achievements read them as data). */
  const mount0 = game.mount;
  /* The content language travels as the game setting 'lang': the lobby and async play send the saved
     settings of the creator along as session options, so both players get the same dictionary and bag.
     Keep it equal to the app language for every profile (records ignore it, see App.withoutLang). */
  const LANG_KEY = 'g:word-board:set:lang';
  try { (App.store.get('profiles', null) || []).forEach((p) => App.store.set('p:' + p.id + ':' + LANG_KEY, App.lang)); } catch { /* no storage */ }
  game.mount = function (root, ctx) {
    try { if (ctx.setting('lang', null) !== App.lang) ctx.setSetting('lang', App.lang); } catch { /* no storage */ }
    const c = Object.create(ctx);
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect()) }));
    return mount0.call(this, root, c);
  };
  // for tests in Node
  game._wb = { rules, evalPlay, findPlays, dict, lang, LANGS, BONUS, VAL: LANGS.nl.val, BAG: LANGS.nl.bag, N };
})();
