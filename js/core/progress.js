/* Progress per profile: XP and levels, daily streak, achievements and rivals.
   Single entry point: App.progress.record(event) after every finished round. */
(function (App) {
  'use strict';
  const T = App.T;
  const P = App.profile;
  const DAILY_COUNT = 3; // games in the daily challenge
  const SURPRISE_XP = 20; // bonus for a finished round picked by 'Surprise me'
  const LOTW_XP = 50; // bonus the first time you finish the level of the week in its week (js/shell/votes.js)

  /* ---------- levels ---------- */
  const TITLES = T(
    ['Newcomer', 'Player', 'Enthusiast', 'Sleuth', 'Cracker', 'Strategist', 'Expert', 'Mastermind', 'Grandmaster', 'Legend', 'Myth'],
    ['Nieuwkomer', 'Speler', 'Liefhebber', 'Speurneus', 'Kraker', 'Strateeg', 'Kenner', 'Meesterbrein', 'Grootmeester', 'Legende', 'Mythe'],
  );
  const xpForLevel = (l) => 30 * l * (l - 1); // total XP needed to reach level l
  function levelInfo(xp) {
    let l = 1;
    while (xp >= xpForLevel(l + 1)) l++;
    const base = xpForLevel(l), next = xpForLevel(l + 1);
    return { level: l, xp, into: xp - base, need: next - base, pct: (xp - base) / (next - base), title: titleAt(l) };
  }
  const titleAt = (l) => TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 5))];

  /* ---------- level rewards ----------
     Every level up to 28 gives something, after that every few levels: a new animal for your avatar, a frame
     around it, a colour for the app, a new title (every 5 levels) or a streak shield. A shield is the useful one:
     it saves your daily streak when you miss a day (used up by itself, see streakState). Nothing is stored for the
     unlocks themselves: they follow from your XP, so a restored backup or another device has them too.
     Frames and colours share their storage with the sticker book (js/core/collection.js, App.profile.look). */
  const REWARD_LIST = [
    [2, 'avatar', '🐻'], [3, 'frame', 'double'], [4, 'shield'], [5, 'avatar', '🐰'], [6, 'theme', 'berry'], [7, 'avatar', '🦝'],
    [8, 'shield'], [9, 'avatar', '🐮'], [10, 'frame', 'flame'], [11, 'avatar', '🐷'], [12, 'shield'], [13, 'theme', 'lime'],
    [14, 'avatar', '🐵'], [15, 'avatar', '🐔'], [16, 'shield'], [17, 'avatar', '🦦'], [18, 'frame', 'dash'], [19, 'avatar', '🤖'],
    [20, 'shield'], [21, 'theme', 'peach'], [22, 'avatar', '🦾'], [23, 'frame', 'neon'], [24, 'shield'], [25, 'avatar', '👾'],
    [26, 'theme', 'dusk'], [27, 'avatar', '🎲'], [28, 'shield'], [30, 'frame', 'crown'], [32, 'shield'], [35, 'frame', 'cosmic'],
  ];
  const LAST_FIXED = 36; // from here a shield every 4 levels (36, 40, 44, ...)
  const REWARD_NAMES = {
    '🐻': T('Bear', 'Beer'), '🐰': T('Rabbit', 'Konijn'), '🦝': T('Raccoon', 'Wasbeer'), '🐮': T('Cow', 'Koe'), '🐷': T('Pig', 'Varken'), '🐵': T('Monkey', 'Aap'),
    '🐔': T('Chicken', 'Kip'), '🦦': T('Otter', 'Otter'), '🤖': T('Robot', 'Robot'), '🦾': T('Golden robot', 'Gouden robot'), '👾': T('Space robot', 'Ruimterobot'), '🎲': T('Dice', 'Dobbelsteen'),
    double: T('Double frame', 'Dubbel kader'), flame: T('Flame frame', 'Vlammenkader'), dash: T('Dashed frame', 'Streepjeskader'), neon: T('Neon frame', 'Neonkader'),
    crown: T('Crown frame', 'Kroonkader'), cosmic: T('Cosmic frame', 'Kosmisch kader'),
    berry: T('Berry colour', 'Bessenkleur'), lime: T('Lime colour', 'Limoenkleur'), peach: T('Peach colour', 'Perzikkleur'), dusk: T('Dusk colour', 'Schemerkleur'),
  };
  const rewardName = (r) => r.kind === 'shield' ? T('Streak shield', 'Reeksschild') : r.kind === 'title' ? T('Title: ', 'Titel: ') + r.id : r.kind === 'avatar' ? T('Avatar: ', 'Avatar: ') + REWARD_NAMES[r.id] : REWARD_NAMES[r.id];
  const rewardDesc = (r) => ({
    avatar: T('A new animal for your profile.', 'Een nieuw dier voor je profiel.'),
    frame: T('A frame around your avatar.', 'Een kader rond je avatar.'),
    theme: T('A new colour for the whole app.', 'Een nieuwe kleur voor de hele app.'),
    title: T('Shown next to your level.', 'Staat naast je niveau.'),
    shield: T('Saves your daily streak when you miss a day.', 'Redt je dagelijkse reeks als je een dag overslaat.'),
  })[r.kind];
  /** The rewards of exactly level l: [{ at, kind, id, name, desc }]. */
  function rewardsAt(l) {
    const out = REWARD_LIST.filter((x) => x[0] === l).map(([at, kind, id]) => ({ at, kind, id: id || null }));
    if (l > 1 && (l - 1) % 5 === 0 && Math.floor((l - 1) / 5) < TITLES.length) out.unshift({ at: l, kind: 'title', id: titleAt(l) });
    if (l >= LAST_FIXED && (l - LAST_FIXED) % 4 === 0) out.push({ at: l, kind: 'shield', id: null });
    return out.map((r) => Object.assign(r, { name: rewardName(r), desc: rewardDesc(r) }));
  }
  /** Every reward from level a (exclusive) up to b (inclusive). */
  function rewardsBetween(a, b) { const o = []; for (let l = a + 1; l <= b; l++) o.push(...rewardsAt(l)); return o; }
  /** The first level above l that gives something, with what it gives. */
  function nextReward(l) { for (let x = l + 1; x < l + 10; x++) { const r = rewardsAt(x); if (r.length) return { level: x, rewards: r }; } return null; }
  const LEVEL_AVATARS = REWARD_LIST.filter((x) => x[1] === 'avatar').map((x) => x[2]);
  /** Level that unlocks a frame, colour or avatar (0: not a level reward). */
  const rewardLevel = (kind, id) => { const x = REWARD_LIST.find((r) => r[1] === kind && r[2] === id); return x ? x[0] : 0; };
  /** Is this frame, colour or avatar open at XP xp (default: the active profile's)? */
  const rewardOpen = (kind, id, xp) => { const at = rewardLevel(kind, id); return at > 0 && levelInfo(xp == null ? stats().xp : xp).level >= at; };
  /** Use a frame, colour or avatar the active profile has unlocked (id null: the default frame or colour). */
  function useReward(kind, id) {
    if (id && !rewardOpen(kind, id)) return false;
    if (kind === 'avatar') {
      App.profile.update(P.active().id, { avatar: id });
      if (App.online && App.online.enabled()) App.online.syncProfile().catch(() => {});
      return true;
    }
    const d = P.get('stickers', null) || {};
    d[kind] = id || null;
    P.set('stickers', d);
    P.paint();
    return true;
  }
  /** Shields earned up to level l. */
  const shieldsAt = (l) => { let n = 0; for (let x = 2; x <= l; x++) n += rewardsAt(x).filter((r) => r.kind === 'shield').length; return n; };
  const shieldsLeft = (s) => Math.max(0, shieldsAt(levelInfo(s.xp).level) - (s.shieldsUsed || 0));
  /** Days from one YYYY-MM-DD date to another. */
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 864e5);
  /** The streak of stats s right now: { streak, shields, missed }. Missed days are covered by shields (used up
      when you play the next daily challenge); more missed days than shields and the streak is gone. */
  function streakState(s) {
    const shields = shieldsLeft(s);
    if (!s.lastDaily || !s.streak) return { streak: 0, shields, missed: 0 };
    const missed = Math.max(0, daysBetween(s.lastDaily, App.today()) - 1);
    return { streak: missed <= shields ? s.streak : 0, shields, missed };
  }

  /* ---------- score ---------- */
  function formatScore(game, v) {
    if (v == null || !game || !game.score) return v == null ? '–' : String(v);
    if (game.score.unit === 'time') return App.fmtTime(v);
    if (game.score.unit === 'moves') return v + (v === 1 ? T(' move', ' zet') : T(' moves', ' zetten'));
    return App.fmtNum(v);
  }
  /** Compares two results { win, score }: 1 = a wins, -1 = b wins, 0 = tie. */
  function compare(game, a, b) {
    if (!!a.win !== !!b.win) return a.win ? 1 : -1;
    if (!game.score || a.score == null || b.score == null || a.score === b.score) return 0;
    const better = game.score.better === 'min' ? a.score < b.score : a.score > b.score;
    return better ? 1 : -1;
  }

  /* ---------- achievements ---------- */
  // test(ev, s): ev = the round just played { game, mode, win, score, hints, options, level?, levelStars?, data? },
  //   s = the profile's total stats. ev.data is what the game passed as ctx.finish({ data }).
  const ACH = [
    { id: 'first', name: T('First game', 'Eerste potje'), desc: T('Finish your first game.', 'Speel je eerste spel uit.'), icon: 'play', test: (e, s) => s.played >= 1 },
    { id: 'p25', name: T('Regular', 'Vaste gast'), desc: T('Play 25 games.', 'Speel 25 potjes.'), icon: 'chart', test: (e, s) => s.played >= 25 },
    { id: 'p100', name: T('Hooked', 'Verslaafd'), desc: T('Play 100 games.', 'Speel 100 potjes.'), icon: 'chart', test: (e, s) => s.played >= 100 },
    { id: 'p500', name: T('Part of the furniture', 'Huisbewoner'), desc: T('Play 500 games.', 'Speel 500 potjes.'), icon: 'chart', test: (e, s) => s.played >= 500 },
    { id: 'w10', name: T('Winner', 'Winnaar'), desc: T('Win 10 games.', 'Win 10 potjes.'), icon: 'trophy', test: (e, s) => s.wins >= 10 },
    { id: 'w100', name: T('Champion', 'Kampioen'), desc: T('Win 100 games.', 'Win 100 potjes.'), icon: 'trophy', test: (e, s) => s.wins >= 100 },
    { id: 'var5', name: T('Versatile', 'Veelzijdig'), desc: T('Play 5 different games.', 'Speel 5 verschillende spellen.'), icon: 'star', test: (e, s) => Object.keys(s.perGame).length >= 5 },
    { id: 'var15', name: T('All-rounder', 'Alleskunner'), desc: T('Play 15 different games.', 'Speel 15 verschillende spellen.'), icon: 'star', test: (e, s) => Object.keys(s.perGame).length >= 15 },
    { id: 'allcats', name: T('Grand tour', 'Rondje huis'), desc: T('Play a game from every category.', 'Speel een spel uit elke categorie.'), icon: 'globe', test: (e, s) => Object.keys(App.CATS).every((c) => s.cats[c]) },
    { id: 'daily1', name: T('Daily dose', 'Dagelijkse kost'), desc: T('Complete a daily challenge.', 'Voltooi een dagelijkse uitdaging.'), icon: 'calendar', test: (e, s) => s.daily >= 1 },
    { id: 'streak3', name: T('On a roll', 'Op dreef'), desc: T('A 3-day streak.', 'Een reeks van 3 dagen.'), icon: 'flame', test: (e, s) => s.bestStreak >= 3 },
    { id: 'streak7', name: T('Week on fire', 'Week vol vuur'), desc: T('A 7-day streak.', 'Een reeks van 7 dagen.'), icon: 'flame', test: (e, s) => s.bestStreak >= 7 },
    { id: 'streak30', name: T('Unstoppable', 'Onstuitbaar'), desc: T('A 30-day streak.', 'Een reeks van 30 dagen.'), icon: 'flame', test: (e, s) => s.bestStreak >= 30 },
    { id: 'dailyall', name: T('Full schedule', 'Volle agenda'), desc: T('Complete every daily challenge in one day.', 'Voltooi alle dagelijkse uitdagingen op één dag.'), icon: 'calendar', test: () => App.progress.dailyDoneCount() >= App.progress.dailyGames().length && App.progress.dailyGames().length > 0 },
    { id: 'duel1', name: T('Gauntlet', 'Handschoen'), desc: T('Win your first duel.', 'Win je eerste duel.'), icon: 'swords', test: (e, s) => s.duelWins >= 1 },
    { id: 'duel10', name: T('Duellist', 'Duellist'), desc: T('Win 10 duels.', 'Win 10 duels.'), icon: 'swords', test: (e, s) => s.duelWins >= 10 },
    { id: 'rivals5', name: T('In demand', 'Gewild'), desc: T('Play duels against 5 different people.', 'Speel duels tegen 5 verschillende mensen.'), icon: 'users', test: () => Object.keys(App.progress.rivals()).length >= 5 },
    { id: 'party', name: T('Game night', 'Spelavond'), desc: T('Finish a game night.', 'Speel een spelavond uit.'), icon: 'party', test: (e, s) => s.parties >= 1 },
    { id: 'party6', name: T('Full house', 'Huis vol'), desc: T('Game night with 6 or more players.', 'Spelavond met 6 of meer spelers.'), icon: 'party', test: (e) => e.mode === 'party-end' && e.players >= 6 },
    { id: 'async', name: T('Take it easy', 'Rustig aan'), desc: T('Finish a game at your pace.', 'Speel een potje Op je gemak uit.'), icon: 'clock', test: (e, s) => s.modes.async >= 1 },
    { id: 'nearby', name: T('Off the grid', 'Zonder internet'), desc: T('Play a game via Nearby.', 'Speel een potje via Dichtbij.'), icon: 'wifi', test: (e, s) => s.modes.nearby >= 1 },
    { id: 'online1', name: T('Globetrotter', 'Wereldburger'), desc: T('Play an online game.', 'Speel een online potje.'), icon: 'globe', test: (e, s) => s.modes.online >= 1 },
    { id: 'night', name: T('Night owl', 'Nachtuil'), desc: T('Win a game between 0:00 and 5:00.', 'Win een potje tussen 0:00 en 5:00.'), icon: 'moon', test: (e) => e.win && new Date().getHours() < 5 },
    { id: 'nohint', name: T('No help needed', 'Zonder hulp'), desc: T('Win a puzzle without hints.', 'Win een puzzel zonder hints.'), icon: 'bulb', test: (e) => e.win && e.hints === 0 && App.byId[e.game] && App.byId[e.game].cat === 'logic' },
    { id: 'lvl10', name: T('Level 10', 'Niveau 10'), desc: T('Reach level 10.', 'Bereik niveau 10.'), icon: 'medal', test: (e, s) => levelInfo(s.xp).level >= 10 },
    { id: 'lvl25', name: T('Level 25', 'Niveau 25'), desc: T('Reach level 25.', 'Bereik niveau 25.'), icon: 'crown', test: (e, s) => levelInfo(s.xp).level >= 25 },
    { id: 'lvl50', name: T('Level 50', 'Niveau 50'), desc: T('Reach level 50.', 'Bereik niveau 50.'), icon: 'crown', test: (e, s) => levelInfo(s.xp).level >= 50 },
    { id: 'lv1', name: T('Under way', 'Op weg'), desc: T('Clear your first level.', 'Haal je eerste level.'), icon: 'flag', test: () => App.levels.totalsAll().passed >= 1 },
    { id: 'lv50', name: T('Level muncher', 'Levelvreter'), desc: T('Clear 50 levels in total.', 'Haal 50 levels in totaal.'), icon: 'flag', test: () => App.levels.totalsAll().passed >= 50 },
    { id: 'lv250', name: T('World traveller', 'Wereldreiziger'), desc: T('Clear 250 levels in total.', 'Haal 250 levels in totaal.'), icon: 'globe', test: () => App.levels.totalsAll().passed >= 250 },
    { id: 'lv1000', name: T('Jack of all trades', 'Duizendpoot'), desc: T('Clear 1000 levels in total.', 'Haal 1000 levels in totaal.'), icon: 'crown', test: () => App.levels.totalsAll().passed >= 1000 },
    { id: 'st100', name: T('Stargazer', 'Sterrenkijker'), desc: T('Collect 100 stars.', 'Verzamel 100 sterren.'), icon: 'starFill', test: () => App.levels.totalsAll().stars >= 100 },
    { id: 'st500', name: T('Milky Way', 'Melkweg'), desc: T('Collect 500 stars.', 'Verzamel 500 sterren.'), icon: 'starFill', test: () => App.levels.totalsAll().stars >= 500 },
    { id: 'gam10', name: T('Tasting menu', 'Proeverij'), desc: T('Clear a level in 10 different games.', 'Haal een level in 10 verschillende spellen.'), icon: 'star', test: () => App.games.filter((g) => App.levels.has(g) && App.levels.totals(g).passed > 0).length >= 10 },
    { id: 'week1', name: T('Weekly winner', 'Weekwinnaar'), desc: T('Complete all three weekly tasks.', 'Voltooi alle drie de weektaken.'), icon: 'calendar', test: (e, s) => s.weeksDone >= 1 },
    { id: 'week4', name: T('Month of missions', 'Maand vol missies'), desc: T('Complete all weekly tasks in 4 different weeks.', 'Voltooi in 4 verschillende weken alle weektaken.'), icon: 'calendar', test: (e, s) => s.weeksDone >= 4 },
    { id: 'family', name: T('Family feud', 'Familieduel'), desc: T('Top the family leaderboard with 3 or more players.', 'Sta bovenaan de familieranglijst met 3 of meer spelers.'), icon: 'users', test: () => { const b = App.progress.familyBoard(); return b.length >= 3 && b[0].me && b[0].xp > b[1].xp; } },
    { id: 'lotw5', name: T('Weekly regular', 'Vaste weekspeler'), desc: T('Finish 5 levels of the week.', 'Speel 5 levels van de week uit.'), icon: 'calendar', test: (e, s) => (s.lotw || 0) >= 5 }, // js/shell/votes.js
    { id: 'community', name: T('Explorer', 'Ontdekker'), desc: T('Finish a community game.', 'Speel een communityspel uit.'), icon: 'globe', test: (e, s) => s.packPlays >= 1 }, // js/shell/packs.js
    { id: 'p1000', name: T('Playdeck legend', 'Playdeck-legende'), desc: T('Play 1000 games.', 'Speel 1000 potjes.'), icon: 'crown', test: (e, s) => s.played >= 1000 },
  ];
  /** Achievements every game gets automatically: playing, winning and (with levels) levels and stars. */
  function autoAchievements(g) {
    const pg = (s) => s.perGame[g.id] || { played: 0, wins: 0 };
    const list = [
      { id: 'auto:p10', name: g.name + T(': regular', ': vaste gast'), desc: T('Play ' + g.name + ' 10 times.', 'Speel 10 potjes ' + g.name + '.'), icon: 'chart', test: (e, s) => pg(s).played >= 10 },
      { id: 'auto:p50', name: g.name + T(': fanatic', ': fanaat'), desc: T('Play ' + g.name + ' 50 times.', 'Speel 50 potjes ' + g.name + '.'), icon: 'chart', test: (e, s) => pg(s).played >= 50 },
      { id: 'auto:w25', name: g.name + T(': champion', ': kampioen'), desc: T('Win ' + g.name + ' 25 times.', 'Win 25 potjes ' + g.name + '.'), icon: 'trophy', test: (e, s) => pg(s).wins >= 25 },
    ];
    if (App.levels && App.levels.has(g)) {
      const t = () => App.levels.totals(g), c = g.levels.count;
      const steps = [10, 25, 50, 100].filter((x) => x < c);
      steps.forEach((x) => list.push({ id: 'auto:lv' + x, name: g.name + ': level ' + x, desc: T('Clear ' + x + ' levels of ' + g.name + '.', 'Haal ' + x + ' levels van ' + g.name + '.'), icon: 'flag', test: () => t().passed >= x }));
      list.push({ id: 'auto:lvall', name: g.name + T(': completed', ': uitgespeeld'), desc: T('Clear all ' + c + ' levels of ' + g.name + '.', 'Haal alle ' + c + ' levels van ' + g.name + '.'), icon: 'crown', test: () => t().fixed >= c });
      list.push({ id: 'auto:three10', name: g.name + ': perfectionist', desc: T('Clear 10 levels of ' + g.name + ' with three stars.', 'Haal 10 levels van ' + g.name + ' met drie sterren.'), icon: 'starFill', test: () => t().three >= Math.min(10, c) });
      if (g.levels.endless) list.push({ id: 'auto:deep25', name: g.name + T(': no end in sight', ': geen eind te zien'), desc: T('Clear endless level 25 of ' + g.name + '.', 'Haal eindeloos level 25 van ' + g.name + '.'), icon: 'flame', test: () => t().deep >= 25 });
      list.push({ id: 'auto:allstars', name: g.name + T(': star shower', ': sterrenregen'), desc: T('Every star in ' + g.name + '.', 'Alle sterren in ' + g.name + '.'), icon: 'starFill', test: () => t().fixedStars >= c * 3 });
    }
    return list;
  }
  let achCache = null, achKey = '';
  function allAchievements() {
    const key = [App.games.length, App._regVer || 0, App.lang, App.events ? 1 : 0, App.collection ? 1 : 0].join(':');
    if (achCache && achKey === key) return achCache;
    const extra = [];
    App.games.forEach((g) => {
      autoAchievements(g).forEach((a) => extra.push(Object.assign({ game: g.id }, a, { id: g.id + ':' + a.id })));
      (g.achievements || []).forEach((a) => extra.push(Object.assign({ icon: 'star', game: g.id }, a, { id: g.id + ':' + a.id })));
    });
    // weekly event and season badges (js/core/events.js), collecting stickers (js/core/collection.js)
    achKey = key;
    achCache = ACH.concat(App.events ? App.events.achievements() : [], App.collection ? App.collection.achievements() : [], extra);
    return achCache;
  }

  /* ---------- stats ---------- */
  const blank = () => ({ played: 0, wins: 0, xp: 0, perGame: {}, cats: {}, modes: {}, daily: 0, duelWins: 0, duelLosses: 0, parties: 0, streak: 0, bestStreak: 0, lastDaily: null, weeksDone: 0, shieldsUsed: 0, lastWinDay: null });
  const FIRST_WIN_XP = 30; // the first win of the day
  const stats = () => Object.assign(blank(), P.get('stats', {}));

  function xpFor(ev, game) {
    let xp = 10;
    if (ev.win) xp += 15;
    if (ev.mode === 'daily') xp += 25;
    if (ev.mode === 'level') xp += 5 * (ev.newStars || 0) + (ev.win ? 5 : 0);
    if (ev.mode === 'duel') xp += ev.duelResult > 0 ? 30 : 10;
    if (ev.mode === 'nearby' || ev.mode === 'online' || ev.mode === 'async' || ev.mode === 'relay') xp += 15;
    if (ev.record) xp += 10;
    if (ev.surprise) xp += SURPRISE_XP;
    if (ev.lotw) xp += LOTW_XP;
    if (ev.win && ev.hints === 0 && game && game.cat === 'logic') xp += 10;
    const lv = ev.options && (ev.options.level || ev.options.lvl);
    if (ev.win && (lv === 'hard' || lv === 'expert' || lv === 2)) xp += 15;
    return xp;
  }


  /* ---------- weekly theme ---------- */
  // Every week three bonus tasks, the same for everyone (seed per week, no server).
  // Progress is stored per profile under 'week:<monday>'.
  const DAY = 864e5;
  /** Monday of the week as YYYY-MM-DD (local time). */
  const weekKey = (d) => { d = new Date(d || Date.now()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return App.today(d); };
  /** Week number since Playdeck launched (week 1 starts on Monday 30 November 2026). */
  const weekNumber = (d) => Math.floor((Date.parse(weekKey(d)) - Date.parse('2026-11-30')) / (7 * DAY)) + 1;
  const QUEST_XP = 60, WEEK_BONUS = 100;
  const isTogether = (m) => ['local', 'nearby', 'online', 'async', 'relay', 'party-end'].includes(m);
  const hardOpt = (o) => { const lv = o && (o.level || o.lvl); return lv === 'hard' || lv === 'expert' || lv === 2 || lv === 3; };
  // kind → { make(r): quest params, label(q), counts(ev, q, w): increment }
  const KINDS = {
    play: { make: (r) => ({ n: r.pick([8, 10, 12, 15]) }), label: (q) => T(`Play ${q.n} games`, `Speel ${q.n} potjes`), inc: () => 1 },
    win: { make: (r) => ({ n: r.pick([4, 5, 6, 8]) }), label: (q) => T(`Win ${q.n} games`, `Win ${q.n} potjes`), inc: (ev) => (ev.win ? 1 : 0) },
    cat: {
      make: (r) => ({ cat: r.pick(Object.keys(App.CATS)), n: r.pick([3, 4, 5]) }),
      label: (q) => T(`Play ${q.n} games in ${App.catLabel(q.cat)}`, `Speel ${q.n} potjes ${App.catLabel(q.cat)}`),
      inc: (ev, q) => (App.byId[ev.game] && App.byId[ev.game].cat === q.cat ? 1 : 0),
    },
    game: {
      make: (r) => ({ game: r.pick(App.games.filter((g) => g.score || g.async).map((g) => g.id).sort()), n: r.pick([2, 3, 3, 4]) }),
      label: (q) => T(`Play ${(App.byId[q.game] || {}).name} ${q.n} times`, `Speel ${q.n} keer ${(App.byId[q.game] || {}).name}`),
      inc: (ev, q) => (ev.game === q.game ? 1 : 0),
      link: (q) => '#/' + q.game,
    },
    daily: { make: (r) => ({ n: r.pick([4, 6, 8]) }), label: (q) => T(`Complete ${q.n} daily challenges`, `Voltooi ${q.n} dagelijkse uitdagingen`), inc: (ev) => (ev.mode === 'daily' ? 1 : 0), link: () => '#/daily' },
    variety: {
      make: (r) => ({ n: r.pick([4, 5, 6]) }),
      label: (q) => T(`Play ${q.n} different games`, `Speel ${q.n} verschillende spellen`),
      inc: (ev, q, w) => { w.seen = w.seen || {}; if (!App.byId[ev.game] || w.seen[ev.game]) return 0; w.seen[ev.game] = 1; return 1; },
    },
    hard: { make: (r) => ({ n: r.pick([2, 3]) }), label: (q) => T(`Win ${q.n} games on Hard`, `Win ${q.n} potjes op Moeilijk`), inc: (ev) => (ev.win && hardOpt(ev.options) ? 1 : 0) },
    levels: { make: (r) => ({ n: r.pick([3, 5, 8]) }), label: (q) => T(`Clear ${q.n} levels`, `Haal ${q.n} levels`), inc: (ev) => (ev.mode === 'level' && ev.win ? 1 : 0) },
    together: { make: (r) => ({ n: r.pick([2, 3]) }), label: (q) => T(`Play ${q.n} games with others`, `Speel ${q.n} potjes samen met anderen`), inc: (ev) => (isTogether(ev.mode) ? 1 : 0), link: () => '#/party' },
    duel: { make: () => ({ n: 1 }), label: () => T('Play a duel', 'Speel een duel'), inc: (ev) => (ev.mode === 'duel' ? 1 : 0) },
  };
  /** The three tasks of a week (the same on every device). */
  function weeklyQuests(d) {
    const key = weekKey(d), r = App.makeRng(App.hash('playdeck:week:' + key));
    const kinds = r.shuffle(Object.keys(KINDS).sort()).slice(0, 3);
    return kinds.map((kind, i) => Object.assign({ id: kind + i, kind }, KINDS[kind].make(r)));
  }
  function weekState(d) {
    const key = weekKey(d), w = P.get('week:' + key, null) || { counts: {}, done: {} };
    const quests = weeklyQuests(d).map((q) => Object.assign({}, q, { label: KINDS[q.kind].label(q), link: KINDS[q.kind].link ? KINDS[q.kind].link(q) : null, count: Math.min(q.n, w.counts[q.id] || 0), done: !!w.done[q.id] }));
    const end = new Date(Date.parse(key) + 7 * DAY); end.setHours(0, 0, 0, 0);
    return { key, number: weekNumber(d), quests, allDone: quests.every((q) => q.done), msLeft: end - Date.now(), xp: QUEST_XP, bonus: WEEK_BONUS };
  }
  /** Counts a finished round for this week's tasks. Returns { done: [quest], xp, all }. */
  function weeklyRecord(ev) {
    const key = weekKey(), store = 'week:' + key;
    const w = P.get(store, null) || { counts: {}, done: {} };
    const out = { done: [], xp: 0, all: false };
    const before = weeklyQuests().every((q) => w.done[q.id]);
    weeklyQuests().forEach((q) => {
      if (w.done[q.id]) return;
      const add = KINDS[q.kind].inc(ev, q, w) || 0;
      if (!add) return;
      w.counts[q.id] = (w.counts[q.id] || 0) + add;
      if (w.counts[q.id] >= q.n) { w.done[q.id] = Date.now(); out.done.push(Object.assign({ label: KINDS[q.kind].label(q) }, q)); out.xp += QUEST_XP; }
    });
    if (!before && weeklyQuests().every((q) => w.done[q.id])) { out.all = true; out.xp += WEEK_BONUS; }
    P.set(store, w);
    return out;
  }

  /* ---------- family leaderboard ---------- */
  /** All profiles on this device, best first: XP, level, wins, streak and this week's tasks. */
  function familyBoard() {
    const act = App.profile.active().id, wk = 'week:' + weekKey(), qs = weeklyQuests();
    return App.profile.list().map((p) => {
      const s = Object.assign(blank(), App.profile.getFor(p.id, 'stats', {}));
      const w = App.profile.getFor(p.id, wk, null) || { done: {} };
      const streak = streakState(s).streak;
      const xp = s.xp - (s.packXp || 0); // XP from community games (js/packs/ui.js) never counts on a leaderboard
      return { profile: p, me: p.id === act, xp, level: levelInfo(xp).level, wins: s.wins, played: s.played, streak, week: qs.filter((q) => w.done && w.done[q.id]).length };
    }).sort((a, b) => b.xp - a.xp || b.wins - a.wins);
  }

  App.progress = {
    TITLES, levelInfo, xpForLevel, formatScore, compare, allAchievements, stats, SURPRISE_XP, LOTW_XP, FIRST_WIN_XP,
    rewardsAt, rewardsBetween, nextReward, rewardLevel, rewardOpen, useReward, LEVEL_AVATARS, streakState,
    shieldsLeft: () => shieldsLeft(stats()),
    weekKey, weekNumber, weeklyQuests, weekState, familyBoard,
    unlocked: () => P.get('ach', {}),
    /** Processes a finished round. Returns { xp, before, after, newAch, streak, streakUp, week, event }. */
    record(ev) {
      const game = App.byId[ev.game];
      const s = stats();
      const before = levelInfo(s.xp);
      s.played++;
      if (ev.win) s.wins++;
      const pg = (s.perGame[ev.game] = s.perGame[ev.game] || { played: 0, wins: 0 });
      pg.played++; if (ev.win) pg.wins++;
      if (game) s.cats[game.cat] = (s.cats[game.cat] || 0) + 1;
      s.modes[ev.mode] = (s.modes[ev.mode] || 0) + 1;
      if (ev.mode === 'duel' && ev.duelResult > 0) s.duelWins++;
      if (ev.mode === 'duel' && ev.duelResult < 0) s.duelLosses++;
      let streakUp = false, shieldUsed = 0;
      if (ev.mode === 'daily') {
        s.daily++;
        const today = App.today();
        if (s.lastDaily !== today) {
          const st = streakState(s);
          // days missed in between: a shield for each keeps the streak going
          if (st.streak && st.missed) { shieldUsed = st.missed; s.shieldsUsed = (s.shieldsUsed || 0) + st.missed; }
          s.streak = st.streak ? s.streak + 1 : 1;
          s.lastDaily = today;
          s.bestStreak = Math.max(s.bestStreak, s.streak);
          streakUp = true;
        }
      }
      if (ev.mode === 'party-end') s.parties++;
      if (ev.lotw) s.lotw = (s.lotw || 0) + 1; // a level of the week, finished for the first time that week
      const week = weeklyRecord(ev);
      if (week.all) s.weeksDone++;
      const event = App.events ? App.events.record(ev) : null; // weekly event and season (js/core/events.js)
      if (App.history) App.history.add(ev); // per-game history for the statistics screen (js/core/history.js)
      if (App.usage) App.usage.finish(ev); // anonymous counts (js/core/usage.js)
      // the first win of the day: a reason to come back every day
      const firstWin = ev.win && ev.mode !== 'party-end' && s.lastWinDay !== App.today() ? FIRST_WIN_XP : 0;
      if (ev.win) s.lastWinDay = App.today();
      const xp = (ev.mode === 'party-end' ? 40 : xpFor(ev, game)) + week.xp + (event ? event.xp : 0) + firstWin;
      s.xp += xp;
      P.set('stats', s);
      // achievements
      const got = P.get('ach', {}), newAch = [];
      allAchievements().forEach((a) => {
        if (got[a.id]) return;
        if (a.game && a.game !== ev.game) return;
        let ok = false;
        try { ok = typeof a.test === 'function' && a.test(ev, s); } catch (e) {} // no test: the game isn't loaded (yet)
        if (ok) { got[a.id] = Date.now(); newAch.push(a); }
      });
      P.set('ach', got);
      if (!App.collection) (App.progress.early = App.progress.early || []).push(ev.game); // stickers, once js/core/collection.js is in
      const after = levelInfo(s.xp);
      const rewards = after.level > before.level ? rewardsBetween(before.level, after.level) : [];
      return { xp, before, after, newAch, streak: s.streak, streakUp, shieldUsed, firstWin, rewards, next: nextReward(after.level), week, event };
    },
    /** Current streak; 0 once more days were missed than there are streak shields to cover them. */
    currentStreak: () => streakState(stats()).streak,

    /* ---------- daily challenge ---------- */
    /** Every game that can take part in the daily challenge. */
    dailyPool: () => App.games.filter((g) => g.daily),
    /** Today's selection: DAILY_COUNT games, the same for everyone on a given date. Each comes from a
        different category (logic, puzzle, arcade, words; which ones rotates daily), so the day stays
        varied and short. The pick has its own seed, so the puzzles themselves (App.dailySeed) do not change. */
    dailyGames(date) {
      const pool = App.progress.dailyPool();
      if (pool.length <= DAILY_COUNT) return pool;
      const r = App.makeRng(App.hash('playdeck:daily-pick:' + (date || App.today())));
      const picked = [];
      for (const cat of r.shuffle(['logic', 'puzzle', 'arcade', 'words'])) {
        const inCat = pool.filter((g) => g.cat === cat);
        if (inCat.length && picked.length < DAILY_COUNT) picked.push(r.pick(inCat));
      }
      const rest = r.shuffle(pool.filter((g) => !picked.includes(g)));
      while (picked.length < DAILY_COUNT && rest.length) picked.push(rest.shift());
      return pool.filter((g) => picked.includes(g));
    },
    isDaily: (game, date) => App.progress.dailyGames(date).includes(game),
    /** Fixed options per game for the day (the same for everyone). */
    dailyOptions(game, date) {
      const r = App.makeRng(App.dailySeed(game.id + ':opts', date));
      const presets = {
        murderdoku: () => ({ level: r.pick(['easy', 'normal', 'normal', 'hard']) }),
        sudoku: () => ({ level: r.pick(['easy', 'medium', 'medium', 'hard']) }),
        binairo: () => ({ size: r.pick([6, 8, 8]) }),
        nonogram: () => ({ size: 10 }),
        codebreaker: () => ({ len: 4 }),
        'lights-out': () => ({ lvl: r.pick([1, 2]) }),
        kakuro: () => ({ level: r.pick(['easy', 'normal', 'normal', 'hard']) }),
        mill: () => ({ variant: r.pick(['nine', 'nine', 'six', 'twelve']) }),
        'cannon-clash': () => ({ land: r.pick(['hills', 'valley', 'peak']), wind: r.pick(['calm', 'breezy', 'breezy', 'stormy']) }),
      };
      return (presets[game.id] || (() => ({})))();
    },
    dailyResult: (gameId, date) => P.get('daily:' + (date || App.today()) + ':' + gameId, null),
    setDailyResult(gameId, res, date) { P.set('daily:' + (date || App.today()) + ':' + gameId, res); },
    /** A started daily attempt ({ at, time }): opening a daily puzzle is your one attempt. */
    dailyAttempt: (gameId, date) => P.get('dailytry:' + (date || App.today()) + ':' + gameId, null),
    setDailyAttempt(gameId, v, date) { P.set('dailytry:' + (date || App.today()) + ':' + gameId, v); },
    /** An attempt that was left or restarted without a saved position counts as not completed,
        so you cannot look at the puzzle, quit and start again with a fresh clock. */
    forfeitDaily(game, date) {
      const res = { at: Date.now(), win: false, score: null, hints: 0, abandoned: true };
      App.progress.setDailyResult(game.id, res, date);
      if (App.online && (!date || date === App.today())) App.online.submitDaily(game, res).catch(() => {});
      return res;
    },
    dailyDoneCount: (date) => App.progress.dailyGames(date).filter((g) => App.progress.dailyResult(g.id, date)).length,

    /* ---------- rivals ---------- */
    rivals: () => P.get('rivals', {}),
    recordRival(name, result, gameId) {
      if (!name) return;
      const r = App.progress.rivals();
      const k = name.trim().slice(0, 20);
      const x = (r[k] = r[k] || { w: 0, l: 0, d: 0, games: {} });
      if (result > 0) x.w++; else if (result < 0) x.l++; else x.d++;
      x.last = Date.now();
      x.games[gameId] = (x.games[gameId] || 0) + 1;
      P.set('rivals', r);
      return x;
    },
  };
})(window.App);
