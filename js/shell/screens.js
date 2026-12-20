/* Screens outside a game: daily challenge, receiving a duel, profile, groups, friends and leaderboards.
   Each screen is a function (root, param) registered via S.screens; main.js does the routing. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const PR = App.progress;
  const T = App.T;
  S.screens = S.screens || {};

  /** Base layout for a screen with its own top bar. */
  S.page = function (root, title, sub, body, opts) {
    opts = opts || {};
    root.replaceChildren(
      h('header', { class: 'topbar game-top' }, h('div', { class: 'wrap' },
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => (opts.back ? opts.back() : S.go('#/')) }, icon('back')),
        h('div', { class: 'game-title' }, h('b', null, title), sub ? h('small', null, sub) : null),
        h('div', { class: 'spacer' }), S.syncChip(), opts.actions || null)),
      h('main', { class: 'page' }, h('div', { class: 'page-wrap' }, body)));
    window.scrollTo(0, 0);
  };
  /** Base layout for a tab screen (Together, Me): the app's own top bar and a heading like Play's, no back button,
      since a tab is a place of its own and not a step down from Play. title null: no heading (Me has its own head).
      opts.wide: as wide as Play (a grid of cards) instead of a reading column. */
  S.tabPage = function (root, title, sub, body, opts) {
    opts = opts || {};
    root.replaceChildren(
      S.topbar(null),
      h('main', { class: 'page tabpage' }, h('div', { class: 'page-wrap' + (opts.wide ? ' tp-wide' : '') },
        title ? h('section', { class: 'hero' }, h('h1', null, title + '.', sub ? [h('br'), h('span', null, sub)] : null)) : null,
        body)));
    window.scrollTo(0, 0);
  };
  /** Segmented control outside a game. */
  S.seg = function (options, value, onChange) {
    const el = h('div', { class: 'seg scroll' });
    options.forEach(([v, label]) => el.appendChild(h('button', { class: v === value ? 'active' : '', onclick: (e) => {
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === e.currentTarget));
      onChange(v);
    } }, label)));
    return el;
  };
  /** Tabs that switch what the screen below shows: a segmented control over the full width, each tab
      an equal share (it scrolls when they no longer fit), with tab semantics and arrow keys.
      Options inside a form or settings row stay a compact S.seg. */
  S.tabs = function (options, value, onChange, label) {
    const el = S.seg(options, value, onChange);
    el.classList.add('tabs');
    el.setAttribute('role', 'tablist');
    if (label) el.setAttribute('aria-label', label);
    const btns = [...el.children];
    const sync = () => btns.forEach((b) => { const on = b.classList.contains('active'); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    btns.forEach((b) => b.setAttribute('role', 'tab'));
    sync();
    if (!btns.some((b) => b.classList.contains('active')) && btns[0]) btns[0].tabIndex = 0;
    el.addEventListener('click', sync);
    el.addEventListener('keydown', (e) => {
      const i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key];
      if (n == null) return;
      e.preventDefault();
      const b = btns[(n + btns.length) % btns.length];
      b.focus();
      b.click();
      b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    return el;
  };
  const section = (title, ...kids) => h('section', { class: 'pg-sec' }, title ? h('h2', { class: 'pg-h' }, title) : null, ...kids);

  /* ---------- daily challenge ---------- */
  S.screens.daily = function (root, id) {
    if (id && App.byId[id]) {
      const game = App.byId[id];
      if (!game.daily) return S.go('#/' + id);
      if (!PR.isDaily(game)) return S.go('#/daily'); // not in today's selection
      return S.mount(game, root, { mode: 'daily', date: App.today(), seed: App.dailySeed(game.id), options: PR.dailyOptions(game) });
    }
    const games = PR.dailyGames(), done = PR.dailyDoneCount(), streak = PR.currentStreak();
    const now = new Date(), midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
    const left = Math.round((midnight - now) / 60000);
    const list = h('div', { class: 'daily-list' }, games.map((g) => {
      const r = PR.dailyResult(g.id);
      const row = h('button', { class: 'daily-row' + (r ? ' done' : ''), onclick: () => S.go('#/daily/' + g.id) },
        S.gameIcon(g),
        h('div', { class: 'dr-main' }, h('b', null, g.name), h('small', { class: 'dr-sub' }, r ? (r.win ? T('Done · ', 'Voltooid · ') + PR.formatScore(g, r.score) : r.abandoned ? T('Stopped early · not completed', 'Tussentijds gestopt · niet gehaald') : T('Not completed', 'Niet gehaald')) : levelText(PR.dailyOptions(g)))),
        r ? h('span', { class: 'dr-state ' + (r.win ? 'win' : 'lose') }, icon(r.win ? 'check' : 'x')) : h('span', { class: 'btn sm primary' }, T('Play', 'Speel')));
      if (App.online.enabled()) App.online.dailyCount(g).then((c) => { if (c && c.players) row.querySelector('.dr-sub').append(T(` · ${c.players} ${c.players === 1 ? 'player' : 'players'} today`, ' · ' + c.players + ' spelers vandaag')); }).catch(() => {});
      return row;
    }));
    S.page(root, T('Daily challenge', 'Dagelijkse uitdaging'), '#' + App.dayNumber() + ' · ' + new Date().toLocaleDateString(App.locale, { weekday: 'long', day: 'numeric', month: 'long' }), [
      h('div', { class: 'daily-hero' },
        h('div', { class: 'dh-streak' + (streak ? ' on' : '') }, S.art('flame'), h('b', null, streak), h('span', null, streak === 1 ? T('day streak', 'dag reeks') : T('day streak', 'dagen reeks'))),
        h('div', { class: 'dh-main' },
          h('b', null, T(`${done} of ${games.length} done`, done + ' van ' + games.length + ' voltooid')),
          h('div', { class: 'progress' }, h('i', { style: { width: (done / Math.max(1, games.length)) * 100 + '%' } })),
          h('small', null, T(`New puzzles in ${Math.floor(left / 60)} h ${left % 60} min. Everyone plays the same puzzles; only your first attempt counts, and quitting halfway counts as not completed.`, 'Nieuwe puzzels over ' + Math.floor(left / 60) + ' u ' + (left % 60) + ' min. Iedereen speelt dezelfde puzzels; alleen je eerste poging telt, en tussentijds stoppen telt als niet gehaald.')))),
      S.weeklyCard(),
      list,
      done ? h('div', { class: 'actions daily-share' },
        h('button', { class: 'btn', onclick: () => App.share({ text: dailySummary(), url: location.origin + location.pathname + '#/daily' }) }, icon('share'), T('Share your day', 'Deel je dag')),
        h('button', { class: 'btn', onclick: () => App.shareCard.share(dailyCard()) }, icon('image'), T('As image', 'Als plaatje'))) : null,
      App.online.enabled() ? section(T("Today's leaderboards", 'Ranglijsten van vandaag'), boardTabs(games)) : S.placeholder({ art: 'wifi', text: T("Go online to see today's world leaderboard.", 'Ga online om de wereldranglijst van vandaag te zien.') }),
    ]);
  };
  function levelText(o) { return Object.values(App.withoutLang(o)).map((v) => ({ easy: T('Easy', 'Makkelijk'), normal: T('Normal', 'Normaal'), medium: T('Normal', 'Normaal'), hard: T('Hard', 'Moeilijk'), expert: 'Expert' }[v] || (typeof v === 'number' && v > 4 ? v + '×' + v : v))).join(' · ') || STD; }
  const STD = T('Standard', 'Standaard');
  function dailySummary() {
    const games = PR.dailyGames();
    return 'Playdeck #' + App.dayNumber() + '\n' + games.map((g) => { const r = PR.dailyResult(g.id); return (r ? (r.win ? '🟩' : '🟥') : '⬜') + ' ' + g.name + (r && r.win ? ' ' + PR.formatScore(g, r.score) : ''); }).join('\n') + '\n🔥 ' + PR.currentStreak();
  }
  function dailyCard() {
    const games = PR.dailyGames(), streak = PR.currentStreak();
    return {
      kicker: T('Daily challenge #', 'Dagelijkse uitdaging #') + App.dayNumber(),
      title: new Date().toLocaleDateString(App.locale, { weekday: 'long', day: 'numeric', month: 'long' }),
      big: T(`${PR.dailyDoneCount()} of ${games.length}`, `${PR.dailyDoneCount()} van ${games.length}`),
      sub: streak ? T(`${streak} day streak`, `Reeks van ${streak} ${streak === 1 ? 'dag' : 'dagen'}`) : '',
      lines: games.filter((g) => PR.dailyResult(g.id)).map((g) => { const r = PR.dailyResult(g.id); return [(r.win ? '🟩 ' : '🟥 ') + g.name, r.win ? PR.formatScore(g, r.score) : '–']; }),
      text: dailySummary(),
    };
  }

  /* ---------- weekly theme ---------- */
  /** Card with this week's three tasks (daily screen and home screen). */
  S.weeklyCard = function (opts) {
    opts = opts || {};
    const w = PR.weekState();
    const days = Math.max(0, Math.floor(w.msLeft / 864e5)), hours = Math.max(0, Math.floor((w.msLeft % 864e5) / 36e5));
    const left = days ? T(`${days} ${days === 1 ? 'day' : 'days'} left`, `nog ${days} ${days === 1 ? 'dag' : 'dagen'}`) : T(`${hours} h left`, `nog ${hours} u`);
    const done = w.quests.filter((q) => q.done).length;
    return h('section', { class: 'week-card' + (w.allDone ? ' all' : '') + (opts.compact ? ' compact' : '') },
      h('div', { class: 'wk-head' }, S.art('calendar'),
        h('div', null, h('b', null, T('Week ', 'Week ') + w.number + T(' · tasks', ' · weektaken')), h('small', null, (w.allDone ? T('All done! ', 'Alles voltooid! ') : done + T(' of 3 done · ', ' van 3 voltooid · ')) + left))),
      h('div', { class: 'wk-list' }, w.quests.map((q) => h(q.link && !q.done ? 'button' : 'div', { class: 'wk-q' + (q.done ? ' done' : ''), onclick: q.link && !q.done ? () => S.go(q.link) : null },
        h('span', { class: 'wk-ic' }, icon(q.done ? 'check' : 'star')),
        h('div', { class: 'wk-main' }, h('span', null, q.label), h('div', { class: 'progress' }, h('i', { style: { width: (q.count / q.n) * 100 + '%' } }))),
        h('small', { class: 'wk-n' }, q.count + '/' + q.n)))),
      opts.compact ? null : h('p', { class: 'pg-note' }, T(`Every task gives +${w.xp} XP, all three another +${w.bonus} XP. Everyone gets the same tasks; new ones every Monday.`, `Elke taak geeft +${w.xp} XP, alle drie samen nog eens +${w.bonus} XP. Iedereen krijgt dezelfde taken; elke maandag nieuwe.`)));
  };

  /** Today's leaderboards per game: among your friends (once you have an online player) or the whole world. */
  function boardTabs(games) {
    const wrap = h('div', { class: 'board-wrap' });
    const body = h('div', { class: 'lb' });
    const hasPlayer = !!App.profile.get('online', null);
    let groups = hasPlayer ? App.online.groups.cached() : [];
    let scope = hasPlayer ? App.store.get('dailyScope', 'friends') : 'world', game = games[0];
    if (/^g:/.test(scope) && !groups.some((x) => 'g:' + x.id === scope)) scope = 'friends'; // left that group
    const groupOf = (sc) => groups.find((x) => 'g:' + x.id === sc);
    const note = (text) => h('p', { class: 'pg-note' }, text);
    const unavailable = () => S.placeholder({ art: App.link.up() ? 'x' : 'wifi', text: T('Leaderboard unavailable.', 'Ranglijst niet beschikbaar.') });
    let busyTimer = 0;
    const show = (...nodes) => {
      clearTimeout(busyTimer);
      body.classList.remove('busy');
      body.removeAttribute('aria-busy');
      body.replaceChildren(...nodes);
    };
    const load = () => {
      const g = game, want = scope;
      if (!g) return;
      // keep the previous board up while the next one loads: no flash of "Loading…" between two tabs.
      // Only an empty board says it is loading; a slow answer dims the old one.
      clearTimeout(busyTimer);
      if (!body.childElementCount) body.replaceChildren(note(T('Loading…', 'Laden…')));
      else busyTimer = setTimeout(() => body.classList.add('busy'), 250);
      body.setAttribute('aria-busy', 'true');
      const stale = () => g !== game || want !== scope;
      // friends and groups: the same ranking (only won rounds, best score, fewest hints) among their members
      const circle = scope === 'friends' ? App.online.friendsDaily(g) : groupOf(scope) ? App.online.groups.daily(groupOf(scope).id, g) : null;
      if (circle) {
        const grp = groupOf(scope);
        circle.then((f) => {
          if (stale()) return;
          if (!grp && (!f || f.total <= 1)) {
            show(S.placeholder({ art: 'friends', text: T('Add friends to compare today\'s results. Your friend code is under Friends.', 'Voeg vrienden toe om de uitslagen van vandaag te vergelijken. Je vriendcode staat bij Vrienden.'),
              actions: h('button', { class: 'btn sm', onclick: () => S.go('#/friends') }, icon('users'), T('Friends', 'Vrienden')) }));
            return;
          }
          // not signed in: your result is not on the server, so the others do not see it; you see your own place
          const mine = localMine(g), done = mine ? f.done.filter((r) => !r.me) : f.done;
          const rows = lbRows(done.map((r) => ({ rank: r.rank, avatar: r.avatar, name: r.name + (r.me ? T(' (you)', ' (jij)') : ''), friend_code: r.me ? App.online.friendCode() : null, score: r.res.score, hints: r.res.hints || 0 })), (x) => PR.formatScore(g, x.score), mine, Infinity);
          const left = f.waiting.filter((r) => !(r.me && PR.dailyResult(g.id)));
          const names = left.map((r) => r.name + (r.me ? T(' (you)', ' (jij)') : ''));
          const waiting = left.length ? h('p', { class: 'pg-note lb-waiting' }, T('Not played yet: ', 'Nog niet gespeeld: ') + (names.length > 8 ? names.slice(0, 8).join(', ') + T(` and ${names.length - 8} more`, ` en nog ${names.length - 8}`) : names.join(', '))) : null;
          const none = grp ? T(`Nobody in ${grp.name} has solved this one yet today.`, `Nog niemand uit ${grp.name} heeft deze vandaag opgelost.`) : T('None of your friends has solved this one yet today.', 'Nog geen van je vrienden heeft deze vandaag opgelost.');
          show(...(rows.length ? rows : [S.placeholder({ art: 'trophy', text: none })]), waiting,
            grp ? h('button', { class: 'lb-note lb-link', onclick: () => S.openGroup(grp.id) }, h('span', null, T('All leaderboards of ', 'Alle ranglijsten van ') + grp.name), icon('arrowR')) : null,
            ...rankNote());
        }).catch(() => { if (!stale()) show(unavailable()); });
        return;
      }
      App.online.dailyBoard(g).then((rows) => {
        if (stale()) return;
        const list = lbRows(rows || [], (x) => PR.formatScore(g, x.score), localMine(g), 50);
        show(...(list.length ? list : [S.placeholder({ art: 'trophy', text: T('Nobody has solved this challenge yet today. Be the first!', 'Nog niemand heeft deze uitdaging vandaag opgelost. Wees de eerste!') })]), ...rankNote());
      }).catch(() => { if (!stale()) show(unavailable()); });
    };
    const scopes = () => S.tabs([['friends', T('Friends', 'Vrienden')], ...groups.map((x) => ['g:' + x.id, S.groupLabel(x)]), ['world', T('World', 'Wereld')]], scope, (v) => { scope = v; App.store.set('dailyScope', v); load(); }, T('Whose results', 'Wiens uitslagen'));
    if (hasPlayer) {
      let seg = scopes();
      wrap.append(seg);
      // groups joined on another device (or not fetched yet): add their tabs once the server has answered
      if (App.online.enabled()) {
        App.online.groups.list().then((rows) => {
          if (!seg.isConnected || rows.map((x) => x.id).join() === groups.map((x) => x.id).join()) return;
          groups = rows;
          const next = scopes();
          seg.replaceWith(next);
          seg = next;
        }).catch(() => {});
      }
    }
    const gameSeg = S.tabs(games.map((g) => [g.id, [S.gameIcon(g, 'xs'), h('span', null, g.name)]]), game && game.id, (id) => { game = App.byId[id]; load(); }, T('Game', 'Spel'));
    gameSeg.classList.add('board-games');
    wrap.append(gameSeg, body);
    load();
    return wrap;
  }

  /** Your result of today as a row only you see, when you are not signed in (and so not on the board). */
  function localMine(g) {
    const r = PR.dailyResult(g.id), min = (g.score || {}).better !== 'max';
    if (App.online.canRank() || !r || !r.win || r.score == null) return null;
    return {
      above: (x) => (min ? x.score < r.score : x.score > r.score) || (x.score === r.score && (x.hints || 0) <= (r.hints || 0)),
      score: PR.formatScore(g, r.score),
    };
  }
  /** Rows of a leaderboard. mine = { above(row), score }: you, added on this device only (not signed in),
      at the place your result would have; the ranks of the others stay as they are. */
  function lbRows(rows, scoreOf, mine, cap) {
    const code = App.online.friendCode();
    const els = rows.map((x) => h('div', { class: 'lb-row' + (x.friend_code && x.friend_code === code ? ' me' : '') }, h('span', { class: 'lb-rank' }, S.rank(x.rank)), h('span', { class: 'lb-av' }, App.profile.avatar(x.avatar, 28)), h('b', null, x.name), h('span', { class: 'lb-sc' }, scoreOf(x))));
    if (mine) {
      const p = App.profile.active(), pos = rows.filter(mine.above).length;
      els.splice(pos, 0, h('div', { class: 'lb-row me local', title: T('Only you see this. Sign in to appear on the leaderboard.', 'Alleen jij ziet dit. Log in om op de ranglijst te komen.') },
        h('span', { class: 'lb-rank' }, '(' + (pos >= cap ? cap + '+' : pos + 1) + ')'), h('span', { class: 'lb-av' }, App.profile.avatar(p, 28)), h('b', null, p.name + T(' (you)', ' (jij)')), h('span', { class: 'lb-sc' }, mine.score)));
    }
    return els;
  }
  /** Under a leaderboard when you are not signed in: why you are not on it, and how to get on it. */
  function rankNote() {
    if (App.online.canRank() || !App.cloud || !App.cloud.available()) return [];
    return [h('div', { class: 'lb-note' }, h('span', null, T('Only signed-in players appear on leaderboards; your own row is only visible to you. Sign in to add your score.', 'Alleen ingelogde spelers staan op de ranglijsten; je eigen regel zie alleen jij. Log in om je score toe te voegen.')),
      h('button', { class: 'btn sm accent', disabled: !App.link.up(), onclick: () => App.cloud.signIn() }, T('Sign in', 'Inloggen')))];
  }

  /* ---------- receiving a duel ---------- */
  S.screens.duel = function (root, code) {
    const d = App.duel.decode(decodeURIComponent(code || ''));
    if (!d) {
      return S.page(root, 'Duel', null, [S.placeholder({ big: true, alert: true, art: 'swords', text: T('This duel code is invalid or damaged.', 'Deze duelcode klopt niet of is beschadigd.'), actions: h('button', { class: 'btn', onclick: () => S.go('#/') }, T('Back to menu', 'Naar het menu')) })]);
    }
    const game = App.byId[d.game];
    const played = App.store.get('duel:played:' + d.code.slice(-12), null);
    S.page(root, T('Challenge', 'Uitdaging'), game.name, [
      h('div', { class: 'duel-card' },
        h('div', { class: 'duel-av' }, App.profile.avatar(d.avatar, 76)),
        h('h1', null, T(`${d.name} challenges you`, d.name + ' daagt je uit')),
        h('p', null, T('to ', 'voor '), h('b', null, game.name), levelText(d.options) !== STD ? ' (' + levelText(d.options) + ')' : ''),
        h('div', { class: 'duel-score' }, h('span', null, d.win ? T('To beat', 'Te verslaan') : T('Result', 'Resultaat')), h('b', null, d.win ? PR.formatScore(game, d.score) : T('Not completed', 'Niet gehaald'))),
        h('p', { class: 'sub' }, T('You play exactly the same puzzle. ', 'Je speelt exact dezelfde puzzel. ') + (game.score.better === 'min' ? T('Lower is better.', 'Lager is beter.') : T('Higher is better.', 'Hoger is beter.'))),
        played ? h('p', { class: 'pg-note' }, T('You already played this duel. You can play it again, but only the first time counts for the head-to-head score.', 'Je hebt dit duel al gespeeld. Je kunt het opnieuw spelen, maar alleen de eerste keer telt voor de onderlinge stand.')) : null,
        h('button', { class: 'btn primary block lg', onclick: () => {
          App.store.set('duel:played:' + d.code.slice(-12), Date.now());
          S.mount(game, root, { mode: played ? 'solo' : 'duel', seed: d.seed, options: d.options, duel: d });
        } }, icon('swords'), played ? T('Play again', 'Opnieuw spelen') : T('Accept the challenge', 'Accepteer de uitdaging'))),
    ]);
  };

  /* ---------- profile ----------
     One header (who you are, your level, switch player) and three tabs, so each part gets room of its own:
     Overview (stats, most played, account) · Levels (what each level unlocks, and using it) · Groups (players on this
     device and online groups) · Achievements. */
  let pfTab = 'overview';
  let justPicked = null; // the look option chosen just before a redraw of the Levels tab (levelsTab)
  S.screens.profile = function (root, param) {
    if (/^(overview|levels|groups|achievements)$/.test(param || '')) {
      pfTab = param;
      App.nav.replace('#/profile');
    }
    const p = App.profile.active(), lv = PR.levelInfo(PR.stats().xp);
    const again = () => S.screens.profile(root);
    const body = h('div', { class: 'pf-body' });
    const TABS = [['overview', T('Overview', 'Overzicht')], ['levels', T('Levels', 'Niveaus')], ['groups', T('Groups', 'Groepen')], ['achievements', T('Achievements', 'Prestaties')]];
    const tabs = S.tabs(TABS, pfTab, (v) => { pfTab = v; draw(); });
    body.id = 'pf-panel';
    body.setAttribute('role', 'tabpanel');
    const btns = [...tabs.querySelectorAll('button')];
    btns.forEach((b, i) => { b.id = 'pf-tab-' + TABS[i][0]; b.setAttribute('aria-controls', 'pf-panel'); });
    const draw = () => {
      body.setAttribute('aria-labelledby', 'pf-tab-' + pfTab);
      body.replaceChildren(...(pfTab === 'groups' ? groupsTab(root) : pfTab === 'achievements' ? achTab() : pfTab === 'levels' ? levelsTab(again) : overviewTab()).filter((k) => k != null && k !== false));
    };
    draw();
    S.tabPage(root, null, null, [
      h('div', { class: 'pf-head' },
        h('button', { class: 'pf-av', onclick: () => editProfile(p, again), 'aria-label': T('Edit profile', 'Profiel bewerken') }, App.profile.framed(App.profile.avatar(p, 64))),
        h('div', { class: 'pf-main' },
          h('div', { class: 'pf-name' }, h('h1', null, p.name),
            h('button', { class: 'icon-btn pf-edit', onclick: () => editProfile(p, again), 'aria-label': T('Edit name and avatar', 'Naam en avatar bewerken'), title: T('Edit', 'Bewerken') }, icon('pencil'))),
          h('div', { class: 'pf-lv' }, h('b', null, T('Level ', 'Niveau ') + lv.level), h('span', null, lv.title)),
          h('div', { class: 'progress' }, h('i', { style: { width: lv.pct * 100 + '%' } })),
          h('small', null, lv.into + ' / ' + lv.need + T(' XP to level ', ' XP naar niveau ') + (lv.level + 1)),
          nextRewardBtn(lv, () => { pfTab = 'levels'; again(); })),
        playerSwitch(root)),
      tabs,
      body,
    ]);
  };
  /** Under the level in the profile header: what the next level gives, opening the Levels tab. */
  function nextRewardBtn(lv, open) {
    const nx = PR.nextReward(lv.level);
    if (!nx) return null;
    return h('button', { type: 'button', class: 'pf-next', onclick: open },
      rewardArt(nx.rewards[0], 22),
      h('span', null, T('Level ', 'Niveau ') + nx.level + ': ' + nx.rewards.map((r) => r.name).join(' + ')), icon('arrowR'));
  }
  const rewardArt = (r, size) => S.rewardArt(r, size); // js/shell/results.js

  /** The Levels tab: your shields, your look (avatar, frame and colour, unlocked by level) and the road of rewards. */
  function levelsTab(again) {
    const st = PR.stats(), lv = PR.levelInfo(st.xp), sk = PR.streakState(st), me = App.profile.active();
    const C = App.collection; // sticker book rewards, when it is in (js/core/collection.js)
    const look = (kind) => App.profile.look(kind);
    const just = justPicked; // what was chosen a moment ago: it pops, and its line in the preview lights up
    justPicked = null;
    /* A choice redraws the whole profile (the header shows the new avatar, frame and colour too), and that redraw
       scrolls to the top: keep the place on the page and the focus on the same option. */
    const stay = (kind, id, name) => {
      const y = scrollY;
      justPicked = { kind, id: id || null };
      again();
      window.scrollTo(0, y);
      const b = [...document.querySelectorAll('#pf-panel .rw-opt')].find((x) => x.dataset.kind === kind && x.dataset.rw === (id || ''));
      if (b) b.focus({ preventScroll: true });
      App.toast(name ? T(`${name} in use`, `${name} in gebruik`) : T('New avatar in use', 'Nieuwe avatar in gebruik'));
    };
    const sticker = (kind) => (C ? C.UNLOCKS.filter((u) => u.kind === kind) : []);
    const levelRw = (kind) => PR.rewardsBetween(1, 60).filter((r) => r.kind === kind);
    /** Name of a frame or colour (null: the default one). */
    const nameOf = (kind, id) => {
      if (!id) return kind === 'frame' ? T('No frame', 'Geen kader') : T('Default colour', 'Standaardkleur');
      const x = levelRw(kind).find((r) => r.id === id) || sticker(kind).find((u) => u.id === id);
      return x ? x.name : id;
    };
    /* One option in a picker, in one of three states that look different at a glance:
       in use (yellow with a check), unlocked (a toy you can pick) and locked (dashed, no ledge, with what unlocks it). */
    const opt = (kind, id, name, need, open, art, hint) => {
      const on = kind === 'avatar' ? me.avatar === id : look(kind) === (id || null);
      const pop = just && just.kind === kind && just.id === (id || null);
      return h('button', { type: 'button', class: 'rw-opt' + (on ? ' on' : '') + (open ? '' : ' locked') + (pop ? ' just' : ''), 'aria-pressed': String(on), 'aria-disabled': open ? null : 'true',
        'aria-label': (name || T('Avatar', 'Avatar')) + ': ' + (on ? T('in use', 'in gebruik') : open ? T('unlocked', 'vrijgespeeld') : T('locked, ', 'op slot, ') + need), title: name || null, dataset: { kind, rw: id || '' },
        onclick: () => {
          if (on) return;
          if (!open) return App.toast(hint);
          if (kind === 'avatar' && !PR.rewardLevel('avatar', id)) { App.profile.update(me.id, { avatar: id }); if (App.online.enabled()) App.online.syncProfile().catch(() => {}); }
          else if (id && !PR.rewardLevel(kind, id) && C) C.choose(kind, id);
          else PR.useReward(kind, id);
          stay(kind, id, kind === 'avatar' ? null : nameOf(kind, id));
        } },
        on ? h('span', { class: 'rw-mark', 'aria-hidden': 'true' }, icon('check')) : null,
        art,
        kind === 'avatar' && open && !on ? null : h('small', { 'aria-hidden': 'true' }, on ? T('In use', 'In gebruik') : open ? name : [icon('lock'), need]));
    };
    const lvlNeed = (at) => T('Lvl ', 'Niv. ') + at;
    const lvlHint = (at) => T(`Reach level ${at} to unlock this.`, `Bereik niveau ${at} om dit vrij te spelen.`);
    const stNeed = (u) => T(`${u.at} stickers`, `${u.at} stickers`);
    const stHint = (u) => T(`Collect ${u.at} stickers to unlock this.`, `Verzamel ${u.at} stickers om dit vrij te spelen.`);
    const stOpen = (u) => C.state().count >= u.at;
    const avatars = App.profile.AVATARS.map((a) => opt('avatar', a, '', '', true, App.profile.avatar({ avatar: a, color: me.color }, 34)))
      .concat(PR.LEVEL_AVATARS.map((a) => { const at = PR.rewardLevel('avatar', a); return opt('avatar', a, '', lvlNeed(at), lv.level >= at, App.profile.avatar({ avatar: a, color: me.color }, 34), lvlHint(at)); }));
    const framed = (id, size) => { const a = App.profile.avatar(me, size || 30); if (id) a.classList.add('fr-' + id); return h('span', { class: 'rw-fr' }, a); };
    const swatch = (id) => h('span', { class: 'rw-ic rw-theme', style: { background: 'var(--acc-' + (id || 'sun') + ')' } }, icon('star'));
    const optsFor = (kind, art) => [opt(kind, null, nameOf(kind, null), '', true, art(null))]
      .concat(levelRw(kind).map((r) => opt(kind, r.id, r.name, lvlNeed(r.at), lv.level >= r.at, art(r.id), lvlHint(r.at))),
        sticker(kind).map((u) => opt(kind, u.id, u.name, stNeed(u), stOpen(u), art(u.id), stHint(u))));
    const frames = optsFor('frame', framed), colours = optsFor('theme', swatch);
    /** A picker with how many of its options you have unlocked. */
    const picker = (title, list) => {
      const free = list.filter((b) => !b.classList.contains('locked')).length;
      return h('div', { class: 'rw-group' },
        h('div', { class: 'rw-group-h' }, h('h3', null, title), h('span', { class: 'rw-count' + (free === list.length ? ' all' : '') }, T(`${free} of ${list.length} unlocked`, `${free} van ${list.length} vrijgespeeld`))),
        h('div', { class: 'rw-opts', role: 'group', 'aria-label': title }, list));
    };
    /** How you look now: your avatar in its frame, and the frame and colour by name. What you just changed lights up. */
    const preview = () => {
      const fr = look('frame'), th = look('theme');
      const row = (kind, label, value, art) => h('div', { class: 'rw-look-row' + (just && just.kind === kind ? ' changed' : '') }, art, h('span', null, h('small', null, label), h('b', null, value)));
      return h('div', { class: 'rw-look' + (just ? ' just' : ''), role: 'status', 'aria-live': 'polite' },
        h('span', { class: 'rw-look-av' + (just && just.kind !== 'theme' ? ' changed' : '') }, framed(fr, 56)),
        h('div', { class: 'rw-look-rows' },
          row('frame', T('Avatar frame', 'Avatarkader'), nameOf('frame', fr), null),
          row('theme', T('App colour', 'Appkleur'), nameOf('theme', th), h('span', { class: 'rw-look-sw', style: { background: 'var(--acc-' + (th || 'sun') + ')' } }))));
    };

    // the road: every level up to a little past yours, with what it gave or will give
    const last = Math.max(36, lv.level + 8), road = [];
    for (let l = 2; l <= last; l++) {
      const rw = PR.rewardsAt(l);
      if (!rw.length) continue;
      const state = l <= lv.level ? 'done' : road.some((x) => x.dataset.state === 'next') ? 'todo' : 'next';
      const togo = PR.xpForLevel(l) - st.xp;
      road.push(h('li', { class: 'rw-step ' + state, dataset: { state } },
        h('span', { class: 'rw-lv' }, state === 'done' ? icon('check') : String(l)),
        h('div', { class: 'rw-what' }, rw.map((r) => h('div', { class: 'rw-item' }, rewardArt(r, 30), h('span', null, h('b', null, r.name), h('small', null, r.desc))))),
        h('small', { class: 'rw-when' }, state === 'done' ? T('Level ', 'Niveau ') + l : state === 'next' ? T(`${App.fmtNum(togo)} XP to go`, `nog ${App.fmtNum(togo)} XP`) : T('Level ', 'Niveau ') + l)));
    }
    return [
      h('div', { class: 'rw-guard' + (sk.shields ? ' on' : '') },
        h('span', { class: 'rw-ic rw-shield-ic' }, icon('shield')),
        h('div', null,
          h('b', null, sk.shields === 1 ? T('1 streak shield', '1 reeksschild') : T(`${sk.shields} streak shields`, `${sk.shields} reeksschilden`)),
          h('small', null, sk.missed && sk.streak ? T(`You missed ${sk.missed === 1 ? 'a day' : sk.missed + ' days'}: play today's challenge and a shield saves your ${sk.streak}-day streak.`, `Je hebt ${sk.missed === 1 ? 'een dag' : sk.missed + ' dagen'} overgeslagen: speel de uitdaging van vandaag en een schild redt je reeks van ${sk.streak} dagen.`)
            : sk.shields ? T('Miss a day of the daily challenge and a shield keeps your streak alive, by itself.', 'Sla je een dag van de dagelijkse uitdaging over, dan houdt een schild je reeks vanzelf in leven.')
              : T('Every 4 levels you earn a shield that saves your daily streak when you miss a day.', 'Elke 4 niveaus verdien je een schild dat je dagelijkse reeks redt als je een dag overslaat.')))),
      h('div', { class: 'rw-xp' },
        h('b', null, T('How to earn XP', 'Zo verdien je XP')),
        h('ul', null,
          h('li', null, T(`First win of the day: +${PR.FIRST_WIN_XP} XP`, `Eerste winst van de dag: +${PR.FIRST_WIN_XP} XP`)),
          h('li', null, T('Daily challenge: +25 XP, weekly tasks: +60 XP each', 'Dagelijkse uitdaging: +25 XP, weektaken: +60 XP per stuk')),
          h('li', null, T('Winning, records, Hard mode, duels and playing together give extra', 'Winnen, records, Moeilijk, duels en samen spelen geven extra')))),
      section(T('Your look', 'Jouw uiterlijk'), preview(), picker(T('Avatar', 'Avatar'), avatars), picker(T('Avatar frame', 'Avatarkader'), frames), picker(T('App colour', 'Appkleur'), colours)),
      section(T('Rewards per level', 'Beloningen per niveau'), h('ol', { class: 'rw-road' }, road)),
    ];
  }

  /** Other players on this device, to switch with one tap (only when there are more). */
  function playerSwitch(root) {
    const list = App.profile.list(), act = App.profile.active();
    if (list.length < 2) return null;
    return h('div', { class: 'pf-switch', 'aria-label': T('Switch player', 'Wissel van speler') },
      list.map((p) => h('button', { class: 'pf-chip' + (p.id === act.id ? ' active' : ''), 'aria-pressed': String(p.id === act.id), onclick: () => {
        if (p.id === act.id) return;
        App.profile.setActive(p.id); App.toast(T('Switched to ', 'Gewisseld naar ') + p.name); S.screens.profile(root);
      } }, App.profile.avatar(p, 26), p.name)));
  }

  function overviewTab() {
    const st = PR.stats(), got = PR.unlocked(), all = PR.allAchievements(), lv = App.levels.totalsAll();
    const fav = Object.entries(st.perGame).filter(([id]) => App.byId[id]).sort((a, b) => b[1].played - a[1].played).slice(0, 3);
    const winPct = st.played ? Math.round((st.wins / st.played) * 100) + '%' : '–';
    return [
      h('div', { class: 'pf-stats' },
        stat(T('Games', 'Potjes'), App.fmtNum(st.played)), stat(T('Won', 'Gewonnen'), App.fmtNum(st.wins)),
        stat(T('Streak', 'Reeks'), h('span', { class: 'stat-ic' }, PR.currentStreak(), S.art('flame'))), stat(T('Achievements', 'Prestaties'), Object.keys(got).length + '/' + all.length)),
      h('details', { class: 'pf-more' },
        h('summary', null, T('More stats', 'Meer statistieken'), icon('chevD')),
        h('div', { class: 'pf-stats' },
          stat(T('Win rate', 'Winst'), winPct), stat(T('Best streak', 'Beste reeks'), st.bestStreak), stat('Duels', st.duelWins + ' – ' + st.duelLosses),
          stat('Levels', lv.passed), stat(T('Stars', 'Sterren'), h('span', { class: 'stat-ic' }, lv.stars, S.art('starOn'))), stat('XP', App.fmtNum(st.xp)))),
      fav.length ? section(T('Most played', 'Meest gespeeld'), h('div', { class: 'pf-rows' }, fav.map(([id, x]) => h('button', { class: 'pf-row', onclick: () => S.go('#/' + id) },
        S.gameIcon(App.byId[id]),
        h('div', { class: 'pf-row-main' }, h('b', null, App.byId[id].name), h('small', null, x.wins + T(' won', ' gewonnen'))),
        h('span', { class: 'pf-row-n' }, x.played + '×'))),
        h('button', { class: 'btn sm st-all', onclick: () => { S.statsBack = '#/profile'; S.go('#/stats'); } }, icon('chart'), T('Statistics for every game', 'Statistieken van elk spel')))) : null,
      replaysSec(), // your saved replays (#/replay, js/shell/replay.js)
      stickerSec(), // js/shell/stickers.js
      S.seasonCard ? section(T('Season', 'Seizoen'), S.seasonCard()) : null, // js/shell/event.js
      App.cloud && App.cloud.available() ? section('Account', S.cloudCard()) : null,
    ];
  }

  function achTab() {
    const got = PR.unlocked(), all = PR.allAchievements();
    const rivals = Object.entries(PR.rivals()).sort((a, b) => b[1].last - a[1].last);
    return [
      achSummary(all, got),
      rivals.length ? section(T('Rivals', 'Rivalen'), h('div', { class: 'rivals' }, rivals.map(([name, r]) => h('div', { class: 'rival' },
        h('b', null, name), h('span', { class: 'rv-score ' + (r.w > r.l ? 'win' : r.w < r.l ? 'lose' : '') }, r.w + ' – ' + r.l), h('small', null, Object.keys(r.games).map((g) => (App.byId[g] || {}).name).filter(Boolean).join(', ')))))) : null,
    ];
  }

  /** Your replays: board games (App.replays) and every other game (App.clips), all on this device. */
  function replaysSec() {
    const n = (App.replays ? App.replays.list().length : 0) + (App.clips ? App.clips.list().length : 0);
    return section(T('Replays', 'Herhalingen'), h('button', { class: 'gr-row pf-replays', onclick: () => S.go('#/replay') },
      S.art('play', 'gr-ic'),
      h('div', { class: 'gr-main' }, h('b', null, T('Watch your games again', 'Kijk je potjes terug')),
        h('small', null, n === 1 ? T('1 game saved on this device', '1 potje bewaard op dit toestel') : n ? T(`${n} games saved on this device`, `${n} potjes bewaard op dit toestel`) : T('Nothing saved yet', 'Nog niets bewaard'))),
      icon('arrowR')));
  }

  /** The sticker book on the profile: its card, filled in once js/shell/stickers.js is in (loaded while idle). */
  function stickerSec() {
    if (S.stickerCard) return section(T('Sticker book', 'Stickerboek'), S.stickerCard());
    const sec = section(null);
    sec.hidden = true;
    App.loadStickers().then((ok) => { if (ok && S.stickerCard && sec.isConnected) { sec.replaceWith(section(T('Sticker book', 'Stickerboek'), S.stickerCard())); } });
    return sec;
  }

  /* #/stickers is js/shell/stickers.js (loaded while idle, with js/core/collection.js): until it is there, load it first. */
  S.screens.stickers = function (root) {
    const stub = S.screens.stickers, at = App.nav.hash();
    // a closed book while it loads (css/shell.css .bk-skel), not an empty screen
    S.page(root, T('Sticker book', 'Stickerboek'), null, h('div', { class: 'bk-skel', role: 'status', 'aria-label': T('Opening the sticker book…', 'Stickerboek openen…') }, h('span', { class: 'bk-skel-t' }), h('span', { class: 'bk-skel-l' }), h('span', { class: 'bk-skel-l short' })), { back: () => S.go(S.stickersBack || '#/') });
    App.loadStickers().then((ok) => {
      if (App.nav.hash() === at) ok && S.screens.stickers !== stub ? S.screens.stickers(root) : S.go('#/');
    });
  };

  /* ---------- groups ----------
     "This device": everyone who plays on this phone or tablet, ranked by XP (no internet needed).
     Online groups: family or friends, each on their own device, join with a code and share a leaderboard. */
  function groupsTab(root) {
    const many = App.profile.list().length > 1;
    const device = section(T('This device', 'Dit toestel'),
      many ? S.familyBoard(root) : h('p', { class: 'pg-note' }, T('Do others play on this device too? Add them as players: everyone keeps their own progress, and you get a leaderboard for this device.', 'Spelen er meer mensen op dit toestel? Voeg ze toe als speler: iedereen houdt zijn eigen voortgang bij en jullie krijgen een ranglijst voor dit toestel.')),
      h('button', { class: 'btn block', onclick: () => editProfile(null, () => S.screens.profile(root)) }, icon('plus'), T('Add player', 'Speler toevoegen')));
    return [section(T('Online groups', 'Online groepen'), onlineGroups()), device, playerGroupsSec(root)];
  }

  /* ---------- player groups (on this device) ----------
     The groups the player picker saves ("Family", "Friday club", S.party.groups in js/shell/party.js): see, make,
     change and delete them here too. party.js is loaded on demand, so the section fills in once it is there. */
  function playerGroupsSec(root) {
    const sec = section(T('Player groups', 'Spelersgroepen'));
    const fill = () => {
      const G = S.party.groups;
      const list = G.list().sort((a, b) => (b.used || 0) - (a.used || 0));
      sec.append(...[
        h('p', { class: 'pg-note' }, T('The people you often play with on this device. Pick a group with one tap when you choose the players, and the group you used last is ready next time.', 'De mensen met wie je vaak op dit toestel speelt. Kies een groep met één tik als je de spelers kiest; de groep die je het laatst gebruikte, staat de volgende keer klaar.')),
        list.length ? h('div', { class: 'gr-list pgr-list' }, list.map((g) => h('button', { class: 'gr-row pgr-row', onclick: () => editPlayerGroup(g, root) },
          S.playerGroupArt(g, 'gr-ic'),
          h('div', { class: 'gr-main' }, h('b', null, g.name), h('small', null, G.members(g).map((m) => m.name).join(', '))),
          icon('arrowR')))) : null,
        h('button', { class: 'btn block pgr-new', onclick: () => editPlayerGroup(null, root) }, icon('plus'), T('New player group', 'Nieuwe spelersgroep'))].filter(Boolean)); // append would write null as text
    };
    if (S.party) fill();
    else S.loadParty().then((ok) => { if (ok && S.party && sec.isConnected) fill(); });
    return sec;
  }
  /** Make (g null) or change a player group: its name, icon and players (2 to 16), or delete it. */
  function editPlayerGroup(g, root) {
    const G = S.party.groups;
    let iconName = (g && S.PLAYER_GROUP_ICONS.some(([k]) => k === g.icon) && g.icon) || (g ? 'friends' : G.freeIcon());
    const grid = h('div', { class: 'gr-icons pgr-icons', role: 'radiogroup', 'aria-label': T('Icon', 'Icoon') },
      S.PLAYER_GROUP_ICONS.map(([k, en, nl]) => h('button', { type: 'button', class: 'gr-icon-opt' + (k === iconName ? ' on' : ''), role: 'radio', 'aria-checked': String(k === iconName), 'aria-label': T(en, nl), title: T(en, nl), 'data-icon': k, onclick: (ev) => {
        iconName = k;
        grid.querySelectorAll('.gr-icon-opt').forEach((b) => { const on = b === ev.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      } }, S.art(k))));
    const me = App.profile.active();
    const pick = S.party.playerPicker(2, 16, g ? G.members(g) : [{ id: me.id, name: me.name, avatar: me.avatar, color: me.color, profile: me.id }], { plain: true });
    const name = h('input', { class: 'input', maxlength: 30, value: g ? g.name : '', placeholder: T('Name, e.g. Family', 'Naam, bijv. Familie'), 'aria-label': T('Name of the group', 'Naam van de groep') });
    const back = () => S.screens.profile(root);
    App.modal((close) => [
      h('h2', null, g ? T('Player group', 'Spelersgroep') : T('New player group', 'Nieuwe spelersgroep')),
      h('div', { class: 'pgr-name' }, name),
      grid,
      pick.el,
      h('div', { class: 'actions' },
        g ? h('button', { class: 'btn danger-text', onclick: () => {
          if (!confirm(T(`Delete the group ${g.name}? The players themselves stay.`, `De groep ${g.name} verwijderen? De spelers zelf blijven.`))) return;
          G.remove(g.id);
          close();
          back();
        } }, T('Delete', 'Verwijder')) : h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleer')),
        h('button', { class: 'btn primary', onclick: () => {
          const n = name.value.trim();
          if (!n) { App.toast(T('Give the group a name', 'Geef de groep een naam')); return name.focus(); }
          if (pick.chosen.length < 2) return App.toast(T('Pick at least 2 players', 'Kies minstens 2 spelers'));
          if (g) G.update(g.id, { name: n, icon: iconName, players: pick.chosen });
          else G.save(n, pick.chosen, iconName);
          close();
          App.toast(T(`Group ${n} saved`, `Groep ${n} bewaard`));
          back();
        } }, T('Save', 'Bewaar'))),
    ]);
    if (!g) name.focus(); // now, while nothing else has the focus (the modal then leaves it there)
  }

  /** Open a group; its back button returns to the screen you opened it from (profile, Groups, Friends, Daily…). */
  let groupBack = null;
  function openGroup(id) {
    if (!/^#\/group\//.test(App.nav.hash())) groupBack = App.nav.hash() || '#/';
    S.go('#/group/' + id);
  }
  S.openGroup = openGroup;
  function groupRow(g) {
    return h('button', { class: 'gr-row', onclick: () => openGroup(g.id) },
      S.groupArt(g, 'gr-ic'),
      h('div', { class: 'gr-main' }, h('b', null, g.name), h('small', null, membersText(g.members))),
      icon('arrowR'));
  }
  const membersText = (n) => (n === 1 ? T('1 member', '1 lid') : T(n + ' members', n + ' leden'));

  function onlineGroups() {
    const box = h('div', { class: 'gr-box' });
    if (!App.online.configured()) {
      box.append(S.placeholder({ art: 'groups', text: T("Online groups haven't been set up on this installation.", 'Online groepen zijn op deze installatie niet ingesteld.') }));
      return box;
    }
    const list = h('div', { class: 'gr-list' });
    const actions = h('div', { class: 'gr-actions' },
      h('button', { class: 'btn primary', disabled: !App.link.up(), onclick: createGroup }, icon('plus'), T('New group', 'Nieuwe groep')),
      h('button', { class: 'btn', disabled: !App.link.up(), onclick: () => joinGroup() }, T('Join with a code', 'Meedoen met code')));
    const show = (rows) => {
      list.replaceChildren(...rows.map(groupRow));
      if (!rows.length) {
        list.append(S.placeholder({ cls: 'gr-empty', art: 'groups',
          title: T('Your own leaderboard with family or friends', 'Je eigen ranglijst met familie of vrienden'),
          text: T('Make a group and share the code. Everyone joins on their own phone or tablet, and you see who earned the most XP this week.', 'Maak een groep en deel de code. Iedereen doet mee op zijn eigen telefoon of tablet, en jullie zien wie deze week de meeste XP heeft verdiend.') }));
      }
    };
    show(App.online.groups.cached());
    if (!App.link.up()) box.append(S.placeholder({ art: 'wifi', text: T("You're offline. Groups update once you're back online.", 'Je bent offline. Groepen worden bijgewerkt zodra je weer online bent.') }));
    else if (App.profile.get('online', null)) App.online.groups.list().then((rows) => { if (list.isConnected) show(rows); }).catch(() => {});
    box.append(list, actions);
    return box;
  }

  const groupError = (e) => {
    const m = (e && e.message) || '';
    return /unknown group/.test(m) ? T('No group with this code. Check the code and try again.', 'Geen groep met deze code. Controleer de code en probeer het opnieuw.')
      : /group full/.test(m) ? T('This group is full (50 players).', 'Deze groep is vol (50 spelers).')
        : /too many groups/.test(m) ? T("You're already in 20 groups. Leave one first.", 'Je zit al in 20 groepen. Verlaat er eerst een.')
          : /offline/.test(m) || !App.link.up() ? T("You're offline.", 'Je bent offline.')
            : T('That did not work. Try again in a moment.', 'Dat lukte niet. Probeer het zo nog eens.');
  };

  function createGroup() {
    let iconName = S.GROUP_ICONS[0][0];
    const name = h('input', { class: 'input', id: 'gr-name', maxlength: 30, placeholder: T('e.g. The Jansens', 'bijv. Familie Jansen'), autocomplete: 'off', enterkeyhint: 'done' });
    const err = h('p', { class: 'gr-err', role: 'alert' });
    const grid = h('div', { class: 'gr-icons', role: 'radiogroup', 'aria-label': T('Icon', 'Icoon') },
      S.GROUP_ICONS.map(([k, en, nl], i) => h('button', { type: 'button', class: 'gr-icon-opt' + (i ? '' : ' on'), role: 'radio', 'aria-checked': String(!i), 'aria-label': T(en, nl), title: T(en, nl), onclick: (ev) => {
        iconName = k;
        grid.querySelectorAll('.gr-icon-opt').forEach((b) => { const on = b === ev.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      } }, S.art(k))));
    App.modal((close) => {
      const save = (ev) => {
        ev.preventDefault();
        const n = name.value.trim();
        if (!n) { err.textContent = T('Give the group a name.', 'Geef de groep een naam.'); name.focus(); return; }
        const btn = ev.currentTarget.querySelector('[type=submit]');
        btn.disabled = true; err.textContent = '';
        (S.askName ? S.askName() : Promise.resolve(true)).then((ok) => (ok ? App.online.groups.create(n, iconName) : Promise.reject(new Error('cancelled'))))
          .then((g) => { // the group's page, with the code to scan on top of it (js/shell/grow.js)
            close();
            if (S.groupInvite) return S.groupInvite(g, { fresh: true, open: true });
            App.toast(T('Group created. Share the code so others can join.', 'Groep gemaakt. Deel de code zodat anderen mee kunnen doen.'));
            openGroup(g.id);
          })
          .catch((e) => { btn.disabled = false; if (e.message !== 'cancelled') err.textContent = groupError(e); });
      };
      return [
        h('h2', null, T('New group', 'Nieuwe groep')),
        h('p', { class: 'sub' }, T('For your family, class or friends. You get a code that others use to join on their own device.', 'Voor je gezin, klas of vrienden. Je krijgt een code waarmee anderen meedoen op hun eigen apparaat.')),
        h('form', { class: 'pf-form', novalidate: true, onsubmit: save },
          h('label', { class: 'login-label', for: 'gr-name' }, T('Name', 'Naam')), name, grid, err,
          h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary' }, T('Create group', 'Groep maken')))),
      ];
    });
    setTimeout(() => name.focus(), 80);
  }

  function joinGroup(prefill) {
    const code = h('input', { class: 'input code-in', id: 'gr-code', maxlength: 6, value: prefill || '', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'K7QX2M', enterkeyhint: 'go' });
    const err = h('p', { class: 'gr-err', role: 'alert' });
    App.modal((close) => {
      const go = (ev) => {
        ev.preventDefault();
        const c = code.value.trim().toUpperCase();
        if (c.length !== 6) { err.textContent = T('A group code has 6 characters.', 'Een groepscode heeft 6 tekens.'); code.focus(); return; }
        const btn = ev.currentTarget.querySelector('[type=submit]');
        btn.disabled = true; err.textContent = '';
        (S.askName ? S.askName() : Promise.resolve(true)).then((ok) => (ok ? App.online.groups.join(c) : Promise.reject(new Error('cancelled'))))
          .then((g) => { close(); App.toast(T('You joined ', 'Je doet mee met ') + g.name); openGroup(g.id); })
          .catch((e) => { btn.disabled = false; if (e.message !== 'cancelled') err.textContent = groupError(e); });
      };
      return [
        h('h2', null, T('Join a group', 'Meedoen met een groep')),
        h('p', { class: 'sub' }, T('Ask someone in the group for its code.', 'Vraag iemand uit de groep om de code.')),
        h('form', { class: 'pf-form', novalidate: true, onsubmit: go },
          h('label', { class: 'login-label', for: 'gr-code' }, T('Group code', 'Groepscode')), code, err,
          h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary' }, T('Join', 'Meedoen')))),
      ];
    });
    setTimeout(() => code.focus(), 80);
  }

  /* #/groups: all your groups (from Together, Friends and the profile) */
  S.screens.groups = function (root) {
    S.page(root, T('Groups', 'Groepen'), T('Your own leaderboards', 'Jullie eigen ranglijsten'), [
      h('div', { class: 'party-hero' }, S.art('groups', 'ph-art'),
        h('div', null, h('b', null, T('Play together, each on your own device', 'Samen spelen, ieder op je eigen toestel')),
          h('small', null, T('A group for your family, class or friends: see who earns the most XP this week, compare the daily challenges and challenge each other.', 'Een groep voor je gezin, klas of vrienden: zie wie deze week de meeste XP verdient, vergelijk de dagelijkse uitdagingen en daag elkaar uit.')))),
      onlineGroups(),
      h('p', { class: 'pg-note gr-note' }, T('Several players on one device? Add them under ', 'Meerdere spelers op één toestel? Voeg ze toe onder '),
        h('a', { href: '#/profile/groups' }, T('Me → Groups', 'Ik → Groepen')), '.'),
    ], { back: () => S.go('#/together') });
  };

  /** Someone in a group: challenge them at your pace or add them as a friend. */
  function memberSheet(x) {
    App.modal((close) => [
      h('div', { class: 'gr-sheet-av' }, App.profile.avatar(x.avatar, 64)),
      h('h2', null, x.name),
      h('p', { class: 'sub' }, T('Level ', 'Niveau ') + x.level + ' · ' + App.fmtNum(x.xp) + ' XP · ' + seen(x.last_seen)),
      h('div', { class: 'actions stack' },
        App.online.async ? h('button', { class: 'btn primary', onclick: () => { close(); S.turnsOpponent = { code: x.friend_code, name: x.name, avatar: x.avatar }; S.go('#/turns/new'); } }, icon('clock'), T('Challenge at your pace', 'Daag uit, op je gemak')) : null,
        h('button', { class: 'btn', onclick: (e) => {
          e.currentTarget.disabled = true;
          App.online.addFriend(x.friend_code).then(() => { close(); App.toast(x.name + T(' is now your friend', ' is nu je vriend')); })
            .catch((err) => { e.currentTarget.disabled = false; App.toast(/own/.test(err.message) ? T("That's you", 'Dat ben jij') : groupError(err)); });
        } }, icon('users'), T('Add as friend', 'Voeg toe als vriend'))),
    ]);
  }

  /* #/group/<id>: one group's leaderboards · #/group/join/<code>: invite link */
  let grBoard = 'week';
  S.screens.group = function (root, param) {
    const back = () => {
      const to = groupBack || '#/groups';
      if (to === '#/profile') pfTab = 'groups';
      groupBack = null;
      S.go(to);
    };
    const m = /^join\/([A-Za-z0-9]{6})$/.exec(param || '');
    if (m) {
      const code = m[1].toUpperCase();
      if (!App.online.enabled()) {
        return S.page(root, T('Group', 'Groep'), null, [S.placeholder({ big: true, art: App.online.configured() ? 'wifi' : 'groups',
          text: App.online.configured() ? T("You're offline. Open this link again once you're online to join the group.", 'Je bent offline. Open deze link opnieuw zodra je online bent om mee te doen met de groep.') : T("Online groups haven't been set up on this installation.", 'Online groepen zijn op deze installatie niet ingesteld.') })], { back });
      }
      S.page(root, T('Group', 'Groep'), null, [h('div', { class: 'empty' }, h('p', null, T('Joining the group…', 'Meedoen met de groep…')))], { back });
      // first visit from an invite: pick the name the group will see (js/shell/grow.js loads on demand here)
      App.loadScript('js/shell/grow.js').then(() => (S.askName ? S.askName() : true)).then((ok) => (ok ? App.online.groups.join(code) : Promise.reject(new Error('cancelled'))))
        .then((g) => { App.toast(T('You joined ', 'Je doet mee met ') + g.name); App.nav.replace('#/group/' + g.id); S.screens.group(root, g.id); })
        .catch((e) => S.page(root, T('Group', 'Groep'), null, [S.placeholder({ big: true, alert: e.message !== 'cancelled', art: 'groups', text: e.message === 'cancelled' ? T('Join whenever you like with the code.', 'Doe mee wanneer je wilt met de code.') : groupError(e),
          actions: h('button', { class: 'btn', onclick: () => joinGroup(code) }, T('Enter the code', 'Code invoeren')) })], { back }));
      return;
    }
    const id = param;
    const known = App.online.groups.cached().find((g) => g.id === id) || { name: T('Group', 'Groep'), icon: 'groups' };
    const board = h('div', { class: 'lb gr-board' }, h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
    const offlineBoard = () => S.placeholder({ art: 'wifi', text: T("You're offline. The leaderboard appears once you're back online.", 'Je bent offline. De ranglijst verschijnt zodra je weer online bent.') });
    const invite = h('div', { class: 'gr-invite' });
    const foot = h('div', { class: 'gr-foot' });
    let data = null;
    const daily = PR.dailyGames();
    const KINDS = {
      week: { score: (x) => x.week_xp, label: (x) => '+' + App.fmtNum(x.week_xp) + ' XP' },
      all: { score: (x) => x.xp, label: (x) => App.fmtNum(x.xp) + ' XP' },
      today: { score: (x) => daily.filter((g) => x.today && x.today[g.id] && x.today[g.id].win).length, label: (x) => daily.filter((g) => x.today && x.today[g.id] && x.today[g.id].win).length + ' / ' + daily.length },
    };
    const notes = {
      week: T('XP earned since Monday. Everyone starts the week at 0.', 'XP verdiend sinds maandag. Iedereen begint de week op 0.'),
      all: T('All XP ever earned.', 'Alle XP ooit verdiend.'),
      today: T("Today's daily challenges won. Only signed-in players' results are shared.", 'Dagelijkse uitdagingen van vandaag gewonnen. Alleen resultaten van ingelogde spelers worden gedeeld.'),
    };
    const drawBoard = () => {
      if (!data) return;
      const k = KINDS[grBoard];
      const rows = data.members.slice().sort((a, b) => k.score(b) - k.score(a) || b.xp - a.xp);
      let rank = 0, prev = null;
      board.replaceChildren(...rows.map((x, i) => {
        const s = k.score(x);
        if (s !== prev) rank = i + 1;
        prev = s;
        return h(x.me ? 'div' : 'button', { class: 'lb-row gr-member' + (x.me ? ' me' : ''), onclick: x.me ? null : () => memberSheet(x) },
          h('span', { class: 'lb-rank' }, S.rank(rank, s > 0)),
          h('span', { class: 'lb-av' }, App.profile.avatar(x.avatar, 28)),
          h('div', { class: 'gr-m-main' },
            h('b', null, x.name + (x.me ? T(' (you)', ' (jij)') : '')),
            grBoard === 'today'
              ? h('div', { class: 'fr-daily' }, daily.map((g) => { const r = x.today && x.today[g.id]; return h('span', { class: 'fd ' + (r ? (r.win ? 'win' : 'lose') : ''), title: g.name }); }))
              : h('small', null, T('Level ', 'Niveau ') + x.level + ' · ' + seen(x.last_seen))),
          h('span', { class: 'lb-sc' }, k.label(x)));
      }), h('p', { class: 'lb-note' }, h('span', null, notes[grBoard])));
    };
    const seg = S.tabs([['week', T('This week', 'Deze week')], ['all', T('All time', 'Totaal')], ['today', T('Today', 'Vandaag')]], grBoard, (v) => { grBoard = v; drawBoard(); }, T('Period', 'Periode'));
    const render = () => S.page(root, S.groupLabel(known, 'gr-title'), data ? membersText(data.members.length) : null, [invite, seg, board, foot], { back });
    const load = () => App.online.groups.board(id).then((g) => {
      data = g;
      Object.assign(known, g);
      render();
      invite.replaceChildren(
        h('div', null, h('small', null, T('Invite code', 'Uitnodigingscode')), h('b', { class: 'fc' }, g.code)),
        h('div', { class: 'gr-inv-btns' },
          h('button', { class: 'btn sm', onclick: () => (S.groupInvite ? S.groupInvite(g) : App.share({ text: T(`Join our group "${g.name}" on Playdeck! Code: `, `Doe mee met onze groep "${g.name}" in Playdeck! Code: `) + g.code, url: App.online.groups.link(g.code) })) }, icon('share'), T('Invite', 'Uitnodigen'))));
      foot.replaceChildren(...[S.groupPushRow && S.groupPushRow(g.id)].filter(Boolean), h('button', { class: 'btn danger-text', onclick: () => { // notifications: js/shell/grow.js
        const last = g.members.length <= 1;
        if (!confirm(last ? T(`Leave "${g.name}"? You're the last member, so the group will be removed.`, `"${g.name}" verlaten? Je bent het laatste lid, dus de groep wordt verwijderd.`) : T(`Leave "${g.name}"?`, `"${g.name}" verlaten?`))) return;
        App.online.groups.leave(g.id).then(() => { App.toast(T('You left the group', 'Je hebt de groep verlaten')); back(); }).catch((e) => App.toast(groupError(e)));
      } }, icon('logout'), T('Leave group', 'Groep verlaten')));
      drawBoard();
    }).catch((e) => {
      if (/not a member/.test((e && e.message) || '')) { App.online.groups.list().catch(() => {}); board.replaceChildren(S.placeholder({ art: 'groups', text: T("You're not in this group (any more).", 'Je zit niet (meer) in deze groep.') })); return; }
      board.replaceChildren(App.link.up() ? S.placeholder({ art: 'x', alert: true, text: groupError(e) }) : offlineBoard());
    });
    render();
    if (App.online.enabled()) load();
    else board.replaceChildren(offlineBoard());
  };
  const stat = (l, v) => h('div', { class: 'stat' }, h('span', null, l), h('b', null, v));
  const achGrid = (list, got) => h('div', { class: 'ach-grid' }, list.map((a) => h('div', { class: 'ach' + (got[a.id] ? ' got' : '') },
    S.medal(a.icon || 'medal', !!got[a.id]), h('div', null, h('b', null, a.name), h('small', null, a.desc)))));
  const pct = (n, of) => (of ? (n / of) * 100 : 0) + '%';
  const count = (list, got) => list.filter((a) => got[a.id]).length;
  /** Unlocked first (most recent on top), then the rest in their own order. */
  const sorted = (list, got) => list.filter((a) => got[a.id]).sort((a, b) => got[b.id] - got[a.id]).concat(list.filter((a) => !got[a.id]));
  const shortName = (g, list) => list.map((a) => { const n = a.name.replace(g.name + ': ', ''); return Object.assign({}, a, { name: n.charAt(0).toUpperCase() + n.slice(1) }); });

  /** Compact block on the profile: overall progress, the latest medals and links to the full overview. */
  function achSummary(all, got) {
    const gen = all.filter((a) => !a.game), per = all.filter((a) => a.game);
    const n = count(all, got);
    const recent = all.filter((a) => got[a.id]).sort((a, b) => got[b.id] - got[a.id]).slice(0, 6);
    const link = (label, sub, hash) => h('button', { class: 'ach-link', onclick: () => S.go(hash) }, h('b', null, label), h('small', null, sub), icon('arrowR'));
    return h('div', { class: 'ach-sum' },
      h('button', { class: 'ach-sum-head', onclick: () => S.go('#/achievements') },
        h('div', { class: 'ach-sum-n' }, h('b', null, n), h('span', null, ' / ' + all.length)),
        h('div', { class: 'progress' }, h('i', { style: { width: pct(n, all.length) } })),
        recent.length
          ? h('div', { class: 'ach-recent', 'aria-label': T('Latest achievements', 'Laatste prestaties') }, recent.map((a) => h('span', { title: a.name }, S.medal(a.icon || 'medal', true))))
          : h('small', { class: 'pg-note' }, T('Play a game to earn your first medal.', 'Speel een potje om je eerste medaille te verdienen.'))),
      h('div', { class: 'ach-links' },
        link(T('General', 'Algemeen'), count(gen, got) + ' / ' + gen.length, '#/achievements'),
        link(T('Per game', 'Per spel'), count(per, got) + ' / ' + per.length, '#/achievements/games')));
  }

  /* ---------- achievements ----------
     #/achievements (general) · #/achievements/games (per game) · #/achievements/<game id> (one game) */
  let achFilter = 'all';
  S.screens.achievements = function (root, param) {
    const got = PR.unlocked(), all = PR.allAchievements();
    const game = param && App.byId[param];
    const filterSeg = (render) => S.tabs([['all', T('All', 'Alles')], ['got', T('Earned', 'Behaald')], ['open', T('To earn', 'Nog te halen')]], achFilter, (v) => { achFilter = v; render(); }, T('Show', 'Toon'));
    const filtered = (list) => (achFilter === 'got' ? list.filter((a) => got[a.id]) : achFilter === 'open' ? list.filter((a) => !got[a.id]) : list);
    const listBox = (list) => {
      const box = h('div');
      const render = () => {
        const shown = filtered(sorted(list, got));
        box.replaceChildren(shown.length ? achGrid(shown, got) : (achFilter === 'got' ? S.placeholder({ art: 'trophy', text: T('Nothing earned here yet.', 'Hier nog niets behaald.') }) : S.placeholder({ art: 'check', color: '#4E9F5E', text: T('Everything earned. Well done!', 'Alles behaald. Goed gedaan!') })));
      };
      render();
      return [filterSeg(render), box];
    };
    const head = (n, of, label) => h('div', { class: 'ach-head' },
      h('div', { class: 'ach-sum-n' }, h('b', null, n), h('span', null, ' / ' + of), label ? h('small', null, label) : null),
      h('div', { class: 'progress' }, h('i', { style: { width: pct(n, of) } })));

    if (game) {
      const list = shortName(game, all.filter((a) => a.game === game.id));
      return S.page(root, game.name, T('Achievements', 'Prestaties'), [
        head(count(list, got), list.length),
        ...listBox(list),
        h('button', { class: 'btn primary block', onclick: () => S.go('#/' + game.id) }, T('Play ', 'Speel ') + game.name),
      ], { back: () => S.go('#/achievements/games') });
    }

    const tab = param === 'games' ? 'games' : 'general';
    const n = count(all, got);
    let body;
    if (tab === 'general') {
      const gen = all.filter((a) => !a.game);
      body = [h('p', { class: 'pg-note' }, T(`${count(gen, got)} of ${gen.length} general achievements earned.`, count(gen, got) + ' van ' + gen.length + ' algemene prestaties behaald.')), ...listBox(gen)];
    } else {
      const byGame = new Map();
      for (const a of all) {
        if (!a.game) continue;
        let arr = byGame.get(a.game);
        if (!arr) { arr = []; byGame.set(a.game, arr); }
        arr.push(a);
      }
      const rows = App.games.map((g) => {
        const list = byGame.get(g.id) || [];
        return { g, list, n: count(list, got) };
      }).filter((r) => r.list.length);
      const byProgress = (a, b) => b.n / b.list.length - a.n / a.list.length || a.g.name.localeCompare(b.g.name, App.locale);
      const started = rows.filter((r) => r.n).sort(byProgress), rest = rows.filter((r) => !r.n).sort(byProgress);
      const row = (r) => h('button', { class: 'ach-row' + (r.n === r.list.length ? ' done' : ''), 'data-name': r.g.name.toLowerCase(), onclick: () => S.go('#/achievements/' + r.g.id) },
        S.gameIcon(r.g),
        h('div', { class: 'ach-row-main' }, h('b', null, r.g.name), h('div', { class: 'progress' }, h('i', { style: { width: pct(r.n, r.list.length) } }))),
        h('small', null, r.n + ' / ' + r.list.length), icon('arrowR'));
      const groups = [
        started.length ? h('div', { class: 'ach-group' }, h('h3', { class: 'ach-gh' }, T('In progress', 'Bezig')), h('div', { class: 'ach-rows' }, started.map(row))) : null,
        rest.length ? h('div', { class: 'ach-group' }, h('h3', { class: 'ach-gh' }, started.length ? T('Not started yet', 'Nog niet begonnen') : T('All games', 'Alle spellen')), h('div', { class: 'ach-rows' }, rest.map(row))) : null,
      ];
      const search = h('input', { class: 'input', type: 'search', placeholder: T('Search a game', 'Zoek een spel'), 'aria-label': T('Search a game', 'Zoek een spel'), oninput: () => {
        const q = search.value.trim().toLowerCase();
        groups.forEach((gr) => {
          if (!gr) return;
          let any = false;
          gr.querySelectorAll('.ach-row').forEach((el) => { const hit = !q || el.dataset.name.includes(q); el.hidden = !hit; any = any || hit; });
          gr.hidden = !any;
        });
      } });
      body = [search, ...groups];
    }
    S.page(root, T('Achievements', 'Prestaties'), n + ' / ' + all.length, [
      head(n, all.length, T('earned', 'behaald')),
      S.tabs([['general', T('General', 'Algemeen')], ['games', T('Per game', 'Per spel')]], tab, (v) => S.go(v === 'games' ? '#/achievements/games' : '#/achievements'), T('Achievements', 'Prestaties')),
      ...body,
    ], { back: () => S.go('#/profile') });
  };

  /** All players on this device, ranked by XP. Tap a player to switch to them. */
  S.familyBoard = function (root) {
    const rows = PR.familyBoard();
    return h('div', { class: 'fam' },
      rows.map((r, i) => h('button', { class: 'fam-row' + (r.me ? ' me' : ''), onclick: () => { if (r.me) return; App.profile.setActive(r.profile.id); App.toast(T('Switched to ', 'Gewisseld naar ') + r.profile.name); S.screens.profile(root); } },
        h('span', { class: 'fam-rank' }, S.rank(i + 1)),
        App.profile.avatar(r.profile, 34),
        h('div', { class: 'fam-main' }, h('b', null, r.profile.name), h('small', null, T('Level ', 'Niveau ') + r.level + ' · ' + r.wins + T(' won', ' gewonnen') , r.streak ? [' · ', h('span', { class: 'fam-streak' }, S.art('flame'), r.streak)] : null)),
        h('span', { class: 'fam-xp' }, App.fmtNum(r.xp) + ' XP'))),
      h('p', { class: 'pg-note' }, T('Everyone who plays on this device. Tap a player to switch.', 'Iedereen die op dit toestel speelt. Tik op een speler om te wisselen.')));
  };

  /** Create or edit a profile (name, avatar, colour). */
  function editProfile(p, done) {
    const isNew = !p;
    let avatar = p ? p.avatar : App.pick(App.profile.AVATARS), color = p ? p.color : App.pick(App.profile.COLORS);
    const name = h('input', { class: 'input', id: 'pf-name', value: p ? p.name : '', placeholder: T('Name', 'Naam'), maxlength: 20, autocomplete: 'nickname', enterkeyhint: 'done' });
    const preview = h('div', { class: 'pf-preview' });
    // the animals you unlock with levels (js/core/progress.js), locked until that player reaches them
    const xp = p ? ((App.profile.getFor(p.id, 'stats', {}) || {}).xp || 0) : 0;
    const avGrid = h('div', { class: 'av-grid', role: 'radiogroup', 'aria-label': T('Avatar', 'Avatar') }, App.profile.AVATARS.concat(PR.LEVEL_AVATARS).map((a) => {
      const at = PR.rewardLevel('avatar', a), open = !at || PR.rewardOpen('avatar', a, xp);
      return h('button', { type: 'button', class: 'av-opt' + (open ? '' : ' locked'), role: 'radio', 'data-av': a, 'aria-disabled': open ? null : 'true', title: open ? null : T('Level ', 'Niveau ') + at,
        onclick: () => { if (!open) return App.toast(T(`Reach level ${at} to unlock this animal.`, `Bereik niveau ${at} om dit dier vrij te spelen.`)); avatar = a; upd(); } },
        App.profile.avatar(a, 34), open ? null : h('span', { class: 'av-lock' }, icon('lock'), at));
    }));
    const upd = () => {
      preview.replaceChildren(App.profile.avatar({ avatar, color }, 64));
      avGrid.querySelectorAll('.av-opt').forEach((b) => { b.classList.toggle('on', b.dataset.av === avatar); b.setAttribute('aria-checked', String(b.dataset.av === avatar)); });
    };
    const colGrid = h('div', { class: 'col-grid' }, App.profile.COLORS.map((c) => h('button', { type: 'button', class: 'col-opt', style: { background: c }, onclick: () => { color = c; upd(); }, 'aria-label': T('colour', 'kleur') })));
    const synced = App.cloud && App.cloud.available() && App.cloud.signedIn();
    upd();
    App.modal((close) => {
      const save = (e) => {
        e.preventDefault();
        const n = name.value.trim().slice(0, 20) || T('Player', 'Speler');
        if (isNew) { const np = App.profile.add(n, avatar, color); App.profile.setActive(np.id); } else App.profile.update(p.id, { name: n, avatar, color });
        App.online.enabled() && App.online.syncProfile().catch(() => {});
        if (synced) App.cloud.sync().catch(() => {}); // straight to your other devices, not after the usual pause
        close(); done();
      };
      return [
        h('h2', null, isNew ? T('New player', 'Nieuwe speler') : T('Edit profile', 'Profiel bewerken')),
        synced ? h('p', { class: 'sub' }, T('Changes sync to all your devices.', 'Wijzigingen gaan mee naar al je apparaten.')) : null,
        h('form', { class: 'pf-form', novalidate: true, onsubmit: save },
          preview,
          h('label', { class: 'login-label', for: 'pf-name' }, T('Name', 'Naam')), name,
          avGrid, colGrid,
          h('div', { class: 'actions' },
            !isNew && App.profile.list().length > 1 ? h('button', { type: 'button', class: 'btn', style: { color: 'var(--bad)' }, onclick: () => { if (confirm(T(`Delete player ${p.name} and all their progress?`, 'Speler ' + p.name + ' en alle voortgang verwijderen?'))) { App.profile.remove(p.id); close(); done(); } } }, T('Delete', 'Verwijder')) : null,
            h('button', { type: 'submit', class: 'btn primary' }, T('Save', 'Opslaan')))),
      ];
    });
    setTimeout(() => name.focus(), 80);
  }
  S.editProfile = editProfile;

  /* ---------- friends & leaderboards (online) ---------- */
  S.screens.friends = function (root) {
    if (!App.online.enabled()) {
      return S.page(root, T('Friends', 'Vrienden'), 'Online', [S.placeholder({ big: true, art: App.link.up() ? 'online' : 'wifi',
        title: App.link.up() ? T("Online play hasn't been set up on this installation yet.", 'Online spelen is nog niet ingesteld op deze installatie.') : T("You're offline. Friends and leaderboards appear once you're back online.", 'Je bent offline. Vrienden en ranglijsten zijn zichtbaar zodra je weer internet hebt.'),
        text: T('Daily challenges, duels via link, game night and Nearby still work.', 'Dagelijkse uitdagingen, duels via link, spelavond en Dichtbij werken wel gewoon.') })]);
    }
    const list = h('div', { class: 'friends' }, h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
    const top = h('div', { class: 'lb' });
    const codeEl = h('b', { class: 'fc' }, '······');
    const input = h('input', { class: 'input', placeholder: T('Friend code, e.g. K7QX2M', 'Vriendcode, bijv. K7QX2M'), maxlength: 6, style: { textTransform: 'uppercase' } });
    const daily = PR.dailyGames();
    function loadFriends() {
      App.online.friends().then((rows) => {
        const me = App.online.friendCode();
        rows.sort((a, b) => b.xp - a.xp);
        list.replaceChildren(...rows.map((f) => h('div', { class: 'friend' + (f.friend_code === me ? ' me' : '') },
          h('span', { class: 'lb-av' }, App.profile.avatar(f.avatar, 28)),
          h('div', { class: 'fr-main' }, h('b', null, f.name + (f.friend_code === me ? T(' (you)', ' (jij)') : '')), h('small', null, T('Level ', 'Niveau ') + f.level + ' · ' + seen(f.last_seen))),
          h('div', { class: 'fr-daily' }, daily.map((g) => { const r = f.today && f.today[g.id]; return h('span', { class: 'fd ' + (r ? (r.win ? 'win' : 'lose') : ''), title: g.name + (r && r.win ? ': ' + PR.formatScore(g, r.score) : '') }); })))));
        if (rows.length <= 1) list.append(S.placeholder({ art: 'friends', title: T('No friends yet', 'Nog geen vrienden'), text: T('Share your friend code or add someone with theirs.', 'Deel je vriendcode of voeg iemand toe met diens code.') }));
      }).catch((e) => list.replaceChildren(S.placeholder({ art: 'x', alert: true, text: T('Could not load friends: ', 'Kon vrienden niet laden: ') + e.message })));
    }
    App.online.account().then((a) => { codeEl.textContent = a.friend_code; App.online.syncProfile().catch(() => {}); loadFriends(); }).catch((e) => list.replaceChildren(S.placeholder({ art: 'wifi', text: T('No connection to the server.', 'Geen verbinding met de server.') })));
    App.online.topPlayers().then((rows) => {
      rows = (rows || []).slice(0, 20);
      const lv = PR.levelInfo(PR.stats().xp);
      const mine = App.online.canRank() || !lv.xp ? null : { above: (x) => x.xp >= lv.xp, score: T('Lvl ', 'Niv. ') + lv.level };
      top.replaceChildren(...lbRows(rows, (x) => T('Lvl ', 'Niv. ') + x.level, mine, 20), ...rankNote());
    }).catch(() => {});
    S.page(root, T('Friends', 'Vrienden'), 'Online', [
      h('div', { class: 'fc-card' }, h('div', null, h('small', null, T('Your friend code', 'Jouw vriendcode')), codeEl),
        h('button', { class: 'btn sm', onclick: () => App.share({ text: T('Play with me on Playdeck! My friend code: ', 'Speel mee in Playdeck! Mijn vriendcode: ') + codeEl.textContent, url: location.origin + location.pathname + '#/friends/' + codeEl.textContent }) }, icon('share'), T('Share', 'Deel'))),
      h('div', { class: 'g-row', style: { maxWidth: 'none' } }, input, h('button', { class: 'btn primary', onclick: () => {
        App.online.addFriend(input.value).then((f) => { App.toast(f.name + T(' has been added', ' is toegevoegd')); input.value = ''; loadFriends(); }).catch((e) => App.toast(/unknown/.test(e.message) ? T('Unknown code', 'Onbekende code') : /own/.test(e.message) ? T("That's your own code", 'Dat is je eigen code') : T('Adding failed', 'Toevoegen mislukt')));
      } }, T('Add', 'Voeg toe'))),
      section(T('Friends today', 'Vrienden vandaag'), list),
      section(T('Your groups', 'Jouw groepen'), friendsGroups()),
      section(T('World leaderboard', 'Wereldranglijst'), top),
    ]);
  };
  /** On the Friends screen: your groups, or an invitation to make one. */
  function friendsGroups() {
    const box = h('div', { class: 'gr-list' });
    const show = (rows) => box.replaceChildren(...(rows.length
      ? [...rows.map(groupRow), h('button', { class: 'btn sm gr-more', onclick: () => S.go('#/groups') }, T('Manage groups', 'Groepen beheren'))]
      : [h('button', { class: 'gr-row', onclick: () => S.go('#/groups') }, S.art('groups', 'gr-art'),
          h('div', { class: 'gr-main' }, h('b', null, T('Make a group', 'Maak een groep')), h('small', null, T('Family, class or friends, with your own leaderboard', 'Familie, klas of vrienden, met jullie eigen ranglijst'))), icon('arrowR'))]));
    show(App.online.groups.cached());
    App.online.groups.list().then((rows) => { if (box.isConnected) show(rows); }).catch(() => {});
    return box;
  }
  // #/friends/<code>: add via a shared link
  S.screens.friendlink = function (root, code) {
    S.screens.friends(root);
    if (App.online.enabled() && code) App.online.addFriend(code).then((f) => App.toast(f.name + T(' is now your friend', ' is nu je vriend'))).catch(() => {});
  };
  function seen(t) {
    const m = (Date.now() - Date.parse(t)) / 60000;
    const ago = (n, one, many, nl) => n + T(n === 1 ? one : many, nl);
    return m < 5 ? T('online now', 'nu online') : m < 60 ? ago(Math.round(m), ' min ago', ' min ago', ' min geleden') : m < 1440 ? ago(Math.round(m / 60), ' hour ago', ' hours ago', ' uur geleden') : ago(Math.round(m / 1440), ' day ago', ' days ago', ' dagen geleden');
  }
})(window.App);
