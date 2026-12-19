/* Levels: a series of fixed, increasingly difficult challenges per game, with stars and unlocking.

   A game takes part by passing the `levels` field in App.register({...}):
     levels: {
       count: 60,                                   // number of levels
       get(n) → {                                   // n = 1..count, must always return the same for the same n
         options: { level: 'hard', ... },           // fixed options (as in the daily challenge, via ctx.option)
         goal?: 'Solve within 3 minutes',           // short task, shown in the bar and on the map
         pass?(res) → boolean,                      // passed? (default: res.win). res = { win, score, hints, draw, data }
                                                    // data = what the game passed as ctx.finish({ data })
         stars?: [one, two, three] | (res) → 0..3,  // thresholds for res.score in the direction of game.score.better
       },
       worlds?: [['Start', 1], ['Advanced', 21, 'attic']], // optional chapters on the level map; the third item picks
                                                    // a scene for the path (see SCENES in js/shell/levels.js)
       endless?(k, n) → same as get,                // optional: level count + k, harder as k grows, never ending
     }                                              // (docs/game-contract.md: helpers grow, cycle, tier)
   A game without its own endless() gets endless levels anyway (autoEndless below); endless: false turns that off, for
   hand-made levels that would only come back the same.
   In a level the game gets ctx.mode === 'level', ctx.session.level = n and a fixed ctx.rng (seed per level),
   and finishes with the usual ctx.finish({ win, score, hints }). The shell handles stars, unlocking and XP. */
(function (App) {
  'use strict';
  const P = App.profile;
  const key = (id) => 'lv:' + id;

  const isEndless = (game) => !!(game && game.levels && game.levels.endless);
  const max = (game) => (isEndless(game) ? Infinity : game.levels.count);
  function cfg(game, n) {
    const L = game.levels, k = n - L.count;
    try {
      return Object.assign({ options: {} }, (k > 0 && typeof L.endless === 'function' ? L.endless(k, n) : L.get(n)) || {});
    } catch (e) { console.error('[Playdeck] levels.get failed', game.id, n, e); return { options: {} }; }
  }
  function stars(game, c, res) {
    const pass = c.pass ? !!safe(() => c.pass(res)) : !!res.win;
    if (!pass) return 0;
    if (typeof c.stars === 'function') return Math.max(1, Math.min(3, safe(() => c.stars(res)) | 0));
    if (Array.isArray(c.stars) && res.score != null && game.score) {
      const min = game.score.better === 'min';
      return Math.max(1, c.stars.filter((t) => (min ? res.score <= t : res.score >= t)).length);
    }
    return res.hints ? 2 : 3;
  }
  function safe(fn) { try { return fn(); } catch (e) { return null; } }

  /* Endless levels for a game that has no endless() of its own: the hardest fixed levels again, each with its own seed
     (so a new board, deal or puzzle), and harder per ring of ten. The pool narrows towards the very last levels, and
     the bar rises: from the second ring you need the base level's two-star mark to pass, from the fourth its three. */
  function autoEndless(game) {
    const L = game.levels, T = App.T;
    const fn = function (k) {
      const c = L.count, t = App.levels.tier(k, 10);
      const pool = Math.max(1, Math.min(c, Math.max(3, Math.round((c / 3) * Math.pow(0.5, t)))));
      const base = Object.assign({ options: {} }, L.get(c - pool + 1 + ((k - 1) % pool)) || {});
      const need = t < 1 ? 1 : t < 3 ? 2 : 3;
      if (need === 1) return base;
      return Object.assign({}, base, {
        goal: (base.goal || T('Win', 'Win')) + T(' · at least ' + need + ' stars', ' · minstens ' + need + ' sterren'),
        pass: (res) => stars(game, base, res) >= need,
      });
    };
    fn.auto = true;
    return fn;
  }

  App.levels = {
    // a game that isn't loaded yet (js/core/loader.js) only has count and worlds; levels.get comes with the game file
    has: (game) => !!(game && game.levels && game.levels.count > 0 && (typeof game.levels.get === 'function' || (App.loaded && !App.loaded(game)))),
    cfg,
    endless: isEndless,
    /** Called by App.register: a game with levels but no endless() gets endless levels made from its hardest ones. */
    fill(game) {
      const L = game && game.levels;
      if (L && L.count > 0 && typeof L.get === 'function' && L.endless === undefined) L.endless = autoEndless(game);
    },
    max,
    grow: (k, from, to, half) => to + (from - to) * Math.pow(0.5, Math.max(0, k) / (half || 20)),
    cycle: (k, list) => list[(((k - 1) % list.length) + list.length) % list.length],
    tier: (k, size) => Math.floor((Math.max(1, k) - 1) / (size || 10)),
    /** { n: stars } of the active profile. */
    data: (id) => P.get(key(id), {}),
    starsOf: (id, n) => App.levels.data(id)[n] || 0,
    /** Highest playable level: one after the highest passed. */
    unlocked(game) {
      const d = App.levels.data(game.id);
      let top = 0;
      Object.keys(d).forEach((n) => { if (d[n] > 0) top = Math.max(top, +n); });
      return Math.min(max(game), top + 1);
    },
    totals(game) {
      const d = App.levels.data(game.id), c = game.levels.count;
      let passed = 0, st = 0, three = 0, deep = 0, fixed = 0, fixedStars = 0;
      for (const n in d) {
        const s = d[n];
        if (!s) continue;
        st += s;
        if (s > 0) {
          passed++;
          if (s >= 3) three++;
          const num = +n;
          if (num > c) deep = Math.max(deep, num - c);
          else { fixed++; fixedStars += s; }
        }
      }
      return { passed, stars: st, three, count: c, endless: isEndless(game), deep, fixed, fixedStars };
    },
    totalsAll() {
      return App.games.filter(App.levels.has).reduce((acc, g) => { const t = App.levels.totals(g); acc.passed += t.passed; acc.stars += t.stars; acc.three += t.three; return acc; }, { passed: 0, stars: 0, three: 0 });
    },
    /** Session to play level n (fixed seed and options). */
    session(game, n) {
      const c = cfg(game, n);
      return { mode: 'level', level: n, seed: App.hash('speelkamer:level:' + App.legacy.seedId(game.id) + ':' + n) /* old id and salt: same puzzles as before */, options: c.options || {}, goal: c.goal || '' };
    },
    /** Grades a finished level and stores the best score. Returns { stars, prev, newStars, pass, next }. */
    grade(game, n, res) {
      const c = cfg(game, n), s = stars(game, c, res);
      const d = App.levels.data(game.id), prev = d[n] || 0;
      if (s > prev) { d[n] = s; P.set(key(game.id), d); }
      return { stars: s, prev, newStars: Math.max(0, s - prev), pass: s > 0, next: n < max(game) ? n + 1 : null, goal: c.goal };
    },
  };
})(window.App);
