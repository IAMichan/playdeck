/* Board game engine. A turn-based game only supplies rules and a view;
   the engine handles playing against the computer, together on one device, Nearby and Online.

   App.registerBoardGame({
     id, name, cat, desc, icon, help?, css?, players: { min, max },
     options?: [{ key, label, choices: [[value, label]], def }],
     rules: {
       setup(rng, options, nPlayers) → state        // JSON-serializable, with state.turn (index of the player to move)
       moves(state) → move[]                         // legal moves of the player to move ([] = passing not possible)
       apply(state, move) → state                    // pure: return a new state
       result(state) → null | { winner: index | -1 } // -1 = draw
       evaluate?(state, player) → number             // for the default AI (minimax)
       ai?(state, level, rng, ctl) → move | Promise<move> // custom AI (overrides minimax); an AI that thinks in
                                                     // time slices returns a Promise and stops once ctl.cancelled
       autoPass?: true                               // with no moves the turn passes automatically (Reversi)
       pass?(state) → state                          // how a turn is passed
       valid?(state, move) → bool                    // for games with too many moves to enumerate (Woordbord);
                                                     // moves() then only returns [] once the game is over
       points?(state, seat) → number                 // with `score`: the score of `seat` in a round against the
                                                     // computer (called after every move and at the end)
     },
     score?: { unit, better }, daily?: true, duel?: false, bestLabel?(rec)  // as in App.register, see below
     view: { mount(el, api) → { render(state, info) } },
     undo?: false                                    // no 'Undo' against the computer (hidden information)
     replay?: false                                  // don't record replays (js/shell/replay.js)
   })

   Score, daily challenge and duels: with `score` and `rules.points`, a round against the computer ends with
   ctx.finish({ score: rules.points(state, mySeat) }), so it gets records, leaderboards and duels like a solo game, and
   with `daily: true` it takes part in the daily challenge. Daily challenges and duels skip the setup screen and play
   straight against the computer, with the fixed seed and options (the computer's level is the option 'ai', default
   normal). Rounds together on one device or with other devices never get a score.

   api.move(m) makes a move for the player to move (if that player is local),
   api.legal(state) returns the legal moves, api.ctx is the regular game context.

   Watching (a spectator, or the big screen that hosts a room, js/shell/tv.js): kind 'watch' shows the same board
   without a local player; it catches up from the host's snapshot ({ seed, moves, score, round }, room.setSnapshot).
   tune (docs/game-contract.md): rules are pure, so they get the values through options. options.tune holds every value
   of the game's tune list as ctx.tune() gives it (the defaults, or the Sandbox values in the Sandbox), so setup() can
   copy what it needs into the state. Values the view uses (speeds, animations) it reads with api.ctx.tune().
   Rounds with other devices (Nearby, Online, At your pace) always get the defaults: everyone plays the same rules.

   At your pace (mode 'async'): a two-player game stored on the server. Each player moves
   whenever it suits them; the moves are replayed from the seed, so rules must be
   deterministic and moves must stay small and JSON-serializable.

   Replays: every finished round is recorded as { g, s (seed), o (options), p (players), m (moves), w, f (hash of
   the final state) } and kept in App.replays (the last few per game, per profile). js/shell/replay.js (loaded on
   demand) plays it back with the game's own view in mode 'replay' and shares it as a link. */
(function (App) {
  'use strict';
  /** Colour for the opponent: bright and clearly different from the player's own profile colour. */
  const rival = (mine) => ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33'].find((c) => c.toLowerCase() !== String(mine || '').toLowerCase());
  const { h, icon } = App;
  const T = App.T;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const AI_LEVELS = [['0', T('Easy', 'Makkelijk')], ['1', T('Normal', 'Normaal')], ['2', T('Hard', 'Moeilijk')]];

  /* ---------- how long the computer takes over a move ----------
     As long as a person would, so you see what it does: quick when forced, longer with many choices, faster in the
     opening and on a second move in one turn, a little longer when hard, now and then a hesitation. u in [0, 1). */
  function thinkMs({ moves = 1, level = 1, nth = 0, again = false, u = 0.5 } = {}) {
    if (moves <= 1) return Math.round(380 + u * 220);
    const ms = (560 + 240 * Math.log2(moves)) * ([0.85, 1, 1.15][+level] || 1) * (nth === 0 ? 0.55 : nth === 1 ? 0.75 : 1) * (again ? 0.55 : 1)
      * (u > 0.9 ? 1.45 + (u - 0.9) * 3 : 0.75 + u * 0.5);
    return Math.round(Math.max(420, Math.min(3400, ms)));
  }
  /* The player's pace for the computer (Settings, and beside its level); it never changes how well it plays. */
  const PACES = [['fast', T('Fast', 'Snel'), 0.45], ['normal', T('Normal', 'Normaal'), 1], ['calm', T('Calm', 'Rustig'), 1.6]];
  const paceOf = () => PACES.find((p) => p[0] === App.store.get('aiPace')) || PACES[1];
  const pace = { get: () => paceOf()[2], key: () => paceOf()[0], set: (v) => App.store.set('aiPace', v), choices: PACES.map((p) => p.slice(0, 2)) };

  /* ---------- default AI: minimax with alpha-beta ---------- */
  function minimaxAI(rules, state, level, rng) {
    const ms = rules.moves(state);
    if (!ms.length) return null;
    if (level === 0 && rng.chance(0.6)) return rng.pick(ms);
    if (!rules.evaluate) return rng.pick(ms);
    const me = state.turn, depth = [1, 3, 5][level] || 3;
    const deadline = performance.now() + 900;
    function search(s, d, alpha, beta) {
      const r = rules.result(s);
      if (r) return r.winner === me ? 1e6 + d : r.winner === -1 ? 0 : -1e6 - d;
      if (d === 0 || performance.now() > deadline) return rules.evaluate(s, me);
      let list = rules.moves(s);
      if (!list.length) { if (!rules.autoPass) return rules.evaluate(s, me); return search(rules.pass ? rules.pass(s) : Object.assign({}, s, { turn: 1 - s.turn }), d - 1, alpha, beta); }
      const maxing = s.turn === me;
      let best = maxing ? -Infinity : Infinity;
      for (const m of list) {
        const v = search(rules.apply(s, m), d - 1, alpha, beta);
        if (maxing) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = null, bv = -Infinity;
    for (const m of rng.shuffle(ms.slice())) {
      const v = search(rules.apply(state, m), depth - 1, -Infinity, Infinity) + rng.next() * 0.01;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  const css = `
  .tb-players { display: flex; gap: 8px; width: 100%; max-width: 520px; }
  .tb-player { flex: 1; display: flex; align-items: center; gap: 9px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); transition: border-color .2s, box-shadow .2s, opacity .2s; min-width: 0; }
  .tb-player.gone { opacity: .48; }
  .tb-player > div { min-width: 0; }
  .tb-player b { display: block; font-size: 14px; font-weight: 620; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tb-player small { display: block; font-size: 11.5px; color: var(--muted); }
  .tb-player .sw { width: 14px; height: 14px; border-radius: 50%; flex: none; }
  .tb-player.turn { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
  .tb-players:has(.tb-player:nth-child(4)) { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); }
  @media (max-width: 520px) { .tb-players:has(.tb-player:nth-child(3)) { display: grid; grid-template-columns: 1fr 1fr; } }
  .tb-player .sc { margin-left: auto; font-weight: 680; font-variant-numeric: tabular-nums; font-size: 17px; }
  .tb-setup { width: 100%; max-width: 520px; display: flex; flex-direction: column; gap: 10px; }
  .tb-mode { display: flex; align-items: center; gap: 14px; padding: 16px; border-radius: 16px; border: 1px solid var(--line); background: var(--surface); cursor: pointer; text-align: left; transition: border-color .15s, transform .15s; width: 100%; }
  @media (hover: hover) { .tb-mode:hover { border-color: var(--line-2); transform: translateY(-1px); } }
  .tb-mode .gi { width: 44px; height: 44px; }
  .tb-mode b { display: block; font-size: 15px; font-weight: 620; }
  .tb-mode small { color: var(--muted); font-size: 13px; }
  .tb-mode .chev { margin-left: auto; color: var(--muted); width: 18px; height: 18px; flex: none; }
  `;

  const boardGames = new Set();
  const defs = {};

  /* ---------- saved replays: the last RP_GAME per game and RP_ALL in total, per profile ---------- */
  const RP_GAME = 5, RP_ALL = 20, RP_SIZE = 12000;
  App.replays = {
    list: () => App.profile.get('replays', []),
    get: (id) => App.replays.list().find((r) => r.id === id) || null,
    save(r) {
      if (!r.m.length || JSON.stringify(r).length > RP_SIZE) return null;
      const id = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
      const per = {};
      const all = [Object.assign({ id }, r)].concat(App.replays.list()).filter((x) => (per[x.g] = (per[x.g] || 0) + 1) <= RP_GAME).slice(0, RP_ALL);
      App.profile.set('replays', all);
      return id;
    },
    remove(id) { App.profile.set('replays', App.replays.list().filter((r) => r.id !== id)); },
  };

  /** Default levels for a board game: 30 rounds against an ever stronger computer,
      across the variants of the game. A game can pass its own `levels` (or false for no levels). */
  function defaultLevels(def) {
    const opts = def.options || [];
    return {
      count: 30,
      worlds: [[T('Practice', 'Oefenen'), 1], [T('Challenge', 'Uitdaging'), 9], [T('Masterclass', 'Meesterklasse'), 21]],
      get(n) {
        const ai = n <= 8 ? '0' : n <= 20 ? '1' : '2';
        const options = { ai };
        const labels = [];
        opts.forEach((o, k) => { const c = o.choices[(n - 1 + k) % o.choices.length]; options[o.key] = c[0]; if (o.choices.length > 1) labels.push(c[1]); });
        return { options, goal: T('Beat the computer (', 'Win van de computer (') + AI_LEVELS.find((l) => l[0] === ai)[1].toLowerCase() + (labels.length ? ', ' + labels.join(', ') : '') + ')' };
      },
    };
  }

  App.registerBoardGame = function (def) {
    const { rules, view } = def;
    defs[def.id] = def;
    const game = {
      id: def.id, name: def.name, cat: def.cat || 'board', desc: def.desc, icon: def.icon,
      help: def.help, tags: def.tags, badge: def.badge, order: def.order, art: def.art,
      by: def.by, added: def.added, credits: def.credits, changes: def.changes, needs: def.needs, data: def.data, tutorial: def.tutorial, controls: def.controls, tune: def.tune,
      players: def.players || { min: 2, max: 2 }, online: def.online !== false, board: true, setup: true,
      async: def.async !== false && def.online !== false,
      css: css + (def.css || ''),
      bestLabel: def.bestLabel || ((rec) => { const w = rec.get('stat:aiwins', 0); return w ? w + T('× beaten the computer', '× gewonnen van de computer') : null; }),
      score: def.score, daily: def.daily, duel: def.duel,
      achievements: def.achievements,
      levels: def.levels === false ? undefined : def.levels || defaultLevels(def),
      mount(root, ctx) {
        const mode = ctx.mode;
        // a level, the daily challenge or a duel: straight against the computer, with the fixed seed and options
        if (mode === 'level' || ((mode === 'daily' || mode === 'duel') && game.score)) {
          const me = App.profile.active(), lv = +(ctx.option('ai', '1'));
          return startMatch(root, ctx, { kind: 'ai', level: lv, seed: ctx.seed, players: [{ name: me.name, avatar: me.avatar, color: me.color, local: true }, { name: T('Computer', 'Computer'), avatar: '🤖', color: rival(me.color), ai: true }] });
        }
        if (mode === 'replay') return App.shell.replay.stage(root, ctx, def);
        if (mode === 'nearby' || mode === 'online') return startNet(root, ctx);
        if (mode === 'async') return startAsync(root, ctx);
        if (mode === 'relay') return startRelay(root, ctx);
        if (mode === 'local' && ctx.players) return startMatch(root, ctx, { kind: 'local', players: ctx.players });
        return setupScreen(root, ctx);
      },
    };

    function optionControls(ctx) {
      return (def.options || []).map((o) => [o.label, ctx.optionSeg(o.key, o.choices, o.def)]);
    }
    function readOptions(ctx) {
      const out = {};
      (def.options || []).forEach((o) => (out[o.key] = ctx.option(o.key, o.def)));
      return out;
    }

    /* ---------- choice: against whom? ---------- */
    function setupScreen(root, ctx) {
      const me = App.profile.active();
      const level = ctx.option('ai', '1');
      const TB_ART = { bolt: 'robot', users: 'friends', wifi: 'nearby', globe: 'online' };
      const modeBtn = (ic, title, sub, fn, color) => h('button', { class: 'tb-mode', onclick: fn },
        App.shell.art ? App.shell.art(TB_ART[ic] || ic, 'tb-art') : h('div', { class: 'gi', style: { '--c': color || 'var(--accent)' } }, icon(ic)), h('div', null, h('b', null, title), h('small', null, sub)), icon('arrowR', 'chev'));
      const maxP = Math.min(6, game.players.max || 2);
      const nearbySub = maxP > 2
        ? T(`2 to ${maxP} devices, no internet needed`, `2 tot ${maxP} toestellen, geen internet nodig`)
        : T('Two devices, no internet needed', 'Twee toestellen, geen internet nodig');
      const onlineSub = maxP > 2
        ? T(`Play with up to ${maxP} friends from afar`, `Speel met tot ${maxP} vrienden op afstand`)
        : T('Play a friend from afar', 'Speel tegen een vriend op afstand');
      root.append(h('div', { class: 'tb-setup' },
        App.settingsCard([...optionControls(ctx), [T('Computer', 'Computer'), ctx.optionSeg('ai', AI_LEVELS, '1')], [T('Computer pace', 'Tempo computer'), ctx.choice(pace.choices, pace.key(), pace.set)]]),
        modeBtn('bolt', T('Against the computer', 'Tegen de computer'), T('Difficulty: ', 'Niveau ') + AI_LEVELS.find((l) => l[0] === level)[1].toLowerCase(), () => {
          root.replaceChildren();
          const lv = +level;
          startMatch(root, ctx, { kind: 'ai', level: lv, players: [{ name: me.name, avatar: me.avatar, color: me.color, local: true }, { name: T('Computer', 'Computer'), avatar: '🤖', color: rival(me.color), ai: true }] });
        }, 'var(--c-arcade)'),
        modeBtn('users', T('Together on this device', 'Samen op dit toestel'), T('Take turns, ', 'Om de beurt, ') + (game.players.max > 2 ? game.players.min + T(' to ', ' tot ') + game.players.max + T(' players', ' spelers') : T('two players', 'met z\'n tweeën')), () => App.shell.pickPlayers(game, (players) => { root.replaceChildren(); startMatch(root, ctx, { kind: 'local', players }); }), 'var(--c-board)'),
        game.online ? modeBtn('wifi', T('Nearby', 'Dichtbij'), nearbySub, () => App.shell.go('#/nearby/' + game.id), 'var(--c-words)') : null,
        game.online ? modeBtn('globe', 'Online', onlineSub, () => App.shell.go('#/online/' + game.id), 'var(--c-cards)') : null,
        game.async ? modeBtn('clock', T('At your pace', 'Op je gemak'), T('Take turns, with a notification when it\'s your move', 'Om de beurt, met een melding als je aan zet bent'), () => App.shell.go('#/turns/new/' + game.id), 'var(--c-logic)') : null,
        // an option, off by default (Settings): send every move as a link with AirDrop or Quick Share (js/shell/relay.js)
        game.async && App.store.get('relay', false) ? modeBtn('phone', T('Via AirDrop or Quick Share', 'Via AirDrop of Quick Share'), T('No network needed: send every move as a link', 'Geen netwerk nodig: stuur elke zet als link'), () => {
          const opts = readOptions(ctx);
          App.shell.lazy('relay').then((ok) => (ok ? App.shell.relay.start(game, opts) : App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'))));
        }, 'var(--c-words)') : null));
    }

    /* ---------- a round ---------- */
    function startMatch(root, ctx, cfg) {
      // the tune values: only this device's own rounds (against the computer, together on one device) can be in the Sandbox
      const tune = {};
      App.tune.items(game).forEach((t) => { tune[t.key] = cfg.kind === 'ai' || cfg.kind === 'local' ? ctx.tune(t.key) : t.feel ? ctx.tune(t.key) : t.def; });
      const options = Object.assign({}, cfg.options || readOptions(ctx), { tune });
      const players = cfg.players.map((p, i) => Object.assign({ color: App.profile.COLORS[i % 8] }, p));
      const seed = (cfg.seed != null ? cfg.seed : ctx.seed) >>> 0;
      let state = rules.setup(App.makeRng(seed), options, players.length);
      const history = [state];
      // replay: the moves so far; at[i] = number of moves at history[i], so Undo can take them back.
      // rec.m is also what a spectator who joins mid-round catches up from (room.setSnapshot).
      // without the tune values, see js/shell/replay.js
      const rec = { g: game.id, s: seed, o: Object.fromEntries(Object.entries(options).filter(([k]) => k !== 'tune')), p: players.map((p) => ({ n: p.name, a: p.avatar, c: p.color })), m: [] }, at = [0];
      let over = false, last = null, busy = false, undos = 0, played = 0;
      let lastMover = -1; // for thinkMs: who moved last, and how often each computer moved
      const aiMoves = [];
      // a thinking AI (rules.ai returning a Promise) stops when the round is left or restarted
      const aiCtl = { cancelled: false };
      ctx.cleanup(() => (aiCtl.cancelled = true));
      const legal = (s, m) => (rules.valid ? rules.moves(s).length > 0 && rules.valid(s, m) : rules.moves(s).some((x) => same(x, m)));
      const score = cfg.score || players.map(() => 0);
      // a score (game.score + rules.points) only for this device's own rounds against the computer
      const me = players.findIndex((p) => p.local && !p.ai);
      const scored = !!(game.score && rules.points && cfg.kind === 'ai' && me >= 0);
      const fixed = ctx.mode === 'level' || ctx.mode === 'daily' || ctx.mode === 'duel';

      const chips = players.map((p, i) => {
        const sc = h('span', { class: 'sc' }, score[i] || '');
        const el = h('div', { class: 'tb-player', 'data-seat': i }, h('span', { class: 'sw', style: { background: p.color } }), h('div', { style: { minWidth: 0 } }, h('b', null, p.avatar ? App.profile.who({ avatar: p.avatar, name: p.name }) : p.name), h('small', null, '')), sc);
        el._sub = el.querySelector('small'); el._sc = sc;
        return el;
      });
      const msg = h('div', { class: 'g-msg' });
      const stage = h('div', { class: 'board-stage', style: { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' } });
      const tools = h('div', { class: 'g-row' });
      root.append(h('div', { class: 'tb-players' }, chips), stage, msg, tools);

      const isLocalTurn = () => !over && !busy && players[state.turn] && (players[state.turn].local || cfg.kind === 'local');
      const api = {
        ctx, options, players,
        get state() { return state; },
        legal: (s) => rules.moves(s || state),
        myTurn: isLocalTurn,
        /** Make a move for the player to move. Returns false if the move is not allowed. */
        move(m) {
          if (!isLocalTurn()) return false;
          if (!legal(state, m)) { App.sfx.bad(); return false; }
          play(m, true);
          return true;
        },
      };
      const v = view.mount(stage, api);
      // the referee (js/shell/replay.js) looks back at the moves so far
      if (def.replay !== false && ctx.onReferee) ctx.onReferee(() => Object.assign({}, rec, { m: rec.m.slice() }));

      function info() {
        return { turn: state.turn, players, last, over, myTurn: isLocalTurn(), result: rules.result(state), localSeat: cfg.seat };
      }
      function render() {
        chips.forEach((c, i) => {
          c.classList.toggle('turn', !over && state.turn === i);
          c._sub.textContent = over ? '' : state.turn === i ? (players[i].ai ? T('thinking…', 'denkt na…') : players[i].remote ? T('to move', 'is aan zet') : T('your move', 'aan zet')) : '';
          if (rules.score) c._sc.textContent = rules.score(state, i);
        });
        v.render(state, info());
      }
      /** Apply a move plus automatic passing; returns the result (or null). */
      function step(m, quiet) {
        lastMover = state.turn;
        state = rules.apply(state, m);
        last = m; played++;
        history.push(state); rec.m.push(m); at.push(rec.m.length);
        let r = rules.result(state);
        if (!r && !rules.moves(state).length && rules.autoPass) {
          const who = players[state.turn].name;
          state = rules.pass ? rules.pass(state) : Object.assign({}, state, { turn: (state.turn + 1) % players.length });
          history.push(state); at.push(rec.m.length);
          if (!quiet) App.toast(who + T(' cannot move and passes', ' kan niet en past'));
          r = rules.result(state);
        }
        return r;
      }
      function play(m, local) {
        const moveIdx = played;
        const r = step(m);
        App.sfx.tap();
        const link = cfg.room || cfg.net;
        if (local && link) link.send({ t: 'move', n: history.length - 1, p: moveIdx, m });
        if (local && cfg.onMove) cfg.onMove(m, played - 1, state.turn, r ? r.winner : null);
        if (scored) ctx.live(rules.points(state, me));
        if (r) return end(r);
        render();
        maybeAI();
      }
      function maybeAI() {
        const p = players[state.turn];
        if (over || !p.ai) return;
        busy = true; render();
        // a human-like pause (tests keep the old short one); searching counts towards it
        const u = ctx.rand(1e6) / 1e6, seat = state.turn, from = state;
        const target = navigator.webdriver ? 380 + u * 320
          : Math.max(200, thinkMs({ moves: rules.valid ? 12 : rules.moves(state).length, level: cfg.level, nth: aiMoves[seat] | 0, again: lastMover === seat, u }) * pace.get());
        const live = () => !aiCtl.cancelled && from === state && !over;
        ctx.timeout(() => { // first let "thinking…" paint
          if (!live()) return;
          const t0 = performance.now();
          const m = rules.ai ? rules.ai(state, cfg.level, ctx.rng, aiCtl) : minimaxAI(rules, state, cfg.level, ctx.rng);
          const done = (mv) => live() && ctx.timeout(() => {
            if (!live()) return;
            busy = false;
            aiMoves[seat] = (aiMoves[seat] | 0) + 1;
            if (mv != null) play(mv, false); else render();
          }, target - (performance.now() - t0));
          // an AI that thinks in small time slices returns a Promise (Go), so the page never freezes
          if (m && typeof m.then === 'function') m.then(done, (e) => { console.error(e); done(null); });
          else done(m);
        }, 60);
      }
      function end(r, quiet) {
        over = true;
        render();
        const winner = r.winner >= 0 ? players[r.winner] : null;
        if (winner) score[r.winner] = (score[r.winner] || 0) + 1;
        chips.forEach((c, i) => (c._sc.textContent = score[i] || (rules.score ? rules.score(state, i) : '')));
        const resigned = r.resigned != null ? players[r.resigned] : null;
        msg.replaceChildren(resigned ? h('span', null, h('b', null, resigned.name), T(' resigned', ' heeft opgegeven')) : winner ? h('span', null, h('b', null, winner.name), T(' wins!', ' wint!')) : T('Draw', 'Gelijkspel'));
        if (cfg.kind === 'watch') { tools.replaceChildren(); return; } // watching: no result of your own, the players start the next round
        tools.replaceChildren(ctx.btn(fixed ? T('Play again', 'Opnieuw') : T('Another round', 'Nog een potje'), fixed ? () => ctx.restart() : rematch, 'primary', 'restart'));
        tools.firstChild.classList.remove('sm');
        if (quiet) return; // already finished earlier (At your pace: game reopened)
        const iWon = winner && (winner.local || cfg.kind === 'local') && !winner.ai;
        if (cfg.kind === 'ai' && winner && !winner.ai && !ctx.sandbox) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
        const replay = def.replay === false || ctx.sandbox ? null : App.replays.save(Object.assign(rec, { w: r.winner, f: App.hash(JSON.stringify(state)).toString(36), t: Date.now() }));
        let pending = null;
        const show = () => {
          pending = null;
          const opts = Object.assign({}, options, cfg.kind === 'ai' ? { ai: String(cfg.level) } : {});
          delete opts.tune; // the options name the variant (records, share text); tune values are not a variant
          const text = cfg.kind === 'local' ? (winner ? winner.name + T(' wins this round.', ' wint dit potje.') : T('Nobody wins this round.', 'Niemand wint dit potje.')) : '';
          const res = { finishExtra: cfg.finishExtra, hints: undos, winner: r.winner, winnerPlayer: winner, win: cfg.kind === 'local' ? !!winner : r.winner === -1 ? undefined : !!iWon, title: winner ? (cfg.kind === 'local' ? winner.name + T(' wins!', ' wint!') : iWon ? T('You won!', 'Gewonnen!') : T('You lost', 'Verloren')) : T('Draw', 'Gelijkspel'), text, options: opts, players: players.length, replay };
          if (scored) res.score = rules.points(state, me);
          // the daily challenge, a duel and a level replay the same round; elsewhere 'again' is a rematch
          if (!fixed) Object.assign(res, { onAgain: rematch, again: T('Another round', 'Nog een potje') });
          ctx.finish(res);
        };
        pending = ctx.timeout(show, 700);
        // the opponent starts a rematch before the end screen is up: record the result now, do not show the screen
        flushEnd = () => { if (pending) { clearTimeout(pending); show(); } };
      }
      let flushEnd = () => {};
      const round = cfg.round || 0;
      const link = cfg.room || cfg.net;
      function rematch() {
        if (cfg.onRematch) { flushEnd(); return cfg.onRematch(); }
        if (link) link.send({ t: 'rematch', r: round + 1 });
        doRematch();
      }
      function doRematch() {
        flushEnd();
        document.querySelectorAll('.modal-bg').forEach((m) => m.remove());
        root.replaceChildren();
        // alternate who starts by rotating the player order for local and AI
        const next = Object.assign({}, cfg, { score, seed: App.randomSeed(), round: round + 1, replay: null });
        if (link) next.seed = (cfg.seed + 1) >>> 0;
        if (!link) { next.players = cfg.players.slice(1).concat(cfg.players[0]); next.score = score.slice(1).concat(score[0]); }
        ctx.finishedReset && ctx.finishedReset();
        startMatch(root, ctx, next);
      }

      if (cfg.kind === 'ai' && def.undo !== false) {
        tools.append(
          ctx.btn(T('Undo', 'Ongedaan'), () => {
            if (over || busy) return;
            // back until it is your turn again; before your first move there is nothing to undo
            let i = history.length - 1;
            do { i--; } while (i > 0 && !players[history[i].turn].local);
            if (i < 0 || !players[history[i].turn].local) return;
            undos++;
            history.length = i + 1;
            at.length = history.length; rec.m.length = at[at.length - 1];
            state = history[i]; last = null; render();
          }, '', 'undo'));
      }
      // the host's state is what a spectator who joins now catches up from
      if (cfg.room && cfg.room.setSnapshot) cfg.room.setSnapshot(() => ({ seed: cfg.seed, moves: rec.m.slice(), score: score.slice(), round }));
      if (link) {
        // a transport/room outlives a single round: register the handlers once
        // and let them always serve the current round, otherwise they pile up with every rematch
        link._tb = {
          msg(msg, fromSeat) {
            if (!msg) return;
            if (msg.t === 'move' && !over) {
              if (fromSeat != null && fromSeat !== state.turn) return console.warn('out-of-turn move ignored', fromSeat, state.turn, msg);
              if (msg.p != null && msg.p !== played) return console.warn('stale move ignored', msg.p, played);
              if (!legal(state, msg.m)) return console.warn('invalid move from opponent', msg);
              play(msg.m, false);
            } else if (msg.t === 'rematch') {
              // several players can press rematch at the same time: only a newer round counts
              if ((msg.r == null ? round + 1 : msg.r) > round) doRematch();
            } else if (msg.t === 'bye' && !cfg.room) {
              App.toast((players.find((p) => p.remote) || {}).name + T(' has left the game', ' heeft het spel verlaten'));
            }
          },
          leave(p) {
            if (p && chips[p.seat]) chips[p.seat].classList.add('gone');
            App.toast(((p && p.name) || T('A player', 'Een speler')) + T(' has left the game', ' heeft het spel verlaten'));
          },
          close(reason) {
            if (!over && reason !== 'local') App.toast(T('Connection lost', 'Verbinding verbroken'));
          },
        };
        if (!link._tbBound) {
          link._tbBound = true;
          link.onMessage((msg, fromSeat) => link._tb.msg(msg, fromSeat));
          if (cfg.room && cfg.room.onLeave) cfg.room.onLeave((p) => link._tb.leave(p));
          link.onClose && link.onClose((reason) => link._tb.close(reason));
        }
      }
      // At your pace: silently replay earlier moves
      let done = null;
      (cfg.replay || []).forEach((m) => { if (!done) done = step(m, true); });
      if (cfg.resigned != null && !done) done = { winner: 1 - cfg.resigned, resigned: cfg.resigned };
      if (done) { end(done, cfg.recorded); return ctl(); }
      render();
      maybeAI();
      return ctl();
      function ctl() {
        return {
          get state() { return state; }, get played() { return played; }, get over() { return over; },
          /** Move from the opponent (At your pace). Returns false if it is not valid. */
          receive(m) {
            if (over || players[state.turn].local || !legal(state, m)) return false;
            play(m, false);
            return true;
          },
          resign(seat) { if (!over) end({ winner: 1 - seat, resigned: seat }); },
        };
      }
    }

    /* ---------- At your pace: the game comes from the server (js/shell/turns.js) ---------- */
    function startAsync(root, ctx) {
      const a = ctx.session.async;
      const me = App.profile.active();
      const ps = a.players.map((p, i) => i === a.seat
        ? { name: me.name, avatar: me.avatar, color: me.color, local: true }
        : { name: (p && p.name) || T('Opponent', 'Tegenstander'), avatar: (p && p.avatar) || '🙂', color: rival(me.color), remote: true });
      const doneKey = 'async:done:' + a.id;
      const recorded = a.status === 'done' && !!App.profile.get(doneKey, false);
      const hooks = ctx.session.asyncHooks || {};
      const m = startMatch(root, ctx, {
        kind: 'async', seed: a.seed, options: Object.assign(readOptions(ctx), a.options), players: ps, seat: a.seat,
        replay: a.moves, resigned: a.resigned, recorded,
        onMove: (mv, n, next, winner) => hooks.send && hooks.send(mv, n, next, winner),
        onRematch: hooks.rematch,
      });
      if (a.status === 'done') App.profile.set(doneKey, true);
      hooks.attach && hooks.attach(m, () => App.profile.set(doneKey, true));
      return m;
    }

    /* ---------- Via AirDrop or Quick Share: the whole game comes in a link (js/shell/relay.js) ---------- */
    function startRelay(root, ctx) {
      const { game: r, seats, recorded, hooks } = ctx.session.relay;
      const ps = r.p.map((p, i) => ({ name: p[0] || T('Player ', 'Speler ') + (i + 1), avatar: p[1] || '🙂', color: p[2] || App.profile.COLORS[i % 8], local: seats.includes(i), remote: !seats.includes(i) }));
      const m = startMatch(root, ctx, {
        kind: 'relay', seed: r.s, options: Object.assign(readOptions(ctx), r.o), players: ps, seat: seats[0],
        replay: r.m, recorded,
        onMove: hooks.move, onRematch: hooks.rematch, finishExtra: hooks.finishExtra,
      });
      if (m.over) hooks.ended();
      hooks.attach(m, root);
      return m;
    }

    /* ---------- Nearby / Online: the room or transport comes from the lobby ---------- */
    function startNet(root, ctx) {
      const room = ctx.room, net = ctx.net, s = ctx.session;
      if (room) {
        const players = room.players.map((p) => Object.assign({}, p));
        const seed = room.seed != null ? room.seed : s.seed;
        const options = Object.assign(readOptions(ctx), room.options || s.options || {});
        // a spectator, or the big screen that hosts the room: the same board, nobody local; catch up from the snapshot
        if (room.spectator || (room.host && room.tv)) {
          const snap = s.snapshot && Array.isArray(s.snapshot.moves) ? s.snapshot : null;
          startMatch(root, ctx, { kind: 'watch', room, seed: snap && snap.seed != null ? snap.seed >>> 0 : seed, options, players, seat: -1,
            replay: snap ? snap.moves : null, score: snap && Array.isArray(snap.score) ? snap.score : null, round: (snap && snap.round) || 0 });
          ctx.cleanup(() => { try { room.close(); } catch (_e) {} });
          return;
        }
        startMatch(root, ctx, { kind: 'net', room, seed, options, players, seat: room.seat });
        ctx.cleanup(() => { try { room.close(); } catch (_e) {} });
        return;
      }
      if (!net) { root.append(App.shell.placeholder({ big: true, art: 'wifi', text: T('No connection.', 'Geen verbinding.') })); return; }
      const me = App.profile.active();
      const meP = { name: me.name, avatar: me.avatar, color: me.color, local: true };
      const them = { name: s.opponent || T('Opponent', 'Tegenstander'), avatar: s.opponentAvatar || '🙂', color: rival(me.color), remote: true };
      const players = s.host ? [meP, them] : [them, meP];
      startMatch(root, ctx, { kind: 'net', net, seed: s.seed, options: s.options || readOptions(ctx), players, seat: s.host ? 0 : 1 });
      ctx.cleanup(() => { try { net.send({ t: 'bye' }); } catch (e) {} });
    }

    if (App.register(game)) boardGames.add(game.id);
    return game;
  };

  App.turnbased = { minimaxAI, thinkMs, pace, has: (g) => !!(g && (g.board || boardGames.has(g.id))), def: (id) => defs[id] || null };
})(window.App);
