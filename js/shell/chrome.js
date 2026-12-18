/* Shared shell parts: brand mark, game icon and the top bar. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;

  S.brandMark = () => S.art('brand', 'brand-mark');
  S.brandMarkFlat = () => App.svg('<rect x="2" y="2" width="28" height="28" rx="8" fill="currentColor" stroke="none"/><rect x="8" y="8" width="7" height="7" rx="2" fill="var(--bg)" stroke="none"/><rect x="17" y="8" width="7" height="7" rx="3.5" fill="var(--bg)" stroke="none"/><rect x="8" y="17" width="7" height="7" rx="3.5" fill="var(--bg)" stroke="none"/><rect x="17" y="17" width="7" height="7" rx="2" fill="#2B59FF" stroke="none"/>', 'brand-mark', '0 0 32 32');

  /** Game icon: the illustrated tile if there is one, otherwise the line icon. */
  S.gameIcon = (g, cls) => {
    const art = g.art || (App.GAME_ART || {})[g.id];
    if (art) return h('div', { class: 'gi art ' + (cls || '') }, App.svg(art, null, '0 0 48 48'));
    return h('div', { class: 'gi ' + (cls || ''), style: { '--c': App.CATS[g.cat].color } }, App.svg(g.icon));
  };

  /** Category label with its colour swatch, as used on the game cards. */
  S.catTag = (cat) => h('span', { class: 'cat-tag', style: { '--c': App.CATS[cat].color } }, h('i', { class: 'sw' }), App.catLabel(cat));

  /** Game card in the look of the home grid, for screens where you pick a game.
      The name is the button; its ::after stretches over the whole card (css/app.css .card-link). */
  S.gameCard = (g, sub, onPick, i) => h('div', { class: 'card gk', style: { animationDelay: Math.min((i || 0) * 18, 300) + 'ms' } },
    h('div', { class: 'gk-main' },
      h('div', { class: 'gk-top' }, S.gameIcon(g), g.badge ? h('span', { class: 'badge' }, g.badge) : null),
      h('h3', null, h('button', { class: 'card-link', onclick: onPick }, g.name)),
      h('p', null, sub)),
    h('div', { class: 'gk-foot' }, S.catTag(g.cat)));

  /* ---------- cloud status ----------
     A chip in every top bar that always says whether you are connected to the cloud service: connected (with your
     account), not connected (signed out: progress stays on this device), offline, syncing, changes waiting to be
     sent, or a sync that failed. Waiting progress and moves leave by themselves as soon as there is a connection.
     Without a cloud configuration (App.cloud.available() false) it only appears while offline or while moves wait. */
  const when = (t) => new Date(t).toLocaleString(App.locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function syncInfo() {
    const C = App.cloud, cloudOn = !!(C && C.available()), signedIn = !!(C && C.signedIn());
    const cloud = signedIn ? C.status() : { pending: 0, busy: false };
    const moves = S.turnsOutbox ? S.turnsOutbox.count() : 0;
    const waiting = (cloud.pending || 0) + moves;
    const online = App.link.up();
    if (!online) return { cls: 'off', text: T('Offline', 'Offline'), label: T('Cloud: offline', 'Cloud: offline'), title: waiting ? T(`Not connected to the cloud: ${waiting} change(s) will be sent as soon as you're online`, 'Niet verbonden met de cloud: ' + waiting + ' wijziging(en) gaan zodra je online bent') : T('Offline: not connected to the cloud, everything keeps working', 'Offline: niet verbonden met de cloud, alles blijft werken'), n: waiting };
    if (cloud.busy && (waiting || !cloud.last)) return { cls: 'busy', text: T('Syncing…', 'Synchroniseren…'), label: T('Cloud: syncing', 'Cloud: synchroniseren'), title: T('Saving your progress to your account', 'Je voortgang wordt in je account bewaard'), n: 0 };
    if (waiting) return { cls: 'wait', text: T('Waiting', 'Wacht'), label: T('Cloud: changes waiting', 'Cloud: wijzigingen wachten'), title: T(`${waiting} change(s) still to send`, waiting + ' wijziging(en) nog te versturen'), n: waiting };
    if (!cloudOn) return null;
    if (!signedIn) return { cls: 'local', text: T('Not connected', 'Niet verbonden'), label: T('Cloud: not connected', 'Cloud: niet verbonden'), title: T('Not connected to the cloud: your progress stays on this device. Tap to log in.', 'Niet verbonden met de cloud: je voortgang blijft op dit toestel. Tik om in te loggen.'), n: 0, act: 'login' };
    if (cloud.error) return { cls: 'error', text: T('Sync failed', 'Sync mislukt'), label: T('Cloud: sync failed', 'Cloud: sync mislukt'), title: T('Could not sync with the cloud, we will try again shortly. Tap to try now.', 'Synchroniseren met de cloud lukte niet, we proberen het zo opnieuw. Tik om het nu te proberen.'), n: 0 };
    const u = C.user(), who = u && u.email ? ' · ' + u.email : '';
    return { cls: 'on', text: T('Connected', 'Verbonden'), label: T('Cloud: connected', 'Cloud: verbonden'), title: T('Connected to the cloud', 'Verbonden met de cloud') + who + ' · ' + (cloud.last ? T('last synced ', 'laatst gesynchroniseerd ') + when(cloud.last) : T('not synced yet', 'nog niet gesynchroniseerd')), n: 0, act: 'settings' };
  }
  function tap(s) {
    const C = App.cloud;
    if (s.act === 'login') return C.signIn();
    if (s.act === 'settings') return S.openSettings ? S.openSettings() : App.toast(s.title);
    if (s.cls === 'off') return App.toast(s.title);
    if (C && C.signedIn()) return C.sync().catch(() => App.toast(T('Syncing failed', 'Synchroniseren lukte niet')));
    if (S.turnsOutbox) S.turnsOutbox.flush();
  }
  /** A mark inside the cloud, so the state also reads without colour and without the label (narrow screens, in a game). */
  const GLYPH = {
    on: '<path d="M9.5 14l2 2 3.5-3.5"/>',
    local: '<path d="M3 3l18 18"/>',
    off: '<path d="M3 3l18 18"/>',
    error: '<path d="M12 10.5v3.5M12 16.5h.01"/>',
    wait: '<path d="M12 16.5v-5M9.5 13.5l2.5-2.5 2.5 2.5"/>',
    busy: '<path d="M12 16.5v-5M9.5 13.5l2.5-2.5 2.5 2.5"/>',
  };
  const chipKey = (s) => (s ? [s.cls, s.n, s.text, s.label, s.title].join('|') : '');
  /** compact: only the icon and its status dot, for the top bar inside a game. Connected has no dot: the check in the cloud says it already. */
  function syncChip(compact, s) {
    s = s === undefined ? syncInfo() : s;
    const cls = 'sync-chip' + (compact ? ' compact' : '');
    if (!s) return h('span', { class: cls, hidden: true, dataset: { key: '' } });
    return h('button', { class: cls + ' ' + s.cls, title: s.title, 'aria-label': s.label, 'data-state': s.cls, dataset: { key: chipKey(s) }, onclick: () => tap(s) },
      h('span', { class: 'sc-ic' }, App.svg(App.ICONS.cloud + (GLYPH[s.cls] || '')), s.cls === 'on' ? null : h('i', { class: 'sc-dot' })), compact ? null : h('span', { class: 'sc-text' }, s.text), s.n ? h('b', null, s.n) : null);
  }
  S.syncChip = (compact) => syncChip(compact);
  S.syncState = {
    info: syncInfo,
    /** Redraw the chips whose state changed; an unchanged chip stays the same element, so focus and a tap in progress survive the sync that runs every minute. */
    update() {
      const s = syncInfo(), key = chipKey(s);
      document.querySelectorAll('.tb-more').forEach((b) => paintMore(b, s));
      document.querySelectorAll('.sync-chip').forEach((el) => {
        if (el.dataset.key === key) return;
        const focused = el === document.activeElement, next = syncChip(el.classList.contains('compact'), s);
        el.replaceWith(next);
        if (focused && next.focus) next.focus();
      });
    },
  };
  let queued = false;
  const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; S.syncState.update(); }); };
  App.link.on(later);
  if (App.cloud) App.cloud.on(later);

  /** The top bar of a game, or without one (game null) the app's own; session 'home' adds the search button. */
  S.topbar = function (game, session) {
    if (!game) {
      return h('header', { class: 'topbar' }, h('div', { class: 'wrap' },
        h('a', { class: 'brand', href: '#/' }, S.brandMark(), 'Playdeck'),
        h('div', { class: 'spacer' }),
        S.syncChip(),
        // the search field sits below Today and the shelves: this jumps there with the keyboard open
        session === 'home' ? h('button', { class: 'icon-btn tb-search', title: T('Search', 'Zoeken'), 'aria-label': T('Search for a game', 'Zoek een spel'), onclick: S.focusSearch }, icon('search')) : null,
        S.pwa.canInstall() ? h('button', { class: 'btn sm install-btn', 'aria-label': T('Install', 'Installeer'), onclick: S.pwa.install }, icon('download'), h('span', { class: 'btn-label' }, T('Install', 'Installeer'))) : null,
        h('button', { class: 'icon-btn', title: T('Theme', 'Thema'), 'aria-label': T('Toggle theme', 'Thema wisselen'), onclick: () => { S.theme.toggle(); S.render(); } }, icon(S.theme.current() === 'dark' ? 'sun' : 'moon')),
        h('button', { class: 'icon-btn', title: T('Settings', 'Instellingen'), 'aria-label': T('Settings', 'Instellingen'), dataset: { prefetch: '#/settings' }, onclick: S.openSettings }, icon('settings'))));
    }
    // In two groups: playing (Undo, Hint, Referee, Restart), then the screen and the app (cloud, keep screen on, full
    // screen, help, settings). On a phone the second group and the Referee (.tb-extra, the cloud chip) step aside for
    // More (⋯), which opens them as a menu (S.openGameMenu); css/play.css has the breakpoint (.game-bar: other screens
    // reuse .game-top for their own bar).
    const extra = (el) => { if (el) el.classList.add('tb-extra'); return el; };
    return h('header', { class: 'topbar game-top game-bar' }, h('div', { class: 'wrap' },
      h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => S.go(backTarget()) }, icon('back')),
      h('div', { class: 'game-title' }, h('b', null, game.name), h('small', null, modeLabel(game, session))),
      h('div', { class: 'spacer' }),
      S.assistButtons ? S.assistButtons(game, session) : null, // Undo and Hint (js/shell/assist.js)
      // look back at what just happened, like a referee (S.openReferee in js/shell/view.js)
      S.refereeFor && S.refereeFor(game, session) ? extra(h('button', { class: 'icon-btn tb-referee', title: T('Referee', 'Scheidsrechter'), 'aria-label': T('Referee: look back at what just happened', 'Scheidsrechter: terugkijken wat er net gebeurde'), 'aria-haspopup': 'dialog', onclick: () => S.openReferee() }, icon('referee'))) : null,
      noRestart(session) ? null : h('button', { class: 'icon-btn tb-restart', title: restartLabel(game, session), 'aria-label': restartLabel(game, session), onclick: () => { App.sfx.soft(); S.remount(); } }, icon('restart')),
      h('i', { class: 'tb-sep tb-extra', 'aria-hidden': 'true' }),
      S.syncChip(true),
      S.wakeBtn ? extra(S.wakeBtn()) : null,
      S.fullscreenBtn ? extra(S.fullscreenBtn()) : null,
      extra(h('button', { class: 'icon-btn tb-help', title: T('How to play', 'Uitleg'), 'aria-label': T('How to play', 'Uitleg'), onclick: () => S.openHelp(game) }, icon('help'))),
      extra(h('button', { class: 'icon-btn', title: T('Settings', 'Instellingen'), 'aria-label': T('Game settings', 'Spelinstellingen'), 'aria-haspopup': 'dialog', onclick: () => S.openGameOptions(game, document.querySelector('.game-main .stage')) }, icon('settings'))),
      moreBtn(game, session)));
  };

  /* ---------- More (⋯): the top bar of a game on a phone ---------- */
  const ICON_MORE = '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>';
  /** The cloud states that ask for attention get a dot on More, so they still show while the chip is in the menu. */
  const NOTICE = { wait: true, off: true, error: true };
  function paintMore(b, s) {
    const notice = !!(s && NOTICE[s.cls]);
    b.querySelector('.tb-more-dot').hidden = !notice;
    b.setAttribute('aria-label', T('More', 'Meer') + (notice ? ' · ' + s.label : ''));
  }
  function moreBtn(game, session) {
    const b = h('button', { class: 'icon-btn tb-more', title: T('More', 'Meer'), 'aria-haspopup': 'dialog', onclick: () => S.openGameMenu(game, session) },
      App.svg(ICON_MORE), h('i', { class: 'tb-more-dot', hidden: true }));
    paintMore(b, syncInfo());
    return b;
  }
  /** The menu behind More: the buttons the top bar has no room for on a phone, in the same groups as on a wide screen. */
  S.openGameMenu = function (game, session) {
    const s = syncInfo();
    App.modal((close) => {
      const then = (fn) => () => { close(); fn(); };
      return [
        h('div', { class: 'gs-head' }, S.gameIcon(game), h('div', null, h('h2', null, game.name), h('small', null, modeLabel(game, session)))),
        S.gsGroup(T('Game', 'Spel'), [
          S.refereeFor && S.refereeFor(game, session) ? S.gsRow({ icon: 'referee', cls: 'gm-referee', label: T('Referee', 'Scheidsrechter'), sub: T('Look back at what just happened', 'Terugkijken wat er net gebeurde'), onclick: then(() => S.openReferee()) }) : null,
          S.gsRow({ icon: 'help', cls: 'gm-help', label: T('How to play', 'Uitleg'), onclick: then(() => S.openHelp(game)) }),
          S.gsRow({ icon: 'settings', cls: 'gm-settings', label: T('Game settings', 'Spelinstellingen'), onclick: then(() => S.openGameOptions(game, document.querySelector('.game-main .stage'))) }),
        ]),
        S.gameDisplay ? S.gameDisplay(close) : null, // Full screen and Keep screen on (js/shell/display-settings.js)
        s ? S.gsGroup('Cloud', [S.gsRow({ icon: App.svg(App.ICONS.cloud + (GLYPH[s.cls] || '')), cls: 'gm-cloud gm-' + s.cls, label: s.label, sub: s.title, onclick: then(() => tap(s)) })]) : null,
        h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: close }, T('Done', 'Klaar'))),
      ];
    }, { cls: 'game-menu' });
  };
  /** Under the game's name: in a game with levels, whether this round is a level or free play; otherwise the category. */
  function modeLabel(game, session) {
    if (session && session.mode === 'level') return 'Level ' + session.level;
    if (session && session.mode === 'solo' && App.levels.has(game) && !session.sandbox && !session.zen && !session.tutorial) return T('Free play', 'Vrij spel');
    return App.catLabel(game.cat);
  }
  /** What restart does: a level and the daily challenge replay the same round, free play deals a new one. */
  function restartLabel(game, session) {
    if (session && session.mode === 'level') return T(`Level ${session.level} again`, 'Level ' + session.level + ' opnieuw');
    if (session && session.mode === 'solo') return T('New round', 'Nieuw potje');
    return T('Restart', 'Opnieuw');
  }
  /** Where a daily game was opened from: Play (the Today path) or the challenge screen. Going from one daily game to
      the next keeps it; a link straight into a daily game has none, and goes back to the challenge screen. */
  let dailyFrom = '#/daily';
  window.addEventListener('hashchange', (e) => {
    if (!App.nav.hash().startsWith('#/daily/')) return;
    const old = new URL(e.oldURL).hash;
    if (old.startsWith('#/daily/')) return;
    dailyFrom = old === '' || old === '#' || old === '#/' ? '#/' : '#/daily';
  });
  /** Where 'back' goes: to the screen the game was opened from. */
  function backTarget() {
    const hs = App.nav.hash();
    if (hs.startsWith('#/daily/')) return dailyFrom;
    if (hs === '#/party' || hs === '#/tournament') return hs;
    if (hs.startsWith('#/replay/')) return '#/replay';
    const lv = /^#\/([a-z0-9-]+)\/level\//.exec(hs);
    if (lv) return '#/' + lv[1] + '/levels';
    if (hs.startsWith('#/turn')) return '#/turns';
    if (/^#\/[a-z0-9-]+\/sandbox$/.test(hs)) return hs.slice(0, -8);
    if (hs.startsWith('#/test/')) return '#/edit/' + hs.slice(7);
    if (hs.startsWith('#/play/')) return '#/c/' + hs.slice(7);
    const m = /^#\/(nearby|online|join)/.exec(hs);
    return m ? '#/' + (m[1] === 'join' ? 'online' : m[1]) : '#/';
  }
  // ranked (first daily attempt, a duel): restarting would give a second try at a counted result
  const noRestart = (s) => !!(s && (s.ranked || /^(nearby|online|race|party|async|replay)$/.test(s.mode)));
})(window.App);
