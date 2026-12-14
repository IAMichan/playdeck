/* Weekly event and seasons. Different from the weekly tasks in js/core/progress.js:
   - Weekly tasks: three loose activity tasks for any game ("Play 10 games", "Win 2 games on Hard").
   - Weekly event: one themed challenge ("Puzzle week") of EVENT_SIZE chosen games, each with one goal, picked from the
     ISO week number (seed 'playdeck:event:<ISO year>-W<week>'), so everyone gets the same event offline, without a
     server. Finishing every goal earns XP and the theme's badge (an achievement).
   - Seasons: SEASON_WEEKS weeks in a row form a season. Every event goal is a season point (a finished event +3); the
     points move you along the season track, whose levels give titles and two season badges. Nothing to buy.
   Progress per profile under 'event:<ISO key>'. Every finished round counts via App.progress.record → App.events.record. */
(function (App) {
  'use strict';
  const T = App.T;
  const P = App.profile;
  const DAY = 864e5;
  const EVENT_SIZE = 5, GOAL_XP = 40, EVENT_XP = 150;
  const SEASON_WEEKS = 8, COMPLETE_POINTS = 3, TIER_POINTS = 8;
  const TIERS = T(['Rookie', 'Explorer', 'Contender', 'Challenger', 'Ace', 'Star', 'Champion', 'Legend'], ['Groentje', 'Ontdekker', 'Kanshebber', 'Uitdager', 'Kei', 'Ster', 'Kampioen', 'Legende']);

  /** Themes rotate week by week. cats: the categories its games come from (null: any). */
  const THEMES = [
    { id: 'puzzle', name: T('Puzzle week', 'Puzzelweek'), cats: ['logic', 'puzzle'], color: 'var(--c-puzzle)', icon: 'star', badge: T('Puzzle master', 'Puzzelmeester') },
    { id: 'words', name: T('Word week', 'Woordweek'), cats: ['words', 'trivia'], color: 'var(--c-words)', icon: 'pencil', badge: T('Wordsmith', 'Woordkunstenaar') },
    { id: 'arcade', name: T('Arcade week', 'Arcadeweek'), cats: ['arcade'], color: 'var(--c-arcade)', icon: 'bolt', badge: T('Arcade ace', 'Arcadeheld') },
    { id: 'brain', name: T('Brain week', 'Breinweek'), cats: ['logic'], color: 'var(--c-logic)', icon: 'bulb', badge: T('Big brain', 'Breinbaas') },
    { id: 'tour', name: T('Grand tour week', 'Rondreisweek'), cats: null, color: 'var(--c-board)', icon: 'globe', badge: T('Globetrotter', 'Wereldreiziger') },
  ];

  /* ---------- weeks ---------- */
  /** ISO 8601 week of a date: { year, week, key: '2026-W50' } (weeks start on Monday, week 1 holds the first Thursday). */
  function isoWeek(d) {
    d = new Date(d == null ? Date.now() : d);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day); // the Thursday of this week decides the year
    const year = t.getUTCFullYear(), week = Math.ceil(((t - Date.UTC(year, 0, 1)) / DAY + 1) / 7);
    return { year, week, key: year + '-W' + String(week).padStart(2, '0') };
  }
  /** Monday 00:00 (local) after the week of d: when this event ends. */
  function weekEnd(d) {
    const e = new Date(Date.parse(App.progress.weekKey(d)) + 7 * DAY);
    e.setHours(0, 0, 0, 0);
    return e;
  }
  /** Season of a date: { number, week (1..SEASON_WEEKS), weeks: [Date in each week] }. Season 1 starts with
      Playdeck's week 1 (App.progress.weekNumber), so seasons line up with the weekly tasks. */
  function season(d) {
    const wn = Math.max(1, App.progress.weekNumber(d));
    const number = Math.floor((wn - 1) / SEASON_WEEKS) + 1, first = (number - 1) * SEASON_WEEKS + 1;
    const launch = Date.parse('2026-11-30T12:00:00');
    const weeks = Array.from({ length: SEASON_WEEKS }, (_, i) => new Date(launch + (first - 1 + i) * 7 * DAY));
    const end = new Date(launch + (first - 1 + SEASON_WEEKS) * 7 * DAY); end.setHours(0, 0, 0, 0);
    return { number, week: wn - first + 1, weeks, end };
  }

  /* ---------- the event of a week ---------- */
  /** Does the game of this goal have levels? Then "in a row" means levels in a row, not free play rounds. */
  const hasLevels = (id) => !!(App.levels && App.levels.has(App.byId[id]));
  /** Every level of this game passed, and no endless levels after them: no new level left to clear. */
  const allLevelsPassed = (id) => { const g = App.byId[id], t = App.levels.totals(g); return !t.endless && t.passed >= t.count; };
  /** "In a row" in a game with levels: replaying level 1 and 2 would be too easy, so only levels you had never passed
      count (your next ones, harder as you get further). With every level passed already: levels with 3 stars.
      A failed level starts over; free play and replays of passed levels leave the run alone. */
  function levelRun(ev, q) {
    if (ev.mode !== 'level') return 0;
    if (!ev.win) return -1;
    if (ev.firstClear) return 1;
    return allLevelsPassed(q.game) && ev.levelStars >= 3 ? 1 : 0;
  }
  // kind → { n(r): how many, label(goal, game), inc(ev, state, goal): +n, or -1 to reset (a streak broke) }
  const KINDS = {
    play: { n: (r) => r.pick([2, 3]), label: (q, g) => T(`Play ${g} ${q.n} times`, `Speel ${q.n} keer ${g}`), inc: () => 1 },
    win: { n: () => 1, label: (q, g) => T(`Win a round of ${g}`, `Win een potje ${g}`), inc: (ev) => (ev.win && ev.mode !== 'zen' ? 1 : 0) },
    wins: {
      n: () => 2,
      label: (q, g) => (!hasLevels(q.game) ? T(`Win ${g} twice in a row`, `Win ${g} twee keer op rij`)
        : allLevelsPassed(q.game) ? T(`Clear ${q.n} levels of ${g} in a row with 3 stars`, `Haal ${q.n} levels van ${g} op rij met 3 sterren`)
        : T(`Clear ${q.n} new levels of ${g} in a row`, `Haal ${q.n} nieuwe levels van ${g} op rij`)),
      inc: (ev, s, q) => (hasLevels(q.game) ? levelRun(ev, q) : ev.mode === 'zen' ? 0 : ev.win ? 1 : -1),
    },
    clean: { n: () => 1, label: (q, g) => T(`Win ${g} without hints`, `Win ${g} zonder hints`), inc: (ev) => (ev.win && !ev.hints && ev.mode !== 'zen' ? 1 : 0) },
  };
  /** Games that can be in an event: a score (records, daily-style rounds), playable alone. */
  const eligible = (g) => !!g.score && g.surprise !== false && !g.multiplayer;

  /** The event of the week of d, the same on every device: { key, number, theme, goals: [{ id, game, kind, n }] }. */
  function forWeek(d) {
    const w = isoWeek(d), wn = App.progress.weekNumber(d);
    const theme = THEMES[(((wn - 1) % THEMES.length) + THEMES.length) % THEMES.length];
    const r = App.makeRng(App.hash('playdeck:event:' + w.key));
    const all = App.games.filter(eligible).sort((a, b) => (a.id < b.id ? -1 : 1));
    const picked = r.shuffle(all.filter((g) => !theme.cats || theme.cats.includes(g.cat))).slice(0, EVENT_SIZE);
    if (picked.length < EVENT_SIZE) picked.push(...r.shuffle(all.filter((g) => !picked.includes(g))).slice(0, EVENT_SIZE - picked.length));
    const kinds = Object.keys(KINDS);
    const goals = picked.sort((a, b) => (a.id < b.id ? -1 : 1)).map((g, i) => {
      const kind = kinds[r.int(kinds.length)];
      return { id: 'g' + i, game: g.id, kind, n: KINDS[kind].n(r) };
    });
    return { key: w.key, year: w.year, week: w.week, number: wn, theme, goals };
  }

  const stored = (key) => P.get('event:' + key, null) || { counts: {}, done: {} };
  const label = (q) => KINDS[q.kind].label(q, (App.byId[q.game] || {}).name || q.game);
  /** The event of this week (or of d) with your progress, ready to show. */
  function state(d) {
    const e = forWeek(d), s = stored(e.key);
    const goals = e.goals.map((q) => Object.assign({}, q, { label: label(q), count: Math.min(q.n, Math.max(0, s.counts[q.id] || 0)), done: !!s.done[q.id] }));
    const done = goals.filter((q) => q.done).length;
    return Object.assign(e, { goals, done, complete: !!s.complete, msLeft: weekEnd(d) - Date.now(), xp: GOAL_XP, bonus: EVENT_XP });
  }

  /** Counts a finished round. Returns { done: [goal], xp, complete, theme } (or null when nothing changed). */
  function record(ev) {
    if (!ev || !App.byId[ev.game] || ev.mode === 'party-end') return null;
    const e = forWeek(), store = 'event:' + e.key, s = stored(e.key);
    const out = { done: [], xp: 0, complete: false, theme: e.theme };
    let changed = false;
    e.goals.forEach((q) => {
      if (q.game !== ev.game || s.done[q.id]) return;
      const add = KINDS[q.kind].inc(ev, s, q);
      if (!add) return;
      changed = true;
      s.counts[q.id] = add < 0 ? 0 : (s.counts[q.id] || 0) + add;
      if (s.counts[q.id] >= q.n) { s.done[q.id] = Date.now(); out.done.push(Object.assign({ label: label(q) }, q)); out.xp += GOAL_XP; }
    });
    if (!changed) return null;
    if (!s.complete && e.goals.every((q) => s.done[q.id])) {
      s.complete = Date.now();
      out.complete = true;
      out.xp += EVENT_XP;
      const won = P.get('events', {}) || {};
      won[e.key] = { theme: e.theme.id, at: s.complete };
      P.set('events', won);
    }
    P.set(store, s);
    return out;
  }

  /* ---------- seasons ---------- */
  /** Your season: points, level on the track (0..TIERS.length), title, and how far to the next level. */
  function seasonState(d) {
    const se = season(d);
    const weeks = se.weeks.map((wd) => {
      const e = forWeek(wd), s = stored(e.key);
      const goals = e.goals.filter((q) => s.done[q.id]).length;
      return { key: e.key, theme: e.theme, goals, complete: !!s.complete, points: goals + (s.complete ? COMPLETE_POINTS : 0), future: wd > new Date(d == null ? Date.now() : d) && e.key !== isoWeek(d).key };
    });
    const points = weeks.reduce((n, w) => n + w.points, 0);
    const tier = Math.min(TIERS.length, Math.floor(points / TIER_POINTS));
    return {
      number: se.number, week: se.week, weeks, end: se.end, msLeft: se.end - Date.now(), points,
      max: SEASON_WEEKS * (EVENT_SIZE + COMPLETE_POINTS), tier, tiers: TIERS.length, title: tier ? TIERS[tier - 1] : null,
      next: tier < TIERS.length ? { tier: tier + 1, title: TIERS[tier], need: (tier + 1) * TIER_POINTS - points } : null,
      tierPoints: TIER_POINTS,
    };
  }
  /** Highest season level ever reached (for the season badges). */
  function bestTier() {
    const won = P.get('seasonBest', 0) || 0, now = seasonState().tier;
    if (now > won) P.set('seasonBest', now);
    return Math.max(won, now);
  }

  /* ---------- badges (general achievements, see App.progress.allAchievements) ---------- */
  const completed = () => P.get('events', {}) || {};
  function achievements() {
    const list = [
      { id: 'event1', name: T('Event champion', 'Evenementkampioen'), desc: T('Finish every goal of a weekly event.', 'Haal alle doelen van een weekevenement.'), icon: 'trophy', test: () => Object.keys(completed()).length >= 1 },
      { id: 'event4', name: T('Season regular', 'Vaste deelnemer'), desc: T('Finish 4 weekly events.', 'Voltooi 4 weekevenementen.'), icon: 'calendar', test: () => Object.keys(completed()).length >= 4 },
      { id: 'season4', name: T('Halfway up the track', 'Halverwege de baan'), desc: T(`Reach level 4 in a season (${TIERS[3]}).`, `Bereik niveau 4 in een seizoen (${TIERS[3]}).`), icon: 'flag', test: () => bestTier() >= 4 },
      { id: 'season8', name: T('Season legend', 'Seizoenslegende'), desc: T(`Reach the top of a season track (${TIERS[TIERS.length - 1]}).`, `Bereik de top van een seizoensbaan (${TIERS[TIERS.length - 1]}).`), icon: 'crown', test: () => bestTier() >= TIERS.length },
    ];
    THEMES.forEach((th) => list.push({ id: 'event:' + th.id, name: th.badge, desc: T(`Finish a ${th.name}.`, `Voltooi een ${th.name.toLowerCase()}.`), icon: th.icon, event: th.id,
      test: () => Object.values(completed()).some((x) => x.theme === th.id) }));
    return list;
  }

  App.events = {
    THEMES, KINDS, EVENT_SIZE, GOAL_XP, EVENT_XP, SEASON_WEEKS, TIERS, hasLevels,
    isoWeek, weekEnd, forWeek, state, record, season, seasonState, achievements, completed,
  };
})(window.App);
