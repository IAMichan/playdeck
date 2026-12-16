/* Weekly event and season on screen: the card on the home screen, the event screen (#/event), the note on the end
   screen and the season track on the profile. The model is js/core/events.js. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const E = () => App.events;

  /** "3 d 4 h" / "5 h 12 min" until ms runs out. */
  function countdown(ms) {
    const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), hr = Math.floor((m % 1440) / 60), min = m % 60;
    return d ? T(`${d} d ${hr} h`, `${d} d ${hr} u`) : hr ? T(`${hr} h ${min} min`, `${hr} u ${min} min`) : `${min} min`;
  }
  /** A text node that counts down while it is on screen, then stops by itself. */
  function liveCountdown(endsAt, fmt) {
    const el = h('span', { class: 'ev-left' }, fmt(countdown(endsAt - Date.now())));
    const id = setInterval(() => { if (!el.isConnected) return clearInterval(id); if (!document.hidden) el.textContent = fmt(countdown(endsAt - Date.now())); }, 30000);
    return el;
  }

  /** Card on the home screen: theme, goals done and time left. Opens #/event. */
  S.eventCard = function () {
    if (!E()) return null;
    const e = E().state();
    return h('button', { class: 'ev-card' + (e.complete ? ' done' : ''), style: { '--m': e.theme.color }, onclick: () => S.go('#/event') },
      S.art(e.theme.icon, 'ev-art'),
      h('span', { class: 'ev-txt' },
        h('b', null, e.theme.name),
        h('small', null, (e.complete ? T('Completed! ', 'Voltooid! ') : T(`${e.done} of ${e.goals.length} goals · `, `${e.done} van ${e.goals.length} doelen · `)), liveCountdown(Date.now() + e.msLeft, (s) => T('ends in ', 'eindigt over ') + s)),
        h('span', { class: 'ps-dots', 'aria-hidden': 'true' }, e.goals.map((q) => h('i', { class: q.done ? 'win' : '' })))),
      icon('arrowR', 'chev'));
  };

  /** Note on the end screen when this round finished event goals. */
  S.eventNote = function (prog) {
    const ev = prog && prog.event;
    if (!ev || !ev.done.length) return null;
    return h('button', { class: 'week-note ev-note', onclick: () => { document.querySelectorAll('.modal-bg').forEach((m) => m.remove()); S.go('#/event'); } }, S.art(ev.theme.icon),
      h('div', null,
        ev.done.map((q) => h('b', null, ev.theme.name + ': ' + q.label)),
        h('small', null, ev.complete ? T(`Event complete! Badge "${ev.theme.badge}" · +${ev.xp} XP`, `Evenement voltooid! Badge "${ev.theme.badge}" · +${ev.xp} XP`) : '+' + ev.xp + ' XP')));
  };

  /** The season track: levels as stops on a line, your points, the next title. */
  S.seasonCard = function (opts) {
    if (!E()) return null;
    opts = opts || {};
    const s = E().seasonState();
    const fill = Math.min(1, s.points / (s.tiers * s.tierPoints));
    return h('div', { class: 'season' },
      h('div', { class: 'se-head' },
        h('div', null, h('b', null, T('Season ', 'Seizoen ') + s.number), h('small', null, T(`Week ${s.week} of ${App.events.SEASON_WEEKS} · `, `Week ${s.week} van ${App.events.SEASON_WEEKS} · `), liveCountdown(Date.now() + s.msLeft, (x) => T('ends in ', 'eindigt over ') + x))),
        h('span', { class: 'se-lv' }, h('b', null, s.tier), h('small', null, s.title || T('No title yet', 'Nog geen titel')))),
      h('div', { class: 'se-track', role: 'img', 'aria-label': T(`Season level ${s.tier} of ${s.tiers}, ${s.points} points`, `Seizoensniveau ${s.tier} van ${s.tiers}, ${s.points} punten`) },
        h('i', { class: 'se-fill', style: { width: fill * 100 + '%' } }),
        App.events.TIERS.map((name, i) => h('span', { class: 'se-stop' + (i < s.tier ? ' on' : ''), style: { left: ((i + 1) / s.tiers) * 100 + '%' }, title: name }, i + 1))),
      h('small', { class: 'se-next' }, s.next ? T(`${s.points} points · ${s.next.need} more for level ${s.next.tier}: ${s.next.title}`, `${s.points} punten · nog ${s.next.need} voor niveau ${s.next.tier}: ${s.next.title}`) : T(`${s.points} points · top of the track!`, `${s.points} punten · top van de baan!`)),
      opts.explain ? h('p', { class: 'pg-note' }, T(`Every event goal is a point, a completed event 3 more. Every ${s.tierPoints} points is a level with a new title. A new season starts every ${App.events.SEASON_WEEKS} weeks.`, `Elk doel van een evenement is een punt, een voltooid evenement nog 3 erbij. Elke ${s.tierPoints} punten is een niveau met een nieuwe titel. Elke ${App.events.SEASON_WEEKS} weken begint een nieuw seizoen.`)) : null);
  };

  /* ---------- #/event ---------- */
  S.screens = S.screens || {};
  S.screens.event = function (root) {
    const e = E().state();
    const badge = App.progress.allAchievements().find((a) => a.id === 'event:' + e.theme.id);
    const got = App.progress.unlocked();
    /** Where a goal starts: levels in a row start at your next level (or the map when all are passed), the rest the game. */
    const target = (q, g) => {
      if (q.kind !== 'wins' || !E().hasLevels(q.game)) return '#/' + q.game;
      const lt = App.levels.totals(g);
      return '#/' + q.game + (!lt.endless && lt.passed >= lt.count ? '/levels' : '/level/' + App.levels.unlocked(g));
    };
    const row = (q) => {
      const g = App.byId[q.game];
      return h('button', { class: 'daily-row ev-row' + (q.done ? ' done' : ''), onclick: () => S.go(target(q, g)) },
        S.gameIcon(g),
        h('div', { class: 'dr-main' }, h('b', null, g.name), h('small', { class: 'dr-sub' }, q.label + ' · ' + q.count + '/' + q.n),
          h('div', { class: 'progress' }, h('i', { style: { width: (q.count / q.n) * 100 + '%' } }))),
        q.done ? h('span', { class: 'dr-state win' }, icon('check')) : h('span', { class: 'btn sm primary' }, T('Play', 'Speel')));
    };
    S.page(root, e.theme.name, T('Weekly event · week ', 'Weekevenement · week ') + e.week, [
      h('div', { class: 'ev-hero', style: { '--m': e.theme.color } },
        S.art(e.theme.icon, 'ev-hero-art'),
        h('div', { class: 'ev-hero-main' },
          h('b', null, e.complete ? T('Event complete!', 'Evenement voltooid!') : T(`${e.done} of ${e.goals.length} goals`, `${e.done} van ${e.goals.length} doelen`)),
          h('div', { class: 'progress' }, h('i', { style: { width: (e.done / e.goals.length) * 100 + '%' } })),
          h('small', null, liveCountdown(Date.now() + e.msLeft, (s) => T('Next event in ', 'Volgend evenement over ') + s), T('. Everyone plays the same event this week, also offline.', '. Iedereen speelt deze week hetzelfde evenement, ook offline.')))),
      h('div', { class: 'daily-list' }, e.goals.map(row)),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Reward', 'Beloning')),
        h('div', { class: 'ev-reward' + (badge && got[badge.id] ? ' got' : '') }, S.medal(e.theme.icon, !!(badge && got[badge.id])),
          h('div', null, h('b', null, e.theme.badge), h('small', null, T(`+${e.xp} XP per goal, +${e.bonus} XP and this badge when all ${e.goals.length} are done. Rewards are badges and titles only.`, `+${e.xp} XP per doel, +${e.bonus} XP en deze badge als alle ${e.goals.length} klaar zijn. Beloningen zijn alleen badges en titels.`))))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Season', 'Seizoen')), S.seasonCard({ explain: true })),
      h('p', { class: 'pg-note' }, T('The weekly tasks (on the Today screen) are separate: three loose tasks for any game. Rounds count for both.', 'De weektaken (op het scherm Vandaag) staan los hiervan: drie losse taken voor elk spel. Potjes tellen voor allebei.')),
    ]);
  };
})(window.App);
