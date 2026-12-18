/* What's new (changelog) and credits: what changed in the app (NEWS below), who added which game and when, who changed
   it later, and who else Playdeck builds on. The game parts come from the games themselves (by, added and changes in
   App.register).
   #/changelog · #/credits, opened from Settings; the settings of every game show its makers and its changes
   (S.gameCredits). */
(function (App) {
  'use strict';
  const { h, icon, T } = App;
  const S = App.shell;
  S.screens = S.screens || {};

  const REPO = 'https://github.com/IAMichan/playdeck';
  /** Code and content from others that ships with Playdeck (also in THIRD_PARTY_NOTICES.md). */
  const THIRD_PARTY = [
    { name: 'QR Code Generator', by: 'Kazuhiko Arase', license: 'MIT', url: 'https://github.com/kazuhikoarase/qrcode-generator', what: () => T('Draws the QR codes for Nearby', 'Tekent de QR-codes voor Dichtbij') },
    { name: 'jsQR', by: 'Cosmo Wolfe', license: 'Apache 2.0', url: 'https://github.com/cozmo/jsQR', what: () => T('Reads QR codes with the camera', 'Leest QR-codes met de camera') },
    { name: 'wordfreq', by: 'Robyn Speer', license: 'MIT, CC BY-SA 4.0', url: 'https://github.com/rspeer/wordfreq', what: () => T('Frequency list behind the Dutch word lists', 'Frequentielijst achter de Nederlandse woordenlijsten') },
    { name: 'OpenTaal', by: 'Stichting OpenTaal', license: 'BSD, CC BY 3.0', url: 'https://www.opentaal.org', what: () => T('Checks the Dutch word lists', 'Controleert de Nederlandse woordenlijsten') },
  ];

  /** What changed in the app itself (not in one game), newest first, for "What's new" (#/changelog). A change to one
      game goes in that game's own `changes`; anything a player notices outside a single game goes here: one short
      line per change with an icon (ART below or an S.art name), in both languages, dated the day it went live. tests/credits.spec.mjs checks the format. */
  /* Illustrated icons for the lines of NEWS, in the toy style of js/shell/uiart.js (a coloured tile, a dark outline and
     one object): the ones uiart.js has are drawn by S.art, these are only needed here, so they load with this file. */
  const K = '#231F2A';
  const C = { red: '#D6453D', orange: '#EE8E33', yellow: '#F2C641', green: '#4E9F5E', teal: '#2E9C9A', blue: '#3A78C9', purple: '#7B5CC8', pink: '#E0679A', cream: '#F6EBD3', paper: '#FBF6EA', navy: '#22324F', steel: '#DCE3EA' };
  const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const TH = `stroke="${K}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
  const N = 'stroke="none"';
  const tile = (col) => `<rect x="1" y="1" width="46" height="46" rx="11" fill="${col}" ${O}/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" ${N}/>`;
  const shadow = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="2.6" fill="rgba(35,31,42,.24)" ${N}/>`;
  const line = (d, col, w) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const glint = (d) => line(d, 'rgba(255,255,255,.55)', 1.6);
  const ART = {
    gift: tile(C.pink) + shadow(24, 41.5, 13) +
      `<rect x="11" y="22" width="26" height="17.5" rx="2" fill="${C.yellow}" ${O}/>` +
      `<rect x="9" y="16" width="30" height="7" rx="2" fill="${C.yellow}" ${O}/>` +
      `<path d="M21 16h6v23.5h-6z" fill="${C.red}" ${O}/>` +
      `<path d="M24 16c-2-4.5-8.5-6.5-9.5-3s5 3 9.5 3zM24 16c2-4.5 8.5-6.5 9.5-3s-5 3-9.5 3z" fill="${C.red}" ${O}/>` + glint('M12.5 19h4'),
    film: tile(C.purple) + shadow(24, 41.5, 13) +
      `<rect x="9" y="18" width="30" height="21" rx="3" fill="${C.navy}" ${O}/>` +
      `<path d="M10 11.5l28.5-4.2 1 6.2L11 17.7z" fill="${C.paper}" ${O}/>` +
      `<path d="M15.5 10.6l2.4 6.1M22.6 9.6l2.4 6.1M29.7 8.5l2.4 6.1" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="M21 23.5v10.5l9-5.25z" fill="${C.yellow}" ${O}/>`,
    camera: tile(C.teal) + shadow(24, 41.5, 14) +
      `<path d="M17.5 15.5l2.2-4h8.6l2.2 4z" fill="${C.steel}" ${O}/>` +
      `<rect x="8" y="15.5" width="32" height="22" rx="4" fill="${C.steel}" ${O}/>` +
      `<circle cx="24" cy="26.5" r="7.6" fill="${C.navy}" ${O}/><circle cx="24" cy="26.5" r="3.8" fill="${C.blue}" ${TH}/>` +
      `<circle cx="34.5" cy="20.5" r="1.9" fill="${C.red}" ${TH}/>` + glint('M21.5 24.3a3 3 0 0 1 2-1.2'),
    mic: tile(C.orange) + shadow(24, 42, 8) +
      `<path d="M15 23.5a9 9 0 0 0 18 0" fill="none" ${O}/>` + line('M24 32.5v6.5M18.5 39.5h11', K, 2.2) +
      `<rect x="18.5" y="7.5" width="11" height="21" rx="5.5" fill="${C.steel}" ${O}/>` +
      line('M18.8 14h4M18.8 18h4M18.8 22h4', '#A9B4C1', 1.5) + glint('M26.5 11v5'),
    phone: tile(C.blue) + shadow(24, 42, 10) +
      `<rect x="14" y="6.5" width="20" height="34" rx="4.2" fill="${C.navy}" ${O}/>` +
      `<rect x="16.6" y="12" width="14.8" height="23" rx="1.6" fill="${C.paper}" ${N}/>` +
      `<rect x="16.6" y="12" width="14.8" height="5.2" rx="1.2" fill="${C.yellow}" ${N}/>` +
      [23.6, 26.4, 29.2].map((x) => `<circle cx="${x}" cy="14.6" r=".75" fill="${K}" ${N}/>`).join('') +
      `<rect x="18.6" y="20.5" width="10.8" height="10.5" rx="1.6" fill="${C.pink}" ${TH}/>` + line('M21.5 8.9h5', '#56688A', 1.6),
    whistle: tile(C.green) + shadow(24, 40, 14) +
      `<path d="M25 18h14v8h-7.5A10 10 0 1 1 25 18z" fill="${C.yellow}" ${O}/>` +
      `<circle cx="21.5" cy="28" r="4.2" fill="${C.orange}" ${TH}/>` +
      line('M10 9.5l3 3.6M17 7l.5 4.4M7 15.5l4.2 1.4', K, 2) + glint('M14 24a8 8 0 0 1 4-4.4'),
    refresh: tile(C.green) + shadow(24, 41.5, 12) +
      `<circle cx="24" cy="24" r="14" fill="${C.paper}" ${O}/>` +
      line('M17.6 22.5a7 7 0 0 1 12.4-3.7M30.4 25.5a7 7 0 0 1-12.4 3.7', K, 2.6) +
      `<path d="M31.8 14.6v6.4h-6.4z" fill="${K}" stroke="${K}" stroke-width="1" stroke-linejoin="round"/>` +
      `<path d="M16.2 33.4V27h6.4z" fill="${K}" stroke="${K}" stroke-width="1" stroke-linejoin="round"/>`,
    expand: tile(C.navy) + shadow(24, 41.5, 13) +
      `<rect x="10" y="11" width="28" height="26" rx="3" fill="${C.teal}" ${O}/>` +
      `<path d="M10 30l8-9 6 6 4-4 10 9v2a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="${C.green}" ${O}/>` +
      `<circle cx="30.5" cy="17.5" r="3" fill="${C.yellow}" ${TH}/>` +
      line('M6 13V7h6M42 13V7h-6M6 35v6h6M42 35v6h-6', C.paper, 2.6),
    hand: tile(C.yellow) + shadow(24, 42, 11) +
      `<path d="M20.5 24V11.5a2.6 2.6 0 0 1 5.2 0V22l7.6 1.5c2.2.5 3.3 2.4 2.9 4.6l-1.6 8.4a3 3 0 0 1-3 2.5H23a3 3 0 0 1-2.4-1.2l-6-8a2.6 2.6 0 0 1 4-3.3z" fill="${C.paper}" ${O}/>` +
      line('M30.6 23v4.2M26 22.2v4.6', K, 1.5) +
      line('M15 10.5a8 8 0 0 1 16 0', C.orange, 2.2) + line('M17.6 11.3a5.4 5.4 0 0 1 10.8 0', C.red, 2),
    search: tile(C.teal) + shadow(22, 41.5, 12) +
      `<path d="M28 28l9.5 9.5" fill="none" stroke="${K}" stroke-width="7.6" stroke-linecap="round"/>` +
      `<path d="M28 28l9.5 9.5" fill="none" stroke="${C.orange}" stroke-width="4" stroke-linecap="round"/>` +
      `<circle cx="21" cy="21" r="11" fill="${C.steel}" ${O}/><circle cx="21" cy="21" r="7.4" fill="${C.paper}" ${TH}/>` + glint('M16.5 18.5a5 5 0 0 1 3-3'),
  };
  /** A NEWS icon: one of the drawings above, or an illustrated icon of js/shell/uiart.js. */
  const newsArt = (name) => (ART[name] ? h('span', { class: 'ui-art', 'aria-hidden': 'true' }, App.svg(ART[name], null, '0 0 48 48')) : S.art(name));

  const NEWS = [
    ['2026-12-16', 'gift', 'What\'s new now shows the changes to the app itself too, not only to the games, and marks what is new since you last looked.', 'Wat is nieuw toont nu ook wat er in de app zelf veranderde, niet alleen in de spellen, en markeert wat nieuw is sinds je laatste keer kijken.'],
    ['2026-12-16', 'friends', 'Save who is playing as a group ("Family", "Friday club") and pick it again with one tap in every player picker.', 'Bewaar wie er meespelen als groep ("Familie", "Vrijdagclub") en kies die met één tik weer in elke spelerskeuze.'],
    ['2026-12-16', 'heart', 'Profile → Groups: make, rename and delete player groups, with 13 new illustrated icons (also for online groups).', 'Profiel → Groepen: maak, hernoem en verwijder spelersgroepen, met 13 nieuwe getekende iconen (ook voor online groepen).'],
    ['2026-12-16', 'groups', 'Together: pick how many players you are and see every game that fits your group.', 'Samen: kies met hoeveel spelers je bent en zie elk spel dat bij je groep past.'],
    ['2026-12-16', 'robot', 'Replays of community games and games made with AI show their screen and game sounds.', 'Herhalingen van communityspellen en spellen gemaakt met AI tonen hun scherm en spelgeluiden.'],
    ['2026-12-16', 'camera', 'Camera and microphone on iPhone: Settings shows where to allow them for good, and an update no longer asks again.', 'Camera en microfoon op iPhone: Instellingen laat zien waar je ze voorgoed toestaat, en een update vraagt er niet opnieuw om.'],
    ['2026-12-16', 'rocket', 'The app starts and responds faster.', 'De app start en reageert sneller.'],
    ['2026-12-15', 'phone', 'A calmer top bar in a game: on a phone the less used buttons are behind More (⋯).', 'Een rustigere bovenbalk in een spel: op een telefoon staan de minder gebruikte knoppen achter Meer (⋯).'],
    ['2026-12-15', 'mic', 'Camera and microphone in the replays of every game: asked once per visit, and only on while a game is open.', 'Camera en microfoon in de herhalingen van elk spel: één keer per bezoek gevraagd, en alleen aan terwijl een spel open is.'],
    ['2026-12-15', 'camera', 'The REC badge is smaller, can be dragged away and hidden; your replays are under Me.', 'Het REC-label is kleiner, te verslepen en te verbergen; je herhalingen staan onder Ik.'],
    ['2026-12-15', 'calendar', 'The shelves on the home screen change every day and lean towards the games you like.', 'De rijen op het startscherm wisselen elke dag en kijken naar de spellen die je leuk vindt.'],
    ['2026-12-15', 'mail', 'After an update the app tells you, with a link to what\'s new.', 'Na een update meldt de app dat, met een link naar wat er nieuw is.'],
    ['2026-12-15', 'whistle', 'The referee has a clearer name and icon, and deleting a replay asks first.', 'De scheidsrechter heeft een duidelijkere naam en icoon, en een herhaling verwijderen vraagt eerst.'],
    ['2026-12-14', 'refresh', 'Updates load by themselves at a calm moment; during a game they wait until you are done.', 'Updates laden vanzelf op een rustig moment; tijdens een spel wachten ze tot je klaar bent.'],
    ['2026-12-14', 'film', 'Replays play more smoothly, with camera and voice, and you can look back during a round.', 'Herhalingen spelen soepeler, met camera en stem, en je kunt tijdens een ronde terugkijken.'],
    ['2026-12-14', 'home', 'Back from a game returns to where you were on the home screen, not to the top.', 'Terug uit een spel brengt je naar waar je was op het startscherm, niet naar boven.'],
    ['2026-12-14', 'expand', 'Full screen: games with a playing field fill the whole screen.', 'Volledig scherm: spellen met een speelveld vullen het hele scherm.'],
    ['2026-12-14', 'hand', 'On touch screens cards and buttons no longer stay lifted after a tap.', 'Op aanraakschermen blijven kaarten en knoppen na een tik niet meer opgetild.'],
    ['2026-12-14', 'star', 'A clearer dialog to install a community game, and level end screens that fit on a phone.', 'Een duidelijker venster om een communityspel te installeren, en eindschermen van levels die op een telefoon passen.'],
    ['2026-12-13', 'popcorn', 'Replays for every game, not only board games.', 'Herhalingen voor elk spel, niet alleen bordspellen.'],
    ['2026-12-13', 'dice', 'Three tabs: today\'s games on Play, and Together grouped by situation.', 'Drie tabbladen: de spellen van vandaag bij Spelen, en Samen ingedeeld per situatie.'],
    ['2026-12-13', 'party', 'A starter collection of six community games, a new app icon and a Surprise me slot machine on the home screen.', 'Een startcollectie van zes communityspellen, een nieuw app-icoon en een Verras me-gokkast op het startscherm.'],
    ['2026-12-13', 'search', 'How to play shows the controls first; dragging the page puts the search keyboard away.', 'Uitleg toont eerst de bediening; de pagina verslepen sluit het zoektoetsenbord.'],
  ].map(([date, art, en, nl]) => ({ date, art, key: 'a:' + date + ':' + en, what: T(en, nl) }));
  App.news = NEWS; // for tests

  /* New since you last looked: the newest day seen and the items of that day, per device (cloud.js keeps it local). */
  const SEEN = 'news-seen';
  let visitSeen;
  const seenIs = () => { const s = App.store.get(SEEN, null); return s && typeof s.d === 'string' && Array.isArray(s.k) ? s : null; };

  const day = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(App.locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const ext = (href, ...kids) => h('a', { href, target: '_blank', rel: 'noopener' }, ...kids);
  const extBtn = (href, ...kids) => h('a', { class: 'btn', href, target: '_blank', rel: 'noopener' }, ...kids);
  const authorLink = (name) => ext(App.authorUrl(name), '@' + name);
  /** "@a, @b and @c" as links. */
  const authorList = (names) => names.flatMap((n, i) => [i ? (i === names.length - 1 ? T(' and ', ' en ') : ', ') : null, authorLink(n)]).filter(Boolean);

  const allCredits = () => h('button', { class: 'link-btn', onclick: () => { document.querySelectorAll('.modal-bg').forEach((m) => m.remove()); S.go('#/credits'); } }, T('All credits', 'Alle credits'));
  const nChanges = (n) => T(n === 1 ? '1 change' : n + ' changes', n === 1 ? '1 aanpassing' : n + ' aanpassingen');

  /** Makers section in the settings of a game: who made it and everyone who changed it since (compact chips,
      the makers first; a long list folds after PEOPLE), then every change as a timeline grouped by day, newest
      first. A long history opens STEP changes at a time and folds back. */
  const PEOPLE = 6, FOLD = 4, STEP = 10;
  S.gameCredits = function (game) {
    const people = App.contributors(game), changes = App.changes(game);
    const person = (c) => h('div', { class: 'gc-person' + (c.maker ? ' maker' : '') },
      h('span', { class: 'cr-avatar', 'aria-hidden': 'true' }, c.name[0].toUpperCase()),
      h('b', null, authorLink(c.name)),
      c.maker ? h('span', { class: 'gc-tag' }, T('Maker', 'Maker')) : null,
      c.changes ? h('span', { class: 'gc-n', title: nChanges(c.changes) }, h('span', { class: 'gc-sr' }, ' · '), String(c.changes), h('span', { class: 'gc-sr' }, ' ' + T(c.changes === 1 ? 'change' : 'changes', c.changes === 1 ? 'aanpassing' : 'aanpassingen'))) : null);
    const crowd = h('div', { class: 'gc-people' });
    const drawPeople = (all) => {
      const fold = !all && people.length > PEOPLE + 1; // never fold away just one
      crowd.replaceChildren();
      App.append(crowd, [(fold ? people.slice(0, PEOPLE) : people).map(person),
        fold ? h('button', { type: 'button', class: 'gc-person gc-all', 'aria-label': T(`Show all ${people.length} people`, `Toon alle ${people.length} mensen`), onclick: () => drawPeople(true) },
          '+' + (people.length - PEOPLE)) : null]);
    };
    drawPeople(false);

    // the changes by day, and the day the game was added at the bottom
    const entry = (c) => h('li', { class: 'gc-change' }, h('p', null, c.what), h('div', { class: 'gc-meta' }, ...authorList(c.by)));
    const day1 = (date, kids, cls) => h('li', { class: 'gc-day' + (cls ? ' ' + cls : '') },
      h('time', { class: 'gc-date', datetime: date }, day(date)), h('ol', { class: 'gc-changes' }, kids));
    const list = h('ol', { class: 'gc-timeline' });
    const foot = h('div', { class: 'gc-fold' });
    let shown = Math.min(FOLD, changes.length);
    const draw = () => {
      const days = [];
      changes.slice(0, shown).forEach((c) => { const last = days[days.length - 1]; if (last && last.date === c.date) last.items.push(c); else days.push({ date: c.date, items: [c] }); });
      const left = changes.length - shown;
      list.replaceChildren();
      App.append(list, [days.map((d) => day1(d.date, d.items.map(entry))),
        left > 0 ? h('li', { class: 'gc-gap', 'aria-hidden': 'true' }) : null,
        game.added ? day1(game.added, h('li', { class: 'gc-change' }, h('p', null, T('Added the game to Playdeck', 'Heeft het spel aan Playdeck toegevoegd')),
          h('div', { class: 'gc-meta' }, ...authorList(App.authors(game)))), 'gc-birth') : null]);
      foot.replaceChildren();
      App.append(foot, [
        left > 0 ? h('button', { type: 'button', class: 'btn sm', onclick: () => { shown = Math.min(changes.length, shown + STEP); draw(); } },
          App.icon('chevD'), left > STEP ? T(`Show ${STEP} more · ${left} left`, `Toon er ${STEP} meer · nog ${left}`) : T(`Show the other ${left}`, `Toon de andere ${left}`)) : null,
        shown > FOLD ? h('button', { type: 'button', class: 'btn sm ghost', onclick: () => { shown = FOLD; draw(); list.scrollIntoView({ block: 'nearest' }); } },
          T('Show fewer', 'Minder tonen')) : null]);
      foot.hidden = !foot.childNodes.length;
    };
    draw();
    return h('section', { class: 'gc', 'aria-label': T('Makers', 'Makers') },
      h('div', { class: 'gc-head' },
        h('span', { class: 'opt-label' }, T('Makers', 'Makers')),
        changes.length ? h('span', { class: 'gc-count' }, nChanges(changes.length)) : null),
      people.length ? crowd : null,
      changes.length || game.added ? [list, foot] : null,
      game.credits ? h('p', { class: 'gc-thanks' }, h('b', null, T('With thanks to ', 'Met dank aan ')), game.credits) : null,
      h('p', { class: 'gc-foot' },
        T('Improved this game? Add yourself to ', 'Dit spel verbeterd? Zet jezelf in '), h('code', null, 'changes'),
        T(' in your pull request. ', ' in je pull request. '), allCredits()));
  };

  const tabs = (tab) => S.tabs([['changelog', T('What\'s new', 'Wat is nieuw')], ['credits', 'Credits']], tab, (v) => S.go('#/' + v));
  /** Back to Settings, where these screens are opened from. */
  const back = () => S.go('#/settings');

  /** What's new: changes to the app (NEWS), new games and changes to games by date, newest first, with who made them.
      What came after the last visit to this screen is marked New (on the first visit: the newest day). */
  S.screens.changelog = function (root) {
    const byDay = {};
    const add = (d, item) => { (byDay[d] = byDay[d] || []).push(item); };
    NEWS.forEach((n) => add(n.date, { app: true, art: n.art, key: n.key, what: n.what }));
    App.games.forEach((g) => {
      if (g.added) add(g.added, { g, key: 'g:' + g.id + ':added', by: App.authors(g) });
      App.changes(g).forEach((c) => add(c.date, { g, key: 'g:' + g.id + ':' + c.date + ':' + c.i, by: c.by, what: c.what }));
    });
    const days = Object.keys(byDay).sort().reverse();
    // what was seen before this visit, kept while the screen redraws (language, theme) and read again next visit
    if (visitSeen === undefined) {
      visitSeen = seenIs();
      const leave = () => { if (!/^#\/?changelog\b/.test(App.nav.hash())) { visitSeen = undefined; window.removeEventListener('hashchange', leave); } };
      window.addEventListener('hashchange', leave);
    }
    const seen = visitSeen;
    const isNew = (d, it) => (seen ? d > seen.d || (d === seen.d && !seen.k.includes(it.key)) : d === days[0]);
    if (days.length) App.store.set(SEEN, { d: days[0], k: byDay[days[0]].map((it) => it.key) });
    const newTag = () => h('span', { class: 'cl-tag cl-new-tag' }, T('New', 'Nieuw'));
    const appRow = (it, fresh) => h('div', { class: 'cl-row cl-app' + (fresh ? ' cl-new' : '') },
      newsArt(it.art),
      h('div', { class: 'cl-main' }, h('span', { class: 'cl-what' }, it.what), h('small', null, 'Playdeck')),
      fresh ? newTag() : h('span', { class: 'cl-tag' }, T('App', 'App')));
    const row = (it, fresh) => it.app ? appRow(it, fresh) : h('div', { class: 'cl-row' + (it.what ? ' cl-change' : '') + (fresh ? ' cl-new' : '') },
      S.gameIcon(it.g),
      h('div', { class: 'cl-main' },
        h('button', { class: 'cl-name', onclick: () => S.go('#/' + it.g.id) }, it.g.name),
        it.what ? h('span', { class: 'cl-what' }, it.what) : null,
        h('small', null, it.by.length ? [it.what ? T('Changed by ', 'Aangepast door ') : T('Added by ', 'Toegevoegd door '), ...authorList(it.by)] : T('Added', 'Toegevoegd'))),
      fresh ? newTag() : it.what ? h('span', { class: 'cl-tag' }, T('Update', 'Update')) : S.catTag(it.g.cat));
    let nFresh = 0;
    const groups = days.map((d) => {
      // the app first, then new games, then changes to games
      const rank = (it) => (it.app ? 0 : it.what ? 2 : 1);
      const list = byDay[d].sort((a, b) => rank(a) - rank(b) || (a.g && b.g ? a.g.name.localeCompare(b.g.name, App.locale) : 0));
      const nApp = list.filter((it) => it.app).length, nNew = list.filter((it) => !it.app && !it.what).length, nUpd = list.length - nApp - nNew;
      const parts = [
        nApp ? T(nApp === 1 ? '1 in the app' : nApp + ' in the app', nApp === 1 ? '1 in de app' : nApp + ' in de app') : null,
        nNew ? T(nNew === 1 ? '1 game' : nNew + ' games', nNew === 1 ? '1 spel' : nNew + ' spellen') : null,
        nUpd ? nChanges(nUpd) : null,
      ].filter(Boolean);
      return h('section', { class: 'ach-group' },
        h('h3', { class: 'ach-gh' }, day(d) + ' · ' + parts.join(' · ')),
        h('div', { class: 'ach-rows' }, list.map((it) => { const fresh = isNew(d, it); if (fresh) nFresh++; return row(it, fresh); })));
    });
    S.page(root, T('What\'s new', 'Wat is nieuw'), T('What changed in the app and the games, when and by whom', 'Wat er in de app en de spellen veranderde, wanneer en door wie'), [
      tabs('changelog'),
      nFresh ? h('p', { class: 'cl-fresh' }, T(nFresh === 1 ? '1 thing is new since you last looked.' : nFresh + ' things are new since you last looked.', nFresh === 1 ? '1 ding is nieuw sinds je laatste keer kijken.' : nFresh + ' dingen zijn nieuw sinds je laatste keer kijken.')) : null,
      groups.length ? groups : S.placeholder({ art: 'calendar', text: T('No games with a date yet.', 'Nog geen spellen met een datum.') }),
      h('p', { class: 'pg-note' }, T('Every change to the app is in the ', 'Alle wijzigingen aan de app staan in de '), ext(REPO + '/commits/main', T('history on GitHub', 'geschiedenis op GitHub')), '.'),
    ], { back });
  };

  /** Credits: the makers of the games, thanks per game and the code and word lists Playdeck builds on.
      Stays readable with many people: a person's games fold after CHIPS, every list after ROWS, and from SEARCH
      people on a search field filters them by name or game. */
  const CHIPS = 8, ROWS = 8, SEARCH = 10;
  S.screens.credits = function (root) {
    const makers = {}, edits = {}, touched = {};
    App.games.forEach((g) => {
      App.authors(g).forEach((n) => { (makers[n] = makers[n] || []).push(g); });
      App.changes(g).forEach((c) => c.by.forEach((n) => {
        edits[n] = (edits[n] || 0) + 1;
        if (!(makers[n] || []).includes(g) && !(touched[n] = touched[n] || []).includes(g)) touched[n].push(g);
      }));
    });
    const names = Object.keys(makers).sort((a, b) => makers[b].length - makers[a].length || a.localeCompare(b));
    const helpers = Object.keys(edits).filter((n) => !makers[n]).sort((a, b) => edits[b] - edits[a] || a.localeCompare(b));
    const nGames = (n) => T(n === 1 ? '1 game' : n + ' games', n === 1 ? '1 spel' : n + ' spellen');

    /** The games of one person as chips, folded after CHIPS behind a +N chip (and back). */
    const chips = (games) => {
      const box = h('div', { class: 'cr-games' });
      const fold = games.length > CHIPS + 1; // never fold away just one
      const draw = (all) => {
        box.replaceChildren();
        App.append(box, [(fold && !all ? games.slice(0, CHIPS) : games).map((g) => h('button', { class: 'cr-chip', onclick: () => S.go('#/' + g.id) }, g.name)),
          fold ? h('button', { type: 'button', class: 'cr-chip cr-more', 'aria-expanded': String(all), onclick: () => draw(!all) },
            all ? T('Show fewer', 'Minder tonen') : T(`+${games.length - CHIPS} more`, `+${games.length - CHIPS} meer`)) : null]);
      };
      draw(false);
      return box;
    };
    /** One person: avatar, name, counts and their games. data-find is what the search field matches. */
    const person = (n, stats, games) => h('div', { class: 'cr-maker', 'data-find': [n].concat(games.map((g) => g.name)).join(' ').toLowerCase() },
      h('span', { class: 'cr-avatar', 'aria-hidden': 'true' }, n[0].toUpperCase()),
      h('div', { class: 'cr-main' }, h('b', null, authorLink(n)), h('small', null, stats), games.length ? chips(games) : null));
    const maker = (n) => person(n, [nGames(makers[n].length), edits[n] ? nChanges(edits[n]) : null].filter(Boolean).join(' · '), makers[n]);
    const helper = (n) => person(n, nChanges(edits[n]), touched[n] || []);

    /** A section whose rows fold after ROWS and follow the search field (filter() returns the number of hits). */
    const filters = [];
    const section = (title, rows) => {
      if (!rows.length) return null;
      const box = h('div', { class: 'ach-rows' }), foot = h('div', { class: 'cr-fold' });
      const sec = h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, title, h('span', { class: 'cr-n' }, String(rows.length))), box, foot);
      let all = false, q = '';
      const draw = () => {
        const hits = q ? rows.filter((r) => r.dataset.find.includes(q)) : rows;
        const fold = !q && !all && rows.length > ROWS + 1;
        box.replaceChildren(...(fold ? rows.slice(0, ROWS) : hits));
        sec.hidden = !hits.length;
        foot.replaceChildren();
        if (!q && rows.length > ROWS + 1) foot.append(all
          ? h('button', { type: 'button', class: 'btn sm ghost', onclick: () => { all = false; draw(); sec.scrollIntoView({ block: 'nearest' }); } }, T('Show fewer', 'Minder tonen'))
          : h('button', { type: 'button', class: 'btn sm', onclick: () => { all = true; draw(); } }, icon('chevD'), T(`Show all ${rows.length}`, `Toon alle ${rows.length}`)));
        foot.hidden = !foot.childNodes.length;
        return hits.length;
      };
      filters.push((query) => { q = query; return draw(); });
      draw();
      return sec;
    };
    const thanks = App.games.filter((g) => g.credits);
    const people = names.length + helpers.length;
    const none = h('p', { class: 'pg-note cr-none', hidden: true }, T('Nobody found with that name or game.', 'Niemand gevonden met die naam of dat spel.'));
    const search = people >= SEARCH ? h('div', { class: 'search cr-search' }, icon('search'),
      h('input', { type: 'search', placeholder: T(`Search ${people} people or a game…`, `Zoek in ${people} mensen of een spel…`), 'aria-label': T('Search makers', 'Zoek makers'),
        oninput: (e) => { const q = e.target.value.trim().toLowerCase(); none.hidden = filters.reduce((n, f) => n + f(q), 0) > 0; } })) : null;
    const stats = h('div', { class: 'cr-stats' },
      [[App.games.length, T('games', 'spellen')], [names.length, T('makers', 'makers')], [helpers.length, T('improvers', 'verbeteraars')]]
        .filter(([n], i) => n || i < 2).map(([n, l]) => h('div', null, h('b', null, String(n)), h('span', null, l))));
    S.page(root, 'Credits', T('The people behind Playdeck', 'De mensen achter Playdeck'), [
      tabs('credits'),
      h('p', { class: 'pg-note' }, T('Playdeck is open source under the MIT license. Every game is made by someone: thanks to everyone who builds along.', 'Playdeck is open source onder de MIT-licentie. Elk spel is door iemand gemaakt: dank aan iedereen die meebouwt.')),
      stats,
      search,
      none,
      section(T('Game makers', 'Makers van de spellen'), names.map(maker)),
      section(T('Improved by', 'Verbeterd door'), helpers.map(helper)),
      section(T('With thanks to', 'Met dank aan'), thanks.map((g) => h('div', { class: 'cl-row', 'data-find': (g.name + ' ' + g.credits).toLowerCase() }, S.gameIcon(g),
        h('div', { class: 'cl-main' }, h('b', null, g.name), h('small', null, g.credits))))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Code and word lists by others', 'Code en woordenlijsten van anderen')),
        h('div', { class: 'ach-rows' }, THIRD_PARTY.map((p) => h('div', { class: 'cl-row cr-third' },
          h('div', { class: 'cl-main' }, h('b', null, ext(p.url, p.name)), h('small', null, p.what() + ' · ' + p.by + ' · ' + p.license)))))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Build along', 'Bouw mee')),
        h('p', { class: 'pg-note' }, T('Made a game yourself, or improved one? Add it with a pull request and your name appears here and with the game.', 'Zelf een spel gemaakt of er een verbeterd? Voeg het toe met een pull request, dan staat je naam hier en bij het spel.')),
        h('div', { class: 'cr-actions' },
          extBtn(REPO, icon('globe'), T('Source code', 'Broncode')),
          extBtn(REPO + '/blob/main/CONTRIBUTING.md', icon('plus'), T('Add a game', 'Spel toevoegen')))),
    ], { back });
  };
})(window.App);
