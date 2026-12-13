/* How well do you know each other?: a party game for 2 to 8 players. Every round one player is in the spotlight and
   answers a question about themselves in secret; the others guess what they answered. A right guess scores, and so
   does the player in the spotlight for every player who knew them.
   - Questions: js/data/know-each-other.js (App.DATA['know-each-other']), 150+ in English and Dutch, in theme packs:
     family, friends, couples, colleagues and kids. Five kinds: two options, multiple choice, a number, a ranking of
     four and "who of us…?" (the players are the options).
   - Three ways to play:
     1. One device (pass and play): players from 'Play together' / game night (ctx.players) or the game's own names.
     2. Everyone on their own device: ctx.multiplayer() (Nearby or Online). The host runs the rounds (engine below),
        every device answers or guesses on its own screen.
     3. The big screen (tv contract, js/shell/tv.js): the TV runs the rounds and reveals, the phones answer and guess.
   - Points: a right guess +1; a number spot on or the whole ranking right +2, a number close or the top pick right +1.
     The player in the spotlight gets +1 for every player who scored. Everyone is in the spotlight equally often. */
(function (App) {
  'use strict';
  const T = App.T;
  const MIN = 2, MAX = 8, NET_MAX = 6, NAME_LEN = 16;
  const PACKS = [
    ['mix', T('Everything', 'Alles')], ['f', T('Family', 'Familie')], ['v', T('Friends', 'Vrienden')],
    ['c', T('Couples', 'Stellen')], ['t', T('Colleagues', 'Collega’s')], ['k', T('Kids', 'Kinderen')],
  ];
  const PACK_INFO = {
    mix: T('All questions, except the ones only for couples or colleagues.', 'Alle vragen, behalve die alleen voor stellen of collega’s.'),
    f: T('For the whole family, young and old.', 'Voor de hele familie, jong en oud.'),
    v: T('For a night with friends.', 'Voor een avond met vrienden.'),
    c: T('For two people who know each other very well (or think so).', 'Voor twee mensen die elkaar heel goed kennen (of dat denken).'),
    t: T('For colleagues and team building: nothing too personal.', 'Voor collega’s en teambuilding: niets te persoonlijks.'),
    k: T('Simple and kids-safe questions.', 'Eenvoudige vragen, geschikt voor kinderen.'),
  };
  const LAPS = [['1', T('Once', '1 keer')], ['2', T('Twice', '2 keer')], ['3', T('3 times', '3 keer')]];
  const COLS = ['--p-red', '--p-blue', '--p-green', '--p-orange', '--p-purple', '--p-teal', '--p-pink', '--p-yellow'];
  const LETTERS = 'ABCDEFGH';
  /** Points, the defaults of the tune values (the big screen has no tune: it uses these). */
  const PTS = { exact: 2, close: 1, spot: 1 };

  /* ---------- questions ---------- */
  const bank = () => (App.DATA && App.DATA['know-each-other']) || [];
  /** Row index → { i, type, text, opts | min/max/step/unit, packs } in the active language (null if missing). */
  function question(i) {
    const row = bank()[i];
    if (!row) return null;
    const parts = String(App.lang === 'nl' ? row[3] : row[2]).split('|');
    const q = { i, packs: row[0], type: row[1], text: parts[0] };
    if (q.type === 'n') Object.assign(q, { min: +parts[1], max: +parts[2], step: +parts[3] || 1, unit: parts[4] || '' });
    else if (q.type !== 'w') q.opts = parts.slice(1);
    return q;
  }
  /** Rows of a pack ('mix': everything except couples-only and colleagues-only rows). */
  function pool(pack) {
    const out = [];
    bank().forEach((row, i) => {
      const p = row[0];
      if (pack === 'mix' ? /[fvk]/.test(p) : p.includes(pack)) out.push(i);
    });
    return out;
  }
  /* Questions asked while the app is open: a new game asks other ones first. */
  const used = new Set();
  /** n question indices from a pack, shuffled with the game's seeded shuffle; unused ones first. */
  function deal(shuffle, pack, n) {
    const all = pool(pack);
    const fresh = shuffle(all.filter((i) => !used.has(i)));
    const old = shuffle(all.filter((i) => used.has(i)));
    const list = fresh.concat(old);
    const out = [];
    for (let k = 0; k < n && list.length; k++) out.push(list[k % list.length]);
    out.forEach((i) => used.add(i));
    return out;
  }
  /** The next unused question of a pack that is not in `skip` (for "Another question"). */
  function another(shuffle, pack, skip) {
    const all = pool(pack).filter((i) => !skip.includes(i));
    const fresh = all.filter((i) => !used.has(i));
    const i = shuffle(fresh.length ? fresh : all)[0];
    if (i != null) used.add(i);
    return i;
  }

  /** Is v a valid answer to q with n players? */
  function valid(q, v, n) {
    if (!q) return false;
    if (q.type === 'n') return typeof v === 'number' && Number.isFinite(v) && v >= q.min && v <= q.max;
    if (q.type === 'w') return Number.isInteger(v) && v >= 0 && v < n;
    if (q.type === 'r') return Array.isArray(v) && v.length === q.opts.length && v.every((x) => Number.isInteger(x) && x >= 0 && x < q.opts.length) && new Set(v).size === v.length;
    return Number.isInteger(v) && v >= 0 && v < q.opts.length;
  }
  /** How close counts for a number: a tenth of the range, at least one step. */
  const near = (q) => Math.max(q.step, Math.round(((q.max - q.min) * 0.1) / q.step) * q.step);
  /** Points for a guess g when the answer was a: 0, `close` or `exact` (just 1 for options and players). */
  function score(q, a, g, pts) {
    if (!q || a == null || g == null) return 0;
    if (q.type === 'n') return g === a ? pts.exact : Math.abs(g - a) <= near(q) ? pts.close : 0;
    if (q.type === 'r') return a.every((x, k) => x === g[k]) ? pts.exact : a[0] === g[0] ? pts.close : 0;
    return g === a ? 1 : 0;
  }
  /** An answer as text. */
  function say(q, v, names) {
    if (!q || v == null) return '–';
    if (q.type === 'n') return v + (q.unit ? ' ' + q.unit : '');
    if (q.type === 'w') return names[v] || '?';
    if (q.type === 'r') return v.map((x) => q.opts[x]).join(' › ');
    return q.opts[v];
  }
  /** An answer as a big element: a ranking as a numbered list, anything else as one line. */
  function answerEl(q, v, names) {
    const h = App.h;
    if (q && q.type === 'r' && Array.isArray(v)) return h('ol', { class: 'ke-answer ke-ranked' }, v.map((x) => h('li', null, q.opts[x])));
    return h('div', { class: 'ke-answer' }, say(q, v, names));
  }
  /** How a guess g did against the answer a, in words, from its points p. */
  function judge(q, a, g, p) {
    if (g == null) return T('No guess', 'Niet geraden');
    if (!(p > 0)) return T('Wrong', 'Fout');
    if (q.type === 'n') {
      const d = Math.abs(g - a);
      return d === 0 ? T('Spot on', 'Precies goed') : T(`Close: ${d} off`, `Dichtbij: ${d} ernaast`);
    }
    if (q.type === 'r') return a.every((x, k) => x === g[k]) ? T('All in order', 'Helemaal goed') : T('Number one right', 'Nummer één goed');
    return T('Right', 'Goed');
  }
  /** Round points: plus[seat] for the guessers and the spotlight. */
  function tally(q, spot, ans, guesses, n, pts) {
    const plus = new Array(n).fill(0);
    let right = 0;
    for (let s = 0; s < n; s++) {
      if (s === spot || guesses[s] == null) continue;
      plus[s] = score(q, ans, guesses[s], pts);
      if (plus[s] > 0) right++;
    }
    plus[spot] = right * pts.spot;
    return { plus, right };
  }
  const kindLabel = (q) => ({
    2: T('Two options', 'Twee opties'), m: T('Multiple choice', 'Meerkeuze'), n: T('A number', 'Een getal'),
    r: T('A ranking', 'Een volgorde'), w: T('Who of us?', 'Wie van ons?'),
  })[q.type] || '';

  /* ---------- answering and guessing (shared by every way to play) ----------
     input(q, names, onLock, opts) → an element; onLock(value) once, when the player locks in. */
  function input(q, names, onLock, opts) {
    const h = App.h;
    opts = opts || {};
    let value = null, locked = false;
    const lock = h('button', { class: 'btn primary block lg ke-lock', type: 'button', disabled: true, onclick: () => {
      if (locked || value == null) return;
      locked = true;
      lock.disabled = true;
      Array.from(box.querySelectorAll('button, input')).forEach((el) => { el.disabled = true; });
      onLock(value);
    } }, App.icon('check'), opts.lockLabel || T('Lock in', 'Vastzetten'));
    const box = h('div', { class: 'ke-in' });
    const ready = (v) => { value = v; lock.disabled = v == null; };
    if (q.type === 'n') {
      let v = q.min + Math.round((q.max - q.min) / 2 / q.step) * q.step;
      const num = h('output', { class: 'ke-num', 'aria-live': 'polite' });
      const range = h('input', { type: 'range', class: 'ke-range', min: q.min, max: q.max, step: q.step, value: v, 'aria-label': q.text,
        oninput: (e) => set(+e.target.value) });
      const set = (x) => {
        v = Math.min(q.max, Math.max(q.min, Math.round(x / q.step) * q.step));
        num.textContent = String(v) + (q.unit ? ' ' + q.unit : '');
        range.value = v;
        ready(v);
      };
      const minus = h('button', { class: 'btn ke-step', type: 'button', 'aria-label': T('Less', 'Minder'), onclick: () => set(v - q.step) }, '−');
      const plus = h('button', { class: 'btn ke-step', type: 'button', 'aria-label': T('More', 'Meer'), onclick: () => set(v + q.step) }, '+');
      box.append(h('div', { class: 'ke-numrow' }, minus, num, plus), range,
        h('div', { class: 'ke-ends', 'aria-hidden': 'true' }, h('span', null, String(q.min)), h('span', null, String(q.max))));
      set(v);
    } else if (q.type === 'r') {
      const order = [];
      const items = q.opts.map((label, k) => h('button', { class: 'ke-opt ke-rank', type: 'button', onclick: () => {
        const at = order.indexOf(k);
        if (at >= 0) order.splice(at, 1); else order.push(k);
        if (order.length === q.opts.length - 1) order.push(q.opts.findIndex((_, x) => !order.includes(x))); // the last one is clear
        draw();
      } }));
      const draw = () => {
        items.forEach((b, k) => {
          const at = order.indexOf(k);
          b.replaceChildren(h('kbd', null, at >= 0 ? String(at + 1) : '·'), h('span', null, q.opts[k]));
          b.setAttribute('aria-pressed', String(at >= 0));
          b.setAttribute('aria-label', q.opts[k] + (at >= 0 ? T(`, place ${at + 1}`, `, plek ${at + 1}`) : ''));
        });
        ready(order.length === q.opts.length ? order.slice() : null);
      };
      box.append(h('p', { class: 'ke-tip' }, T('Tap them in order, from the top down. Tap again to undo.', 'Tik ze op volgorde aan, van boven naar beneden. Tik nog eens om terug te zetten.')),
        h('div', { class: 'ke-opts' }, items));
      draw();
    } else {
      const labels = q.type === 'w' ? names : q.opts;
      const btns = labels.map((label, k) => h('button', { class: 'ke-opt', type: 'button', 'aria-pressed': 'false', style: q.type === 'w' ? { '--oc': 'var(' + COLS[k % COLS.length] + ')' } : null, onclick: () => {
        btns.forEach((b, x) => b.setAttribute('aria-pressed', String(x === k)));
        ready(k);
      } }, h('kbd', { 'aria-hidden': 'true' }, q.type === 'w' ? String(label || '?').slice(0, 1).toUpperCase() : LETTERS[k]), h('span', null, label)));
      box.append(h('div', { class: 'ke-opts' + (labels.length > 4 ? ' many' : '') }, btns));
    }
    box.append(lock);
    return box;
  }

  /** The reveal, top to bottom: the verdict in one line, the spotlight's real answer, then every guess next to it
      with how it did and its points, and last what the player in the spotlight gets. me: this device's seat (-1: none). */
  function revealEl(q, names, spot, ans, guesses, plus, me) {
    const h = App.h;
    const others = names.map((_, s) => s).filter((s) => s !== spot);
    const knew = others.filter((s) => plus[s] > 0).length;
    const solo = others.length === 1 ? names[others[0]] : null;
    const all = knew === others.length;
    const verdict = all
      ? (solo ? T(`${solo} knew it!`, `${solo} wist het!`) : T('Everyone knew it!', 'Iedereen wist het!'))
      : !knew
        ? (solo ? T(`${solo} didn't know it`, `${solo} wist het niet`) : T('Nobody knew it', 'Niemand wist het'))
        : T(`${knew} of ${others.length} knew it`, `${knew} van de ${others.length} wisten het`);
    const rows = others.map((s) => {
      const g = guesses[s];
      const ok = plus[s] > 0;
      return h('li', { class: (g == null ? 'none' : ok ? 'ok' : 'no') + (s === me ? ' me' : '') },
        h('span', { class: 'ke-mark', 'aria-hidden': 'true' }, g == null ? '–' : ok ? '✓' : '✗'),
        h('span', { class: 'ke-who' },
          h('span', { class: 'nm' }, names[s] + (s === me ? T(' (you)', ' (jij)') : '')),
          h('span', { class: 'ke-guess' }, g == null ? '–' : say(q, g, names))),
        h('span', { class: 'ke-res' },
          h('span', { class: 'ke-judge' }, judge(q, ans, g, plus[s])),
          h('b', { class: 'plus', 'aria-label': T(`${plus[s]} points`, `${plus[s]} punten`) }, '+' + (plus[s] || 0))));
    });
    let spotLine;
    if (plus[spot]) {
      spotLine = knew === 1
        ? T(`${names[spot]} gets +${plus[spot]}, because one player knew the answer.`, `${names[spot]} krijgt +${plus[spot]}, omdat één speler het antwoord wist.`)
        : T(`${names[spot]} gets +${plus[spot]}, because ${knew} players knew the answer.`, `${names[spot]} krijgt +${plus[spot]}, omdat ${knew} spelers het antwoord wisten.`);
    } else if (!knew) {
      spotLine = T(`${names[spot]} gets no points this time: nobody knew the answer.`, `${names[spot]} krijgt deze keer geen punten: niemand wist het antwoord.`);
    }
    return h('div', { class: 'ke-reveal' + (all ? ' all' : !knew ? ' none' : '') },
      h('p', { class: 'ke-verdict', role: 'status' }, verdict),
      h('div', { class: 'ke-truth' },
        h('small', null, T(`${names[spot]} answered`, `${names[spot]} antwoordde`)),
        answerEl(q, ans, names)),
      h('div', { class: 'ke-cols', 'aria-hidden': 'true' }, h('span', null, T('Guessed', 'Gok')), h('span', null, T('Points', 'Punten'))),
      h('ul', { class: 'ke-guesses', 'aria-label': T('Guesses', 'Gokken') }, rows),
      spotLine ? h('p', { class: 'ke-spotpts' }, spotLine) : null);
  }

  /** First letter of a name; the number for default names like 'Player 3'. */
  const initial = (nm) => { const s = String(nm || '').trim(); const m = /^(?:Player|Speler) (\d+)$/.exec(s); return m ? m[1] : s.charAt(0).toUpperCase() || '?'; };

  /** Standings: names with total points (and this round's plus), highest first. */
  function boardEl(names, pts, plus, me) {
    const h = App.h;
    const order = names.map((_, s) => s).sort((a, b) => pts[b] - pts[a] || a - b);
    const top = pts[order[0]];
    return h('ol', { class: 'ke-board', 'aria-label': T('Scores', 'Stand') }, order.map((s) => h('li', { class: (top > 0 && pts[s] === top ? 'lead' : '') + (s === me ? ' me' : ''), 'data-seat': s },
      h('span', { class: 'ke-av', style: { background: 'var(' + COLS[s % COLS.length] + ')' }, 'aria-hidden': 'true' }, initial(names[s])),
      h('span', { class: 'nm' }, names[s] + (s === me ? T(' (you)', ' (jij)') : '')),
      plus && plus[s] ? h('span', { class: 'plus' }, '+' + plus[s]) : null,
      h('b', { class: 'pts' }, String(pts[s] || 0)))));
  }

  /** Ranking and winner from points: { order, winner (-1 = a tie) }. */
  function result(pts) {
    const order = pts.map((_, s) => s).sort((a, b) => pts[b] - pts[a] || a - b);
    const tie = order.length > 1 && pts[order[1]] === pts[order[0]];
    return { order, winner: tie ? -1 : order[0] };
  }

  /* ---------- the host's engine for devices and the big screen ----------
     Host → everyone: { t: 'q', r, qi, spot, of }, { t: 'p', r, a, g: [seats] }, { t: 'rev', r, v, gs, plus, pts, right },
     { t: 'end', pts }. Device → host: { t: 'a', r, v } (the spotlight's answer), { t: 'g', r, v } (a guess).
     The answer stays on the host until the reveal. */
  function engine(cfg) {
    // cfg: { n, rng, pack, laps, send(msg), live() → connected seats, change() }
    const n = cfg.n;
    const rounds = n * cfg.laps;
    const qs = deal(cfg.rng.shuffle, cfg.pack, rounds);
    const E = { r: 0, rounds, qi: -1, spot: 0, ans: null, guesses: {}, pts: new Array(n).fill(0), phase: 'idle', last: null, perfect: 0 };
    const q = () => question(E.qi);
    const progress = () => cfg.send({ t: 'p', r: E.r, a: E.ans == null ? 0 : 1, g: Object.keys(E.guesses).map(Number) });
    function ask() {
      E.ans = null; E.guesses = {}; E.phase = 'ask'; E.last = null;
      cfg.send({ t: 'q', r: E.r, qi: E.qi, spot: E.spot, of: rounds });
      cfg.change();
    }
    E.next = () => {
      if (E.phase === 'ask') return;
      if (E.r >= rounds) { E.phase = 'end'; cfg.send({ t: 'end', pts: E.pts.slice(), perfect: E.perfect }); cfg.change(); return; }
      E.spot = E.r % n;
      E.qi = qs[E.r] != null ? qs[E.r] : another(cfg.rng.shuffle, cfg.pack, []);
      E.r++;
      ask();
    };
    E.skip = () => {
      if (E.phase !== 'ask' || E.ans != null) return;
      const i = another(cfg.rng.shuffle, cfg.pack, qs.concat(E.qi));
      if (i == null) return;
      E.qi = i;
      ask();
    };
    E.answer = (seat, r, v) => {
      if (E.phase !== 'ask' || r !== E.r || seat !== E.spot || E.ans != null || !valid(q(), v, n)) return;
      E.ans = v;
      progress();
      check();
    };
    E.guess = (seat, r, v) => {
      if (E.phase !== 'ask' || r !== E.r || seat === E.spot || seat < 0 || seat >= n || E.guesses[seat] != null || !valid(q(), v, n)) return;
      E.guesses[seat] = v;
      progress();
      check();
    };
    /** Everyone still here has guessed and the spotlight has answered: reveal. */
    function check() {
      cfg.change();
      const live = cfg.live().filter((s) => s !== E.spot);
      if (E.ans != null && live.every((s) => E.guesses[s] != null)) E.reveal();
    }
    E.waiting = () => cfg.live().filter((s) => (s === E.spot ? E.ans == null : E.guesses[s] == null));
    E.reveal = () => {
      if (E.phase !== 'ask' || E.ans == null) return;
      E.phase = 'rev';
      const t = tally(q(), E.spot, E.ans, E.guesses, n, PTS);
      t.plus.forEach((p, s) => { E.pts[s] += p; });
      if (t.right > 0 && t.right === n - 1) E.perfect++;
      E.last = { plus: t.plus, right: t.right };
      cfg.send({ t: 'rev', r: E.r, v: E.ans, gs: E.guesses, plus: t.plus, pts: E.pts.slice(), right: t.right });
      cfg.change();
    };
    E.lost = () => { if (E.phase === 'ask') check(); };
    return E;
  }

  /** A device's own screen in a device or big-screen round: follows the host's messages.
      cfg: { me, names(), send(msg), stage, host?: { next(), skip(), reveal(), waiting() }, tv?: true, onEnd(pts, perfect) } */
  function seatView(cfg) {
    const h = App.h;
    let r = 0, q = null, spot = 0, of = 0, mine = null, status = null, pts = null;
    const names = () => cfg.names();
    const show = (...kids) => { cfg.stage.replaceChildren(h('div', { class: 'ke ke-seat' }, kids)); };
    function waitText(m) {
      const nm = names();
      const left = nm.map((_, s) => s).filter((s) => (s === spot ? !m.a : !m.g.includes(s)));
      return left.length ? T(`Waiting for ${left.map((s) => nm[s]).join(', ')}…`, `Wachten op ${left.map((s) => nm[s]).join(', ')}…`) : T('Everyone is in!', 'Iedereen is klaar!');
    }
    function head() {
      const nm = names();
      return h('div', { class: 'ke-card' },
        h('div', { class: 'ke-chips' }, h('span', { class: 'ke-chip' }, T(`Question ${r} of ${of}`, `Vraag ${r} van ${of}`)), h('span', { class: 'ke-chip' }, kindLabel(q))),
        h('small', { class: 'ke-for' }, spot === cfg.me ? T('Your question', 'Jouw vraag') : T(`Question for ${nm[spot]}`, `Vraag voor ${nm[spot]}`)),
        h('h3', { class: 'ke-q' }, q.text));
    }
    function hostBar(kind) {
      if (!cfg.host) return null;
      if (kind === 'ask') {
        return h('div', { class: 'ke-row2' },
          h('button', { class: 'btn', type: 'button', disabled: status && status.a, onclick: () => cfg.host.skip() }, App.icon('restart'), T('Another question', 'Andere vraag')),
          h('button', { class: 'btn', type: 'button', disabled: !(status && status.a), onclick: () => cfg.host.reveal() }, App.icon('sparkle'), T('Reveal now', 'Nu onthullen')));
      }
      return h('button', { class: 'btn primary block lg', type: 'button', onclick: () => cfg.host.next() }, App.icon('arrowR'), r >= of ? T('Final score', 'Eindstand') : T('Next question', 'Volgende vraag'));
    }
    function draw() {
      if (!q) return show(h('div', { class: 'ke-card' }, h('p', null, T('Get ready…', 'Maak je klaar…'))));
      const nm = names();
      const note = h('p', { class: 'ke-wait', 'aria-live': 'polite' }, status ? waitText(status) : '');
      if (mine != null) {
        return show(head(), h('div', { class: 'ke-card' },
          h('small', { class: 'ke-for' }, spot === cfg.me ? T('Your answer', 'Jouw antwoord') : T('Your guess', 'Jouw gok')),
          answerEl(q, mine, nm),
          note, cfg.tv ? h('p', null, T('Look at the big screen!', 'Kijk op het grote scherm!')) : null),
        hostBar('ask'));
      }
      const tip = spot === cfg.me
        ? T('Answer honestly. The others guess what you chose.', 'Antwoord eerlijk. De anderen raden wat je kiest.')
        : T(`What will ${nm[spot]} answer?`, `Wat antwoordt ${nm[spot]}?`);
      show(head(), h('div', { class: 'ke-card' }, h('p', { class: 'ke-tipbig' }, tip),
        input(q, nm, (v) => {
          mine = v;
          App.sfx.tap();
          draw(); // first: on the host the last guess reveals at once, and that must not be drawn over
          cfg.send({ t: spot === cfg.me ? 'a' : 'g', r, v });
        }, { lockLabel: spot === cfg.me ? T('Lock in my answer', 'Mijn antwoord vastzetten') : T('Lock in my guess', 'Mijn gok vastzetten') }), note),
      hostBar('ask'));
    }
    function handle(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'q' && Number.isInteger(m.r)) {
        const nq = question(m.qi);
        if (!nq) return;
        r = m.r; q = nq; spot = m.spot | 0; of = m.of | 0; mine = null; status = null;
        draw();
      } else if (m.t === 'p' && m.r === r && q) {
        status = { a: !!m.a, g: Array.isArray(m.g) ? m.g : [] };
        const w = cfg.stage.querySelector('.ke-wait');
        if (w) w.textContent = waitText(status);
        if (cfg.host) { const b = cfg.stage.querySelectorAll('.ke-row2 .btn'); if (b.length === 2) { b[0].disabled = status.a; b[1].disabled = !status.a; } }
      } else if (m.t === 'rev' && m.r === r && q && Array.isArray(m.plus)) {
        pts = Array.isArray(m.pts) ? m.pts : pts;
        const nm = names();
        const gs = {};
        Object.keys(m.gs || {}).forEach((s) => { if (valid(q, m.gs[s], nm.length)) gs[s] = m.gs[s]; });
        const mineOk = spot === cfg.me ? m.plus[spot] > 0 : m.plus[cfg.me] > 0;
        if (mineOk) App.sfx.good(); else App.sfx.tap();
        if (cfg.tv) {
          show(head(), h('div', { class: 'ke-card' },
            h('p', { class: 'ke-tipbig' }, spot === cfg.me
              ? T(`${m.right || 0} knew your answer: +${m.plus[spot] || 0}`, `${m.right || 0} wisten je antwoord: +${m.plus[spot] || 0}`)
              : m.plus[cfg.me] > 0 ? T(`Right! +${m.plus[cfg.me]}`, `Goed! +${m.plus[cfg.me]}`) : T('Not this time.', 'Deze keer niet.')),
            h('p', null, T('Look at the big screen!', 'Kijk op het grote scherm!'))));
          return;
        }
        show(head(), h('div', { class: 'ke-card' }, revealEl(q, nm, spot, valid(q, m.v, nm.length) ? m.v : null, gs, m.plus, cfg.me)),
          h('div', { class: 'ke-card' }, h('small', { class: 'ke-for' }, T('Scores', 'Stand')), boardEl(nm, pts || nm.map(() => 0), m.plus, cfg.me)),
          r < of ? h('p', { class: 'ke-next' }, r % nm.length === cfg.me ? T('Next up: you answer.', 'Hierna antwoord jij.') : T(`Next up: ${nm[r % nm.length]} answers.`, `Hierna antwoordt ${nm[r % nm.length]}.`)) : null,
          cfg.host ? hostBar('rev') : h('p', { class: 'ke-wait' }, T('Waiting for the host…', 'Wachten op de host…')));
      } else if (m.t === 'end' && Array.isArray(m.pts)) {
        cfg.onEnd(m.pts.map((x) => x | 0), m.perfect | 0);
      }
    }
    draw();
    return { handle };
  }

  /* ---------- the big screen (js/shell/tv.js): the TV runs the rounds, the phones answer and guess ---------- */
  const TV_OPTS = [
    { key: 'pack', label: T('Questions', 'Vragen'), choices: PACKS.map((p) => [p[0], p[1]]), def: 'mix' },
    { key: 'laps', label: T('Everyone in the spotlight', 'Iedereen aan de beurt'), choices: LAPS, def: '1' },
  ];
  const TV = {
    min: MIN, max: MAX,
    options: TV_OPTS,
    screen(stage, room, info, api) {
      const h = App.h;
      const N = room.players.length;
      const names = () => room.players.map((p) => p.name || '?');
      const E = engine({
        n: N, rng: api.rng, pack: api.options.pack || 'mix', laps: Math.max(1, Math.min(3, +api.options.laps || 1)),
        send: (m) => room.send(m),
        live: () => room.players.filter((p) => p.connected).map((p) => p.seat),
        change: () => draw(),
      });
      api.fromPhone((m, seat) => {
        if (m.t === 'a') E.answer(seat, m.r, m.v);
        else if (m.t === 'g') E.guess(seat, m.r, m.v);
      });
      const offP = room.onPlayers(() => E.lost());
      api.cleanup(offP);
      function draw() {
        const nm = names();
        const q = question(E.qi);
        let main;
        if (E.phase === 'end') {
          const res = result(E.pts);
          main = [h('p', { class: 'tvg-big' }, res.winner < 0 ? T('A tie at the top!', 'Gedeelde eerste plaats!') : T(`${nm[res.winner]} wins!`, `${nm[res.winner]} wint!`)),
            h('p', { class: 'tvg-sub' }, T('Who knows who best? Play again with other questions.', 'Wie kent wie het best? Speel nog eens met andere vragen.')),
            h('div', { class: 'tvg-row' },
              h('button', { class: 'btn primary lg', type: 'button', onclick: () => api.again() }, T('Play again', 'Nog een keer')),
              h('button', { class: 'btn lg', type: 'button', onclick: () => api.lobby() }, T('Back to the room', 'Terug naar de kamer')))];
        } else if (!q) {
          main = [h('p', { class: 'tvg-big' }, T('Get ready…', 'Maak je klaar…'))];
        } else {
          const head = [h('div', { class: 'tvg-row' }, h('span', { class: 'sx-chip' }, T(`Question ${E.r} of ${E.rounds}`, `Vraag ${E.r} van ${E.rounds}`)), h('span', { class: 'sx-chip' }, kindLabel(q))),
            h('p', { class: 'tvg-sub' }, T(`Question for ${nm[E.spot]}`, `Vraag voor ${nm[E.spot]}`)),
            h('p', { class: 'tvg-big' }, q.text)];
          if (E.phase === 'ask') {
            const left = E.waiting();
            main = head.concat([
              q.type !== 'n' ? h('div', { class: 'tvg-opts' }, (q.type === 'w' ? nm : q.opts).map((o, k) => h('div', { class: 'tvg-opt' }, h('kbd', null, q.type === 'w' ? String(o).slice(0, 1).toUpperCase() : LETTERS[k]), h('span', null, o)))) : h('p', { class: 'tvg-sub' }, T(`A number from ${q.min} to ${q.max}`, `Een getal van ${q.min} tot ${q.max}`) + (q.unit ? ' (' + q.unit + ')' : '')),
              h('p', { class: 'tvg-sub', 'aria-live': 'polite' }, E.ans == null ? T(`${nm[E.spot]} answers on their phone, the others guess on theirs.`, `${nm[E.spot]} antwoordt op de eigen telefoon, de anderen raden op die van hen.`) : left.length ? T(`Waiting for ${left.map((s) => nm[s]).join(', ')}…`, `Wachten op ${left.map((s) => nm[s]).join(', ')}…`) : ''),
              h('div', { class: 'tvg-row' },
                h('button', { class: 'btn lg', type: 'button', disabled: E.ans != null, onclick: () => E.skip() }, T('Another question', 'Andere vraag')),
                h('button', { class: 'btn lg', type: 'button', disabled: E.ans == null, onclick: () => E.reveal() }, T('Reveal now', 'Nu onthullen')))]);
          } else {
            main = head.concat([revealEl(q, nm, E.spot, E.ans, E.guesses, E.last.plus, -1),
              h('div', { class: 'tvg-row' }, h('button', { class: 'btn primary lg', type: 'button', onclick: () => E.next() }, E.r >= E.rounds ? T('Final score', 'Eindstand') : T('Next question', 'Volgende vraag')))]);
          }
        }
        stage.replaceChildren(h('div', { class: 'tvg-cols ke-tv' },
          h('div', { class: 'tvg-card' }, main),
          h('div', { class: 'tvg-card' }, h('h2', { class: 'tv-h' }, T('Points', 'Punten')),
            api.board(E.pts, (s) => (E.phase === 'ask' && s === E.spot ? h('span', { class: 'tvg-sub' }, '★') : null)))));
      }
      E.next();
    },
    phone(stage, room, info, api) {
      const view = seatView({
        me: room.seat, stage, tv: true,
        names: () => room.players.map((p) => p.name || '?'),
        send: (m) => room.sendToHost(m),
        onEnd: (pts) => {
          const res = result(pts);
          const me = room.seat;
          stage.replaceChildren(App.h('div', { class: 'ke ke-seat' }, App.h('div', { class: 'ke-card' },
            App.h('h3', null, res.order[0] === me && res.winner === me ? T('You win!', 'Jij wint!') : T(`You are number ${res.order.indexOf(me) + 1}`, `Je bent nummer ${res.order.indexOf(me) + 1}`)),
            App.h('p', null, T('Look at the big screen!', 'Kijk op het grote scherm!')))));
        },
      });
      api.fromScreen((m) => view.handle(m));
    },
  };

  const ICON = '<circle cx="8" cy="8.5" r="3"/><circle cx="16" cy="8.5" r="3"/><path d="M3 19c0-3 2.2-5 5-5 1.6 0 3 .7 4 1.8 1-1.1 2.4-1.8 4-1.8 2.8 0 5 2 5 5"/><path d="M12 3.5v.01"/>';
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#E07A5F" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    // two friends side by side
    '<path d="M4.5 41c0-4.6 3.4-7.6 8-7.6s8 3 8 7.6" fill="#5B7FE0" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="12.5" cy="26" r="6.6" fill="#EBC48E" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M6.2 24.4c.6-4.4 3.6-6.6 7.2-6.1 2.6.3 4.4 2 5.2 4.3-2.6.3-5.6-.4-7.4-2-1.2 1.8-2.8 3.2-5 3.8z" fill="#3A3346" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<circle cx="10.4" cy="27" r="1" fill="#231F2A" stroke="none"/><circle cx="14.6" cy="27" r="1" fill="#231F2A" stroke="none"/>' +
    '<path d="M10.6 29.8c1.2.8 2.6.8 3.8 0" fill="none" stroke="#231F2A" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M27.5 41c0-4.6 3.4-7.6 8-7.6s8 3 8 7.6" fill="#3FA57A" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="35.5" cy="26" r="6.6" fill="#C98B5B" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M28.8 25c-.4-4.4 2.4-7.2 6.7-7.2 4.2 0 7 2.8 6.6 7.2-1.6-1-2.4-2.6-2.6-4.4-2.4 1.6-6.4 2.4-10.7 4.4z" fill="#F2C641" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<circle cx="33.4" cy="27" r="1" fill="#231F2A" stroke="none"/><circle cx="37.6" cy="27" r="1" fill="#231F2A" stroke="none"/>' +
    '<path d="M33.6 29.8c1.2.8 2.6.8 3.8 0" fill="none" stroke="#231F2A" stroke-width="1.4" stroke-linecap="round"/>' +
    // a thought bubble with a heart and a question mark between them
    '<circle cx="24" cy="11" r="7.4" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
    '<circle cx="20.6" cy="20.6" r="1.6" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.5"/>' +
    '<path d="M21.2 9.6c0-1.5 1.9-2.1 2.8-.7.9-1.4 2.8-.8 2.8.7 0 1.9-2.8 3.6-2.8 3.6s-2.8-1.7-2.8-3.6z" fill="#E5382B" stroke="#231F2A" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<circle cx="40.5" cy="9" r="4.6" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M39.2 7.9a1.4 1.4 0 1 1 1.9 1.3c-.4.2-.6.4-.6.8v.2M40.5 11.6h.01" fill="none" stroke="#231F2A" stroke-width="1.4" stroke-linecap="round"/>';

  const css = `
  .ke { width: min(100%, 540px); margin: 0 auto; display: flex; flex-direction: column; gap: 12px; align-items: stretch; }
  .ke-card { box-sizing: border-box; border: 2px solid var(--edge, var(--line)); border-radius: var(--r); background: var(--surface); box-shadow: var(--toy-sm, none); padding: 16px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; animation: ke-in .25s var(--ease); }
  .ke-card h3 { margin: 0; font-size: 21px; letter-spacing: -.02em; text-wrap: balance; }
  .ke-card p { margin: 0; color: var(--muted); font-size: 14px; text-wrap: pretty; }
  .ke-card .btn.block, .ke .btn.block { width: 100%; }
  .ke-hero { width: 76px; height: 76px; }
  .ke-hero svg { width: 100%; height: 100%; display: block; }
  .ke-how { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; }
  .ke-how div { border-radius: var(--r-sm); background: var(--surface-2); padding: 8px 6px; font-size: 12.5px; font-weight: 600; color: var(--ink-2); }
  .ke-how b { display: block; font-size: 18px; color: var(--accent); }
  .ke-total { color: var(--muted); font-size: 12.5px; text-align: center; }
  .ke-wiz .wiz-row .ke-pchips { justify-content: flex-start; padding-top: 4px; }
  .ke-stepper { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .ke-stepper .btn { width: 48px; height: 48px; padding: 0; font-size: 24px; font-weight: 700; flex: none; }
  .ke-stepper b { font-size: 18px; }
  .ke-names { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .ke-names .input { height: 42px; min-width: 0; width: 100%; box-sizing: border-box; }
  .ke-pchips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .ke-pchip { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px 4px 4px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; background: var(--surface); max-width: 100%; }
  .ke-modes { display: flex; flex-direction: column; gap: 8px; width: 100%; }
  .ke-av { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; font-size: 13px; font-weight: 800; color: var(--ill-ink, #231F2A); flex: none; line-height: 1; }
  .ke-av.emoji { background: transparent !important; font-size: 20px; }
  .ke-av.big { width: 64px; height: 64px; font-size: 30px; }
  .ke-av.big.emoji { font-size: 52px; }
  .ke-chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .ke-chip { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: var(--surface-2); color: var(--ink-2); }
  .ke-for { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
  .ke-q { font-size: clamp(20px, 6vw, 26px) !important; line-height: 1.2; }
  .ke-tip, .ke-wait { font-size: 13px !important; }
  .ke-tipbig { font-size: 16px !important; font-weight: 650; color: var(--ink-2) !important; }
  .ke-in { display: flex; flex-direction: column; gap: 12px; width: 100%; }
  .ke-opts { display: grid; grid-template-columns: 1fr; gap: 8px; width: 100%; }
  .ke-opts.many { grid-template-columns: 1fr 1fr; }
  .ke-opt { display: flex; align-items: center; gap: 10px; min-height: 54px; padding: 8px 12px; border: 2px solid var(--edge, var(--line)); border-radius: 14px; background: var(--surface); color: var(--ink); font: 700 16px/1.25 var(--round, inherit); text-align: left; cursor: pointer; overflow-wrap: anywhere; touch-action: manipulation; }
  .ke-opt kbd { flex: none; display: grid; place-items: center; width: 1.9em; height: 1.9em; border-radius: 10px; background: var(--oc, var(--accent)); color: var(--accent-ink, #fff); font: inherit; }
  .ke-opt[aria-pressed="true"] { background: var(--accent-soft); outline: 3px solid var(--ink); outline-offset: 1px; }
  .ke-opt:disabled { cursor: default; }
  .ke-opt:disabled:not([aria-pressed="true"]) { opacity: .5; }
  .ke-opt:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  .ke-numrow { display: flex; align-items: center; justify-content: center; gap: 14px; }
  .ke-step { width: 52px; height: 52px; padding: 0; font-size: 26px; font-weight: 700; flex: none; }
  .ke-num { min-width: 4ch; font: 900 clamp(34px, 11vw, 48px) var(--round, inherit); font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
  .ke-range { width: 100%; accent-color: var(--accent); height: 32px; }
  .ke-ends { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); margin-top: -8px; }
  .ke-answer { font: 900 clamp(22px, 7vw, 32px)/1.15 var(--round, inherit); letter-spacing: -.02em; overflow-wrap: anywhere; color: var(--ink); white-space: pre-wrap; }
  .ke-ranked { margin: 0; padding: 0 0 0 1.4em; text-align: left; font-size: clamp(18px, 5.4vw, 24px); }
  .ke-ranked li { padding: 1px 0; }
  .ke-ranked li::marker { color: var(--muted); font-weight: 800; }
  .ke-reveal { display: flex; flex-direction: column; gap: 10px; width: 100%; align-items: stretch; }
  .ke-verdict { margin: 0; font: 900 clamp(22px, 6.5vw, 28px)/1.15 var(--round, inherit) !important; letter-spacing: -.02em; color: var(--ink) !important; text-wrap: balance; }
  .ke-reveal.all .ke-verdict { color: var(--ok) !important; }
  .ke-reveal.none .ke-verdict { color: var(--bad) !important; }
  .ke-truth { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px; border: 2px solid var(--accent); border-radius: var(--r-sm); background: var(--accent-soft); }
  .ke-truth small { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--ink-2); }
  .ke-cols { display: flex; justify-content: space-between; padding: 4px 10px 0 calc(10px + 1.2em + 8px); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
  .ke-guesses, .ke-board { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 4px; }
  .ke-guesses li, .ke-board li { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: var(--r-sm); background: var(--surface-2); font-size: 15px; text-align: left; }
  .ke-guesses li.ok { background: color-mix(in srgb, var(--ok) 22%, var(--surface)); }
  .ke-guesses li.me { outline: 2px solid var(--accent); }
  .ke-guesses .ke-mark { width: 1.2em; font-weight: 900; text-align: center; flex: none; }
  .ke-guesses li.ok .ke-mark { color: var(--ok); }
  .ke-guesses li.no .ke-mark { color: var(--bad); }
  .ke-who { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .ke-guesses .nm { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ke-guesses .ke-guess { color: var(--ink-2); overflow-wrap: anywhere; }
  .ke-res { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 1px; max-width: 45%; }
  .ke-judge { font-size: 12px; font-weight: 700; color: var(--muted); text-align: right; }
  .ke-guesses li.ok .ke-judge { color: var(--ok); }
  .ke-guesses li.no .ke-judge { color: var(--bad); }
  .ke-next { font-size: 14px; font-weight: 650; color: var(--muted); margin: 0; text-align: center; }
  .ke-board li.lead { background: var(--accent-soft); }
  .ke-board li.me { outline: 2px solid var(--accent); }
  .ke-board .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ke-guesses .plus, .ke-board .plus { font-size: 13px; font-weight: 800; color: var(--ok); min-width: 2.2em; text-align: right; }
  .ke-guesses .plus { font-size: 16px; }
  .ke-guesses li:not(.ok) .plus { color: var(--muted); }
  .ke-board .pts { font-weight: 800; font-variant-numeric: tabular-nums; min-width: 1.6em; text-align: right; }
  .ke-spotpts { font-weight: 650; }
  .ke-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .ke-row2 .btn { white-space: normal; height: auto; min-height: 44px; }
  .ke-play { position: fixed; inset: 0; z-index: 60; box-sizing: border-box; display: flex; flex-direction: column; gap: 14px; padding: calc(10px + var(--safe-t, 0px)) 16px calc(16px + var(--safe-b, 0px)); background: var(--bg); color: var(--ink); overflow-y: auto; }
  .ke-top { display: flex; align-items: center; gap: 10px; min-height: 40px; font-weight: 650; color: var(--muted); }
  .ke-top .ke-x { width: 40px; height: 40px; padding: 0; flex: none; }
  .ke-top span { flex: 1; text-align: right; font-variant-numeric: tabular-nums; }
  .ke-stage { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; width: min(100%, 480px); margin: 0 auto; animation: ke-in .25s var(--ease); }
  .ke-stage h2 { margin: 0; font-size: 32px; letter-spacing: -.03em; line-height: 1.1; overflow-wrap: anywhere; }
  .ke-stage p { margin: 0; color: var(--muted); font-size: 15px; text-wrap: pretty; }
  .ke-stage .ke-card { width: 100%; }
  .ke-back { align-self: flex-start; }
  .ke-tv .ke-reveal { align-items: stretch; }
  .ke-tv .ke-answer { font-size: clamp(28px, 4vw, 52px); }
  .ke-tv .ke-verdict { font-size: clamp(28px, 3.4vw, 48px) !important; }
  .ke-tv .ke-judge { font-size: clamp(13px, 1.3vw, 18px); }
  .ke-tv .ke-guesses li { font-size: clamp(16px, 1.8vw, 24px); }
  @keyframes ke-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .ke-card, .ke-stage { animation: none; } }
  /* a phone on its side: tighter, so the button stays on screen */
  @media (orientation: landscape) and (max-height: 600px) {
    .ke-play { gap: 4px; padding-top: calc(4px + var(--safe-t, 0px)); padding-bottom: calc(8px + var(--safe-b, 0px)); }
    .ke-top { min-height: 32px; }
    .ke-stage { gap: 8px; width: min(100%, 560px); }
    .ke-stage h2 { font-size: 24px; }
  }
  @media (max-width: 380px) { .ke-names, .ke-opts.many, .ke-row2 { grid-template-columns: 1fr; } .ke-stage h2 { font-size: 27px; } }`;

  App.register({
    id: 'know-each-other',
    name: T('How well do you know each other?', 'Hoe goed ken je elkaar?'),
    cat: 'trivia',
    by: 'IAMichan',
    added: '2026-12-09',
    changes: [{ by: 'IAMichan', date: '2026-12-12', what: T('Fits a phone on its side.', 'Past op een liggende telefoon.') },
      { by: 'IAMichan', date: '2026-12-13', what: T('A clearer reveal: who knew it, the real answer, and every guess with how it did.', 'Een duidelijkere onthulling: wie het wist, het echte antwoord en elke gok met hoe die uitpakte.') }],
    desc: T('One player answers a question about themselves in secret, the others guess. Who knows who best?', 'Eén speler beantwoordt in het geheim een vraag over zichzelf, de anderen raden. Wie kent wie het best?'),
    tags: 'know each other ken elkaar couples stellen family familie friends vrienden colleagues collega team building teambuilding kids kinderen questions vragen guess raden party feest group groep pass phone doorgeven newlywed',
    badge: T('New', 'Nieuw'),
    icon: ICON,
    art: ART,
    data: ['know-each-other'],
    players: { min: MIN, max: MAX },
    multiplayer: { min: MIN, max: NET_MAX },
    online: true,
    setup: true,
    surprise: false, // needs a group: not for 'Surprise me'
    async: false,
    // points only change the game in the Sandbox (on one device); the big screen and devices use the defaults
    tune: [
      { key: 'exact', name: T('Points for spot on', 'Punten voor precies goed'), desc: T('For a number spot on or a whole ranking right.', 'Voor een getal precies goed of een hele volgorde goed.'), min: 1, max: 5, step: 1, def: PTS.exact },
      { key: 'close', name: T('Points for close', 'Punten voor dichtbij'), desc: T('For a number close by or the right number one of a ranking.', 'Voor een getal dichtbij of de juiste nummer één van een volgorde.'), min: 0, max: 3, step: 1, def: PTS.close },
      { key: 'spot', name: T('Points for being known', 'Punten voor gekend worden'), desc: T('What the player in the spotlight gets for every player who scored.', 'Wat de speler aan de beurt krijgt voor elke speler die scoorde.'), min: 0, max: 3, step: 1, def: PTS.spot },
    ],
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move between the answers', 'Tussen de antwoorden bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap an answer, then Lock in', 'Tik op een antwoord en Vastzetten'), do: T('Choose, lock in, next', 'Kiezen, vastzetten, verder') },
    ],
    help: T(`<p>A party game for 2 to 8 players. How well do you really know each other?</p>
      <ol><li><b>One player is in the spotlight</b> and answers a question about themselves, in secret.</li>
      <li><b>The others guess</b> what they answered.</li>
      <li><b>Reveal</b>: see who knew it. Then the next player is in the spotlight.</li></ol>
      <h4>Kinds of questions</h4>
      <ul><li>Two options or multiple choice: pick one.</li><li>A number: slide or tap − and +.</li><li>A ranking: tap the four things in order, from the top down.</li><li>Who of us…?: pick one of the players (yourself too).</li></ul>
      <h4>Points</h4>
      <ul><li>A right guess: <b>+1</b>. A number spot on or the whole ranking right: <b>+2</b>; a number close by (within a tenth of the range) or the right number one: <b>+1</b>.</li>
      <li>The player in the spotlight gets <b>+1</b> for every player who scored: the better they know you, the more you get.</li></ul>
      <h4>Three ways to play</h4>
      <ul><li><b>One phone</b>: pass it round. Everyone answers or guesses in secret, then the phone goes in the middle for the reveal.</li>
      <li><b>Everyone on their own phone</b>: Nearby (no internet needed) or Online with a room code.</li>
      <li><b>Big screen</b>: a TV or laptop shows the questions and the reveal, everyone answers on their phone.</li></ul>
      <p>Theme packs: family, friends, couples, colleagues and kids, or everything mixed.</p>`,
    `<p>Een feestspel voor 2 tot 8 spelers. Hoe goed ken je elkaar echt?</p>
      <ol><li><b>Eén speler is aan de beurt</b> en beantwoordt in het geheim een vraag over zichzelf.</li>
      <li><b>De anderen raden</b> wat die antwoordde.</li>
      <li><b>Onthul</b>: zie wie het wist. Daarna is de volgende speler aan de beurt.</li></ol>
      <h4>Soorten vragen</h4>
      <ul><li>Twee opties of meerkeuze: kies er één.</li><li>Een getal: schuif of tik op − en +.</li><li>Een volgorde: tik de vier dingen op volgorde aan, van boven naar beneden.</li><li>Wie van ons…?: kies een van de spelers (ook jezelf).</li></ul>
      <h4>Punten</h4>
      <ul><li>Goed geraden: <b>+1</b>. Een getal precies goed of de hele volgorde goed: <b>+2</b>; een getal dichtbij (binnen een tiende van het bereik) of de juiste nummer één: <b>+1</b>.</li>
      <li>De speler aan de beurt krijgt <b>+1</b> voor elke speler die scoorde: hoe beter ze je kennen, hoe meer je krijgt.</li></ul>
      <h4>Drie manieren om te spelen</h4>
      <ul><li><b>Eén telefoon</b>: geef hem door. Iedereen antwoordt of raadt in het geheim, daarna gaat de telefoon in het midden voor de onthulling.</li>
      <li><b>Iedereen op een eigen telefoon</b>: Dichtbij (zonder internet) of Online met een kamercode.</li>
      <li><b>Groot scherm</b>: een tv of laptop toont de vragen en de onthulling, iedereen antwoordt op de eigen telefoon.</li></ul>
      <p>Themapakketten: familie, vrienden, stellen, collega’s en kinderen, of alles door elkaar.</p>`),
    bestLabel: (rec) => { const v = rec.get('stat:games', 0); return v ? T(v + (v === 1 ? ' game' : ' games'), v + (v === 1 ? ' potje' : ' potjes')) : null; },
    achievements: [
      { id: 'open', name: T('Open Book', 'Open boek'), desc: T('Everyone guesses your answer right in one round.', 'Iedereen raadt in één ronde jouw antwoord goed.'), icon: 'party', test: (e) => !!(e.data && e.data.perfect >= 1) },
      { id: 'full', name: T('Full Table', 'Volle tafel'), desc: T('Play with 8 players on one device.', 'Speel met 8 spelers op één toestel.'), icon: 'users', test: (e) => !!(e.data && e.data.n >= 8) },
      { id: 'long', name: T('Deep Talk', 'Diepgang'), desc: T('Answer 15 questions in one game.', 'Beantwoord 15 vragen in één potje.'), icon: 'clock', test: (e) => !!(e.data && e.data.rounds >= 15) },
    ],
    css,
    tv: TV,

    mount(root, ctx) {
      const { h } = ctx;
      const ico = (n) => App.icon(n);
      const app = h('div', { class: 'ke' });
      root.appendChild(app);
      const show = (...kids) => { ctx.put(app, kids); window.scrollTo(0, 0); };
      const pts = () => ({ exact: ctx.tune('exact'), close: ctx.tune('close'), spot: ctx.tune('spot') });

      /* ---------- settings and players ---------- */
      const fromShell = ctx.mode === 'local' && Array.isArray(ctx.players) && ctx.players.length >= MIN;
      const defName = (i) => T('Player ', 'Speler ') + (i + 1);
      let names = (() => {
        if (fromShell) return ctx.players.slice(0, MAX).map((p) => String(p.name || ''));
        const saved = ctx.setting('names', null);
        if (Array.isArray(saved) && saved.length >= MIN && saved.length <= MAX && saved.every((s) => typeof s === 'string')) return saved.slice();
        return [0, 1, 2].map(defName);
      })();
      const avatars = fromShell ? ctx.players.slice(0, MAX).map((p) => p.avatar || '') : [];
      const S = {
        pack: PACKS.some((p) => p[0] === ctx.setting('pack', 'mix')) ? ctx.setting('pack', 'mix') : 'mix',
        laps: LAPS.some((l) => l[0] === String(ctx.setting('laps', '1'))) ? String(ctx.setting('laps', '1')) : '1',
      };
      const set = (k, v) => { S[k] = v; ctx.setSetting(k, v); };
      function cleanNames() {
        const seen = new Set();
        return names.map((raw, i) => {
          let n = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, NAME_LEN) || defName(i);
          if (seen.has(n.toLowerCase())) { let k = 2; while (seen.has((n + ' ' + k).toLowerCase())) k++; n = n + ' ' + k; }
          seen.add(n.toLowerCase());
          return n;
        });
      }
      function av(i, big) {
        const a = avatars[i];
        if (a) return h('span', { class: 'ke-av emoji' + (big ? ' big' : ''), 'aria-hidden': 'true' }, App.profile.art(a));
        return h('span', { class: 'ke-av' + (big ? ' big' : ''), 'aria-hidden': 'true', style: { background: 'var(' + COLS[i % COLS.length] + ')' } }, initial(names[i]));
      }
      const labelOf = (list, v) => (list.find((o) => o[0] === v) || list[0])[1];

      /* ---------- the start screen: a wizard (players, questions, turns), then an overview with Play ---------- */
      function playersBody() {
        const n = () => names.length;
        const count = h('b');
        const list = h('div', { class: 'ke-names' });
        const minus = h('button', { class: 'btn', type: 'button', 'aria-label': T('One player less', 'Eén speler minder'), onclick: () => { if (n() > MIN) { names.pop(); ctx.sfx.tap(); draw(); } } }, '−');
        const plus = h('button', { class: 'btn', type: 'button', 'aria-label': T('One player more', 'Eén speler meer'), onclick: () => {
          if (n() >= MAX) return;
          names.push(defName(n())); ctx.sfx.tap(); draw();
          const last = list.lastElementChild; if (last) { last.focus(); last.select(); }
        } }, '+');
        const draw = () => {
          count.textContent = T(`${n()} players`, `${n()} spelers`);
          minus.disabled = n() <= MIN; plus.disabled = n() >= MAX;
          list.replaceChildren(...names.map((nm, i) => h('input', { class: 'input', value: nm, maxlength: NAME_LEN, autocomplete: 'off', enterkeyhint: 'next', 'aria-label': T('Name of player ', 'Naam van speler ') + (i + 1),
            oninput: (e) => { names[i] = e.target.value; },
            onfocus: (e) => { if (e.target.value === defName(i)) e.target.select(); },
            onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); const nx = list.children[i + 1]; if (nx) nx.focus(); else e.target.blur(); } } })));
        };
        draw();
        return [h('div', { class: 'ke-stepper' }, minus, count, plus), list];
      }
      function setup() {
        const players = {
          label: T('Players', 'Spelers'),
          title: T('Who is playing?', 'Wie spelen er mee?'),
          hint: T(`${MIN} to ${MAX} players, passing this device round. Tap a name to change it.`, `${MIN} tot ${MAX} spelers, die dit toestel doorgeven. Tik op een naam om hem te veranderen.`),
          body: fromShell ? null : playersBody,
          summary: () => (fromShell
            ? h('div', { class: 'ke-pchips' }, names.map((nm, i) => h('span', { class: 'ke-pchip' }, av(i), h('span', null, nm))))
            : cleanNames().join(', ')),
        };
        const pack = {
          label: T('Questions', 'Vragen'),
          title: T('Which questions?', 'Welke vragen?'),
          hint: T('Pick the theme that fits your group.', 'Kies het thema dat bij jullie groep past.'),
          body: () => ctx.cards(PACKS.map(([v, l]) => [v, l, PACK_INFO[v]]), S.pack, (v) => set('pack', v), T('Questions', 'Vragen')),
          summary: () => labelOf(PACKS, S.pack),
        };
        const laps = {
          label: T('Turns', 'Beurten'),
          title: T('How often is everyone in the spotlight?', 'Hoe vaak is iedereen aan de beurt?'),
          hint: T('In the spotlight you answer a question about yourself; the rest guesses.', 'Aan de beurt beantwoord je een vraag over jezelf; de rest raadt.'),
          body: () => {
            const total = h('small', { class: 'ke-total' });
            const paint = () => { const q = names.length * Number(S.laps); total.textContent = T(`${q} questions in total`, `${q} vragen in totaal`); };
            paint();
            return [ctx.seg(LAPS, S.laps, (v) => { set('laps', v); paint(); }), total];
          },
          summary: () => labelOf(LAPS, S.laps) + ' · ' + T(`${names.length * Number(S.laps)} questions`, `${names.length * Number(S.laps)} vragen`),
        };
        const wizard = ctx.wizard({
          steps: [players, pack, laps],
          remember: 'setup',
          done: { label: T('Play on this device', 'Speel op dit toestel'), icon: 'play', onClick: start },
        });
        const tvBtn = !fromShell && App.shell && App.shell.tvButton ? App.shell.tvButton(ctx.game) : null;
        show(h('div', { class: 'ke-card' },
          h('div', { class: 'ke-hero', html: '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART + '</svg>' }),
          h('h3', null, T('How well do you know each other?', 'Hoe goed ken je elkaar?')),
          h('p', null, T('One player answers a question about themselves in secret. The others guess. The better you know each other, the more points.', 'Eén speler beantwoordt in het geheim een vraag over zichzelf. De anderen raden. Hoe beter je elkaar kent, hoe meer punten.')),
          h('div', { class: 'ke-how' },
            h('div', null, h('b', null, '1'), T('Answer in secret', 'Antwoord in het geheim')),
            h('div', null, h('b', null, '2'), T('The others guess', 'De anderen raden')),
            h('div', null, h('b', null, '3'), T('Who knew it?', 'Wie wist het?')))),
        h('div', { class: 'ke-card ke-wiz' }, wizard),
        fromShell ? null : h('div', { class: 'ke-card' },
          h('h3', null, T('Everyone on their own phone?', 'Iedereen op een eigen telefoon?')),
          h('p', null, T('Answer and guess on your own screen: Nearby without internet, Online with a room code, or with a TV as the big screen.', 'Antwoord en raad op je eigen scherm: Dichtbij zonder internet, Online met een kamercode, of met een tv als groot scherm.')),
          h('div', { class: 'ke-modes' },
            h('button', { class: 'btn block lg', type: 'button', onclick: devices }, ico('wifi'), T('Play on several devices', 'Speel op meerdere toestellen')),
            tvBtn)));
      }

      /* ---------- one device: pass the phone ---------- */
      let G = null; // { names, pts, r, rounds, qs, perfect, right }
      function start() {
        names = cleanNames();
        if (!fromShell) ctx.setSetting('names', names);
        const N = names.length;
        const rounds = N * Number(S.laps);
        G = { names, pts: new Array(N).fill(0), r: 0, rounds, qs: deal(ctx.shuffle, S.pack, rounds), perfect: 0, right: 0 };
        ctx.sfx.good();
        round();
      }
      function round() {
        const N = G.names.length;
        const spot = G.r % N;
        let qi = G.qs[G.r] != null ? G.qs[G.r] : another(ctx.shuffle, S.pack, []);
        const order = G.names.map((_, k) => (spot + k) % N); // the spotlight first, then round the table
        const ov = h('div', { class: 'ke-play', role: 'dialog', 'aria-modal': 'true', 'aria-label': G.names[spot] });
        root.appendChild(ov);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        let step = 0, ans = null;
        const guesses = {};
        const q = () => question(qi);
        const top = () => h('div', { class: 'ke-top' },
          h('button', { class: 'btn ghost ke-x', type: 'button', 'aria-label': T('Stop this round', 'Deze ronde stoppen'), title: T('Stop this round', 'Deze ronde stoppen'), onclick: abort }, ico('x')),
          h('span', null, T(`Question ${G.r + 1} of ${G.rounds}`, `Vraag ${G.r + 1} van ${G.rounds}`)));
        const stage = (...kids) => { ov.replaceChildren(top(), h('div', { class: 'ke-stage' }, kids)); };
        function abort() {
          App.modal((close) => [h('h2', null, T('Stop this game?', 'Dit potje stoppen?')),
            h('p', { class: 'sub' }, T('You go to the final score with the points so far.', 'Je gaat naar de eindstand met de punten tot nu toe.')),
            h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Keep playing', 'Verder spelen')),
              h('button', { class: 'btn danger', onclick: () => { close(); ov.remove(); end(); } }, T('Stop', 'Stoppen')))]);
        }
        // 1. the question, for everyone; the player in the spotlight takes the phone
        function intro() {
          stage(av(spot, true),
            h('p', null, T(`Question for ${G.names[spot]}`, `Vraag voor ${G.names[spot]}`)),
            h('div', { class: 'ke-card' }, h('div', { class: 'ke-chips' }, h('span', { class: 'ke-chip' }, kindLabel(q()))), h('h3', { class: 'ke-q' }, q().text)),
            h('p', null, T(`${G.names[spot]} answers in secret, then everyone else guesses.`, `${G.names[spot]} antwoordt in het geheim, daarna raadt de rest.`)),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ctx.sfx.tap(); turn(); } }, T(`I'm ${G.names[spot]}`, `Ik ben ${G.names[spot]}`)),
            h('button', { class: 'btn block', type: 'button', onclick: () => {
              const i = another(ctx.shuffle, S.pack, G.qs.concat(qi));
              if (i != null) { qi = i; ctx.sfx.tap(); intro(); }
            } }, ico('restart'), T('Another question', 'Andere vraag')));
        }
        // 2. pass the phone to the next player
        function pass() {
          const s = order[step];
          stage(av(s, true),
            h('p', null, T('Pass the phone to', 'Geef de telefoon door aan')),
            h('h2', null, G.names[s]),
            h('p', null, T('Make sure nobody else can see the screen.', 'Zorg dat niemand anders het scherm kan zien.')),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ctx.sfx.tap(); turn(); } }, T(`I'm ${G.names[s]}`, `Ik ben ${G.names[s]}`)));
        }
        // 3. answer (spotlight) or guess (everyone else), in secret
        function turn() {
          const s = order[step];
          const me = s === spot;
          stage(h('div', { class: 'ke-card' },
            h('small', { class: 'ke-for' }, me ? T('Your question', 'Jouw vraag') : T(`Question for ${G.names[spot]}`, `Vraag voor ${G.names[spot]}`)),
            h('h3', { class: 'ke-q' }, q().text),
            h('p', { class: 'ke-tipbig' }, me ? T('Answer honestly. The others guess what you chose.', 'Antwoord eerlijk. De anderen raden wat je kiest.') : T(`What will ${G.names[spot]} answer?`, `Wat antwoordt ${G.names[spot]}?`)),
            input(q(), G.names, (v) => {
              if (me) ans = v; else guesses[s] = v;
              ctx.sfx.tap();
              ctx.vibrate(15);
              step++;
              ctx.timeout(() => (step < N ? pass() : ready()), 120);
            }, { lockLabel: me ? T('Lock in and pass on', 'Vastzetten en doorgeven') : step === N - 1 ? T('Lock in', 'Vastzetten') : T('Lock in and pass on', 'Vastzetten en doorgeven') })));
        }
        // 4. everyone has had a turn: the phone goes in the middle
        function ready() {
          stage(h('div', { class: 'ke-hero', html: '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART + '</svg>' }),
            h('h2', null, T('Everyone has guessed', 'Iedereen heeft geraden')),
            h('p', null, T('Put the phone in the middle so everyone can see it.', 'Leg de telefoon in het midden, zodat iedereen hem kan zien.')),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ov.remove(); reveal(); } }, ico('sparkle'), T('Reveal', 'Onthullen')));
        }
        function reveal() {
          const t = tally(q(), spot, ans, guesses, N, pts());
          t.plus.forEach((p, s) => { G.pts[s] += p; });
          if (t.right === N - 1) G.perfect++;
          G.right += t.right;
          G.r++;
          if (t.right) ctx.sfx.win(); else ctx.sfx.bad();
          show(h('div', { class: 'ke-card' },
            h('div', { class: 'ke-chips' }, h('span', { class: 'ke-chip' }, T(`Question ${G.r} of ${G.rounds}`, `Vraag ${G.r} van ${G.rounds}`))),
            h('small', { class: 'ke-for' }, T(`Question for ${G.names[spot]}`, `Vraag voor ${G.names[spot]}`)),
            h('h3', { class: 'ke-q' }, q().text),
            revealEl(q(), G.names, spot, ans, guesses, t.plus, -1)),
          h('div', { class: 'ke-card' }, h('small', { class: 'ke-for' }, T('Scores', 'Stand')), boardEl(G.names, G.pts, t.plus, -1)),
          G.r < G.rounds ? h('p', { class: 'ke-next' }, T(`Next up: ${G.names[G.r % N]} answers.`, `Hierna antwoordt ${G.names[G.r % N]}.`)) : null,
          G.r < G.rounds
            ? h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ctx.sfx.tap(); round(); } }, ico('arrowR'), T('Next question', 'Volgende vraag'))
            : h('button', { class: 'btn primary block lg', type: 'button', onclick: end }, ico('trophy'), T('Final score', 'Eindstand')),
          G.r < G.rounds ? h('button', { class: 'btn block', type: 'button', onclick: end }, ico('flag'), T('End game', 'Spel afsluiten')) : null);
        }
        intro();
      }
      function end() {
        if (!G) return;
        const res = result(G.pts);
        const N = G.names.length;
        ctx.setStat('games', ctx.stat('games', 0) + 1);
        ctx.finish({
          win: true, winner: res.winner, ranking: res.order, points: G.pts.slice(),
          data: { n: N, rounds: G.r, perfect: G.perfect, right: G.right },
          title: res.winner < 0 ? T('A tie at the top', 'Gedeelde eerste plaats') : T(`${G.names[res.winner]} wins`, `${G.names[res.winner]} wint`),
          text: T(`${N} players · ${G.r} questions · ${G.right} right guesses`, `${N} spelers · ${G.r} vragen · ${G.right} keer goed geraden`),
          stats: res.order.map((s) => [G.names[s], G.pts[s] + (G.pts[s] === 1 ? T(' point', ' punt') : T(' points', ' punten'))]),
        });
      }

      /* ---------- several devices: ctx.multiplayer (Nearby or Online) ---------- */
      let mp = null, off = null;
      function devices() {
        if (mp) { try { mp.close(); } catch (_e) {} mp = null; }
        const holder = h('div');
        show(h('button', { class: 'btn ghost ke-back', type: 'button', onclick: () => { if (mp) { try { mp.close(); } catch (_e) {} mp = null; } setup(); } }, ico('back'), T('Back', 'Terug')), holder);
        startRoom(holder);
      }
      function startRoom(holder) {
        mp = ctx.multiplayer({
          min: MIN, max: NET_MAX,
          title: T('How well do you know each other?', 'Hoe goed ken je elkaar?'),
          options: TV_OPTS,
          onStart(room, stage, info) {
            if (off) { off(); off = null; }
            const N = room.players.length;
            const names = () => room.players.map((p) => p.name || '?');
            const opts = Object.assign({ pack: 'mix', laps: '1' }, room.options || {}, info.options || {});
            const pack = PACKS.some((p) => p[0] === opts.pack) ? opts.pack : 'mix';
            let E = null;
            const finish = (p, perfect) => {
              const res = result(p);
              const nm = names();
              const win = res.order[0] === room.seat && res.winner === room.seat;
              ctx.setStat('games', ctx.stat('games', 0) + 1);
              ctx.finish({
                win,
                data: { n: N, rounds: E ? E.rounds : 0, perfect: perfect || 0 },
                title: win ? T('You win!', 'Jij wint!') : res.winner < 0 ? T('A tie at the top', 'Gedeelde eerste plaats') : T(`${nm[res.winner]} wins!`, `${nm[res.winner]} wint!`),
                stats: res.order.map((s) => [nm[s], String(p[s])]),
                again: room.host ? T('Back to lobby', 'Terug naar lobby') : T('Wait for next round', 'Wacht op volgende ronde'),
                onAgain: () => { ctx.finishedReset(); mp.showLobby(); },
              });
            };
            const view = seatView({
              me: room.seat, stage, names,
              send: (m) => (room.host ? (m.t === 'a' ? E.answer(room.seat, m.r, m.v) : E.guess(room.seat, m.r, m.v)) : room.sendToHost(m)),
              host: room.host ? { next: () => E.next(), skip: () => E.skip(), reveal: () => E.reveal() } : null,
              onEnd: finish,
            });
            if (room.host) {
              E = engine({
                n: N, rng: App.makeRng((info.seed >>> 0) || room.seed || 1), pack, laps: Math.max(1, Math.min(3, +opts.laps || 1)),
                send: (m) => { room.send(m); view.handle(m); },
                live: () => room.players.filter((p) => p.connected !== false).map((p) => p.seat),
                change: () => {},
              });
              const offM = room.onMessage((m, from) => {
                if (!m || typeof m !== 'object' || !Number.isInteger(from)) return;
                if (m.t === 'a') E.answer(from, m.r, m.v);
                else if (m.t === 'g') E.guess(from, m.r, m.v);
              });
              const offP = room.onPlayers ? room.onPlayers(() => E.lost()) : null;
              off = () => { offM(); if (offP) offP(); };
              E.next();
            } else {
              off = room.onMessage((m, from) => { if (from === 0) view.handle(m); });
            }
          },
          onStop() { if (off) { off(); off = null; } },
        }, holder);
      }

      // a room the shell already joined or hosts (#/join, #/nearby, #/online) goes straight to the devices
      const pend = App.room && App.room.takePending ? App.room.takePending(ctx.game.id) : null;
      if (pend) App.room.setPending(pend);
      if (pend || (ctx.session && (ctx.session.room || ctx.session.hostVia))) {
        const holder = h('div');
        show(holder);
        startRoom(holder);
      } else setup();
      ctx.cleanup(() => { if (off) { off(); off = null; } });
    },
  });
})(window.App);
