/* Navigation: the play modes (one list for the home screen and the 'Together' screen) and the tab bar.
   A new mode is one entry in S.modes; the home row and #/together pick it up without layout changes.
   The tab bar sits outside #app, so screens that redraw themselves never lose it; it shows only on the
   three tab screens (home, together, profile) and hides inside games and sub-screens. Today's challenge has no tab of
   its own: it is the first thing on Play, and #/daily is its detail screen (results, leaderboards, week tasks).
   Make is a mode under Together ('Make and share'), next to the gallery. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  S.screens = S.screens || {};

  /** The ways to play with others, plus the gallery. Labels are functions so they follow the language.
      group 'together' = play with other people; 'more' = other places to find games.
      where (together only) = how the group plays, the sections of #/together: 'device' one device passed around,
      'own' everyone on their own phone in the same room, 'remote' apart, whenever it suits. */
  S.modes = [
    { id: 'party', art: 'trophy', color: 'var(--c-cards)', title: () => T('Game night', 'Spelavond'), sub: () => T('2 to 8 players, one device', '2 tot 8 spelers, één toestel'), hash: '#/party', group: 'together', where: 'device' },
    { id: 'tournament', art: 'flag', color: 'var(--c-board)', title: () => T('Tournament', 'Toernooi'), sub: () => T('3 to 16 players, knockout or league', '3 tot 16 spelers, knock-out of competitie'), hash: '#/tournament', group: 'together', where: 'device' },
    { id: 'nearby', art: 'nearby', color: 'var(--c-words)', title: () => T('Nearby', 'Dichtbij'), sub: () => T('Phones side by side, no internet', 'Telefoons naast elkaar, zonder internet'), hash: '#/nearby', group: 'together', where: 'own' },
    { id: 'online', art: 'online', color: 'var(--c-logic)', title: () => 'Online', sub: () => (App.online.enabled() ? T('Play remotely', 'Speel op afstand') : T('Not connected', 'Niet verbonden')), hash: '#/online', group: 'together', where: 'remote' },
    { id: 'tv', art: 'computer', color: 'var(--c-trivia)', title: () => T('Big screen', 'Groot scherm'), sub: () => T('A TV or laptop as the board', 'Een tv of laptop als bord'), hash: '#/tv', group: 'together', where: 'own' }, // js/shell/tv.js, through lobby.js
    { id: 'turns', art: 'clock', color: 'var(--c-board)', title: () => T('At your pace', 'Op je gemak'), sub: () => T('Take turns, whenever it suits you', 'Om de beurt, wanneer het uitkomt'), hash: '#/turns', group: 'together', where: 'remote', count: () => (S.turns ? S.turns.count() : 0) },
    { id: 'groups', art: 'groups', color: 'var(--c-trivia)', title: () => T('Groups', 'Groepen'), sub: () => { const n = App.online.groups.cached().length; return n ? T(n === 1 ? '1 group' : n + ' groups', n === 1 ? '1 groep' : n + ' groepen') + T(' · your leaderboards', ' · jullie ranglijsten') : T('Family, class or friends', 'Familie, klas of vrienden'); }, hash: '#/groups', group: 'together', where: 'remote' },
    { id: 'friends', art: 'friends', color: 'var(--c-arcade)', title: () => T('Friends', 'Vrienden'), sub: () => T('Rivals and leaderboards', 'Rivalen en ranglijsten'), hash: '#/friends', group: 'together', where: 'remote' },
    { id: 'make', art: 'pencil', color: 'var(--c-logic)', title: () => T('Make', 'Maken'), sub: () => T('Your own puzzles, levels and maps', 'Je eigen puzzels, levels en kaarten'), hash: '#/make', group: 'more' },
    { id: 'build', art: 'sparkle', color: 'var(--p-yellow)', title: () => T('Build with AI', 'Bouwen met AI'), sub: () => T('Describe a game, play it right away', 'Beschrijf een spel, speel het meteen'), hash: '#/build', group: 'more' },
    { id: 'studio', art: 'plus', color: 'var(--c-arcade)', title: () => T('Game Studio', 'Spelstudio'), sub: () => T('Code or wrap a game with the Playdeck harness', 'Codeer of verpak een spel met het Playdeck-harnas'), hash: '#/studio', group: 'more' },
    { id: 'gallery', art: 'star', color: 'var(--c-puzzle)', title: () => T('Gallery', 'Galerij'), sub: () => T('Puzzles and maps made by players', 'Puzzels en kaarten van spelers'), hash: '#/gallery', group: 'more' },
  ];

  /** A badge with a number ('3 games waiting for your move'), or nothing. */
  S.modeBadge = (m) => {
    const n = m.count ? m.count() : 0;
    return n ? h('span', { class: 'mt-badge', 'aria-label': T(n === 1 ? '1 game waiting for your move' : `${n} games waiting for your move`, n + ' keer aan zet') }, n) : null;
  };

  /** A play mode as a card: the same tinted, outlined card as everywhere on the tab screens. */
  S.modeCard = (m) => h('button', { class: 'mode', style: { '--m': m.color }, onclick: () => S.go(m.hash) },
    S.art(m.art, 'mode-art'), S.modeBadge(m), h('span', null, h('b', null, m.title()), h('small', null, m.sub())));

  /* ---------- #/together: who you play with, grouped by how you sit together ----------
     First what waits for you (your move, a tournament), then the ways to play by situation, with the party games
     right under 'one device' (that is where a group looks for one), and at the end making and sharing. */
  const WHERE = [
    ['device', () => T('On one device', 'Op één toestel'), () => T('Pass the phone or tablet around', 'Geef de telefoon of tablet door')],
    ['own', () => T('Everyone their own phone', 'Ieder een eigen telefoon'), () => T('In the same room', 'In dezelfde ruimte')],
    ['remote', () => T('Apart', 'Op afstand'), () => T('Whenever it suits you', 'Wanneer het jullie uitkomt')],
  ];
  S.screens.together = function (root) {
    const modes = S.modes.filter((m) => m.group === 'together');
    const sec = (title, sub, body, side) => h('section', { class: 'tp-sec' },
      h('div', { class: 'section-h' }, h('div', null, h('h2', null, title), sub ? h('p', { class: 'tp-sub' }, sub) : null), side || null), body);
    const grid = (list) => h('div', { class: 'mode-grid' }, list.map(S.modeCard));
    const groups = WHERE.map(([key, title, sub]) => {
      const list = modes.filter((m) => (m.where || 'remote') === key);
      return list.length ? sec(title(), sub(), grid(list)) : null;
    });
    S.tabPage(root, T('Together', 'Samen'), T('Who are you playing with?', 'Met wie speel je?'), [
      S.waitingAlerts ? S.waitingAlerts() : null, // your move, a tournament round (js/shell/home.js)
      S.countShelf ? S.countShelf() : null, // how many players, and every game for that group (js/shell/home.js)
      groups[0],
      S.partyShelf ? S.partyShelf() : null,
      groups[1],
      groups[2],
      sec(T('Make and share', 'Maken en delen'), T('Puzzles, levels and games by players', 'Puzzels, levels en spellen van spelers'), grid(S.modes.filter((m) => m.group !== 'together'))),
    ], { wide: true });
  };

  /* ---------- tab bar ----------
     Three tabs (Play, Together, Me) with the search button beside them, and above them a strip with the game
     you played last: one tap and you play on (x puts it away until you play another game). The search button turns
     the bar into a search field: the tabs fold into one button, the field types into Play's search (the results show
     on Play, its own field hides meanwhile) and the cross clears the field, or closes it when it is empty. */
  const TABS = [
    { hash: '#/', icon: 'home', label: () => T('Play', 'Spelen') },
    { hash: '#/together', icon: 'users', label: () => T('Together', 'Samen') },
    { hash: '#/profile', icon: 'user', label: () => T('Me', 'Ik') },
  ];
  /** The tab that belongs to this hash, or null when the tab bar should hide (games, sub-screens, welcome page). */
  function tabFor(hash) {
    const path = (hash || '').replace(/^#\/?/, '');
    if (path === '') return TABS[0];
    return TABS.find((t) => t.hash === '#/' + path) || null;
  }
  /** Today's challenge as [done, total] while it is not finished, else null (no badge). It sits on Play, where the
      Today card is. */
  function dailyLeft() {
    const PR = App.progress;
    if (!PR || !PR.dailyGames) return null;
    const total = PR.dailyGames().length, done = PR.dailyDoneCount();
    return total && done < total ? [done, total] : null;
  }
  /** The game played last, for the strip above the tabs: { game, last }, or null (none yet, or put away). */
  const HIDE = 'resume-hidden';
  function lastGame() {
    const meta = S.meta.all();
    let best = null;
    for (const id in meta) if (meta[id].last && App.byId[id] && (!best || meta[id].last > meta[best].last)) best = id;
    if (!best || App.store.get(HIDE, '') === best + ':' + meta[best].last) return null;
    return { game: App.byId[best], last: meta[best].last };
  }

  /* search in the bar */
  let searching = false, field = null;
  const homeInput = () => document.querySelector('#app .home .search input');
  /** Types into Play's own search field, which filters the games, and brings the results into view. */
  function feed(value) {
    const input = homeInput();
    if (!input || input.value === value) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const top = document.querySelector('#app .home .section-h');
    if (top) top.scrollIntoView({ block: 'start' });
  }
  /** iOS lays the keyboard over fixed elements: lift the bar above it while the field is open. */
  const vv = window.visualViewport;
  function lift() {
    if (bar) bar.style.setProperty('--kb', (searching && vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0) + 'px');
  }
  if (vv) { vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); }
  /* Dragging the page while typing puts the keyboard away, as native search does. Otherwise iOS pans the visual
     viewport along with the drag and the bar, measured mid-pan, floats far above the keyboard. */
  document.addEventListener('touchmove', (e) => {
    if (!searching || !field || document.activeElement !== field || (bar && bar.contains(e.target))) return;
    field.blur();
  }, { passive: true });
  function closeSearch() {
    if (!searching) return;
    searching = false;
    feed('');
    S.tabbar.update();
    lift();
    window.scrollTo({ top: 0 });
  }
  /** The search button: Play with the search field open in the bar. From another tab Play is drawn right away (not on
      the next hashchange), so the focus still lands inside the tap: only then does a phone open its keyboard. */
  S.findGame = () => {
    if (tabFor(location.hash) !== TABS[0]) {
      const oldURL = location.href;
      history.pushState(null, '', location.pathname + location.search + TABS[0].hash);
      window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }));
    }
    const input = homeInput();
    if (!input) return false;
    searching = true;
    S.tabbar.update();
    field.value = input.value;
    field.focus({ preventScroll: true });
    lift();
    return true;
  };

  /* One <nav> for the whole visit, filled again only when its contents change. A home redraw (late scores, votes)
     calls update() while the page may still be gliding from a swipe; iOS places a fixed element that is new at that
     moment at the old scroll position, so a fresh bar would float mid-screen and scroll along until the glide ends. */
  let bar = null, pill = null, drawn = '', shownTab = null;
  /* The yellow pill behind the whole active tab is one element that stays, so it glides from the old tab to the new
     one (css/toy.css .tab-pill). Measured in the next frame; a hidden bar measures 0 and is placed when it shows again.
     No tabs (the search field in their place): the pill hides and the next tab shows it without a glide. */
  function placePill(glide) {
    if (!bar) return;
    const ic = bar.querySelector('.tabs a.on');
    if (!ic) { bar.classList.remove('pill-on'); return; }
    if (!ic.offsetWidth) return;
    const b = bar.getBoundingClientRect(), r = ic.getBoundingClientRect();
    pill.classList.toggle('still', !glide || !bar.classList.contains('pill-on'));
    Object.assign(pill.style, { width: ic.offsetWidth + 'px', height: ic.offsetHeight + 'px', transform: `translate(${r.left - b.left - bar.clientLeft}px, ${r.top - b.top - bar.clientTop}px)` });
    bar.classList.add('pill-on');
  }
  function onClick(e) {
    const t = e.target;
    const tabLink = t.closest('.tabs a');
    if (tabLink && !tabLink.classList.contains('on')) App.vibrate(6); // a light tick under the thumb (Settings → haptics)
    if (t.closest('.tab-find')) { S.findGame(); return; }
    if (t.closest('.tab-back')) { closeSearch(); return; }
    if (t.closest('.tab-clear')) {
      if (!field.value) { closeSearch(); return; }
      field.value = '';
      feed('');
      field.focus({ preventScroll: true });
      return;
    }
    if (t.closest('.resume-x')) {
      const last = lastGame();
      if (last) App.store.set(HIDE, last.game.id + ':' + last.last);
      S.tabbar.update();
      return;
    }
    const a = t.closest('.tabs a.on');
    if (!a) return;
    // the tab you are on: back to its top; on Play also back from a category or search to every game
    e.preventDefault();
    if (a.getAttribute('href') === TABS[0].hash && S.homeReset && S.homeReset()) return;
    window.scrollTo({ top: 0, behavior: App.reducedMotion() ? 'auto' : 'smooth' });
  }
  function searchRow(tab) {
    field = h('input', { type: 'search', class: 'tab-input', enterkeyhint: 'search', autocomplete: 'off', placeholder: T(`Search ${App.games.length} games…`, `Zoek in ${App.games.length} spellen…`), 'aria-label': T('Search for a game', 'Zoek een spel') });
    field.addEventListener('input', () => feed(field.value));
    // the keyboard closing settles the viewport after its last event: measure once more when it has gone
    field.addEventListener('blur', () => setTimeout(lift, 350));
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
      else if (e.key === 'Enter') field.blur(); // the keyboard away, the results in view
    });
    return h('div', { class: 'tabbar-row' },
      h('button', { type: 'button', class: 'tab-back', 'aria-label': T('Close search', 'Zoeken sluiten') }, h('span', { class: 'tab-ic' }, icon(tab.icon))),
      h('div', { class: 'tab-field' }, icon('search'), field,
        h('button', { type: 'button', class: 'tab-clear', 'aria-label': T('Clear search', 'Zoekopdracht wissen') }, icon('x'))));
  }
  function tabsRow(tab, turns, daily) {
    const me = App.profile.avatar(null, 24);
    me.setAttribute('aria-hidden', 'true');
    const extra = (t) => {
      if (t === TABS[0] && daily) return h('b', { class: 'tab-count', 'aria-hidden': 'true' }, daily[0] + '/' + daily[1]);
      if (t.hash === '#/together' && turns) return h('i', { class: 'tab-dot', 'aria-hidden': 'true' });
      return null;
    };
    // read after the label by a screen reader (the badge and dot themselves are hidden from it)
    const name = (t) => {
      if (t === TABS[0] && daily) return T(`, today's challenge ${daily[0]} of ${daily[1]} played`, `, uitdaging van vandaag ${daily[0]} van ${daily[1]} gespeeld`);
      if (t.hash === '#/together' && turns) return T(', your move', ', jij bent aan zet');
      return null;
    };
    return h('div', { class: 'tabbar-row' },
      h('div', { class: 'tabs' }, TABS.map((t) => h('a', { href: t.hash, class: t === tab ? 'on' : '', 'aria-current': t === tab ? 'page' : null },
        h('span', { class: 'tab-ic' + (t.hash === '#/profile' ? ' tab-me' : '') }, t.hash === '#/profile' ? me : icon(t.icon), extra(t)),
        h('span', { class: 'tab-label' }, t.label()), name(t) ? h('span', { class: 'tab-sr' }, name(t)) : null))),
      h('button', { type: 'button', class: 'tab-find', 'aria-label': T('Search games', 'Spellen zoeken'), title: T('Search games (/)', 'Spellen zoeken (/)') }, icon('search')));
  }
  function resumeStrip(last) {
    const g = last.game;
    return h('div', { class: 'resume' },
      h('a', { class: 'resume-go', href: '#/' + g.id },
        S.gameIcon(g, 'resume-ic'),
        h('span', { class: 'resume-text' }, h('small', null, T('Continue playing', 'Verder spelen')), h('b', null, g.name)),
        h('span', { class: 'resume-play', 'aria-hidden': 'true' }, icon('play'))),
      h('button', { type: 'button', class: 'resume-x', 'aria-label': T(`Hide ${g.name}`, `${g.name} verbergen`) }, icon('x')));
  }
  S.tabbar = {
    update() {
      // a game owns the whole screen, also one mounted without its own route (a test, an embed)
      const tab = (S.welcome && S.welcome.active()) || (S.current && S.current()) ? null : tabFor(location.hash);
      if (tab !== TABS[0]) searching = false; // the search lives on Play
      document.body.classList.toggle('has-tabs', !!tab);
      if (!bar) {
        pill = h('i', { class: 'tab-pill', 'aria-hidden': 'true' });
        bar = h('nav', { class: 'tabbar' }, pill);
        bar.addEventListener('click', onClick);
        document.body.appendChild(bar);
        // fonts, language, the strip above the tabs and the desktop dock move the active tab
        if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(() => placePill(false))).observe(bar);
      }
      if (!tab) { bar.hidden = true; document.body.classList.remove('has-resume', 'tab-searching'); return; }
      const wasHidden = bar.hidden;
      bar.hidden = false;
      const turns = S.turns ? S.turns.count() : 0;
      const daily = dailyLeft();
      const last = searching ? null : lastGame();
      const p = App.profile.active() || {};
      const key = [tab.hash, T('Play', 'Spelen'), turns ? 1 : 0, daily, last && last.game.id + last.last, p.id, p.avatar, p.color, searching].join('|');
      document.body.classList.toggle('has-resume', !!last);
      document.body.classList.toggle('tab-searching', searching);
      bar.classList.toggle('searching', searching);
      if (key === drawn) { if (wasHidden) requestAnimationFrame(() => placePill(false)); return; }
      const glide = !wasHidden && shownTab !== null && shownTab !== tab;
      shownTab = tab;
      drawn = key;
      bar.setAttribute('aria-label', T('Main menu', 'Hoofdmenu'));
      // the rows are drawn again, the pill stays: removing it would end its glide before it started
      bar.replaceChildren(pill, ...[last ? resumeStrip(last) : null, searching ? searchRow(tab) : tabsRow(tab, turns, daily)].filter(Boolean));
      requestAnimationFrame(() => placePill(glide));
    },
  };
})(window.App);
