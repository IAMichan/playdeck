/* Navigation: the play modes (one list for the home screen and the 'Together' screen) and the tab bar.
   A new mode is one entry in S.modes; the home row and #/together pick it up without layout changes.
   The tab bar sits outside #app, so screens that redraw themselves never lose it; it shows only on the
   five tab screens (home, daily, together, make, profile) and hides inside games and sub-screens. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  S.screens = S.screens || {};

  /** The ways to play with others, plus the gallery. Labels are functions so they follow the language.
      group 'together' = play with other people; 'more' = other places to find games. */
  S.modes = [
    { id: 'party', art: 'trophy', color: 'var(--c-cards)', title: () => T('Game night', 'Spelavond'), sub: () => T('2 to 8 players, one device', '2 tot 8 spelers, één toestel'), hash: '#/party', group: 'together' },
    { id: 'tournament', art: 'flag', color: 'var(--c-board)', title: () => T('Tournament', 'Toernooi'), sub: () => T('3 to 16 players, knockout or league', '3 tot 16 spelers, knock-out of competitie'), hash: '#/tournament', group: 'together' },
    { id: 'nearby', art: 'nearby', color: 'var(--c-words)', title: () => T('Nearby', 'Dichtbij'), sub: () => T('Phones side by side, no internet', 'Telefoons naast elkaar, zonder internet'), hash: '#/nearby', group: 'together' },
    { id: 'online', art: 'online', color: 'var(--c-logic)', title: () => 'Online', sub: () => (App.online.enabled() ? T('Play remotely', 'Speel op afstand') : T('Not connected', 'Niet verbonden')), hash: '#/online', group: 'together' },
    { id: 'turns', art: 'clock', color: 'var(--c-board)', title: () => T('At your pace', 'Op je gemak'), sub: () => T('Take turns, whenever it suits you', 'Om de beurt, wanneer het uitkomt'), hash: '#/turns', group: 'together', count: () => (S.turns ? S.turns.count() : 0) },
    { id: 'groups', art: 'groups', color: 'var(--c-trivia)', title: () => T('Groups', 'Groepen'), sub: () => { const n = App.online.groups.cached().length; return n ? T(n === 1 ? '1 group' : n + ' groups', n === 1 ? '1 groep' : n + ' groepen') + T(' · your leaderboards', ' · jullie ranglijsten') : T('Family, class or friends', 'Familie, klas of vrienden'); }, hash: '#/groups', group: 'together' },
    { id: 'friends', art: 'friends', color: 'var(--c-arcade)', title: () => T('Friends', 'Vrienden'), sub: () => T('Rivals and leaderboards', 'Rivalen en ranglijsten'), hash: '#/friends', group: 'together' },
    { id: 'build', art: 'sparkle', color: 'var(--p-yellow)', title: () => T('Build with AI', 'Bouwen met AI'), sub: () => T('Describe a game, play it right away', 'Beschrijf een spel, speel het meteen'), hash: '#/build', group: 'more' },
    { id: 'replays', art: 'play', color: 'var(--c-cards)', title: () => T('Replays', 'Herhalingen'), sub: () => T('Watch your board games again', 'Kijk je bordspellen terug'), hash: '#/replay', group: 'more' },
    { id: 'gallery', art: 'star', color: 'var(--c-puzzle)', title: () => T('Gallery', 'Galerij'), sub: () => T('Puzzles and maps made by players', 'Puzzels en kaarten van spelers'), hash: '#/gallery', group: 'more' },
  ];

  /** A badge with a number ('3 games waiting for your move'), or nothing. */
  S.modeBadge = (m) => {
    const n = m.count ? m.count() : 0;
    return n ? h('span', { class: 'mt-badge', 'aria-label': T(n === 1 ? '1 game waiting for your move' : `${n} games waiting for your move`, n + ' keer aan zet') }, n) : null;
  };

  /* ---------- #/together: every mode as a big coloured card ---------- */
  S.screens.together = function (root) {
    const card = (m) => h('button', { class: 'tg-card', style: { '--m': m.color }, onclick: () => S.go(m.hash) },
      S.art(m.art, 'tg-art'), S.modeBadge(m),
      h('span', { class: 'tg-text' }, h('b', null, m.title()), h('small', null, m.sub())));
    S.page(root, T('Together', 'Samen'), T('Play with others', 'Speel met anderen'), [
      h('div', { class: 'tg-grid' }, S.modes.filter((m) => m.group === 'together').map(card)),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Made by players', 'Van spelers')),
        h('div', { class: 'tg-grid tg-wide' }, S.modes.filter((m) => m.group !== 'together').map(card))),
    ]);
  };

  /* ---------- tab bar ---------- */
  const TABS = [
    { hash: '#/', icon: 'home', label: () => T('Play', 'Spelen') },
    { hash: '#/daily', icon: 'calendar', label: () => T('Today', 'Vandaag') },
    { hash: '#/together', icon: 'users', label: () => T('Together', 'Samen') },
    { hash: '#/make', icon: 'pencil', label: () => T('Make', 'Maken') },
    { hash: '#/profile', icon: 'user', label: () => T('Me', 'Ik') },
  ];
  /** The tab that belongs to this hash, or null when the tab bar should hide (games, sub-screens, welcome page). */
  function tabFor(hash) {
    const path = (hash || '').replace(/^#\/?/, '');
    if (path === '') return TABS[0];
    return TABS.find((t) => t.hash === '#/' + path) || null;
  }
  /* One <nav> for the whole visit, filled again only when its contents change. A home redraw (late scores, votes)
     calls update() while the page may still be gliding from a swipe; iOS places a fixed element that is new at that
     moment at the old scroll position, so a fresh bar would float mid-screen and scroll along until the glide ends. */
  let bar = null, pill = null, drawn = '';
  /* The yellow pill under the active tab is one element that stays, so it glides from the old tab to the new one
     (css/toy.css .tab-pill). Measured in the next frame; a hidden bar measures 0 and is placed when it shows again. */
  function placePill(glide) {
    const a = bar && bar.querySelector('a.on');
    if (!a || !a.offsetWidth) return;
    pill.classList.toggle('still', !glide || !bar.classList.contains('pill-on'));
    Object.assign(pill.style, { width: a.offsetWidth + 'px', height: a.offsetHeight + 'px', transform: `translate(${a.offsetLeft}px, ${a.offsetTop}px)` });
    bar.classList.add('pill-on');
  }
  S.tabbar = {
    update() {
      // a game owns the whole screen, also one mounted without its own route (a test, an embed)
      const tab = (S.welcome && S.welcome.active()) || (S.current && S.current()) ? null : tabFor(location.hash);
      document.body.classList.toggle('has-tabs', !!tab);
      if (!tab) { if (bar) bar.hidden = true; return; }
      if (!bar) {
        pill = h('i', { class: 'tab-pill', 'aria-hidden': 'true' });
        bar = h('nav', { class: 'tabbar' }, pill);
        bar.addEventListener('click', (e) => {
          const a = e.target.closest('a');
          if (a && !a.classList.contains('on')) App.vibrate(6); // a light tick under the thumb (Settings → haptics)
          if (!a || !a.classList.contains('on')) return;
          // the tab you are on: back to its top; on Play also back from a category or search to every game
          e.preventDefault();
          if (a.getAttribute('href') === TABS[0].hash && S.homeReset && S.homeReset()) return;
          window.scrollTo({ top: 0, behavior: App.reducedMotion() ? 'auto' : 'smooth' });
        });
        document.body.appendChild(bar);
        // fonts, language and the desktop dock change the tabs' widths
        if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(() => placePill(false))).observe(bar);
      }
      const wasHidden = bar.hidden;
      bar.hidden = false;
      const turns = S.turns ? S.turns.count() : 0;
      const key = [tab.hash, T('Play', 'Spelen'), turns ? 1 : 0].join('|');
      if (key === drawn) { if (wasHidden) requestAnimationFrame(() => placePill(false)); return; }
      const glide = !wasHidden && drawn.split('|')[0] !== tab.hash;
      drawn = key;
      bar.setAttribute('aria-label', T('Main menu', 'Hoofdmenu'));
      // the tabs are drawn again, the pill stays: removing it would end its glide before it started
      bar.querySelectorAll('a').forEach((a) => a.remove());
      bar.append(...TABS.map((t) => h('a', { href: t.hash, class: t === tab ? 'on' : '', 'aria-current': t === tab ? 'page' : null },
        icon(t.icon), h('span', null, t.label()),
        t.hash === '#/together' && turns ? h('i', { class: 'tab-dot', 'aria-label': T('Your move', 'Jij bent aan zet') }) : null)));
      requestAnimationFrame(() => placePill(glide));
    },
  };
})(window.App);
